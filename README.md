# nexdeals

CRM zaměřené na prodejní pipeline, dealy a aktivity (funkčně podobné Pipedrive). UI je česky, měna CZK.
Stack: Next.js 16 (App Router) + TypeScript, Supabase (Postgres, Auth, RLS), Tailwind CSS v4, @dnd-kit, Recharts.

## Rychlý start

1. **Supabase projekt** – vytvoř na [supabase.com](https://supabase.com).
2. **Schéma** – v Supabase → SQL Editor spusť postupně všechny soubory ze `supabase/migrations/` (podle pořadí v názvu):
   `…000000_init.sql`, `…000100_harden_functions.sql`, `…000200_phase6_invites_search.sql`
   (nebo `supabase db push` přes Supabase CLI). Každý soubor je jeden skript, který proběhne celý, nebo vůbec.
3. **Auth** – Authentication → URL Configuration: `Site URL` = `http://localhost:3000`
   a do `Redirect URLs` přidej `http://localhost:3000/auth/callback` (+ produkční URL z Vercelu).
   Pro rychlé testování můžeš v Authentication → Providers → Email vypnout „Confirm email“.
4. **Env** – `cp .env.example .env.local` a doplň `NEXT_PUBLIC_SUPABASE_URL` a `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
5. `npm install && npm run dev` → http://localhost:3000 → Registrace.

## Test databáze (bez Supabase)

`supabase/tests/` obsahuje napodobeninu Supabase `auth` schématu a smoke test RLS/triggerů pro čistý Postgres 15+:

```bash
createdb crm_test
psql crm_test -v ON_ERROR_STOP=1 -f supabase/tests/mock_supabase.sql
psql crm_test -v ON_ERROR_STOP=1 -f supabase/migrations/20261119000000_init.sql
psql crm_test -v ON_ERROR_STOP=1 -f supabase/tests/rls_smoke_test.sql
```

Hledej řádky `NOTICE: OK ...`; slovo `MELO SELHAT` se objeví jen při chybě.

## Stav

- **Fáze 1** – schéma, RLS, auth, onboarding, layout.
- **Fáze 2** – Pipeline Kanban (drag & drop, zóny Vyhráno/Prohráno, filtry, tabulkový pohled s hromadnými akcemi),
  CRUD dealů, detail dealu (`/dealy/[id]`).

- **Fáze 3** – Osoby a Firmy (hledání, řazení, stránkování), detaily s navázanými dealy, aktivitami a poznámkami,
  klikací `tel:`/`mailto:`, serverové hledání ve výběrech osob a firem.
- **Fáze 4** – Aktivity (Dnes / Po termínu / Tento týden / Vše, kalendář týden/měsíc), modal „Naplánovat další
  aktivitu?“, odznak v navigaci, další krok na kartě dealu.
- **Fáze 5** – Dashboard (KPI, funnel, výhry/prohry po měsících, seznamy, filtr období a vlastníka).
- **Fáze 6** – Nastavení (pipelines a fáze s drag & drop, labely, tým a pozvánky), globální hledání Ctrl/Cmd+K,
  import CSV s mapováním a náhledem, export CSV. Vyžaduje migraci `20261119000200_phase6_invites_search.sql`.

## API a Claude (MCP)

Aplikaci lze ovládat přes **REST API** (`/api/v1`) a **MCP server** (`/api/mcp`), takže s CRM umí pracovat Claude Code,
Claude Desktop, n8n, Make nebo vlastní skripty.

1. V Supabase spusť migraci `supabase/migrations/20261120000000_api_keys.sql`.
2. Ve Vercelu přidej tajnou proměnnou `SUPABASE_SERVICE_ROLE_KEY` (Supabase → Project Settings → API Keys → *service_role / secret*,
   v nastavení proměnné zaškrtni *Sensitive*) a proveď nový deploy. Klíč nikdy nedávej do proměnné s `NEXT_PUBLIC_`.
3. V aplikaci: **Nastavení → API a Claude** → vytvoř klíč (jen čtení, nebo čtení + zápis) a zkopíruj hotový příkaz:

```bash
claude mcp add --transport http nexdeals https://TVOJE-DOMENA/api/mcp --header "Authorization: Bearer nxd_…"
```

- Dokumentace endpointů: `/api/v1/openapi.json` (OpenAPI 3.1, veřejné, bez dat).
- Klíč jedná jménem svého uživatele, vidí jen jeho workspace a po odebrání uživatele z týmu přestane fungovat. V DB je jen SHA-256 otisk.
- Server používá service role (obchází RLS), proto je **každý dotaz explicitně omezený na `workspace_id` klíče**
  a test `npm run test:api` to u všech dotazů automaticky kontroluje.
- MCP záměrně nenabízí mazání dealů, osob ani firem. Limit: 120 požadavků/min na klíč.

### claude.ai (webový konektor, OAuth)

Bez klíčů a terminálu: v claude.ai → **Nastavení → Konektory → Přidat vlastní konektor** zadej adresu
`https://TVOJE-DOMENA/api/mcp` (pole OAuth Client ID/Secret nech prázdná), klikni **Připojit**, přihlas se do nexdeals
a na stránce souhlasu zvol *Jen čtení* nebo *Čtení a zápis*. Přístup lze kdykoli odvolat v Nastavení → API a Claude.

- Implementace OAuth 2.1 podle MCP specifikace: discovery (`/.well-known/oauth-protected-resource`, `/.well-known/oauth-authorization-server`),
  dynamická registrace klientů (`/oauth/register`), `/oauth/authorize` (souhlas), `/oauth/token`, `/oauth/revoke`.
- Jen veřejní klienti s **PKCE (S256)**; autorizační kód je jednorázový (10 min), access token platí 1 hodinu,
  refresh token se při každém použití **rotuje** a jeho znovupoužití odvolá celý přístup.
- Souhlas dává přihlášený uživatel a volí oprávnění; tokeny jednají jeho jménem. V DB jsou jen SHA-256 otisky.
- Vyžaduje migraci `20261121000000_oauth.sql` (je součástí `supabase/manual/apply_pending.sql`).

Testy: `npm test` (jednotkové), `npm run test:api` (e2e API a MCP proti falešnému PostgREST), `bash tests/api/run-oauth.sh` (e2e OAuth s prohlížečem a klientským kódem MCP SDK).


- **Fáze 7** – polish: skeletony všech sekcí, chybové stránky, tmavý toast, hlavičky zabezpečení, ikona, skip-link,
  výkon (líné načtení hledání a grafů, memoizované karty při tahu), kontrola mobilu a tmavého režimu.

## Dodání vyhraných dealů

Vyhraný deal zůstává aktivní, dokud se neodklikne „dodáno“. Stav dodání (`delivery_status`) je `in_progress`
(Pracuje se na tom – výchozí po výhře), `ongoing` (Běží – předplatné, volitelně `delivery_ends_on`) nebo `done` (Dodáno).
K dealu lze po celou dobu plánovat aktivity; v Pipeline → Tabulka je filtr „V realizaci / předplatné“.
Logiku hlídá DB trigger `deals_before_write` (migrace `20261122000100_deal_delivery.sql`, test `supabase/tests/deal_delivery_test.sql`);
API: `POST /deals/{id}/status` a `PATCH /deals/{id}` přijímají `delivery_status` / `delivery_ends_on`, seznam dealů `status=delivering`.

## Štítky na osobách a firmách

Osoby a firmy mají štítky ze **stejné sady** jako dealy (správa v Nastavení → Štítky; tabulky `person_labels`, `organization_labels`,
migrace `20261123000000_contact_labels.sql`, test `supabase/tests/contact_labels_test.sql`). V detailu se přidávají/odebírají,
v seznamech Osoby/Firmy je filtr podle štítku (`?label=`), štítky jsou v exportu CSV. API: `PUT /persons/{id}/labels`,
`PUT /organizations/{id}/labels`, filtr `label_id` v seznamech; MCP nástroj `set_contact_labels` (podle názvu) a `search_contacts` s `label`.

## Realizace (levé menu)

`/realizace` – přehled vyhraných dealů, na kterých se ještě pracuje, a běžících předplatných: počty a hodnota, další krok,
u předplatného datum „Běží do“ se zvýrazněním „Do 30 dní“ / „Skončilo“. Číslo u položky v menu = počet takových dealů.

## Výsledek hovoru / schůzky a měření

Po odškrtnutí **hovoru nebo schůzky** vyskočí okno „Jak to dopadlo?“: zápis výsledku (rychlé volby vloží větu a navrhnou další krok)
a rovnou naplánování další aktivity – pokud k dealu ještě žádná není, formulář je rozbalený. Výsledek se ukládá do `activities.result`
(migrace `20261124000000_activity_result.sql`) a zobrazuje se v timeline dealu, na kartě osoby/firmy i v Aktivitách; jde ho upravit v detailu aktivity.
API/MCP: `complete_activity` přijímá `result`.
Hromadný přesun aktivit na jiný den: MCP `reschedule_activities` (`from_date` / `overdue` / `ids` → `to_date`, `dry_run` pro náhled; aktivity s událostí v Google Kalendáři přeskočí), REST `POST /api/v1/activities/reschedule`. Jednu aktivitu upraví `update_activity`.

Dashboard má kartu **Konverze mezi fázemi** (kolik dealů došlo do každé fáze, % z předchozí fáze a ze všech; kohorta dealů vytvořených v období)
a kartu **Hovory a schůzky** (počty, „hovor → schůzka“ v %, hovorů na 1 schůzku). Totéž vrací `get_overview` (`stage_conversion`, `activity_stats_this_month`).

## Google: e-maily v CRM a online call s Meetem

Nastavení → **Google** (migrace `20261125000000_google_integration.sql`, testy `supabase/tests/google_test.sql`, `tests/unit/google.test.ts`, `bash tests/api/run-google.sh`).

- **Propojení:** OAuth 2.0 s offline přístupem. Tokeny se ukládají **šifrovaně** (AES-256-GCM, klíč `GOOGLE_TOKEN_KEY`), klient je nikdy nevidí
  (sloupce nemají GRANT pro `authenticated`, čte je jen server přes service role). Oprávnění: `calendar.events`, `gmail.readonly`.
- **Nastavení Google Cloud (jednorázově):** projekt, zapnout Gmail API + Calendar API, OAuth consent screen typu **Internal** (Workspace organizace → bez verifikace Googlem),
  klient typu Web application s redirect URI `https://<doména>/api/google/callback`, proměnné `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_TOKEN_KEY` (+ volitelně `CRON_SECRET`) na Vercelu.
  Pro cizí zákazníky (externí uživatelé) vyžaduje Gmail scope verifikaci aplikace Googlem a bezpečnostní audit.
- **E-maily:** synchronizace přes Gmail History API (první běh: posledních 90 dní, max. 400 zpráv; dál jen přírůstky). Ukládají se **jen zprávy, kde je v Od / Komu / Kopie osoba z CRM**;
  ostatní pošta se nečte do databáze. E-maily se zobrazují u osoby, firmy a dealu (rozbalitelné, odkaz do Gmailu, „Odebrat z CRM“). Synchronizace běží při otevření aplikace
  a každých 5 minut, noční běh zajišťuje Vercel Cron (`vercel.json`).
- **Online call:** u aktivity typu Schůzka přepínač „Online call (Google Meet) a pozvánka“ → událost v primárním kalendáři s Meetem, pozvánku rozešle Google (`sendUpdates=all`).
  Změna termínu událost aktualizuje, smazání aktivity ji zruší. Vyžaduje datum a čas.

## Úvodní stránka a domény

Úvodní stránka je v `src/app/(marketing)/uvod` (+ `ochrana-udaju`, `podminky`), obrázky v `public/landing`, sdílecí obrázek `public/og.png`.
Je dostupná vždy na `/uvod`. Rozdělení domén se zapíná proměnnou **`NEXT_PUBLIC_APP_URL`** (např. `https://app.nexdeals.online`, na Vercelu i pro Preview/Production a nový deploy):

- `nexdeals.online` / `www.` → na `/` úvodní stránka, právní stránky, `robots.txt`, `sitemap.xml`; ostatní cesty (login, aplikace) přesměruje na `app.`
- `/api`, `/oauth`, `/.well-known`, `/auth` zůstávají funkční na obou doménách (API klíče, MCP/OAuth konektory, potvrzovací odkazy)
- `app.nexdeals.online` → aplikace beze změny; ostatní domény (preview, localhost) se nemění
- Bez `NEXT_PUBLIC_APP_URL` se nic nepřesměrovává, takže se nelze zamknout z aplikace. Na `nexdeals.online` / `www.` se přesto na `/` ukáže úvodní stránka **nepřihlášeným** návštěvníkům (přihlášení jdou rovnou do aplikace); login a registrace zůstávají na stejné doméně.

Postup: Vercel → Domains přidat `app.nexdeals.online` → nastavit `NEXT_PUBLIC_APP_URL` → Redeploy → Supabase Auth: Site URL a Redirect URLs na `app.` (viz níže) a v Google Cloud přidat redirect URI `https://app.nexdeals.online/api/google/callback`.
Pravidla jsou otestovaná v `tests/unit/api.test.ts` (`hostAction`).

## Uzavřená registrace (early access)

Nový účet (vlastní workspace) vznikne jen když: je zapnuté `registration_open`, e-mail je v `signup_allowlist`, nebo jde o pozvánku do existujícího workspace (ta funguje vždy).
Kontrola je v databázi (`handle_new_user`, `ensure_workspace`), takže ji nejde obejít přímým voláním Supabase Auth. Migrace `20261126000000_closed_registration.sql`, test `supabase/tests/closed_registration_test.sql`.
Úvodní stránka i registrace se podle `registration_open()` přizpůsobí (zavřeno: „Požádat o přístup“ + e-mail ze `src/lib/site.ts`; otevřeno: „Vytvořit účet“). Stav se cachuje 60 s.

V Supabase → SQL Editor:
```sql
-- povolit konkrétní e-mail (nový klient s vlastním účtem)
insert into signup_allowlist (email, note) values ('klient@firma.cz', 'pilot');
-- oficiální spuštění: otevřít registraci pro všechny (a zpět zavřít)
update app_settings set value = 'true'::jsonb where key = 'registration_open';
update app_settings set value = 'false'::jsonb where key = 'registration_open';
-- kdo je povolený a kdo se už zaregistroval
select email, note, used_at from signup_allowlist order by created_at desc;
```
Kolegové do existujícího účtu se zvou v Nastavení → Workspace a tým (pozvánka e-mailem).

## Odkaz na stránku klienta (Notion)

U vyhraného dealu (dodání, předplatné i dodáno) je v panelu Dodání pole **Stránka klienta (Notion)**; odkaz se ukládá do `deals.notion_url`
(migrace `20261127000000_deal_notion_url.sql`, DB povolí jen `http(s)://` a max. 500 znaků). V Realizaci je sloupec Klient s ikonou odkazu.
API/MCP: `PATCH /deals/{id}` a `update_deal` přijímají `notion_url` (null = smazat).

Stejné pole **Notion** mají i osoby a firmy (`persons.notion_url`, `organizations.notion_url`, migrace `20261128000000_contact_notion_url.sql`): řádek v detailu, ikona odkazu v seznamech, sloupec v exportu CSV, API a MCP (`notion_url`).
