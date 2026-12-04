import "server-only";
import { chatEnabled, redis } from "@/lib/chat";
import { getJson, getSlate } from "@/lib/espn";
import { LEAGUES, sportsDate } from "@/lib/slate";
import { defaultSeason, seasonGames } from "@/lib/teamData";
import { teamGames } from "@/lib/teamDataCore";
import alltime from "@/data/alltime.json";
import { milestoneItem, norm, rankItem, STATS, streakItems, teamItems, type ListRow, type MsItem } from "@/lib/milestonesCore";

/** Leagues with a free, reliable source for career totals and game logs (ESPN). MLB joins when its season starts. */
export const MS_LEAGUES = ["nba", "nhl", "nfl", "mlb"] as const;
const K = { day: (d: string) => `pj:ms2:${d}`, lock: "pj:ms:lock" };
const web = (sport: string, slug: string) => `https://site.web.api.espn.com/apis/common/v3/sports/${sport}/${slug}`;
const site = (sport: string, slug: string) => `https://site.api.espn.com/apis/site/v2/sports/${sport}/${slug}`;
const LISTS = (alltime as { fetchedAt: string; lists: Record<string, Record<string, { source: string; rows: ListRow[] }>> }).lists;
const SNAP = (alltime as { fetchedAt: string }).fetchedAt;

export type MsDay = { day: string; builtAt: string; leagues: string[]; skipped: string[]; games: number; players: number; items: MsItem[]; listsAt: string };

type D = Record<string, unknown>;
const asD = (v: unknown): D => (v && typeof v === "object" ? (v as D) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const toN = (s: unknown) => {
  const n = Number(String(s ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
};

async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      const k = i++;
      out[k] = await fn(items[k]);
    }
  }));
  return out;
}

/** Name/value pairs from one ESPN stat row; "made-attempted" pairs split into both names. */
function rowMap(names: unknown[], vals: unknown[]): Record<string, number> {
  const m: Record<string, number> = {};
  names.forEach((nm, i) => {
    const ns = String(nm).split("-"), vs = String(vals[i] ?? "").split("-");
    if (ns.length > 1 && vs.length === ns.length) ns.forEach((x, j) => { const v = toN(vs[j]); if (v !== null) m[x] = v; });
    else { const v = toN(vals[i]); if (v !== null) m[String(nm)] = v; }
  });
  if (m.threePointFieldGoalsMade !== undefined) m.threes = m.threePointFieldGoalsMade;
  if (m.avgThreePointFieldGoalsMade !== undefined) m.avgThrees = m.avgThreePointFieldGoalsMade;
  if (m.totalRebounds !== undefined) m.rebounds = m.totalRebounds;
  return m;
}

type Career = { totals: Record<string, number>; perGame: Record<string, number> };

function parseCareer(lg: string, d: D): Career | null {
  const cats = arr(d.categories).map(asD);
  const totals: Record<string, number> = {}, perGame: Record<string, number> = {};
  if (lg === "nba") {
    const t = cats.find((c) => c.name === "totals"), a = cats.find((c) => c.name === "averages");
    if (!t) return null;
    Object.assign(totals, rowMap(arr(t.names), arr(t.totals)));
    if (a) {
      const seasons = arr(a.statistics).map(asD);
      const cur = seasons[seasons.length - 1];
      const cm = rowMap(arr(a.names), arr(a.totals));
      const sm = cur ? rowMap(arr(a.names), arr(cur.stats)) : {};
      const src = (sm.gamesPlayed ?? 0) >= 3 ? sm : cm;
      for (const [k, v] of [["points", "avgPoints"], ["threes", "avgThrees"], ["rebounds", "avgRebounds"], ["assists", "avgAssists"], ["steals", "avgSteals"], ["blocks", "avgBlocks"]]) if (src[v] !== undefined) perGame[k] = src[v];
    }
  } else if (lg === "nhl") {
    const c = cats[0];
    if (!c) return null;
    const m = rowMap(arr(c.names), arr(c.totals));
    Object.assign(totals, m);
    if (m.games) for (const k of ["goals", "assists", "points"]) if (m[k] !== undefined) perGame[k] = m[k] / m.games;
  } else {
    for (const c of cats) {
      const m = rowMap(arr(c.names), arr(c.totals));
      for (const [k, v] of Object.entries(m)) if (k !== "gamesPlayed") totals[k] = v;
      if (m.gamesPlayed) for (const k of Object.keys(m)) if (k !== "gamesPlayed" && /Yards$|Touchdowns$|^receptions$/.test(k)) perGame[k] = m[k] / m.gamesPlayed;
    }
  }
  return { totals, perGame };
}

