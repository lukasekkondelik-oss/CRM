// Synchronizace Gmailu do CRM. Ukládají se jen zprávy, kde je v hlavičce (Od / Komu / Kopie) některá osoba z CRM.
// Úložiště (Store) a Gmail klient jsou injektované → jádro jde testovat bez Googlu i databáze.
import { parseGmailMessage, type GmailMessage, type ParsedMessage } from "./mime.ts";

type F = typeof fetch;
const GMAIL = "https://gmail.googleapis.com/gmail/v1/users/me";

export interface Contact { id: string; email: string; organization_id: string | null; created_at: string }
export interface EmailRow {
  workspace_id: string; user_id: string; gmail_message_id: string; thread_id: string | null; direction: "in" | "out";
  from_email: string; from_name: string | null; to_emails: string[]; cc_emails: string[]; subject: string; snippet: string; body_text: string;
  sent_at: string; person_id: string; organization_id: string | null; deal_id: string | null;
}
export interface Store {
  contacts(): Promise<Contact[]>;
  existing(ids: string[]): Promise<Set<string>>;
  openDealFor(personId: string): Promise<string | null>;
  insert(rows: EmailRow[]): Promise<void>;
  saveState(patch: { gmail_history_id?: string | null; last_sync_at?: string; sync_error?: string | null }): Promise<void>;
}
export interface Mailbox { workspace_id: string; user_id: string; google_email: string; gmail_history_id: string | null; last_sync_at: string | null }
export interface SyncOptions { backfillDays: number; maxMessages: number; concurrency: number }
export const DEFAULTS: SyncOptions = { backfillDays: 90, maxMessages: 400, concurrency: 5 };

export class HistoryExpired extends Error {}

async function g<T>(f: F, token: string, path: string): Promise<T> {
  const res = await f(`${GMAIL}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 404 && path.startsWith("/history")) throw new HistoryExpired();
  if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(`Gmail API ${res.status}: ${j?.error?.message ?? ""}`.trim()); }
  return res.json() as Promise<T>;
}

/** Která zpráva patří ke kterému kontaktu a jakým směrem. */
export function matchMessage(m: ParsedMessage, byEmail: Map<string, Contact>, own: string): { contact: Contact; direction: "in" | "out" } | null {
  const me = own.toLowerCase();
  const direction: "in" | "out" = m.from?.email === me ? "out" : "in";
  const order = direction === "out" ? [...m.to, ...m.cc, ...(m.from ? [m.from] : [])] : [...(m.from ? [m.from] : []), ...m.to, ...m.cc];
  for (const a of order) {
    if (a.email === me) continue;
    const c = byEmail.get(a.email);
    if (c) return { contact: c, direction };
  }
  return null;
}

async function mapLimit<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += n) out.push(...(await Promise.all(items.slice(i, i + n).map(fn))));
  return out;
}

/** Gmail dotaz pro skupinu adres: zprávy, kde se adresa vyskytuje kdekoli v hlavičce, za posledních N dní. */
export const queryFor = (emails: string[], days: number) =>
  `(${emails.map((e) => `from:${e} OR to:${e} OR cc:${e}`).join(" OR ")}) newer_than:${days}d`;

async function listIds(f: F, token: string, q: string, cap: number): Promise<string[]> {
  const ids: string[] = [];
  let page: string | undefined;
  do {
    const r = await g<{ messages?: { id: string }[]; nextPageToken?: string }>(f, token, `/messages?q=${encodeURIComponent(q)}&maxResults=100${page ? `&pageToken=${page}` : ""}`);
    for (const m of r.messages ?? []) ids.push(m.id);
    page = r.nextPageToken;
  } while (page && ids.length < cap);
  return ids.slice(0, cap);
}

export interface SyncResult { mode: "initial" | "incremental"; scanned: number; added: number; historyId: string | null }

export async function syncMailbox(box: Mailbox, token: string, store: Store, f: F = fetch, opts: Partial<SyncOptions> = {}, now = new Date()): Promise<SyncResult> {
  const o = { ...DEFAULTS, ...opts };
  const contacts = (await store.contacts()).filter((c) => !!c.email);
  const byEmail = new Map(contacts.map((c) => [c.email.toLowerCase(), c]));

  // aktuální historyId zjistíme PŘED stahováním, aby žádná zpráva mezi během a uložením nechyběla
  const profile = await g<{ historyId: string }>(f, token, "/profile");
  let mode: SyncResult["mode"] = box.gmail_history_id ? "incremental" : "initial";
  const ids = new Set<string>();

  const backfill = async (emails: string[]) => {
    for (let i = 0; i < emails.length && ids.size < o.maxMessages; i += 15) {
      for (const id of await listIds(f, token, queryFor(emails.slice(i, i + 15), o.backfillDays), o.maxMessages - ids.size)) ids.add(id);
    }
  };

  if (mode === "incremental") {
    try {
      let page: string | undefined;
      do {
        const r = await g<{ history?: { messagesAdded?: { message: { id: string } }[] }[]; nextPageToken?: string }>(
          f, token, `/history?startHistoryId=${box.gmail_history_id}&historyTypes=messageAdded&maxResults=500${page ? `&pageToken=${page}` : ""}`);
        for (const h of r.history ?? []) for (const a of h.messagesAdded ?? []) ids.add(a.message.id);
        page = r.nextPageToken;
      } while (page && ids.size < o.maxMessages);
      // kontakty přidané od minulé synchronizace: dotáhnout jejich starší komunikaci
      const since = box.last_sync_at ? Date.parse(box.last_sync_at) : 0;
      const fresh = contacts.filter((c) => Date.parse(c.created_at) > since).map((c) => c.email.toLowerCase());
      if (fresh.length) await backfill(fresh);
    } catch (e) {
      if (!(e instanceof HistoryExpired)) throw e;
      mode = "initial"; ids.clear(); // historie vypršela → začít znovu
    }
  }
  if (mode === "initial" && contacts.length) await backfill([...byEmail.keys()]);

  const fresh = [...ids];
  const known = new Set<string>();
  for (let i = 0; i < fresh.length; i += 100) for (const id of await store.existing(fresh.slice(i, i + 100))) known.add(id);
  const todo = fresh.filter((id) => !known.has(id)).slice(0, o.maxMessages);

  const msgs = await mapLimit(todo, o.concurrency, (id) => g<GmailMessage>(f, token, `/messages/${id}?format=full`).catch(() => null));
  const rows: EmailRow[] = [];
  const dealCache = new Map<string, string | null>();
  for (const raw of msgs) {
    if (!raw) continue;
    const p = parseGmailMessage(raw);
    const hit = matchMessage(p, byEmail, box.google_email);
    if (!hit || !p.from) continue;
    if (!dealCache.has(hit.contact.id)) dealCache.set(hit.contact.id, await store.openDealFor(hit.contact.id));
    rows.push({
      workspace_id: box.workspace_id, user_id: box.user_id, gmail_message_id: p.id, thread_id: p.threadId, direction: hit.direction,
      from_email: p.from.email, from_name: p.from.name, to_emails: p.to.map((a) => a.email), cc_emails: p.cc.map((a) => a.email),
      subject: p.subject, snippet: p.snippet, body_text: p.bodyText, sent_at: p.sentAt,
      person_id: hit.contact.id, organization_id: hit.contact.organization_id, deal_id: dealCache.get(hit.contact.id) ?? null,
    });
  }
  if (rows.length) await store.insert(rows);
  await store.saveState({ gmail_history_id: profile.historyId, last_sync_at: now.toISOString(), sync_error: null });
  return { mode, scanned: todo.length, added: rows.length, historyId: profile.historyId };
}
