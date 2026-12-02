/** Odkaz na stránku klienta (Notion apod.): doplní https://, ověří, že jde o http(s) adresu. Vrací null pro neplatný vstup. */
export function normalizeUrl(input: string): string | null {
  const v = input.trim();
  if (!v) return null;
  const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(withScheme);
    if ((u.protocol !== "https:" && u.protocol !== "http:") || !u.hostname.includes(".") || withScheme.length > 500 || /\s/.test(withScheme)) return null;
    return u.toString();
  } catch { return null; }
}

/** Čitelný název odkazu: „notion.so“ místo celé adresy. */
export const urlHost = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };
