import { sportLeague } from "@/lib/sports";
/**
 * Pick breakdown. Pure rules over real numbers gathered from ESPN.
 * Every pro and con quotes the numbers it came from. No invented text, no money wording.
 */

import { periodOf } from "@/lib/periodStats";
import { implied } from "@/lib/odds";

export type LegKind = "spread" | "total" | "moneyline" | "prop";

export type LegInput = {
  league: string;
  gameId: string;
  kind: LegKind;
  /** spread / moneyline */
  side?: "home" | "away";
  /** total / prop */
  pick?: "over" | "under";
  line?: number | null;
  /** American odds the user has, or the posted price. */
  odds?: number | null;
  athleteId?: string;
  athleteName?: string;
  /** Stat key from STAT_OPTIONS. */
  stat?: string;
  /** Posted opening line for a prop, when ESPN sent one. */
  openLine?: number | null;
  /** Free text from a logged pick or posted row; the server matches it to a stat. */
  market?: string;
  /** Team name or abbreviation from a logged pick; the server matches it to a side. */
  team?: string;
};

export type Ranked = { value: number; rank: number; of: number };

export type FormGame = { id?: string; result: "W" | "L" | "T"; pf: number; pa: number; opp: string; home?: boolean; date?: string };

export type TeamResearch = {
  id: string;
  abbr: string;
  logo?: string | null;
  name: string;
  record: string | null;
  form: FormGame[];
  ats: string | null;
  ppg: Ranked | null;
  papg: Ranked | null;
  /** Football: per game, rank 1 = fewest allowed. */
  passAllowed: Ranked | null;
  rushAllowed: Ranked | null;
  passTdAllowed?: Ranked | null;
  rushTdAllowed?: Ranked | null;
  rzTdPctAllowed?: Ranked | null;
  /** MLB only. */
  batting: { avg: string | null; ops: string | null; runsPerGame: number | null; games: number | null } | null;
  injuries: { name: string; status: string }[];
};

export type PitcherResearch = {
  id: string;
  name: string;
  hand: string | null;
  era: number | null;
  eraRank: string | null;
  whip: number | null;
  k: number | null;
  record: string | null;
  recent: { date: string; ip: number; er: number; k: number; opp: string }[];
};

export type GoalieResearch = {
  id: string;
  name: string;
  gaa: number | null;
  svPct: number | null;
  record: string | null;
};

export type PlayerGame = { date: string; value: number; home: boolean; opp: string; carries?: number | null; targets?: number | null };

export type PlayerResearch = {
  id: string;
  name: string;
  headshot?: string | null;
  team: string;
  teamId: string | null;
  position: string | null;
  statLabel: string;
  /** Newest first. Regular season and postseason only. */
  games: PlayerGame[];
};

export type GameResearch = {
  league: string;
  id: string;
  label: string;
  start: string;
  state: "pre" | "in" | "post";
  venue: string | null;
  weather: string | null;
  indoor: boolean | null;
  odds: {
    provider: string;
    spreadHome: number | null;
    spreadHomeOpen: number | null;
    total: number | null;
    totalOpen: number | null;
    homeMl: number | null;
    awayMl: number | null;
    homeMlOpen: number | null;
    awayMlOpen: number | null;
    overJuice: number | null;
    underJuice: number | null;
    homeSpreadJuice: number | null;
    awaySpreadJuice: number | null;
  } | null;
  home: TeamResearch;
  away: TeamResearch;
  pitchers: { home: PitcherResearch | null; away: PitcherResearch | null } | null;
  /** NHL probable starters, when ESPN lists them. */
  goalies?: { home: GoalieResearch | null; away: GoalieResearch | null } | null;
  series?: string | null;
  projection?: { home: number; away: number } | null;
  /** ESPN game leaders. Extra fields are optional so older callers still type-check. */
  leaders?: { team: string; name: string; category?: string; line?: string }[];
};

export type Fact = { label: string; value: string };
export type Point = { text: string; weight: number };
export type Lean = "strong" | "good" | "neutral" | "bad" | "none";

export type RateCount = { hit: number; n: number };
export type PropRates = {
  line: number;
  pick: "over" | "under";
  l5: RateCount | null;
  l10: RateCount | null;
  l20: RateCount | null;
  vsOpp: (RateCount & { opp: string }) | null;
  season: { avg: number; median: number | null; n: number } | null;
  /** Opponent rank allowing a stat that matches this one. Null when ESPN has no such team number. */
  oppRank: { text: string; rank: number; of: number } | null;
};

/** A player on the ESPN injury report, for the risk flag on a leg. */
export type InjuryFlag = { status: string; level: "out" | "doubtful" | "questionable" | "other" };

/** Only the statuses that are a real risk to play. "Probable" and "Active" are not flagged. */
export function injuryFlag(status: string | null | undefined): InjuryFlag | null {
  const t = (status ?? "").trim();
  if (!t || /^(active|probable|available|healthy)$/i.test(t)) return null;
  const level = /^out\b|injured reserve|^ir$|suspend/i.test(t) ? "out" : /doubtful/i.test(t) ? "doubtful" : /questionable/i.test(t) ? "questionable" : "other";
  return { status: t, level };
}

/** The settlement note for a flagged player. Wording from Luke; football says "snap". */
export function injuryNote(league: string | null | undefined): string {
  const unit = league === "nfl" || league === "ncaaf" ? "a snap" : "the game";
  return `Polymarket US has no injury protection: once he plays ${unit}, his stats stand; if he doesn't play, the leg settles at last fair price.`;
}

export type LegReport = {
  /** Set when the leg's player is on the ESPN injury report (questionable, doubtful, out, day-to-day). */
  injury?: InjuryFlag | null;
  /** Free accounts: how many reasons past the first three were held back for VIP. */
  hidden?: { pros: number; cons: number };
  title: string;
  sub: string;
  league: string;
  gameId: string;
  sameGameKey: string;
  facts: Fact[];
  pros: Point[];
  cons: Point[];
  score: number;
  lean: Lean;
  /** 0–1 from the price, when there is one. */
  implied: number | null;
  odds: number | null;
  /** Face or logo for the row. */
  mark?: { abbr: string; img: string | null; logo: boolean };
  /** "Lean over · moderate", "Thin data (1 factor)", "Not enough data". */
  verdict?: string;
  /** The side this leg is on, in words ("over", "under", "DAL"). */
  pickWord?: string;
  /** Games behind the numbers, when it is a player log. */
  sample?: number | null;
  /** The player on a prop leg (ESPN athlete id when known). */
  player?: { name: string; id: string | null };
  /** One line from the numbers: hit rates and average against the line. Prop legs only. */
  read?: string;
  /** Prop legs: the player's own numbers for this exact stat, from his ESPN game log. */
  rates?: PropRates;
  /** Game state when the report was made, so a live game never reads "closer to game time". */
  gameState?: "pre" | "in" | "post";
  gameStart?: string;
  /** Prop legs: the line and the stat's display name. */
  statName?: string;
  /** Prop legs: what the last-10 hit-rate chip asks for. */
  heat?: { athleteId: string; stat: string; line: number; under: boolean };
};

export const LEAN_NOTE = "Ranked by the numbers. Not a guarantee.";

const EXTRA_LABEL: Record<string, string> = {
  fantasy: "Fantasy score (PrizePicks-style)",
  longRushing: "Longest rush",
  longReception: "Longest reception",
  longPassing: "Longest completion",
  rushRecYds: "Rush + rec yards",
  passRushYds: "Pass + rush yards",
  pr: "Pts + reb",
  pa: "Pts + ast",
  ra: "Reb + ast",
  stocks: "Steals + blocks",
  receivingTargets: "Targets",
  anytimeTd: "Anytime TD",
  rushingTouchdowns: "Rushing TDs",
  receivingTouchdowns: "Receiving TDs",
  rushRecTd: "Rush + rec TDs",
  passingAttempts: "Pass attempts",
  rushingAttempts: "Rush attempts",
  interceptions: "Interceptions",
  turnovers: "Turnovers",
  shotsOnTarget: "Shots on target",
  totalGoals: "Goals",
  totalTackles: "Tackles",
  soloTackles: "Solo tackles",
  assistTackles: "Assisted tackles",
  sacks: "Sacks",
  stuffs: "Tackles for loss",
  passesDefended: "Passes defended",
  totalKickingPoints: "Kicking points",
  extraPointsMade: "Extra points made",
  longFieldGoalMade: "Longest field goal",
  saves: "Saves",
  pra: "Pts + reb + ast",
  points: "Points",
  totalRebounds: "Rebounds",
  assists: "Assists",
  threePointFieldGoalsMade: "3-pointers made",
  threePointFieldGoalsAttempted: "Threes attempted",
  fieldGoalsMade: "Field goals made",
  fieldGoalsAttempted: "Field goals attempted",
  freeThrowsMade: "Free throws made",
  freeThrowsAttempted: "Free throws attempted",
  offensiveRebounds: "Offensive rebounds",
  defensiveRebounds: "Defensive rebounds",
  fouls: "Personal fouls",
  steals: "Steals",
  blocks: "Blocks",
};

