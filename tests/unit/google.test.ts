import assert from "node:assert/strict";
import { test } from "node:test";
import { decryptSecret, encryptSecret } from "../../src/lib/google/crypto.ts";
import { bodyText, extractAddresses, htmlToText, parseGmailMessage, type GmailMessage } from "../../src/lib/google/mime.ts";
import { addMinutes, buildEvent, createMeetEvent, deleteEvent, GoogleApiError, updateMeetEvent } from "../../src/lib/google/calendar.ts";
import { authUrl, hasAllScopes, GOOGLE_SCOPES } from "../../src/lib/google/oauth.ts";
import { matchMessage, queryFor, syncMailbox, type Contact, type EmailRow, type Store } from "../../src/lib/google/sync.ts";

const b64 = (s: string) => Buffer.from(s).toString("base64url");

test("šifrování tokenů: round-trip, náhodné IV, odmítne cizí klíč a úpravu", () => {
  const t = encryptSecret("ya29.tajny-token", "klic-123");
  assert.ok(t.startsWith("v1.") && !t.includes("tajny"));
  assert.equal(decryptSecret(t, "klic-123"), "ya29.tajny-token");
  assert.notEqual(encryptSecret("x", "klic-123"), encryptSecret("x", "klic-123"));
  assert.throws(() => decryptSecret(t, "jiny-klic"));
  const parts = t.split("."); parts[3] = parts[3].slice(0, -2) + "AA";
  assert.throws(() => decryptSecret(parts.join("."), "klic-123"));
  assert.throws(() => decryptSecret("neplatne", "klic-123"));
  assert.throws(() => encryptSecret("x", ""));
});

test("adresy z hlaviček: jména, uvozovky s čárkou, holé adresy, velká písmena", () => {
  assert.deepEqual(extractAddresses('Jan Novák <JAN@Firma.cz>, "Doe, John" <j@y.com>, bare@x.cz'), [
    { email: "jan@firma.cz", name: "Jan Novák" }, { email: "j@y.com", name: "Doe, John" }, { email: "bare@x.cz", name: null }]);
  assert.deepEqual(extractAddresses("<a@b.cz>"), [{ email: "a@b.cz", name: null }]);
  assert.deepEqual(extractAddresses(""), []);
  assert.deepEqual(extractAddresses("undisclosed-recipients:;"), []);
});

test("tělo zprávy: text/plain má přednost, HTML se převede, příloha se ignoruje", () => {
  const multi = { mimeType: "multipart/alternative", parts: [
    { mimeType: "text/plain", body: { data: b64("Ahoj,\nposílám nabídku.") } },
    { mimeType: "text/html", body: { data: b64("<p>Jiný <b>text</b></p>") } },
    { mimeType: "text/plain", filename: "priloha.txt", body: { data: b64("PŘÍLOHA") } }] };
  assert.equal(bodyText(multi), "Ahoj,\nposílám nabídku.");
  assert.equal(bodyText({ mimeType: "text/html", body: { data: b64("<style>x{}</style><p>Dobrý den</p><p>A&nbsp;dál &amp; více</p>") } }), "Dobrý den\nA dál & více");
  assert.equal(htmlToText("a<br>b"), "a\nb");
  assert.equal(bodyText({}), "");
});

const msg = (id: string, from: string, to: string, subject = "Předmět", ms = 1_700_000_000_000, extra: Partial<GmailMessage> = {}): GmailMessage => ({
  id, threadId: "t-" + id, internalDate: String(ms), snippet: "Úryvek &amp; více",
  payload: { mimeType: "text/plain", headers: [{ name: "From", value: from }, { name: "To", value: to }, { name: "Subject", value: subject }], body: { data: b64("Text " + id) } }, ...extra,
});

