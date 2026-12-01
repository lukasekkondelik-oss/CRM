import type { Metadata } from "next";
import Image from "next/image";
import {
  ArrowRight, BarChart3, Bot, CalendarCheck, Check, FileSpreadsheet, Kanban, Lock, Mail, PhoneCall, ShieldCheck, Tag, Truck, UserPlus, Users, Video, Workflow,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { appHref } from "@/lib/host";
import { getRegistrationOpen } from "@/lib/registration";
import { accessMailto, CONTACT_EMAIL } from "@/lib/site";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: { absolute: "nexdeals – CRM pro agentury: od leadu po dodání" },
  alternates: { canonical: "/" },
};

const FEATURES = [
  { icon: Kanban, title: "Pipeline na dotek", text: "Leady a dealy přetahujete mezi fázemi, vidíte hodnotu každé fáze a které obchody stojí na místě." },
  { icon: CalendarCheck, title: "Vždy další krok", text: "Každý otevřený deal má naplánovanou aktivitu. Co ji nemá, vám dashboard rovnou ukáže." },
  { icon: PhoneCall, title: "Výsledek hovoru jedním oknem", text: "Po odškrtnutí hovoru nebo schůzky zapíšete, jak to dopadlo, a hned naplánujete další krok." },
  { icon: Truck, title: "Dodání a retainery", text: "Vyhraný deal nezmizí. Projekt se dodává, nebo běží jako opakovaná služba (retainer) s datem konce a úkoly na celý rok." },
  { icon: Mail, title: "E-maily u klienta", text: "Odeslané i přijaté zprávy z Gmailu se ukládají k osobě, firmě a dealu. Nic nepřepisujete." },
  { icon: Video, title: "Online schůzky s Meetem", text: "Z aktivity vznikne událost v Google Kalendáři s odkazem na Meet a klient dostane pozvánku." },
  { icon: BarChart3, title: "Měření bez složitostí", text: "Konverze mezi fázemi, kolik hovorů vede ke schůzce a win rate. Bez exportů do tabulek." },
  { icon: Tag, title: "Import leadů a štítky", text: "Leady ze scrapingu nebo tabulky naimportujete z CSV, označíte štítky a filtrujete. Kdykoli i exportujete." },
  { icon: Bot, title: "Automatizace: Claude a n8n", text: "REST API a konektor pro claude.ai. S CRM můžete mluvit a navázat n8n workflow na každý krok obchodu." },
];

const steps = (open: boolean) => [
  open
    ? { icon: UserPlus, title: "Zaregistrujete se", text: "Vytvoříte účet a hned máte vlastní prázdné CRM s pipeline. Bez instalace." }
    : { icon: UserPlus, title: "Dostanete pozvánku", text: "Napíšete mi a domluvíme přístup. Účet s vlastním CRM a pipeline pak vytvoříte za minutu." },
  { icon: FileSpreadsheet, title: "Naimportujete leady", text: "Nahrajete tabulku z CSV, nebo začnete prvním dealem. Firmy a osoby se propojí samy." },
  { icon: Workflow, title: "Plánujete a CRM hlídá zbytek", text: "U každého leadu máte další krok. Po hovoru zapíšete výsledek, po výhře pokračujete dodáním." },
];

const faq = (open: boolean) => [
  { q: "Je nexdeals jen pro agentury?", a: "Je ladíme na agentury, které prodávají služby: marketingové, webové, automatizační nebo AI. Použije ho ale i freelancer nebo malý tým, který potřebuje hlídat leady, schůzky a navazující kroky." },
  open
    ? { q: "Jak se dostanu do aplikace?", a: "Stačí si vytvořit účet. nexdeals je v testovacím provozu, o podmínkách a případných cenách vás budeme informovat předem." }
    : { q: "Jak se dostanu do aplikace?", a: `nexdeals je zatím v uzavřeném early accessu a registrace funguje jen na pozvánku. Napište mi na ${CONTACT_EMAIL} a domluvíme přístup.` },
  { q: "Jak funguje práce s retainery a dodáním?", a: "Jakmile deal označíte jako vyhraný, zůstane aktivní. Nastavíte, jestli se na něm pracuje, nebo jestli běží jako předplatné s datem konce, a plánujete k němu další úkoly. Až je hotovo, odkliknete „dodáno“." },
  { q: "Jak funguje propojení e-mailu?", a: "Propojíte svůj Google účet (Gmail). Do CRM se ukládají jen zprávy, kde je v hlavičce některá osoba, kterou v CRM máte. Ostatní pošta se do nexdeals nedostane. Propojení můžete kdykoli odpojit." },
  { q: "Kde jsou moje data a vidí je ostatní uživatelé?", a: "Každý účet má vlastní oddělený prostor. Izolace je vynucená přímo v databázi, takže jeden účet nikdy nevidí data jiného. Přístupové tokeny k Googlu ukládáme šifrovaně." },
  { q: "Můžu data exportovat a importovat?", a: "Ano. Osoby, firmy i dealy exportujete do CSV a stejně tak je můžete importovat, například leady z vlastního scrapingu." },
  { q: "Jak se připojí Claude a n8n?", a: "V nastavení si vytvoříte API klíč, nebo přidáte konektor do claude.ai. Pak se můžete CRM ptát, zakládat dealy a plánovat aktivity přes Clauda, případně navázat n8n workflow na kroky obchodu." },
];

