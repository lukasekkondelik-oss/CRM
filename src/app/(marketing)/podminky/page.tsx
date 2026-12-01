import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";

export const metadata: Metadata = { title: "Podmínky používání", description: "Podmínky používání služby nexdeals." };

export default function TermsPage() {
  return (
    <LegalPage title="Podmínky používání">
      <p>nexdeals je v testovacím provozu (early access). Úplné znění obchodních podmínek zveřejníme před oficiálním spuštěním pro veřejnost.</p>
      <h2>Do té doby platí</h2>
      <ul>
        <li>Přístup do testovacího provozu (early access) je zatím jen na pozvánku.</li>
        <li>O podmínkách používání a případných cenách vás budeme informovat předem.</li>
        <li>Za obsah, který do CRM vložíte, včetně osobních údajů vašich klientů, odpovídáte vy. Používejte nexdeals v souladu s platnými právními předpisy.</li>
        <li>Svá data můžete kdykoli exportovat do CSV.</li>
      </ul>
    </LegalPage>
  );
}
