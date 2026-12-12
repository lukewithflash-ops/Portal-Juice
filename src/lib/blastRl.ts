import "server-only";
/**
 * RLCS from BLAST.tv's public match JSON (the site's own frontend data: undocumented, best-effort), with
 * Polymarket tag 102756 as the fallback list. Series score, per-game goals, and real per-game player box scores
 * (rocketleague.blast.tv series data). No goal-by-goal feed exists, so nothing here invents in-game events.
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
  /** Per-player box score for this game (BLAST series-page data), null until BLAST has it. */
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

/**
 * Real per-game player box scores (score, goals, assists, saves, shots, demos) from BLAST.tv's own series page
 * data (rocketleague.blast.tv/tournaments/{slug}/series/{id}, the Remix ".data" loader for that route; it is
 * built from the official replays, map.ballchasingId). Undocumented, so: short timeout, in-memory cache, null on
 * any failure. MVP is Rocket League's own rule applied to those real numbers: the top score on the game's winning
 * team. Nothing is estimated.
 */
const SERIES_ROUTE = "sites/rl/routes/tournaments.$tournamentId_.series_.$seriesId.($teams)";

/** Minimal turbo-stream (Remix single-fetch) decoder: line 1 is a flat array, "P<n>:" lines resolve promises. */
export function decodeTurbo(raw: string): unknown {
  const lines = raw.split("\n").filter(Boolean);
  if (!lines.length) return null;
  const arr: unknown[] = JSON.parse(lines[0]);
  const proms = new Map<number, number | { ref: number }>();
  for (const l of lines.slice(1)) {
    const m = /^P(\d+):([\s\S]*)$/.exec(l);
    if (!m) continue;
    const v: unknown = JSON.parse(m[2]);
    if (Array.isArray(v)) {
      proms.set(Number(m[1]), arr.length);
      arr.push(...v);
    } else if (typeof v === "number") proms.set(Number(m[1]), { ref: v });
  }
  const memo = new Map<number, unknown>();
  const h = (i: number, depth = 0): unknown => {
    if (i < 0 || depth > 200) return null;
    if (memo.has(i)) return memo.get(i);
    const v = arr[i];
    if (Array.isArray(v)) {
      if (typeof v[0] === "string" && /^[A-Z]$/.test(v[0])) {
        if (v[0] === "P") {
          const p = proms.get(Number(v[1]));
          const r = p == null ? null : typeof p === "number" ? h(p, depth + 1) : h(p.ref, depth + 1);
          memo.set(i, r);
          return r;
        }
        return v[0] === "D" ? v[1] : null;
      }
      const o: unknown[] = [];
      memo.set(i, o);
      for (const x of v) o.push(typeof x === "number" ? h(x, depth + 1) : null);
      return o;
    }
    if (v && typeof v === "object") {
      const o: Dict = {};
      memo.set(i, o);
      for (const [k, vi] of Object.entries(v as Record<string, number>)) {
        const key = arr[Number(k.slice(1))];
        if (typeof key === "string") o[key] = h(vi, depth + 1);
      }
      return o;
    }
    return v;
  };
  return h(0);
}

type BoxRow = { teamId: string | null; st: RlPlayerStat };
function boxRow(raw: unknown): BoxRow | null {
  const r = asDict(raw);
  const name = str(r.playerName);
  if (!name) return null;
  return { teamId: str(r.teamId), st: { name, score: num(r.score), goals: num(r.goals), assists: num(r.assists), saves: num(r.saves), shots: num(r.shots), demos: num(r.demosInflicted), mvp: null } };
}
function bySide(rows: BoxRow[], a: string, b: string): RlPlayerStats | null {
  const out: RlPlayerStats = { A: [], B: [] };
  for (const r of rows) if (r.teamId === a) out.A.push(r.st);
    else if (r.teamId === b) out.B.push(r.st);
  return out.A.length || out.B.length ? out : null;
}

