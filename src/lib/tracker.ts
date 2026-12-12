import { soccerKey, soccerStat } from "@/lib/soccerScore";
/** Match a posted prop line to a live box cell. No invented stats. */

import { LEAGUE_NOT_TRACKABLE, statSportOf } from "@/lib/statAlias";
import type { LiveBox, LivePlay, LiveSnap } from "@/lib/live";

import { FOOTBALL_KEYS, HOOPS_KEYS, periodMap, periodOf, periodSport, periodState, periodsFor, stripPeriod } from "@/lib/periodStats";

export type TrackTone = "gold" | "green" | "red" | "flat";

export type TrackRow = {
  id: string;
  name: string;
  team: string;
  headshot: string | null;
  market: string;
  line: number;
  /** Live box value, or last-5 average when the game has not started. */
  value: number | null;
  valueLabel: "live" | "last 5" | null;
  pace: number | null;
  tone: TrackTone;
  stamp: "CLEARED" | "MISSED" | null;
};

export type TrackProp = {
  athleteId: string;
  name: string;
  team: string;
  headshot: string | null;
  market: string;
  line: string;
  recentAvg?: number | null;
  recentGames?: number | null;
};

/** First number in a line such as "15+" or "24.5". */
export function parseLine(raw: string): number | null {
  const m = raw.match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}

/** Plain cells stay numbers. "2-6" is makes-attempts, so the make count. */
export function statNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const t = raw.trim();
  if (!t) return null;
  const split = t.match(/^(\d+)\s*[-/]\s*\d+/);
  if (split) return Number(split[1]);
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** One stat in a market: any of these box score keys, times a weight. `opt` terms count as 0 when missing. */
export type Term = { aliases: string[]; w: number; opt?: boolean; max?: "plays-pass" };

const T = (aliases: string[], w = 1, opt = false): Term => ({ aliases, w, opt });

/** PrizePicks-style fantasy scoring. Football: pass yd 0.04, pass TD 4, INT -1, rush/rec yd 0.1, rec 1, rush/rec TD 6, fumble lost -1. */
export const FANTASY_FOOTBALL: Term[] = [
  T(["passingYards"], 0.04, true),
  T(["passingTouchdowns"], 4, true),
  T(["interceptions"], -1, true),
  T(["rushingYards"], 0.1, true),
  T(["receivingYards"], 0.1, true),
  T(["receptions"], 1, true),
  T(["rushingTouchdowns"], 6, true),
  T(["receivingTouchdowns"], 6, true),
  T(["fumblesLost"], -1, true),
  // PrizePicks: 2-pt conversion = 2. ESPN's standard box often omits these; plays fill the gap.
  T(["passingTwoPointConversions", "twoPointPass"], 2, true),
  T(["rushingTwoPointConversions", "twoPointRush"], 2, true),
  T(["receivingTwoPointConversions", "twoPointReceptions"], 2, true),
  T(["twoPointConversions"], 2, true),
];
/** Basketball: pts 1, reb 1.2, ast 1.5, stl 3, blk 3, TO -1. */
export const FANTASY_HOOPS: Term[] = [
  T(["points", "PTS"], 1, true),
  T(["rebounds", "REB"], 1.2, true),
  T(["assists", "AST"], 1.5, true),
  T(["steals", "STL"], 3, true),
  T(["blocks", "BLK"], 3, true),
  T(["turnovers", "TO"], -1, true),
];
export const FANTASY_NOTE = "PrizePicks-style scoring";

const PTS = T(["points", "PTS", "c:hockeyPoints"]);
const REB = T(["rebounds", "REB"]);
const AST = T(["assists", "AST"]);

