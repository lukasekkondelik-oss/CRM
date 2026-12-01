// Rozdělení domén: nexdeals.online = úvodní stránka, app.nexdeals.online = aplikace.
// Zapíná se až nastavením NEXT_PUBLIC_APP_URL (např. https://app.nexdeals.online). Bez ní se chování aplikace nemění.

export type HostAction = { type: "next" } | { type: "rewrite"; to: string } | { type: "redirect"; to: string };

/** Co na hlavní (marketingové) doméně obsluhujeme sami; vše ostatní patří aplikaci. */
export const MARKETING_PATHS = ["/uvod", "/ochrana-udaju", "/podminky", "/robots.txt", "/sitemap.xml", "/manifest.webmanifest"];
/** Tyhle cesty zůstávají funkční na každé doméně (API klíče, MCP a OAuth konektory, potvrzovací odkazy z e-mailu). */
export const SHARED_PREFIXES = ["/api", "/.well-known", "/oauth", "/auth"];

const inPrefix = (path: string, list: string[]) => list.some((p) => path === p || path.startsWith(p + "/"));

/** Hlavní doména odvozená z adresy aplikace: app.nexdeals.online → nexdeals.online (+ www). */
export function marketingHostsFor(appUrl: string | null | undefined): string[] {
  if (!appUrl) return [];
  try {
    const host = new URL(appUrl).hostname;
    if (!host.startsWith("app.")) return [];
    const apex = host.slice(4);
    return [apex, `www.${apex}`];
  } catch { return []; }
}

/** Veřejná adresa úvodní stránky (pro sitemap, odkazy). */
export function marketingOrigin(appUrl: string | null | undefined, fallback = "https://nexdeals.online"): string {
  const apex = marketingHostsFor(appUrl)[0];
  return apex ? `https://${apex}` : fallback;
}

/** Hlavní domény, kde se úvodní stránka ukáže i bez samostatné domény aplikace. */
export const DEFAULT_MARKETING_HOSTS = ["nexdeals.online", "www.nexdeals.online"];

/**
 * `hasSession` = v cookies je přihlášení. Bez nastavené domény aplikace (NEXT_PUBLIC_APP_URL) se na hlavní doméně na `/`
 * ukáže úvodní stránka jen nepřihlášeným; přihlášení jdou rovnou do aplikace a nic se nepřesměrovává.
 */
export function hostAction(host: string, path: string, search: string, appUrl: string | null | undefined, hasSession = false): HostAction {
  const marketing = marketingHostsFor(appUrl);
  if (!appUrl || !marketing.length) {
    const h = host.split(":")[0].toLowerCase();
    return path === "/" && !hasSession && DEFAULT_MARKETING_HOSTS.includes(h) ? { type: "rewrite", to: "/uvod" } : { type: "next" };
  }
  if (!marketing.includes(host.split(":")[0].toLowerCase())) return { type: "next" };
  if (path === "/") return { type: "rewrite", to: "/uvod" };
  if (inPrefix(path, MARKETING_PATHS) || inPrefix(path, SHARED_PREFIXES)) return { type: "next" };
  return { type: "redirect", to: `${appUrl.replace(/\/$/, "")}${path}${search}` };
}

/** Odkaz do aplikace (přihlášení, registrace): absolutní, pokud je aplikace na vlastní doméně. */
export function appHref(path: string, appUrl: string | null | undefined = process.env.NEXT_PUBLIC_APP_URL): string {
  return `${(appUrl ?? "").replace(/\/$/, "")}${path}`;
}
