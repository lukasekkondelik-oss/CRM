"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { CalendarPlus, CheckCircle2, Loader2, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useGoogle } from "@/components/google/google-context";
import { addDays } from "@/lib/dates";
import { createClient } from "@/lib/supabase/client";
import { ACTIVITY_TYPES } from "@/lib/deals/helpers";
import type { Activity, ActivityType } from "@/lib/types";
import { cn } from "@/lib/utils";
import { TYPE_ICON } from "./activity-dialog";

/** Typy, u kterých se po dokončení ptáme na výsledek. */
export const RESULT_TYPES: ActivityType[] = ["call", "meeting"];
export const asksForResult = (type: ActivityType) => RESULT_TYPES.includes(type);

interface Quick { label: string; next?: { type: ActivityType; subject: string; days: number } }

/** Rychlé výsledky: vloží větu do zápisu a navrhne další krok (jde přepsat). */
const QUICK: Record<"call" | "meeting", Quick[]> = {
  call: [
    { label: "Dovolal jsem se" },
    { label: "Nezvedá", next: { type: "call", subject: "Zkusit zavolat znovu", days: 1 } },
    { label: "Domluvena schůzka", next: { type: "meeting", subject: "Schůzka", days: 3 } },
    { label: "Zavolat později", next: { type: "call", subject: "Zavolat znovu", days: 7 } },
    { label: "Není zájem" },
  ],
  meeting: [
    { label: "Proběhla" },
    { label: "Zájem o nabídku", next: { type: "email", subject: "Poslat nabídku", days: 1 } },
    { label: "Potřebují čas", next: { type: "call", subject: "Ozvat se a zjistit rozhodnutí", days: 7 } },
    { label: "Není zájem" },
  ],
};

const NEXT_QUICK = [["Dnes", 0], ["Zítra", 1], ["Za 3 dny", 3], ["Za týden", 7], ["Za 2 týdny", 14]] as const;

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  /** právě dokončená aktivita */
  activity: Activity | null;
  dealTitle?: string | null;
  /** deal (nebo osoba) potřebuje naplánovaný další krok */
  needsNext: boolean;
  /** k dealu už je naplánovaná jiná aktivita */
  hasOtherOpen: boolean;
  userId: string;
  today: string;
  onResultSaved: (a: Activity) => void;
  onNextCreated: (a: Activity) => void;
}

export function CompleteDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent>{props.open && props.activity && <Form {...props} activity={props.activity} />}</DialogContent>
    </Dialog>
  );
}

