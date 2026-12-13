import "server-only";
import { analyzeLeg, normalizeStat, parlayMath, roughTitle, statFromMarket, thinReport, type GameResearch, type LegInput, type LegReport } from "@/lib/breakdown";
import { matchReport, stubGame } from "@/lib/matchResearch";
import { findPlayer, windowGames } from "@/lib/slipRead";
import { pickTeamGame, playsIn } from "@/lib/legGame";
import { sportLeague } from "@/lib/sports";
import { gameRoster, researchGame, researchPlayer } from "@/lib/research";


const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

const KINDS = new Set(["spread", "total", "moneyline", "prop"]);

function clean(raw: unknown): LegInput | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const league = typeof r.league === "string" ? r.league : "";
  const gameId = typeof r.gameId === "string" ? r.gameId : "";
  const kind = typeof r.kind === "string" && KINDS.has(r.kind) ? (r.kind as LegInput["kind"]) : null;
  // A manual leg may have no game (and no league) yet. It still gets whatever breakdown the data allows.
  if (!/^[a-z]*$/.test(league) || !/^\d*$/.test(gameId) || !kind) return null;
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);
  const odds = n(r.odds);
  return {
    league,
    gameId,
    kind,
    side: r.side === "away" ? "away" : r.side === "home" ? "home" : undefined,
    pick: r.pick === "under" ? "under" : r.pick === "over" ? "over" : undefined,
    line: n(r.line),
    odds: odds !== null && (odds <= -100 || odds >= 100) ? Math.round(odds) : null,
    athleteId: typeof r.athleteId === "string" && /^\d+$/.test(r.athleteId) ? r.athleteId : undefined,
    athleteName: typeof r.athleteName === "string" ? r.athleteName.slice(0, 60) : undefined,
    stat: typeof r.stat === "string" ? r.stat.slice(0, 40) : undefined,
    openLine: n(r.openLine),
    market: typeof r.market === "string" ? r.market.slice(0, 60) : undefined,
    team: typeof r.team === "string" ? r.team.slice(0, 60) : undefined,
  };
}

/** Breaks down up to 6 legs from real ESPN numbers. Shared by /api/check and Ask Portal AI. */
export async function runBreakdown(raw: unknown[]): Promise<{ reports: LegReport[]; parlay: ReturnType<typeof parlayMath> | null } | null> {
  const legs = raw.map(clean).filter((l): l is LegInput => l !== null).slice(0, 6);
  if (!legs.length) return null;
  const games = new Map<string, Promise<GameResearch | null>>();
  const gameFor = (l: LegInput) => {
    const k = `${l.league}/${l.gameId}`;
    if (!games.has(k)) games.set(k, researchGame(l.league, l.gameId));
    return games.get(k) as Promise<GameResearch | null>;
  };
  const reports: LegReport[] = await Promise.all(
    legs.map(async (l): Promise<LegReport> => {
      const title = roughTitle(l);
      try {
        const kind = sportLeague(l.league)?.kind;
        if (kind === "tennis" || kind === "fight") return (await matchReport(l)) ?? thinReport(l, title, "ESPN has no data for that match", "Match");
        if (l.kind === "prop" && !l.stat && l.market) l.stat = statFromMarket(l.league, l.market) ?? undefined;
        if (l.kind === "prop") l.stat = normalizeStat(l.league, l.stat, l.market);
        if (!l.gameId) {
          // Manual leg: find the player by name across every league and read the game log.
          if (l.kind !== "prop" || !l.athleteName) return thinReport(l, title, "no game to read for this leg");
          const hit = await findPlayer(l.athleteName, []);
          if (!hit) return thinReport(l, title, `ESPN has no player named ${l.athleteName}`);
          l.league = hit.league;
          l.athleteId = hit.id;
          l.athleteName = hit.name;
          if (!l.stat && l.market) l.stat = statFromMarket(hit.league, l.market) ?? undefined;
          l.stat = normalizeStat(hit.league, l.stat, l.market);
          if (!l.stat) return thinReport(l, title, `we can't read "${l.market ?? "that stat"}" from a game log`);
          const p = await researchPlayer(hit.league, hit.id, l.stat);
          return analyzeLeg(l, stubGame(hit.league, "No game in the next few days"), p);
        }
        const g = await gameFor(l);
        if (!g) return thinReport(l, title, "ESPN has no data for that game");
        // Logged picks carry words, not ids. Match them to this game.
        if ((l.kind === "spread" || l.kind === "moneyline") && !l.side && l.team) {
          const t = norm(l.team);
          const hit = (x: GameResearch["home"]) => t === norm(x.abbr) || t.includes(norm(x.name)) || norm(x.name).includes(t);
          l.side = hit(g.home) ? "home" : hit(g.away) ? "away" : undefined;
          if (!l.side) return thinReport(l, title, `could not match "${l.team}" to ${g.label}`, g.label);
        }
        if (l.kind === "prop") {
          if (!l.athleteId && l.athleteName) {
            const roster = await gameRoster(l.league, l.gameId).catch(() => ({ players: [] as { id: string; name: string }[] }));
            const want = norm(l.athleteName);
            const who = roster.players.find((p) => norm(p.name) === want) ?? roster.players.find((p) => norm(p.name).endsWith(want) || want.endsWith(norm(p.name)));
            const found = who ?? (await findPlayer(l.athleteName, []));
            if (found) {
              l.athleteId = found.id;
              l.athleteName = found.name;
            }
          }
          if (!l.athleteId) return thinReport(l, title, "could not find that player in ESPN data", g.label);
          if (!l.stat) return thinReport(l, title, `we can't read "${l.market ?? "that stat"}" from a game log`, g.label);
        }
        let game = g;
        let p = l.kind === "prop" && l.athleteId && l.stat ? await researchPlayer(l.league, l.athleteId, l.stat, game.start) : null;
        // Each leg reads its own player's game. A prop that arrived tagged with another leg's game (the slip's first
        // leg, the game picker's last choice) is moved to the game his team actually plays.
        if (l.kind === "prop" && p?.teamId && !playsIn(game, p.teamId)) {
          const own = pickTeamGame(await windowGames().catch(() => []), l.league, p.teamId);
          if (own) {
            l.gameId = own.id;
            const g2 = await gameFor(l);
            if (g2) {
              game = g2;
              p = await researchPlayer(l.league, l.athleteId as string, l.stat as string, game.start);
            }
          } else {
            l.gameId = "";
            const stat = l.stat as string;
            const pp = await researchPlayer(l.league, l.athleteId as string, stat);
            return analyzeLeg(l, stubGame(l.league, `No game for ${p.team || "his team"} in the next few days`), pp);
          }
        }
        return analyzeLeg(l, game, p);
      } catch {
        return thinReport(l, title, "the data didn't load");
      }
    })
  );
  // Stamp every report with its game's state, so a live game never reads "closer to game time".
  for (let i = 0; i < reports.length; i++) {
    const l = legs[i];
    if (!l.gameId || reports[i].gameState) continue;
    const g = await games.get(`${l.league}/${l.gameId}`)?.catch(() => null);
    if (g) reports[i] = { ...reports[i], gameState: g.state, gameStart: g.start };
  }
  const good = reports;
  return { reports, parlay: good.length ? parlayMath(good) : null };
}