export const STAT_OPTIONS: Record<string, { key: string; label: string }[]> = {
  nba: [
    { key: "points", label: "Points" },
    { key: "totalRebounds", label: "Rebounds" },
    { key: "assists", label: "Assists" },
    { key: "threePointFieldGoalsMade", label: "3-pointers made" },
    { key: "pra", label: "Pts + Reb + Ast" },
    { key: "steals", label: "Steals" },
    { key: "blocks", label: "Blocks" },
  ],
  nfl: [
    { key: "passingYards", label: "Passing yards" },
    { key: "rushingYards", label: "Rushing yards" },
    { key: "receivingYards", label: "Receiving yards" },
    { key: "receptions", label: "Receptions" },
    { key: "completions", label: "Pass completions" },
    { key: "passingTouchdowns", label: "Passing TDs" },
    { key: "rushingTouchdowns", label: "Rushing TDs" },
    { key: "receivingTouchdowns", label: "Receiving TDs" },
    { key: "anytimeTd", label: "Anytime TD" },
    { key: "rushRecTd", label: "Rush + rec TDs" },
  ],
  nhl: [
    { key: "goals", label: "Goals" },
    { key: "assists", label: "Assists" },
    { key: "points", label: "Points" },
    { key: "shotsTotal", label: "Shots" },
  ],
  mlb: [
    { key: "strikeouts", label: "Strikeouts" },
    { key: "earnedRuns", label: "Earned runs allowed" },
    { key: "hits", label: "Hits" },
    { key: "homeRuns", label: "Home runs" },
    { key: "RBIs", label: "RBIs" },
  ],
};
STAT_OPTIONS.nfl = [
  ...STAT_OPTIONS.nfl,
  ...["rushRecYds", "passRushYds", "longRushing", "longReception", "longPassing", "passingAttempts", "rushingAttempts", "receivingTargets", "interceptions", "fantasy"]
    .filter((k) => !STAT_OPTIONS.nfl.some((o) => o.key === k))
    .map((key) => ({ key, label: EXTRA_LABEL[key] })),
];
STAT_OPTIONS.nfl = [
  ...STAT_OPTIONS.nfl,
  ...["totalTackles", "soloTackles", "assistTackles", "sacks", "stuffs", "passesDefended", "fieldGoalsMade", "totalKickingPoints", "extraPointsMade", "longFieldGoalMade"]
    .filter((k) => !STAT_OPTIONS.nfl.some((o) => o.key === k))
    .map((key) => ({ key, label: EXTRA_LABEL[key] })),
];
STAT_OPTIONS.nhl = [...STAT_OPTIONS.nhl, { key: "saves", label: "Saves" }];
STAT_OPTIONS.nba = [
  ...STAT_OPTIONS.nba,
  ...["pr", "pa", "ra", "stocks", "turnovers", "fantasy"].filter((k) => !STAT_OPTIONS.nba.some((o) => o.key === k)).map((key) => ({ key, label: EXTRA_LABEL[key] })),
];
STAT_OPTIONS.ncaaf = STAT_OPTIONS.nfl;
STAT_OPTIONS.wnba = STAT_OPTIONS.nba;
STAT_OPTIONS.ncaam = STAT_OPTIONS.nba;
STAT_OPTIONS.ncaaw = STAT_OPTIONS.nba;

export function statLabel(league: string, key: string | undefined): string {
  return STAT_OPTIONS[league]?.find((s) => s.key === key)?.label ?? (key ? EXTRA_LABEL[key] : undefined) ?? key ?? "Stat";
}

const FOOTBALL_LEAGUES = new Set(["nfl", "ncaaf"]);

/** A saved stat key that is wrong for the sport (soccer "goals" on a football slip) becomes the right one. */
export function normalizeStat(league: string, stat: string | undefined, market?: string): string | undefined {
  if (!stat) return stat;
  if (FOOTBALL_LEAGUES.has(league) && (stat === "totalGoals" || stat === "goals")) return statFromMarket(league, market && market.trim() ? market : "field goals made") ?? "fieldGoalsMade";
  return stat;
}

