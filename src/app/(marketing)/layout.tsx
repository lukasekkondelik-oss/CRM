import type { Metadata } from "next";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { marketingOrigin } from "@/lib/host";
import { getRegistrationOpen } from "@/lib/registration";

const origin = marketingOrigin(process.env.NEXT_PUBLIC_APP_URL);

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  description: "CRM pro agentury: hlídá další krok u každého leadu, ukládá výsledky hovorů, propojí e-maily a online schůzky s klientem a hlídá dodání i opakované služby. Early access na pozvánku.",
  openGraph: {
    type: "website", locale: "cs_CZ", siteName: "nexdeals", url: origin,
    title: "nexdeals – žádný lead nepropadne mezi prsty",
    description: "CRM pro agentury: pipeline, další kroky, výsledky hovorů, e-maily a Google Meet. Od prvního kontaktu po dodání a retainery.",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "nexdeals – CRM pro agentury" }],
  },
  twitter: { card: "summary_large_image", title: "nexdeals – žádný lead nepropadne mezi prsty", description: "CRM pro agentury: od leadu po dodání a opakované služby.", images: ["/og.png"] },
};

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const open = await getRegistrationOpen();
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#obsah" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">Přeskočit na obsah</a>
      <SiteHeader open={open} />
      <main id="obsah" className="flex-1">{children}</main>
      <SiteFooter open={open} />
    </div>
  );
}
