import "server-only";
import { createClient } from "@/lib/supabase/server";
import { leadStageIds, type Member, type OrgLite, type PersonLite } from "@/lib/deals/helpers";
import type { ActivityType, Deal, Stage } from "@/lib/types";
import { fetchByIds } from "./pipeline";
import { fetchAll } from "./paged";

export interface LeadDeal extends Deal {
  openActivities: number;
  nextDue: string | null;
  nextSubject: string | null;
  nextType: ActivityType | null;
}

/** Otevřené dealy v první fázi každé pipeline (lead) + jejich nejbližší naplánovaná aktivita. */
export async function loadLeads() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const [stagesRes, membersRes] = await Promise.all([
    supabase.from("stages").select("id, pipeline_id, name, position"),
    supabase.from("profiles").select("id, full_name, avatar_url").order("full_name"),
  ]);
  const stages = (stagesRes.data ?? []) as Pick<Stage, "id" | "pipeline_id" | "name" | "position">[];
  const leadIds = [...leadStageIds(stages)];
  if (leadIds.length === 0) return { leads: [] as LeadDeal[], persons: [] as PersonLite[], orgs: [] as OrgLite[], members: (membersRes.data ?? []) as Member[], stageName: new Map<string, string>() };

  const dealRows = await fetchAll<Deal>((f, t) => supabase.from("deals").select("*").eq("status", "open").in("stage_id", leadIds).order("created_at", { ascending: false }).order("id").range(f, t));
  const raw = dealRows.map((d) => ({ ...d, value: Number(d.value) }));
  const ids = raw.map((d) => d.id);

  type Act = { deal_id: string; due_date: string | null; due_time: string | null; subject: string; type: ActivityType };
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 100) chunks.push(ids.slice(i, i + 100));
  const acts = (await Promise.all(chunks.map((c) =>
    fetchAll<Act>((f, t) => supabase.from("activities").select("deal_id, due_date, due_time, subject, type").eq("done", false).in("deal_id", c).order("id").range(f, t)),
  ))).flat();
  const next = new Map<string, { count: number; due: string | null; time: string; subject: string; type: ActivityType }>();
  for (const a of acts) {
    const cur = next.get(a.deal_id);
    const better = !cur || (a.due_date && (!cur.due || a.due_date < cur.due || (a.due_date === cur.due && (a.due_time ?? "") < cur.time)));
    next.set(a.deal_id, { count: (cur?.count ?? 0) + 1, ...(better ? { due: a.due_date, time: a.due_time ?? "", subject: a.subject, type: a.type } : { due: cur!.due, time: cur!.time, subject: cur!.subject, type: cur!.type }) });
  }
  const leads: LeadDeal[] = raw.map((d) => ({
    ...d, openActivities: next.get(d.id)?.count ?? 0, nextDue: next.get(d.id)?.due ?? null,
    nextSubject: next.get(d.id)?.subject ?? null, nextType: next.get(d.id)?.type ?? null,
  }));

  const persons = await fetchByIds<PersonLite>(supabase, "persons", "id, first_name, last_name, organization_id", leads.map((d) => d.person_id));
  const orgs = await fetchByIds<OrgLite>(supabase, "organizations", "id, name", [...leads.map((d) => d.organization_id), ...persons.map((p) => p.organization_id)]);
  return { leads, persons, orgs, members: (membersRes.data ?? []) as Member[], stageName: new Map(stages.map((s) => [s.id, s.name])) };
}
