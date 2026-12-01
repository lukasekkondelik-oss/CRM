import Link from "next/link";
import { Logo } from "@/components/brand";
import { appHref } from "@/lib/host";
import { accessMailto } from "@/lib/site";

const cols = (open: boolean) => [
  { title: "Produkt", links: [["Funkce", "/uvod#funkce"], ["Jak to funguje", "/uvod#jak-to-funguje"], ["Přístup", "/uvod#ceny"], ["Časté otázky", "/uvod#faq"]] },
  { title: "Účet", links: [["Přihlásit se", appHref("/login")], open ? ["Registrovat", appHref("/registrace")] : ["Požádat o přístup", accessMailto]] },
  { title: "Právní informace", links: [["Ochrana údajů", "/ochrana-udaju"], ["Podmínky používání", "/podminky"]] },
] as const;

export function SiteFooter({ open }: { open: boolean }) {
  return (
    <footer className="border-t bg-surface-1">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-muted-foreground">Přehledné CRM pro agentury. Hlídá další krok u leadů, ukládá výsledky hovorů, spojuje e-maily i online schůzky s klientem a po výhře pokračuje dodáním a opakovanými službami.</p>
        </div>
        {cols(open).map((c) => (
          <div key={c.title}>
            <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.04em] text-subtle">{c.title}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {c.links.map(([label, href]) => (
                <li key={label}>{href.startsWith("http") || href.startsWith("mailto:") || href.startsWith("/login") || href.startsWith("/registrace")
                  ? <a href={href} className="text-muted-foreground hover:text-foreground">{label}</a>
                  : <Link href={href} className="text-muted-foreground hover:text-foreground">{label}</Link>}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t">
        <p className="mx-auto max-w-6xl px-4 py-5 text-xs text-subtle sm:px-6">© {new Date().getFullYear()} nexdeals · produkt společnosti Nexari</p>
      </div>
    </footer>
  );
}
