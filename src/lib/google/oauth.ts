// Google OAuth 2.0 (autorizační kód + offline přístup). Volání přes fetch, bez externí knihovny.

export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.events", // události a Google Meet
  "https://www.googleapis.com/auth/gmail.readonly",   // čtení e-mailů (jen zprávy s kontakty z CRM se ukládají)
];

export interface GoogleCreds { clientId: string; clientSecret: string }
type F = typeof fetch;

export const redirectUriFor = (origin: string) => `${origin}/api/google/callback`;

export function authUrl(c: GoogleCreds, redirectUri: string, state: string, loginHint?: string | null): string {
  const p = new URLSearchParams({
    client_id: c.clientId, redirect_uri: redirectUri, response_type: "code", scope: GOOGLE_SCOPES.join(" "),
    access_type: "offline", prompt: "consent", include_granted_scopes: "true", state,
  });
  if (loginHint) p.set("login_hint", loginHint);
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

export interface TokenResponse { access_token: string; refresh_token?: string; expires_in: number; scope?: string; id_token?: string }

async function tokenCall(f: F, body: Record<string, string>): Promise<TokenResponse> {
  const res = await f("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.access_token) throw new Error(`Google OAuth: ${j.error_description ?? j.error ?? res.status}`);
  return j as TokenResponse;
}

export const exchangeCode = (c: GoogleCreds, code: string, redirectUri: string, f: F = fetch) =>
  tokenCall(f, { code, client_id: c.clientId, client_secret: c.clientSecret, redirect_uri: redirectUri, grant_type: "authorization_code" });

export const refreshAccessToken = (c: GoogleCreds, refreshToken: string, f: F = fetch) =>
  tokenCall(f, { refresh_token: refreshToken, client_id: c.clientId, client_secret: c.clientSecret, grant_type: "refresh_token" });

export async function fetchGoogleEmail(accessToken: string, f: F = fetch): Promise<string> {
  const res = await f("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${accessToken}` } });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.email) throw new Error("Google: nepodařilo se zjistit e-mail účtu.");
  return String(j.email).toLowerCase();
}

export async function revokeToken(token: string, f: F = fetch): Promise<void> {
  try { await f(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, { method: "POST" }); } catch { /* odvolání je best-effort */ }
}

/** Splnila aplikace všechna potřebná oprávnění (uživatel je v souhlasu mohl odškrtnout)? */
export const hasAllScopes = (granted: string | undefined) => {
  const g = new Set((granted ?? "").split(" "));
  return GOOGLE_SCOPES.filter((s) => s.startsWith("https://")).every((s) => g.has(s));
};
