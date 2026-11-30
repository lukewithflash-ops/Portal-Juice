import "server-only";
import { unstable_cache } from "next/cache";
import { allTeamStats, lgById } from "@/lib/askData";
import { edgeCheck, noVig, parseAmerican } from "@/lib/edge";
import { chooseLean } from "@/lib/gameLean";
import { getJson, getSlate } from "@/lib/espn";
import { gameRoute } from "@/lib/gameRoute";
import { researchGame, resolveLeague } from "@/lib/research";
import { sportsDate } from "@/lib/slate";
import {
  DASH,
  americanStr,
  dash,
  formStr,
  lineMove,
  pct,
  playerAngle,
  restStr,
  splitStr,
  spreadFor,
  starterLine,
  statEdge,
  type DefBetter,
  type SideId,
} from "@/lib/cheatSheetFormat";
import type { GameResearch, Ranked } from "@/lib/breakdown";
import { SHEET_LEAGUES, sheetLeague, type SheetPayload, type SheetRow, type SheetSide, type SheetStat, type SheetPlayer, type SheetStarter, type SheetTeaser } from "@/lib/cheatSheetShared";

export { SHEET_LEAGUES, sheetLeague };
export type { SheetPayload, SheetRow, SheetSide, SheetStat, SheetPlayer, SheetStarter, SheetTeaser };

const CORE = new Set(["nfl", "nba", "mlb", "nhl", "ncaaf"]);

type DefKey = { key: string; side: "team" | "opponent"; name: string; label: string; better: DefBetter; aliases?: string[] };

const DEF_KEYS: Record<string, DefKey[]> = {
  football: [
    { key: "ptsAllowed", side: "opponent", name: "totalPointsPerGame", label: "Pts allowed/g", better: "low", aliases: ["avgPoints", "pointsPerGame"] },
    { key: "ydsAllowed", side: "opponent", name: "yardsPerGame", label: "Yds allowed/g", better: "low" },
    { key: "passYds", side: "opponent", name: "netPassingYardsPerGame", label: "Pass yds allowed/g", better: "low", aliases: ["passingYardsPerGame"] },
    { key: "rushYds", side: "opponent", name: "rushingYardsPerGame", label: "Rush yds allowed/g", better: "low" },
  ],
  basketball: [
    { key: "ptsAllowed", side: "opponent", name: "avgPoints", label: "Opp pts/g", better: "low", aliases: ["pointsPerGame", "totalPointsPerGame"] },
    { key: "oppFg", side: "opponent", name: "fieldGoalPct", label: "Opp FG%", better: "low" },
    { key: "opp3p", side: "opponent", name: "threePointFieldGoalPct", label: "Opp 3P%", better: "low" },
    { key: "pace", side: "team", name: "pace", label: "Pace", better: "high", aliases: ["possessionsPerGame", "avgPossessions", "possessions"] },
  ],
  hockey: [
    { key: "gaa", side: "team", name: "avgGoalsAgainst", label: "Goals against/g", better: "low", aliases: ["goalsAgainstPerGame", "goalsAgainst"] },
    { key: "savePct", side: "team", name: "savePct", label: "Save %", better: "high" },
    { key: "pk", side: "team", name: "penaltyKillPct", label: "PK%", better: "high" },
  ],
  baseball: [
    { key: "era", side: "team", name: "ERA", label: "Team ERA", better: "low" },
    { key: "whip", side: "team", name: "WHIP", label: "Team WHIP", better: "low" },
  ],
};

type StatCell = { side: "team" | "opponent"; name: string; value: number; display: string };
type TeamStatRow = { id: string; stats: StatCell[] };

type DefMap = Map<string, { key: string; label: string; better: DefBetter; value: number; display: string; rank: number; of: number }[]>;

function cell(row: TeamStatRow, k: DefKey): StatCell | null {
  const names = [k.name, ...(k.aliases ?? [])];
  return row.stats.find((s) => s.side === k.side && names.includes(s.name)) ?? null;
}

