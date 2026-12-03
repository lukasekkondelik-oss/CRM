# nexdeals – podklad pro případovou studii

> **Co to je:** kompletní popis toho, co vzniklo, jak a proč. Je psaný tak, aby se z něj dala poskládat případová studie (web, LinkedIn, prezentace, nabídka klientům).
> **Stav fakt:** vše níže vychází z reálného stavu projektu a z historie práce (git, testy, konfigurace). Čísla jsou ověřená k 2. 12. 2026.
> **Co tu záměrně není:** výsledky u zákazníků. nexdeals je v uzavřeném early accessu, takže žádná čísla o ušetřeném čase nebo vyšší konverzi zatím neexistují. Sekce „Výsledky“ je proto rozdělená na to, co je prokazatelné, a na to, co si doplníš až s prvními uživateli. **Nic si prosím nedomýšlej.**

---

## 1. Shrnutí v jednom odstavci

nexdeals je webové CRM pro agentury, které prodávají služby (marketing, web, automatizace, AI). Vede obchod od prvního kontaktu (lead, cold call, poptávka) přes naplánované další kroky a výsledky hovorů až po **dodání a opakované služby (retainery)**. Propojuje se s Gmailem a Google Kalendářem (včetně Google Meet), s Claudem (konektor pro claude.ai a MCP server) a s automatizacemi (REST API pro n8n). Vzniklo **za 14 dní (19. 11. – 2. 12. 2026) jako spolupráce zakladatele agentury a AI vývojářského agenta (Claude Code)**: produkční aplikace s více účty, zabezpečená na úrovni databáze, s úvodní stránkou, vlastní značkou a automatickými testy.

**Jedna věta pro nadpis:** „CRM postavené za dva týdny s AI agentem, které ve skutečnosti používá agentura, pro kterou vzniklo.“ *(Platí jen, pokud je pravda, že CRM agentura skutečně používá. Zkontroluj před použitím.)*

---

## 2. Výchozí situace a cíl

**Kdo:** zakladatel menší AI agentury (automatizace v n8n, scraping, AI agenti). Cílí na B2B klienty, získává je cold callem, LinkedInem a e-mailem, vede obchodní schůzky a následně dodává služby.

**Problém:**
- Leady z různých kanálů zůstávaly viset bez dalšího kroku.
- Obchod a dodání se vedly na různých místech. Nebylo jasné, komu končí předplatné a co je potřeba dodat.
- E-maily, termíny a poznámky byly rozházené v několika nástrojích.
- Chyběla čísla: kolik hovorů vede ke schůzce a kolik schůzek k nabídce.
- Hotová CRM řešení byla buď příliš složitá, nebo neodpovídala způsobu práce agentury (zejména retainery).

**Cíl:** vlastní, jednoduché CRM „na míru“, které
1. hlídá, aby každý lead měl naplánovaný další krok,
2. po hovoru zachytí výsledek, než se zapomene,
3. pokračuje i po výhře (dodání, předplatné),
4. dá se ovládat i přes AI (Claude, n8n),
5. a časem se dá nabídnout dalším agenturám jako produkt.

---

## 3. Jak jsme pracovali (zajímavé pro případovku o práci s AI)

- **Zadání v češtině, v běžné řeči.** Zakladatel popisoval, co chce („po odškrtnutí hovoru chci okno s výsledkem a rovnou plánování dalšího kroku“), AI agent navrhl řešení, implementoval ho, otestoval a ověřil vzhled v prohlížeči.
- **Fáze a iterace.** Základ vznikl po fázích 1–7 (schéma a přihlášení, pipeline, kontakty, aktivity, dashboard, tým a import, polish). Pak přibývaly požadavky za pochodu: API, konektor pro Clauda, dodání a předplatné, redesign, Google, úvodní stránka.
- **AI pracuje s reálnou infrastrukturou.** Agent sám zakládal databázové migrace v produkční Supabase, nasazoval změny do gitu, spouštěl aplikaci, dělal screenshoty a opravoval, co se mu nelíbilo.
- **Rozhodnutí zůstávala na zakladateli.** Agent navrhoval možnosti a doporučení (např. jak řešit zobrazení aktivit u firem, jak zavřít registraci), zakladatel vybíral. Agent neobcházel zamítnutá oprávnění a ptal se, když šlo o produkční změny.
- **Ověřování místo domněnek.** Změny prošly automatickými testy a prohlídkou v prohlížeči. Dokonce i vlastní příběh s chybami (viz sekce 11) je dobrý materiál na „poctivou“ případovku.

