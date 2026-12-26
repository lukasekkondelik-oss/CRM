import "server-only";
import { fetchAll } from "./paged";
import { createClient } from "@/lib/supabase/server";
import { isAdminConfigured } from "@/lib/supabase/admin";
import { googleEnv } from "@/lib/google/server";
import { ENDPOINTS } from "@/lib/api/openapi";
import { MCP_TOOLS } from "@/lib/api/mcp-tools";
import type { Label, Pipeline, Profile, Stage } from "@/lib/types";

export interface Invitation {
  id: string; email: string; role: "admin" | "member"; token: string; created_at: string; expires_at: string; accepted_at: string | null;
}

export interface ApiKeyRow {
  id: string; name: string; key_prefix: string; scopes: ("read" | "write")[]; created_at: string;
  last_used_at: string | null; expires_at: string | null; revoked_at: string | null;
}

export interface OAuthGrantRow {
  id: string; client_name: string; scopes: ("read" | "write")[]; created_at: string; last_used_at: string | null;
  revoked_at: string | null; refresh_expires_at: string;
}

export async function loadSettings() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const [meRes, membersRes, pipelinesRes, stagesRes, dealRows, labelsRes, dealLabelRows, personLabelRows, orgLabelRows, invitesRes, apiKeysRes, grantsRes, clientsRes, googleConnRes, emailsCountRes] = await Promise.all([
    supabase.from("profiles").select("*, workspaces(id, name)").eq("id", user.id).maybeSingle(),
    supabase.from("profiles").select("*").order("full_name"),
    supabase.from("pipelines").select("id, workspace_id, name, position").order("position"),
    supabase.from("stages").select("*").order("position"),
    fetchAll<{ stage_id: string }>((f, t) => supabase.from("deals").select("stage_id").order("id").range(f, t)),
    supabase.from("labels").select("*").order("name"),
    fetchAll<{ label_id: string }>((f, t) => supabase.from("deal_labels").select("label_id").order("deal_id").order("label_id").range(f, t)),
    fetchAll<{ label_id: string }>((f, t) => supabase.from("person_labels").select("label_id").order("person_id").order("label_id").range(f, t)),
    fetchAll<{ label_id: string }>((f, t) => supabase.from("organization_labels").select("label_id").order("organization_id").order("label_id").range(f, t)),
    supabase.from("invitations").select("*").is("accepted_at", null).order("created_at", { ascending: false }),
    supabase.from("api_keys").select("id, name, key_prefix, scopes, created_at, last_used_at, expires_at, revoked_at").order("created_at", { ascending: false }),
    supabase.from("oauth_tokens").select("id, client_id, scopes, created_at, last_used_at, revoked_at, refresh_expires_at").order("created_at", { ascending: false }),
    supabase.from("oauth_clients").select("client_id, client_name"),
    supabase.from("google_connections").select("google_email, last_sync_at, sync_error, created_at").eq("user_id", user.id).maybeSingle(),
    supabase.from("emails").select("id", { count: "exact", head: true }).eq("user_id", user.id),
  ]);
  const clientName = new Map((clientsRes.data ?? []).map((c) => [c.client_id as string, c.client_name as string]));
  const me = meRes.data as (Profile & { workspaces: { id: string; name: string } | { id: string; name: string }[] | null }) | null;
  if (!me) return null;
  const ws = Array.isArray(me.workspaces) ? me.workspaces[0] : me.workspaces;

  const dealsByStage: Record<string, number> = {};
  for (const d of dealRows) dealsByStage[d.stage_id] = (dealsByStage[d.stage_id] ?? 0) + 1;
  const labelUsage: Record<string, number> = {};
  for (const l of [...dealLabelRows, ...personLabelRows, ...orgLabelRows]) labelUsage[l.label_id] = (labelUsage[l.label_id] ?? 0) + 1;

  return {
    userId: user.id,
    isAdmin: me.role === "admin",
    workspace: { id: ws?.id ?? me.workspace_id, name: ws?.name ?? "" },
    members: (membersRes.data ?? []) as Profile[],
    pipelines: (pipelinesRes.data ?? []) as Pipeline[],
    stages: (stagesRes.data ?? []) as Stage[],
    dealsByStage,
    labels: (labelsRes.data ?? []) as Label[],
    labelUsage,
    // tabulka vznikne migrací Fáze 6; bez ní stránka funguje, jen bez pozvánek
    invitesAvailable: !invitesRes.error,
    invitations: (invitesRes.data ?? []) as Invitation[],
    // API a MCP: klíče jsou osobní; tabulka vznikne migrací, service role klíč musí být na serveru
    apiKeysAvailable: !apiKeysRes.error,
    apiKeys: (apiKeysRes.data ?? []) as ApiKeyRow[],
    apiConfigured: isAdminConfigured(),
    // připojené aplikace přes OAuth (claude.ai a další); tabulky vznikají migrací OAuth
    oauthAvailable: !grantsRes.error,
    oauthGrants: ((grantsRes.data ?? []) as { id: string; client_id: string; scopes: ("read" | "write")[]; created_at: string; last_used_at: string | null; revoked_at: string | null; refresh_expires_at: string }[])
      .map((g): OAuthGrantRow => ({ id: g.id, client_name: clientName.get(g.client_id) ?? "Neznámá aplikace", scopes: g.scopes, created_at: g.created_at, last_used_at: g.last_used_at, revoked_at: g.revoked_at, refresh_expires_at: g.refresh_expires_at })),
    google: {
      configured: googleEnv() !== null,
      // tabulky vznikají migrací Google integrace
      available: !googleConnRes.error,
      connection: (googleConnRes.data as { google_email: string; last_sync_at: string | null; sync_error: string | null; created_at: string } | null) ?? null,
      emailCount: emailsCountRes.count ?? 0,
    },
    endpoints: ENDPOINTS.map((e) => ({ method: e.method, path: e.path, summary: e.summary, scope: e.scope })),
    mcpTools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description, write: t.write })),
  };
}
