import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { DealVM, Member, OrgLite, PersonLite } from "@/lib/deals/helpers";
import { fetchAll } from "./paged";
import type { ActivityType, Deal, Label, Pipeline, Stage } from "@/lib/types";

const LIMIT = 5000;

/** `.in("id", ...)` po dávkách (limit délky URL). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function fetchByIds<T>(supabase: any, table: string, columns: string, ids: (string | null)[]): Promise<T[]> {
  const unique = [...new Set(ids.filter((x): x is string => !!x))];
  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += 100) chunks.push(unique.slice(i, i + 100));
  const results = await Promise.all(chunks.map((c) => supabase.from(table).select(columns).in("id", c)));
  return results.flatMap((r) => (r.data ?? []) as T[]);
}

/** Načte vše pro Pipeline obrazovku. Tabulky se čtou odděleně (bez embedů) a spojují v JS. */
export async function loadPipelineData(requestedPipelineId?: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const [pipelinesRes, membersRes, labelsRes] = await Promise.all([
    supabase.from("pipelines").select("id, workspace_id, name, position").order("position"),
    supabase.from("profiles").select("id, full_name, avatar_url").order("full_name"),
    supabase.from("labels").select("*").order("name"),
  ]);

  const pipelines = (pipelinesRes.data ?? []) as Pipeline[];
  const pipeline = pipelines.find((p) => p.id === requestedPipelineId) ?? pipelines[0] ?? null;
  if (!pipeline || !user) return null;

  const [stagesRes, dealRows, dealLabelRows, activityRows] = await Promise.all([
    supabase.from("stages").select("*").eq("pipeline_id", pipeline.id).order("position"),
    fetchAll<Deal>((f, t) => supabase.from("deals").select("*").eq("pipeline_id", pipeline.id).order("position").order("id").range(f, t), LIMIT * 10),
    fetchAll<{ deal_id: string; label_id: string }>((f, t) => supabase.from("deal_labels").select("deal_id, label_id").order("deal_id").order("label_id").range(f, t)),
    fetchAll<{ deal_id: string; due_date: string | null; due_time: string | null; subject: string | null; type: ActivityType | null }>((f, t) => supabase.from("activities").select("deal_id, due_date, due_time, subject, type").eq("done", false).not("deal_id", "is", null).order("id").range(f, t)),
  ]);

  const labelsByDeal = new Map<string, string[]>();
  for (const dl of dealLabelRows) {
    labelsByDeal.set(dl.deal_id, [...(labelsByDeal.get(dl.deal_id) ?? []), dl.label_id]);
  }
  type Next = { count: number; due: string | null; time: string; subject: string | null; type: ActivityType | null };
  const act = new Map<string, Next>();
  for (const a of activityRows) {
    const cur = act.get(a.deal_id) ?? { count: 0, due: null, time: "", subject: null, type: null };
    cur.count += 1;
    // nejbližší termín; aktivity bez termínu jdou až za ty s termínem
    const better = !cur.subject || (a.due_date && (!cur.due || a.due_date < cur.due || (a.due_date === cur.due && (a.due_time ?? "") < cur.time)));
    if (better) { cur.due = a.due_date; cur.time = a.due_time ?? ""; cur.subject = a.subject; cur.type = a.type; }
    act.set(a.deal_id, cur);
  }

  const deals: DealVM[] = dealRows.map((d) => ({
    ...d,
    value: Number(d.value),
    labelIds: labelsByDeal.get(d.id) ?? [],
    openActivities: act.get(d.id)?.count ?? 0,
    nextDue: act.get(d.id)?.due ?? null,
    nextSubject: act.get(d.id)?.subject ?? null,
    nextType: act.get(d.id)?.type ?? null,
  }));

  // Kontakty načítáme jen ty, na které se dealy odkazují (zbytek řeší serverové hledání).
  const persons = await fetchByIds<PersonLite>(supabase, "persons", "id, first_name, last_name, organization_id",
    deals.map((d) => d.person_id));
  const orgs = await fetchByIds<OrgLite>(supabase, "organizations", "id, name",
    [...deals.map((d) => d.organization_id), ...persons.map((p) => p.organization_id)]);

  return {
    now: Date.now(),
    userId: user.id,
    pipelines,
    pipeline,
    stages: (stagesRes.data ?? []) as Stage[],
    deals,
    members: (membersRes.data ?? []) as Member[],
    labels: (labelsRes.data ?? []) as Label[],
    persons,
    orgs,
  };
}