---

## 4. Co vzniklo – přehled v číslech

| Ukazatel | Hodnota |
|---|---|
| Doba vývoje | 14 dní (19. 11. – 2. 12. 2026), 31 commitů |
| Kód aplikace | přes 12 000 řádků, 194 souborů (TypeScript/TSX/CSS) |
| Testy | přes 1 500 řádků testů; 39 unit testů, 152 API kontrol, 51 OAuth kontrol, 45 kontrol Google integrace, 9 SQL testovacích souborů |
| Databáze | 13 migrací, 20+ tabulek, vše s ochranou řádků (RLS) |
| REST API | 32 endpointů, dokumentace OpenAPI 3.1 generovaná z kódu |
| MCP nástroje pro Clauda | 18 |
| Stránky aplikace | 18 (+ 35 serverových cest) |
| Značka | vlastní logo, ikona, favicon, tmavý i světlý režim, Sora + Inter |

---

## 5. Technologie a architektura

**Stack**
- **Next.js 16** (App Router, Turbopack, `proxy.ts`), **React 19**, **TypeScript**
- **Tailwind CSS 4** + vlastní komponenty ve stylu shadcn/ui (Radix)
- **Supabase**: PostgreSQL 17, Auth, Row Level Security
- **@dnd-kit** (přetahování v kanbanu), **Recharts** (grafy), **zod 4** (validace a generování OpenAPI)
- **Vercel** (hosting a nasazení), **Playwright** (vizuální a e2e testy), **Model Context Protocol SDK**
- Písma **Sora** (nadpisy) a **Inter** (UI)

**Architektura ve zkratce**
- **Více účtů (multi-tenant):** každá firma má svůj `workspace`. Izolaci dat vynucuje **databáze** (RLS politiky + složené cizí klíče proti odkazům mezi účty), ne jen aplikace.
- **Logika blízko dat:** triggery v Postgresu hlídají stavy dealu (výhra, prohra, dodání), historii změn a časová razítka. Díky tomu platí stejná pravidla pro UI, API i Clauda.
- **Tři způsoby přístupu k datům:** prohlížeč (uživatel + RLS), REST API a MCP (API klíče nebo OAuth, serverový přístup omezený na workspace klíče), noční a pravidelné úlohy (cron, synchronizace).
- **Oddělení domén:** úvodní stránka na hlavní doméně, aplikace na `app.` subdoméně, sdílené cesty (API, OAuth) fungují na obou.

---

## 6. Funkce podrobně

### 6.1 Obchod (pipeline a dealy)
- **Kanban** s přetahováním mezi fázemi, hodnotou a počtem dealů ve fázi, filtry (vlastník, štítek, „bez další aktivity“, „hnijící“), vyhledávání, přepínač **tabulkového** pohledu s hromadnými akcemi (změna fáze, vlastníka, smazání).
- **Karta dealu** ukazuje firmu, osobu, další krok a stav (zelená = naplánováno, červená = po termínu, žlutá = bez kroku).
- **Detail dealu:** hodnota, vlastník, očekávané uzavření, osoba a firma s rychlým vytvořením, štítky, aktivity, poznámky, historie změn, časová osa.
- **Vyhráno / prohráno** (prohra s povinným důvodem), kdykoli lze znovu otevřít.
- **Hnijící dealy:** fáze má limit dní, po jeho překročení se deal zvýrazní.
- **Import a export CSV** s mapováním sloupců, **globální hledání** (Ctrl+K) s trigramovými indexy.

### 6.2 Kontakty
- **Osoby a firmy** s vazbami, hledáním, řazením, stránkováním a samostatnými detaily.
- U každé osoby: e-mail, telefon, pozice, **vlastní web**, **odkaz na stránku v Notionu**, štítky, vlastník.
- **Štítky** sdílené mezi dealy, osobami i firmami, s filtrem v seznamech.
- U firmy se zobrazují i aktivity jejích lidí **se jménem osoby**, aby bylo hned jasné, koho se týkají.

