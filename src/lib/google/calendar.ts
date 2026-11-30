// Google Kalendář: tělo události s Google Meet a volání API. Čas se posílá jako lokální (Europe/Prague) + timeZone, Google si ho převede sám.

export const TIME_ZONE = "Europe/Prague";
const API = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

/** Přičte minuty k lokálnímu datu a času (bez práce s časovými pásmy). */
export function addMinutes(date: string, time: string, minutes: number): { date: string; time: string } {
  const d = new Date(`${date}T${time.slice(0, 5)}:00Z`);
  d.setUTCMinutes(d.getUTCMinutes() + minutes);
  return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16) };
}

export interface MeetInput {
  subject: string; description?: string | null; date: string; time: string; durationMin?: number | null;
  attendeeEmail?: string | null; requestId?: string;
}

/** Tělo události. Při vytvoření (requestId) se přidá žádost o konferenci Google Meet. */
export function buildEvent(i: MeetInput) {
  const end = addMinutes(i.date, i.time, i.durationMin && i.durationMin > 0 ? i.durationMin : 30);
  return {
    summary: i.subject,
    ...(i.description ? { description: i.description } : {}),
    start: { dateTime: `${i.date}T${i.time.slice(0, 5)}:00`, timeZone: TIME_ZONE },
    end: { dateTime: `${end.date}T${end.time}:00`, timeZone: TIME_ZONE },
    ...(i.attendeeEmail ? { attendees: [{ email: i.attendeeEmail }] } : {}),
    ...(i.requestId ? { conferenceData: { createRequest: { requestId: i.requestId, conferenceSolutionKey: { type: "hangoutsMeet" } } } } : {}),
    reminders: { useDefault: true },
  };
}

type F = typeof fetch;
export class GoogleApiError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

async function call(f: F, token: string, url: string, init: RequestInit = {}) {
  const res = await f(url, { ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers ?? {}) } });
  if (!res.ok) {
    let msg = `Google API ${res.status}`;
    try { const j = await res.json(); msg = j?.error?.message ?? msg; } catch { /* prázdné tělo */ }
    throw new GoogleApiError(res.status, msg);
  }
  return res.status === 204 ? null : res.json();
}

export interface CalendarEvent { id: string; htmlLink?: string; hangoutLink?: string; conferenceData?: { entryPoints?: { entryPointType?: string; uri?: string }[] } }
export const meetUrlOf = (e: CalendarEvent) => e.hangoutLink ?? e.conferenceData?.entryPoints?.find((x) => x.entryPointType === "video")?.uri ?? null;

/** Vytvoří událost s Meetem a pošle pozvánku (sendUpdates=all). Když odkaz ještě není hotový, chvíli ho dotahuje. */
export async function createMeetEvent(token: string, input: MeetInput, f: F = fetch, wait = (ms: number) => new Promise((r) => setTimeout(r, ms))): Promise<{ id: string; meetUrl: string | null; htmlLink: string | null }> {
  const created = (await call(f, token, `${API}?conferenceDataVersion=1&sendUpdates=all`, { method: "POST", body: JSON.stringify(buildEvent({ ...input, requestId: input.requestId ?? crypto.randomUUID() })) })) as CalendarEvent;
  let ev = created;
  for (let i = 0; i < 3 && !meetUrlOf(ev); i++) {
    await wait(700);
    ev = (await call(f, token, `${API}/${ev.id}?conferenceDataVersion=1`)) as CalendarEvent;
  }
  return { id: ev.id, meetUrl: meetUrlOf(ev), htmlLink: ev.htmlLink ?? created.htmlLink ?? null };
}

/** Změna existující události (termín, předmět, účastník); odkaz na Meet zůstává. */
export async function updateMeetEvent(token: string, eventId: string, input: MeetInput, f: F = fetch): Promise<{ meetUrl: string | null }> {
  const ev = (await call(f, token, `${API}/${eventId}?conferenceDataVersion=1&sendUpdates=all`, { method: "PATCH", body: JSON.stringify(buildEvent(input)) })) as CalendarEvent;
  return { meetUrl: meetUrlOf(ev) };
}

/** Smaže událost (a rozešle zrušení). Už smazanou (404/410) bere jako hotovo. */
export async function deleteEvent(token: string, eventId: string, f: F = fetch): Promise<void> {
  try { await call(f, token, `${API}/${eventId}?sendUpdates=all`, { method: "DELETE" }); }
  catch (e) { if (e instanceof GoogleApiError && (e.status === 404 || e.status === 410)) return; throw e; }
}
