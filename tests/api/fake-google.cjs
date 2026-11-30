// Falešný Google (OAuth token endpoint, userinfo, Kalendář s Meetem, Gmail) pro e2e testy. Argumenty: <port>
const http = require('http');
const PORT = +process.argv[2];
const SCOPES = 'openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/gmail.readonly';
const b64 = (s) => Buffer.from(s).toString('base64url');
const msg = (id, from, to, subject, ms) => ({ id, threadId: 't-' + id, internalDate: String(ms), snippet: 'Úryvek ' + id, payload: { mimeType: 'text/plain', headers: [{ name: 'From', value: from }, { name: 'To', value: to }, { name: 'Subject', value: subject }], body: { data: b64('Text zprávy ' + id) } } });
const now = Date.now();
let messages = [msg('g1', 'Klient Test <klient@firma.cz>', 'lukas@nexari.cz', 'Dotaz na nabídku', now - 3e6), msg('g2', 'lukas@nexari.cz', 'klient@firma.cz', 'Re: Dotaz na nabídku', now - 2e6), msg('g3', 'newsletter@spam.cz', 'lukas@nexari.cz', 'Akce -50 %', now - 1e6)];
let history = []; let historyId = 1000; let events = {}; let seq = 0; let log = [];

http.createServer((req, res) => {
  let body = ''; req.on('data', (c) => (body += c)); req.on('end', () => {
    const u = new URL(req.url, 'http://x'); const [, host, ...rest] = u.pathname.split('/'); const path = '/' + rest.join('/');
    const send = (code, o) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(o === undefined ? undefined : JSON.stringify(o)); };
    const json = () => { try { return JSON.parse(body); } catch { return {}; } };
    if (host === '__ctl') { // řízení testu
      if (path === '/log') return send(200, log);
      if (path === '/reset') { log = []; return send(200, {}); }
      if (path === '/add-mail') { const m = json(); messages.push(m); history.push(m.id); historyId++; return send(200, {}); }
      return send(404, {});
    }
    const auth = req.headers.authorization || '';
    log.push({ host, method: req.method, path, query: u.search, auth, body: body.slice(0, 2000) });
    if (host === 'oauth2.googleapis.com' && path === '/token') {
      const p = new URLSearchParams(body);
      if (p.get('grant_type') === 'authorization_code') {
        if (p.get('code') === 'good-code') return send(200, { access_token: 'at-1', refresh_token: 'rt-1', expires_in: 3600, scope: SCOPES });
        if (p.get('code') === 'partial-code') return send(200, { access_token: 'at-p', refresh_token: 'rt-p', expires_in: 3600, scope: 'openid https://www.googleapis.com/auth/userinfo.email' });
        return send(400, { error: 'invalid_grant', error_description: 'Bad code' });
      }
      if (p.get('grant_type') === 'refresh_token') return p.get('refresh_token') === 'rt-1' ? send(200, { access_token: 'at-refreshed', expires_in: 3600, scope: SCOPES }) : send(400, { error: 'invalid_grant' });
    }
    if (host === 'oauth2.googleapis.com' && path === '/revoke') return send(200, {});
    if (host === 'openidconnect.googleapis.com') return auth.startsWith('Bearer at-') ? send(200, { email: 'Lukas@Nexari.cz' }) : send(401, {});
    if (!auth.startsWith('Bearer at-')) return send(401, { error: { message: 'Invalid Credentials' } });
    if (host === 'www.googleapis.com') {
      const m = path.match(/^\/calendar\/v3\/calendars\/primary\/events(?:\/([^/]+))?$/); if (!m) return send(404, {});
      const id = m[1];
      if (req.method === 'POST') { const b = json(); const eid = 'ev-' + ++seq; events[eid] = b; return send(200, { id: eid, htmlLink: 'https://calendar.google.com/event?eid=' + eid, hangoutLink: b.conferenceData ? `https://meet.google.com/aaa-bbbb-${seq.toString().padStart(3, 'c')}` : undefined, ...b }); }
      if (req.method === 'PATCH') { if (!events[id]) return send(404, { error: { message: 'Not Found' } }); events[id] = { ...events[id], ...json() }; return send(200, { id, hangoutLink: 'https://meet.google.com/aaa-bbbb-ccc', ...events[id] }); }
      if (req.method === 'DELETE') { if (id === 'gone') return send(410, { error: { message: 'Resource has been deleted' } }); delete events[id]; return send(204); }
      if (req.method === 'GET') return events[id] ? send(200, { id, ...events[id] }) : send(404, {});
    }
    if (host === 'gmail.googleapis.com') {
      if (path.endsWith('/profile')) return send(200, { emailAddress: 'lukas@nexari.cz', historyId: String(historyId) });
      if (path.endsWith('/history')) { if (u.searchParams.get('startHistoryId') === 'expired') return send(404, { error: { message: 'History expired' } }); return send(200, { history: [{ messagesAdded: history.map((id) => ({ message: { id } })) }], historyId: String(historyId) }); }
      if (path.endsWith('/messages')) { const q = u.searchParams.get('q') || ''; const addrs = [...q.matchAll(/(?:from|to|cc):(\S+)/g)].map((x) => x[1]); return send(200, { messages: messages.filter((m) => addrs.some((a) => JSON.stringify(m.payload.headers).includes(a))).map((m) => ({ id: m.id })) }); }
      const mm = path.match(/\/messages\/([^/]+)$/); if (mm) { const m = messages.find((x) => x.id === mm[1]); return m ? send(200, m) : send(404, { error: { message: 'Not found' } }); }
    }
    send(404, { error: { message: 'neznámá cesta ' + host + path } });
  });
}).listen(PORT);