const W = (aliases: string[], w: number): Term => ({ aliases, w });
/** Exact labels from the alias table (statAlias.ts). Computed ones use the ESPN box only. */
const LABEL_TERMS: Record<string, Term[]> = {
  points: [T(["points", "PTS", "c:hockeyPoints"])],
  "hockey points": [T(["c:hockeyPoints"])],
  "two-pointers made": [T(["fieldGoalsMade", "FG"]), W(["threePointFieldGoalsMade", "3PT"], -1)],
  "two-pointers attempted": [T(["fieldGoalsAttempted", "FG#2"]), W(["threePointFieldGoalsAttempted", "3PT#2"], -1)],
  "field goals attempted": [T(["fieldGoalsAttempted", "FG#2", "fieldGoalAttempts"])],
  "double-double": [T(["c:dd"])],
  "triple-double": [T(["c:td"])],
  "minutes played": [T(["minutes", "MIN"])],
  blocks: [T(["blocks", "BLK", "blockedShots"])],
  "rushing touchdowns": [T(["rushingTouchdowns"])],
  "receiving touchdowns": [T(["receivingTouchdowns"])],
  "rush + rec touchdowns": [T(["rushingTouchdowns"], 1, true), T(["receivingTouchdowns"], 1, true)],
  // Any touchdown the player scores himself (not the passer): rushing, receiving, returns, defense.
  "anytime touchdown": ["rushingTouchdowns", "receivingTouchdowns", "kickReturnTouchdowns", "puntReturnTouchdowns", "interceptionTouchdowns", "defensiveTouchdowns"].map((k) => T([k], 1, true)),
  "assisted tackles": [T(["totalTackles", "TOT"]), W(["soloTackles", "SOLO"], -1)],
  "tackles for loss": [T(["tacklesForLoss", "TFL"])],
  "passes defended": [T(["passesDefended", "PD"])],
  "longest field goal": [T(["longFieldGoalMade"])],
  "fumbles lost": [T(["fumblesLost"])],
  "total bases": [T(["c:totalBases"])],
  singles: [T(["c:singles"])],
  doubles: [T(["c:doubles"])],
  triples: [T(["c:triples"])],
  "extra base hits": [T(["c:doubles"]), T(["c:triples"]), T(["homeRuns", "HR"])],
  "hits allowed": [T(["hits", "H"])],
  "walks allowed": [T(["walks", "BB"])],
  "runs allowed": [T(["runs", "R"])],
  walks: [T(["walks", "BB"])],
  runs: [T(["runs", "R"])],
  "outs recorded": [T(["c:outs"])],
  "pitches thrown": [T(["pitches", "PC", "#P"])],
  "goals against": [T(["goalsAgainst", "GA"])],
  // Soccer reads its own map first; hockey goalies read goals against.
  "goals allowed": [T(["goalsAgainst", "GA", "s:ga"])],
  "faceoffs won": [T(["faceoffsWon", "FW"])],
  "penalty minutes": [T(["penaltyMinutes", "PIM"])],
  "shots on goal": [T(["shotsTotal", "SOG", "shotsOnGoal"])],
};

/** Stats ESPN doesn't post as one cell but we can compute from cells it does post. */
const COMPUTED: Record<string, (map: Record<string, string>) => number | null> = {
  "c:hockeyPoints": (m) => ("shotsTotal" in m && "goals" in m ? (statNumber(m.goals) ?? 0) + (statNumber(m.assists) ?? 0) : null),
  "c:outs": (m) => {
    const ip = (m["fullInnings.partInnings"] ?? m.IP ?? "").trim().match(/^(\d+)(?:\.(\d))?$/);
    return ip ? Number(ip[1]) * 3 + Number(ip[2] ?? 0) : null;
  },
  "c:dd": (m) => doubles(m, 2),
  "c:td": (m) => doubles(m, 3),
};
function doubles(m: Record<string, string>, need: number): number | null {
  if (!("points" in m || "PTS" in m)) return null;
  const cats = [["points", "PTS"], ["rebounds", "REB"], ["assists", "AST"], ["steals", "STL"], ["blocks", "BLK"]];
  const tens = cats.filter((c) => (readAlias(m, c) ?? 0) >= 10).length;
  return tens >= need ? 1 : 0;
}

