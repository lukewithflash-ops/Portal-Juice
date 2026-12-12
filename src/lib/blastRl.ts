import "server-only";
/**
 * RLCS from BLAST.tv's public match JSON (the site's own frontend data: undocumented, best-effort), with
 * Polymarket tag 102756 as the fallback list. Series score plus per-game goals. No goal-by-goal feed exists,
 * so nothing here invents in-game events.
 */
import { polyEvents, POLY_TAG, sameSide, type PolyEvent } from "@/lib/polyCombat";

/** Known tournament slugs, newest first. BLAST has no list endpoint; add the next event here. */
export const RLCS_SLUGS = ["rlcs-club-championship-kick-off-2027"];

export type RlGame = {
  n: number;
  arena: string;
  a: number;
  b: number;
  start: string | null;
  end: string | null;
  /** Started but not ended: the game in progress. */
  live: boolean;
  /** Per-player rows for this game, only when BLAST sends them (it does not today). */
  players: RlPlayerStats | null;
};
/** A rostered player (BLAST /teams/{id}/players, role "player"). Roster only: no stats. */
export type RlPlayer = { id: string; name: string; nation: string | null };
/** Series totals for one player, only when BLAST's match JSON carries per-player stat rows. Fields it omits stay null. */
export type RlPlayerStat = { name: string; score: number | null; goals: number | null; assists: number | null; saves: number | null; shots: number | null; demos: number | null; mvp: number | null };
export type RlPlayerStats = { A: RlPlayerStat[]; B: RlPlayerStat[] };
/** Everything the live view needs, JSON-safe, so /api/rlcs/[id] can feed the client poller. */
export type RlLive = {
  id: string;
  state: "pre" | "in" | "post";
  start: string;
  bestOf: number;
  scoreA: number;
  scoreB: number;
  blue: "A" | "B";
  games: RlGame[];
  roster: { A: RlPlayer[]; B: RlPlayer[] };
  playerStats: RlPlayerStats | null;
  fetchedAt: number;
};
export type RlTeam = { id: string; name: string; short: string; nation: string | null; logo: string | null; color: string | null };
export type RlMatch = {
  id: string;
  name: string;
  start: string;
  bestOf: number;
  teamA: RlTeam;
  teamB: RlTeam;
  scoreA: number;
  scoreB: number;
  games: RlGame[];
  state: "pre" | "in" | "post";
  tournament: string;
  stage: string | null;
  location: string | null;
  stream: string | null;
  /** Which BLAST team is blue (left) in the arena view. */
  blue: "A" | "B";
  roster: { A: RlPlayer[]; B: RlPlayer[] };
  playerStats: RlPlayerStats | null;
  source: "blast" | "polymarket";
  polyId: string | null;
};

type Dict = Record<string, unknown>;
const asDict = (v: unknown): Dict => (v && typeof v === "object" ? (v as Dict) : {});
const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const int = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : Number.parseInt(String(v ?? ""), 10) || 0);

/** "EuroStadium_Dusk_P" to "EuroStadium (Dusk)". */
export function arenaName(raw: string | null): string {
  if (!raw) return "Arena";
  const parts = raw.replace(/_P$/i, "").split("_").filter(Boolean);
  const base = (parts[0] ?? "Arena").replace(/([a-z])([A-Z])/g, "$1 $2");
  return parts.length > 1 ? base + " (" + parts.slice(1).join(" ") + ")" : base;
}

/** BLAST's frontend rule: post once a side clinched or all games played; live once started; else pre. */
export function rlState(start: string, bestOf: number, a: number, b: number, played: number, now = Date.now()): "pre" | "in" | "post" {
  const need = Math.floor(bestOf / 2) + 1;
  if (a >= need || b >= need || played >= bestOf) return "post";
  if (played > 0 || Date.parse(start) <= now) return Date.parse(start) < now - 6 * 3600_000 && played === 0 ? "pre" : "in";
  return "pre";
}

function team(raw: unknown): RlTeam {
  const t = asDict(raw);
  return { id: str(t.id) ?? "", name: str(t.name) ?? "TBD", short: (str(t.shortName) ?? str(t.name) ?? "TBD").toUpperCase().slice(0, 8), nation: str(t.nationality), logo: null, color: null };
}

/**
 * Per-player rows for ONE game, only if BLAST ever puts them on a map ("players" / "playerStats" with a name plus
 * score, goals, assists, saves, shots, demos, mvp). As of Dec 12 2026 the public detailed JSON has none (checked
 * /matches/{id}/detailed, plus maps/players/stats/rounds/boxscore routes: 404 or 401), and Octane.gg's public API
 * is offline, so this returns null and the UI shows the real roster with blank stats. Never invents numbers.
 */
