/**
 * Personal capper picks (e.g. Rich's Picks). Separate from the official Portal Juice record.
 * Pure: building, grading, tallying and CLV. Storage lives in capperStore.ts.
 *
 * Rules: posted only before the game starts, server timestamp, immutable once posted.
 * The one exception: the capper can delete within 5 minutes of posting if the game has not started.
 */
import type { Game } from "@/lib/slate";
import { gradeOwnerPick, isDraftKings } from "@/lib/ownerPick";
import { pickProfit, unitsRoi } from "@/lib/oddsCalc";
import { clvPct, clvPoints } from "@/lib/lineTrack";

export type Capper = { slug: string; uid: string; name: string; title: string; short: string };

/** Server-side allowlist. Posting is gated by the signed-in account's uid. */
export const CAPPERS: Capper[] = [
  { slug: "richofftheball", uid: "mz-2k6x335aGz67O", name: "RichOffTheBall", title: "Rich's Picks", short: "/rich" },
];

export const capperBySlug = (slug: string) => CAPPERS.find((c) => c.slug === slug.toLowerCase()) ?? null;
export const capperByUid = (uid: string | null | undefined) => (uid ? CAPPERS.find((c) => c.uid === uid) ?? null : null);

export const DELETE_WINDOW_MS = 5 * 60 * 1000;

export type CapperMarket = "spread" | "total" | "ml";
export type CapperResult = "win" | "loss" | "push";
export type CapperClose = { line: number | null; odds: number | null };
export type CapperClv = { pct: number | null; pts: number | null; beat: boolean | null };

export type CapperPick = {
  id: string;
  capper: string;
  league: string;
  leagueLabel: string;
  gameId: string;
  label: string;
  awayAbbr: string;
  homeAbbr: string;
  start: string;
  market: CapperMarket;
  /** Team abbr for spread/ML, "Over"/"Under" for totals. */
  side: string;
  line: number | null;
  /** American odds at post. */
  odds: number;
  /** "DraftKings" when the posted price matched the DK number at post time, else "Custom". */
  provider: string;
  units: number;
  note: string;
  /** Hook for later paid follow. Everything is free for now. */
  vipOnly: boolean;
  /** Server time at post. */
  postedAt: string;
  result: CapperResult | null;
  final: string | null;
  gradedAt: string | null;
  close: CapperClose | null;
  clv: CapperClv | null;
};

const num = (s: string | number | null | undefined): number | null => {
  if (s == null || s === "") return null;
  const n = Number(String(s).replace(/^\+/, ""));
  return Number.isFinite(n) ? n : null;
};

export function validOdds(o: number | null): o is number {
  return o != null && Number.isFinite(o) && Number.isInteger(o) && Math.abs(o) >= 100 && Math.abs(o) <= 10000;
}

/** The DraftKings number for a side, when ESPN carries it. */
export function dkFor(g: Game, market: CapperMarket, side: string): { line: number | null; odds: number | null } {
  const p = g.price;
  if (!p || !isDraftKings(p.provider)) return { line: null, odds: null };
  const home = side === g.home.abbr;
  if (market === "total") {
    if (side !== "Over" && side !== "Under") return { line: null, odds: null };
    return { line: p.total, odds: num(side === "Over" ? p.overJuice : p.underJuice) };
  }
  if (side !== g.home.abbr && side !== g.away.abbr) return { line: null, odds: null };
  if (market === "spread") {
    const line = num(home ? p.homeSpread : p.awaySpread) ?? (p.spreadHome === null ? null : home ? p.spreadHome : -p.spreadHome);
    return { line, odds: num(home ? p.homeSpreadJuice : p.awaySpreadJuice) };
  }
  return { line: null, odds: num(home ? p.homeMl : p.awayMl) };
}

export type CapperInput = { market: string; side: string; line?: unknown; odds?: unknown; units?: unknown; note?: unknown; vipOnly?: unknown };

