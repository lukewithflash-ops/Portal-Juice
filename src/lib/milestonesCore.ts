/**
 * Streak and milestone watch. Pure, no network. Every number comes from a real feed read
 * (ESPN career totals and game logs, Sports-Reference all-time lists, final scores and closing spreads).
 * Nothing is projected: "away" is the exact count still needed.
 */
export type MsKind = "rank" | "milestone" | "streak" | "team";
export type MsItem = {
  key: string;
  kind: MsKind;
  league: string;
  gameId: string;
  start: string;
  state: "pre" | "in" | "post";
  team: string;
  opp: string;
  /** Player name, or null for a team item. */
  player: string | null;
  athleteId: string | null;
  /** Short line for the strip, e.g. "2 threes to pass Ray Allen for #3 all-time". */
  headline: string;
  /** Current total or streak length, and the target (null for streaks). */
  current: number;
  target: number | null;
  away: number | null;
  perGame: number | null;
  unit: string;
  source: string;
  score: number;
};

export type StatDef = { stat: string; unit: string; units: string; step: number; min: number; list?: string };
export const STATS: Record<string, StatDef[]> = {
  nba: [
    { stat: "points", unit: "point", units: "points", step: 1000, min: 5000, list: "points" },
    { stat: "threes", unit: "three", units: "threes", step: 100, min: 500, list: "threes" },
    { stat: "rebounds", unit: "rebound", units: "rebounds", step: 1000, min: 3000, list: "rebounds" },
    { stat: "assists", unit: "assist", units: "assists", step: 1000, min: 2000, list: "assists" },
    { stat: "steals", unit: "steal", units: "steals", step: 100, min: 500, list: "steals" },
    { stat: "blocks", unit: "block", units: "blocks", step: 100, min: 500, list: "blocks" },
  ],
  nhl: [
    { stat: "goals", unit: "goal", units: "goals", step: 50, min: 100, list: "goals" },
    { stat: "assists", unit: "assist", units: "assists", step: 50, min: 150, list: "assists" },
    { stat: "points", unit: "point", units: "points", step: 50, min: 200, list: "points" },
  ],
  nfl: [
    { stat: "passingYards", unit: "passing yard", units: "passing yards", step: 5000, min: 10000 },
    { stat: "passingTouchdowns", unit: "passing TD", units: "passing TDs", step: 25, min: 50 },
    { stat: "rushingYards", unit: "rushing yard", units: "rushing yards", step: 1000, min: 3000 },
    { stat: "rushingTouchdowns", unit: "rushing TD", units: "rushing TDs", step: 10, min: 30 },
    { stat: "receptions", unit: "catch", units: "catches", step: 100, min: 300 },
    { stat: "receivingYards", unit: "receiving yard", units: "receiving yards", step: 1000, min: 3000 },
    { stat: "receivingTouchdowns", unit: "receiving TD", units: "receiving TDs", step: 10, min: 30 },
  ],
};

export type ListRow = { rank: number | null; name: string; value: number; active: boolean };
export const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, "");
const fmtN = (n: number) => n.toLocaleString("en-US");
const ord = (n: number) => `#${n}`;
/** "Within about one typical game": the per-game rate rounded up, at least 1. */
export const reach = (perGame: number | null) => Math.max(1, Math.ceil(perGame ?? 1));
const plural = (n: number, d: StatDef) => (n === 1 ? d.unit : d.units);

type Base = Omit<MsItem, "key" | "kind" | "headline" | "current" | "target" | "away" | "perGame" | "unit" | "source" | "score">;

/** Next round number within one typical game. */
export function milestoneItem(b: Base, d: StatDef, total: number, perGame: number | null, source: string): MsItem | null {
  const next = (Math.floor(total / d.step) + 1) * d.step;
  const need = next - total;
  if (next < d.min || need > reach(perGame)) return null;
  return {
    ...b, key: `${b.league}-${b.athleteId}-${d.stat}-m`, kind: "milestone", current: total, target: next, away: need, perGame, unit: d.units, source,
    headline: `${need} ${plural(need, d)} from ${fmtN(next)} career ${d.units}`,
    score: 50 + next / d.step / 10 - need / reach(perGame) * 10,
  };
}

/**
 * Next all-time list name to pass, within one typical game. Live totals replace the snapshot for
 * any active player we read today (`live`, keyed by norm(name)). The player himself is skipped.
 */