export function parseGamePlayers(g: Dict, a: RlTeam, b: RlTeam): RlPlayerStats | null {
  const out: RlPlayerStats = { A: [], B: [] };
  for (const row of asList(g.players ?? g.playerStats).map(asDict)) {
    const p = asDict(row.player);
    const name = str(row.nickname) ?? str(row.name) ?? str(p.nickname) ?? str(p.name);
    const tid = str(row.teamId) ?? str(asDict(row.team).id);
    const side = tid && tid === a.id ? "A" : tid && tid === b.id ? "B" : null;
    if (!name || !side) continue;
    const st: RlPlayerStat = { name, score: num(row.score), goals: num(row.goals), assists: num(row.assists), saves: num(row.saves), shots: num(row.shots), demos: num(row.demos), mvp: num(row.mvp) ?? (row.isMvp === true ? 1 : null) };
    out[side].push(st);
  }
  return out.A.length || out.B.length ? out : null;
}

/** Series totals: per-game rows summed by player name (a cell stays null if no game had a number for it). */
export function sumPlayerStats(games: RlGame[]): RlPlayerStats | null {
  const out: RlPlayerStats = { A: [], B: [] };
  for (const g of games)
    for (const side of ["A", "B"] as const)
      for (const row of g.players?.[side] ?? []) {
        const cur = out[side].find((x) => x.name === row.name) ?? out[side][out[side].push({ name: row.name, score: null, goals: null, assists: null, saves: null, shots: null, demos: null, mvp: null }) - 1];
        for (const k of ["score", "goals", "assists", "saves", "shots", "demos", "mvp"] as const) if (row[k] != null) cur[k] = (cur[k] ?? 0) + (row[k] as number);
      }
  return out.A.length || out.B.length ? out : null;
}

export function parseBlastMatch(raw: unknown, now = Date.now()): RlMatch | null {
  const m = asDict(raw);
  const id = str(m.id);
  const start = str(m.scheduledAt);
  if (!id || !start) return null;
  const bestOf = int(String(m.type ?? "BO5").replace(/\D/g, "")) || 5;
  const teamA = team(m.teamA);
  const teamB = team(m.teamB);
  const games: RlGame[] = asList(m.maps).map(asDict).map((g, i) => ({ n: i + 1, arena: arenaName(str(g.name)), a: int(g.teamAScore), b: int(g.teamBScore), start: str(g.startedAt), end: str(g.endedAt), live: !!str(g.startedAt) && !str(g.endedAt), players: parseGamePlayers(g, teamA, teamB) }));
  const scoreA = int(m.teamAScore);
  const scoreB = int(m.teamBScore);
  const played = games.filter((g) => g.end).length;
  const meta = asDict(m.metadata);
  const tour = asDict(m.tournament);
  return {
    id,
    name: str(m.name) ?? "Match",
    start,
    bestOf,
    teamA,
    teamB,
    scoreA,
    scoreB,
    games,
    state: rlState(start, bestOf, scoreA, scoreB, Math.max(played, scoreA + scoreB), now),
    tournament: str(tour.name) ?? "RLCS",
    stage: str(asDict(m.stage).name),
    location: str(tour.location),
    stream: str(meta.externalStreamUrl),
    blue: str(meta.teamOrangeTeamId) && str(meta.teamOrangeTeamId) === teamA.id ? "B" : "A",
    roster: { A: [], B: [] },
    playerStats: sumPlayerStats(games),
    source: "blast",
    polyId: null,
  };
}

const memo = new Map<string, { at: number; p: Promise<unknown> }>();
function getCached(url: string, ttl = 20_000): Promise<unknown> {
  const hit = memo.get(url);
  if (hit && Date.now() - hit.at < ttl) return hit.p;
  const p = fetch(url, { headers: { accept: "application/json", "user-agent": "PortalJuice/1.0" }, signal: AbortSignal.timeout(8_000), ...(ttl <= 10_000 ? { cache: "no-store" as const } : { next: { revalidate: 20 } }) }).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  });
  memo.set(url, { at: Date.now(), p });
  p.catch(() => memo.delete(url));
  return p;
}

/** Last good list, so a BLAST timeout shows slightly old data instead of nothing. */
let lastGood: { at: number; rows: RlMatch[] } | null = null;

