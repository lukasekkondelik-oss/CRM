import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";

export const metadata: Metadata = { title: "Ochrana údajů", description: "Jak nexdeals nakládá s daty uživatelů a jejich kontaktů." };

export default function PrivacyPage() {
  return (
    <LegalPage title="Ochrana údajů">
      <p>Tato stránka stručně popisuje, jak nexdeals nakládá s daty. Úplné právní znění zásad ochrany osobních údajů doplníme před oficiálním spuštěním pro veřejnost.</p>
      <h2>Jaká data zpracováváme</h2>
      <ul>
        <li>Údaje o účtu: jméno, e-mail a přihlašovací údaje (heslo ukládá poskytovatel přihlášení v zahashované podobě).</li>
        <li>Obsah, který do CRM zadáte nebo importujete: firmy, osoby, dealy, aktivity, poznámky a štítky.</li>
        <li>Pokud propojíte Google účet: e-maily, ve kterých je v hlavičce (Od, Komu, Kopie) osoba, kterou máte v CRM, a události, které z nexdeals vytvoříte v kalendáři.</li>
      </ul>
      <h2>Oddělení dat</h2>
      <p>Každý účet má vlastní oddělený prostor. Přístup k datům je omezený přímo v databázi, takže uživatel jednoho účtu nemá přístup k datům jiného účtu.</p>
      <h2>Propojení s Googlem</h2>
      <ul>
        <li>Přístupové tokeny k Google účtu ukládáme šifrovaně a nejsou dostupné v prohlížeči.</li>
        <li>Ostatní pošta, která nesouvisí s kontakty z CRM, se do databáze neukládá.</li>
        <li>Propojení můžete kdykoli odpojit v Nastavení → Google. Tím se token odvolá. E-maily, které už jsou v CRM, můžete jednotlivě odebrat.</li>
      </ul>
      <h2>Vaše práva</h2>
      <p>Svá data můžete kdykoli exportovat do CSV. Smazání účtu a dat řešíme na požádání, postup upřesníme v úplném znění zásad.</p>
    </LegalPage>
  );
}