test("parsování Gmail zprávy", () => {
  const p = parseGmailMessage(msg("m1", "Klient <klient@firma.cz>", "me@nexari.cz, kolega@nexari.cz"));
  assert.equal(p.from?.email, "klient@firma.cz"); assert.equal(p.to.length, 2); assert.equal(p.subject, "Předmět");
  assert.equal(p.sentAt, new Date(1_700_000_000_000).toISOString()); assert.equal(p.snippet, "Úryvek & více"); assert.equal(p.bodyText, "Text m1");
});

const contacts: Contact[] = [
  { id: "p1", email: "klient@firma.cz", organization_id: "o1", created_at: "2026-01-01T00:00:00Z" },
  { id: "p2", email: "druhy@firma.cz", organization_id: "o1", created_at: "2026-11-30T00:00:00Z" }];
const byEmail = new Map(contacts.map((c) => [c.email, c]));

test("přiřazení zprávy ke kontaktu a směr", () => {
  const out = matchMessage(parseGmailMessage(msg("a", "Já <me@nexari.cz>", "klient@firma.cz")), byEmail, "me@nexari.cz");
  assert.equal(out?.contact.id, "p1"); assert.equal(out?.direction, "out");
  const inc = matchMessage(parseGmailMessage(msg("b", "klient@firma.cz", "me@nexari.cz")), byEmail, "me@nexari.cz");
  assert.equal(inc?.direction, "in");
  assert.equal(matchMessage(parseGmailMessage(msg("c", "newsletter@spam.cz", "me@nexari.cz")), byEmail, "me@nexari.cz"), null);
  assert.equal(matchMessage(parseGmailMessage(msg("d", "me@nexari.cz", "kolega@nexari.cz")), byEmail, "me@nexari.cz"), null);
});

/** Simulovaný Gmail: profil, hledání, historie a zprávy. */
function fakeGmail(opts: { messages: GmailMessage[]; historyId: string; history?: { id: string }[]; historyStatus?: number }) {
  const calls: string[] = [];
  const f = (async (url: string | URL | Request) => {
    const u = new URL(String(url)); calls.push(u.pathname + u.search);
    const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
    if (u.pathname.endsWith("/profile")) return json({ historyId: opts.historyId });
    if (u.pathname.endsWith("/history")) return opts.historyStatus ? json({ error: { message: "x" } }, opts.historyStatus) : json({ history: [{ messagesAdded: (opts.history ?? []).map((m) => ({ message: m })) }] });
    if (u.pathname.endsWith("/messages")) { const q = u.searchParams.get("q") ?? ""; return json({ messages: opts.messages.filter((m) => [...q.matchAll(/(?:from|to|cc):(\S+)/g)].some((x) => JSON.stringify(m.payload).includes(x[1]))).map((m) => ({ id: m.id })) }); }
    const m = opts.messages.find((x) => u.pathname.endsWith("/messages/" + x.id));
    return m ? json(m) : json({ error: { message: "nenalezeno" } }, 404);
  }) as typeof fetch;
  return { f, calls };
}

function memStore(existing: string[] = []) {
  const rows: EmailRow[] = []; const state: Record<string, unknown>[] = []; const have = new Set(existing);
  const store: Store = {
    contacts: async () => contacts, existing: async (ids) => new Set(ids.filter((i) => have.has(i))),
    openDealFor: async (id) => (id === "p1" ? "deal-1" : null), insert: async (r) => { rows.push(...r); }, saveState: async (p) => { state.push(p); },
  };
  return { store, rows, state };
}
const box = { workspace_id: "w1", user_id: "u1", google_email: "me@nexari.cz", gmail_history_id: null as string | null, last_sync_at: null as string | null };

