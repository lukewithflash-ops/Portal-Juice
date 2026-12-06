import "server-only";
import { unstable_cache } from "next/cache";
import { getGameDetail, getSlate } from "@/lib/espn";
import { dkSplits } from "@/lib/teamData";
import { matchSplitEvent, publicSplit } from "@/lib/splitView";
import { buildBreakdown, type Breakdown } from "@/lib/gameBreakdownCore";
import type { DetailBundle } from "@/lib/espn";

export const BREAKDOWN_LEAGUES = ["nfl", "nba", "nhl", "ncaaf"] as const;
const num = (x: string | number | null | undefined) => {
  const v = Number(String(x ?? "").replace(/^\+/, ""));
  return x == null || x === "" || !Number.isFinite(v) ? null : v;
};

async function fromBundle(league: string, b: DetailBundle, splits: Awaited<ReturnType<typeof dkSplits>>): Promise<Breakdown> {
  const { game, detail } = b;
  const m = detail.move, p = game.price;
  const ev = matchSplitEvent(splits?.events ?? [], { homeAbbr: game.home.abbr, awayAbbr: game.away.abbr, homeName: game.home.name, awayName: game.away.name });
  return buildBreakdown({
    league, gameId: game.id, start: game.start, state: game.state,
    away: { abbr: game.away.abbr, name: game.away.name }, home: { abbr: game.home.abbr, name: game.home.name },
    splits: publicSplit(ev)?.markets ?? null, splitsAt: splits?.at ?? null,
    move: m || p ? {
      provider: m?.provider ?? p?.provider ?? "DraftKings",
      spreadHome: m?.spreadHome ?? p?.spreadHome ?? null, spreadHomeOpen: m?.spreadHomeOpen ?? p?.spreadHomeOpen ?? null,
      total: m?.total ?? p?.total ?? null, totalOpen: m?.totalOpen ?? p?.totalOpen ?? null,
      homeMl: num(m?.homeMl ?? p?.homeMl), awayMl: num(m?.awayMl ?? p?.awayMl), homeMlOpen: num(m?.homeMlOpen), awayMlOpen: num(m?.awayMlOpen),
    } : null,
    venue: detail.venue, wx: detail.wx ?? null,
    injuries: detail.injuries.map((x) => ({ team: x.team, name: x.name, status: x.status, pos: x.pos })),
    asOf: new Date().toISOString(),
  });
}

/** One game's breakdown. Null when ESPN does not know the game or the league is not covered. */
export async function gameBreakdown(league: string, id: string): Promise<Breakdown | null> {
  if (!(BREAKDOWN_LEAGUES as readonly string[]).includes(league)) return null;
  const [b, sp] = await Promise.all([getGameDetail(league, id), dkSplits(league).catch(() => null)]);
  return b ? fromBundle(league, b, sp) : null;
}

async function loadSlateBreakdowns(): Promise<{ at: string; items: Breakdown[] }> {
  const slate = await getSlate();
  const games = slate.games.filter((g) => (BREAKDOWN_LEAGUES as readonly string[]).includes(g.league) && g.state !== "post");
  const splits = new Map<string, Awaited<ReturnType<typeof dkSplits>>>();
  for (const lg of new Set(games.map((g) => g.league))) splits.set(lg, await dkSplits(lg).catch(() => null));
  const items: Breakdown[] = [];
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(6, games.length) }, async () => {
    while (i < games.length) {
      const g = games[i++];
      const b = await getGameDetail(g.league, g.id).catch(() => null);
      if (b) items.push(await fromBundle(g.league, b, splits.get(g.league) ?? null));
    }
  }));
  return { at: new Date().toISOString(), items };
}

/** Every covered game still to play on today's slate, cached 5 minutes. */
export const slateBreakdowns = unstable_cache(loadSlateBreakdowns, ["pj-slate-bd1"], { revalidate: 300 });