/** The box score terms behind a market. Empty when we cannot compute it live. */
export function marketTerms(market: string): Term[] {
  const exact = LABEL_TERMS[market.trim().toLowerCase()];
  if (exact) return exact;
  // Any hoops combo label ("points + rebounds + assists + steals"): sum its parts.
  if (/ \+ /.test(market) && market.split(" + ").every((p) => HOOP_PART[p.trim().toLowerCase()])) return market.split(" + ").flatMap((p) => HOOP_PART[p.trim().toLowerCase()]);
  // Short labels ("Pts+Reb+Ast", "Rebs+Asts", "Blk+Stl") read like the long ones.
  const m = market
    .toLowerCase()
    .replace(/\bpts\b/g, "points")
    .replace(/\brebs?\b/g, "rebounds")
    .replace(/\basts?\b/g, "assists")
    .replace(/\bblks?\b/g, "blocks")
    .replace(/\bstls?\b/g, "steals");
  // Tennis (games and sets come from the set scores; aces and faults only when ESPN posts them).
  if (/games? won/.test(m)) return [T(["t:gamesWon"])];
  if (/total games/.test(m)) return [T(["t:totalGames"])];
  if (/sets? won/.test(m)) return [T(["t:setsWon"])];
  if (/total sets/.test(m)) return [T(["t:totalSets"])];
  if (/\baces?\b/.test(m)) return [T(["aces"])];
  if (/double faults?/.test(m)) return [T(["doubleFaults"])];
  if (/fantasy/.test(m)) return [{ aliases: ["fantasy"], w: 1 }];
  if (/longest/.test(m)) {
    if (/rush|run/.test(m)) return [T(["longRushing"])];
    if (/recep|catch/.test(m)) return [T(["longReception"])];
    if (/pass|complet/.test(m)) return [{ aliases: ["longPassing"], w: 1, max: "plays-pass" }];
    return [];
  }
  // Football defense and kicking, baseball combos (ESPN box keys).
  if (/solo tackles?/.test(m)) return [T(["soloTackles", "SOLO"])];
  if (/tackles?/.test(m) && !/soccer/.test(m)) return [T(["s:tackles", "totalTackles", "TOT"])];
  if (/\bsacks?\b/.test(m)) return [T(["sacks", "SACKS"])];
  if (/kicking points/.test(m)) return [T(["totalKickingPoints"])];
  if (/extra points? made/.test(m)) return [T(["extraPointsMade"])];
  if (/field goals? made|\bfgm\b/.test(m)) return [T(["fieldGoalsMade", "FG"])];
  if (/free throws? made|\bftm\b/.test(m)) return [T(["freeThrowsMade", "FT"])];
  // Basketball box score. ESPN posts "3PT"/"FG"/"FT" as "made-attempted"; "#2" reads the attempts half.
  if (/threes attempted|3-?p(oin)?t(er)?s? attempt|three point(er)?s? attempt|\b3pa\b|\b3pta\b/.test(m)) return [T(["threePointFieldGoalsAttempted", "3PT#2"])];
  if (/field goals? attempt|\bfga\b/.test(m)) return [T(["fieldGoalsAttempted", "FG#2"])];
  if (/free throws? attempt|\bfta\b/.test(m)) return [T(["freeThrowsAttempted", "FT#2"])];
  if (/offensive rebounds?|\boreb\b/.test(m)) return [T(["offensiveRebounds", "OREB"])];
  if (/defensive rebounds?|\bdreb\b/.test(m)) return [T(["defensiveRebounds", "DREB"])];
  if (/personal fouls?/.test(m)) return [T(["fouls", "PF"])];
  if (/hits \+ runs \+ rbis?/.test(m)) return [T(["hits", "H"], 1, true), T(["runs", "R"], 1, true), T(["RBIs", "RBI"], 1, true)];
  if (/earned runs?/.test(m)) return [T(["earnedRuns", "ER"])];
  if (/\brecs?\b/.test(m) && !/yard|yds/.test(m)) return [T(["receptions", "REC"])];
  if (m.includes("points") && m.includes("assists") && m.includes("rebounds")) return [PTS, AST, REB];
  if (m.includes("points") && m.includes("assists")) return [PTS, AST];
  if (m.includes("points") && m.includes("rebounds")) return [PTS, REB];
  if (m.includes("rebounds") && m.includes("assists")) return [REB, AST];
  if (m.includes("steals") && m.includes("blocks")) return [T(["steals", "STL"]), T(["blocks", "BLK"])];
  if (m.includes("3-point") || m.includes("three point") || m.includes("3pm") || m.includes("3-pointers")) return [T(["threePointFieldGoalsMade", "3PT"])];
  if (/rush/.test(m) && /rec/.test(m) && /yard/.test(m)) return [T(["rushingYards"], 1, true), T(["receivingYards"], 1, true)];
  if (/pass/.test(m) && /rush/.test(m) && /yard/.test(m)) return [T(["passingYards"], 1, true), T(["rushingYards"], 1, true)];
  if (m.includes("pass") && m.includes("yard")) return [T(["passingYards"])];
  if (m.includes("rush") && m.includes("yard")) return [T(["rushingYards"])];
  if (m.includes("receiv") && m.includes("yard")) return [T(["receivingYards"])];
  if (/pass(ing)? (td|touchdown)/.test(m)) return [T(["passingTouchdowns"])];
  if (m.includes("completion")) return [T(["completions"])];
  if (/pass(ing)? att/.test(m)) return [T(["passingAttempts"])];
  if (/rush(ing)? att|carries/.test(m)) return [T(["rushingAttempts"])];
  if (m.includes("reception")) return [T(["receptions", "REC"])];
  if (m.includes("target")) return [T(["receivingTargets"])];
  if (m.includes("interception")) return [T(["interceptions"])];
  if (m.includes("turnover")) return [T(["turnovers", "TO"])];
  if (m.includes("steal")) return [T(["steals", "STL"])];
  if (m.includes("block")) return [T(["blocks", "BLK"])];
  if (m.includes("points")) return [PTS];
  if (m.includes("assist")) return [AST];
  if (m.includes("rebound")) return [REB];
  // Hockey and baseball box keys (soccer reads its own map first).
  if (/shots? on goal|\bsog\b|^shots$/.test(m.trim())) return [T(["shotsTotal", "SOG", "shotsOnGoal"])];
  if (/^(goalie |goalkeeper )?saves$/.test(m.trim())) return [T(["saves", "SV"])];
  if (/^hits$/.test(m.trim())) return [T(["hits", "H", "HT"])];
  if (/home runs?/.test(m)) return [T(["homeRuns", "HR"])];
  if (/^rbis?$/.test(m.trim())) return [T(["RBIs", "RBI"])];
  if (/^runs( scored)?$/.test(m.trim())) return [T(["runs", "R"])];
  if (/strikeouts|pitcher ks?\b/.test(m)) return [T(["strikeouts", "K"])];
  if (/^walks$/.test(m.trim())) return [T(["walks", "BB"])];
  if (m.includes("goal")) return [T(["goals"])];
  const sk = soccerKey(m);
  if (sk) return [T([sk])];
  return [];
}

