import { NextResponse, after, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { publicOrigin } from "@/lib/oauth/server";
import { encryptSecret } from "@/lib/google/crypto";
import { exchangeCode, fetchGoogleEmail, hasAllScopes, redirectUriFor } from "@/lib/google/oauth";
import { createAdminClient, googleEnv, loadConnection, syncConnection } from "@/lib/google/server";
import { sessionUser } from "@/lib/google/http";

export const maxDuration = 60;

/** Návrat z Google: výměna kódu za tokeny, uložení (šifrovaně) a první synchronizace na pozadí. */
export async function GET(req: NextRequest) {
  const origin = publicOrigin(req);
  const back = (q: string) => NextResponse.redirect(`${origin}/nastaveni?tab=google&${q}`);
  const { supabase, user } = await sessionUser();
  if (!user) return NextResponse.redirect(`${origin}/login`);
  const env = googleEnv();
  if (!env) return back("google=not_configured");

  const url = new URL(req.url);
  const jar = await cookies();
  const expected = jar.get("nxd_google_state")?.value;
  jar.delete({ name: "nxd_google_state", path: "/api/google" });
  if (url.searchParams.get("error")) return back(`google=denied`);
  const code = url.searchParams.get("code");
  if (!code || !expected || url.searchParams.get("state") !== expected) return back("google=state");

  try {
    const t = await exchangeCode(env.creds, code, redirectUriFor(origin));
    if (!hasAllScopes(t.scope)) return back("google=scopes");
    const db = createAdminClient();
    const existing = await loadConnection(db, user.id);
    const refresh = t.refresh_token;
    if (!refresh && !existing) return back("google=norefresh");
    const { data: profile } = await supabase.from("profiles").select("workspace_id").eq("id", user.id).maybeSingle();
    if (!profile) return back("google=profile");
    const email = await fetchGoogleEmail(t.access_token);
    const row = {
      workspace_id: profile.workspace_id as string, user_id: user.id, google_email: email, scopes: (t.scope ?? "").split(" "),
      access_token_enc: encryptSecret(t.access_token, env.tokenKey),
      ...(refresh ? { refresh_token_enc: encryptSecret(refresh, env.tokenKey) } : {}),
      access_expires_at: new Date(Date.now() + t.expires_in * 1000).toISOString(), sync_error: null,
      // jiný Google účet než dřív → začít synchronizaci od nuly
      ...(existing && existing.google_email !== email ? { gmail_history_id: null, last_sync_at: null } : {}),
    };
    const { error } = existing
      ? await db.from("google_connections").update(row).eq("id", existing.id)
      : await db.from("google_connections").insert({ ...row, refresh_token_enc: encryptSecret(refresh!, env.tokenKey) });
    if (error) return back("google=save");
    const conn = await loadConnection(db, user.id);
    if (conn) after(() => syncConnection(db, env, conn).then(() => undefined));
    return back("google=connected");
  } catch {
    return back("google=error");
  }
}