/** Polymarket RL event to a match, when BLAST has nothing. Series score from a closed event's "x|4-2|Bo7". */
export function polyRlMatch(e: PolyEvent, now = Date.now()): RlMatch | null {
  if (e.teams.length < 2 || !e.start) return null;
  const bo = Number(e.title.match(/BO(\d)/i)?.[1] ?? e.score?.match(/Bo(\d)/i)?.[1] ?? 5);
  const sc = e.score?.split("|").find((x) => /^\d+-\d+$/.test(x));
  const [a, b] = sc ? sc.split("-").map(Number) : [0, 0];
  const t = (x: PolyEvent["teams"][number]): RlTeam => ({ id: x.abbr || x.name, name: x.name, short: (x.abbr || x.name).toUpperCase().slice(0, 8), nation: null, logo: x.logo, color: x.color });
  const stage = e.title.split(" - ").slice(1).join(" - ") || null;
  return {
    id: "pm-" + e.id,
    name: stage ?? "Match",
    start: e.start,
    bestOf: bo,
    teamA: t(e.teams[0]),
    teamB: t(e.teams[1]),
    scoreA: a,
    scoreB: b,
    games: [],
    state: e.closed ? "post" : rlState(e.start, bo, a, b, a + b, now),
    tournament: e.league ?? "RLCS",
    stage,
    location: null,
    stream: null,
    blue: "A",
    roster: { A: [], B: [] },
    playerStats: null,
    source: "polymarket",
    polyId: e.id,
  };
}

async function polyRl(): Promise<PolyEvent[]> {
  const [open, done] = await Promise.all([polyEvents(POLY_TAG.rl, false), polyEvents(POLY_TAG.rl, true, 20)]);
  return [...open, ...done];
}

/** Logos and colors from Polymarket's team list onto BLAST teams, by loose name match. */
function dress(rows: RlMatch[], poly: PolyEvent[]) {
  const pool = poly.flatMap((e) => e.teams);
  for (const m of rows)
    for (const t of [m.teamA, m.teamB]) {
      const hit = pool.find((p) => sameSide(p.name, t.name) && p.logo);
      if (hit) {
        t.logo = t.logo ?? hit.logo;
        t.color = t.color ?? hit.color;
      }
    }
}

/** Every RLCS match BLAST lists for the known slugs; Polymarket's RL events if BLAST is down or moved. */
export async function rlMatches(now = Date.now()): Promise<RlMatch[]> {
  const poly = await polyRl().catch(() => [] as PolyEvent[]);
  const boards = await Promise.allSettled(RLCS_SLUGS.map((s) => getCached("https://api.blast.tv/v2/games/rl/tournaments/" + s + "/matches")));
  let rows = boards.flatMap((b) => (b.status === "fulfilled" ? asList(b.value).map((x) => parseBlastMatch(x, now)).filter((m): m is RlMatch => !!m) : []));
  if (rows.length) lastGood = { at: now, rows };
  else if (lastGood && now - lastGood.at < 30 * 60_000) rows = lastGood.rows;
  if (!rows.length) rows = poly.map((e) => polyRlMatch(e, now)).filter((m): m is RlMatch => !!m);
  dress(rows, poly);
  return rows;
}

/** The three rostered players (role "player", not retired) from BLAST's public team endpoint. Cached 10 min. */
export async function rlRoster(teamId: string): Promise<RlPlayer[]> {
  if (!/^[0-9a-f-]{36}$/i.test(teamId)) return [];
  const raw = await getCached("https://api.blast.tv/v2/teams/" + teamId + "/players", 600_000).catch(() => []);
  return asList(raw)
    .map(asDict)
    .filter((p) => p.role === "player" && p.isRetired !== true && str(p.nickname))
    .slice(0, 3)
    .map((p) => ({ id: str(p.id) ?? "", name: str(p.nickname) ?? "", nation: str(p.nationality) }));
}

export function rlLive(m: RlMatch, now = Date.now()): RlLive {
  return { id: m.id, state: m.state, start: m.start, bestOf: m.bestOf, scoreA: m.scoreA, scoreB: m.scoreB, blue: m.blue, games: m.games, roster: m.roster, playerStats: m.playerStats, fetchedAt: now };
}

/** One match: BLAST detail (fresh scores) or a Polymarket-only fallback ("pm-<eventId>"). */
export async function rlMatch(id: string): Promise<RlMatch | null> {
  if (id.startsWith("pm-")) {
    const poly = await polyRl().catch(() => [] as PolyEvent[]);
    const e = poly.find((x) => "pm-" + x.id === id);
    return e ? polyRlMatch(e) : null;
  }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const raw = await getCached("https://api.blast.tv/v2/matches/" + id + "/detailed", 10_000).catch(() => null);
  const m = raw ? parseBlastMatch(raw) : (await rlMatches()).find((x) => x.id === id) ?? null;
  if (m) {
    const [poly, ra, rb] = await Promise.all([polyRl().catch(() => []), rlRoster(m.teamA.id), rlRoster(m.teamB.id)]);
    dress([m], poly);
    m.roster = { A: ra, B: rb };
  }
  return m;
}
