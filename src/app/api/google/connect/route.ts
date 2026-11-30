import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { publicOrigin } from "@/lib/oauth/server";
import { authUrl, redirectUriFor } from "@/lib/google/oauth";
import { googleEnv } from "@/lib/google/server";
import { sessionUser } from "@/lib/google/http";

/** Začátek propojení: přesměruje na přihlášení k Google (stav proti CSRF jde do krátké httpOnly cookie). */
export async function GET(req: NextRequest) {
  const origin = publicOrigin(req);
  const { user } = await sessionUser();
  if (!user) return NextResponse.redirect(`${origin}/login?next=${encodeURIComponent("/nastaveni?tab=google")}`);
  const env = googleEnv();
  if (!env) return NextResponse.redirect(`${origin}/nastaveni?tab=google&google=not_configured`);

  const state = randomBytes(24).toString("base64url");
  (await cookies()).set("nxd_google_state", state, { httpOnly: true, sameSite: "lax", secure: origin.startsWith("https"), path: "/api/google", maxAge: 600 });
  return NextResponse.redirect(authUrl(env.creds, redirectUriFor(origin), state, user.email));
}