function Form({ activity, dealTitle, needsNext, hasOtherOpen, userId, today, onResultSaved, onNextCreated, onOpenChange }: Props & { activity: Activity }) {
  const kind = activity.type === "meeting" ? "meeting" : "call";
  const [result, setResult] = useState(activity.result ?? "");
  const [showNext, setShowNext] = useState(needsNext && !hasOtherOpen);
  const [nType, setNType] = useState<ActivityType>(kind === "meeting" ? "task" : "call");
  const [nSubject, setNSubject] = useState("");
  const [nDate, setNDate] = useState(addDays(today, 1));
  const [nTime, setNTime] = useState("");
  const [busy, setBusy] = useState(false);
  // online call (Google Meet + pozvánka) u naplánované schůzky
  const google = useGoogle();
  const [online, setOnline] = useState(false);
  const [attendee, setAttendee] = useState("");
  const wantOnline = showNext && nType === "meeting" && online && google.connected;
  const needsTime = wantOnline && (!nDate || !nTime);
  useEffect(() => {
    if (!wantOnline || attendee || !activity.person_id) return;
    let alive = true;
    createClient().from("persons").select("email").eq("id", activity.person_id).maybeSingle().then(({ data }) => {
      if (alive && data?.email) setAttendee((cur) => cur || (data.email as string));
    });
    return () => { alive = false; };
  }, [wantOnline, attendee, activity.person_id]);
  const Icon = TYPE_ICON[activity.type];

  function pick(q: Quick) {
    setResult((r) => (r.trim() ? `${r.trim()}\n${q.label}. ` : `${q.label}. `));
    if (q.next && !nSubject.trim()) {
      setShowNext(true);
      setNType(q.next.type);
      setNSubject(q.next.subject);
      setNDate(addDays(today, q.next.days));
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy || (needsTime && nSubject.trim())) return;
    setBusy(true);
    const sb = createClient();
    let failed = false;
    if (result.trim() !== (activity.result ?? "").trim()) {
      const { data, error } = await sb.from("activities").update({ result: result.trim() || null }).eq("id", activity.id).select().single();
      if (error || !data) failed = true; else onResultSaved(data as Activity);
    }
    if (!failed && showNext && nSubject.trim()) {
      const { data, error } = await sb.from("activities").insert({
        type: nType, subject: nSubject.trim(), due_date: nDate || null, due_time: nTime || null, assigned_to: userId,
        deal_id: activity.deal_id, person_id: activity.person_id, organization_id: activity.organization_id,
      }).select().single();
      if (error || !data) failed = true;
      else {
        let created = data as Activity;
        if (wantOnline) {
          const g = await fetch("/api/google/meet", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ activity_id: created.id, attendee_email: attendee.trim() }) });
          const j = await g.json().catch(() => null);
          if (g.ok) {
            created = { ...created, google_event_id: j.data.event_id, meet_url: j.data.meet_url, attendee_email: attendee.trim() || null };
            toast.success(attendee.trim() ? "Událost je v kalendáři a pozvánka odešla klientovi" : "Událost je v kalendáři");
          } else toast.error(j?.error?.message ?? "Událost v Google Kalendáři se nepodařilo vytvořit.");
        }
        onNextCreated(created);
      }
    }
    setBusy(false);
    if (failed) return void toast.error("Uložení se nepodařilo, zkus to znovu.");
    toast.success(showNext && nSubject.trim() ? "Výsledek uložen a další krok naplánován" : "Výsledek uložen");
    onOpenChange(false);
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <div>
        <DialogTitle>{kind === "meeting" ? "Jak dopadla schůzka?" : "Jak dopadl hovor?"}</DialogTitle>
        <DialogDescription className="flex flex-wrap items-center gap-x-1.5">
          <Icon className="size-3.5" /> <b className="font-medium text-foreground">{activity.subject}</b>
          {dealTitle && <span>· {dealTitle}</span>}
        </DialogDescription>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="cd-result">Výsledek / zápis</Label>
        <div className="flex flex-wrap gap-1.5" aria-label="Rychlé výsledky">
          {QUICK[kind].map((q) => (
            <button key={q.label} type="button" onClick={() => pick(q)} className="rounded-full border px-2.5 py-1 text-xs font-medium hover:bg-muted">{q.label}</button>
          ))}
        </div>
        <Textarea id="cd-result" autoFocus rows={4} value={result} onChange={(e) => setResult(e.target.value)} placeholder="Co se řeklo, na čem jste se domluvili, co klient potřebuje…" />
      </div>

      <div className="rounded-lg border bg-surface-1 p-3">
        {showNext ? (
          <div className="flex flex-col gap-3">
            <p className="flex items-center gap-2 text-sm font-medium"><CalendarPlus className="size-4" /> Další krok</p>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Typ další aktivity">
              {(Object.keys(ACTIVITY_TYPES) as ActivityType[]).map((k) => {
                const I = TYPE_ICON[k];
                return (
                  <button key={k} type="button" role="radio" aria-checked={nType === k} onClick={() => setNType(k)}
                    className={cn("flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-sm", nType === k ? "border-primary bg-accent text-accent-foreground" : "hover:bg-muted")}>
                    <I className="size-4" /> {ACTIVITY_TYPES[k]}
                  </button>
                );
              })}
            </div>
            <Input value={nSubject} onChange={(e) => setNSubject(e.target.value)} placeholder="Co bude následovat? (např. Poslat nabídku)" aria-label="Předmět další aktivity" />
            <div className="flex flex-wrap items-center gap-1.5">
              {NEXT_QUICK.map(([label, n]) => (
                <button key={label} type="button" onClick={() => setNDate(addDays(today, n))}
                  className={cn("rounded-full border px-2.5 py-1 text-xs font-medium", nDate === addDays(today, n) ? "border-primary bg-accent text-accent-foreground" : "hover:bg-muted")}>{label}</button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input type="date" value={nDate} onChange={(e) => setNDate(e.target.value)} aria-label="Termín" />
              <Input type="time" value={nTime} onChange={(e) => setNTime(e.target.value)} aria-label="Čas" />
            </div>
            {nType === "meeting" && (
              <div className="rounded-lg border bg-card p-3">
                {google.connected ? (
                  <div className="flex flex-col gap-3">
                    <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-medium">
                      <span className="flex items-center gap-2"><Video className="size-4" /> Online call (Google Meet) a pozvánka</span>
                      <input type="checkbox" checked={online} onChange={(e) => setOnline(e.target.checked)} className="size-4 accent-[var(--primary)]" aria-label="Online call přes Google Meet" />
                    </label>
                    {online && (
                      <>
                        <div className="flex flex-col gap-1.5">
                          <Label htmlFor="cd-attendee">E-mail klienta (dostane pozvánku)</Label>
                          <Input id="cd-attendee" type="email" value={attendee} onChange={(e) => setAttendee(e.target.value)} placeholder="klient@firma.cz" autoComplete="off" />
                        </div>
                        {needsTime && <p className="text-xs text-warning">Pro událost v kalendáři vyplň datum i čas.</p>}
                      </>
                    )}
                  </div>
                ) : (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground"><Video className="size-4" /> Online call s Google Meet: <Link href="/nastaveni?tab=google" className="text-accent-foreground hover:underline">připoj Google účet</Link></p>
                )}
              </div>
            )}
            {needsNext && !nSubject.trim() && <p className="text-xs text-warning">Bez předmětu se další krok nenaplánuje a deal zůstane bez dalšího kroku.</p>}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 text-muted-foreground"><CheckCircle2 className="size-4 text-success" /> {hasOtherOpen ? "K dealu už je naplánovaný další krok." : "Další krok teď není potřeba."}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => setShowNext(true)}><CalendarPlus /> Naplánovat další</Button>
          </div>
        )}
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Přeskočit</Button>
        <Button type="submit" disabled={busy || (needsTime && !!nSubject.trim())}>{busy && <Loader2 className="animate-spin" />} Uložit</Button>
      </DialogFooter>
    </form>
  );
}