const boxMemo = new Map<string, { at: number; ttl: number; p: Promise<{ maps: Map<string, BoxRow[]>; summary: BoxRow[] } | null> }>();
/** BLAST box scores for one series, keyed by BLAST map id, plus series totals. Cached 20 s live, 10 min once final. */
export function rlBoxScores(id: string, slug: string | null, final: boolean): Promise<{ maps: Map<string, BoxRow[]>; summary: BoxRow[] } | null> {
  const hit = boxMemo.get(id);
  if (hit && Date.now() - hit.at < hit.ttl) return hit.p;
  const url = "https://rocketleague.blast.tv/tournaments/" + encodeURIComponent(slug ?? "x") + "/series/" + id + ".data?_routes=" + encodeURIComponent(SERIES_ROUTE);
  const p = fetch(url, { headers: { accept: "*/*", "user-agent": "Mozilla/5.0 (compatible; PortalJuice/1.0; +https://portaljuice.app)" }, signal: AbortSignal.timeout(7_000), cache: "no-store" })
    .then(async (r) => {
      if (!r.ok) return null;
      const root = asDict(decodeTurbo(await r.text()));
      const stats = asDict(asDict(asDict(root[SERIES_ROUTE]).data).statsPromise);
      const maps = new Map<string, BoxRow[]>();
      for (const m of asList(stats.maps).map(asDict)) {
        const mid = str(m.id);
        const rows = asList(m.players).map(boxRow).filter((x): x is BoxRow => !!x);
        if (mid && rows.length) maps.set(mid, rows);
      }
      const summary = asList(stats.summary).map(boxRow).filter((x): x is BoxRow => !!x);
      return maps.size || summary.length ? { maps, summary } : null;
    })
    .catch(() => null);
  boxMemo.set(id, { at: Date.now(), ttl: final ? 600_000 : 20_000, p });
  if (boxMemo.size > 200) boxMemo.delete(boxMemo.keys().next().value as string);
  return p;
}

/** Puts real box scores on each game (by BLAST map id) and the series totals (BLAST's own summary, plus MVP counts). */
export async function attachBoxScores(m: RlMatch, raw: unknown): Promise<void> {
  const d = asDict(raw);
  const box = await rlBoxScores(m.id, str(asDict(d.tournament).id), m.state === "post");
  if (!box) return;
  const ids = asList(d.maps).map((x) => str(asDict(x).id));
  const mvps = new Map<string, number>();
  m.games.forEach((g, i) => {
    const rows = ids[i] ? box.maps.get(ids[i] as string) : undefined;
    const ps = rows ? bySide(rows, m.teamA.id, m.teamB.id) : null;
    if (!ps) return;
    // Rocket League MVP: top score on the winning team of a finished game.
    const win = g.end ? (g.a > g.b ? ps.A : g.b > g.a ? ps.B : null) : null;
    const top = win?.length ? [...win].sort((x, y) => (y.score ?? -1) - (x.score ?? -1))[0] : null;
    for (const r of [...ps.A, ...ps.B]) {
      r.mvp = g.end ? (r === top ? 1 : 0) : null;
      if (r.mvp) mvps.set(r.name, (mvps.get(r.name) ?? 0) + 1);
    }
    g.players = ps;
  });
  const sum = bySide(box.summary, m.teamA.id, m.teamB.id) ?? sumPlayerStats(m.games);
  if (sum) for (const r of [...sum.A, ...sum.B]) r.mvp = m.games.some((g) => g.players && g.end) ? mvps.get(r.name) ?? 0 : null;
  m.playerStats = sum;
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
    const [poly, ra, rb] = await Promise.all([polyRl().catch(() => []), rlRoster(m.teamA.id), rlRoster(m.teamB.id), raw ? attachBoxScores(m, raw).catch(() => undefined) : undefined]);
    dress([m], poly);
    m.roster = { A: ra, B: rb };
  }
  return m;
}