/** Map an ESPN prop market name to a stat key. */
export function statFromMarket(league: string, market: string): string | null {
  const m = market.toLowerCase();
  // A quarter/half prop is not the full-game stat: full-game logs, hit rates and lines don't apply to it.
  if (periodOf(m)) return null;
  // Two-pointers (FG minus 3PT) have no log key: never let "pointers" fall through to points.
  if (/two[- ]?pointers?|\b2[- ]?p(oin)?t|\b2p[am]\b|\btwos\b/.test(m)) return null;
  // Football defense and kicking. "Goals" on a football slip is a kicker's field goals, never team scoring.
  if (FOOTBALL_LEAGUES.has(league)) {
    if (/solo tackle|solo tkl/.test(m)) return "soloTackles";
    if (/assist(ed)? tackle|tackle assist/.test(m)) return "assistTackles";
    if (/tackles? for (a )?loss|\btfls?\b/.test(m)) return "stuffs";
    if (/tackle|\btkls?\b/.test(m)) return "totalTackles";
    if (/\bsacks?\b/.test(m)) return "sacks";
    if (/passes? defended|pass deflection|\bpd\b/.test(m)) return "passesDefended";
    if (/kicking points|kicker points|kicking pts/.test(m)) return "totalKickingPoints";
    if (/extra points?|\bxps?\b|\bpats?\b/.test(m)) return "extraPointsMade";
    if (/longest.*(field goal|\bfg\b)/.test(m)) return "longFieldGoalMade";
    if (/field goals? made|\bfgm?\b|\bgoals?\b|^field goals?$/.test(m) && !/attempt|\bfga\b/.test(m)) return "fieldGoalsMade";
  }
  if (/points.*rebounds.*assists|pts.*reb.*ast|\bpra\b/.test(m)) return "pra";
  // Combos, longest plays, and fantasy scores: computed per game from the log.
  if (/fantasy/.test(m)) return "fantasy";
  if (/longest/.test(m)) return /rush|run/.test(m) ? "longRushing" : /recep|catch/.test(m) ? "longReception" : "longPassing";
  if (/rush.*\+.*rec|rush.*rec.*yard/.test(m)) return "rushRecYds";
  if (/pass.*\+.*rush/.test(m)) return "passRushYds";
  if (/points.*\+.*rebounds|pts.*\+.*reb/.test(m)) return "pr";
  if (/points.*\+.*assists|pts.*\+.*ast/.test(m)) return "pa";
  if (/rebounds.*\+.*assists|reb.*\+.*ast/.test(m)) return "ra";
  if (/steals.*\+.*blocks|stocks/.test(m)) return "stocks";
  if (/target/.test(m)) return "receivingTargets";
  if (/pass.*attempt/.test(m)) return "passingAttempts";
  if (/rush.*attempt|carries/.test(m)) return "rushingAttempts";
  if (/interception/.test(m)) return "interceptions";
  if (/turnover/.test(m)) return "turnovers";
  if (/shots? on (goal|target)|\bsog\b/.test(m) && league !== "nhl") return "shotsOnTarget";
  // Anytime / rushing / receiving TDs must run before a generic "goal" or "point" match ("touchdown" is not "goal").
  if (/(first|1st|last)\s*(td|touchdown)/.test(m)) return null;
  if (/(any\s*time|anytime)\s*(td|touchdown)|td scorer|touchdown scorer|to score (a )?(td|touchdown)/.test(m)) return "anytimeTd";
  if (/rush.*rec.*(td|touchdown)|(td|touchdown).*(rush.*rec)/.test(m)) return "rushRecTd";
  if (/receiv.*(td|touchdown)|\brec(\s+|\.)?tds?\b/.test(m)) return "receivingTouchdowns";
  if (/rush.*(td|touchdown)|\brush(\s+|\.)?tds?\b/.test(m)) return "rushingTouchdowns";
  if (/goal/.test(m) && league !== "nhl" && !HOOPS_LEAGUES.has(league)) return "totalGoals";
  if (/earned run/.test(m)) return "earnedRuns";
  if (/steal/.test(m)) return "steals";
  if (/block/.test(m)) return "blocks";
  if (/pass.*(td|touchdown)/.test(m)) return "passingTouchdowns";
  if (/threes attempted|3-?p(oin)?t(er)?s? attempt|three point(er)?s? attempt|\b3pt?a\b/.test(m)) return "threePointFieldGoalsAttempted";
  if (/field goals? attempt|\bfga\b/.test(m)) return "fieldGoalsAttempted";
  if (/free throws? attempt|\bfta\b/.test(m)) return "freeThrowsAttempted";
  if (/free throws?( made)?|\bftm\b/.test(m)) return "freeThrowsMade";
  if (/field goals? made|\bfgm\b/.test(m) && HOOPS_LEAGUES.has(league)) return "fieldGoalsMade";
  if (/offensive rebound/.test(m)) return "offensiveRebounds";
  if (/defensive rebound/.test(m)) return "defensiveRebounds";
  if (/personal foul/.test(m)) return "fouls";
  if (/three|3-point|3pt/.test(m)) return "threePointFieldGoalsMade";
  if (/pass.*yard/.test(m)) return "passingYards";
  if (/rush.*yard/.test(m)) return "rushingYards";
  if (/receiv.*yard/.test(m)) return "receivingYards";
  if (/reception|\brecs?\b/.test(m)) return "receptions";
  if (/completion/.test(m)) return "completions";
  if (/strikeout/.test(m)) return "strikeouts";
  if (/home run/.test(m)) return "homeRuns";
  if (/rbi/.test(m)) return "RBIs";
  if (/shots/.test(m)) return "shotsTotal";
  if (/rebound/.test(m)) return "totalRebounds";
  if (/assist/.test(m)) return "assists";
  if (/goal/.test(m) && league === "nhl") return "goals";
  if (/hits/.test(m)) return "hits";
  if (/point/.test(m)) return "points";
  return null;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const HOOPS_LEAGUES = new Set(["nba", "wnba", "ncaam", "ncaaw"]);
const sportKind = (league: string) => sportLeague(league)?.kind ?? null;
const pct = (n: number) => `${Math.round(n * 100)}%`;
const fmtLine = (n: number) => (n > 0 ? `+${n}` : `${n}`);
const fmtOdds = (n: number) => (n > 0 ? `+${n}` : `${n}`);
const ord = (n: number) => {
  const t = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return `${n}${t}`;
};

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function hitCount(values: number[], line: number, pick: "over" | "under") {
  let hit = 0;
  let push = 0;
  for (const v of values) {
    if (v === line) push++;
    else if (pick === "over" ? v > line : v < line) hit++;
  }
  return { hit, push, n: values.length };
}

/** "3-2-0" or "3-2" → wins and losses. */
export function parseRecord(s: string | null): { w: number; l: number } | null {
  if (!s) return null;
  const m = /^(\d+)-(\d+)/.exec(s.trim());
  return m ? { w: Number(m[1]), l: Number(m[2]) } : null;
}

/** Highest wind in mph from a weather line, if posted. */
export function windMph(weather: string | null): number | null {
  if (!weather) return null;
  const ms = [...weather.matchAll(/(?:wind|gust)[^\d]{0,12}(\d+)/gi)].map((m) => Number(m[1]));
  return ms.length ? Math.max(...ms) : null;
}

function leanOf(score: number, pros: Point[], cons: Point[]): Lean {
  if (pros.length + cons.length < 1) return "none";
  if (score >= 3 && pros.length >= 3) return "strong";
  if (score >= 1) return "good";
  if (score <= -1) return "bad";
  return "neutral";
}

function sideOf(g: GameResearch, side: "home" | "away") {
  return side === "home" ? { me: g.home, opp: g.away } : { me: g.away, opp: g.home };
}

/** "4-1" or, with draws, "1-1-3" (W-L-D). */
function wlt(t: TeamResearch): string {
  const w = t.form.filter((f) => f.result === "W").length;
  const l = t.form.filter((f) => f.result === "L").length;
  const d = t.form.length - w - l;
  return d ? `${w}-${l}-${d}` : `${w}-${l}`;
}

function formFacts(t: TeamResearch, facts: Fact[]) {
  if (t.form.length) {
    facts.push({ label: `${t.abbr} last ${t.form.length}`, value: `${wlt(t)} · ${t.form.map((f) => `${f.result} ${f.pf}-${f.pa}`).join(", ")}` });
  }
  if (t.ppg) facts.push({ label: `${t.abbr} scoring`, value: `${t.ppg.value} per game (${ord(t.ppg.rank)} of ${t.ppg.of})` });
  if (t.papg) facts.push({ label: `${t.abbr} allowed`, value: `${t.papg.value} per game (${ord(t.papg.rank)} fewest of ${t.papg.of})` });
  if (t.ats) facts.push({ label: `${t.abbr} vs spread`, value: `${t.ats} (ESPN)` });
}

function injuryPoints(me: TeamResearch, opp: TeamResearch, pros: Point[], cons: Point[], facts: Fact[]) {
  const out = (t: TeamResearch) => t.injuries.filter((i) => /^out$|injured reserve|^ir$/i.test(i.status));
  const mine = out(me);
  const theirs = out(opp);
  if (me.injuries.length) facts.push({ label: `${me.abbr} injury report`, value: me.injuries.slice(0, 6).map((i) => `${i.name} (${i.status})`).join(", ") });
  if (opp.injuries.length) facts.push({ label: `${opp.abbr} injury report`, value: opp.injuries.slice(0, 6).map((i) => `${i.name} (${i.status})`).join(", ") });
  if (mine.length >= 2 && mine.length > theirs.length) cons.push({ text: `${me.abbr} has ${mine.length} players listed Out vs ${theirs.length} for ${opp.abbr}`, weight: -1 });
  if (theirs.length >= 2 && theirs.length > mine.length) pros.push({ text: `${opp.abbr} has ${theirs.length} players listed Out vs ${mine.length} for ${me.abbr}`, weight: 1 });
}

function pitcherPoints(g: GameResearch, side: "home" | "away", pros: Point[], cons: Point[], facts: Fact[]) {
  if (!g.pitchers) return;
  const mine = g.pitchers[side];
  const theirs = g.pitchers[side === "home" ? "away" : "home"];
  for (const p of [g.pitchers.away, g.pitchers.home]) {
    if (!p) continue;
    const recent = recentEra(p);
    facts.push({
      label: `SP ${p.name}${p.hand ? ` (${p.hand})` : ""}`,
      value: [
        p.era !== null ? `ERA ${p.era.toFixed(2)}${p.eraRank ? ` (${p.eraRank})` : ""}` : null,
        p.whip !== null ? `WHIP ${p.whip.toFixed(2)}` : null,
        p.k !== null ? `${p.k} K` : null,
        p.record ? `${p.record}` : null,
        recent ? `last ${recent.starts} starts ${recent.era.toFixed(2)} ERA, ${recent.k} K in ${recent.ip} IP` : null,
      ]
        .filter(Boolean)
        .join(" · ") || "No season line posted",
    });
  }
  if (mine?.era != null && theirs?.era != null) {
    const gap = r1(theirs.era - mine.era);
    if (gap >= 0.75) pros.push({ text: `Starter gap: ${mine.name} ${mine.era.toFixed(2)} ERA vs ${theirs.name} ${theirs.era.toFixed(2)}`, weight: 2 });
    else if (gap <= -0.75) cons.push({ text: `Starter gap: ${mine.name} ${mine.era.toFixed(2)} ERA vs ${theirs.name} ${theirs.era.toFixed(2)}`, weight: -2 });
  } else if (!mine || !theirs) {
    facts.push({ label: "Starters", value: "Not posted by ESPN yet" });
  }
}

/** 37 outs → "12.1" the way box scores write innings. */
export function ipText(outs: number): string {
  return `${Math.floor(outs / 3)}.${outs % 3}`;
}

export function recentEra(p: PitcherResearch): { era: number; ip: string; k: number; starts: number } | null {
  const rows = p.recent.slice(0, 3);
  const outs = rows.reduce((s, r) => s + Math.floor(r.ip) * 3 + Math.round((r.ip % 1) * 10), 0);
  if (!rows.length || outs === 0) return null;
  const ip = outs / 3;
  const er = rows.reduce((s, r) => s + r.er, 0);
  return { era: Math.round(((er * 9) / ip) * 100) / 100, ip: ipText(outs), k: rows.reduce((s, r) => s + r.k, 0), starts: rows.length };
}

function avgMargin(t: TeamResearch): number | null {
  if (t.form.length < 3) return null;
  return r1(t.form.reduce((s, f) => s + (f.pf - f.pa), 0) / t.form.length);
}

function netRating(t: TeamResearch): number | null {
  return t.ppg && t.papg ? r1(t.ppg.value - t.papg.value) : null;
}

const FLIP: Record<string, string> = { over: "under", under: "over" };

/** One clear line: direction plus confidence from how many factors agree, with a sample note. */
export function verdictOf(score: number, pros: Point[], cons: Point[], pickWord: string | undefined, sample: number | null | undefined): string {
  const n = pros.length + cons.length;
  if (n === 0) return "Not enough data";
  const word = pickWord ?? "this side";
  const dir = score > 0 ? `Lean ${word}` : score < 0 ? (FLIP[word] ? `Lean ${FLIP[word]}` : `Lean against ${word}`) : "Toss-up";
  const sampleNote = sample != null ? ` · ${sample} game${sample === 1 ? "" : "s"} of data` : "";
  if (n < 3) return `Thin data (${n} factor${n === 1 ? "" : "s"}) · ${dir.toLowerCase()}${sampleNote}`;
  const agree = Math.max(pros.length, cons.length) / n;
  const conf = n >= 5 && agree >= 0.75 && Math.abs(score) >= 3 ? "strong" : agree >= 0.6 && Math.abs(score) >= 2 ? "moderate" : "slight";
  return `${dir} · ${score === 0 ? "split" : conf} (${Math.max(pros.length, cons.length)} of ${n} factors agree)${sampleNote}`;
}

export function finalize(base: Omit<LegReport, "score" | "lean">): LegReport {
  const score = [...base.pros, ...base.cons].reduce((s, p) => s + p.weight, 0);
  return { ...base, score, lean: leanOf(score, base.pros, base.cons), verdict: verdictOf(score, base.pros, base.cons, base.pickWord, base.sample) };
}

/** Shown when a breakdown has no real numbers to print. Never an empty Pros/Cons box. */
export const PENDING_BREAKDOWN = "Breakdown updates closer to game time";

export type BreakdownView = "full" | "facts" | "pending";

/** What to print when a leg has no numbers. "Closer to game time" only while the game is still hours away. */
export function pendingMessage(r: Pick<LegReport, "gameState" | "gameStart" | "facts">, now = Date.now()): string {
  const start = r.gameStart ? Date.parse(r.gameStart) : NaN;
  const soon = Number.isFinite(start) && start - now < 3 * 3600_000;
  if (r.gameState === "in" || r.gameState === "post" || soon) {
    const why = r.facts[0]?.value?.replace(/^Not enough data:\s*/i, "");
    return why ? `No breakdown numbers from ESPN: ${why}` : "ESPN has no breakdown numbers for this one.";
  }
  return PENDING_BREAKDOWN;
}

export function breakdownView(r: Pick<LegReport, "pros" | "cons" | "facts">): BreakdownView {
  if (r.pros.length || r.cons.length) return "full";
  const useful = r.facts.some((f) => f.value && !/^Not enough data/i.test(f.value) && !/^Add a line/.test(f.value));
  return useful ? "facts" : "pending";
}

function sideLeg(input: LegInput, g: GameResearch, kind: "spread" | "moneyline"): LegReport {
  const side = input.side ?? "home";
  const { me, opp } = sideOf(g, side);
  const facts: Fact[] = [];
  const pros: Point[] = [];
  const cons: Point[] = [];
  const o = g.odds;
  const postedSpread = o?.spreadHome != null ? (side === "home" ? o.spreadHome : -o.spreadHome) : null;
  const line = kind === "spread" ? input.line ?? postedSpread : null;
  const postedOdds =
    kind === "moneyline" ? (side === "home" ? o?.homeMl : o?.awayMl) ?? null : (side === "home" ? o?.homeSpreadJuice : o?.awaySpreadJuice) ?? null;
  const odds = input.odds ?? postedOdds;

  if (o) {
    if (kind === "spread" && o.spreadHome != null) {
      const open = o.spreadHomeOpen;
      facts.push({ label: "Spread", value: `${g.home.abbr} ${fmtLine(o.spreadHome)}${open != null && open !== o.spreadHome ? ` (opened ${fmtLine(open)})` : ""} · ${o.provider}` });
      if (open != null && open !== o.spreadHome) {
        // Judged by the number you get now: a higher number for your side is better (−3 → −2.5).
        const mineNow = side === "home" ? o.spreadHome : -o.spreadHome;
        const mineOpen = side === "home" ? open : -open;
        const better = mineNow > mineOpen;
        const moved = Math.abs(r1(o.spreadHome - open));
        (better ? pros : cons).push({ text: `Spread moved ${moved} since open (${me.abbr} ${fmtLine(mineOpen)} → ${fmtLine(mineNow)}): a ${better ? "better" : "worse"} number for ${me.abbr} now`, weight: better ? 1 : -1 });
      }
    }
    const ml = side === "home" ? o.homeMl : o.awayMl;
    const mlOpen = side === "home" ? o.homeMlOpen : o.awayMlOpen;
    if (ml != null) {
      facts.push({ label: `${me.abbr} moneyline`, value: `${fmtOdds(ml)} (${pct(implied(ml))} implied)${mlOpen != null && mlOpen !== ml ? ` · opened ${fmtOdds(mlOpen)}` : ""}` });
      if (kind === "moneyline" && mlOpen != null && mlOpen !== ml) {
        const shorter = implied(ml) > implied(mlOpen);
        (shorter ? pros : cons).push({ text: `Price ${shorter ? "shortened" : "drifted"}: ${fmtOdds(mlOpen)} → ${fmtOdds(ml)} (${pct(implied(mlOpen))} → ${pct(implied(ml))} implied)`, weight: shorter ? 1 : -1 });
      }
    }
  } else {
    facts.push({ label: "Prices", value: "No line posted by ESPN" });
  }

  formFacts(me, facts);
  formFacts(opp, facts);

  const meForm = me.form.filter((f) => f.result === "W").length;
  const oppForm = opp.form.filter((f) => f.result === "W").length;
  if (me.form.length >= 4 && opp.form.length >= 4) {
    if (meForm - oppForm >= 2) pros.push({ text: `Form: ${me.abbr} ${wlt(me)} last ${me.form.length} vs ${opp.abbr} ${wlt(opp)}`, weight: 1 });
    else if (oppForm - meForm >= 2) cons.push({ text: `Form: ${me.abbr} ${wlt(me)} last ${me.form.length} vs ${opp.abbr} ${wlt(opp)}`, weight: -1 });
  }

  const nm = netRating(me);
  const no = netRating(opp);
  if (nm !== null && no !== null) {
    const gap = r1(nm - no);
    const big = g.league === "mlb" || g.league === "nhl" ? 0.5 : 3;
    if (gap >= big) pros.push({ text: `Scoring margin: ${me.abbr} ${fmtLine(nm)} per game vs ${opp.abbr} ${fmtLine(no)}`, weight: 1 });
    else if (gap <= -big) cons.push({ text: `Scoring margin: ${me.abbr} ${fmtLine(nm)} per game vs ${opp.abbr} ${fmtLine(no)}`, weight: -1 });
  }

  if (kind === "spread" && line != null) {
    const m = avgMargin(me);
    if (m !== null) {
      // Covering needs margin + line > 0.
      if (m + line >= 3) pros.push({ text: `${me.abbr} last ${me.form.length} avg margin ${fmtLine(m)} vs spread ${fmtLine(line)}`, weight: 1 });
      else if (m + line <= -3) cons.push({ text: `${me.abbr} last ${me.form.length} avg margin ${fmtLine(m)} vs spread ${fmtLine(line)}`, weight: -1 });
    }
    const ats = parseRecord(me.ats);
    if (ats && ats.w + ats.l >= 5) {
      const rate = ats.w / (ats.w + ats.l);
      if (rate >= 0.6) pros.push({ text: `${me.abbr} ${me.ats} against the spread (ESPN)`, weight: 1 });
      else if (rate <= 0.4) cons.push({ text: `${me.abbr} ${me.ats} against the spread (ESPN)`, weight: -1 });
    }
  }

  pitcherPoints(g, side, pros, cons, facts);
  injuryPoints(me, opp, pros, cons, facts);

  const title =
    kind === "spread"
      ? `${me.abbr} ${line != null ? fmtLine(line) : "spread"}`
      : `${me.abbr} moneyline`;
  return finalize({
    title,
    pickWord: me.abbr,
    sub: g.label,
    league: g.league,
    gameId: g.id,
    sameGameKey: `${g.league}/${g.id}`,
    facts,
    pros,
    cons,
    implied: odds != null ? implied(odds) : null,
    odds: odds ?? null,
    mark: { abbr: me.abbr, img: me.logo ?? null, logo: true },
  });
}

function totalLeg(input: LegInput, g: GameResearch): LegReport {
  const pick = input.pick ?? "over";
  const o = g.odds;
  const line = input.line ?? o?.total ?? null;
  const facts: Fact[] = [];
  const pros: Point[] = [];
  const cons: Point[] = [];
  const odds = input.odds ?? (pick === "over" ? o?.overJuice : o?.underJuice) ?? null;
  const say = (good: boolean, text: string, w = 1) => (good ? pros : cons).push({ text, weight: good ? w : -w });

  if (o?.total != null) {
    facts.push({ label: "Total", value: `${o.total}${o.totalOpen != null && o.totalOpen !== o.total ? ` (opened ${o.totalOpen})` : ""} · ${o.provider}` });
    if (o.totalOpen != null && o.totalOpen !== o.total) {
      const up = o.total > o.totalOpen;
      const better = up === (pick === "under");
      say(better, `Total moved ${up ? "up" : "down"} ${r1(Math.abs(o.total - o.totalOpen))} since open (${o.totalOpen} → ${o.total}): a ${better ? "better" : "worse"} number for the ${pick}`);
    }
  }
  if (line == null) {
    facts.push({ label: "Total", value: "No total posted; enter one to compare" });
  } else {
    const h = g.home;
    const a = g.away;
    if (h.ppg && h.papg && a.ppg && a.papg) {
      const proj = r1((h.ppg.value + a.papg.value) / 2 + (a.ppg.value + h.papg.value) / 2);
      facts.push({ label: "Season averages", value: `${a.abbr} ${a.ppg.value} for / ${a.papg.value} against · ${h.abbr} ${h.ppg.value} for / ${h.papg.value} against → ${proj} combined (average, not a prediction)` });
      const edge = (proj - line) / line;
      if (Math.abs(edge) >= 0.03) say((edge > 0) === (pick === "over"), `Season scoring averages blend to ${proj} vs ${line}`, 1);
    }
    // Teams that just played each other share games; count each game once.
    const seen = new Set<string>();
    const totals = [...h.form, ...a.form]
      .filter((f) => !f.id || (seen.has(f.id) ? false : (seen.add(f.id), true)))
      .map((f) => f.pf + f.pa);
    if (totals.length >= 5) {
      const c = hitCount(totals, line, pick);
      facts.push({ label: "Recent game totals", value: `${totals.join(", ")} (${totals.length} recent ${a.abbr} and ${h.abbr} games)` });
      const rate = c.hit / c.n;
      if (rate >= 0.6) pros.push({ text: `${c.hit} of ${c.n} recent ${h.abbr}/${a.abbr} games went ${pick} ${line}`, weight: 1 });
      else if (rate <= 0.4) cons.push({ text: `Only ${c.hit} of ${c.n} recent ${h.abbr}/${a.abbr} games went ${pick} ${line}`, weight: -1 });
    }
    if (g.pitchers?.home?.era != null && g.pitchers?.away?.era != null) {
      const avg = r1((g.pitchers.home.era + g.pitchers.away.era) / 2);
      if (avg <= 3.25) say(pick === "under", `Both starters strong: ${g.pitchers.away.name} ${g.pitchers.away.era.toFixed(2)} and ${g.pitchers.home.name} ${g.pitchers.home.era.toFixed(2)} ERA`, 1);
      else if (avg >= 4.5) say(pick === "over", `Starters allow runs: ${g.pitchers.away.name} ${g.pitchers.away.era.toFixed(2)} and ${g.pitchers.home.name} ${g.pitchers.home.era.toFixed(2)} ERA`, 1);
    }
  }
  for (const t of [g.away, g.home]) {
    if (t.batting) {
      facts.push({ label: `${t.abbr} batting`, value: [t.batting.avg ? `AVG ${t.batting.avg}` : null, t.batting.ops ? `OPS ${t.batting.ops}` : null, t.batting.runsPerGame != null ? `${t.batting.runsPerGame} runs/game over ${t.batting.games} games` : null].filter(Boolean).join(" · ") });
    }
  }
  pitcherPoints(g, "home", [], [], facts);
  const wind = windMph(g.weather);
  if (g.weather) facts.push({ label: "Weather", value: g.weather });
  if (wind !== null && wind >= 15 && (g.league === "nfl" || g.league === "ncaaf" || g.league === "mlb") && g.indoor !== true) {
    say(pick === "under", `Wind or gusts up to ${wind} mph in the ESPN weather line`, 1);
  }
  formFacts(g.away, facts);
  formFacts(g.home, facts);
  return finalize({
    title: `${pick === "over" ? "Over" : "Under"} ${line ?? ""}`.trim(),
    pickWord: pick,
    sub: g.label,
    league: g.league,
    gameId: g.id,
    sameGameKey: `${g.league}/${g.id}`,
    facts,
    pros,
    cons,
    implied: odds != null ? implied(odds) : null,
    odds: odds ?? null,
    mark: { abbr: g.home.abbr, img: g.home.logo ?? null, logo: true },
  });
}

function propLeg(input: LegInput, g: GameResearch, p: PlayerResearch | null): LegReport {
  const pick = input.pick ?? "over";
  const line = input.line ?? null;
  const facts: Fact[] = [];
  const pros: Point[] = [];
  const cons: Point[] = [];
  const label = statLabel(g.league, input.stat);
  const title = `${input.athleteName ?? p?.name ?? "Player"} ${pick === "over" ? "over" : "under"} ${line ?? ""} ${/[A-Z]{2}|\(/.test(label) ? label : label.toLowerCase()}`.replace(/\s+/g, " ").trim();
  const who = input.athleteName ?? p?.name;
  const base: Omit<LegReport, "score" | "lean" | "facts" | "pros" | "cons"> = { player: who ? { name: who, id: input.athleteId ?? null } : undefined, pickWord: pick, title, sub: g.label, league: g.league, gameId: g.id, sameGameKey: `${g.league}/${g.id}`, implied: input.odds != null ? implied(input.odds) : null, odds: input.odds ?? null, mark: { abbr: p?.team ?? "", img: p?.headshot ?? null, logo: false }, heat: input.athleteId && input.stat && line != null ? { athleteId: input.athleteId, stat: input.stat, line, under: pick === "under" } : undefined, gameState: g.state, gameStart: g.start, statName: label, injury: injuryFlag(who ? [...g.home.injuries, ...g.away.injuries].find((i) => i.name.toLowerCase() === who.toLowerCase())?.status : null) };
  if (!p || !p.games.length) {
    // No player log: say so. Team scoring is never a stand-in for a player's own stat.
    facts.push({ label: "Game log", value: `Not enough data: ESPN has no ${label.toLowerCase()} game log for ${who ?? "this player"}` });
    if (input.odds != null) facts.push({ label: "Price", value: `${fmtOdds(input.odds)} implies ${pct(implied(input.odds))} to hit` });
    const listed = [...g.home.injuries, ...g.away.injuries].find((i) => who && i.name.toLowerCase() === who.toLowerCase());
    if (listed) cons.push({ text: `${who} is on the ESPN injury report (${listed.status})`, weight: /out/i.test(listed.status) ? -3 : -1 });
    return finalize({ ...base, facts, pros, cons });
  }
  if (line == null) {
    const v = p.games.map((x) => x.value);
    facts.push({ label: `Last ${Math.min(10, v.length)}`, value: `${v.slice(0, 10).join(", ")} (newest first)` });
    facts.push({ label: "Line", value: "Add a line to get pros and cons" });
    return finalize({ ...base, facts, pros, cons });
  }
  const vals = p.games.map((x) => x.value);
  const last5 = vals.slice(0, 5);
  const last10 = vals.slice(0, 10);
  if (last5.length < 3) {
    facts.push({ label: "Game log", value: `Only ${vals.length} game${vals.length === 1 ? "" : "s"} logged` });
  }
  const avg = (xs: number[]) => r1(xs.reduce((s, x) => s + x, 0) / xs.length);
  const word = pick === "over" ? "Over" : "Under";
  const over = pick === "over";
  const push = (good: boolean, text: string, w = 1) => (good ? pros : cons).push({ text, weight: good ? w : -w });
  base.sample = vals.length;
  if (last10.length) {
    const c10 = hitCount(last10, line, pick);
    facts.push({ label: `Last ${last10.length}`, value: `${last10.join(", ")} (newest first)` });
    facts.push({ label: `Last ${last10.length} avg / median`, value: `${avg(last10)} / ${median(last10)}` });
    // 1. Hit rate: one line with avg and median (no restating it as a second factor).
    const rate = c10.hit / c10.n;
    if (c10.n >= 3 && (rate >= 0.6 || rate <= 0.4)) {
      push(rate >= 0.6, `${word} ${line} in ${c10.hit} of last ${c10.n} (avg ${avg(last10)}, median ${median(last10)})`, rate >= 0.8 || rate <= 0.2 ? 2 : 1);
    }
  }
  // 2. Trend: recent form vs season.
  if (vals.length >= 8 && last5.length === 5) {
    const season = avg(vals);
    const recent = avg(last5);
    facts.push({ label: `Season (${vals.length} games)`, value: `${season} avg` });
    const move = (recent - season) / Math.max(1, Math.abs(season));
    if (Math.abs(move) >= 0.15) push((recent > season) === over, `Trending ${recent > season ? "up" : "down"}: last 5 avg ${recent} vs season ${season}`);
    else if (Math.abs(season - line) / Math.max(1, line) >= 0.1) push((season > line) === over, `Season avg ${season} over ${vals.length} games vs ${line}`);
  }
  const isHome = p.teamId && g.home.id ? p.teamId === g.home.id : null;
  const team = isHome === null ? null : isHome ? g.home : g.away;
  const opp = isHome === null ? null : isHome ? g.away : g.home;
  // 3. Home/road split.
  if (isHome !== null) {
    const split = p.games.filter((x) => x.home === isHome).map((x) => x.value);
    if (split.length >= 3) {
      const sa = avg(split);
      facts.push({ label: `${isHome ? "Home" : "Road"} split`, value: `${sa} avg over ${split.length} games` });
      if (Math.abs(sa - line) / Math.max(1, line) >= 0.12) push((sa > line) === over, `${isHome ? "Home" : "Road"} avg ${sa} over ${split.length} games vs ${line}`);
    }
  }
  // 4. Last meeting with this opponent, if it is in the log.
  if (opp) {
    const met = p.games.filter((x) => x.opp && (x.opp === opp.abbr || x.opp === opp.name));
    if (met.length) {
      const v = met.map((x) => x.value);
      const hits = hitCount(v, line, pick);
      facts.push({ label: `vs ${opp.abbr}`, value: `${v.join(", ")} (newest first)` });
      push(hits.hit / hits.n >= 0.5, `vs ${opp.abbr} before: ${v.slice(0, 3).join(", ")} (${hits.hit} of ${hits.n} ${word.toLowerCase()})`);
    }
  }
  // 5. Opponent defense against this stat.
  let oppRank: PropRates["oppRank"] = null;
  if (opp) {
    const key = input.stat ?? "";
    const pos = (p.position ?? "").toUpperCase();
    const football = g.league === "nfl" || g.league === "ncaaf";
    const tdStat = /anytimeTd|rushRecTd|rushingTouchdowns|receivingTouchdowns|passingTouchdowns/.test(key);
    const rushTd = key === "rushingTouchdowns" || ((key === "anytimeTd" || key === "rushRecTd") && /^RB|HB|FB/.test(pos));
    const passTd = key === "receivingTouchdowns" || key === "passingTouchdowns" || ((key === "anytimeTd" || key === "rushRecTd") && !rushTd);
    // Tackles, sacks and kicking have no team-level number on ESPN: a points-allowed rank would be a stand-in, so none is shown.
    const noTeamProxy = football && /totalTackles|soloTackles|assistTackles|sacks|stuffs|passesDefended|fieldGoalsMade|totalKickingPoints|extraPointsMade|longFieldGoalMade/.test(key);
    const allowed = noTeamProxy ? null :
      rushTd && opp.rushTdAllowed ? { r: opp.rushTdAllowed, what: "rush TDs" } :
      passTd && opp.passTdAllowed ? { r: opp.passTdAllowed, what: "pass TDs" } :
      tdStat && opp.papg ? { r: opp.papg, what: football ? "points" : "scores" } :
      /passing|completion|passAtt/i.test(key) ? { r: opp.passAllowed, what: "pass yds" } :
      /rushing|longRush|rushAtt/i.test(key) ? { r: opp.rushAllowed, what: "rush yds" } :
      /receiv|reception|longRec|target/i.test(key) ? { r: opp.passAllowed, what: "pass yds" } :
      football && /fantasy|rushRec|passRush/i.test(key) ? (/^RB|HB|FB/.test(pos) ? { r: opp.rushAllowed, what: "rush yds" } : { r: opp.passAllowed ?? opp.papg, what: opp.passAllowed ? "pass yds" : "points" }) :
      football && opp.papg ? { r: opp.papg, what: "points" } :
      opp.papg ? { r: opp.papg, what: g.league === "mlb" ? "runs" : g.league === "nhl" || sportKind(g.league) === "soccer" ? "goals" : "points" } :
      null;
    if (allowed?.r) {
      const { value, rank, of } = allowed.r;
      facts.push({ label: `${opp.abbr} defense`, value: `${value} ${allowed.what} allowed per game (${ord(rank)} fewest of ${of})` });
      oppRank = { text: `${opp.abbr} allows ${value} ${allowed.what} per game (${ord(rank)} fewest of ${of})`, rank, of };
      const tough = rank <= Math.ceil(of / 3);
      const soft = rank > of - Math.ceil(of / 3);
      const pitcherStat = key === "strikeouts" || key === "earnedRuns";
      if (!pitcherStat && (tough || soft)) {
        const where = soft ? `${ord(of - rank + 1)}-most` : `${ord(rank)}-fewest`;
        push(soft === over, `${opp.abbr} allows the ${where} ${allowed.what} (${value} per game, ${ord(rank)} of ${of})`);
      }
    }
    if (opp.batting && (input.stat === "strikeouts" || input.stat === "earnedRuns") && opp.batting.runsPerGame != null) {
      facts.push({ label: `${opp.abbr} offense`, value: `${opp.batting.runsPerGame} runs/game · AVG ${opp.batting.avg ?? "—"}` });
    }
  }
  // 5b. Usage (carries / targets) and season TD totals from the same ESPN log.
  const use5 = p.games.slice(0, 5);
  const avgCarry = use5.some((x) => x.carries != null) ? avg(use5.map((x) => x.carries).filter((n): n is number => n != null)) : null;
  const avgTgt = use5.some((x) => x.targets != null) ? avg(use5.map((x) => x.targets).filter((n): n is number => n != null)) : null;
  if (avgCarry != null || avgTgt != null) {
    const bits = [avgCarry != null ? `${avgCarry} carries` : null, avgTgt != null ? `${avgTgt} targets` : null].filter(Boolean);
    facts.push({ label: `Last ${use5.length} usage`, value: `${bits.join(", ")} per game` });
    const tdish = /anytimeTd|rushRecTd|rushingTouchdowns|receivingTouchdowns|rushingYards|receivingYards|receptions/.test(input.stat ?? "");
    if (tdish && avgCarry != null && avgCarry >= 12) push(over, `Last ${use5.length}: ${avgCarry} carries per game`);
    if (tdish && avgTgt != null && avgTgt >= 5) push(over, `Last ${use5.length}: ${avgTgt} targets per game`);
    if (tdish && avgCarry != null && avgCarry <= 6 && avgTgt != null && avgTgt <= 2) push(!over, `Last ${use5.length}: only ${avgCarry} carries and ${avgTgt} targets per game`);
  }
  if (/anytimeTd|rushRecTd|Touchdowns/.test(input.stat ?? "") && vals.length) {
    const scored = vals.filter((v) => v >= 1).length;
    const per = avg(vals);
    facts.push({ label: "Season TDs", value: `${r1(vals.reduce((s, x) => s + x, 0))} TDs in ${vals.length} games · ${per} per game · scored in ${scored} of ${vals.length}` });
    if (vals.length >= 5 && line != null) {
      if (Math.abs(per - line) >= 0.15) push((per > line) === over, `Season ${per} TDs per game (${scored} of ${vals.length} games with a TD) vs the ${line} line`);
    }
  }
  if (input.odds != null) {
    const imp = implied(input.odds);
    facts.push({ label: "Price", value: `${fmtOdds(input.odds)} implies ${pct(imp)} to hit` });
    if (last10.length >= 5) {
      const emp = hitCount(last10, line, pick).hit / last10.length;
      if (Math.abs(emp - imp) >= 0.1) push(emp > imp, `Hit in ${pct(emp)} of last ${last10.length}; the price (${fmtOdds(input.odds)}) implies ${pct(imp)}`);
    }
  }
  if (opp?.rzTdPctAllowed) {
    const { value, rank, of } = opp.rzTdPctAllowed;
    facts.push({ label: `${opp.abbr} red zone`, value: `Opponents score a TD on ${value}% of red-zone trips (${ord(rank)} fewest of ${of})` });
    const tough = rank <= Math.ceil(of / 3);
    const soft = rank > of - Math.ceil(of / 3);
    if (/anytimeTd|rushRecTd|Touchdowns/.test(input.stat ?? "") && (tough || soft)) {
      push(soft === over, `${opp.abbr} red-zone TD rate allowed is the ${soft ? ord(of - rank + 1) + "-highest" : ord(rank) + "-lowest"} (${value}%, ${ord(rank)} of ${of})`);
    }
  }
  // 6. Game script from the spread and total.
  const o = g.odds;
  if (o && isHome !== null && o.spreadHome != null) {
    const mySpread = isHome ? o.spreadHome : -o.spreadHome;
    const fav = mySpread < 0;
    const itt = o.total != null ? r1(o.total / 2 - mySpread / 2) : null;
    facts.push({ label: "Game script", value: `${team?.abbr ?? "Team"} ${fmtLine(mySpread)}${o.total != null ? ` · total ${o.total} · implied team total ${itt}` : ""}` });
    const key = input.stat ?? "";
    const passing = /passing|completion|passAtt|receiv|reception|target/i.test(key);
    const rushing = /rushing|rushAtt/i.test(key);
    if (Math.abs(mySpread) >= 7 && (passing || rushing)) {
      // Big underdogs throw more; big favorites run the clock.
      const volumeUp = passing ? !fav : fav;
      push(volumeUp === over, `${team?.abbr} ${fav ? "favored" : "underdog"} by ${Math.abs(mySpread)}: script points to ${volumeUp ? "more" : "less"} ${passing ? "passing" : "rushing"}`);
    } else if (Math.abs(mySpread) >= 10 && HOOPS_LEAGUES.has(g.league)) {
      push(!over, `Spread ${Math.abs(mySpread)}: blowout risk can cut starter minutes`);
    } else if (itt != null && team?.ppg) {
      const diff = itt - team.ppg.value;
      if (Math.abs(diff) / Math.max(1, team.ppg.value) >= 0.1) push((diff > 0) === over, `Implied team total ${itt} vs ${team.ppg.value} season scoring`);
    }
  }
  // 7. Weather for outdoor games.
  const wind = g.indoor ? null : windMph(g.weather);
  if (g.weather && !g.indoor) facts.push({ label: "Weather", value: g.weather });
  if (wind != null && wind >= 15 && /passing|receiv|reception|completion|fantasy|longPass|longRec/i.test(input.stat ?? "")) push(!over, `Wind ${wind} mph: tougher throwing`);
  // 8. Rest: back-to-back where the log has dates.
  const lastDate = p.games[0]?.date ? Date.parse(p.games[0].date) : NaN;
  const start = Date.parse(g.start);
  if (Number.isFinite(lastDate) && Number.isFinite(start)) {
    const days = Math.round((start - lastDate) / 86400000);
    if (days >= 0) facts.push({ label: "Rest", value: `${days} day${days === 1 ? "" : "s"} since last game` });
    if (days <= 1 && HOOPS_LEAGUES.has(g.league)) push(!over, `Back-to-back: last game ${days === 0 ? "earlier today" : "yesterday"}`);
  }
  // 9. Line move.
  if (input.openLine != null && input.openLine !== line) {
    const up = line > input.openLine;
    const good = up === (pick === "under");
    push(good, `Line moved ${up ? "up" : "down"} from ${input.openLine} to ${line}: a ${good ? "better" : "worse"} number for the ${pick}`);
  }
  // 10. Injuries: the player, teammates out (more usage), opponents out.
  const listed = team?.injuries.find((i) => i.name.toLowerCase() === p.name.toLowerCase());
  if (listed) cons.push({ text: `${p.name} is on the ESPN injury report (${listed.status})`, weight: /out/i.test(listed.status) ? -3 : -1 });
  const mates = (team?.injuries ?? []).filter((i) => /^out$/i.test(i.status) && i.name.toLowerCase() !== p.name.toLowerCase());
  if (mates.length) {
    facts.push({ label: `${team?.abbr} out`, value: mates.slice(0, 5).map((i) => i.name).join(", ") });
    if (mates.length >= 2) push(over, `${mates.length} ${team?.abbr} teammates out (${mates.slice(0, 2).map((i) => i.name).join(", ")}): more touches to go around`);
  }
  const oppOut = (opp?.injuries ?? []).filter((i) => /^out$/i.test(i.status));
  if (oppOut.length) facts.push({ label: `${opp?.abbr} out`, value: oppOut.slice(0, 5).map((i) => i.name).join(", ") });
  if (oppOut.length >= 3) push(over, `${oppOut.length} ${opp?.abbr} players out (${oppOut.slice(0, 2).map((i) => i.name).join(", ")})`);
  // The player's own numbers for this exact stat, in one place.
  const rc = (xs: number[]): RateCount | null => (xs.length >= 3 ? { hit: hitCount(xs, line, pick).hit, n: xs.length } : null);
  const l5 = rc(vals.slice(0, 5));
  const l10 = rc(vals.slice(0, 10));
  const l20 = vals.length > 10 ? rc(vals.slice(0, 20)) : null;
  const metV = opp ? p.games.filter((x) => x.opp && (x.opp === opp.abbr || x.opp === opp.name)).map((x) => x.value) : [];
  const vsOpp = opp && metV.length ? { opp: opp.abbr, hit: hitCount(metV, line, pick).hit, n: metV.length } : null;
  const seasonAvg = vals.length >= 3 ? { avg: avg(vals), median: median(vals), n: vals.length } : null;
  const fmtRate = (x: RateCount | null, k: string) => (x ? `${k} ${x.hit}/${x.n}` : null);
  const rateText = [fmtRate(l5, "L5"), fmtRate(l10, "L10"), fmtRate(l20, `L${l20?.n ?? 20}`), vsOpp ? `vs ${vsOpp.opp} ${vsOpp.hit}/${vsOpp.n}` : null].filter(Boolean).join(" · ");
  if (rateText) facts.unshift({ label: `Hit rate (${word.toLowerCase()} ${line})`, value: rateText });
  const readBits: string[] = [];
  const head = l10 ?? l5;
  if (head) readBits.push(`${word} ${line} ${label.toLowerCase()} hit ${head.hit} of the last ${head.n}${l10 && l5 ? ` (L5 ${l5.hit}/${l5.n})` : ""}`);
  if (seasonAvg) readBits.push(`season avg ${seasonAvg.avg} is ${seasonAvg.avg > line ? "above" : seasonAvg.avg < line ? "below" : "right at"} the line`);
  if (vsOpp) readBits.push(`${vsOpp.hit}/${vsOpp.n} against ${vsOpp.opp}`);
  const read = readBits.length ? `${readBits.join("; ")}.` : undefined;
  return finalize({ ...base, facts, pros, cons, read, rates: { line, pick, l5, l10, l20, vsOpp, season: seasonAvg, oppRank } });
}

/** A leg we could not research. It still shows, so the rest of the parlay breaks down. */
export function thinReport(input: LegInput, title: string, reason: string, sub = "No game found"): LegReport {
  return finalize({
    title,
    sub,
    league: input.league,
    gameId: input.gameId,
    sameGameKey: `${input.league}/${input.gameId || title}`,
    facts: [{ label: "Data", value: `Not enough data: ${reason}` }],
    pros: [],
    cons: [],
    implied: input.odds != null ? implied(input.odds) : null,
    odds: input.odds ?? null,
  });
}

/** A short title for any leg, from what it carries. */
export function roughTitle(l: LegInput): string {
  const pick = l.pick === "under" ? "under" : "over";
  if (l.kind === "prop") return `${l.athleteName ?? "Player"} ${pick} ${l.line ?? ""} ${l.stat ? statLabel(l.league, l.stat) : l.market ?? ""}`.replace(/\s+/g, " ").trim();
  if (l.kind === "total") return `${pick === "over" ? "Over" : "Under"} ${l.line ?? ""}`.trim();
  return `${l.team ?? (l.side === "away" ? "Away" : "Home")} ${l.kind === "spread" ? l.line ?? "" : "ML"}`.trim();
}

export function analyzeLeg(input: LegInput, g: GameResearch, player: PlayerResearch | null = null): LegReport {
  if (input.kind === "prop") return propLeg(input, g, player);
  if (input.kind === "total") return totalLeg(input, g);
  return sideLeg(input, g, input.kind);
}

export type ParlayReport = {
  legs: number;
  priced: number;
  /** Product of leg implied chances, 0–1. Null if no leg has a price. */
  combined: number | null;
  sameGame: boolean;
  weakest: number | null;
  strongest: number | null;
  summary: string;
};

export function parlayMath(reports: LegReport[]): ParlayReport {
  const priced = reports.filter((r) => r.implied != null);
  const combined = priced.length ? priced.reduce((p, r) => p * (r.implied as number), 1) : null;
  const games = new Map<string, number>();
  for (const r of reports) games.set(r.sameGameKey, (games.get(r.sameGameKey) ?? 0) + 1);
  const sameGame = [...games.values()].some((n) => n > 1);
  let weakest: number | null = null;
  let strongest: number | null = null;
  if (reports.length > 1) {
    reports.forEach((r, i) => {
      // A leg with no data is not "weakest" or "strongest": it just has no read.
      if (r.lean === "none") return;
      if (weakest === null || r.score < reports[weakest].score) weakest = i;
      if (strongest === null || r.score > reports[strongest].score) strongest = i;
    });
    if (weakest === strongest) {
      weakest = null;
      strongest = null;
    }
  }
  const parts: string[] = [];
  parts.push(`${reports.length} leg${reports.length === 1 ? "" : "s"}.`);
  if (combined !== null) {
    parts.push(
      `Priced legs multiply to ${(combined * 100).toFixed(1)}% implied${priced.length < reports.length ? ` (${priced.length} of ${reports.length} legs have a price)` : ""}.`
    );
  } else {
    parts.push("No leg has a price, so no combined chance.");
  }
  const good = reports.filter((r) => r.lean === "good" || r.lean === "strong").length;
  const bad = reports.filter((r) => r.lean === "bad").length;
  parts.push(`${good} lean good by the numbers, ${bad} lean bad.`);
  if (sameGame) parts.push("Same-game legs are linked, so the real combined chance can differ from the product.");
  return { legs: reports.length, priced: priced.length, combined, sameGame, weakest, strongest, summary: parts.join(" ") };
}

/** Link that opens /check with legs filled in. */
export function checkHref(legs: LegInput[]): string {
  return `/check?l=${encodeURIComponent(JSON.stringify(legs.slice(0, 6)))}`;
}

/** Reads ?l= safely. Bad input gives an empty list. */
export function legsFromParam(raw: string | null): LegInput[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return v
      .filter((x) => x && typeof x === "object" && typeof x.league === "string" && typeof x.gameId === "string" && ["spread", "total", "moneyline", "prop"].includes(x.kind))
      .slice(0, 6) as LegInput[];
  } catch {
    return [];
  }
}

