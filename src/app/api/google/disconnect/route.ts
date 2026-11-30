import { NextResponse } from "next/server";
import { decryptSecret } from "@/lib/google/crypto";
import { revokeToken } from "@/lib/google/oauth";
import { createAdminClient, googleEnv, loadConnection } from "@/lib/google/server";
import { jsonError, sessionUser } from "@/lib/google/http";

/** Odpojí Google účet: odvolá token u Googlu a smaže připojení. Už stažené e-maily v CRM zůstávají (jdou smazat zvlášť). */
export async function POST() {
  const { user } = await sessionUser();
  if (!user) return jsonError(401, "unauthorized", "Nejsi přihlášený.");
  const db = createAdminClient();
  const conn = await loadConnection(db, user.id);
  if (conn) {
    const env = googleEnv();
    if (env) { try { await revokeToken(decryptSecret(conn.refresh_token_enc, env.tokenKey)); } catch { /* best-effort */ } }
    await db.from("google_connections").delete().eq("id", conn.id).eq("user_id", user.id);
  }
  return NextResponse.json({ data: { disconnected: true } });
}
