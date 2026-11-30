import "server-only";
import { unstable_cache } from "next/cache";
import { getJson, getGameDetail } from "@/lib/espn";
import { resolveLeague, researchGame } from "@/lib/research";
import { allowedHeadshot } from "@/lib/headshots";
import { parseGameLog } from "@/lib/researchParse";
import { statFromMarket, statLabel } from "@/lib/breakdown";
import { hitWindows, oppRankFor } from "@/lib/hitRates";
import { avgOf, buildFacts, etDay, mainStat, pickCols, splitOf, trendOf, type Paperwork, type PwEdge, type PwRow } from "@/lib/paperworkCore";

type Dict = Record<string, unknown>;
const D = (v: unknown): Dict => (v && typeof v === "object" && !Array.isArray(v) ? (v as Dict) : {});
const L = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const S = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const N = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const n = typeof v === "string" ? Number(v.replace(/,/g, "")) : NaN;
  return Number.isFinite(n) ? n : null;
};
const num = (s: string | null | undefined) => {
  const m = /-?\d+(?:\.\d+)?/.exec(s ?? "");
  return m ? Number(m[0]) : null;
};

/** ESPN search uid league ids for the leagues we cover by name. */
const UID_LEAGUE: Record<string, string> = { nfl: "28", nba: "46", mlb: "10", nhl: "90", ncaaf: "23", wnba: "59", ncaam: "41", ncaaw: "54" };
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+(jr|sr|ii|iii|iv)$/, "").trim();

/** A player's ESPN id from his name, via ESPN's own search. Exact name in the same league only. */
export function findAthleteId(league: string, name: string): Promise<string | null> {
  const want = UID_LEAGUE[league];
  const n = norm(name);
  if (!want || n.length < 3) return Promise.resolve(null);
  return unstable_cache(
    async () => {
      const d = D(await getJson(`https://site.web.api.espn.com/apis/search/v2?query=${encodeURIComponent(name)}&limit=10&type=player`).catch(() => null));
      for (const r of L(d.results).map(D)) {
        for (const c of L(r.contents).map(D)) {
          const uid = S(c.uid) ?? "";
          const m = /l:(\d+)~a:(\d+)/.exec(uid);
          if (m && m[1] === want && norm(S(c.displayName) ?? "") === n) return m[2];
        }
      }
      return null;
    },
    ["pj-pw-find", league, n],
    { revalidate: 7 * 86400 }
  )();
}

const web = (sport: string, slug: string) => `https://site.web.api.espn.com/apis/common/v3/sports/${sport}/${slug}`;