async function leagueDefense(leagueId: string): Promise<DefMap> {
  const out: DefMap = new Map();
  const lg = lgById(leagueId);
  if (!lg) return out;
  const keys = DEF_KEYS[lg.sport];
  if (!keys) return out;
  try {
    const { rows } = await allTeamStats(lg);
    if (!rows.length) return out;
    const typed = rows as TeamStatRow[];
    for (const k of keys) {
      const vals = typed
        .map((r) => {
          const c = cell(r, k);
          return c ? { id: r.id, value: c.value, display: c.display } : null;
        })
        .filter((x): x is { id: string; value: number; display: string } => !!x);
      if (!vals.length) continue;
      for (const v of vals) {
        const rank = 1 + vals.filter((x) => (k.better === "low" ? x.value < v.value : x.value > v.value)).length;
        const list = out.get(v.id) ?? [];
        list.push({ key: k.key, label: k.label, better: k.better, value: v.value, display: v.display, rank, of: vals.length });
        out.set(v.id, list);
      }
    }
  } catch {
    /* ESPN had no table; rows stay empty and the sheet shows — */
  }
  return out;
}

function fmtDef(row: { display: string; rank: number; of: number } | undefined): string {
  if (!row) return DASH;
  return `${row.display} (${row.rank} of ${row.of})`;
}

function fallbackPts(team: GameResearch["home"] | undefined, def: DefMap, id: string): { key: string; label: string; better: DefBetter; value: number; display: string; rank: number; of: number } | undefined {
  const hit = def.get(id)?.find((s) => s.key === "ptsAllowed");
  if (hit) return hit;
  const papg = team?.papg as Ranked | null | undefined;
  if (!papg) return undefined;
  return { key: "ptsAllowed", label: "Pts allowed/g", better: "low", display: String(papg.value), rank: papg.rank, of: papg.of, value: papg.value };
}

function defenseRows(g: GameResearch, def: DefMap, sport: string): SheetStat[] {
  const keys = DEF_KEYS[sport] ?? [];
  const rows: SheetStat[] = [];
  for (const k of keys) {
    let h = def.get(g.home.id)?.find((s) => s.key === k.key);
    let a = def.get(g.away.id)?.find((s) => s.key === k.key);
    if (k.key === "ptsAllowed") {
      h = fallbackPts(g.home, def, g.home.id) ?? h;
      a = fallbackPts(g.away, def, g.away.id) ?? a;
    }
    if (k.key === "passYds" && !h && g.home.passAllowed) {
      const p = g.home.passAllowed;
      h = { key: k.key, label: k.label, better: k.better, value: p.value, display: String(p.value), rank: p.rank, of: p.of };
    }
    if (k.key === "passYds" && !a && g.away.passAllowed) {
      const p = g.away.passAllowed;
      a = { key: k.key, label: k.label, better: k.better, value: p.value, display: String(p.value), rank: p.rank, of: p.of };
    }
    if (k.key === "rushYds" && !h && g.home.rushAllowed) {
      const p = g.home.rushAllowed;
      h = { key: k.key, label: k.label, better: k.better, value: p.value, display: String(p.value), rank: p.rank, of: p.of };
    }
    if (k.key === "rushYds" && !a && g.away.rushAllowed) {
      const p = g.away.rushAllowed;
      a = { key: k.key, label: k.label, better: k.better, value: p.value, display: String(p.value), rank: p.rank, of: p.of };
    }
    rows.push({
      key: k.key,
      label: k.label,
      home: fmtDef(h),
      away: fmtDef(a),
      edge: statEdge(h?.value, a?.value, k.better),
    });
  }
  return rows;
}

function injuryOf(name: string, list: { name: string; status: string }[]): string {
  const hit = list.find((i) => i.name.toLowerCase() === name.toLowerCase());
  return hit?.status ?? DASH;
}

