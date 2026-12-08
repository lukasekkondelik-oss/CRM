import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { GoogleProvider } from "@/components/google/google-context";
import { createClient } from "@/lib/supabase/server";
import { leadStageIds, todayInPrague } from "@/lib/deals/helpers";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email, avatar_url, role, workspaces(name)")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile) redirect("/onboarding");

  // Odznak u „Aktivity“: moje nedokončené aktivity dnes a po termínu
  const today = todayInPrague();
  const [overdueRes, todayRes, deliveryRes, googleRes] = await Promise.all([
    supabase.from("activities").select("id", { count: "exact", head: true }).eq("done", false).eq("assigned_to", user.id).lt("due_date", today),
    supabase.from("activities").select("id", { count: "exact", head: true }).eq("done", false).eq("assigned_to", user.id).eq("due_date", today),
    supabase.from("deals").select("id", { count: "exact", head: true }).eq("status", "won").in("delivery_status", ["in_progress", "ongoing"]),
    supabase.from("google_connections").select("google_email").eq("user_id", user.id).maybeSingle(),
  ]);

  // Odznak u „Leady“: otevřené dealy v první fázi pipeline
  const { data: stageRows } = await supabase.from("stages").select("id, pipeline_id, position");
  const leadIds = [...leadStageIds(stageRows ?? [])];
  const leadRes = leadIds.length ? await supabase.from("deals").select("id", { count: "exact", head: true }).eq("status", "open").in("stage_id", leadIds) : null;

  const workspace = Array.isArray(profile.workspaces) ? profile.workspaces[0] : profile.workspaces;

  return (
    <AppShell
      user={{
        fullName: profile.full_name || user.email || "Uživatel",
        email: profile.email ?? user.email ?? null,
        avatarUrl: profile.avatar_url,
        role: profile.role as "admin" | "member",
      }}
      workspaceName={workspace?.name ?? "Workspace"}
      activityBadge={{ today: todayRes.count ?? 0, overdue: overdueRes.count ?? 0 }}
      deliveryCount={deliveryRes.count ?? 0}
      leadCount={leadRes?.count ?? 0}
    >
      <GoogleProvider value={{ connected: !!googleRes.data, email: googleRes.data?.google_email ?? null }}>{children}</GoogleProvider>
    </AppShell>
  );
}