async function build(leagueId: string, id: string, gameId: string | null): Promise<Paperwork | null> {
  const lg = resolveLeague(leagueId);
  if (!lg || !/^\d+$/.test(id)) return null;
  const base = `${web(lg.sport, lg.slug)}/athletes/${id}`;
  const [athR, logR, ovR] = await Promise.allSettled([getJson(base), getJson(`${base}/gamelog`), getJson(`${base}/overview`)]);
  const a = athR.status === "fulfilled" ? D(D(athR.value).athlete) : {};
  if (!S(a.displayName)) return null;
  const log = logR.status === "fulfilled" ? D(logR.value) : {};
  const ov = ovR.status === "fulfilled" ? D(ovR.value) : {};
  const position = S(D(a.position).abbreviation);
  const team = D(a.team);

  // Full rows from the game log, newest first, preseason dropped.
  const names = L(log.names).map((x) => S(x) ?? "");
  const labels = L(log.labels).map((x) => S(x) ?? "");
  const meta = D(log.events);
  const rows: { id: string; date: string; opp: string; home: boolean; result: string | null; cells: string[] }[] = [];
  const seen = new Set<string>();
  for (const st of L(log.seasonTypes).map(D)) {
    if (/preseason|spring/i.test(S(st.displayName) ?? "")) continue;
    for (const c of L(st.categories).map(D)) {
      for (const e of L(c.events).map(D)) {
        const eid = S(e.eventId);
        if (!eid || seen.has(eid)) continue;
        seen.add(eid);
        const m = D(meta[eid]);
        rows.push({
          id: eid,
          date: S(m.gameDate) ?? "",
          opp: S(D(m.opponent).abbreviation) ?? "",
          home: S(m.atVs) === "vs",
          result: S(m.gameResult) ? `${S(m.gameResult)} ${S(m.score) ?? ""}`.trim() : null,
          cells: L(e.stats).map((x) => S(x) ?? (typeof x === "number" ? String(x) : "")),
        });
      }
    }
  }
  rows.sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0));
  const totals: Record<string, number> = {};
  names.forEach((k, i) => {
    totals[k] = rows.reduce((s, r) => s + (N(r.cells[i]) ?? 0), 0);
  });
  const cols = pickCols(lg.sport, position, names, labels, (k) => (totals[k] ?? 0) > 0);
  const last5: PwRow[] = rows.slice(0, 5).map((r) => ({
    id: r.id,
    date: etDay(r.date),
    opp: r.opp,
    home: r.home,
    result: r.result,
    vals: cols.map((c) => {
      const i = names.indexOf(c.k);
      const v = i >= 0 ? r.cells[i] : "";
      return v && v !== "--" ? v : null;
    }),
  }));

  const main = mainStat(lg.sport, position, totals);
  const values = main ? parseGameLog(log, main.key).map((g) => ({ date: etDay(g.date), value: g.value, home: g.home, opp: g.opp })) : [];
  const split = splitOf(values);
  const trend = trendOf(values);

  // Season numbers: ESPN's season summary (with league ranks); the game log's own averages when that is missing.
  const sum = D(a.statsSummary);
  const ranks = L(sum.statistics).map(D).map((s) => ({ key: S(s.name) ?? "", name: S(s.displayName) ?? S(s.name) ?? "", short: /^(YDS|TD|AVG|LNG)$/.test(S(s.abbreviation) ?? "") ? S(s.shortDisplayName) ?? S(s.abbreviation) ?? "" : S(s.abbreviation) ?? S(s.shortDisplayName) ?? "", value: S(s.displayValue) ?? "", rank: N(s.rank), rankText: S(s.rankDisplayValue) }));
  let season: Paperwork["season"] = { label: S(sum.displayName) ?? "Season", cells: ranks.filter((r) => r.value).slice(0, 6).map((r) => ({ label: r.short || r.name, value: r.value, rank: r.rankText })) };
  if (!season.cells.length && rows.length) {
    season = {
      label: `Season averages · ${rows.length} games`,
      cells: cols
        .map((c) => {
          const i = names.indexOf(c.k);
          const xs = rows.map((r) => N(r.cells[i])).filter((x): x is number => x != null);
          const av = xs.length === rows.length && !/pct|avg|ops|era|whip|timeOnIce/i.test(c.k) ? avgOf(xs) : null;
          return av == null ? null : { label: c.label, value: String(av), rank: null };
        })
        .filter((x): x is NonNullable<typeof x> => !!x),
    };
  }

  const inj = D(L(a.injuries)[0]);
  const injury = S(inj.status) ? { status: S(inj.status)!, note: S(inj.shortComment) ?? S(D(ov.rotowire).headline), date: S(inj.date) } : null;

  // Next game from ESPN's overview.
  const ne = D(L(D(D(ov.nextGame).league).events)[0]);
  let next: Paperwork["next"] = null;
  if (S(ne.id)) {
    const short = S(ne.shortName) ?? "";
    const m = /^(\S+)\s*(@|VS)\s*(\S+)$/i.exec(short);
    const ab = S(team.abbreviation);
    let opp: string | null = null;
    let home: boolean | null = null;
    if (m && ab) {
      if (m[1] === ab) { opp = m[3]; home = m[2] !== "@"; }
      else if (m[3] === ab) { opp = m[1]; home = m[2] === "@"; }
    }
    next = { id: S(ne.id)!, date: S(ne.date) ?? "", short, opp, home };
  }

  // Edges: his posted props for the game in context (or his next game when it is within two days).
  let edges: PwEdge[] = [];
  const until = next && next.date ? Date.parse(next.date) - Date.now() : NaN;
  const soon = until > -6 * 3600e3 && until < 48 * 3600e3;
  const eg = gameId && /^\d+$/.test(gameId) ? gameId : soon ? next!.id : null;
  if (eg) {
    const [b, g] = await Promise.all([getGameDetail(leagueId, eg).catch(() => null), researchGame(leagueId, eg).catch(() => null)]);
    const mine = (b?.props ?? []).filter((p) => p.athleteId === id);
    const start = (g?.start ?? b?.game?.start ?? "").slice(0, 10);
    let oppTeam: (NonNullable<typeof g>)["home"] | null = null;
    if (g) {
      const tid = S(team.id);
      const isMe = (t: { id: string; abbr: string }) => (tid && t.id === tid) || t.abbr === S(team.abbreviation);
      oppTeam = isMe(g.home) ? g.away : isMe(g.away) ? g.home : null;
    }
    const seenStat = new Set<string>();
    for (const p of mine) {
      const stat = statFromMarket(leagueId, p.market);
      const line = num(p.line);
      if (!stat || line == null || seenStat.has(stat)) continue;
      if (!parseGameLog(log, stat).length && rows.length) continue; // a stat ESPN never logs for him: no fake 0%
      seenStat.add(stat);
      let games = parseGameLog(log, stat);
      if (start) games = games.filter((x) => !x.date || x.date.slice(0, 10) < start);
      const w = hitWindows(games, line, "over");
      const pct = (k: string) => w.find((x) => x.key === k)?.pct ?? null;
      const rk = oppTeam ? oppRankFor(leagueId, stat, position, oppTeam) : null;
      edges.push({
        market: p.market,
        stat,
        statLabel: statLabel(leagueId, stat),
        line,
        l5: pct("l5"),
        l10: pct("l10"),
        szn: pct("szn"),
        n: games.length,
        avg: avgOf(games.slice(0, 10).map((x) => x.value)),
        opp: rk && oppTeam ? { abbr: oppTeam.abbr, rank: rk.rank, of: rk.of, what: rk.what, tier: rk.tier } : null,
      });
      if (edges.length >= 6) break;
    }
    edges = edges.slice(0, 6);
  }

  const leagueLabel = (lg as { label?: string }).label ?? leagueId.toUpperCase();
  const bio = [
    { label: "Age", value: a.age != null ? String(a.age) : "" },
    { label: "Ht / Wt", value: [S(a.displayHeight), S(a.displayWeight)].filter(Boolean).join(" · ") },
    { label: "Exp", value: S(a.displayExperience) ?? "" },
    { label: "From", value: S(a.displayBirthPlace) ?? "" },
  ].filter((b) => b.value);

  return {
    id,
    league: leagueId,
    name: S(a.displayName)!,
    team: S(team.abbreviation),
    teamName: S(team.displayName),
    teamColor: S(team.color) && /^[0-9a-f]{6}$/i.test(S(team.color)!) ? `#${S(team.color)}` : null,
    position,
    jersey: S(a.jersey),
    headshot: allowedHeadshot(S(D(a.headshot).href)),
    bio,
    injury,
    cols,
    last5,
    season,
    main: main ? { ...main, values: values.slice(0, 40) } : null,
    split,
    trend,
    facts: buildFacts({
      leagueLabel,
      ranks: ranks.filter((r) => !/interception|turnover|foul|sack|penalt|earnedRun|goalsAgainst/i.test(r.key)).map((r) => ({ name: r.name, value: r.value, rank: r.rank, tied: /tied/i.test(r.rankText ?? "") })),
      main,
      values,
      trend,
      split,
      experience: S(a.displayExperience),
      draft: S(a.displayDraft),
    }),
    next,
    edges,
    edgesGame: eg,
  };
}

/** Cached 15 minutes per player and game context. */
export function loadPaperwork(league: string, id: string, gameId?: string | null): Promise<Paperwork | null> {
  const g = gameId && /^\d+$/.test(gameId) ? gameId : "";
  return unstable_cache(() => build(league, id, g || null), ["pj-paperwork-v2", league, id, g], { revalidate: 900 })();
}