function playersOf(g: GameResearch, defense: SheetStat[]): SheetPlayer[] {
  const defs = defense.map((d) => {
    const hr = /\((\d+) of (\d+)\)/.exec(d.home);
    const ar = /\((\d+) of (\d+)\)/.exec(d.away);
    return {
      key: d.key,
      label: d.label,
      homeRank: hr ? Number(hr[1]) : null,
      awayRank: ar ? Number(ar[1]) : null,
      of: hr ? Number(hr[2]) : ar ? Number(ar[2]) : null,
      better: ("low") as DefBetter,
    };
  });
  const inj = [...g.home.injuries, ...g.away.injuries];
  const out: SheetPlayer[] = [];
  for (const l of g.leaders ?? []) {
    const team: SideId | null = l.team === g.home.abbr ? "home" : l.team === g.away.abbr ? "away" : null;
    if (!team) continue;
    const opp = team === "home" ? g.away.abbr : g.home.abbr;
    const angle = playerAngle({ name: l.name, team, category: l.category ?? null }, defs, opp);
    if (out.some((p) => p.name === l.name && p.team === team)) continue;
    out.push({
      name: l.name,
      team,
      teamAbbr: l.team,
      category: dash(l.category),
      season: dash(l.line),
      last5: DASH,
      injury: injuryOf(l.name, inj),
      angle: angle ?? DASH,
    });
  }
  return out.slice(0, 8);
}

function sideOf(team: GameResearch["home"], start: string): SheetSide {
  const last = team.form.find((g) => g.date)?.date ?? null;
  return {
    id: team.id,
    abbr: team.abbr,
    name: team.name,
    logo: team.logo ?? null,
    record: dash(team.record),
    form: formStr(team.form),
    homeSplit: splitStr(team.form, true),
    roadSplit: splitStr(team.form, false),
    rest: restStr(last, start),
    ats: dash(team.ats),
    ou: DASH,
    injuries: team.injuries,
  };
}

function mlText(n: number | string | null | undefined): string | null {
  if (n == null || n === "") return null;
  if (typeof n === "number") return Number.isFinite(n) ? String(n) : null;
  const p = parseAmerican(n);
  return p == null ? null : String(p);
}

function toRow(g: GameResearch, def: DefMap, sport: string, price?: { spreadHome: number | null; total: number | null; homeMl: string | number | null; awayMl: string | number | null; spreadHomeOpen: number | null; totalOpen: number | null }): SheetRow {
  const spreadHome = price?.spreadHome ?? g.odds?.spreadHome ?? null;
  const total = price?.total ?? g.odds?.total ?? null;
  const spreadOpen = price?.spreadHomeOpen ?? g.odds?.spreadHomeOpen ?? null;
  const totalOpen = price?.totalOpen ?? g.odds?.totalOpen ?? null;
  const homeMl = mlText(price?.homeMl ?? g.odds?.homeMl ?? null);
  const awayMl = mlText(price?.awayMl ?? g.odds?.awayMl ?? null);
  const nv = noVig(homeMl, awayMl);
  const model = g.projection ? edgeCheck(g.projection, { homeMl, awayMl }, { home: g.home.abbr, away: g.away.abbr }) : null;
  const defense = defenseRows(g, def, sport);
  return {
    league: g.league,
    id: g.id,
    start: g.start,
    state: g.state,
    label: g.label,
    href: gameRoute(g.league, g.id),
    series: dash(g.series),
    spread: spreadFor(g.home.abbr, g.away.abbr, spreadHome),
    spreadMove: lineMove(spreadHome, spreadOpen),
    total: total == null ? DASH : `O/U ${total}`,
    totalMove: total == null ? DASH : lineMove(total, totalOpen, "O/U "),
    homeMl: americanStr(homeMl),
    awayMl: americanStr(awayMl),
    noVigHome: nv ? pct(nv.home, 1) : DASH,
    noVigAway: nv ? pct(nv.away, 1) : DASH,
    edge: model?.lean ? model.text : DASH,
    edgeFlag: !!model?.lean,
    home: sideOf(g.home, g.start),
    away: sideOf(g.away, g.start),
    defense,
    players: playersOf(g, defense),
    starters: g.pitchers ? { home: starterLine(g.pitchers.home), away: starterLine(g.pitchers.away) } : null,
    whyLean: (() => { const lean = chooseLean(g); return lean.kind === "lean" ? lean.why : null; })(),
  };
}

