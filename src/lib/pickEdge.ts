/**
 * After-vig edge vs a no-vig market baseline. Adjustments use only posted ESPN/DK
 * numbers (rest, form, injuries, pace, weather, starters, line move, NFL key numbers).
 * Nothing here invents a stat. Conservative caps on purpose.
 */
import { impliedFromAmerican } from "@/lib/chance";
import { restStr } from "@/lib/cheatSheetFormat";
import { windMph, type LegInput } from "@/lib/breakdown";
import { moveToward, type FactorCtx } from "@/lib/whyCore";

export const JUICE_CAP = -200;
/** Shorter than this is never published, even with a large edge. */
export const JUICE_HARD_CAP = -300;
/** Percentage-point edge needed to publish a price shorter than JUICE_CAP. */
export const JUICE_CAP_EDGE = 8;
export const EDGE_MIN_SIDE = 3;
export const EDGE_MIN_TOTAL = 5;
export const EDGE_EXTRA_HOME = 2;
export const EDGE_EXTRA_NCAAF = 2;
export const ADJ_CAP = 8;
export const RECENT_RESIDUAL_CAP = 3;

const r1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export function noVigPair(a: number | null | undefined, b: number | null | undefined): { a: number; b: number; hold: number } | null {
  const pa = impliedFromAmerican(a);
  const pb = impliedFromAmerican(b);
  if (pa == null || pb == null) return null;
  const sum = pa + pb;
  if (sum <= 0) return null;
  return { a: r1((pa / sum) * 100), b: r1((pb / sum) * 100), hold: r1((sum - 1) * 100) };
}

export type MarketJuices = {
  homeMl?: number | null;
  awayMl?: number | null;
  homeSpreadJuice?: number | null;
  awaySpreadJuice?: number | null;
  overJuice?: number | null;
  underJuice?: number | null;
};

/** No-vig chance (0–100) for this leg. Props with only one price assume the other side is the same juice. */
export function marketNoVig(leg: Pick<LegInput, "kind" | "side" | "pick">, odds: number | null | undefined, juices?: MarketJuices | null): number | null {
  if (leg.kind === "moneyline") {
    const p = noVigPair(juices?.homeMl ?? null, juices?.awayMl ?? null);
    // Never assume a 50/50 market for a moneyline favorite.
    if (!p) return null;
    return leg.side === "home" ? p.a : p.b;
  }
  if (leg.kind === "spread") {
    const p = noVigPair(juices?.homeSpreadJuice ?? null, juices?.awaySpreadJuice ?? null);
    if (!p) return oneSidedNoVig(odds);
    return leg.side === "home" ? p.a : p.b;
  }
  if (leg.kind === "total") {
    const p = noVigPair(juices?.overJuice ?? null, juices?.underJuice ?? null);
    if (!p) return oneSidedNoVig(odds);
    return leg.pick === "under" ? p.b : p.a;
  }
  return oneSidedNoVig(odds);
}

/** If only one American price is posted, de-vig it as a two-way at the same juice. */
export function oneSidedNoVig(odds: number | null | undefined): number | null {
  const p = noVigPair(odds, odds);
  return p ? p.a : null;
}

export function publishMinEdge(leg: Pick<LegInput, "kind" | "side" | "league">): number {
  let min = leg.kind === "total" ? EDGE_MIN_TOTAL : EDGE_MIN_SIDE;
  if (leg.kind !== "total" && leg.kind !== "prop" && leg.side === "home") min += EDGE_EXTRA_HOME;
  if (leg.league === "ncaaf") min += EDGE_EXTRA_NCAAF;
  return min;
}

export function juiceBlocked(odds: number | null | undefined, edgePct: number | null): string | null {
  if (odds == null || !Number.isFinite(odds)) return "no DK price";
  if (odds <= JUICE_HARD_CAP) return "price too short";
  if (odds < JUICE_CAP && (edgePct == null || edgePct < JUICE_CAP_EDGE)) return "price too short";
  return null;
}

export type Adj = { pts: number; text: string; flip?: string };

function formRecord(side: { w: number; l: number; t?: number; pf?: number; pa?: number } | null | undefined): string | null {
  if (!side) return null;
  return `${side.w}-${side.l}${side.t ? `-${side.t}` : ""}`;
}

