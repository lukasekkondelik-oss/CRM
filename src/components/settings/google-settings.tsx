"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarClock, CheckCircle2, Loader2, Mail, RefreshCw, TriangleAlert, Unplug } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { formatDateTime } from "@/lib/format";
import type { loadSettings } from "@/lib/data/settings";

type G = NonNullable<Awaited<ReturnType<typeof loadSettings>>>["google"];

const NOTICES: Record<string, [("ok" | "warn"), string]> = {
  connected: ["ok", "Google účet je připojený. První synchronizace e-mailů běží na pozadí, může to pár minut trvat."],
  denied: ["warn", "Přihlášení k Googlu jsi zrušil, nic se nezměnilo."],
  scopes: ["warn", "V souhlasu chyběla některá oprávnění (Kalendář nebo Gmail). Zkus to znovu a nech zaškrtnutá všechna."],
  state: ["warn", "Přihlášení vypršelo nebo se nepodařilo ověřit. Zkus to prosím znovu."],
  norefresh: ["warn", "Google nevrátil trvalý přístup. V účtu Google (Zabezpečení → Přístup třetích stran) odeber nexdeals a připoj znovu."],
  not_configured: ["warn", "Integrace na serveru zatím není nastavená (viz návod níže)."],
  error: ["warn", "Připojení se nepovedlo. Zkontroluj nastavení klienta v Google Cloud (adresa pro přesměrování) a zkus to znovu."],
  save: ["warn", "Připojení se nepodařilo uložit. Zkus to znovu."],
  profile: ["warn", "Chybí profil uživatele, odhlas se a přihlas znovu."],
};

const noop = () => () => {};