type Dict = Record<string, unknown>;
const asDict = (v: unknown): Dict => (v && typeof v === "object" ? (v as Dict) : {});
const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

type Seed = { id: string; start: string; state: string; label?: string };

async function extraSeeds(leagueId: string, day: string): Promise<Seed[]> {
  const league = resolveLeague(leagueId);
  if (!league) return [];
  const url = `https://site.api.espn.com/apis/site/v2/sports/${league.sport}/${league.slug}/scoreboard?dates=${day}&limit=200`;
  try {
    const data = asDict(await getJson(url));
    const events = asList(data.events).map(asDict);
    return events
      .map((e) => {
        const id = str(e.id);
        if (!id) return null;
        const comp = asDict(asList(e.competitions)[0]);
        const status = asDict(asDict(comp.status ?? asDict(e.status).type).type ?? asDict(e.status).type);
        const state = str(status.state) ?? "pre";
        return { id, start: str(comp.date) ?? str(e.date) ?? "", state: state === "in" || state === "post" ? state : "pre" };
      })
      .filter((x): x is Seed => !!x);
  } catch {
    return [];
  }
}

async function mapPool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  const worker = async () => {
    while (i < items.length) {
      const k = i++;
      out[k] = await fn(items[k]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, () => worker()));
  return out;
}

const cachedGame = (leagueId: string, id: string) =>
  unstable_cache(() => researchGame(leagueId, id), ["pj-sheet-game", leagueId, id], { revalidate: 120 })();

async function buildSheet(leagueId: string): Promise<SheetPayload> {
  const meta = sheetLeague(leagueId);
  if (!meta) return { league: leagueId, label: leagueId.toUpperCase(), updated: new Date().toISOString(), games: [] };
  const day = sportsDate();
  const sport = lgById(leagueId)?.sport ?? "";
  const [def, seeds] = await Promise.all([
    leagueDefense(leagueId),
    (async (): Promise<{ id: string; price?: Parameters<typeof toRow>[3] }[]> => {
      if (CORE.has(leagueId)) {
        const slate = await getSlate();
        return slate.games
          .filter((g) => g.league === leagueId)
          .map((g) => ({
            id: g.id,
            price: g.price
              ? {
                  spreadHome: g.price.spreadHome,
                  total: g.price.total,
                  homeMl: g.price.homeMl,
                  awayMl: g.price.awayMl,
                  spreadHomeOpen: g.price.spreadHomeOpen,
                  totalOpen: g.price.totalOpen,
                }
              : undefined,
          }));
      }
      return (await extraSeeds(leagueId, day)).map((s) => ({ id: s.id }));
    })(),
  ]);
  const researched = await mapPool(seeds, 8, async (s) => {
    const g = await cachedGame(leagueId, s.id).catch(() => null);
    return g ? toRow(g, def, sport, s.price) : null;
  });
  const games = researched.filter((x): x is SheetRow => !!x).sort((a, b) => a.start.localeCompare(b.start) || a.label.localeCompare(b.label));
  return { league: meta.id, label: meta.label, updated: new Date().toISOString(), games };
}

export function getCheatSheet(leagueId: string): Promise<SheetPayload> {
  const day = sportsDate();
  return unstable_cache(() => buildSheet(leagueId), ["pj-cheatsheet", leagueId, day], { revalidate: 120 })();
}

export function teaserOf(sheet: SheetPayload): SheetTeaser {
  return {
    league: sheet.league,
    label: sheet.label,
    updated: sheet.updated,
    locked: true,
    games: sheet.games.map((g) => ({ id: g.id, start: g.start, label: g.label, href: g.href, state: g.state })),
  };
}
