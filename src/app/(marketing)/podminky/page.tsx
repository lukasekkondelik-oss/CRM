import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";

export const metadata: Metadata = { title: "Podmínky používání", description: "Podmínky používání služby nexdeals." };

export default function TermsPage() {
  return (
    <LegalPage title="Podmínky používání">
      <p>nexdeals je v testovacím provozu (early access). Úplné znění obchodních podmínek zveřejníme před oficiálním spuštěním pro veřejnost.</p>
      <h2>Do té doby platí</h2>
      <ul>
        <li>Službu můžete během testovacího provozu používat zdarma a bez platební karty.</li>
        <li>O změně podmínek nebo o zpoplatnění vás budeme informovat předem.</li>
        <li>Za obsah, který do CRM vložíte, včetně osobních údajů vašich klientů, odpovídáte vy. Používejte nexdeals v souladu s platnými právními předpisy.</li>
        <li>Svá data můžete kdykoli exportovat do CSV.</li>
      </ul>
    </LegalPage>
  );
}