/** Short words for a leg before it is analyzed. */
export function legLabel(l: LegInput, teams?: { home: string; away: string }): string {
  const team = l.side === "away" ? teams?.away ?? "Away" : teams?.home ?? "Home";
  const line = l.line != null ? (l.kind === "spread" ? fmtLine(l.line) : String(l.line)) : "";
  if (l.kind === "spread") return `${team} ${line || "spread"}`.trim();
  if (l.kind === "moneyline") return `${team} moneyline`;
  if (l.kind === "total") return `${l.pick === "under" ? "Under" : "Over"} ${line}`.trim();
  return `${l.athleteName ?? "Player"} ${l.pick === "under" ? "under" : "over"} ${line} ${statLabel(l.league, l.stat).toLowerCase()}`.replace(/\s+/g, " ").trim();
}

/** 0–100 for the meter. Score is clamped at ±5. */
export function leanFill(score: number): number {
  const s = Math.max(-5, Math.min(5, score));
  return Math.round(((s + 5) / 10) * 100);
}

/** A logged pick tied to a game, as a Breakdown leg. Null when it has no game. */
export function legFromLogged(p: {
  league?: string;
  gameId?: string;
  subject: string;
  market?: string;
  selection?: "Over" | "Under" | null;
  line: number;
  odds: number;
}): LegInput | null {
  const m = (p.market ?? "").toLowerCase();
  // Manual legs (no game) still break down: the server finds the player by name.
  if (!p.league || !p.gameId) {
    if (/spread|money|^ml$|total/.test(m)) return { league: p.league ?? "", gameId: "", kind: /spread/.test(m) ? "spread" : /total/.test(m) ? "total" : "moneyline", team: p.subject, line: p.line, pick: p.selection === "Under" ? "under" : "over", odds: Number.isFinite(p.odds) && Math.abs(p.odds) >= 100 ? p.odds : null };
    return { league: p.league ?? "", gameId: "", kind: "prop", athleteName: p.subject, market: p.market, line: p.line, pick: p.selection === "Under" ? "under" : "over", odds: Number.isFinite(p.odds) && Math.abs(p.odds) >= 100 ? p.odds : null };
  }
  const odds = Number.isFinite(p.odds) && Math.abs(p.odds) >= 100 ? p.odds : null;
  const pick = p.selection === "Under" ? "under" : "over";
  if (/spread|run line|puck line/.test(m)) return { league: p.league, gameId: p.gameId, kind: "spread", team: p.subject, line: p.line, odds };
  if (/money|^ml$|winner/.test(m)) return { league: p.league, gameId: p.gameId, kind: "moneyline", team: p.subject, odds };
  if (/^total|game total|total points|total runs|total goals/.test(m) && !statFromMarket(p.league, m.replace(/total/, "").trim() || "x"))
    return { league: p.league, gameId: p.gameId, kind: "total", pick, line: p.line, odds };
  return { league: p.league, gameId: p.gameId, kind: "prop", athleteName: p.subject, market: p.market, line: p.line, pick, odds };
}