/** Build a pick at post time. Returns an error string when it cannot be posted. */
export function buildCapperPick(capper: Capper, g: Game, b: CapperInput, id: string, now = new Date()): CapperPick | string {
  const st = Date.parse(g.start);
  if (g.state !== "pre" || !Number.isFinite(st) || now.getTime() >= st) return "That game has started. Picks lock at start time.";
  const market = (["spread", "total", "ml"] as const).find((m) => m === b.market);
  if (!market) return "Pick a market: spread, moneyline or total.";
  const side = String(b.side ?? "");
  if (market === "total" ? side !== "Over" && side !== "Under" : side !== g.home.abbr && side !== g.away.abbr) return market === "total" ? "Pick Over or Under." : "Pick a team in this game.";
  const dk = dkFor(g, market, side);
  let line: number | null = null;
  if (market !== "ml") {
    line = b.line === undefined || b.line === null || b.line === "" ? dk.line : num(b.line as string);
    if (line == null) return "Enter the line.";
    if (Math.abs(line * 2 - Math.round(line * 2)) > 1e-9) return "Lines go in half points.";
    if (market === "total" ? line <= 0 || line > 400 : Math.abs(line) > 100) return "That line does not look right.";
  }
  const odds = b.odds === undefined || b.odds === null || b.odds === "" ? dk.odds : num(b.odds as string);
  if (!validOdds(odds)) return "Enter American odds like -110 or +150.";
  const units = b.units === undefined || b.units === null || b.units === "" ? 1 : num(b.units as string);
  if (units == null || units < 0.1 || units > 10) return "Units go from 0.1 to 10.";
  const note = String(b.note ?? "").replace(/\s+/g, " ").trim().slice(0, 280);
  const provider = dk.odds === odds && (market === "ml" || dk.line === line) ? "DraftKings" : "Custom";
  return {
    id,
    capper: capper.slug,
    league: g.league,
    leagueLabel: g.leagueLabel,
    gameId: g.id,
    label: `${g.away.abbr} @ ${g.home.abbr}`,
    awayAbbr: g.away.abbr,
    homeAbbr: g.home.abbr,
    start: g.start,
    market,
    side,
    line,
    odds,
    provider,
    units: Math.round(units * 100) / 100,
    note,
    vipOnly: b.vipOnly === true || b.vipOnly === "1",
    postedAt: now.toISOString(),
    result: null,
    final: null,
    gradedAt: null,
    close: null,
    clv: null,
  };
}

/** Delete only within 5 minutes of posting and before the game starts. */
export function canDelete(p: Pick<CapperPick, "postedAt" | "start" | "result">, now = Date.now()): boolean {
  if (p.result) return false;
  const posted = Date.parse(p.postedAt), st = Date.parse(p.start);
  return Number.isFinite(posted) && Number.isFinite(st) && now - posted <= DELETE_WINDOW_MS && now < st;
}

/** Grade on the final score with the same grader as Bettor's Choice. */
export function gradeCapper(p: CapperPick, away: number | null, home: number | null): CapperResult | null {
  const r = gradeOwnerPick(p, away, home);
  return r === "hit" ? "win" : r === "miss" ? "loss" : r === "push" ? "push" : null;
}

/** Closing number for the side picked, from the game's final DraftKings price. */
export function closeFor(p: Pick<CapperPick, "market" | "side" | "homeAbbr">, g: Game): CapperClose | null {
  const pr = g.price;
  if (!pr) return null;
  const home = p.side === p.homeAbbr;
  if (p.market === "total") return { line: pr.total, odds: num(p.side === "Over" ? pr.overJuice : pr.underJuice) };
  if (p.market === "spread") {
    const line = pr.spreadHome === null ? num(home ? pr.homeSpread : pr.awaySpread) : home ? pr.spreadHome : -pr.spreadHome;
    return { line, odds: num(home ? pr.homeSpreadJuice : pr.awaySpreadJuice) };
  }
  return { line: null, odds: num(home ? pr.homeMl : pr.awayMl) };
}

