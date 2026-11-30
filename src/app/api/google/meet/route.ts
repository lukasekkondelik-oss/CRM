import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createMeetEvent, deleteEvent, GoogleApiError, updateMeetEvent } from "@/lib/google/calendar";
import { createAdminClient, accessTokenFor, googleEnv, loadConnection } from "@/lib/google/server";
import { jsonError, notConfigured, sessionUser } from "@/lib/google/http";

export const maxDuration = 30;

const body = z.object({ activity_id: z.string().uuid(), attendee_email: z.string().trim().toLowerCase().email().max(254).optional().or(z.literal("")) });

interface ActivityRow { id: string; subject: string; note: string | null; due_date: string | null; due_time: string | null; duration_min: number | null; deal_id: string | null; google_event_id: string | null; meet_url: string | null; attendee_email: string | null }

/** Vytvoří (nebo aktualizuje) událost v Google kalendáři s odkazem na Meet a pozvánkou účastníkovi. */
export async function POST(req: NextRequest) {
  const { supabase, user } = await sessionUser();
  if (!user) return jsonError(401, "unauthorized", "Nejsi přihlášený.");
  const env = googleEnv();
  if (!env) return notConfigured();
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "invalid_request", "Chybí activity_id nebo je neplatný e-mail účastníka.");

  // aktivitu čteme pod uživatelskou session → RLS zaručí, že patří do jeho workspace
  const { data: a } = await supabase.from("activities").select("id, subject, note, due_date, due_time, duration_min, deal_id, google_event_id, meet_url, attendee_email").eq("id", parsed.data.activity_id).maybeSingle();
  const act = a as ActivityRow | null;
  if (!act) return jsonError(404, "not_found", "Aktivita nenalezena.");
  if (!act.due_date || !act.due_time) return jsonError(422, "missing_time", "Pro online call je potřeba datum i čas aktivity.");

  const db = createAdminClient();
  const conn = await loadConnection(db, user.id);
  if (!conn) return jsonError(409, "not_connected", "Nejdřív připoj Google účet v Nastavení → Google.");

  const attendee = parsed.data.attendee_email === undefined ? act.attendee_email : parsed.data.attendee_email || null;
  let dealTitle: string | null = null;
  if (act.deal_id) dealTitle = ((await supabase.from("deals").select("title").eq("id", act.deal_id).maybeSingle()).data as { title: string } | null)?.title ?? null;
  const input = {
    subject: act.subject, date: act.due_date, time: act.due_time, durationMin: act.duration_min, attendeeEmail: attendee,
    description: [dealTitle ? `Deal: ${dealTitle}` : null, act.note].filter(Boolean).join("\n\n") || null,
  };

  try {
    const token = await accessTokenFor(db, env, conn);
    let eventId = act.google_event_id, meetUrl = act.meet_url;
    if (eventId) {
      const r = await updateMeetEvent(token, eventId, input);
      meetUrl = meetUrl ?? r.meetUrl; // odkaz na Meet se při úpravě termínu nemění
    } else {
      const r = await createMeetEvent(token, input);
      eventId = r.id; meetUrl = r.meetUrl;
    }
    const { error } = await supabase.from("activities").update({ google_event_id: eventId, meet_url: meetUrl, attendee_email: attendee }).eq("id", act.id);
    if (error) return jsonError(500, "save_failed", "Událost v kalendáři vznikla, ale nepodařilo se ji uložit k aktivitě.");
    return NextResponse.json({ data: { event_id: eventId, meet_url: meetUrl, invited: attendee } });
  } catch (e) {
    if (e instanceof GoogleApiError && (e.status === 401 || e.status === 403)) return jsonError(502, "google_denied", "Google odmítl přístup. Připoj účet znovu v Nastavení → Google.");
    return jsonError(502, "google_error", e instanceof Error ? e.message : "Google Kalendář selhal.");
  }
}

/** Smaže událost z kalendáře (a rozešle zrušení) a odpojí ji od aktivity. */
export async function DELETE(req: NextRequest) {
  const { supabase, user } = await sessionUser();
  if (!user) return jsonError(401, "unauthorized", "Nejsi přihlášený.");
  const env = googleEnv();
  if (!env) return notConfigured();
  const id = z.string().uuid().safeParse(new URL(req.url).searchParams.get("activity_id"));
  if (!id.success) return jsonError(400, "invalid_request", "Chybí activity_id.");
  const { data: a } = await supabase.from("activities").select("id, google_event_id").eq("id", id.data).maybeSingle();
  const act = a as { id: string; google_event_id: string | null } | null;
  if (!act) return jsonError(404, "not_found", "Aktivita nenalezena.");
  if (act.google_event_id) {
    const db = createAdminClient();
    const conn = await loadConnection(db, user.id);
    if (conn) {
      try { await deleteEvent(await accessTokenFor(db, env, conn), act.google_event_id); }
      catch (e) { return jsonError(502, "google_error", e instanceof Error ? e.message : "Smazání události v Google Kalendáři selhalo."); }
    }
    await supabase.from("activities").update({ google_event_id: null, meet_url: null }).eq("id", act.id);
  }
  return NextResponse.json({ data: { deleted: true } });
}
