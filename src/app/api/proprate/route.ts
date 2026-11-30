import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { researchGame, researchPlayer } from "@/lib/research";
import { oppRankFor } from "@/lib/hitRates";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const player = (league: string, id: string, stat: string) =>
  unstable_cache(
    async () => {
      const r = await researchPlayer(league, id, stat).catch(() => null);
      if (!r) return null;
      return {
        name: r.name,
        team: r.team,
        teamId: r.teamId ?? null,
        position: r.position ?? null,
        headshot: r.headshot ?? null,
        games: r.games.slice(0, 90).map((g) => ({ date: g.date.slice(0, 10), value: g.value, home: g.home, opp: g.opp })),
      };
    },
    ["pj-proprate", league, id, stat],
    { revalidate: 1800 }
  )();

const game = (league: string, id: string) => unstable_cache(() => researchGame(league, id), ["pj-sheet-game", league, id], { revalidate: 120 })();

/**
 * GET ?league&athleteId&stat[&gameId] → the player's real ESPN game log for this stat (season, newest first),
 * plus the opponent's allowed-per-game rank for that stat when the game is known. Hit rates are computed on the client
 * so the line can move without a refetch. Missing data stays null.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const league = String(q.get("league") || "").slice(0, 24);
  const id = String(q.get("athleteId") || "");
  const stat = String(q.get("stat") || "").slice(0, 40);
  const gameId = String(q.get("gameId") || "");
  if (!league || !/^\d+$/.test(id) || !/^[A-Za-z0-9_]+$/.test(stat)) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  const [p, g] = await Promise.all([player(league, id, stat).catch(() => null), /^\d+$/.test(gameId) ? game(league, gameId).catch(() => null) : Promise.resolve(null)]);
  let opp: { abbr: string; rank: ReturnType<typeof oppRankFor> } | null = null;
  if (g && p) {
    const mine = (t: { id: string; abbr: string }) => (p.teamId && t.id === p.teamId) || t.abbr === p.team;
    const o = mine(g.home) ? g.away : mine(g.away) ? g.home : null;
    if (o) opp = { abbr: o.abbr, rank: oppRankFor(league, stat, p.position, o) };
  }
  return NextResponse.json(
    { player: p, opp, start: g?.start ?? null },
    { headers: { "cache-control": "public, max-age=300, s-maxage=900, stale-while-revalidate=3600" } }
  );
}
