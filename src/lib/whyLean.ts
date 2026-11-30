/**
 * "Why the lean": the top real edge factors, a confidence tier, and what would flip it.
 * Built only from posted ESPN/DK numbers. Never invents a stat.
 */
import type { GameResearch, LegInput, LegReport } from "@/lib/breakdown";
import { factorCheck, factorCtxFromGame } from "@/lib/whyCore";
import { legEdge, type Adj } from "@/lib/pickEdge";

export type WhyConfidence = "Max" | "High" | "Solid" | "Lean" | "None";

export type WhyFactor = {
  text: string;
  direction: "for" | "against";
  /** Percentage-point adjustment when the model used one; null for a cited fact without a scored weight. */
  pts: number | null;
};

export type WhyLeanView = {
  title: string;
  pick: string;
  odds: number | null;
  marketPct: number | null;
  modelPct: number | null;
  edgePct: number | null;
  confidence: WhyConfidence;
  wouldPublish: boolean;
  factors: WhyFactor[];
  flip: string[];
  note: string;
};

export const WHY_LEAN_NOTE = "Real numbers only. Not a guarantee.";

function confidence(edge: number | null, score: number, wouldPublish: boolean): WhyConfidence {
  if (!wouldPublish || edge == null) return edge != null && edge > 0 ? "Lean" : "Lean";
  if (edge >= 7 && score >= 5) return "Max";
  if (edge >= 5 && score >= 4) return "High";
  return "Solid";
}

function fromAdj(a: Adj): WhyFactor {
  return { text: a.text, direction: a.pts >= 0 ? "for" : "against", pts: a.pts };
}

/** Top 3–5 reasons, confidence, and flip conditions for a chosen lean. */
export function buildWhyLean(g: GameResearch, lean: { leg: LegInput; report: LegReport }): WhyLeanView {
  const ctx = factorCtxFromGame(g);
  const fx = factorCheck(lean.leg, ctx);
  const ev = legEdge(lean.leg, lean.report.odds, ctx, null);
  const report: LegReport = lean.report;
  const factors: WhyFactor[] = [];
  const seen = new Set<string>();
  const push = (f: WhyFactor) => {
    const k = f.text.trim();
    if (!k || seen.has(k) || factors.length >= 5) return;
    seen.add(k);
    factors.push(f);
  };

  if (ev.market != null && ev.model != null && ev.edge != null) {
    const sign = ev.edge >= 0 ? "+" : "";
    push({
      text: `No-vig market ${ev.market}% vs model ${ev.model}% (${sign}${ev.edge} pts after vig). Publish bar is ${ev.min} pts.`,
      direction: ev.edge >= ev.min ? "for" : ev.edge > 0 ? "for" : "against",
      pts: ev.edge,
    });
  }
  for (const a of ev.adjs) push(fromAdj(a));
  for (const p of [...report.pros].sort((a, b) => b.weight - a.weight)) {
    push({ text: p.text, direction: "for", pts: null });
  }
  for (const c of fx.cons) push({ text: c, direction: "against", pts: null });
  for (const c of [...report.cons].sort((a, b) => a.weight - b.weight)) {
    push({ text: c.text, direction: "against", pts: null });
  }

  const flip = [
    ...ev.adjs.map((a) => a.flip).filter((s): s is string => !!s),
    ev.edge != null ? `If the no-vig edge falls under ${ev.min} points.` : null,
    "If a key player on this side is ruled out, or the line moves 1.5+ points against this side.",
  ].filter((s, i, arr): s is string => !!s && arr.indexOf(s) === i).slice(0, 4);

  const wouldPublish = ev.ok && !fx.skip && report.lean === "strong";
  const conf = factors.length ? confidence(ev.edge, report.score, wouldPublish) : "None";

  return {
    title: report.title,
    pick: report.pickWord ?? report.title,
    odds: report.odds,
    marketPct: ev.market,
    modelPct: ev.model,
    edgePct: ev.edge,
    confidence: conf,
    wouldPublish,
    factors: factors.slice(0, 5),
    flip,
    note: WHY_LEAN_NOTE,
  };
}
