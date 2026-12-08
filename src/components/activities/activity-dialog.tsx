"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { CheckCircle2, Copy, ExternalLink, Flag, ListChecks, Loader2, Mail, Phone, Trash2, Users, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useGoogle } from "@/components/google/google-context";
import { searchDeals } from "@/lib/contacts/search";
import { addDays } from "@/lib/dates";
import { createClient } from "@/lib/supabase/client";
import { ACTIVITY_TYPES, type Member } from "@/lib/deals/helpers";
import type { Activity, ActivityType } from "@/lib/types";
import { cn } from "@/lib/utils";

export const TYPE_ICON: Record<ActivityType, typeof Phone> = { call: Phone, meeting: Users, task: ListChecks, email: Mail, deadline: Flag };

/** Co o dealu potřebujeme pro vazbu aktivity. */
export interface DealRef { id: string; title: string; person_id: string | null; organization_id: string | null }

export type DialogMode = "create" | "edit" | "next";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  mode: DialogMode;
  members: Member[];
  userId: string;
  today: string;
  activity?: Activity | null;
  /** předvybraný deal (u „další aktivity“, v detailu dealu) */
  deal?: DealRef | null;
  /** deal pro zobrazení názvu u editované aktivity */
  dealTitle?: string | null;
  /** vazba na osobu/firmu pro aktivitu bez dealu (např. další krok po dokončení úkolu osoby) */
  link?: { person_id: string | null; organization_id: string | null } | null;
  defaultDate?: string;
  defaultType?: ActivityType;
  /** persistovaná aktivita po vytvoření/úpravě (`deal` je vybraný deal u nové aktivity) */
  onSaved: (a: Activity, deal?: DealRef | null) => void;
  onDeleted?: (id: string) => void;
  /** v režimu edit: tlačítko „Hotovo“ */
  onComplete?: (a: Activity) => void;
}

export function ActivityDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent>{props.open && <Form {...props} />}</DialogContent>
    </Dialog>
  );
}

const QUICK = [["Dnes", 0], ["Zítra", 1], ["Za 3 dny", 3], ["Za týden", 7], ["Za 2 týdny", 14], ["Za měsíc", 30]] as const;