/** Current regular-season log, newest first. */
function parseLog(d: D): Record<string, number>[] {
  const names = arr(d.names);
  const when = asD(d.events);
  const st = arr(d.seasonTypes).map(asD).find((s) => /regular/i.test(String(s.displayName ?? "")));
  if (!st) return [];
  const rows = arr(st.categories).flatMap((c) => arr(asD(c).events)).map(asD);
  return rows
    .map((r) => ({ at: String(asD(when[String(r.eventId)]).gameDate ?? ""), v: rowMap(names, arr(r.stats)) }))
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((x) => x.v);
}

type Player = { id: string; name: string; pos: string };
const SKILL = new Set(["QB", "RB", "WR", "TE", "FB"]);

async function roster(lg: string, sport: string, slug: string, teamId: string): Promise<Player[]> {
  const d = asD(await getJson(`${site(sport, slug)}/teams/${teamId}/roster`).catch(() => null));
  const raw = arr(d.athletes).map(asD);
  const flat = raw.length && Array.isArray(raw[0].items) ? raw.flatMap((g) => (lg === "nfl" && g.position !== "offense" ? [] : arr(g.items).map(asD))) : raw;
  return flat
    .map((a) => ({ id: String(a.id ?? ""), name: String(a.displayName ?? a.fullName ?? ""), pos: String(asD(a.position).abbreviation ?? ""), out: arr(a.injuries).some((x) => /^out$|injured reserve/i.test(String(asD(x).status ?? ""))) }))
    .filter((p) => !p.out && p.id && p.name && (lg !== "nhl" || p.pos !== "G") && (lg !== "nfl" || SKILL.has(p.pos)));
}

