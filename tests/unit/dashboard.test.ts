import { computeActivityStats, computeStageConversion, computeKpis, computeFunnel, computeMonthly, rottingDeals, dealsWithoutNextStep, periodStart, type DDeal, type DStage } from "../../src/lib/dashboard.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
test("dashboard: KPI, funnel, měsíční graf, hnití", () => {
const today = "2026-11-19"; const now = new Date("2026-11-19T10:00:00Z").getTime();
const stages: DStage[] = [
  { id: "s1", pipeline_id: "p", name: "Lead", position: 0, probability: 10, rotting_days: 14 },
  { id: "s2", pipeline_id: "p", name: "Nabídka", position: 1, probability: 60, rotting_days: 21 },
  { id: "x1", pipeline_id: "q", name: "Jiná", position: 0, probability: 50, rotting_days: null },
];
const d = (o: Partial<DDeal>): DDeal => ({ id: Math.random().toString(), title: "t", value: 100, status: "open", stage_id: "s1", pipeline_id: "p", owner_id: "u1", won_at: null, lost_at: null, stage_changed_at: "2026-11-18T10:00:00Z", openActivities: 1, ...o });
const deals = [
  d({ value: 1000, stage_id: "s1" }), d({ value: 2000, stage_id: "s2", owner_id: "u2" }), d({ value: 500, stage_id: "x1" }),
  d({ status: "won", value: 3000, won_at: "2026-11-05T10:00:00Z" }), d({ status: "won", value: 1000, won_at: "2026-09-10T10:00:00Z" }),
  d({ status: "lost", lost_at: "2026-11-02T10:00:00Z" }), d({ status: "lost", lost_at: "2026-11-30T23:30:00Z" }), d({ status: "lost", lost_at: "2026-06-01T10:00:00Z" }),
  d({ stage_changed_at: "2026-10-01T10:00:00Z", value: 700 }), d({ openActivities: 0, value: 9000 }),
];
// KPI – vše, tento měsíc
let k = computeKpis(deals, stages, { period: "month", owner: "" }, today);
assert.equal(k.openCount, 5); assert.equal(k.openValue, 13200);
assert.equal(k.weighted, 1000*.1 + 2000*.6 + 500*.5 + 700*.1 + 9000*.1);
assert.equal(k.wonCount, 1); assert.equal(k.wonValue, 3000); assert.equal(k.lostCount, 2);
assert.equal(k.winRate, 33.3);
// období 3m zahrnuje září
k = computeKpis(deals, stages, { period: "3m", owner: "" }, today); assert.equal(k.wonCount, 2); assert.equal(k.wonValue, 4000);
// celé období
k = computeKpis(deals, stages, { period: "all", owner: "" }, today); assert.equal(k.lostCount, 3);
// owner filtr
k = computeKpis(deals, stages, { period: "all", owner: "u2" }, today); assert.equal(k.openCount, 1); assert.equal(k.openValue, 2000); assert.equal(k.winRate, null);
// podíl bez uzavřených
assert.equal(computeKpis([d({})], stages, { period: "month", owner: "" }, today).winRate, null);
// funnel
const f = computeFunnel(deals, stages, "p", ""); assert.deepEqual(f.map(r => [r.name, r.count, r.value]), [["Lead", 3, 10700], ["Nabídka", 1, 2000]]);
assert.equal(computeFunnel(deals, stages, "q", "").length, 1);
// měsíční graf: konec 30.11. 23:30 UTC = 1.12. v Praze (mimo) → nezapočítá se v listopadu? current = 2026-11, 1.12. není v řádcích
let m = computeMonthly(deals, { period: "month", owner: "" }, today);
assert.equal(m.length, 6); assert.equal(m.at(-1)!.key, "2026-11"); assert.equal(m.at(-1)!.won, 1); assert.equal(m.at(-1)!.lost, 1); // 2.11. ano, 30.11.23:30Z → 1.12. Praha → mimo
assert.equal(m.find(r => r.key === "2026-09")!.won, 1); assert.equal(m.find(r => r.key === "2026-06")!.lost, 1);
m = computeMonthly([], { period: "all", owner: "" }, today); assert.equal(m.length, 6);
m = computeMonthly(deals, { period: "year", owner: "" }, today); assert.equal(m[0].key, "2026-01"); assert.equal(m.length, 11);
// období
assert.equal(periodStart("3m", "2026-01-15"), "2025-11-01"); assert.equal(periodStart("6m", today), "2026-06-01"); assert.equal(periodStart("all", today), null);
// rotting + bez kroku
// leady (první fáze) nehnijí, deal v další fázi ano
assert.equal(rottingDeals(deals, stages, "", now).length, 0);
const r = rottingDeals([...deals, d({ stage_id: "s2", stage_changed_at: "2026-10-01T10:00:00Z", value: 800 })], stages, "", now); assert.equal(r.length, 1); assert.equal(r[0].deal.value, 800); assert.ok(r[0].days >= 48);
assert.equal(dealsWithoutNextStep(deals, "").length, 1); assert.equal(dealsWithoutNextStep(deals, "")[0].value, 9000);
// s fázemi se lead (první fáze) z „bez dalšího kroku“ vynechá
assert.equal(dealsWithoutNextStep(deals, "", stages).length, 0);
assert.equal(dealsWithoutNextStep([...deals, d({ stage_id: "s2", openActivities: 0, value: 42 })], "", stages)[0].value, 42);
// vyhraný deal v realizaci bez kroku se hlídá, předplatné a dodaný ne
const won = (id: string, delivery: string | null): DDeal => ({ id, title: id, value: 1, status: "won", stage_id: "s1", pipeline_id: "p", owner_id: null, won_at: "2026-11-01T00:00:00Z", lost_at: null, stage_changed_at: "2026-11-01T00:00:00Z", openActivities: 0, delivery_status: delivery });
const withDelivery = [...deals, won("w1", "in_progress"), won("w2", "ongoing"), won("w3", "done")];
assert.deepEqual(dealsWithoutNextStep(withDelivery, "").map((d) => d.id).filter((x) => x.startsWith("w")), ["w1"]);


});

