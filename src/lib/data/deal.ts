import "server-only";
import { createClient } from "@/lib/supabase/server";
import { fetchByIds } from "./pipeline";
import type { Member, OrgLite, PersonLite } from "@/lib/deals/helpers";
import type { Activity, CrmEmail, Deal, DealHistory, Label, Note, Pipeline, Stage } from "@/lib/types";

export async function loadDealData(id: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: deal } = await supabase.from("deals").select("*").eq("id", id).maybeSingle();
  if (!deal || !user) return null;

  const [pipelineRes, stagesRes, membersRes, labelsRes, dealLabelsRes, actsRes, notesRes, histRes, emailsRes] =
    await Promise.all([
      supabase.from("pipelines").select("id, workspace_id, name, position").eq("id", deal.pipeline_id).single(),
      supabase.from("stages").select("*").eq("pipeline_id", deal.pipeline_id).order("position"),
      supabase.from("profiles").select("id, full_name, avatar_url").order("full_name"),
      supabase.from("labels").select("*").order("name"),
      supabase.from("deal_labels").select("label_id").eq("deal_id", id),
      supabase.from("activities").select("*").eq("deal_id", id).order("due_date", { nullsFirst: false }),
      supabase.from("notes").select("*").eq("deal_id", id).order("created_at", { ascending: false }),
      supabase.from("deal_history").select("*").eq("deal_id", id).order("changed_at", { ascending: false }),
      // e-maily k tomuto dealu i veškerá komunikace s kontaktní osobou dealu
      supabase.from("emails").select("id, user_id, thread_id, direction, from_email, from_name, to_emails, cc_emails, subject, snippet, body_text, sent_at").or(deal.person_id ? `deal_id.eq.${id},person_id.eq.${deal.person_id}` : `deal_id.eq.${id}`).order("sent_at", { ascending: false }).limit(100),
    ]);

  const persons = await fetchByIds<PersonLite>(supabase, "persons", "id, first_name, last_name, organization_id", [deal.person_id]);
  const orgs = await fetchByIds<OrgLite>(supabase, "organizations", "id, name", [deal.organization_id, ...persons.map((p) => p.organization_id)]);

  return {
    now: Date.now(),
    userId: user.id,
    deal: { ...(deal as Deal), value: Number(deal.value) },
    pipeline: pipelineRes.data as Pipeline,
    stages: (stagesRes.data ?? []) as Stage[],
    members: (membersRes.data ?? []) as Member[],
    labels: (labelsRes.data ?? []) as Label[],
    labelIds: (dealLabelsRes.data ?? []).map((r) => r.label_id as string),
    persons,
    orgs,
    activities: (actsRes.data ?? []) as Activity[],
    notes: (notesRes.data ?? []) as Note[],
    history: (histRes.data ?? []) as DealHistory[],
    emails: (emailsRes.data ?? []) as CrmEmail[],
  };
}