function Frame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-2xl border bg-card shadow-pop", className)}>
      <div className="flex items-center gap-1.5 border-b bg-surface-1 px-4 py-3" aria-hidden>
        <span className="size-2.5 rounded-full bg-border" /><span className="size-2.5 rounded-full bg-border" /><span className="size-2.5 rounded-full bg-border" />
      </div>
      {children}
    </div>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="font-sans text-xs font-semibold uppercase tracking-[0.04em] text-accent-foreground">{children}</p>;
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="mt-6 space-y-3">
      {items.map((t) => (
        <li key={t} className="flex gap-3 text-[15px] text-muted-foreground">
          <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-success-soft text-success"><Check className="size-3.5" strokeWidth={3} /></span>{t}
        </li>
      ))}
    </ul>
  );
}

export default async function LandingPage() {
  const open = await getRegistrationOpen();
  const cta = open ? { href: appHref("/registrace"), label: "Vytvořit účet" } : { href: accessMailto, label: "Požádat o přístup" };
  const jsonLd = {
    "@context": "https://schema.org", "@type": "SoftwareApplication", name: "nexdeals", applicationCategory: "BusinessApplication", operatingSystem: "Web",
    description: "CRM pro agentury: pipeline, další kroky, výsledky hovorů, e-maily a Google Meet. Od leadu po dodání a retainery.", inLanguage: "cs",
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* HERO */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(60% 55% at 50% 0%, color-mix(in oklab, var(--primary) 24%, transparent), transparent 70%), radial-gradient(35% 30% at 85% 15%, color-mix(in oklab, #95f2d9 9%, transparent), transparent 70%)" }} />
        <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-16 text-center sm:px-6 sm:pt-24">
          <p className="mx-auto inline-flex items-center gap-2 rounded-full border bg-card/70 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
            <span className="size-1.5 rounded-full bg-success" /> CRM pro agentury
          </p>
          <h1 className="mx-auto mt-6 max-w-4xl text-[2.5rem] leading-[1.08] sm:text-6xl">
            Žádný lead nepropadne <span className="text-accent-foreground">mezi prsty</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-muted-foreground sm:text-lg">
            nexdeals vede obchod od prvního kontaktu: hlídá další krok u každého leadu, ukládá výsledky hovorů a propojuje e-maily i online schůzky. Po výhře pokračuje dodáním a opakovanými službami. Všechno na jednom místě.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a href={cta.href} className={cn(buttonVariants({ size: "lg" }), "w-full sm:w-auto")}>{cta.label} <ArrowRight /></a>
            <a href={appHref("/login")} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full sm:w-auto")}>Přihlásit se</a>
          </div>
          <p className="mt-4 text-xs text-subtle">{open ? "Registrace za minutu" : <>Uzavřený early access · registrace jen na pozvánku · <a href={accessMailto} className="underline hover:text-foreground">{CONTACT_EMAIL}</a></>}</p>

          <Frame className="mx-auto mt-14 max-w-5xl text-left">
            <Image src="/landing/pipeline.webp" alt="Pipeline v nexdeals: leady a dealy ve fázích od nového leadu po vyjednávání" width={1500} height={542} priority sizes="(min-width: 1024px) 1024px, 100vw" className="h-auto w-full" />
          </Frame>
        </div>
      </section>

      {/* PROBLÉM */}
      <section className="border-y bg-surface-1">
        <div className="mx-auto grid max-w-6xl gap-px px-4 py-14 sm:px-6 md:grid-cols-3 md:gap-10">
          {[
            ["Zapomenutý follow-up", "Cold call, LinkedIn zpráva, poptávka z webu. Pak přijde další klient a původní lead zůstane viset bez dalšího kroku."],
            ["Prodej a dodání jinde", "Obchod v jednom nástroji, projekty a retainery v druhém. Nevíte, komu končí předplatné a co je potřeba dodat."],
            ["Nevíte, co funguje", "Kolik cold callů vede ke schůzce a kolik schůzek k nabídce? Bez čísel jen hádáte, kde ztrácíte leady."],
          ].map(([t, d]) => (
            <div key={t} className="py-4">
              <h2 className="font-sans text-base font-semibold tracking-normal">{t}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* UKÁZKA 1: další krok a výsledek hovoru */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <Eyebrow>Další krok je vždy naplánovaný</Eyebrow>
            <h2 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">Po hovoru zapíšete výsledek a naplánujete, co bude dál</h2>
            <p className="mt-4 text-muted-foreground">Odškrtnete hovor nebo schůzku a otevře se jedno okno: co se řeklo a jaký je další krok. Hotovo za pár vteřin, nic nezapomenete.</p>
            <Bullets items={["Rychlé volby jako „Domluvena schůzka“ rovnou navrhnou další krok", "Výsledek zůstane u dealu, osoby i firmy", "Leady bez dalšího kroku vidíte na dashboardu"]} />
          </div>
          <div className="mx-auto w-full max-w-md overflow-hidden rounded-2xl border shadow-pop">
            <Image src="/landing/hovor.webp" alt="Okno Jak dopadl hovor: zápis výsledku a naplánování další schůzky" width={1080} height={1380} sizes="(min-width: 1024px) 448px, 100vw" className="h-auto w-full" />
          </div>
        </div>
      </section>

      {/* UKÁZKA 2: měření */}
      <section className="border-y bg-surface-1">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <div className="grid items-end gap-8 lg:grid-cols-2 lg:gap-16">
            <div>
              <Eyebrow>Měření</Eyebrow>
              <h2 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">Vidíte, kde se obchod láme</h2>
              <p className="mt-4 text-muted-foreground">Kolik leadů se dostane z hovoru na schůzku a ze schůzky k nabídce? Dashboard to počítá sám, podle vašich fází.</p>
            </div>
            <Bullets items={["Konverze mezi fázemi v procentech", "Kolik hovorů vede k jedné schůzce", "Hodnota pipeline, vážená hodnota a win rate"]} />
          </div>
          <Frame className="mt-12">
            <Image src="/landing/dashboard.webp" alt="Dashboard s konverzemi mezi fázemi, funnelem a statistikami hovorů" width={1500} height={1088} sizes="(min-width: 1152px) 1100px, 100vw" className="h-auto w-full" loading="lazy" />
          </Frame>
        </div>
      </section>

      {/* FUNKCE */}
      <section id="funkce" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6 sm:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow>Funkce</Eyebrow>
          <h2 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">Všechno, co k obchodu potřebujete</h2>
          <p className="mt-4 text-muted-foreground">Žádné stovky nastavení. Jen to, co agentura skutečně používá každý den.</p>
        </div>
        <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-xl border bg-card p-6">
              <span className="flex size-10 items-center justify-center rounded-lg bg-accent text-accent-foreground"><Icon className="size-5" /></span>
              <h3 className="mt-4 font-sans text-[15px] font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* TÝM A DATA */}
      <section className="border-y bg-surface-1">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
          <div>
            <Eyebrow>Týmy a bezpečnost</Eyebrow>
            <h2 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">Vaše data patří jen vám</h2>
            <p className="mt-4 text-muted-foreground">Klienti se nesmí míchat. Proto je každý účet oddělený na úrovni databáze, ne jen v aplikaci.</p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {[
              [ShieldCheck, "Oddělené účty", "Jeden účet nikdy nevidí data jiného. Izolaci vynucuje databáze."],
              [Lock, "Šifrované přístupy", "Tokeny k Googlu jsou uložené šifrovaně a prohlížeč je nikdy nevidí."],
              [Mail, "Jen e-maily s klienty", "Z Gmailu se ukládají pouze zprávy s osobami z vašeho CRM."],
              [Users, "Tým s rolemi", "Pozvěte kolegy e-mailem, správce řídí tým a nastavení."],
            ].map(([Icon, t, d]) => {
              const I = Icon as typeof Lock;
              return (
                <li key={t as string} className="rounded-xl border bg-card p-5">
                  <I className="size-5 text-accent-foreground" />
                  <h3 className="mt-3 font-sans text-[15px] font-semibold">{t as string}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{d as string}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* JAK TO FUNGUJE */}
      <section id="jak-to-funguje" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6 sm:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow>Jak to funguje</Eyebrow>
          <h2 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">Od přístupu k prvnímu dealu za pár minut</h2>
        </div>
        <ol className="mt-14 grid gap-6 md:grid-cols-3">
          {steps(open).map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="relative rounded-xl border bg-card p-6">
              <span className="font-display text-sm font-semibold text-subtle tabular-nums">0{i + 1}</span>
              <span className="mt-3 flex size-10 items-center justify-center rounded-lg bg-accent text-accent-foreground"><Icon className="size-5" /></span>
              <h3 className="mt-4 font-sans text-[15px] font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* CENY */}
      <section id="ceny" className="scroll-mt-20 border-y bg-surface-1">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <div className="mx-auto max-w-2xl text-center">
            <Eyebrow>Přístup</Eyebrow>
            <h2 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">Early access</h2>
            <p className="mt-4 text-muted-foreground">
              {open
                ? "nexdeals je v testovacím provozu. O podmínkách a případných cenách vás budeme informovat předem."
                : <>nexdeals je v uzavřeném testovacím provozu a přístup dostávají zatím jen pozvaní uživatelé. Pokud se chcete zapojit, napište mi na <a href={accessMailto} className="font-medium text-accent-foreground hover:underline">{CONTACT_EMAIL}</a>.</>}
            </p>
          </div>
          <div className="mx-auto mt-12 max-w-md rounded-2xl border bg-card p-8 shadow-card">
            <p className="text-sm font-medium text-accent-foreground">Early access</p>
            <p className="mt-2 flex items-baseline gap-2"><span className="font-display text-4xl font-semibold">{open ? "Testovací provoz" : "Na pozvánku"}</span></p>
            <ul className="mt-6 space-y-3 text-sm">
              {["Pipeline, dealy, osoby a firmy", "Aktivity, výsledky hovorů a měření", "Dodání a retainery po výhře", "Gmail a Google Kalendář s Meetem", "Tým a pozvánky, import a export CSV", "REST API a konektor pro Claude"].map((t) => (
                <li key={t} className="flex gap-3"><Check className="mt-0.5 size-4 shrink-0 text-success" strokeWidth={3} />{t}</li>
              ))}
            </ul>
            <a href={cta.href} className={cn(buttonVariants({ size: "lg" }), "mt-8 w-full")}>{cta.label}</a>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 py-20 sm:px-6 sm:py-28">
        <div className="text-center">
          <Eyebrow>Časté otázky</Eyebrow>
          <h2 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">Co se lidé ptají</h2>
        </div>
        <div className="mt-12 divide-y rounded-xl border bg-card">
          {faq(open).map((f) => (
            <details key={f.q} className="group px-5 py-4 open:bg-surface-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-medium [&::-webkit-details-marker]:hidden">
                {f.q}
                <span aria-hidden className="text-xl leading-none text-subtle transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-sm text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ZÁVĚREČNÉ CTA */}
      <section className="relative overflow-hidden border-t">
        <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(50% 80% at 50% 100%, color-mix(in oklab, var(--primary) 22%, transparent), transparent 70%)" }} />
        <div className="relative mx-auto max-w-3xl px-4 py-20 text-center sm:px-6 sm:py-24">
          <h2 className="font-display text-3xl font-semibold sm:text-4xl">Zkuste to s dalším leadem</h2>
          <p className="mt-4 text-muted-foreground">{open ? "Účet vytvoříte za minutu. První kroky u vašich leadů mohou být naplánované ještě dnes." : "Early access je zatím jen na pozvánku. Napište mi a domluvíme přístup."}</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a href={cta.href} className={cn(buttonVariants({ size: "lg" }), "w-full sm:w-auto")}>{cta.label} <ArrowRight /></a>
            <a href={appHref("/login")} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "w-full sm:w-auto")}>Přihlásit se</a>
          </div>
        </div>
      </section>
    </>
  );
}
