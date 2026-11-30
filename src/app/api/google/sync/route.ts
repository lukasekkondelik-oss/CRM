import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient, googleEnv, loadConnection, syncConnection, type ConnectionRow } from "@/lib/google/server";
import { jsonError, notConfigured, sessionUser } from "@/lib/google/http";

export const maxDuration = 60;

/** Synchronizace e-mailů přihlášeného uživatele (volá ji aplikace při otevření a tlačítko „Synchronizovat“). Minimálně 90 s mezi během, pokud se nevynutí. */
export async function POST(req: NextRequest) {
  const { user } = await sessionUser();
  if (!user) return jsonError(401, "unauthorized", "Nejsi přihlášený.");
  const env = googleEnv();
  if (!env) return notConfigured();
  const db = createAdminClient();
  const conn = await loadConnection(db, user.id);
  if (!conn) return jsonError(404, "not_connected", "Google účet není připojený.");
  const force = new URL(req.url).searchParams.get("force") === "1";
  if (!force && conn.last_sync_at && Date.now() - Date.parse(conn.last_sync_at) < 90_000) return NextResponse.json({ data: { skipped: true, added: 0 } });
  const r = await syncConnection(db, env, conn);
  if ("error" in r) return jsonError(502, "sync_failed", r.error);
  return NextResponse.json({ data: { skipped: false, mode: r.mode, scanned: r.scanned, added: r.added } });
}

/** Pravidelná synchronizace všech schránek (Vercel Cron posílá `Authorization: Bearer $CRON_SECRET`). */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return jsonError(401, "unauthorized", "Neplatný CRON_SECRET.");
  const env = googleEnv();
  if (!env) return notConfigured();
  const db = createAdminClient();
  const { data } = await db.from("google_connections").select("*").order("last_sync_at", { ascending: true, nullsFirst: true }).limit(50);
  const started = Date.now();
  let added = 0, failed = 0;
  for (const c of (data ?? []) as ConnectionRow[]) {
    if (Date.now() - started > 45_000) break; // zbytek dojde příště
    const r = await syncConnection(db, env, c);
    if ("error" in r) failed++; else added += r.added;
  }
  return NextResponse.json({ data: { connections: (data ?? []).length, added, failed } });
}