### 6.3 Aktivity a „vždy další krok“
- Typy: hovor, schůzka, úkol, e-mail, deadline. Pohledy **Dnes / Po termínu / Tento týden / Vše**, **kalendář** (týden, měsíc), odznak počtu v navigaci.
- **Workflow dalšího kroku:** po dokončení aktivity se nabídne naplánování navazující. Dashboard ukazuje dealy bez dalšího kroku.
- **Okno „Jak to dopadlo?“** po odškrtnutí hovoru nebo schůzky: zápis výsledku, rychlé volby (např. „Domluvena schůzka“ rovnou navrhne další krok) a naplánování navazující aktivity. Výsledek se ukládá k aktivitě a zobrazuje u dealu, osoby i firmy.

### 6.4 Dodání a retainery (to, co běžná CRM neumí)
- Vyhraný deal **nezmizí**. Má stav dodání: **Pracuje se na tom**, **Běží (předplatné)** s datem konce, **Dodáno**.
- K dealu se dál plánují aktivity (úkoly na celý rok u předplatného).
- Stránka **Realizace** ukazuje všechny dodávané projekty a běžící předplatné, další krok, upozornění „Do 30 dní“ / „Skončilo“.
- U dodávaných dealů je **odkaz na stránku klienta v Notionu**, kde agentura vede vše o klientovi.
- Logiku hlídá databázový trigger, takže platí i pro API a Clauda.

### 6.5 Měření
- **Dashboard:** otevřená a vážená hodnota pipeline, výhry v období, win rate, funnel podle fází, výhry vs. prohry po měsících.
- **Konverze mezi fázemi:** kolik dealů do každé fáze došlo, kolik % z předchozí fáze a ze všech (kohorta dealů vytvořených v období, vyhodnocení i s přeskočenými fázemi).
- **Hovory a schůzky:** počty dokončených aktivit, **hovor → schůzka v %**, hovorů na jednu schůzku.
- Stejná čísla umí vrátit i Claude (nástroj „přehled“).

### 6.6 Integrace
**Google (Gmail + Kalendář + Meet)**
- Propojení účtu přes OAuth 2.0, tokeny uložené **šifrovaně** (AES-256-GCM) a nedostupné z prohlížeče.
- **E-maily v CRM:** do databáze se ukládají jen zprávy, kde je v hlavičce osoba z CRM (odeslané i přijaté). Zobrazují se u osoby, firmy i dealu, jdou rozbalit a odebrat. Synchronizace přes Gmail History API, při otevření aplikace, každých 5 minut a v noci.
- **Online call:** u schůzky jedním přepínačem vznikne událost v Google Kalendáři s odkazem na **Google Meet** a klient dostane pozvánku. Změna termínu událost upraví, smazání ji zruší.

**Claude a automatizace**
- **REST API** (32 endpointů) s API klíči (`nxd_…`, v databázi jen otisk SHA-256), omezením na čtení/zápis a limitem požadavků.
- **MCP server** s 18 nástroji: Claude umí založit deal, naplánovat aktivitu, zapsat výsledek hovoru, přesunout deal, hledat podle štítku, nastavit dodání, číst přehled. Nástroje pro mazání záměrně neexistují.
- **Webový konektor pro claude.ai** přes **OAuth 2.1** (dynamická registrace klienta, PKCE, rotace refresh tokenů s detekcí zneužití, odvolání).
- API je připravené pro **n8n** workflow na jednotlivé kroky obchodu.

### 6.7 Tým a účty
- **Workspace** (účet firmy), **pozvánky** do týmu e-mailem, role admin a člen, správa členů.
- **Uzavřená registrace (early access):** nový účet vznikne jen z pozvánky nebo z povoleného e-mailu. Kontrola je přímo v databázi, nejde ji obejít přímým voláním přihlašovací služby. Jedním příkazem se registrace otevře pro všechny.