export function GoogleSettings({ google, notice }: { google: G; notice?: string }) {
  const router = useRouter();
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const [busy, setBusy] = useState<"sync" | "disconnect" | null>(null);
  const [confirm, setConfirm] = useState(false);
  const n = notice ? NOTICES[notice] : undefined;
  const conn = google.connection;

  async function sync() {
    setBusy("sync");
    try {
      const res = await fetch("/api/google/sync?force=1", { method: "POST" });
      const j = await res.json().catch(() => null);
      if (!res.ok) toast.error(j?.error?.message ?? "Synchronizace se nepovedla.");
      else toast.success(j.data.added > 0 ? `Staženo ${j.data.added} nových e-mailů` : "Žádné nové e-maily s kontakty z CRM");
      router.refresh();
    } finally { setBusy(null); }
  }

  async function disconnect() {
    setBusy("disconnect");
    try {
      const res = await fetch("/api/google/disconnect", { method: "POST" });
      if (!res.ok) return void toast.error("Odpojení se nepovedlo.");
      toast.success("Google účet odpojen");
      router.refresh();
    } finally { setBusy(null); }
  }

  if (!google.available) {
    return <p className="rounded-lg bg-warning-soft px-3 py-3 text-sm text-warning">Chybí databázové tabulky pro Google integraci. Spusť migraci <code>20261125000000_google_integration.sql</code> (nebo celý <code>supabase/manual/apply_pending.sql</code>).</p>;
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      {n && (
        <p className={`flex items-start gap-2 rounded-lg px-3 py-3 text-sm ${n[0] === "ok" ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}`}>
          {n[0] === "ok" ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> : <TriangleAlert className="mt-0.5 size-4 shrink-0" />} {n[1]}
        </p>
      )}

      <Card>
        <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2">Google Workspace {conn && <Badge variant="success">Připojeno</Badge>}</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-4 text-sm">
          <ul className="grid gap-3 sm:grid-cols-2">
            <li className="flex gap-3 rounded-lg border p-3"><Mail className="mt-0.5 size-4 shrink-0 text-accent-foreground" /><span><b className="font-medium">E-maily v CRM.</b> Odeslané i přijaté zprávy s kontakty z CRM se ukládají k osobě, firmě a dealu. Ostatní pošta se nečte do CRM.</span></li>
            <li className="flex gap-3 rounded-lg border p-3"><CalendarClock className="mt-0.5 size-4 shrink-0 text-accent-foreground" /><span><b className="font-medium">Online call.</b> U schůzky jedním přepínačem vznikne událost v kalendáři s odkazem na Google Meet a klient dostane pozvánku.</span></li>
          </ul>

          {!google.configured ? (
            <p className="rounded-lg bg-warning-soft px-3 py-2.5 text-warning">Na serveru chybí <code>GOOGLE_CLIENT_ID</code>, <code>GOOGLE_CLIENT_SECRET</code> nebo <code>GOOGLE_TOKEN_KEY</code>. Postup je v návodu níže.</p>
          ) : conn ? (
            <div className="flex flex-col gap-3">
              <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-[auto_1fr]">
                <dt className="text-muted-foreground">Účet</dt><dd className="font-medium">{conn.google_email}</dd>
                <dt className="text-muted-foreground">Poslední synchronizace</dt><dd>{conn.last_sync_at ? formatDateTime(conn.last_sync_at) : "zatím neproběhla"}</dd>
                <dt className="text-muted-foreground">E-mailů v CRM</dt><dd className="tabular-nums">{google.emailCount}</dd>
              </dl>
              {conn.sync_error && <p className="flex items-start gap-2 rounded-lg bg-danger-soft px-3 py-2.5 text-danger"><TriangleAlert className="mt-0.5 size-4 shrink-0" /> {conn.sync_error}</p>}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={sync} disabled={busy !== null}>{busy === "sync" ? <Loader2 className="animate-spin" /> : <RefreshCw />} Synchronizovat teď</Button>
                <a href="/api/google/connect" className={buttonVariants({ variant: "outline" })}>Připojit znovu</a>
                <Button variant="ghost" className="text-danger" onClick={() => setConfirm(true)} disabled={busy !== null}><Unplug /> Odpojit</Button>
              </div>
            </div>
          ) : (
            <div><a href="/api/google/connect" className={buttonVariants({ size: "lg" })}>Připojit Google účet</a></div>
          )}
        </CardContent>
      </Card>

      <details className="rounded-xl border bg-card p-5 text-sm" open={!google.configured}>
        <summary className="cursor-pointer font-medium">Návod: nastavení Google Cloud (jednorázově, správce)</summary>
        <ol className="mt-4 list-decimal space-y-2.5 pl-5 text-muted-foreground">
          <li>V <b className="font-medium text-foreground">Google Cloud Console</b> (přihlášený firemním účtem) vytvoř projekt „nexdeals“ a v <i>APIs &amp; Services → Library</i> zapni <b className="font-medium text-foreground">Gmail API</b> a <b className="font-medium text-foreground">Google Calendar API</b>.</li>
          <li><i>OAuth consent screen</i> (Google Auth platform): typ uživatele <b className="font-medium text-foreground">Internal</b> (jen tvoje organizace, Google aplikaci nemusí ověřovat). Přidej oprávnění <code>calendar.events</code> a <code>gmail.readonly</code>.</li>
          <li><i>Clients → Create client</i>: typ <b className="font-medium text-foreground">Web application</b>. Do <i>Authorized redirect URIs</i> přidej <code className="break-all">{origin ? `${origin}/api/google/callback` : "https://TVOJE-DOMENA/api/google/callback"}</code> (a stejnou adresu pro každou doménu, na které aplikace běží).</li>
          <li>Na <b className="font-medium text-foreground">Vercelu</b> (Settings → Environment Variables, Sensitive) přidej <code>GOOGLE_CLIENT_ID</code>, <code>GOOGLE_CLIENT_SECRET</code> a <code>GOOGLE_TOKEN_KEY</code> (libovolný dlouhý náhodný řetězec, např. 48 znaků; slouží k šifrování tokenů v databázi) a volitelně <code>CRON_SECRET</code> pro pravidelnou noční synchronizaci. Pak Redeploy.</li>
          <li>Vrať se sem a klikni na <b className="font-medium text-foreground">Připojit Google účet</b>.</li>
        </ol>
      </details>

      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Odpojit Google účet?" confirmLabel="Odpojit"
        description="Přestane se synchronizovat pošta a nepůjde vytvářet online cally v kalendáři. E-maily, které už jsou v CRM, zůstanou." onConfirm={disconnect} />
    </div>
  );
}