test("první synchronizace: stáhne komunikaci s kontakty, ostatní zahodí, uloží historyId", async () => {
  const gm = fakeGmail({ historyId: "500", messages: [msg("m1", "Já <me@nexari.cz>", "klient@firma.cz", "Nabídka"), msg("m2", "klient@firma.cz", "me@nexari.cz", "Re: Nabídka"), msg("m3", "spam@x.cz", "me@nexari.cz")] });
  const { store, rows, state } = memStore();
  const r = await syncMailbox(box, "tok", store, gm.f);
  assert.deepEqual([r.mode, r.added, r.historyId], ["initial", 2, "500"]);
  assert.deepEqual(rows.map((x) => [x.gmail_message_id, x.direction, x.person_id, x.deal_id, x.organization_id]), [["m1", "out", "p1", "deal-1", "o1"], ["m2", "in", "p1", "deal-1", "o1"]]);
  assert.equal(rows[0].workspace_id, "w1"); assert.equal(rows[0].user_id, "u1");
  assert.equal((state.at(-1) as { gmail_history_id: string }).gmail_history_id, "500");
  assert.ok(gm.calls.some((c) => c.includes("newer_than%3A90d")), "backfill omezený na 90 dní");
});

test("přírůstková synchronizace: jen nové zprávy z historie, známé se nestahují znovu", async () => {
  const gm = fakeGmail({ historyId: "600", history: [{ id: "m4" }, { id: "m1" }], messages: [msg("m1", "me@nexari.cz", "klient@firma.cz"), msg("m4", "klient@firma.cz", "me@nexari.cz", "Nová")] });
  const { store, rows } = memStore(["m1"]);
  const r = await syncMailbox({ ...box, gmail_history_id: "500", last_sync_at: "2026-12-01T00:00:00Z" }, "tok", store, gm.f);
  assert.equal(r.mode, "incremental"); assert.deepEqual(rows.map((x) => x.gmail_message_id), ["m4"]);
  assert.ok(!gm.calls.some((c) => c.includes("/messages/m1")), "m1 se znovu nestahuje");
});

test("nový kontakt od minulé synchronizace: dotáhne se jeho starší komunikace", async () => {
  const gm = fakeGmail({ historyId: "700", history: [], messages: [msg("old", "druhy@firma.cz", "me@nexari.cz", "Starý mail")] });
  const { store, rows } = memStore();
  await syncMailbox({ ...box, gmail_history_id: "650", last_sync_at: "2026-11-01T00:00:00Z" }, "tok", store, gm.f);
  assert.deepEqual(rows.map((x) => [x.gmail_message_id, x.person_id]), [["old", "p2"]]);
});

test("vypršelá historie (404) → začne se znovu jako první synchronizace", async () => {
  const gm = fakeGmail({ historyId: "900", historyStatus: 404, messages: [msg("m1", "klient@firma.cz", "me@nexari.cz")] });
  const { store, rows } = memStore();
  const r = await syncMailbox({ ...box, gmail_history_id: "1" }, "tok", store, gm.f);
  assert.equal(r.mode, "initial"); assert.equal(rows.length, 1);
});

test("chyba Gmail API se propaguje (a nic se neuloží jako synchronizované)", async () => {
  const f = (async () => new Response(JSON.stringify({ error: { message: "Invalid Credentials" } }), { status: 401 })) as typeof fetch;
  const { store, state } = memStore();
  await assert.rejects(syncMailbox(box, "tok", store, f), /Gmail API 401/);
  assert.equal(state.length, 0);
});

test("Gmail dotaz pro skupinu adres", () => {
  assert.equal(queryFor(["a@x.cz", "b@x.cz"], 90), "(from:a@x.cz OR to:a@x.cz OR cc:a@x.cz OR from:b@x.cz OR to:b@x.cz OR cc:b@x.cz) newer_than:90d");
});

