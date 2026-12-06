/** Pure parsers for a game summary, player props, and MVP futures. No network. */

import { implied, validOdds } from "@/lib/odds";
import { isDraftKings, pickDk } from "@/lib/book";
import { american, athleteIdFromRef, finiteNumber, parseStories, spreadText, type Story } from "@/lib/slate";

type Dict = Record<string, unknown>;
const asDict = (v: unknown): Dict => (v && typeof v === "object" ? (v as Dict) : {});
const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

export type FormRow = {
  id: string;
  team: string;
  label: string;
  result: string;
  score: string;
};

export type LeaderRow = {
  category: string;
  name: string;
  team: string;
  line: string;
  headshot: string | null;
};

export type InjuryRow = {
  team: string;
  name: string;
  status: string;
  /** Position abbreviation (QB, WR, PG...) when ESPN sent it. */
  pos?: string | null;
  headshot: string | null;
};

export type StatPair = { label: string; away: string; home: string };
export type PeriodRow = { label: string; away: string; home: string };

export type OddsMove = {
  provider: string;
  total: number | null;
  totalOpen: number | null;
  overJuice: string | null;
  underJuice: string | null;
  spreadDetail: string | null;
  spreadHome: number | null;
  spreadHomeOpen: number | null;
  homeSpread: string | null;
  awaySpread: string | null;
  homeSpreadJuice: string | null;
  awaySpreadJuice: string | null;
  homeMl: string | null;
  awayMl: string | null;
  homeMlOpen: string | null;
  awayMlOpen: string | null;
};

export type PropDraft = {
  athleteId: string;
  market: string;
  line: string;
  openLine: string | null;
};

export type GameDetail = {
  venue: string | null;
  weather: string | null;
  /** Raw ESPN forecast numbers (temperature, precipitation chance %, gust), when sent. */
  wx?: { temp: number | null; precip: number | null; gust: number | null } | null;
  officials: string | null;
  form: FormRow[];
  leaders: LeaderRow[];
  injuries: InjuryRow[];
  teamStats: StatPair[];
  periods: PeriodRow[];
  ats: { team: string; summary: string }[];
  series: string | null;
  /** ESPN matchup projection, 0–100, only when they send both sides. */
  projection: { home: number; away: number } | null;
  /** Latest ESPN live home win chance, 0–1, when the summary has a win probability chart. */
  liveHomeWin?: number | null;
  stories: Story[];
  move: OddsMove | null;
};

export const IMPLIED_BASIS =
  "Implied chance includes the juice. Positive American price: 100 / (price + 100). Negative: |price| / (|price| + 100).";

export function americanNumber(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const t = raw.trim();
  if (!/^[+-]?\d+$/.test(t)) return null;
  const n = Number(t);
  return validOdds(n) ? n : null;
}

/** Fraction 0–1. Same math as implied(). */
export function impliedChance(odds: number): number {
  return implied(odds);
}

export function rankByImplied<T extends { oddsNum: number }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => implied(b.oddsNum) - implied(a.oddsNum) || a.oddsNum - b.oddsNum);
}

function lineNum(raw: unknown): number | null {
  const s = str(raw);
  if (!s) return finiteNumber(raw);
  const m = s.match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}

function closeOdds(node: unknown): string | null {
  const d = asDict(node);
  return american(asDict(asDict(d.close).odds) ?? d.odds) ?? american(asDict(d.close).odds);
}

