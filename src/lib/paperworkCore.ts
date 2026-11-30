/** Portal Paperwork: pure helpers shared by the server loader, the client view and tests. No I/O. */

export type PwCol = { k: string; label: string };
export type PwRow = { id: string; date: string; opp: string; home: boolean; result: string | null; vals: (string | null)[] };
export type PwEdge = {
  market: string;
  stat: string;
  statLabel: string;
  line: number;
  l5: number | null;
  l10: number | null;
  szn: number | null;
  n: number;
  avg: number | null;
  opp: { abbr: string; rank: number; of: number; what: string; tier: "tough" | "soft" | "mid" } | null;
};
export type Paperwork = {
  id: string;
  league: string;
  name: string;
  team: string | null;
  teamName: string | null;
  teamColor: string | null;
  position: string | null;
  jersey: string | null;
  headshot: string | null;
  bio: { label: string; value: string }[];
  injury: { status: string; note: string | null; date: string | null } | null;
  cols: PwCol[];
  last5: PwRow[];
  season: { label: string; cells: { label: string; value: string; rank: string | null }[] };
  main: { key: string; label: string; short: string; values: { date: string; value: number; home: boolean; opp: string }[] } | null;
  split: { home: number | null; road: number | null; nHome: number; nRoad: number } | null;
  trend: { l5: number | null; szn: number | null; dir: "up" | "down" | "flat" | null } | null;
  facts: string[];
  next: { id: string; date: string; short: string; opp: string | null; home: boolean | null } | null;
  edges: PwEdge[];
  edgesGame: string | null;
};

const BASKET = ["minutes", "points", "totalRebounds", "assists", "threePointFieldGoalsMade-threePointFieldGoalsAttempted", "steals", "blocks"];
const FOOT = ["passingYards", "passingTouchdowns", "interceptions", "rushingAttempts", "rushingYards", "rushingTouchdowns", "receptions", "receivingTargets", "receivingYards", "receivingTouchdowns", "totalTackles", "sacks"];
const HOCKEY = ["goals", "assists", "points", "shotsTotal", "plusMinus", "timeOnIcePerGame", "saves", "goalsAgainst", "savePct"];
const BASE_HIT = ["atBats", "hits", "runs", "homeRuns", "RBIs", "walks", "strikeouts", "stolenBases"];
const BASE_PITCH = ["innings", "hits", "earnedRuns", "walks", "strikeouts", "homeRuns", "pitches"];
const LABEL: Record<string, string> = {
  "threePointFieldGoalsMade-threePointFieldGoalsAttempted": "3PT",
  passingYards: "PASS",
  passingTouchdowns: "P TD",
  rushingYards: "RUSH",
  rushingTouchdowns: "R TD",
  rushingAttempts: "CAR",
  receptions: "REC",
  receivingTargets: "TGT",
  receivingYards: "REC YD",
  receivingTouchdowns: "REC TD",
  totalTackles: "TKL",
  shotsTotal: "SOG",
  timeOnIcePerGame: "TOI",
};

export const isPitcher = (pos: string | null) => /^(P|SP|RP|CP)$/i.test(pos ?? "");

/** Which ESPN game-log columns to show for this sport and player: the sport's key stats he actually records. */
export function pickCols(sport: string, position: string | null, names: string[], labels: string[], hasValue: (name: string) => boolean): PwCol[] {
  const pref = sport === "basketball" ? BASKET : sport === "football" ? FOOT : sport === "hockey" ? HOCKEY : sport === "baseball" ? (isPitcher(position) ? BASE_PITCH : BASE_HIT) : [];
  const seen = new Set<string>();
  const out: PwCol[] = [];
  for (const k of pref) {
    const i = names.indexOf(k);
    if (i < 0 || seen.has(k)) continue;
    if (sport === "football" && !hasValue(k)) continue;
    seen.add(k);
    out.push({ k, label: LABEL[k] ?? labels[i] ?? k });
    if (out.length >= 6) break;
  }
  if (out.length >= 3) return out;
  return names.slice(0, 6).map((k, i) => ({ k, label: labels[i] ?? k }));
}