const HOOP_PART: Record<string, Term[]> = {
  points: [T(["points", "PTS"])], rebounds: [T(["rebounds", "REB"])], assists: [T(["assists", "AST"])], steals: [T(["steals", "STL"])],
  blocks: [T(["blocks", "BLK"])], turnovers: [T(["turnovers", "TO"])], "3-pointers": [T(["threePointFieldGoalsMade", "3PT"])],
};

/** Old shape kept for callers that only need to know a market is trackable. */
export function marketGroups(market: string): string[][] {
  return marketTerms(market).map((t) => t.aliases);
}

function readAlias(map: Record<string, string>, aliases: string[]): number | null {
  for (const raw of aliases) {
    // "3PT#2": the second number of a "made-attempted" cell.
    const part = raw.match(/^(.+)#2$/);
    if (part) {
      const cell = Object.prototype.hasOwnProperty.call(map, part[1]) ? map[part[1]] : undefined;
      const mm = cell?.trim().match(/^\d+\s*[-/]\s*(\d+)$/);
      if (mm) return Number(mm[1]);
      continue;
    }
    const key = raw;
    if (Object.prototype.hasOwnProperty.call(map, key)) return statNumber(map[key]);
    const calc = COMPUTED[key];
    if (calc) {
      const v = calc(map);
      if (v !== null) return v;
    }
  }
  return null;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

function sumTerms(map: Record<string, string>, terms: Term[]): number | null {
  let sum = 0;
  let any = false;
  for (const t of terms) {
    const n = readAlias(map, t.aliases);
    if (n === null) {
      if (!t.opt) return null;
      continue;
    }
    any = true;
    sum += n * t.w;
  }
  return any ? r2(sum) : null;
}

/** Longest completion from the play feed, e.g. "J.Allen pass short right to K.Coleman ... for 23 yards". */
export function longestPassFromPlays(plays: { text: string }[], name: string): number | null {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return null;
  const last = parts[parts.length - 1].replace(/[^A-Za-z'-]/g, "");
  const tag = new RegExp(`\\b${parts[0][0]}\\.\\s?${last}\\s+pass\\b(?!.*\\bincomplete\\b).*?\\bfor (-?\\d+) yards?`, "i");
  let best: number | null = null;
  for (const p of plays) {
    const m = p.text.match(tag);
    if (m) best = Math.max(best ?? -99, Number(m[1]));
  }
  return best;
}

/** True when a market can be followed live in this league (period props only for stats we sum from plays). */
export function trackableMarket(market: string, league?: string | null): boolean {
  if (league && LEAGUE_NOT_TRACKABLE.some((x) => x.leagues.includes(league) && x.re.test(market))) return false;
  const code = periodOf(market);
  if (!code) return marketTerms(market).length > 0;
  return !!league && periodSupported(league, market);
}

/** A period leg's market works when every box key it needs is one we sum from the plays. */
export function periodSupported(league: string, market: string): boolean {
  const code = periodOf(market);
  if (!code || !PERIOD_LEAGUES.has(league) || !periodsFor(league, code, 4)) return false;
  const base = stripPeriod(market);
  if (/fantasy|longest|first|double|triple|milestone/i.test(base)) return false;
  const terms = marketTerms(base);
  const keys = periodSport(league) === "football" ? FOOTBALL_KEYS : HOOPS_KEYS;
  return terms.length > 0 && terms.every((t) => t.aliases.some((a) => keys.includes(a)));
}

/** NFL and basketball. College football stays manual: its play feed leaves too many plays without a named player. */
const PERIOD_LEAGUES = new Set(["nfl", "nba", "wnba", "ncaam", "ncaaw"]);

/**
 * A leg's value right now. Full-game legs read the box score; period legs ("Rec yds · 2nd quarter") read only
 * that period's plays, and stay null until it starts. Null = not followable (you grade it).
 */
export function legStat(snap: Pick<LiveSnap, "state" | "period" | "detail" | "plays" | "byPeriod">, player: { id: string; name: string; statMap: Record<string, string> }, market: string, league: string | null | undefined): number | null {
  const code = periodOf(market);
  if (!code) return liveStat(player.statMap, market, snap.plays, player.name, league);
  if (!league || !periodSupported(league, market) || !snap.byPeriod) return null;
  if (periodState(league, code, snap) === "pending") return null;
  const map = periodMap(league, code, snap.byPeriod, player.id, Number(snap.period ?? 4));
  return map ? sumTerms(map, marketTerms(stripPeriod(market))) : null;
}

/** Successful 2-point conversions by this player in the play feed. Failed attempts are ignored. */
export function twoPointFromPlays(plays: { text: string }[] | undefined, name?: string): number {
  if (!plays?.length || !name) return 0;
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return 0;
  const last = parts[parts.length - 1].replace(/[^A-Za-z'-]/g, "");
  if (last.length < 2) return 0;
  const tag = new RegExp(`\\b${parts[0][0]}\\.\\s?${last}\\b`, "i");
  let n = 0;
  for (const p of plays) {
    const t = p.text;
    if (!/(?:two|2)[-\s]?point(?:s)?(?:\s+conversion|\s+touchdown)?/i.test(t)) continue;
    if (/\b(fail|failed|no good|incomplete|unsuccessful|denied)\b/i.test(t)) continue;
    if (tag.test(t)) n++;
  }
  return n;
}

export function liveStat(map: Record<string, string> | undefined, market: string, plays?: { text: string }[], name?: string, league?: string | null): number | null {
  // A period market never reads the full-game box.
  if (periodOf(market)) return null;
  if (map && map["s:soccer"]) return soccerStat(map, market);
  const terms = marketTerms(market);
  if (!terms.length || !map) return null;
  if (terms[0].aliases[0] === "fantasy") {
    const sport = statSportOf(league);
    const football = sport === "football" || (sport !== "basketball" && !("points" in map || "PTS" in map));
    const v = sumTerms(map, football ? FANTASY_FOOTBALL : FANTASY_HOOPS);
    if (v == null || !football) return v;
    const box2 = readAlias(map, ["passingTwoPointConversions", "rushingTwoPointConversions", "receivingTwoPointConversions", "twoPointConversions", "twoPointPass", "twoPointRush", "twoPointReceptions"]);
    if (box2 != null) return v;
    const fromPlays = twoPointFromPlays(plays, name);
    return fromPlays ? r2(v + 2 * fromPlays) : v;
  }
  if (terms[0].max === "plays-pass") {
    const box = readAlias(map, terms[0].aliases);
    if (box !== null) return box;
    return plays && name ? longestPassFromPlays(plays, name) : null;
  }
  return sumTerms(map, terms);
}

function clockSeconds(clock: string | null): number | null {
  if (!clock) return null;
  const c = clock.trim();
  const m = c.match(/^(\d+):(\d{1,2})(?:\.\d+)?$/);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  const s = c.match(/^(\d{1,2})(?:\.\d+)?$/);
  return s ? Number(s[1]) : null;
}

/** Elapsed and regulation length in seconds. Null when the sport has no clock. */
export function clockSpan(
  league: string,
  period: number | null,
  clock: string | null,
  state: LiveSnap["state"]
): { elapsed: number; total: number } | null {
  if (state === "pre") return null;
  if (league === "mlb") return null;
  const spec =
    league === "nba"
      ? { q: 12 * 60, n: 4, ot: 5 * 60 }
      : league === "wnba" || league === "ncaaw"
        ? { q: 10 * 60, n: 4, ot: 5 * 60 }
        : league === "ncaam"
          ? { q: 20 * 60, n: 2, ot: 5 * 60 }
      : league === "nhl"
        ? { q: 20 * 60, n: 3, ot: 5 * 60 }
        : league === "nfl" || league === "ncaaf"
          ? { q: 15 * 60, n: 4, ot: 10 * 60 }
          : null;
  if (!spec) return null;
  if (state === "post") {
    const total = spec.q * spec.n;
    return { elapsed: total, total };
  }
  if (period === null || period < 1) return null;
  const remain = clockSeconds(clock);
  if (remain === null) return null;
  const len = period <= spec.n ? spec.q : spec.ot;
  const before = period <= spec.n ? (period - 1) * spec.q : spec.n * spec.q + (period - spec.n - 1) * spec.ot;
  const elapsed = before + Math.max(0, len - remain);
  const total = period <= spec.n ? spec.q * spec.n : spec.n * spec.q + (period - spec.n) * spec.ot;
  if (elapsed <= 0 || total <= 0) return null;
  return { elapsed, total };
}

/** Projected finish. Null until a full minute has been played, or when there is no clock. */
export function paceOf(value: number, span: { elapsed: number; total: number } | null, state: LiveSnap["state"]): number | null {
  if (state !== "in" || !span || span.elapsed < 60) return null;
  return Math.round((value * span.total) / span.elapsed * 10) / 10;
}

function findPlayer(boxes: LiveBox[], id: string) {
  for (const box of boxes) {
    const player = box.players.find((p) => p.id === id);
    if (player) return player;
  }
  return null;
}

export function trackProps(props: TrackProp[], snap: LiveSnap | null, league: string): TrackRow[] {
  const state = snap?.state ?? "pre";
  const span = snap ? clockSpan(league, snap.period, snap.clock, snap.state) : null;
  const rows: TrackRow[] = [];
  for (const prop of props) {
    const line = parseLine(prop.line);
    const groups = marketGroups(prop.market);
    if (line === null || line <= 0 || !groups.length) continue;
    const player = snap ? findPlayer(snap.boxes, prop.athleteId) : null;
    const live = player ? liveStat(player.statMap, prop.market, snap?.plays, player.name, league) : null;
    const recentOk = prop.recentAvg != null && (prop.recentGames ?? 0) > 0;
    let value: number | null = null;
    let valueLabel: TrackRow["valueLabel"] = null;
    if (state !== "pre" && live !== null) {
      value = live;
      valueLabel = "live";
    } else if (state === "pre" && recentOk) {
      value = prop.recentAvg ?? null;
      valueLabel = "last 5";
    }
    if (value === null && state !== "pre") continue;
    const pace = value !== null && valueLabel === "live" ? paceOf(value, span, state) : null;
    let tone: TrackTone = "flat";
    let stamp: TrackRow["stamp"] = null;
    if (value !== null && valueLabel === "live" && value >= line) {
      tone = "gold";
      if (state === "post") stamp = "CLEARED";
    } else if (state === "post" && value !== null && value < line) {
      tone = "red";
      stamp = "MISSED";
    } else if (pace !== null && pace >= line) {
      tone = "green";
    } else if (pace !== null && pace < line) {
      tone = "red";
    } else if (valueLabel === "last 5" && value !== null) {
      tone = value >= line ? "green" : "red";
    }
    rows.push({
      id: `${prop.athleteId}:${prop.market}`,
      name: prop.name,
      team: prop.team,
      headshot: prop.headshot,
      market: prop.market.replace(/ milestones$/i, ""),
      line,
      value,
      valueLabel,
      pace,
      tone,
      stamp,
    });
  }
  rows.sort((a, b) => {
    const gap = (r: TrackRow) => (r.value === null ? 9 : Math.abs(1 - r.value / r.line));
    return gap(a) - gap(b);
  });
  return rows;
}

export function isBigPlay(play: LivePlay): boolean {
  const text = `${play.typeText} ${play.text}`.toLowerCase();
  if (/touchdown/.test(text)) return true;
  // A field goal is a big play only from long range (50+ yards, made). Basketball threes still count below.
  const fg = text.match(/(\d+)\s*-?\s*yard field goal/);
  if (fg) return /\bgood\b/.test(text) && Number(fg[1]) >= 50;
  if (play.points >= 3) return true;
  if (/\b(interception|fumble|dunk|blocked)\b/.test(text)) return true;
  if (/turnover/.test(text) && !/rebound/.test(text)) return true;
  // A sack on third or fourth down kills the drive.
  if (/\bsacked\b/.test(text) && (play.down ?? 0) >= 3) return true;
  // Kickoffs, punts and penalties carry big yardage all the time: never a "big play" by distance.
  if (/kicks|kickoff|punts|punt\b|touchback|penalty/.test(text)) return false;
  const yards = text.match(/(\d+)\s*-?\s*yard/);
  if (yards && Number(yards[1]) >= 20) return true;
  return false;
}

/** Points by the team that just scored, over the current stretch. Null under a 6-point margin. */
export function scoringRun(plays: LivePlay[]): { teamId: string; us: number; them: number } | null {
  const scores = plays.filter((p) => p.scoring && p.points > 0 && p.teamId);
  if (!scores.length) return null;
  const team = scores[scores.length - 1].teamId as string;
  let us = 0;
  for (let i = scores.length - 1; i >= 0; i--) {
    if (scores[i].teamId !== team) break;
    us += scores[i].points;
  }
  if (us >= 6) return { teamId: team, us, them: 0 };
  us = 0;
  let them = 0;
  for (let i = scores.length - 1; i >= 0; i--) {
    if (scores[i].teamId === team) us += scores[i].points;
    else them += scores[i].points;
    if (them > 4) break;
  }
  if (us >= 6 && us - them >= 6) return { teamId: team, us, them };
  return null;
}

export function leadChanged(plays: LivePlay[]): boolean {
  const scores = plays.filter((p) => p.scoring && p.homeScore !== null && p.awayScore !== null);
  if (scores.length < 2) return false;
  const sign = (p: LivePlay) => {
    const d = (p.homeScore as number) - (p.awayScore as number);
    return d > 0 ? 1 : d < 0 ? -1 : 0;
  };
  const now = sign(scores[scores.length - 1]);
  const prev = sign(scores[scores.length - 2]);
  return now !== 0 && prev !== 0 && now !== prev;
}

export type Drive = {
  teamId: string;
  plays: number;
  yards: number | null;
  ball: number;
  firstDown: number | null;
  redZone: boolean;
};

/** Current NFL drive from yard markers ESPN sent. */
export function currentDrive(plays: LivePlay[]): Drive | null {
  const marked = [...plays].reverse().filter((p) => p.yardsToEndzone !== null && p.teamId);
  if (!marked.length) return null;
  const teamId = marked[0].teamId as string;
  const stretch = [];
  for (const p of marked) {
    if (p.teamId !== teamId) break;
    stretch.push(p);
  }
  const ball = marked[0].yardsToEndzone as number;
  const start = stretch[stretch.length - 1].yardsToEndzone as number;
  const latest = marked[0];
  const firstDown =
    latest.distance !== null && latest.yardsToEndzone !== null
      ? Math.max(0, latest.yardsToEndzone - latest.distance)
      : null;
  return {
    teamId,
    plays: stretch.length,
    yards: stretch.length > 1 ? start - ball : null,
    ball,
    firstDown,
    redZone: ball <= 20,
  };
}

export function playerByName(boxes: LiveBox[], subject: string, athleteId?: string | null) {
  const all = boxes.flatMap((b) => b.players);
  // The ESPN id matched at import wins: it survives "J. Chase" vs "Ja'Marr Chase" and accents.
  if (athleteId) {
    const byId = all.find((p) => p.id === athleteId);
    if (byId) return byId;
  }
  const want = subject.toLowerCase().replace(/\s+/g, " ").trim();
  if (want.length < 2) return null;
  return (
    all.find((p) => p.name.toLowerCase() === want) ??
    all.find((p) => p.name.toLowerCase().includes(want) || want.includes(p.name.toLowerCase())) ??
    closeName(all, want)
  );
}

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, "").replace(/[^a-z\s]/g, "").replace(/\s+/g, " ").trim();
/** Fuzzy fallback: same last name and first initial ("J. Chase" → "Ja'Marr Chase"). Only when exactly one player fits. */
function closeName<T extends { name: string }>(all: T[], want: string): T | null {
  const w = plain(want.replace(/\./g, ". ")).split(" ");
  if (w.length < 2) return null;
  const last = w[w.length - 1];
  const first = w[0][0];
  const hits = all.filter((p) => {
    const n = plain(p.name).split(" ");
    return n.length >= 2 && n[n.length - 1] === last && n[0][0] === first;
  });
  return hits.length === 1 ? hits[0] : null;
}

/** Player name at the start of ESPN play text ("Donovan Mitchell makes…"). Null when the text does not lead with a name. */
export function playerFromText(text: string): string | null {
  const m = text.trim().match(/^((?:[A-Z][A-Za-z.'-]*\s+){1,3}?(?:[A-Z][A-Za-z.'-]+))(?:\s+(?:Jr\.|Sr\.|II|III|IV))?(?=\s+[a-z(])/);
  if (!m) return null;
  const full = text.trim().slice(0, m[0].length);
  if (/^(End|Start|Timeout|Official|Jump Ball|Full|Kickoff|Two)\b/.test(full)) return null;
  return full;
}

export type PlayKind = "three" | "dunk" | "bucket" | "miss" | "ft" | "rebound" | "turnover" | "foul" | "block" | "steal" | "sub" | "td" | "fg" | "pass" | "rush" | "sack" | "punt" | "pick" | "goal" | "shot" | "save" | "penalty" | "hit" | "out" | "period" | "other";

/** Icon bucket from ESPN's own type text and play text. Display only. */
export function playKind(p: LivePlay): PlayKind {
  const t = `${p.typeText} ${p.text}`.toLowerCase();
  if (/end (of )?(the )?(period|quarter|half|game|inning)|end period|start|timeout/.test(t)) return "period";
  if (/substitution|enters the game/.test(t)) return "sub";
  if (/touchdown/.test(t)) return "td";
  if (/field goal good|extra point good/.test(t)) return "fg";
  if (/intercept/.test(t)) return "pick";
  if (/fumble|turnover|bad pass|traveling|offensive foul turnover/.test(t)) return "turnover";
  if (/sack/.test(t)) return "sack";
  if (/punt/.test(t)) return "punt";
  if (/penalty/.test(t)) return "penalty";
  if (/\bgoal\b/.test(t) && p.scoring) return "goal";
  if (/save|saved/.test(t)) return "save";
  if (/home run|single|double|triple/.test(t) && !/double play/.test(t)) return "hit";
  if (/strikes out|flies out|grounds out|lines out|pops out|out at/.test(t)) return "out";
  if (/free throw/.test(t)) return "ft";
  if (/block/.test(t)) return "block";
  if (/steal/.test(t)) return "steal";
  if (/foul/.test(t)) return "foul";
  if (/rebound/.test(t)) return "rebound";
  if (/dunk/.test(t) && p.scoring) return "dunk";
  if (p.scoring && p.points >= 3 && /three|3-pt|3pt/.test(t)) return "three";
  if (/pass (complete|incomplete)|pass short|pass deep/.test(t)) return "pass";
  if (/rush|run for|left end|right end|up the middle|left tackle|right tackle|left guard|right guard/.test(t)) return "rush";
  if (/shot|layup|jumper|hook|tip|dunk/.test(t)) return p.scoring ? "bucket" : /miss/.test(t) ? "miss" : "shot";
  return "other";
}

/** True when ESPN's type text marks a field-goal attempt with a location (not a free throw). */
export function isShotAttempt(p: LivePlay): boolean {
  if (p.x === null || p.y === null) return false;
  const t = `${p.typeText} ${p.text}`.toLowerCase();
  if (/free throw/.test(t)) return false;
  return /shot|layup|dunk|jumper|hook|tip|three point/.test(t);
}
