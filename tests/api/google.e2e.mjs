// E2E Google integrace. Backend = falešný PostgREST + falešný Google (přes preload, který přesměruje googleapis.com).
import fs from 'node:fs'; import os from 'node:os'; import crypto from 'node:crypto'; import { spawn } from 'node:child_process';
import { decryptSecret } from '../../src/lib/google/crypto.ts';
const REPO = process.argv[2] ?? process.cwd(); const PORT = process.env.TEST_PORT ?? '3130'; const BASE = `http://localhost:${PORT}`; const PG = 54380, GG = 54381;
const uuid = () => crypto.randomUUID(); const b64u = (s) => Buffer.from(s).toString('base64url'); const iso = (d = 0) => new Date(Date.now() + d * 864e5).toISOString(); const day = (d = 0) => iso(d).slice(0, 10);
const W = uuid(), U = uuid(), P = uuid(), S1 = uuid(), PERSON = uuid(), ORG = uuid(), DEAL = uuid(), A_OK = uuid(), A_NOTIME = uuid();
const authUser = { id: U, aud: 'authenticated', role: 'authenticated', email: 'lukas@nexari.cz', app_metadata: {}, user_metadata: {}, created_at: iso(-9) };
const act = (id, subject, time) => ({ id, workspace_id: W, type: 'meeting', subject, note: 'Probrat nabídku', result: null, due_date: day(3), due_time: time, duration_min: 45, done: false, done_at: null, deal_id: DEAL, person_id: PERSON, organization_id: ORG, assigned_to: U, created_at: iso(-1), google_event_id: null, meet_url: null, attendee_email: null });
const seed = { authUser, tables: {
  workspaces: [{ id: W, name: 'Nexari' }], profiles: [{ id: U, workspace_id: W, full_name: 'Lukáš', email: 'lukas@nexari.cz', avatar_url: null, role: 'admin', created_at: iso(-30) }],
  pipelines: [{ id: P, workspace_id: W, name: 'Prodej', position: 0 }], stages: [{ id: S1, pipeline_id: P, name: 'Lead', position: 0, probability: 10, rotting_days: 14 }],
  organizations: [{ id: ORG, workspace_id: W, name: 'Firma s.r.o.', ico: null, web: null, address: null, owner_id: U, created_at: iso(-20) }],
  persons: [{ id: PERSON, workspace_id: W, first_name: 'Klient', last_name: 'Test', email: 'klient@firma.cz', phone: null, position: null, web: null, organization_id: ORG, owner_id: U, created_at: iso(-10) }],
  deals: [{ id: DEAL, workspace_id: W, pipeline_id: P, stage_id: S1, title: 'Velký deal', value: 1000, currency: 'CZK', status: 'open', person_id: PERSON, organization_id: ORG, owner_id: U, created_at: iso(-5), updated_at: iso(-1), stage_changed_at: iso(-5), position: 0 }],
  activities: [act(A_OK, 'Online schůzka', '10:00:00'), act(A_NOTIME, 'Schůzka bez času', null)],
  google_connections: [], emails: [], notes: [], labels: [], deal_history: [], deal_labels: [], person_labels: [], organization_labels: [] } };
const S = fs.mkdtempSync(os.tmpdir() + '/nxd-google-'); fs.writeFileSync(S + '/seed.json', JSON.stringify(seed)); fs.writeFileSync(S + '/log', '');
const pg = spawn('node', [REPO + '/tests/api/fake-postgrest.cjs', S + '/seed.json', S + '/log', String(PG)], { stdio: 'inherit' });
const gg = spawn('node', [REPO + '/tests/api/fake-google.cjs', String(GG)], { stdio: 'inherit' }); await new Promise((r) => setTimeout(r, 800));
const table = async (t) => (await fetch(`http://127.0.0.1:${PG}/rest/v1/${t}`)).json();
const glog = async () => (await fetch(`http://127.0.0.1:${GG}/__ctl/log`)).json();
const gctl = (p, body) => fetch(`http://127.0.0.1:${GG}/__ctl${p}`, { method: 'POST', body: body ? JSON.stringify(body) : undefined });