/** CLV against the close: line points first (spread/total), price when the number is unchanged. */
export function clvFor(p: Pick<CapperPick, "market" | "side" | "line" | "odds">, c: CapperClose | null): CapperClv | null {
  if (!c) return null;
  if (p.market === "ml") {
    const pct = clvPct(p.odds, c.odds);
    if (pct == null) return null;
    return { pct, pts: null, beat: pct > 0 ? true : pct < 0 ? false : null };
  }
  const pts = clvPoints(p.market === "spread" ? "spread" : p.side === "Over" ? "over" : "under", p.line, c.line);
  if (pts == null) return null;
  const pct = pts === 0 ? clvPct(p.odds, c.odds) : null;
  const beat = pts !== 0 ? pts > 0 : pct != null && pct !== 0 ? pct > 0 : null;
  return { pct, pts, beat };
}

export function capperPickText(p: Pick<CapperPick, "market" | "side" | "line">): string {
  if (p.market === "ml") return `${p.side} ML`;
  const l = p.line ?? 0;
  return p.market === "total" ? `${p.side} ${l}` : `${p.side} ${l > 0 ? "+" : ""}${l}`;
}

export const am = (n: number | null | undefined) => (n == null ? "—" : n > 0 ? `+${n}` : `${n}`);

export type CapperTally = {
  n: number; w: number; l: number; p: number; rate: number | null;
  units: number; risked: number; roi: number | null;
  clvN: number; clvBeat: number; clvBeatPct: number | null; clvAvgPct: number | null;
  streak: string | null;
};

const byPosted = (a: CapperPick, b: CapperPick) => a.postedAt.localeCompare(b.postedAt);

export function capperTally(picks: CapperPick[]): CapperTally {
  const g = picks.filter((x) => x.result).sort(byPosted);
  const w = g.filter((x) => x.result === "win").length, l = g.filter((x) => x.result === "loss").length, p = g.length - w - l;
  const u = unitsRoi(g.map((x) => ({ status: x.result as string, odds: x.odds, stake: x.units })));
  const clvs = g.map((x) => x.clv).filter((c): c is CapperClv => !!c);
  const judged = clvs.filter((c) => c.beat !== null);
  const beat = judged.filter((c) => c.beat).length;
  const pcts = clvs.map((c) => c.pct).filter((x): x is number => x != null);
  const wl = g.filter((x) => x.result !== "push").reverse();
  let k = 0;
  while (k < wl.length && wl[k].result === wl[0].result) k++;
  return {
    n: g.length, w, l, p, rate: w + l ? Math.round((w / (w + l)) * 1000) / 10 : null,
    units: u.units, risked: u.risked, roi: u.roi,
    clvN: judged.length, clvBeat: beat, clvBeatPct: judged.length ? Math.round((beat / judged.length) * 100) : null,
    clvAvgPct: pcts.length ? Math.round((pcts.reduce((s, x) => s + x, 0) / pcts.length) * 10) / 10 : null,
    streak: k ? `${wl[0].result === "win" ? "W" : "L"}${k}` : null,
  };
}

/** Units after each graded pick, oldest first, starting at 0. */
export function capperCurve(picks: CapperPick[]): { cum: number; at: string }[] {
  let cum = 0;
  const out = [{ cum: 0, at: "" }];
  for (const x of picks.filter((p) => p.result).sort(byPosted)) {
    const v = pickProfit(x.result as string, x.odds, x.units);
    if (v == null) continue;
    cum = Math.round((cum + v) * 100) / 100;
    out.push({ cum, at: x.gradedAt ?? x.postedAt });
  }
  return out;
}

export function pickUnits(p: CapperPick): number | null {
  return p.result ? pickProfit(p.result, p.odds, p.units) : null;
}

export function isCapperPick(v: unknown): v is CapperPick {
  if (!v || typeof v !== "object") return false;
  const p = v as Partial<CapperPick>;
  return typeof p.id === "string" && typeof p.gameId === "string" && typeof p.market === "string" && typeof p.side === "string" && typeof p.postedAt === "string" && typeof p.odds === "number";
}