export async function buildMilestones(day = sportsDate()): Promise<MsDay> {
  const slate = await getSlate();
  const skipped: string[] = [];
  const games = slate.games.filter((g) => (MS_LEAGUES as readonly string[]).includes(g.league) && g.state !== "post");
  const items: MsItem[] = [];
  let players = 0;
  for (const lg of MS_LEAGUES) {
    const lgGames = games.filter((g) => g.league === lg);
    if (!lgGames.length) continue;
    const L = LEAGUES.find((x) => x.id === lg)!;
    const defs = STATS[lg];
    if (!defs) { skipped.push(`${L.label}: no career source wired`); continue; }
    const sides = lgGames.flatMap((g) => [{ g, me: g.away, op: g.home }, { g, me: g.home, op: g.away }]);
    const rosters = await pool(sides, 6, (s) => roster(lg, L.sport, L.slug, s.me.id));
    const jobs = sides.flatMap((s, i) => rosters[i].map((p) => ({ ...s, p })));
    players += jobs.length;
    const reads = await pool(jobs, 12, async (j) => {
      const base = `${web(L.sport, L.slug)}/athletes/${j.p.id}`;
      const [st, lgR] = await Promise.allSettled([getJson(`${base}/stats`, 1), getJson(`${base}/gamelog`, 1)]);
      return { j, career: st.status === "fulfilled" ? parseCareer(lg, asD(st.value)) : null, log: lgR.status === "fulfilled" ? parseLog(asD(lgR.value)) : [] };
    });
    // Live career totals for active list names, so the all-time comparison uses today's numbers.
    const live = new Map<string, Map<string, number>>();
    for (const r of reads) for (const d of defs) if (d.list && r.career?.totals[d.stat] !== undefined) {
      if (!live.has(d.stat)) live.set(d.stat, new Map());
      live.get(d.stat)!.set(norm(r.j.p.name), r.career.totals[d.stat]);
    }
    for (const r of reads) {
      const { g, me, op, p } = r.j;
      const b = { league: lg, gameId: g.id, start: g.start, state: g.state, team: me.abbr, opp: op.abbr, player: p.name, athleteId: p.id };
      const src = `https://www.espn.com/${lg}/player/stats/_/id/${p.id}`;
      if (r.career) for (const d of defs) {
        const total = r.career.totals[d.stat];
        if (total === undefined || total <= 0) continue;
        const pg = r.career.perGame[d.stat] ?? null;
        const list = d.list ? LISTS[lg]?.[d.list] : undefined;
        const rk = list ? rankItem(b, d, total, pg, list.rows, live.get(d.stat) ?? new Map(), `${src} · ${list.source}`) : null;
        if (rk) items.push(rk);
        const ms = milestoneItem(b, d, total, pg, src);
        if (ms && !(rk && rk.away === ms.away)) items.push(ms);
      }
      if (r.log.length) items.push(...streakItems(b, r.log, `https://www.espn.com/${lg}/player/gamelog/_/id/${p.id}`));
    }
    // Team runs: ESPN's record streak; cover runs from stored closing spreads, only when no final is missing.
    const season = await defaultSeason(lg).catch(() => null);
    const all = season && chatEnabled() ? await seasonGames(lg, season).catch(() => []) : [];
    const recs = await pool(sides, 6, async (s) => {
      const t = asD(asD(await getJson(`${site(L.sport, L.slug)}/teams/${s.me.id}`, 1).catch(() => null)).team);
      const st = arr(asD(arr(asD(t.record).items)[0]).stats).map(asD);
      const v = (n: string) => toN(st.find((x) => x.name === n)?.value);
      return { streak: v("streak"), gp: v("gamesPlayed") };
    });
    sides.forEach((s, i) => {
      const tg = all.length ? teamGames(all, s.me.abbr).reverse() : [];
      const complete = recs[i].gp !== null && tg.length === recs[i].gp && tg.every((x) => x.sp != null);
      const covers = complete ? tg.map((x) => (x.pf - x.pa + x.sp! === 0 ? null : x.pf - x.pa + x.sp! > 0)) : null;
      items.push(...teamItems({ league: lg, gameId: s.g.id, start: s.g.start, state: s.g.state, team: s.me.abbr, opp: s.op.abbr, player: null, athleteId: null }, recs[i].streak, covers, `https://www.espn.com/${lg}/team/schedule/_/name/${s.me.abbr.toLowerCase()}`));
    });
  }
  const seen = new Set<string>();
  const uniq = items.filter((x) => (seen.has(x.key) ? false : (seen.add(x.key), true))).sort((a, b) => b.score - a.score);
  return { day, builtAt: new Date().toISOString(), leagues: [...new Set(games.map((g) => g.league))], skipped, games: new Set(games.map((g) => g.id)).size, players, items: uniq, listsAt: SNAP };
}

export async function runMilestones(force = false): Promise<{ ran: boolean; why?: string; items?: number; players?: number; preview?: MsDay }> {
  // No store (local dev): build and return it without saving.
  if (!chatEnabled()) return { ran: false, why: "no store", preview: await buildMilestones() };
  const day = sportsDate();
  if (!force) {
    const cur = await loadMilestones(day);
    if (cur && Date.now() - Date.parse(cur.builtAt) < 45 * 60_000) return { ran: false, why: "fresh" };
  }
  if ((await redis(["SET", K.lock, "1", "NX", "EX", 280])) !== "OK") return { ran: false, why: "busy" };
  try {
    const out = await buildMilestones(day);
    await redis(["SET", K.day(day), JSON.stringify(out), "EX", 3 * 86400]);
    return { ran: true, items: out.items.length, players: out.players };
  } finally {
    await redis(["DEL", K.lock]).catch(() => {});
  }
}

export async function loadMilestones(day = sportsDate()): Promise<MsDay | null> {
  if (!chatEnabled()) return null;
  const raw = (await redis(["GET", K.day(day)]).catch(() => null)) as string | null;
  try {
    return raw ? (JSON.parse(raw) as MsDay) : null;
  } catch {
    return null;
  }
}