let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const jwt = `${b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${b64u(JSON.stringify({ sub: U, aud: 'authenticated', role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600, email: 'lukas@nexari.cz' }))}.sig`;
const session = { access_token: jwt, refresh_token: 'r', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, token_type: 'bearer', user: authUser };
const SESSION = 'sb-127-auth-token=base64-' + Buffer.from(JSON.stringify(session)).toString('base64url');
const call = (method, path, { cookie = SESSION, body, headers = {} } = {}) => fetch(BASE + path, { method, redirect: 'manual', headers: { ...(cookie ? { cookie } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });

try {
  // ===== bez přihlášení
  let r = await call('GET', '/api/google/connect', { cookie: null }); ok(r.status === 307 && (r.headers.get('location') ?? '').includes('/login'), 'connect bez přihlášení → /login');
  r = await call('POST', '/api/google/sync', { cookie: null }); ok(r.status === 401, 'sync bez přihlášení → 401');
  r = await call('POST', '/api/google/meet', { cookie: null, body: { activity_id: A_OK } }); ok(r.status === 401, 'meet bez přihlášení → 401');
  r = await call('POST', '/api/google/disconnect', { cookie: null }); ok(r.status === 401, 'disconnect bez přihlášení → 401');
  r = await call('GET', '/api/google/sync', { cookie: null }); ok(r.status === 401, 'cron sync bez CRON_SECRET → 401');
  r = await call('GET', '/api/google/sync', { cookie: null, headers: { authorization: 'Bearer spatny' } }); ok(r.status === 401, 'cron sync se špatným tajemstvím → 401');

  // ===== propojení
  r = await call('POST', '/api/google/meet', { body: { activity_id: A_OK } }); ok(r.status === 409 && (await r.json()).error.code === 'not_connected', 'meet bez připojeného účtu → 409');
  r = await call('POST', '/api/google/sync'); ok(r.status === 404, 'sync bez připojeného účtu → 404');
  r = await call('GET', '/api/google/connect'); const loc = new URL(r.headers.get('location'));
  const state = loc.searchParams.get('state'); const setCookie = r.headers.get('set-cookie') ?? '';
  ok(r.status === 307 && loc.hostname === 'accounts.google.com' && loc.searchParams.get('client_id') === 'test-client' && loc.searchParams.get('access_type') === 'offline' && loc.searchParams.get('login_hint') === 'lukas@nexari.cz', 'connect → přesměrování na Google (offline přístup, nápověda účtu)');
  ok(loc.searchParams.get('redirect_uri') === `${BASE}/api/google/callback` && loc.searchParams.get('scope').includes('gmail.readonly') && loc.searchParams.get('scope').includes('calendar.events'), 'správná redirect_uri a oprávnění');
  ok(/nxd_google_state=/.test(setCookie) && /httponly/i.test(setCookie), 'stav proti CSRF v httpOnly cookie');
  const stateCookie = 'nxd_google_state=' + state;

  r = await call('GET', '/api/google/callback?code=good-code&state=jiny', { cookie: `${SESSION}; ${stateCookie}` }); ok((r.headers.get('location') ?? '').includes('google=state'), 'callback s cizím stavem (CSRF) → odmítnuto');
  r = await call('GET', '/api/google/callback?code=good-code&state=' + state, { cookie: SESSION }); ok((r.headers.get('location') ?? '').includes('google=state'), 'callback bez stavové cookie → odmítnuto');
  r = await call('GET', '/api/google/callback?error=access_denied&state=' + state, { cookie: `${SESSION}; ${stateCookie}` }); ok((r.headers.get('location') ?? '').includes('google=denied'), 'zrušení souhlasu → google=denied');
  r = await call('GET', '/api/google/callback?code=partial-code&state=' + state, { cookie: `${SESSION}; ${stateCookie}` }); ok((r.headers.get('location') ?? '').includes('google=scopes') && (await table('google_connections')).length === 0, 'chybějící oprávnění → nic se neuloží');
  r = await call('GET', '/api/google/callback?code=bad&state=' + state, { cookie: `${SESSION}; ${stateCookie}` }); ok((r.headers.get('location') ?? '').includes('google=error'), 'neplatný kód → google=error');

  r = await call('GET', '/api/google/callback?code=good-code&state=' + state, { cookie: `${SESSION}; ${stateCookie}` });
  ok((r.headers.get('location') ?? '').includes('google=connected'), 'úspěšné propojení → google=connected');
  const conns = await table('google_connections'); const c = conns[0];
  ok(conns.length === 1 && c.google_email === 'lukas@nexari.cz' && c.user_id === U && c.workspace_id === W, 'připojení uloženo (e-mail malými písmeny, správný uživatel a workspace)');
  ok(!JSON.stringify(c).includes('at-1') && !JSON.stringify(c).includes('rt-1') && decryptSecret(c.access_token_enc, 'test-token-key') === 'at-1' && decryptSecret(c.refresh_token_enc, 'test-token-key') === 'rt-1', 'tokeny jsou v databázi šifrované (a dešifrovatelné serverem)');

  // první synchronizace běží na pozadí (after) → počkáme na e-maily
  let emails = []; for (let i = 0; i < 30 && emails.length < 2; i++) { await new Promise((x) => setTimeout(x, 500)); emails = await table('emails'); }
  ok(emails.length === 2, `první synchronizace stáhla 2 e-maily s kontaktem a ignorovala newsletter (${emails.length})`);
  const inM = emails.find((e) => e.direction === 'in'), outM = emails.find((e) => e.direction === 'out');
  ok(inM?.person_id === PERSON && inM?.organization_id === ORG && inM?.deal_id === DEAL && inM?.workspace_id === W && inM?.user_id === U, 'přijatý e-mail je napojen na osobu, firmu a deal');
  ok(outM?.to_emails.includes('klient@firma.cz') && outM?.subject === 'Re: Dotaz na nabídku' && outM?.body_text.includes('Text zprávy g2'), 'odeslaný e-mail má příjemce, předmět a tělo');
  ok((await table('google_connections'))[0].gmail_history_id === '1000' && (await table('google_connections'))[0].last_sync_at, 'uložen historyId a čas synchronizace');

  // ===== přírůstková synchronizace
  await gctl('/add-mail', { id: 'g4', threadId: 't-g4', internalDate: String(Date.now()), snippet: 'nový', payload: { mimeType: 'text/plain', headers: [{ name: 'From', value: 'Klient <klient@firma.cz>' }, { name: 'To', value: 'lukas@nexari.cz' }, { name: 'Subject', value: 'Nová zpráva' }], body: { data: b64u('Čerstvý e-mail') } } });
  await gctl('/reset');
  r = await call('POST', '/api/google/sync'); let j = await r.json(); ok(r.status === 200 && j.data.skipped === true, 'sync hned po synchronizaci je přeskočen (limit 90 s)');
  r = await call('POST', '/api/google/sync?force=1'); j = await r.json(); ok(r.status === 200 && j.data.mode === 'incremental' && j.data.added === 1, `vynucená synchronizace stáhla jen nový e-mail (${JSON.stringify(j.data)})`);
  emails = await table('emails'); ok(emails.length === 3 && emails.some((e) => e.subject === 'Nová zpráva'), 'nový e-mail je v CRM, starší nejsou duplicitní');
  r = await call('POST', '/api/google/sync?force=1'); j = await r.json(); ok(j.data.added === 0 && (await table('emails')).length === 3, 'opakovaná synchronizace nic nepřidá (žádné duplicity)');

  // ===== obnovení tokenu
  await fetch(`http://127.0.0.1:${PG}/rest/v1/google_connections?id=eq.${c.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ access_expires_at: iso(-1) }) });
  await gctl('/reset'); r = await call('POST', '/api/google/sync?force=1'); const refreshed = (await table('google_connections'))[0];
  ok(r.status === 200 && decryptSecret(refreshed.access_token_enc, 'test-token-key') === 'at-refreshed' && decryptSecret(refreshed.refresh_token_enc, 'test-token-key') === 'rt-1', 'vypršený access token se obnoví přes refresh token');
  ok((await glog()).some((x) => x.path === '/token') && (await glog()).filter((x) => x.host === 'gmail.googleapis.com').every((x) => x.auth === 'Bearer at-refreshed'), 'další volání Gmailu už jdou s novým tokenem');

  // ===== Google Meet
  await gctl('/reset');
  r = await call('POST', '/api/google/meet', { body: { activity_id: A_NOTIME } }); ok(r.status === 422 && (await r.json()).error.code === 'missing_time', 'meet bez času aktivity → 422');
  r = await call('POST', '/api/google/meet', { body: { activity_id: A_OK, attendee_email: 'neni-email' } }); ok(r.status === 400, 'meet s neplatným e-mailem → 400');
  r = await call('POST', '/api/google/meet', { body: { activity_id: uuid() } }); ok(r.status === 404, 'meet u neexistující aktivity → 404');
  r = await call('POST', '/api/google/meet', { body: { activity_id: A_OK, attendee_email: 'Klient@Firma.cz' } }); j = await r.json();
  ok(r.status === 200 && /^https:\/\/meet\.google\.com\//.test(j.data.meet_url) && j.data.event_id && j.data.invited === 'klient@firma.cz', `vytvořena událost s Meetem a pozvánkou (${j.data?.meet_url})`);
  const created = (await glog()).find((x) => x.method === 'POST' && x.path.includes('/events')); const ev = JSON.parse(created.body);
  ok(created.query.includes('conferenceDataVersion=1') && created.query.includes('sendUpdates=all') && ev.attendees[0].email === 'klient@firma.cz' && ev.conferenceData.createRequest.conferenceSolutionKey.type === 'hangoutsMeet', 'Google dostal žádost o Meet, pozvánku (sendUpdates=all) a účastníka');
  ok(ev.start.dateTime === `${day(3)}T10:00:00` && ev.end.dateTime === `${day(3)}T10:45:00` && ev.start.timeZone === 'Europe/Prague' && ev.summary === 'Online schůzka' && ev.description.includes('Velký deal'), 'správný čas, délka 45 min, časové pásmo a popis s dealem');
  let a1 = (await table('activities')).find((a) => a.id === A_OK); ok(a1.google_event_id === j.data.event_id && a1.meet_url === j.data.meet_url && a1.attendee_email === 'klient@firma.cz', 'aktivita má uložené id události, odkaz na Meet a účastníka');
  await gctl('/reset');
  await fetch(`http://127.0.0.1:${PG}/rest/v1/activities?id=eq.${A_OK}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ due_time: '14:30:00', subject: 'Přesunutá schůzka' }) });
  r = await call('POST', '/api/google/meet', { body: { activity_id: A_OK } }); j = await r.json();
  const gl = await glog(); ok(r.status === 200 && gl.some((x) => x.method === 'PATCH') && !gl.some((x) => x.method === 'POST' && x.path.includes('/events')), 'změna termínu událost upraví (nezakládá novou)');
  ok(JSON.parse(gl.find((x) => x.method === 'PATCH').body).start.dateTime === `${day(3)}T14:30:00` && j.data.meet_url === a1.meet_url, 'nový čas v kalendáři, odkaz na Meet zůstal stejný');
  r = await call('DELETE', `/api/google/meet?activity_id=${A_OK}`); a1 = (await table('activities')).find((a) => a.id === A_OK);
  ok(r.status === 200 && (await glog()).some((x) => x.method === 'DELETE') && a1.google_event_id === null && a1.meet_url === null, 'smazání zruší událost v kalendáři a vyčistí aktivitu');
  r = await call('DELETE', '/api/google/meet'); ok(r.status === 400, 'DELETE bez activity_id → 400');

  // ===== odpojení
  await gctl('/reset'); r = await call('POST', '/api/google/disconnect'); ok(r.status === 200 && (await table('google_connections')).length === 0, 'odpojení smaže připojení');
  ok((await glog()).some((x) => x.path === '/revoke' && x.query.includes('rt-1')), 'refresh token odvolán u Googlu');
  ok((await table('emails')).length === 3, 'stažené e-maily v CRM po odpojení zůstávají');
  r = await call('POST', '/api/google/meet', { body: { activity_id: A_OK } }); ok(r.status === 409, 'po odpojení meet → 409');

  // ===== CRON
  r = await call('GET', '/api/google/sync', { cookie: null, headers: { authorization: 'Bearer test-cron' } }); j = await r.json(); ok(r.status === 200 && j.data.connections === 0, 'cron s platným CRON_SECRET projde (bez připojení nic nedělá)');
} catch (e) { fail++; console.log('FAIL výjimka testu:', e.stack); }
pg.kill(); gg.kill();
console.log(`\nVÝSLEDEK Google: ${pass} PASS, ${fail} FAIL`); process.exit(fail ? 1 : 0);
