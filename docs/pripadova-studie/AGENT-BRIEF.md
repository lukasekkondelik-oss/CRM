# Brief pro agenta: případovka „nexdeals zevnitř“ na web

Zadání: vlož na web majitele (nexari.cz) případovou studii o CRM **nexdeals**. Hlavní část je ukázka aplikace zevnitř v rámech jako na úvodní stránce nexdeals.online.

## Co v balíčku je
- `showcase.html` – hotová samostatná stránka (HTML+CSS, bez knihoven, dark/light podle systému, responzivní). Dá se použít jako předloha nebo rovnou nasadit. Obrázky bere z `assets/` relativně.
- `assets/*.webp` – screenshoty z aplikace (fiktivní agentura „Pixelwave Agency“, vymyšlená data).
- `PRIPADOVA-STUDIE.md` – kompletní podklad: kontext, funkce, bezpečnost, čísla, chronologie, co chybí.

## Co máš udělat
1. Převeď `showcase.html` do stylu a technologie webu (WordPress, Webflow, Framer, Next.js, …). Zachovej strukturu sekcí a pořadí.
2. Zkopíruj `assets/` na web (nahraj jako média). Zachovej poměry stran, doplň `width`/`height` a `loading="lazy"` (kromě prvního obrázku).
3. Každý screenshot dostane **rám okna** (tři tečky, jemný okraj, stín, zaoblení 12 px), jako v `showcase.html`.
4. Světlé a tmavé varianty (`-light` / `-dark`) přepínej podle motivu webu. Má-li web jen jeden motiv, používej `-dark`.
5. Přidej meta titulek a popis, náhledový obrázek (`01-dashboard-dark`), a v textu zachovej česká znaménka.

## Značka (pro rámy a doprovodné prvky)
| Token | Hodnota |
|---|---|
| Indigo (hlavní) | `#5B5FEF` |
| Mint (jen úspěch / akcent loga) | `#95F2D9` |
| Pozadí tmavé | `#0B0C14` |
| Text tmavý | `#E8E9F3` |
| Tlumený text | `#8A8FA8` |
| Písma | Sora (nadpisy, 600), Inter (text) |

Wordmark: „nex“ tlumeně + „deals“ plnou barvou + malý zkosený mint čtvereček. Logo z `public/brand/*.svg` v repozitáři, pokud je potřeba.

## Alt texty (použij přesně)
- `01-dashboard-*`: „Dashboard nexdeals: hodnota pipeline, funnel podle fází, konverze mezi fázemi a statistiky hovorů a schůzek.“
- `02-pipeline-*`: „Kanban pipeline s dealy rozdělenými do pěti fází.“
- `03-hovor-*`: „Okno Jak dopadl hovor? se zápisem výsledku a naplánováním dalšího kroku.“
- `04-realizace-*`: „Stránka Realizace s projekty v dodání a běžícím předplatným.“
- `05-deal-dodani-dark`: „Detail vyhraného dealu se stavem dodání a odkazem na stránku klienta v Notionu.“
- `06-osoba-dark`: „Detail osoby se štítky, odkazem na Notion, e-maily z Gmailu a plánovanými aktivitami.“
- `07-firma-dark`: „Detail firmy s lidmi, dealy a aktivitami včetně jmen osob.“
- `08-aktivity-dark`: „Seznam aktivit a termínů na tento týden.“
- `09-google-dark`: „Nastavení propojení s Google účtem pro e-maily, kalendář a Google Meet.“
- `10-api-claude-dark`: „Nastavení API klíčů a konektoru pro Claude.“
- `mobil-*`: „Mobilní zobrazení nexdeals: {dashboard | aktivity | pipeline | realizace}.“

## Pravidla (důležité, nedodržet = chyba)
1. **Nevymýšlej výsledky.** Žádné „ušetřili jsme X hodin“, „konverze +Y %“, žádné citace klientů, loga klientů ani počty zákazníků. nexdeals je v uzavřeném early accessu. Použij jen fakta z `PRIPADOVA-STUDIE.md` (sekce 4–9) a čísla s datem „stav k 2. 12. 2026“.
2. Obrázky označ popiskem „Ukázková data fiktivní agentury“.
3. **Nepoužívej „zdarma“** ani cenu. Výzva k akci je „Požádat o přístup“ → `mailto:lukaskondelik@nexari.cz` (případně odkaz na nexdeals.online).
4. Neuváděj jako hotové věci ze sekce 12 (odesílání e-mailů z CRM, platby, 2FA, správa pozvánek v UI).
5. Cílová skupina textu jsou **agentury** (ne finanční poradci).
6. Neměň obsah screenshotů (nepřekresluj, nemaluj nová data).
7. Pokud je potřeba nový text, drž se tónu: věcný, klidný, konkrétní, česky, bez superlativů.

## Doporučené pořadí sekcí
1. Hero (nadpis, perex, tlačítko, `01-dashboard-dark` v rámu)
2. Výzva
3. Řešení: 4 klíčové obrazovky (pipeline, hovor, realizace, osoba s e-maily) – každá s krátkým textem
4. Jak vznikl (14 dní, AI agent, testy)
5. Bezpečnost
6. Mobil (trojice telefonů)
7. Co dál + výzva k akci

## Kontrola před předáním
- [ ] Všechny obrázky se zobrazují, mají alt a popisek.
- [ ] Žádná vymyšlená čísla nebo citace.
- [ ] Žádné slovo „zdarma“.
- [ ] Funguje na šířce 390 px bez vodorovného posunu.
- [ ] Odkaz „Požádat o přístup“ míří na `lukaskondelik@nexari.cz`.