/** The one stat that defines his game, for the trend line and the split. */
export function mainStat(sport: string, position: string | null, totals: Record<string, number>): { key: string; label: string; short: string } | null {
  if (sport === "basketball") return { key: "points", label: "Points", short: "PTS" };
  if (sport === "hockey") return /^G$/i.test(position ?? "") ? { key: "saves", label: "Saves", short: "SV" } : { key: "points", label: "Points", short: "PTS" };
  if (sport === "baseball") return isPitcher(position) ? { key: "strikeouts", label: "Strikeouts", short: "K" } : { key: "hits", label: "Hits", short: "H" };
  if (sport === "football") {
    const c = [
      { key: "passingYards", label: "Passing yards", short: "PASS YDS" },
      { key: "rushingYards", label: "Rushing yards", short: "RUSH YDS" },
      { key: "receivingYards", label: "Receiving yards", short: "REC YDS" },
      { key: "totalTackles", label: "Tackles", short: "TKL" },
    ].filter((x) => (totals[x.key] ?? 0) > 0);
    c.sort((a, b) => (totals[b.key] ?? 0) - (totals[a.key] ?? 0));
    return c[0] ?? null;
  }
  return null;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
export const avgOf = (xs: number[]) => (xs.length ? r1(xs.reduce((s, x) => s + x, 0) / xs.length) : null);

export function splitOf(values: { value: number; home: boolean }[]) {
  const h = values.filter((v) => v.home).map((v) => v.value);
  const r = values.filter((v) => !v.home).map((v) => v.value);
  if (!h.length && !r.length) return null;
  return { home: avgOf(h), road: avgOf(r), nHome: h.length, nRoad: r.length };
}

export function trendOf(values: { value: number }[]) {
  if (!values.length) return null;
  const l5 = avgOf(values.slice(0, 5).map((v) => v.value));
  const szn = avgOf(values.map((v) => v.value));
  if (l5 == null || szn == null || values.length < 6) return { l5, szn, dir: null };
  const d = l5 - szn;
  const tol = Math.max(0.5, Math.abs(szn) * 0.1);
  return { l5, szn, dir: d > tol ? ("up" as const) : d < -tol ? ("down" as const) : ("flat" as const) };
}

const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const md = (d: string) => {
  const m = /^\d{4}-(\d{2})-(\d{2})/.exec(d);
  return m ? `${Number(m[1])}/${Number(m[2])}` : "";
};

/** 3–5 facts, each built only from numbers ESPN returned. Nothing is guessed. */
export function buildFacts(p: {
  leagueLabel: string;
  ranks: { name: string; value: string; rank: number | null; tied?: boolean }[];
  main: { short: string } | null;
  values: { date: string; value: number; home: boolean; opp: string }[];
  trend: ReturnType<typeof trendOf>;
  split: ReturnType<typeof splitOf>;
  experience: string | null;
  draft: string | null;
}): string[] {
  const out: string[] = [];
  const best = p.ranks.filter((r) => r.rank != null && r.rank > 0 && r.rank <= 40).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))[0];
  if (best && best.rank) out.push(`${best.tied ? "Tied for " : ""}${ord(best.rank)} in the ${p.leagueLabel} in ${best.name.toLowerCase()} (${best.value}).`);
  const m = p.main;
  if (m && p.trend && p.trend.l5 != null && p.trend.szn != null && p.trend.dir) {
    const word = p.trend.dir === "up" ? "Heating up" : p.trend.dir === "down" ? "Cooling off" : "Steady";
    out.push(`${word}: ${fmt(p.trend.l5)} ${m.short} over his last 5 vs ${fmt(p.trend.szn)} on the season.`);
  }
  if (m && p.values.length >= 3) {
    const hi = p.values.reduce((a, b) => (b.value > a.value ? b : a));
    out.push(`Season high: ${fmt(hi.value)} ${m.short} ${hi.home ? "vs" : "@"} ${hi.opp}${md(hi.date) ? ` (${md(hi.date)})` : ""}.`);
  }
  if (m && p.split && p.split.home != null && p.split.road != null && p.split.nHome >= 2 && p.split.nRoad >= 2) {
    out.push(`${fmt(p.split.home)} ${m.short} at home, ${fmt(p.split.road)} on the road.`);
  }
  if (p.experience || p.draft) out.push([p.experience, p.draft ? `Drafted ${p.draft}` : null].filter(Boolean).join(" · ") + ".");
  return out.slice(0, 5);
}

/** ESPN game dates are UTC; the sports day is the US Eastern date. */
export function etDay(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return iso.slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));
}