/** Conservative, data-only adjustments in percentage points vs the no-vig baseline. */
export function factorAdjustments(leg: LegInput, ctx: FactorCtx | null | undefined): Adj[] {
  const out: Adj[] = [];
  if (!ctx) return out;
  const team = leg.side === "home" ? ctx.home : leg.side === "away" ? ctx.away : null;
  const opp = leg.side === "home" ? ctx.away : leg.side === "away" ? ctx.home : null;
  const myForm = leg.side === "home" ? ctx.form?.home : leg.side === "away" ? ctx.form?.away : null;
  const oppForm = leg.side === "home" ? ctx.form?.away : leg.side === "away" ? ctx.form?.home : null;
  const myRest = leg.side === "home" ? ctx.rest?.home : leg.side === "away" ? ctx.rest?.away : null;
  const oppRest = leg.side === "home" ? ctx.rest?.away : leg.side === "away" ? ctx.rest?.home : null;
  const lg = (leg.league || ctx.league || "").toLowerCase();

  if (leg.kind !== "prop" && myForm && oppForm && myForm.w + myForm.l >= 4 && oppForm.w + oppForm.l >= 4) {
    const mine = myForm.w / (myForm.w + myForm.l);
    const theirs = oppForm.w / (oppForm.w + oppForm.l);
    const gap = mine - theirs;
    if (gap >= 0.4) {
      out.push({
        pts: 2,
        text: `Form: ${team} ${formRecord(myForm)} last ${myForm.w + myForm.l + (myForm.t ?? 0)} vs ${opp} ${formRecord(oppForm)}`,
        flip: `If ${team}'s recent form is no longer clearly better than ${opp}'s.`,
      });
    } else if (gap <= -0.4) {
      out.push({
        pts: -2,
        text: `Form: ${team} ${formRecord(myForm)} last ${myForm.w + myForm.l + (myForm.t ?? 0)} vs ${opp} ${formRecord(oppForm)}`,
      });
    }
  }

  if (leg.kind !== "prop" && myRest && oppRest) {
    const meB2b = myRest === "B2B";
    const themB2b = oppRest === "B2B";
    const weight = lg === "nba" || lg === "nhl" ? 3 : 1.5;
    if (meB2b && !themB2b) {
      out.push({ pts: -weight, text: `${team} is on a back-to-back; ${opp} is on ${oppRest}`, flip: `If ${team} is not actually on a back-to-back.` });
    } else if (themB2b && !meB2b) {
      out.push({ pts: weight, text: `${opp} is on a back-to-back; ${team} is on ${myRest}`, flip: `If ${opp} is not actually on a back-to-back.` });
    }
  }

  if (leg.kind !== "total" && leg.kind !== "prop" && myForm) {
    const split = leg.side === "home" ? { w: myForm.homeW ?? 0, l: myForm.homeL ?? 0 } : { w: myForm.awayW ?? 0, l: myForm.awayL ?? 0 };
    const n = split.w + split.l;
    if (n >= 3) {
      const rate = split.w / n;
      const label = leg.side === "home" ? "home" : "road";
      if (rate >= 0.7) out.push({ pts: 1.5, text: `${team} ${split.w}-${split.l} ${label} in the recent sample` });
      else if (rate <= 0.3) out.push({ pts: -1.5, text: `${team} ${split.w}-${split.l} ${label} in the recent sample` });
    }
  }

  const keyOut = (t: string | null) => ctx.injuries.filter((i) => i.team === t && i.key && (i.level === "out" || i.level === "doubtful"));
  if (team) {
    const theirs = keyOut(opp);
    if (theirs.length) {
      const names = theirs.slice(0, 2).map((i) => `${i.name} (${i.status})`).join(", ");
      out.push({
        pts: theirs.length >= 2 ? 2.5 : 2,
        text: `${opp} key player ${names} (ESPN)`,
        flip: `If ${theirs[0].name} is cleared to play.`,
      });
    }
    const q = ctx.injuries.filter((i) => i.team === team && i.key && i.level === "questionable");
    if (q.length) {
      out.push({
        pts: -1.5,
        text: `${team} key player ${q[0].name} listed ${q[0].status} (ESPN)`,
        flip: `If ${q[0].name} is ruled out.`,
      });
    }
  } else if (leg.kind === "total") {
    const outKey = ctx.injuries.filter((i) => i.key && (i.level === "out" || i.level === "doubtful"));
    if (outKey.length && leg.pick === "over") {
      out.push({ pts: -2, text: `Key players out: ${outKey.slice(0, 2).map((i) => `${i.name} (${i.team})`).join(", ")} (ESPN)` });
    }
  }

  const mv = moveToward(leg, ctx.move);
  if (mv != null && mv >= 1) {
    out.push({ pts: 1, text: `Line moved ${r1(mv)} pts toward this side since open`, flip: "If the line moves 1.5+ points back the other way." });
  } else if (mv != null && mv <= -1 && mv > -1.5) {
    out.push({ pts: -1, text: `Line moved ${r1(-mv)} pts against this side since open` });
  }

  if (leg.kind === "total" && ctx.pace && ctx.total != null) {
    const p = ctx.pace;
    if (p.homePpg != null && p.homePapg != null && p.awayPpg != null && p.awayPapg != null) {
      const expected = r1((p.homePpg + p.homePapg + p.awayPpg + p.awayPapg) / 2);
      const gap = r1(expected - ctx.total);
      const need = lg === "nhl" ? 0.6 : lg === "nba" ? 4 : 3;
      if (Math.abs(gap) >= need) {
        const forOver = gap > 0;
        const pts = (leg.pick === "over") === forOver ? 2 : -2;
        out.push({
          pts,
          text: `Combined scoring averages blend to ${expected} vs the ${ctx.total} total`,
          flip: `If the total moves to ${expected} or the scoring averages no longer clear a ${need}-point gap.`,
        });
      }
    }
  }

  if ((lg === "nfl" || lg === "mlb") && !ctx.indoor && ctx.weather) {
    const wind = windMph(ctx.weather);
    if (wind != null && wind >= 15) {
      const pts = leg.kind === "total" ? (leg.pick === "under" ? 2 : -2) : 0;
      if (pts) out.push({ pts, text: `Wind or gusts up to ${wind} mph (${ctx.weather})`, flip: "If the game is moved indoors or the wind drops out of the forecast." });
    }
  }

  if (ctx.pitchers && (leg.kind === "moneyline" || leg.kind === "spread") && team) {
    const mine = ctx.pitchers[leg.side === "home" ? "home" : "away"];
    const theirs = ctx.pitchers[leg.side === "home" ? "away" : "home"];
    if (mine?.era != null && theirs?.era != null && Math.abs(mine.era - theirs.era) >= 1) {
      const better = mine.era + 1 <= theirs.era;
      out.push({
        pts: better ? 2 : -2,
        text: `Starters: ${mine.name} ${mine.era.toFixed(2)} ERA vs ${theirs.name} ${theirs.era.toFixed(2)} ERA`,
        flip: "If the listed starter is scratched.",
      });
    }
  }

  if (ctx.goalies && (leg.kind === "moneyline" || leg.kind === "spread") && team) {
    const mine = ctx.goalies[leg.side === "home" ? "home" : "away"];
    const theirs = ctx.goalies[leg.side === "home" ? "away" : "home"];
    if (mine && theirs && mine.svPct != null && theirs.svPct != null && Math.abs(mine.svPct - theirs.svPct) >= 0.02) {
      const better = mine.svPct >= theirs.svPct + 0.02;
      out.push({
        pts: better ? 2 : -2,
        text: `Goalies: ${mine.name} ${r1(mine.svPct * 100)}% SV vs ${theirs.name} ${r1(theirs.svPct * 100)}% SV`,
        flip: "If the listed starter is not in net.",
      });
    } else if (mine && theirs && mine.gaa != null && theirs.gaa != null && Math.abs(mine.gaa - theirs.gaa) >= 0.4) {
      const better = mine.gaa + 0.4 <= theirs.gaa;
      out.push({
        pts: better ? 2 : -2,
        text: `Goalies: ${mine.name} ${mine.gaa.toFixed(2)} GAA vs ${theirs.name} ${theirs.gaa.toFixed(2)} GAA`,
        flip: "If the listed starter is not in net.",
      });
    }
  }

  if (lg === "nfl" && leg.kind === "spread" && leg.line != null) {
    const line = leg.line;
    const gettingKey = line === 3 || line === 7 || line === -2.5 || line === -6.5;
    const givingKey = line === -3 || line === -7 || line === 2.5 || line === 6.5;
    if (gettingKey) out.push({ pts: 1, text: `NFL key number: this side is on the friendly side of ${Math.abs(line) >= 6 ? "7" : "3"} (${line > 0 ? "+" : ""}${line})` });
    else if (givingKey) out.push({ pts: -1, text: `NFL key number: this side is on the unfriendly side of ${Math.abs(line) >= 6 ? "7" : "3"} (${line > 0 ? "+" : ""}${line})` });
  }

  if (ctx.projection && leg.kind === "moneyline" && (leg.side === "home" || leg.side === "away")) {
    const model = leg.side === "home" ? ctx.projection.home : ctx.projection.away;
    const juices = ctx.juices;
    const market = marketNoVig(leg, null, juices);
    if (market != null && Number.isFinite(model)) {
      const gap = r1(model - market);
      if (gap >= 3) out.push({ pts: clamp(r1(Math.min(4, gap) * 0.5), 1.5, 2), text: `ESPN's model gives ${team} ${r1(model)}% to win vs a ${market}% no-vig moneyline` });
      else if (gap <= -3) out.push({ pts: -1.5, text: `ESPN's model gives ${team} ${r1(model)}% to win vs a ${market}% no-vig moneyline` });
    }
  }

  const sum = out.reduce((a, x) => a + x.pts, 0);
  if (Math.abs(sum) > ADJ_CAP && out.length) {
    const scale = ADJ_CAP / Math.abs(sum);
    return out.map((x) => ({ ...x, pts: r1(x.pts * scale) }));
  }
  return out;
}

