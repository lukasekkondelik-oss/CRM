import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Search, Target } from "lucide-react";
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

const PAGE_SIZE = 50;
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ f?: string; q?: string; p?: string }> }) {
  const { f, q: qRaw, p: pRaw } = await searchParams;
  const q = (qRaw ?? "").trim().slice(0, 100);
  const filter: Filter = f === "planned" || f === "none" ? f : "all";
  const data = await loadLeads();
  if (!data) return <EmptyState icon={Target} title="Leady se nepodařilo načíst" description="Zkus stránku obnovit." />;

  const today = todayInPrague();
  const memberMap = new Map(data.members.map((m) => [m.id, m]));
  const personMap = new Map(data.persons.map((p) => [p.id, p]));
  const orgMap = new Map(data.orgs.map((o) => [o.id, o.name]));

  const label = (d: (typeof data.leads)[number]) => {
    const person = d.person_id ? personMap.get(d.person_id) : undefined;
    const orgId = d.organization_id ?? person?.organization_id;
    return [orgId ? orgMap.get(orgId) : null, person ? personName(person) : null].filter(Boolean).join(" · ");
  };
  const needle = norm(q);
  const searched = needle ? data.leads.filter((d) => norm(`${d.title} ${label(d)}`).includes(needle)) : data.leads;
  const withAct = searched.filter((d) => d.openActivities > 0).length;
  const counts: Record<Filter, number> = { all: searched.length, planned: withAct, none: searched.length - withAct };
  const filtered = searched.filter((d) => filter === "all" || (filter === "planned" ? d.openActivities > 0 : d.openActivities === 0));
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number.parseInt(pRaw ?? "1", 10) || 1));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const href = (over: { f?: Filter; p?: number }) => {
    const sp = new URLSearchParams();
    const ff = over.f ?? filter;
    if (ff !== "all") sp.set("f", ff);
    if (q) sp.set("q", q);
    if (over.p && over.p > 1) sp.set("p", String(over.p));
    const qs = sp.toString();
    return qs ? `/leady?${qs}` : "/leady";
  };

  return (
    <>
      <PageHeader title="Leady" description="Dealy v první fázi pipeline. Filtruj podle toho, jestli už mají naplánovanou aktivitu." />
      <div className="flex flex-col gap-4">
        <form action="/leady" method="get" className="relative max-w-sm" role="search">
          {filter !== "all" && <input type="hidden" name="f" value={filter} />}
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input name="q" defaultValue={q} placeholder="Hledat lead, firmu nebo osobu…" aria-label="Hledat leady"
            className="h-9 w-full rounded-lg border bg-background pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        </form>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filtr leadů">
          {FILTERS.map(({ key, label }) => (
            <Link key={key} href={href({ f: key })} role="tab" aria-selected={filter === key} scroll={false}
              className={cn("flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium", filter === key ? "border-primary bg-accent text-accent-foreground" : "hover:bg-muted")}>
              {label} <Badge variant="muted">{counts[key]}</Badge>
            </Link>
          ))}
        </div>

        <Card>
          <CardContent className="p-0">
            {rows.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted-foreground">
                {q && data.leads.length > 0 ? `Nic nenalezeno pro „${q}“.` : data.leads.length === 0 ? "Žádné leady. Nové dealy v první fázi pipeline se zobrazí tady." : filter === "none" ? "Každý lead má naplánovanou aktivitu." : "Žádný lead nemá naplánovanou aktivitu."}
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
                      const owner = d.owner_id ? memberMap.get(d.owner_id) : undefined;
                      const overdue = !!d.nextDue && d.nextDue < today;
                      return (
                        <tr key={d.id} className="hover:bg-muted/40">
                          <td className="px-3 py-2.5"><Link href={`/dealy/${d.id}`} className="font-medium hover:text-accent-foreground hover:underline">{d.title}</Link></td>
                          <td className="px-3 py-2.5 text-muted-foreground">{label(d) || "—"}</td>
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
            {pages > 1 && (
              <nav className="flex items-center justify-between gap-3 border-t px-4 py-2.5 text-sm" aria-label="Stránkování">
                <span className="text-muted-foreground">{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} z {filtered.length}</span>
                <span className="flex items-center gap-1.5">
                  {page > 1 ? <Link href={href({ p: page - 1 })} className="flex h-8 items-center gap-1 rounded-lg border px-2.5 hover:bg-muted"><ChevronLeft className="size-4" />Předchozí</Link> : null}
                  <span className="px-1 text-muted-foreground">{page} / {pages}</span>
                  {page < pages ? <Link href={href({ p: page + 1 })} className="flex h-8 items-center gap-1 rounded-lg border px-2.5 hover:bg-muted">Další<ChevronRight className="size-4" /></Link> : null}
                </span>
              </nav>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