function Form({ mode, members, userId, today, activity, deal: presetDeal, dealTitle, link, defaultDate, defaultType, onSaved, onDeleted, onComplete, onOpenChange }: Props) {
  const [type, setType] = useState<ActivityType>(activity?.type ?? defaultType ?? "call");
  const [subject, setSubject] = useState(activity?.subject ?? "");
  const [date, setDate] = useState(activity?.due_date ?? defaultDate ?? (mode === "next" ? addDays(today, 1) : today));
  const [time, setTime] = useState(activity?.due_time?.slice(0, 5) ?? "");
  const [duration, setDuration] = useState(activity?.duration_min ? String(activity.duration_min) : "");
  const [assignee, setAssignee] = useState(activity ? (activity.assigned_to ?? "") : userId);
  const [note, setNote] = useState(activity?.note ?? "");
  const [result, setResult] = useState(activity?.result ?? "");
  const [pickedDeal, setPickedDeal] = useState<DealRef | null>(null);
  const [dealOptions, setDealOptions] = useState<DealRef[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // online call (Google Meet + pozvánka)
  const google = useGoogle();
  const [online, setOnline] = useState(!!activity?.google_event_id);
  const [attendee, setAttendee] = useState(activity?.attendee_email ?? "");

  const deal = presetDeal ?? pickedDeal;
  const personId = deal?.person_id ?? link?.person_id ?? activity?.person_id ?? null;
  const wantOnline = type === "meeting" && online;
  const needsTime = wantOnline && (!date || !time);

  // e-mail účastníka předvyplníme z osoby u dealu
  useEffect(() => {
    if (!wantOnline || attendee || !personId) return;
    let alive = true;
    createClient().from("persons").select("email").eq("id", personId).maybeSingle().then(({ data }) => {
      if (alive && data?.email) setAttendee((cur) => cur || (data.email as string));
    });
    return () => { alive = false; };
  }, [wantOnline, personId, attendee]);
  // telefon osoby u hovoru, aby šlo rovnou volat
  const [fetched, setFetched] = useState<{ id: string; name: string; phone: string } | null>(null);
  useEffect(() => {
    if (type !== "call" || !personId) return;
    let alive = true;
    createClient().from("persons").select("first_name,last_name,phone").eq("id", personId).maybeSingle().then(({ data }) => {
      if (!alive) return;
      const phone = (data?.phone as string | null)?.trim();
      setFetched(phone ? { id: personId, name: [data?.first_name, data?.last_name].filter(Boolean).join(" "), phone } : null);
    });
    return () => { alive = false; };
  }, [type, personId]);
  const contact = type === "call" && fetched?.id === personId ? fetched : null;
  const fixedDeal = !!presetDeal || mode === "edit";
  const title = mode === "edit" ? "Upravit aktivitu" : mode === "next" ? "Naplánovat další aktivitu?" : "Nová aktivita";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!subject.trim() || busy || needsTime) return;
    setBusy(true);
    const fields = {
      type, subject: subject.trim(), note: note.trim() || null, due_date: date || null, due_time: time || null,
      duration_min: Number(duration) > 0 ? Math.round(Number(duration)) : null, assigned_to: assignee || null,
      ...(mode === "edit" && activity?.done ? { result: result.trim() || null } : {}),
    };
    const sb = createClient();
    const res = mode === "edit" && activity
      ? await sb.from("activities").update(fields).eq("id", activity.id).select().single()
      : await sb.from("activities").insert({
          ...fields,
          deal_id: deal?.id ?? null,
          person_id: deal?.person_id ?? link?.person_id ?? null,
          organization_id: deal?.organization_id ?? link?.organization_id ?? null,
        }).select().single();
    if (res.error || !res.data) { setBusy(false); return void toast.error("Aktivitu se nepodařilo uložit."); }
    let saved = res.data as Activity;
    toast.success(mode === "edit" ? "Aktivita upravena" : "Aktivita naplánována");
    if (wantOnline) {
      const g = await fetch("/api/google/meet", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ activity_id: saved.id, attendee_email: attendee.trim() }) });
      const j = await g.json().catch(() => null);
      if (g.ok) {
        saved = { ...saved, google_event_id: j.data.event_id, meet_url: j.data.meet_url, attendee_email: attendee.trim() || null };
        toast.success(attendee.trim() ? "Událost je v kalendáři a pozvánka odešla klientovi" : "Událost je v kalendáři");
      } else toast.error(j?.error?.message ?? "Událost v Google Kalendáři se nepodařilo vytvořit.");
    } else if (activity?.google_event_id) {
      const g = await fetch(`/api/google/meet?activity_id=${activity.id}`, { method: "DELETE" });
      if (g.ok) saved = { ...saved, google_event_id: null, meet_url: null };
      else toast.error("Událost se nepodařilo odebrat z Google Kalendáře.");
    }
    setBusy(false);
    onSaved(saved, deal);
    onOpenChange(false);
  }

  async function remove() {
    if (!activity) return;
    if (activity.google_event_id) {
      const g = await fetch(`/api/google/meet?activity_id=${activity.id}`, { method: "DELETE" });
      if (!g.ok) return void toast.error("Událost se nepodařilo smazat z Google Kalendáře, aktivita zůstala.");
    }
    const { error } = await createClient().from("activities").delete().eq("id", activity.id);
    if (error) return void toast.error("Aktivitu se nepodařilo smazat.");
    toast.success("Aktivita smazána");
    onDeleted?.(activity.id);
    onOpenChange(false);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <DialogTitle>{title}</DialogTitle>
        {mode === "next" && (
          <DialogDescription>
            {presetDeal ? <>Deal <b>{presetDeal.title}</b> by měl mít vždy naplánovaný další krok.</> : "Naplánuj, co bude následovat."}
          </DialogDescription>
        )}
        {mode !== "next" && <DialogDescription className="sr-only">Formulář aktivity</DialogDescription>}
      </div>

      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Typ aktivity">
        {(Object.keys(ACTIVITY_TYPES) as ActivityType[]).map((k) => {
          const Icon = TYPE_ICON[k];
          return (
            <button key={k} type="button" role="radio" aria-checked={type === k} onClick={() => setType(k)}
              className={cn("flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm", type === k ? "border-primary bg-accent text-accent-foreground" : "hover:bg-muted")}>
              <Icon className="size-4" /> {ACTIVITY_TYPES[k]}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ac-subject">Předmět *</Label>
        <Input id="ac-subject" autoFocus value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Např. Zavolat ohledně nabídky" />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="ac-date">Termín</Label>
        <div className="flex flex-wrap gap-1.5">
          {QUICK.map(([label, n]) => (
            <button key={label} type="button" onClick={() => setDate(addDays(today, n))}
              className={cn("rounded-full border px-2.5 py-1 text-xs font-medium", date === addDays(today, n) ? "border-primary bg-accent text-accent-foreground" : "hover:bg-muted")}>
              {label}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input id="ac-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Čas" />
          <Input type="number" min={5} step={5} value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="Délka (min)" aria-label="Délka v minutách" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ac-assignee">Přiřazeno</Label>
          <Select id="ac-assignee" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            <option value="">Nikomu</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Deal</Label>
          {fixedDeal ? (
            (deal?.title ?? dealTitle) ? (
              <Link href={`/dealy/${deal?.id ?? activity?.deal_id}`} className="flex h-10 items-center truncate text-sm text-accent-foreground hover:underline">{deal?.title ?? dealTitle}</Link>
            ) : <span className="flex h-10 items-center text-sm text-muted-foreground">Bez dealu</span>
          ) : (
            <Combobox
              value={pickedDeal?.id ?? null}
              options={dealOptions.map((d) => ({ id: d.id, label: d.title }))}
              search={searchDeals}
              placeholder="Bez dealu"
              onChange={(id, opt) => {
                const d = (opt?.data as DealRef | undefined) ?? null;
                if (d) setDealOptions((o) => [...o, d]);
                setPickedDeal(id ? d : null);
              }}
            />
          )}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ac-note">Poznámka</Label>
        <Textarea id="ac-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Volitelné" className="min-h-[3.5rem] max-h-40 resize-y overflow-y-auto" />
      </div>

      {type === "call" && contact && (
        <div className="flex items-center justify-between gap-3 rounded-lg border bg-surface-1 p-3">
          <div className="min-w-0">
            <p className="truncate text-xs text-muted-foreground">{contact.name || "Telefon"}</p>
            <a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-2 text-base font-medium text-accent-foreground hover:underline">
              <Phone className="size-4" /> {contact.phone}
            </a>
          </div>
          <Button type="button" variant="outline" size="sm" aria-label="Kopírovat telefonní číslo"
            onClick={() => navigator.clipboard?.writeText(contact.phone).then(() => toast.success("Číslo zkopírováno"))}><Copy /> Kopírovat</Button>
        </div>
      )}

      {type === "meeting" && (
        <div className="rounded-lg border bg-surface-1 p-3">
          {google.connected ? (
            <div className="flex flex-col gap-3">
              <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-medium">
                <span className="flex items-center gap-2"><Video className="size-4" /> Online call (Google Meet) a pozvánka</span>
                <input type="checkbox" checked={online} onChange={(e) => setOnline(e.target.checked)} className="size-4 accent-[var(--primary)]" aria-label="Online call přes Google Meet" />
              </label>
              {online && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="ac-attendee">E-mail klienta (dostane pozvánku)</Label>
                    <Input id="ac-attendee" type="email" value={attendee} onChange={(e) => setAttendee(e.target.value)} placeholder="klient@firma.cz" autoComplete="off" />
                  </div>
                  {needsTime && <p className="text-xs text-warning">Pro událost v kalendáři vyplň datum i čas.</p>}
                  {activity?.meet_url && <a href={activity.meet_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-accent-foreground hover:underline"><ExternalLink className="size-3.5" /> Otevřít Google Meet</a>}
                  <p className="text-xs text-muted-foreground">Událost se vytvoří v kalendáři <b className="font-medium">{google.email}</b>. Pozvánku rozešle Google; změna termínu ji aktualizuje, smazání aktivity událost zruší.</p>
                </>
              )}
            </div>
          ) : (
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><Video className="size-4" /> Online call s Google Meet: <Link href="/nastaveni?tab=google" className="text-accent-foreground hover:underline">připoj Google účet</Link></p>
          )}
        </div>
      )}

      {mode === "edit" && activity?.done && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ac-result">Výsledek</Label>
          <Textarea id="ac-result" rows={3} value={result} onChange={(e) => setResult(e.target.value)} placeholder="Co se řeklo, jak to dopadlo" />
        </div>
      )}

      <DialogFooter className="items-center justify-between sm:justify-between">
        <div className="flex gap-1">
          {mode === "edit" && (
            confirmDelete ? (
              <Button type="button" variant="destructive" size="sm" onClick={remove}>Opravdu smazat</Button>
            ) : (
              <Button type="button" variant="ghost" size="sm" className="text-danger" onClick={() => setConfirmDelete(true)}><Trash2 /> Smazat</Button>
            )
          )}
          {mode === "edit" && activity && !activity.done && onComplete && (
            <Button type="button" variant="outline" size="sm" onClick={() => { onComplete(activity); onOpenChange(false); }}><CheckCircle2 /> Hotovo</Button>
          )}
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>{mode === "next" ? "Přeskočit" : "Zrušit"}</Button>
          <Button type="submit" disabled={!subject.trim() || busy || needsTime}>
            {busy && <Loader2 className="animate-spin" />} {mode === "edit" ? "Uložit" : "Naplánovat"}
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
}