test("kalendář: časy, délka, účastník a žádost o Meet", () => {
  assert.deepEqual(addMinutes("2026-12-31", "23:30", 45), { date: "2027-01-01", time: "00:15" });
  const e = buildEvent({ subject: "Call", date: "2026-12-03", time: "10:00:00", durationMin: 45, attendeeEmail: "k@f.cz", requestId: "r1", description: "Deal: X" });
  assert.deepEqual(e.start, { dateTime: "2026-12-03T10:00:00", timeZone: "Europe/Prague" });
  assert.deepEqual(e.end, { dateTime: "2026-12-03T10:45:00", timeZone: "Europe/Prague" });
  assert.deepEqual(e.attendees, [{ email: "k@f.cz" }]); assert.equal(e.conferenceData?.createRequest.conferenceSolutionKey.type, "hangoutsMeet"); assert.equal(e.description, "Deal: X");
  const noMeet = buildEvent({ subject: "x", date: "2026-12-03", time: "09:00", attendeeEmail: null });
  assert.equal(noMeet.attendees, undefined); assert.equal(noMeet.conferenceData, undefined); assert.equal(noMeet.end.dateTime, "2026-12-03T09:30:00");
});

test("kalendář: vytvoření s Meetem (dotažení odkazu), úprava a smazání", async () => {
  const seen: { m: string; url: string; body?: string }[] = [];
  let gets = 0;
  const f = (async (url: string, init?: RequestInit) => {
    const m = init?.method ?? "GET"; seen.push({ m, url, body: init?.body as string });
    if (m === "POST") return new Response(JSON.stringify({ id: "ev1", htmlLink: "https://cal/ev1" }), { status: 200 });
    if (m === "GET") { gets++; return new Response(JSON.stringify({ id: "ev1", hangoutLink: gets >= 1 ? "https://meet.google.com/abc-defg-hij" : undefined }), { status: 200 }); }
    if (m === "PATCH") return new Response(JSON.stringify({ id: "ev1", hangoutLink: "https://meet.google.com/abc-defg-hij" }), { status: 200 });
    return new Response(null, { status: 204 });
  }) as unknown as typeof fetch;
  const r = await createMeetEvent("tok", { subject: "Call", date: "2026-12-03", time: "10:00", attendeeEmail: "k@f.cz" }, f, async () => {});
  assert.deepEqual(r, { id: "ev1", meetUrl: "https://meet.google.com/abc-defg-hij", htmlLink: "https://cal/ev1" });
  assert.ok(seen[0].url.includes("conferenceDataVersion=1") && seen[0].url.includes("sendUpdates=all"));
  assert.ok(JSON.parse(seen[0].body!).conferenceData.createRequest.requestId);
  const u = await updateMeetEvent("tok", "ev1", { subject: "Call 2", date: "2026-12-04", time: "11:00" }, f);
  assert.equal(u.meetUrl, "https://meet.google.com/abc-defg-hij");
  assert.equal(JSON.parse(seen.find((s) => s.m === "PATCH")!.body!).conferenceData, undefined, "úprava nezakládá nový Meet");
  await deleteEvent("tok", "ev1", f);
  const gone = (async () => new Response(JSON.stringify({ error: { message: "Gone" } }), { status: 410 })) as unknown as typeof fetch;
  await deleteEvent("tok", "ev1", gone); // už smazaná = v pořádku
  const bad = (async () => new Response(JSON.stringify({ error: { message: "Forbidden" } }), { status: 403 })) as unknown as typeof fetch;
  await assert.rejects(deleteEvent("tok", "ev1", bad), (e: unknown) => e instanceof GoogleApiError && e.status === 403);
});

test("OAuth: adresa pro přihlášení a kontrola oprávnění", () => {
  const u = new URL(authUrl({ clientId: "cid", clientSecret: "s" }, "https://app/api/google/callback", "st", "me@nexari.cz"));
  assert.equal(u.searchParams.get("access_type"), "offline"); assert.equal(u.searchParams.get("prompt"), "consent");
  assert.equal(u.searchParams.get("state"), "st"); assert.equal(u.searchParams.get("login_hint"), "me@nexari.cz");
  assert.ok(u.searchParams.get("scope")!.includes("calendar.events") && u.searchParams.get("scope")!.includes("gmail.readonly"));
  assert.equal(hasAllScopes(GOOGLE_SCOPES.join(" ")), true);
  assert.equal(hasAllScopes("openid email https://www.googleapis.com/auth/calendar.events"), false);
});
