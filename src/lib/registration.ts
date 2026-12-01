import "server-only";

/**
 * Je registrace otevřená pro každého? Čte veřejnou funkci `registration_open()` (vrací jen boolean).
 * Odpověď se na 60 s cachuje, takže úvodní stránka zůstává rychlá; při chybě se bere jako ZAVŘENO.
 * Přepnutí: `update app_settings set value = 'true' where key = 'registration_open'` (viz README).
 */
export async function getRegistrationOpen(): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return false;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/registration_open`, {
      method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: "{}",
      next: { revalidate: 60 }, signal: AbortSignal.timeout(4000),
    });
    return res.ok && (await res.json()) === true;
  } catch { return false; }
}