export type LegEdge = {
  market: number | null;
  model: number | null;
  edge: number | null;
  source: string;
  adjs: Adj[];
  min: number;
  ok: boolean;
  whyNot: string | null;
};

export function shrinkHitRate(recent?: { hits: number; games: number } | null): number | null {
  if (!recent || recent.games < 3) return null;
  return r1(((recent.hits + 1) / (recent.games + 2)) * 100);
}

export function legEdge(leg: LegInput, odds: number | null | undefined, ctx?: FactorCtx | null, recent?: { hits: number; games: number } | null): LegEdge {
  const market = marketNoVig(leg, odds, ctx?.juices);
  const adjs = factorAdjustments(leg, ctx);
  const min = publishMinEdge(leg);
  const shrink = shrinkHitRate(recent);
  let model: number | null = null;
  let source = "no-vig market";
  if (market != null) {
    let pts = adjs.reduce((a, x) => a + x.pts, 0);
    if (leg.kind === "prop" && shrink != null) {
      model = clamp(r1(shrink), 1, 99);
      source = "recent vs no-vig";
    } else {
      if (shrink != null) {
        const residual = clamp(r1(0.25 * (shrink - market)), -RECENT_RESIDUAL_CAP, RECENT_RESIDUAL_CAP);
        if (residual) {
          pts += residual;
          source = "no-vig + factors + recent";
        } else if (adjs.length) source = "no-vig + factors";
      } else if (adjs.length) source = "no-vig + factors";
      model = clamp(r1(market + pts), 1, 99);
    }
  } else if (leg.kind === "prop" && shrink != null) {
    model = clamp(r1(shrink), 1, 99);
    source = "recent";
  }
  const edge = market != null && model != null ? r1(model - market) : null;
  const juice = juiceBlocked(odds, edge);
  let whyNot: string | null = null;
  if (juice) whyNot = juice;
  else if (market == null) whyNot = "no no-vig market";
  else if (edge == null || edge < min) whyNot = `edge under ${min}% after vig`;
  return { market, model, edge, source, adjs, min, ok: !whyNot, whyNot };
}

/** Rest label from a team's most recent form date and this game's start. */
export function restFromForm(form: { date?: string }[] | null | undefined, start: string | null | undefined): string | null {
  const last = form?.find((g) => g.date)?.date ?? null;
  const s = restStr(last, start);
  return s === "—" ? null : s;
}
