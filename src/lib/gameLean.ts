/** "Our lean" for one game: the strongest of moneyline, spread, and total by the breakdown engine. Pure. */
import { factorCheck, factorCtxFromGame } from "@/lib/whyCore";
import { analyzeLeg, pendingMessage, type GameResearch, type LegInput, type LegReport } from "@/lib/breakdown";
import { buildWhyLean, type WhyLeanView } from "@/lib/whyLean";
import { legEdge } from "@/lib/pickEdge";

export type GameLean =
  | { kind: "lean"; leg: LegInput; report: LegReport; points: { text: string; weight: number; pro: boolean }[]; why: WhyLeanView }
  | { kind: "none"; reason: string };

export function leanCandidates(g: GameResearch): LegInput[] {
  const o = g.odds;
  if (!o) return [];
  const base = { league: g.league, gameId: g.id };
  const out: LegInput[] = [];
  if (o.homeMl != null && o.awayMl != null) {
    out.push({ ...base, kind: "moneyline", side: "home", odds: o.homeMl }, { ...base, kind: "moneyline", side: "away", odds: o.awayMl });
  }
  if (o.spreadHome != null) {
    out.push(
      { ...base, kind: "spread", side: "home", line: o.spreadHome, odds: o.homeSpreadJuice },
      { ...base, kind: "spread", side: "away", line: -o.spreadHome, odds: o.awaySpreadJuice }
    );
  }
  if (o.total != null) {
    out.push({ ...base, kind: "total", pick: "over", line: o.total, odds: o.overJuice }, { ...base, kind: "total", pick: "under", line: o.total, odds: o.underJuice });
  }
  return out;
}

const NO_LINE = [{ label: "Lines", value: "Not enough data: no posted line or team form to read for this game yet" }];

export function chooseLean(g: GameResearch | null): GameLean {
  if (!g) return { kind: "none", reason: pendingMessage({ facts: NO_LINE }) };
  const legs = leanCandidates(g);
  if (!legs.length) return { kind: "none", reason: pendingMessage({ gameState: g.state, gameStart: g.start, facts: NO_LINE }) };
  // Injuries (key = ESPN game leader) and open-to-now line move: a hard flag drops that side.
  const ctx = factorCtxFromGame(g);
  const rows = legs
    .map((leg) => {
      const report = analyzeLeg(leg, g);
      const ev = legEdge(leg, report.odds, ctx, null);
      return { leg, report, fx: factorCheck(leg, ctx), ev };
    })
    .filter((r) => !r.fx.skip);
  if (!rows.length) return { kind: "none", reason: "Skipped: injuries or line movement flag every side." };
  const n = (r: LegReport) => r.pros.length + r.cons.length;
  const publishable = (r: (typeof rows)[number]) => r.ev.ok && r.report.lean === "strong" && r.report.score > 0;
  // Prefer a publishable after-vig edge when one exists; otherwise the strongest homework lean (score).
  rows.sort((a, b) => {
    const pub = Number(publishable(b)) - Number(publishable(a));
    if (pub) return pub;
    if (publishable(a) && publishable(b)) return (b.ev.edge ?? -99) - (a.ev.edge ?? -99) || b.report.score - a.report.score || n(b.report) - n(a.report);
    return b.report.score - a.report.score || (b.ev.edge ?? -99) - (a.ev.edge ?? -99) || n(b.report) - n(a.report);
  });
  const best = rows[0];
  if (n(best.report) < 2) return { kind: "none", reason: pendingMessage({ gameState: g.state, gameStart: g.start, facts: NO_LINE }) };
  if (best.report.score <= 0) return { kind: "none", reason: "No side stands out by the numbers." };
  const points = [
    ...best.report.pros.map((p) => ({ ...p, pro: true })),
    ...best.report.cons.map((p) => ({ ...p, pro: false })),
    ...best.fx.pros.map((text) => ({ text, weight: 1.5, pro: true })),
    ...best.fx.cons.map((text) => ({ text, weight: -1.5, pro: false })),
  ]
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))
    .slice(0, 5);
  const why = buildWhyLean(g, { leg: best.leg, report: best.report });
  return { kind: "lean", leg: best.leg, report: best.report, points, why };
}