test("konverze mezi fázemi a statistiky hovorů", () => {
  const today = "2026-11-19";
  const stages: DStage[] = ["Lead", "Hovor", "Schůzka", "Nabídka"].map((name, i) => ({ id: "s" + i, pipeline_id: "p", name, position: i, probability: 10, rotting_days: null }));
  const mk = (id: string, stage: number, owner = "u1", created = "2026-11-02T10:00:00Z"): DDeal => ({ id, title: id, value: 1, status: "open", stage_id: "s" + stage, pipeline_id: "p", owner_id: owner, won_at: null, lost_at: null, stage_changed_at: created, openActivities: 0, created_at: created });
  // a: Lead→Hovor→Schůzka (teď Schůzka), b: Lead→Hovor (teď Hovor), c: zůstal v Leadu, d: přeskočil rovnou do Nabídky, e: jiný vlastník, f: starý deal mimo období
  const deals = [mk("a", 2), mk("b", 1), mk("c", 0), mk("d", 3), mk("e", 1, "u2"), mk("f", 3, "u1", "2026-01-05T10:00:00Z")];
  const mv = (deal_id: string, o: string, n: string, at: string) => ({ deal_id, old_value: o, new_value: n, changed_at: at });
  const moves = [mv("a", "Lead", "Hovor", "2026-11-03T10:00:00Z"), mv("a", "Hovor", "Schůzka", "2026-11-05T10:00:00Z"), mv("b", "Lead", "Hovor", "2026-11-03T10:00:00Z"), mv("d", "Lead", "Nabídka", "2026-11-04T10:00:00Z"), mv("e", "Lead", "Hovor", "2026-11-03T10:00:00Z")];
  const rows = computeStageConversion(deals, stages, moves, "p", { period: "month", owner: "u1" }, today);
  assert.deepEqual(rows.map((r) => r.reached), [4, 3, 2, 1]); // a, b, c, d; „d“ přeskočil Hovor a Schůzku, ale počítá se jako dosažené
  assert.deepEqual(rows.map((r) => r.fromPrev), [100, 75, 66.7, 50]);
  assert.deepEqual(rows.map((r) => r.fromStart), [100, 75, 50, 25]);
  // bez filtru vlastníka a období přibude e a f
  const all = computeStageConversion(deals, stages, moves, "p", { period: "all", owner: "" }, today);
  assert.deepEqual(all.map((r) => r.reached), [6, 5, 3, 2]);
  assert.deepEqual(computeStageConversion(deals, stages, moves, "neexistuje", { period: "all", owner: "" }, today), []);
  assert.equal(computeStageConversion([], stages, [], "p", { period: "all", owner: "" }, today)[0].fromPrev, null);

  const done = (deal_id: string | null, type: string, at: string, who = "u1") => ({ deal_id, type, done_at: at, assigned_to: who });
  const acts = [done("a", "call", "2026-11-03T10:00:00Z"), done("a", "call", "2026-11-04T10:00:00Z"), done("b", "call", "2026-11-04T11:00:00Z"), done("c", "call", "2026-11-04T12:00:00Z"),
    done("a", "meeting", "2026-11-10T10:00:00Z"), done("b", "email", "2026-11-04T10:00:00Z"), done("c", "call", "2026-05-01T10:00:00Z"), done("a", "call", "2026-11-04T10:00:00Z", "u2"), done(null, "call", "2026-11-04T10:00:00Z")];
  const st = computeActivityStats(acts, { period: "month", owner: "u1" }, today);
  assert.deepEqual([st.calls, st.meetings, st.emails], [5, 1, 1]);
  assert.equal(st.dealsWithCall, 3); assert.equal(st.callToMeeting, 1); assert.equal(st.callToMeetingPct, 33.3); assert.equal(st.callsPerMeeting, 5);
  const t = computeActivityStats(acts, { period: "all", owner: "" }, today);
  assert.equal(t.calls, 7); // celý tým včetně starého hovoru a hovoru bez dealu
  const none = computeActivityStats([], { period: "month", owner: "" }, today);
  assert.equal(none.callToMeetingPct, null); assert.equal(none.callsPerMeeting, null);
});

test("calendarDaysSince: dnes 0, včera 1, budoucnost nikdy záporná", async () => {
  const { calendarDaysSince } = await import("../../src/lib/days.ts");
  const now = Date.parse("2026-12-04T10:00:00Z");
  assert.equal(calendarDaysSince("2026-12-04T08:00:00Z", now), 0);
  assert.equal(calendarDaysSince("2026-12-03T23:30:00Z", now), 0); // 00:30 pražského času = už dnes
  assert.equal(calendarDaysSince("2026-12-03T10:00:00Z", now), 1);
  assert.equal(calendarDaysSince("2026-12-04T10:00:05Z", now), 0);
});
