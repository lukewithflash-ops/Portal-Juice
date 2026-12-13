/** Best Props of the Day: pure picking, grading and record math. No network here. */
import type { LegInput, LegReport } from "@/lib/breakdown";

export type PropResult = "W" | "L" | "P";

export type BestProp = {
  /** Stable key: league:game:athlete:stat. */
  id: string;
  date: string;
  league: string;
  gameId: string;
  /** "MIN @ DEN" */
  matchup: string;
  start: string;
  athleteId: string;
  name: string;
  team: string | null;
  stat: string;
  statLabel: string;
  line: number;
  pick: "over" | "under";
  /** Last-N hit count from the ESPN game log at lock time. */
  hits: number;
  games: number;
  rate: number;
  /** Breakdown pros minus cons weight. */
  score: number;
  pros: number;
  cons: number;
  reason: string;
  /** Filled by grading, from the final box score. */
  result: PropResult | null;
  actual: number | null;
  dnp?: boolean;
};

export type BestPropsDay = { date: string; lockedAt: string; picks: BestProp[] };

export type Candidate = {
  leg: LegInput;
  report: LegReport;
  recent: { hits: number; games: number } | null;
  matchup: string;
  start: string;
  team: string | null;
  statLabel: string;
};

export const MIN_GAMES = 8;
export const MIN_RATE = 0.7;
export const MAX_PICKS = 8;
export const MAX_PER_GAME = 2;

/**
 * The day's highest-conviction props: enough games in the log, a real hit rate, and a Breakdown that leans the same way.
 * One side per player. Sorted by hit rate, then Breakdown score. Pure.
 */
export function rankBestProps(rows: Candidate[], date: string, n = MAX_PICKS): BestProp[] {
  const eligible = rows.filter((r) => {
    const l = r.leg;
    if (l.kind !== "prop" || !l.athleteId || !l.athleteName || !l.stat || l.line == null || !r.recent) return false;
    if (r.recent.games < MIN_GAMES || r.recent.hits / r.recent.games < MIN_RATE) return false;
    return r.report.score > 0 && r.report.pros.length > 0;
  });
  eligible.sort(
    (a, b) =>
      (b.recent!.hits / b.recent!.games) - (a.recent!.hits / a.recent!.games) ||
      b.report.score - a.report.score ||
      b.report.pros.length - a.report.pros.length ||
      a.report.cons.length - b.report.cons.length ||
      a.leg.athleteName!.localeCompare(b.leg.athleteName!)
  );
  const seenPlayer = new Set<string>();
  const perGame = new Map<string, number>();
  const out: BestProp[] = [];
  for (const r of eligible) {
    const l = r.leg;
    const pk = `${l.league}:${l.athleteId}`;
    const gk = `${l.league}:${l.gameId}`;
    if (seenPlayer.has(pk) || (perGame.get(gk) ?? 0) >= MAX_PER_GAME) continue;
    seenPlayer.add(pk);
    perGame.set(gk, (perGame.get(gk) ?? 0) + 1);
    const top = [...r.report.pros].sort((a, b) => b.weight - a.weight)[0];
    out.push({
      id: `${l.league}:${l.gameId}:${l.athleteId}:${l.stat}`,
      date,
      league: l.league,
      gameId: l.gameId,
      matchup: r.matchup,
      start: r.start,
      athleteId: l.athleteId!,
      name: l.athleteName!,
      team: r.team,
      stat: l.stat!,
      statLabel: r.statLabel,
      line: l.line!,
      pick: l.pick === "under" ? "under" : "over",
      hits: r.recent!.hits,
      games: r.recent!.games,
      rate: r.recent!.hits / r.recent!.games,
      score: r.report.score,
      pros: r.report.pros.length,
      cons: r.report.cons.length,
      reason: top?.text ?? "",
      result: null,
      actual: null,
    });
    if (out.length >= n) break;
  }
  return out;
}

/** W/L/P from the final stat. A pick with no number yet stays open (null). Pure. */
export function gradeBestProp(p: Pick<BestProp, "line" | "pick">, actual: number | null): PropResult | null {
  if (actual === null || !Number.isFinite(actual)) return null;
  if (actual === p.line) return "P";
  return (p.pick === "over") === actual > p.line ? "W" : "L";
}

export type BestPropsRecord = { w: number; l: number; p: number; graded: number; rate: number | null; days: number; open: number };

/** Hit rate counts W and L only; pushes and voids are listed but never counted either way. */
export function bestPropsRecord(days: BestPropsDay[]): BestPropsRecord {
  let w = 0, l = 0, p = 0, open = 0, counted = 0;
  for (const d of days) {
    let any = false;
    for (const x of d.picks) {
      if (x.result === "W") w++;
      else if (x.result === "L") l++;
      else if (x.result === "P") p++;
      else open++;
      if (x.result) any = true;
    }
    if (any) counted++;
  }
  return { w, l, p, graded: w + l, rate: w + l > 0 ? w / (w + l) : null, days: counted, open };
}

export const pctText = (rate: number) => `${Math.round(rate * 100)}%`;
export const recordText = (r: Pick<BestPropsRecord, "w" | "l" | "p">) => `${r.w}-${r.l}${r.p ? `-${r.p}` : ""}`;

/** "Over 20.5 points", the title line. */
export const propTitle = (p: Pick<BestProp, "name" | "pick" | "line" | "statLabel">) => `${p.name} ${p.pick} ${p.line} ${p.statLabel.toLowerCase()}`;

const SHORT: Record<string, string> = { points: "pts", rebounds: "reb", assists: "ast", steals: "stl", blocks: "blk", turnovers: "tov" };
/** "14 pts", the settled number shown next to the W/L badge. */
export function actualText(p: Pick<BestProp, "actual" | "statLabel" | "dnp">): string {
  if (p.dnp) return "DNP";
  if (p.actual === null) return "";
  const l = p.statLabel.toLowerCase();
  return `${p.actual} ${SHORT[l] ?? l}`;
}
