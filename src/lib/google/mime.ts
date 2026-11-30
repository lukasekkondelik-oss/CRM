// Parsování zpráv z Gmail API (format=full): adresy, hlavičky, text těla. Čisté funkce bez závislostí.

export interface GmailHeader { name: string; value: string }
export interface GmailPart { mimeType?: string; filename?: string; headers?: GmailHeader[]; body?: { data?: string; size?: number }; parts?: GmailPart[] }
export interface GmailMessage { id: string; threadId?: string; internalDate?: string; snippet?: string; labelIds?: string[]; payload?: GmailPart }

export interface Address { email: string; name: string | null }

/** „Jan Novák <jan@x.cz>, "Doe, John" <j@y.com>, a@b.cz“ → seznam adres (e-mail vždy malými písmeny). */
export function extractAddresses(header: string | undefined | null): Address[] {
  if (!header) return [];
  const parts: string[] = [];
  let cur = "", quoted = false, angle = false;
  for (const ch of header) {
    if (ch === '"') quoted = !quoted;
    else if (ch === "<" && !quoted) angle = true;
    else if (ch === ">" && !quoted) angle = false;
    if (ch === "," && !quoted && !angle) { parts.push(cur); cur = ""; } else cur += ch;
  }
  if (cur.trim()) parts.push(cur);
  const out: Address[] = [];
  for (const p of parts) {
    const m = p.match(/<([^<>\s]+@[^<>\s]+)>/) ?? p.match(/([^\s<>",;]+@[^\s<>",;]+)/);
    if (!m) continue;
    const email = m[1].toLowerCase();
    const name = p.replace(/<[^>]*>/, "").replace(/^[\s"']+|[\s"']+$/g, "").replace(email, "").trim();
    out.push({ email, name: name && name.toLowerCase() !== email ? name : null });
  }
  return out;
}

export const decodeBase64Url = (s: string) => Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");

const ENT: Record<string, string> = { "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&apos;": "'" };
export function htmlToText(html: string): string {
  return html
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(?:nbsp|amp|lt|gt|quot|apos|#39);/g, (m) => ENT[m] ?? m)
    .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function find(part: GmailPart | undefined, mime: string): string | null {
  if (!part) return null;
  if (part.mimeType === mime && part.body?.data && !part.filename) return decodeBase64Url(part.body.data);
  for (const p of part.parts ?? []) { const r = find(p, mime); if (r) return r; }
  return null;
}

/** Text těla: preferuje text/plain, jinak převede text/html. */
export function bodyText(payload: GmailPart | undefined): string {
  const plain = find(payload, "text/plain");
  if (plain?.trim()) return plain.trim();
  const html = find(payload, "text/html");
  return html ? htmlToText(html) : "";
}

export const header = (payload: GmailPart | undefined, name: string) =>
  payload?.headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? "";

export const MAX_BODY = 20000;

export interface ParsedMessage {
  id: string; threadId: string | null; from: Address | null; to: Address[]; cc: Address[];
  subject: string; snippet: string; sentAt: string; bodyText: string;
}

export function parseGmailMessage(m: GmailMessage): ParsedMessage {
  const p = m.payload;
  const ms = Number(m.internalDate);
  const dateHeader = header(p, "Date");
  const sent = Number.isFinite(ms) && ms > 0 ? new Date(ms) : dateHeader && !isNaN(Date.parse(dateHeader)) ? new Date(dateHeader) : new Date();
  return {
    id: m.id, threadId: m.threadId ?? null,
    from: extractAddresses(header(p, "From"))[0] ?? null,
    to: extractAddresses(header(p, "To")), cc: extractAddresses(header(p, "Cc")),
    subject: header(p, "Subject").slice(0, 500), snippet: (m.snippet ?? "").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").slice(0, 500),
    sentAt: sent.toISOString(), bodyText: bodyText(p).slice(0, MAX_BODY),
  };
}