export function rankItem(b: Base & { player: string }, d: StatDef, total: number, perGame: number | null, rows: ListRow[], live: Map<string, number>, source: string): MsItem | null {
  const me = norm(b.player);
  const list = rows.map((r) => ({ ...r, value: r.active && live.has(norm(r.name)) ? live.get(norm(r.name))! : r.value })).filter((r) => norm(r.name) !== me).sort((x, y) => y.value - x.value);
  const ahead = list.filter((r) => r.value >= total);
  const next = ahead[ahead.length - 1];
  if (!next) return null;
  const rank = ahead.length; // their place among the others; passing them puts the player at this rank
  const toPass = next.value - total + 1;
  if (toPass > reach(perGame) + 1 || rank > 100) return null;
  const tie = toPass - 1;
  return {
    ...b, key: `${b.league}-${b.athleteId}-${d.stat}-r`, kind: "rank", current: total, target: next.value + 1, away: toPass, perGame, unit: d.units, source,
    headline: `${toPass} ${plural(toPass, d)} to pass ${next.name} (${fmtN(next.value)}) for ${ord(rank)} all-time${tie > 0 ? ` (${tie} ties him)` : " (tied with him now)"}`,
    score: 100 - rank / 2 - toPass / reach(perGame) * 5,
  };
}

/** Length of the current run where test(game) is true, newest game first. */
export function runLength<T>(games: T[], test: (g: T) => boolean): number {
  let n = 0;
  for (const g of games) {
    if (!test(g)) break;
    n++;
  }
  return n;
}

export type StreakDef = { id: string; label: (n: number) => string; min: number; test: (v: Record<string, number>) => boolean };
export const STREAKS: Record<string, StreakDef[]> = {
  nba: [
    { id: "3pm", min: 10, label: (n) => `${n} straight games with a three`, test: (v) => (v.threes ?? 0) >= 1 },
    { id: "20pt", min: 5, label: (n) => `${n} straight 20-point games`, test: (v) => (v.points ?? 0) >= 20 },
    { id: "30pt", min: 3, label: (n) => `${n} straight 30-point games`, test: (v) => (v.points ?? 0) >= 30 },
    { id: "10reb", min: 5, label: (n) => `${n} straight games with 10+ rebounds`, test: (v) => (v.totalRebounds ?? 0) >= 10 },
    { id: "10ast", min: 4, label: (n) => `${n} straight games with 10+ assists`, test: (v) => (v.assists ?? 0) >= 10 },
  ],
  nhl: [
    { id: "pt", min: 5, label: (n) => `${n}-game point streak`, test: (v) => (v.points ?? 0) >= 1 },
    { id: "g", min: 3, label: (n) => `${n}-game goal streak`, test: (v) => (v.goals ?? 0) >= 1 },
  ],
  nfl: [
    { id: "td", min: 3, label: (n) => `${n} straight games with a TD`, test: (v) => (v.rushingTouchdowns ?? 0) + (v.receivingTouchdowns ?? 0) >= 1 },
    { id: "ptd2", min: 3, label: (n) => `${n} straight games with 2+ passing TDs`, test: (v) => (v.passingTouchdowns ?? 0) >= 2 },
    { id: "300", min: 2, label: (n) => `${n} straight 300-yard passing games`, test: (v) => (v.passingYards ?? 0) >= 300 },
    { id: "100r", min: 2, label: (n) => `${n} straight 100-yard rushing games`, test: (v) => (v.rushingYards ?? 0) >= 100 },
    { id: "100c", min: 2, label: (n) => `${n} straight 100-yard receiving games`, test: (v) => (v.receivingYards ?? 0) >= 100 },
  ],
};

export function streakItems(b: Base, logs: Record<string, number>[], source: string): MsItem[] {
  const out: MsItem[] = [];
  for (const d of STREAKS[b.league] ?? []) {
    const n = runLength(logs, d.test);
    if (n < d.min) continue;
    out.push({ ...b, key: `${b.league}-${b.athleteId}-${d.id}-s`, kind: "streak", current: n, target: null, away: null, perGame: null, unit: "games", source, headline: `${d.label(n)}${n === logs.length ? " (every game this season)" : ""}`, score: 40 + n * 2 });
  }
  return out;
}

/**
 * Team runs. `streak` is ESPN's own record streak (+wins / -losses). `covers` are finals with the stored
 * closing spread, newest first, passed only when the store has every game the team played (else null).
 */
export function teamItems(b: Base, streak: number | null, covers: (boolean | null)[] | null, source: string): MsItem[] {
  const out: MsItem[] = [];
  const mk = (id: string, n: number, headline: string, score: number): MsItem => ({ ...b, key: `${b.league}-${b.team}-${id}`, kind: "team", current: n, target: null, away: null, perGame: null, unit: "games", source, headline, score });
  if (streak !== null && streak >= 4) out.push(mk("w", streak, `${b.team} have won ${streak} straight`, 30 + streak * 2));
  if (streak !== null && streak <= -4) out.push(mk("l", -streak, `${b.team} have lost ${-streak} straight`, 25 - streak * 2));
  if (covers) {
    const c = runLength(covers, (x) => x === true), nc = runLength(covers, (x) => x === false);
    if (c >= 4) out.push(mk("c", c, `${b.team} have covered ${c} straight`, 30 + c * 2));
    if (nc >= 4) out.push(mk("nc", nc, `${b.team} have failed to cover ${nc} straight`, 25 + nc * 2));
  }
  return out;
}
