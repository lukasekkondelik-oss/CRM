// Preload pro dev server v testech: přesměruje serverová volání na Google (OAuth, Kalendář, Gmail) na falešný Google server.
const PORT = process.env.FAKE_GOOGLE_PORT;
const HOSTS = ['oauth2.googleapis.com', 'openidconnect.googleapis.com', 'www.googleapis.com', 'gmail.googleapis.com'];
if (PORT) {
  const orig = globalThis.fetch;
  globalThis.fetch = (input, init) => {
    const href = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    try { const u = new URL(href); if (HOSTS.includes(u.hostname)) return orig(`http://127.0.0.1:${PORT}/${u.hostname}${u.pathname}${u.search}`, init); } catch { /* ne URL */ }
    return orig(input, init);
  };
}
