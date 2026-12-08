import type { Metadata } from "next";
import Link from "next/link";
import { Target } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { loadLeads } from "@/lib/data/leads";
import { personName, todayInPrague } from "@/lib/deals/helpers";
import { relativeDay } from "@/lib/dates";
import { formatCZK, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Leady" };

type Filter = "all" | "planned" | "none";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Všechny" },
  { key: "planned", label: "S naplánovanou aktivitou" },
  { key: "none", label: "Bez aktivity" },
];

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { f } = await searchParams;
  const filter: Filter = f === "planned" || f === "none" ? f : "all";
  const data = await loadLeads();
  if (!data) return <EmptyState icon={Target} title="Leady se nepodařilo načíst" description="Zkus stránku obnovit." />;

  const today = todayInPrague();
  const memberMap = new Map(data.members.map((m) => [m.id, m]));
  const personMap = new Map(data.persons.map((p) => [p.id, p]));
  const orgMap = new Map(data.orgs.map((o) => [o.id, o.name]));

  const withAct = data.leads.filter((d) => d.openActivities > 0).length;
  const counts: Record<Filter, number> = { all: data.leads.length, planned: withAct, none: data.leads.length - withAct };
  const rows = data.leads.filter((d) => filter === "all" || (filter === "planned" ? d.openActivities > 0 : d.openActivities === 0));

  return (
    <>
      <PageHeader title="Leady" description="Dealy v první fázi pipeline. Filtruj podle toho, jestli už mají naplánovanou aktivitu." />
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filtr leadů">
          {FILTERS.map(({ key, label }) => (
            <Link key={key} href={key === "all" ? "/leady" : `/leady?f=${key}`} role="tab" aria-selected={filter === key} scroll={false}
              className={cn("flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium", filter === key ? "border-primary bg-accent text-accent-foreground" : "hover:bg-muted")}>
              {label} <Badge variant="muted">{counts[key]}</Badge>
            </Link>
          ))}
        </div>

        <Card>
          <CardContent className="p-0">
            {rows.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted-foreground">
                {data.leads.length === 0 ? "Žádné leady. Nové dealy v první fázi pipeline se zobrazí tady." : filter === "none" ? "Každý lead má naplánovanou aktivitu." : "Žádný lead nemá naplánovanou aktivitu."}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-sm">
                  <thead className="border-b bg-muted/40">
                    <tr className="text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      <th scope="col" className="px-3 py-2.5">Lead</th>
                      <th scope="col" className="px-3 py-2.5">Firma · osoba</th>
                      <th scope="col" className="px-3 py-2.5 text-right">Hodnota</th>
                      <th scope="col" className="px-3 py-2.5">Vlastník</th>
                      <th scope="col" className="px-3 py-2.5">Aktivita</th>
                      <th scope="col" className="px-3 py-2.5">Vytvořeno</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {rows.map((d) => {
                      const person = d.person_id ? personMap.get(d.person_id) : undefined;
                      const orgId = d.organization_id ?? person?.organization_id;
                      const owner = d.owner_id ? memberMap.get(d.owner_id) : undefined;
                      const overdue = !!d.nextDue && d.nextDue < today;
                      return (
                        <tr key={d.id} className="hover:bg-muted/40">
                          <td className="px-3 py-2.5"><Link href={`/dealy/${d.id}`} className="font-medium hover:text-accent-foreground hover:underline">{d.title}</Link></td>
                          <td className="px-3 py-2.5 text-muted-foreground">{[orgId ? orgMap.get(orgId) : null, person ? personName(person) : null].filter(Boolean).join(" · ") || "—"}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{formatCZK(d.value)}</td>
                          <td className="px-3 py-2.5">{owner ? <span className="flex items-center gap-2"><Avatar name={owner.full_name} src={owner.avatar_url} className="size-6 text-[10px]" /><span className="hidden xl:inline">{owner.full_name}</span></span> : "—"}</td>
                          <td className="px-3 py-2.5">
                            {d.nextSubject ? (
                              <span className={cn("block max-w-[22rem] truncate", overdue && "font-medium text-danger")} title={d.nextSubject}>
                                {d.nextSubject}{d.nextDue ? <span className="text-muted-foreground"> · {relativeDay(d.nextDue, today)}</span> : null}
                              </span>
                            ) : <span className="text-muted-foreground">Zatím žádná</span>}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-muted-foreground">{formatDate(d.created_at)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