export function parseOddsMove(raw: unknown): OddsMove | null {
  const o = asDict(raw);
  if (!Object.keys(o).length) return null;
  const provider = (
    str(asDict(o.provider).displayName) || str(asDict(o.provider).name) || "ESPN"
  ).replace(/^Draft\s*Kings$/i, "DraftKings");
  const total = finiteNumber(o.overUnder);
  const overOpen = asDict(asDict(asDict(o.total).over).open);
  const totalOpen = lineNum(overOpen.line) ?? finiteNumber(overOpen.line);
  const ps = asDict(o.pointSpread);
  const homeClose = asDict(asDict(ps.home).close);
  const homeOpen = asDict(asDict(ps.home).open);
  const awayClose = asDict(asDict(ps.away).close);
  const ml = asDict(o.moneyline);
  const move: OddsMove = {
    provider,
    total,
    totalOpen: totalOpen !== null && totalOpen !== total ? totalOpen : totalOpen,
    overJuice: american(o.overOdds) ?? closeOdds(asDict(o.total).over),
    underJuice: american(o.underOdds) ?? closeOdds(asDict(o.total).under),
    spreadDetail: spreadText(o),
    spreadHome: lineNum(homeClose.line) ?? finiteNumber(o.spread),
    spreadHomeOpen: lineNum(homeOpen.line),
    homeSpread: str(homeClose.line),
    awaySpread: str(awayClose.line),
    homeSpreadJuice: american(homeClose.odds),
    awaySpreadJuice: american(awayClose.odds),
    homeMl: american(asDict(asDict(ml.home).close).odds),
    awayMl: american(asDict(asDict(ml.away).close).odds),
    homeMlOpen: american(asDict(asDict(ml.home).open).odds),
    awayMlOpen: american(asDict(asDict(ml.away).open).odds),
  };
  const any =
    move.total !== null || move.spreadDetail || move.homeMl || move.spreadHome !== null;
  return any ? move : null;
}

export function parseWeather(gameInfo: unknown): string | null {
  const w = asDict(asDict(gameInfo).weather);
  const parts: string[] = [];
  const named = str(w.displayValue) || str(w.condition);
  if (named) parts.push(named);
  const temp = finiteNumber(w.temperature);
  if (temp !== null) parts.push(`${temp}°`);
  const high = finiteNumber(w.highTemperature);
  const low = finiteNumber(w.lowTemperature);
  if (high !== null && low !== null && high !== low) parts.push(`H ${high}° / L ${low}°`);
  const precip = finiteNumber(w.precipitation);
  if (precip !== null) parts.push(`Precip ${precip}`);
  const gust = finiteNumber(w.gust);
  if (gust !== null && gust > 0) parts.push(`Gust ${gust}`);
  return parts.length ? parts.join(" · ") : null;
}

export function parseVenue(gameInfo: unknown): string | null {
  const v = asDict(asDict(gameInfo).venue);
  const name = str(v.fullName) || str(v.shortName);
  const addr = asDict(v.address);
  const city = [str(addr.city), str(addr.state)].filter(Boolean).join(", ");
  if (name && city) return `${name} · ${city}`;
  return name || city || null;
}

