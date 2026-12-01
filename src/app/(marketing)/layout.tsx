import type { Metadata } from "next";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { marketingOrigin } from "@/lib/host";

const origin = marketingOrigin(process.env.NEXT_PUBLIC_APP_URL);

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  description: "Přehledné CRM, které hlídá další krok u každého dealu, ukládá výsledky hovorů a propojí e-maily a online schůzky s klientem. Registrace zdarma.",
  openGraph: {
    type: "website", locale: "cs_CZ", siteName: "nexdeals", url: origin,
    title: "nexdeals – žádný obchod nepropadne mezi prsty",
    description: "CRM pro finanční poradce a malé obchodní týmy: pipeline, další kroky, výsledky hovorů, e-maily a Google Meet na jednom místě.",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "nexdeals – CRM pro finanční poradce" }],
  },
  twitter: { card: "summary_large_image", title: "nexdeals – žádný obchod nepropadne mezi prsty", description: "CRM pro finanční poradce a malé obchodní týmy.", images: ["/og.png"] },
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#obsah" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">Přeskočit na obsah</a>
      <SiteHeader />
      <main id="obsah" className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
