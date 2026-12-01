import Link from "next/link";
import { Logo } from "@/components/brand";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { appHref } from "@/lib/host";
import { accessMailto } from "@/lib/site";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/uvod#funkce", label: "Funkce" },
  { href: "/uvod#jak-to-funguje", label: "Jak to funguje" },
  { href: "/uvod#ceny", label: "Přístup" },
  { href: "/uvod#faq", label: "Časté otázky" },
];

/** Hlavička úvodní stránky: logo vlevo, vpravo přihlášení a registrace. */
export function SiteHeader({ open }: { open: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:gap-4 sm:px-6">
        <Link href="/uvod" aria-label="nexdeals – úvodní stránka" className="shrink-0"><Logo /></Link>
        <nav aria-label="Navigace" className="ml-6 hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <a key={n.href} href={n.href} className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">{n.label}</a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <span className="hidden sm:block"><ThemeToggle /></span>
          <a href={appHref("/login")} className={cn(buttonVariants({ variant: "ghost" }), "h-8 px-2.5 text-[13px] sm:h-9 sm:px-3 sm:text-sm")}>Přihlásit se</a>
          <a href={open ? appHref("/registrace") : accessMailto} className={cn(buttonVariants(), "h-8 px-3 text-[13px] sm:h-9 sm:px-4 sm:text-sm")}>{open ? "Registrovat" : <><span className="sm:hidden">Chci přístup</span><span className="hidden sm:inline">Požádat o přístup</span></>}</a>
        </div>
      </div>
    </header>
  );
}
