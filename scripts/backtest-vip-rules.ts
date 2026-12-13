/**
 * Backtest the Phase 1 VIP rules (src/lib/vipRules.ts) on the pick audit.
 *   npx tsx scripts/backtest-vip-rules.ts [/workspace/pj-audit/rows_enriched.json]
 * Uses the same vipRule() the live selector runs. The audit rows carry sport, market, price and result but not
 * the model edge, so the edge gates (totals 7%+, short favorites -101..-115 6%+) are bracketed:
 *   CEILING: every gated pick would still clear its edge gate (only hard blocks removed).
 *   FLOOR:   no gated pick clears it (every gated pick removed).
 * Real results land between the two. Only model "VIP pick" rows are filtered; VIP Bettor's Choice, free Bettor's
 * Choice and Portal Pick rows are not model picks and are left exactly as they were.
 */
import { readFileSync } from "node:fs";
import { vipRule } from "../src/lib/vipRules";
import { pickProfit } from "../src/lib/oddsCalc";

type Row = { dt: string; sport: string; kind: string; type: string; pick: string; odds: number | null; res: "W" | "L" | "P"; tier: string; u?: number | null };
const path = process.argv[2] ?? "/workspace/pj-audit/rows_enriched.json";
const rows = JSON.parse(readFileSync(path, "utf8")) as Row[];

function units(r: Row): number | null {
  if (r.u != null) return r.u; // the audit's own exact units at the posted price
  if (r.odds == null) return null;
  return pickProfit(r.res === "W" ? "win" : r.res === "L" ? "loss" : "push", r.odds, 1);
}
function tally(list: Row[]) {
  const w = list.filter((r) => r.res === "W").length;
  const l = list.filter((r) => r.res === "L").length;
  const priced = list.filter((r) => r.odds != null && r.res !== "P");
  const u = list.reduce((a, r) => a + (units(r) ?? 0), 0);
  return { w, l, n: list.length, units: Math.round(u * 100) / 100, roi: priced.length ? Math.round((u / priced.length) * 1000) / 10 : null };
}
const fmt = (t: ReturnType<typeof tally>, days: number) =>
  `${t.w}-${t.l}  ${t.units >= 0 ? "+" : ""}${t.units.toFixed(2)}u  ROI ${t.roi}%  (${t.n} picks, ${(t.n / days).toFixed(2)}/day)`;

type Mode = "ceiling" | "floor";
function keep(r: Row, mode: Mode): boolean {
  if (r.kind !== "VIP pick") return true;
  const res = vipRule({ league: r.sport.toLowerCase(), kind: r.type.toLowerCase(), odds: r.odds });
  if (!res.ok) return false;
  return res.minEdge == null || mode === "ceiling";
}

const vip = rows.filter((r) => r.tier === "VIP");
const days = new Set(vip.map((r) => r.dt)).size;
console.log(`audit: ${rows.length} rows, ${vip.length} VIP-tier picks over ${days} days`);
console.log("BEFORE  VIP overall            ", fmt(tally(vip), days));
console.log("AFTER   (ceiling, gates pass)  ", fmt(tally(vip.filter((r) => keep(r, "ceiling"))), days));
console.log("AFTER   (floor, gates all fail)", fmt(tally(vip.filter((r) => keep(r, "floor"))), days));

const model = vip.filter((r) => r.kind === "VIP pick");
console.log("\nModel VIP picks only (excl. 5 VIP Bettor's Choice):");
console.log("BEFORE ", fmt(tally(model), days));
console.log("CEILING", fmt(tally(model.filter((r) => keep(r, "ceiling"))), days));
console.log("FLOOR  ", fmt(tally(model.filter((r) => keep(r, "floor"))), days));

console.log("\nWhat the hard blocks remove (model VIP picks):");
const removed = model.filter((r) => !keep(r, "ceiling"));
console.log("  removed ", fmt(tally(removed), days));
const reasons = new Map<string, Row[]>();
for (const r of removed) {
  const res = vipRule({ league: r.sport.toLowerCase(), kind: r.type.toLowerCase(), odds: r.odds });
  const why = res.ok ? "?" : res.why;
  reasons.set(why, [...(reasons.get(why) ?? []), r]);
}
for (const [why, list] of reasons) console.log(`    ${why.padEnd(52)} ${fmt(tally(list), days)}`);
const gated = model.filter((r) => keep(r, "ceiling") && !keep(r, "floor"));
console.log("  edge-gated (kept in ceiling, dropped in floor)", fmt(tally(gated), days));

console.log("\nKept proven winners (unchanged):");
const slice = (name: string, f: (r: Row) => boolean) => console.log("  " + name.padEnd(30), fmt(tally(vip.filter((r) => keep(r, "floor") && f(r))), days));
slice("NHL puck lines", (r) => r.sport === "NHL" && r.type === "Spread");
slice("ML favorites -151 or longer", (r) => r.type === "Moneyline" && r.odds != null && r.odds <= -151);
const free = rows.filter((r) => r.tier === "Free" && r.kind === "Bettor's Choice");
console.log("  " + "Free Bettor's Choice".padEnd(30), fmt(tally(free), days));