function headshot(athlete: Dict): string | null {
  const h = athlete.headshot;
  const href = typeof h === "string" ? h : str(asDict(h).href);
  if (!href) return null;
  try {
    const u = new URL(href);
    if (u.protocol === "https:" && (u.hostname === "a.espncdn.com" || u.hostname.endsWith(".a.espncdn.com"))) {
      return u.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function parseSummaryDetail(data: unknown, leagueLabel: string): GameDetail {
  const d = asDict(data);
  const info = asDict(d.gameInfo);
  const officials = asList(info.officials)
    .map((o) => str(asDict(o).displayName) || str(asDict(o).fullName))
    .filter((n): n is string => !!n);

  const form: FormRow[] = [];
  for (const raw of asList(d.lastFiveGames)) {
    const block = asDict(raw);
    const team = str(asDict(block.team).abbreviation) || "";
    for (const evRaw of asList(block.events)) {
      const ev = asDict(evRaw);
      const id = str(ev.id);
      const opp = str(asDict(ev.opponent).abbreviation);
      const at = str(ev.atVs) || "";
      const result = str(ev.gameResult);
      const score = str(ev.score);
      if (!id || !opp || !result || !score) continue;
      form.push({ id, team, label: `${at} ${opp}`.trim(), result, score });
    }
  }

  const leaders: LeaderRow[] = [];
  for (const raw of asList(d.leaders)) {
    const block = asDict(raw);
    const team = str(asDict(block.team).abbreviation) || "";
    for (const catRaw of asList(block.leaders)) {
      const cat = asDict(catRaw);
      const category = str(cat.displayName) || str(cat.name) || "Stat";
      const top = asDict(asList(cat.leaders)[0]);
      const athlete = asDict(top.athlete);
      const name = str(athlete.displayName) || str(athlete.fullName);
      const line = str(top.displayValue) || str(top.mainStat);
      if (!name || !line) continue;
      leaders.push({ category, name, team, line, headshot: headshot(athlete) });
    }
  }

  const injuries: InjuryRow[] = [];
  for (const raw of asList(d.injuries)) {
    const block = asDict(raw);
    const team = str(asDict(block.team).abbreviation) || "";
    for (const injRaw of asList(block.injuries)) {
      const inj = asDict(injRaw);
      const athlete = asDict(inj.athlete);
      const name = str(athlete.displayName) || str(athlete.fullName);
      const status = str(inj.status);
      if (!name || !status) continue;
      injuries.push({ team, name, status, pos: str(asDict(athlete.position).abbreviation) || null, headshot: headshot(athlete) });
    }
  }

  const header = asDict(d.header);
  const comp = asDict(asList(header.competitions)[0]);
  const sides = asList(comp.competitors).map(asDict);
  const home = sides.find((s) => s.homeAway === "home");
  const away = sides.find((s) => s.homeAway === "away");
  const periods: PeriodRow[] = [];
  const aLines = asList(away?.linescores);
  const hLines = asList(home?.linescores);
  const n = Math.max(aLines.length, hLines.length);
  for (let i = 0; i < n; i++) {
    const a = asDict(aLines[i]);
    const h = asDict(hLines[i]);
    const av = str(a.displayValue);
    const hv = str(h.displayValue);
    if (!av && !hv) continue;
    periods.push({ label: str(a.period) || str(h.period) || String(i + 1), away: av || "—", home: hv || "—" });
  }

  const statMap = new Map<string, { label: string; away?: string; home?: string }>();
  for (const raw of asList(asDict(d.boxscore).teams)) {
    const block = asDict(raw);
    const side = block.homeAway === "home" || asDict(block.team).homeAway === "home" ? "home" : "away";
    const ha = str(block.homeAway) === "home" ? "home" : str(block.homeAway) === "away" ? "away" : side;
    for (const stRaw of asList(block.statistics)) {
      const st = asDict(stRaw);
      const label = str(st.displayName) || str(st.label) || str(st.name);
      const value = str(st.displayValue);
      if (!label || value === null) continue;
      const row = statMap.get(label) ?? { label };
      row[ha] = value;
      statMap.set(label, row);
    }
  }
  const teamStats: StatPair[] = [...statMap.values()]
    .filter((r) => r.away || r.home)
    .map((r) => ({ label: r.label, away: r.away || "—", home: r.home || "—" }));

  const ats: { team: string; summary: string }[] = [];
  for (const raw of asList(d.againstTheSpread)) {
    const block = asDict(raw);
    const team = str(asDict(block.team).abbreviation) || "";
    const records = asList(block.records).map(asDict);
    const total = records.find((r) => r.type === "total" || r.name === "overall") ?? records[0];
    const summary = str(total?.summary);
    if (team && summary) ats.push({ team, summary });
  }

  const seriesBlock = asDict(asList(d.seasonseries)[0]);
  const series = str(seriesBlock.summary) || str(seriesBlock.title);

  const pred = asDict(d.predictor);
  const homeProj = finiteNumber(asDict(pred.homeTeam).gameProjection);
  const awayProj = finiteNumber(asDict(pred.awayTeam).gameProjection);
  const projection =
    homeProj !== null && awayProj !== null ? { home: homeProj, away: awayProj } : null;

  const pick = pickDk(asList(d.pickcenter)) ?? pickDk(asList(d.odds));

  return {
    venue: parseVenue(info),
    weather: parseWeather(info),
    wx: (() => {
      const w = asDict(info.weather);
      const o = { temp: finiteNumber(w.temperature), precip: finiteNumber(w.precipitation), gust: finiteNumber(w.gust) };
      return o.temp === null && o.precip === null && o.gust === null ? null : o;
    })(),
    officials: officials.length ? officials.join(", ") : null,
    form,
    leaders,
    injuries,
    teamStats,
    periods,
    ats,
    series,
    projection,
    liveHomeWin: (() => {
      const wp = asList(d.winprobability);
      return wp.length ? finiteNumber(asDict(wp[wp.length - 1]).homeWinPercentage) : null;
    })(),
    stories: parseStories(d.news, leagueLabel).slice(0, 6),
    move: parseOddsMove(pick),
  };
}

/** "Points Milestones", "Receptions Milestones": ladder rungs (18+), never a main over/under line. */
export function isMilestoneMarket(market: string): boolean {
  return /milestones?\s*$/i.test(market.trim());
}

/** Period, team, scorer and game-level markets: not a full-game player stat line. */
export function isSideMarket(market: string): boolean {
  return /\b(1st|2nd|3rd|4th|first|second)\s+(half|quarter|period|inning|\d+\s+innings)|\bfirst\s+\d+\s+innings|scorer|will there|^team\b|moneyline|spread|to score|kicking|extra points?|field goals? made/i.test(market);
}

/** "Total Passing Yards (incl. overtime)" → "Passing Yards". */
export function cleanMarket(market: string): string {
  return market
    .replace(/\s*\(incl\.?\s*overtime\)\s*/i, "")
    .replace(/^total\s+/i, "")
    .replace(/\s+milestones?\s*$/i, "")
    .trim();
}

export type MilestoneDraft = { athleteId: string; market: string; threshold: number; label: string };

/**
 * Main player lines only (over/under at a posted number, e.g. 24.5). Milestone ladders (18+) come back
 * separately and are never used as the line. Team, period and scorer markets are dropped.
 * Dedupe athlete + market.
 */
export function parsePropItems(data: unknown): { drafts: PropDraft[]; milestones: MilestoneDraft[]; total: number } {
  const d = asDict(data);
  const total = finiteNumber(d.count) ?? asList(d.items).length;
  const seen = new Set<string>();
  const drafts: PropDraft[] = [];
  const milestones: MilestoneDraft[] = [];
  const seenM = new Set<string>();
  for (const raw of asList(d.items)) {
    const it = asDict(raw);
    const rawMarket = str(asDict(it.type).name);
    const athleteId = athleteIdFromRef(asDict(it.athlete).$ref);
    if (!rawMarket || !athleteId) continue;
    if (isSideMarket(rawMarket)) continue;
    const cur = asDict(asDict(it.current).target);
    const display = str(cur.displayValue);
    const value = finiteNumber(cur.value);
    if (isMilestoneMarket(rawMarket)) {
      const thr = value ?? (display ? Number(display.replace(/\+$/, "")) : NaN);
      if (!Number.isFinite(thr) || thr <= 0) continue;
      const market = cleanMarket(rawMarket);
      const k = `${athleteId}:${market}:${thr}`;
      if (seenM.has(k)) continue;
      seenM.add(k);
      milestones.push({ athleteId, market, threshold: thr, label: `${thr}+` });
      continue;
    }
    const line = display ?? (value !== null ? String(value) : null);
    // A main line is a plain number. Anything shaped like a ladder rung ("18+") is not.
    if (!line || !/^\d+(\.\d+)?$/.test(line.trim())) continue;
    const market = cleanMarket(rawMarket);
    const openRaw = str(asDict(asDict(it.open).target).displayValue);
    const openLine = openRaw && /^\d+(\.\d+)?$/.test(openRaw.trim()) ? openRaw : null;
    const key = `${athleteId}:${market.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    drafts.push({ athleteId, market, line, openLine: openLine && openLine !== line ? openLine : null });
  }
  return { drafts, milestones, total };
}

export type FutureBook = { athleteId: string; odds: string; oddsNum: number };

export function parseMvpMarket(data: unknown): { market: string; provider: string; books: FutureBook[] } | null {
  const items = asList(asDict(data).items).map(asDict);
  const market = items.find((it) => /mvp/i.test(`${str(it.name) || ""} ${str(it.displayName) || ""}`));
  if (!market) return null;
  // DraftKings only: no DraftKings futures → no board (never a second book).
  const offer = asDict(asList(market.futures).find((f) => isDraftKings(asDict(f).provider)));
  const provider = str(asDict(offer.provider).name)?.replace(/^Draft\s*Kings$/i, "DraftKings") ?? null;
  if (!provider) return null;
  const books: FutureBook[] = [];
  const seen = new Set<string>();
  for (const raw of asList(offer.books)) {
    const b = asDict(raw);
    const athleteId = athleteIdFromRef(asDict(b.athlete).$ref);
    const odds = str(b.value);
    const oddsNum = americanNumber(odds);
    if (!athleteId || !odds || oddsNum === null || seen.has(athleteId)) continue;
    seen.add(athleteId);
    books.push({ athleteId, odds, oddsNum });
  }
  if (!books.length) return null;
  return {
    market: str(market.displayName) || str(market.name) || "MVP",
    provider,
    books: rankByImplied(books),
  };
}

const STAT_ORDER = [
  "passingYards",
  "passingTouchdowns",
  "interceptions",
  "rushingYards",
  "receivingYards",
  "receptions",
  "avgPoints",
  "pointsPerGame",
  "points",
  "avgRebounds",
  "rebounds",
  "avgAssists",
  "assists",
] as const;

const STAT_SHORT: Record<string, string> = {
  passingYards: "pass yds",
  passingTouchdowns: "pass TD",
  interceptions: "INT",
  rushingYards: "rush yds",
  receivingYards: "rec yds",
  receptions: "rec",
  avgPoints: "ppg",
  pointsPerGame: "ppg",
  points: "pts",
  avgRebounds: "rpg",
  rebounds: "reb",
  avgAssists: "apg",
  assists: "ast",
};

/** Up to three season figures ESPN actually sent. */
export function seasonStatLine(data: unknown): string {
  const splits = asDict(asDict(data).splits);
  const map = new Map<string, string>();
  for (const catRaw of asList(splits.categories)) {
    for (const stRaw of asList(asDict(catRaw).stats)) {
      const st = asDict(stRaw);
      const name = str(st.name);
      const value = str(st.displayValue);
      if (name && value && !map.has(name)) map.set(name, value);
    }
  }
  const bits: string[] = [];
  const used = new Set<string>();
  for (const key of STAT_ORDER) {
    if (!map.has(key) || used.has(STAT_SHORT[key]!)) continue;
    used.add(STAT_SHORT[key]!);
    bits.push(`${map.get(key)} ${STAT_SHORT[key]}`);
    if (bits.length >= 3) break;
  }
  return bits.join(" · ");
}

export function providerFromOddsList(data: unknown): { id: string; name: string } | null {
  const item = asDict(pickDk(asList(asDict(data).items)));
  const prov = asDict(item.provider);
  const id = str(prov.id);
  const name = str(prov.name) || str(prov.displayName);
  if (!id || !name) return null;
  return { id, name: name.replace(/^Draft\s*Kings$/i, "DraftKings") };
}

/** MVP row team: the abbreviation ESPN lists for that team id, or blank (name only) when unmatched. Pure. */
export function mvpTeam(teamId: string | null, teams: Record<string, string>): string {
  return (teamId && teams[teamId]) || "";
}

/** The player's ESPN team, only if it is one of the two teams in this game. Pure. */
export function propTeam(teamId: string | null, teams: Record<string, string>): string | null {
  return teamId && teams[teamId] ? teams[teamId] : null;
}