### 6.8 Značka a design
- **Design systém „Indigo focus“:** indigo jako hlavní barva, mint (#95F2D9) výhradně pro úspěch a splněné, jantarová pro pozornost, červená pro chyby a prohry. Stavy mají stálé významy a značka s nimi nekoliduje.
- Fáze pipeline v **indigové škále** (čím dál je deal, tím sytější).
- **Tmavý režim jako výchozí**, plnohodnotný světlý režim, mobilní rozložení, ikona pro plochu telefonu (PWA manifest, apple-touch-icon).
- **Logo:** symbol „n“ s mint čtverečkem, wordmark „nex“ (tlumeně) + „deals“.

### 6.9 Úvodní stránka (nexdeals.online)
- Stránka pro agentury: hlavní sdělení („Žádný lead nepropadne mezi prsty“), ukázky z aplikace, funkce, bezpečnost, jak to funguje, časté otázky, kontakt na přístup.
- Pro vyhledávače a sdílení: titulek, popis, strukturovaná data, obrázek pro sociální sítě, `robots.txt`, `sitemap.xml`.
- Stránka se **přizpůsobí stavu registrace**: dokud je registrace zavřená, nabízí „Požádat o přístup“. Po otevření se přepne na „Vytvořit účet“.

---

## 7. Bezpečnost a ochrana dat (silný argument pro případovku)

1. **Izolace účtů v databázi** (RLS + složené cizí klíče). Ověřeno SQL testy a **auditem v API testech: každý dotaz na tabulky s daty nese identifikátor workspace** (0 porušení).
2. **Tokeny a klíče:** API klíče i OAuth tokeny se ukládají jen jako SHA-256 otisky. Google tokeny jsou šifrované a sloupce s nimi nemají v databázi oprávnění pro přihlášeného uživatele.
3. **Minimalizace dat:** z Gmailu se ukládají jen zprávy s kontakty z CRM, ostatní pošta se nečte do databáze.
4. **Uzavřená registrace v databázi**, ne jen schované tlačítko. Chráněno i proti přímému volání přihlášení.
5. **Odmítání nebezpečných vstupů:** odkazy jen `http(s)`, validace všech API vstupů (zod), ochrana proti falešnému přihlášení (CSRF stav u Google OAuth), omezení počtu požadavků.
6. **Oddělené oprávnění:** servisní klíč databáze se používá jen na serveru, nikdy v prohlížeči a každý dotaz je omezený na workspace.

---

## 8. Kvalita a testování

- **Automatické testy** pokrývají čisté výpočty (dashboard, konverze, import, OAuth), celé API a MCP (152 kontrol), OAuth konektor včetně reálného klienta z oficiálního MCP SDK (51), Google integraci proti simulovanému Googlu (45) a databázi (RLS, triggery, uzavřená registrace, štítky, dodání).
- **Vizuální kontrola v prohlížeči** (Playwright) na ukázkových datech, tmavý i světlý režim, desktop i mobil.
- Pro testy vznikla vlastní infrastruktura: **falešný PostgREST** a **falešný Google** (kalendář, Gmail, OAuth), takže se dá všechno ověřit bez internetu a bez zásahu do produkčních dat.
- Před každým nasazením: typová kontrola, lint, testy a produkční build.

---

## 9. Chronologie

| Datum | Co vzniklo |
|---|---|
| **19. 11.** | Fáze 1–7: schéma s RLS a triggery, přihlášení a workspace, pipeline s kanbanem, osoby a firmy, aktivity a kalendář, dashboard, nastavení, pozvánky, import/export CSV, polish (skeletony, chybové stránky, mobil, tmavý režim). K tomu **REST API a MCP server**. Pojmenování na „nexdeals“, první nasazení na Vercel a Supabase |
| **20. 11.** | **OAuth 2.1 konektor pro claude.ai**, web u osoby, **dodání a předplatné** po výhře, **štítky** na osobách a firmách, stránka **Realizace**, **redesign Indigo focus**, logo a wordmark |
| **27. 11.** | Ikony pro plochu telefonu, favicon a PWA manifest |
| **30. 11.** | **Výsledek hovoru** po odškrtnutí, **konverze mezi fázemi** a statistiky hovorů, **Google integrace** (e-maily, Kalendář, Meet) |
| **1. 12.** | Zobrazení osob v aktivitách firmy, **úvodní stránka**, rozdělení domén, **text pro agentury**, **uzavřená registrace** |
| **2. 12.** | **Notion odkazy** u dealů v dodání, osob a firem |

---

## 10. Klíčová rozhodnutí (a proč)

| Rozhodnutí | Důvod |
|---|---|
| Pravidla hlídat v databázi, ne jen v aplikaci | Stejně se chovají UI, API, MCP i budoucí integrace. Nejde je obejít. |
| Vyhraný deal zůstává aktivní (dodání, předplatné) | Agentura nežije jen z prodeje, ale z dodávek a opakovaných služeb. Většina CRM tohle neřeší. |
| Odkaz do Notionu místo vlastního modulu na projekty | Agentura už vede klienty v Notionu. Stačí je propojit, ne nahrazovat. |
| Google OAuth jako „Internal“ aplikace | Pro vlastní Workspace bez verifikace Googlem a bez týdenního vypršení přístupu. Pro cizí zákazníky by bylo potřeba ověření. |
| Z e-mailů ukládat jen zprávy s kontakty z CRM | Soukromí a GDPR: do systému se nedostane nesouvisející pošta. |
| Aktivity osoby se ukazují i u firmy (jednosměrně), se jménem osoby | Firma má přehled o všem, osoba vidí jen své. |
| Registrace zavřená v databázi, na webu „Požádat o přístup“ | Kontrolovaný early access. Přepnutí na veřejné spuštění je jeden příkaz. |
| MCP bez nástrojů pro mazání | AI má měnit a doplňovat, ne nevratně mazat. |
| Landing přizpůsobený stavu registrace | Jeden přepínač v databázi mění chování aplikace i webu. |

---

## 11. Co se nepovedlo hned (poctivá část případovky)

Dobrá případovka ukazuje i překážky. Skutečné příběhy z projektu:
- **Nasazení na Vercel poprvé selhalo** kvůli chybějícím proměnným prostředí (a překlep v názvu proměnné). Pak 404 kvůli konfiguraci projektu. Oprava: samostatný projekt a explicitní framework.
- **Subdoména `app.` hlásila NXDOMAIN**, přestože byla ve Vercelu ověřená. Příčina: cache negativní DNS odpovědi na straně uživatele. Na mobilních datech fungovala hned.
- **Obrázky na úvodní stránce se po změně neobnovily:** cache optimalizace obrázků. Vyřešeno čistým buildem.
- **Zdánlivě drobná chyba v testech** (limit požadavků na jeden API klíč) ukázala, že sada testů vyrostla tak, že potřebovala další klíč.
- **Dev server na stejném portu** obsluhoval starou verzi a zakryl správnou opravu. Ověřovat se musí vždy proti čerstvému buildu.

---

## 12. Co zatím není hotové (a nesmí se tvrdit jako hotové)

- Žádné výsledky u zákazníků ani změřené úspory času. (Sekce „Výsledky“ níže.)
- Odesílání e-mailů **z CRM** (zachytává se jen pošta odeslaná z Gmailu).
- Platby a fakturace, tarify, limity podle tarifu.
- Dvoufázové ověření (2FA).
- Obrazovka pro správu pozvánek a povolených e-mailů pro nové účty (zatím se přidávají v databázi).
- Plné právní znění (podmínky, zásady ochrany osobních údajů) a smlouva o zpracování údajů. Aktuální stránky jsou stručné a popisují jen fungování.
- Ověření aplikace Googlem pro cizí zákazníky (nutné před veřejným spuštěním propojení s Gmailem).

---

## 13. Výsledky: co je prokazatelné a co doplnit

**Prokazatelné dnes**
- Funkční produkční aplikace nasazená na vlastní doméně, s úvodní stránkou a uzavřeným early accessem.
- Rozsah funkcí a rychlost vzniku (14 dní, 31 commitů) a míra automatizovaného ověření.
- Bezpečnostní vlastnosti uvedené výše (ověřené testy).

**Doplň, až budeš mít (a nic nevymýšlej)**
- Kolik leadů a dealů se v CRM vede a kolik % má naplánovaný další krok (z dashboardu).
- Změna konverzí (hovor → schůzka, schůzka → nabídka) před a po zavedení.
- Čas ušetřený na administrativě (odhad od uživatelů).
- Citace od prvních uživatelů v early accessu.
- Počet agentur v early accessu.

---

## 14. Doporučená struktura případové studie

1. **Nadpis a perex** (viz varianty níže), jedna ikonická ukázka z aplikace.
2. **Výzva:** leady bez dalšího kroku, obchod a dodání jinde, chybějící čísla. (sekce 2)
3. **Řešení:** co nexdeals dělá jinak: další krok, výsledek hovoru, dodání a retainery, e-maily a Meet, měření. (sekce 6, s obrázky)
4. **Jak vznikl:** spolupráce člověka a AI agenta, rychlost, kvalita, testy. (sekce 3, 4, 8)
5. **Bezpečnost:** proč mohou klienti věřit datům. (sekce 7)
6. **Technologie:** stack a architektura jednou větou a odkaz na detail. (sekce 5)
7. **Výsledky:** jen ověřené (sekce 13). Zbytek jako „dále měříme“.
8. **Co dál:** plány (sekce 12).
9. **Výzva k akci:** „Požádat o přístup“ na nexdeals.online.

**Varianty nadpisu**
- „Žádný lead nepropadne mezi prsty: CRM, které jsme postavili pro vlastní agenturu“
- „Za 14 dní od nápadu po produkci: CRM pro agentury postavené s AI agentem“
- „Od prvního hovoru po dodání: jak vypadá CRM navržené pro agenturní práci“
- „Jak může AI agent postavit zabezpečený SaaS za dva týdny (a co jsme museli hlídat my)“

**Krátké texty (ke zkopírování)**
- *Perex:* „Agentury žijí z dodávek a opakovaných služeb, ale běžná CRM končí u výhry. nexdeals vede lead od prvního kontaktu přes výsledky hovorů a schůzky až po dodání a retainery. Postavili jsme ho za dva týdny s AI agentem.“
- *Jedna věta o bezpečnosti:* „Každý účet je od ostatních oddělený na úrovni databáze, přístupy k Googlu jsou šifrované a z e-mailů se ukládají jen zprávy s klienty z CRM.“
- *Jedna věta o AI:* „CRM se umí ovládat i přes Clauda, takže se na stav obchodu dá zeptat i založit dealy běžnou řečí.“

---

## 15. Slovníček pro autora případovky

- **Lead** – potenciální klient, který se ještě neobjevil jako deal nebo je v nejranější fázi.
- **Deal** – obchodní příležitost s hodnotou, fází a dalším krokem.
- **Retainer / předplatné** – opakovaná služba, která běží po delší dobu (např. měsíční správa kampaní).
- **Další krok** – naplánovaná aktivita u dealu. Základní pravidlo celého CRM.
- **Workspace** – oddělený účet jedné firmy.
- **RLS (Row Level Security)** – pravidla v databázi, která určují, které řádky smí kdo vidět.
- **MCP** – Model Context Protocol, standard, kterým se AI (Claude) připojuje k nástrojům.
- **OAuth** – bezpečné propojení účtů bez sdílení hesla.
- **Early access** – uzavřený testovací provoz jen na pozvánku.

---

## 16. Přehled obrázků (balíček `assets/`)

Všechny obrázky jsou z **fiktivní agentury „Pixelwave Agency“** (vymyšlení klienti a data), nic nepochází z reálných klientů.

| Soubor | Co ukazuje | Použití |
|---|---|---|
| `01-dashboard-dark` / `-light` | Dashboard: KPI, funnel, konverze mezi fázemi, hovory a schůzky | měření, hlavní obrázek |
| `02-pipeline-dark` / `-light` | Kanban pipeline s dealy ve fázích | hlavní obrázek, pipeline |
| `03-hovor-dark` / `-light` | Okno „Jak dopadl hovor?“ s dalším krokem | klíčová funkce |
| `04-realizace-dark` / `-light` | Realizace: dodání a předplatné, odkaz na klienta | dodání a retainery |
| `05-deal-dodani-dark` | Detail vyhraného dealu s panelem Dodání a odkazem na Notion | dodání |
| `06-osoba-dark` | Detail osoby: štítky, Notion, e-maily, aktivity | kontakty a e-maily |
| `07-firma-dark` | Detail firmy: osoby, dealy, aktivity se jmény osob | kontakty |
| `08-aktivity-dark` | Seznam aktivit a termínů | další kroky |
| `09-google-dark` | Nastavení propojení s Googlem | integrace |
| `10-api-claude-dark` | Nastavení API klíčů a konektor pro Clauda | AI a automatizace |
| `mobil-*` | Dashboard, aktivity, pipeline a realizace na telefonu | mobil |

---

## 17. Pravidla pro používání (důležité)

- Neuváděj **výsledky u zákazníků**, dokud je nemáš.
- Neuváděj funkce ze sekce 12 jako hotové.
- Ukázky jsou fiktivní. Označ je jako „ukázková data“.
- Přesné číslo (14 dní, 31 commitů, počty testů) uváděj jen s datem „stav k 2. 12. 2026“ nebo si je aktualizuj.
