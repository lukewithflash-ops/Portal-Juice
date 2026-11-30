import { NextResponse } from "next/server";
import { getGame } from "@/lib/espn";
import type { Close } from "@/lib/trackerPro";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const num = (s: string | number | null | undefined): number | null => {
  if (s == null || s === "") return null;
  const n = Number(String(s).replace(/^\+/, ""));
  return Number.isFinite(n) ? n : null;
};

/**
 * POST { games: [{ league, id }] } → the closing DraftKings line (via ESPN) for each finished game.
 * Games not final yet come back null: their line can still move, so no CLV is shown for them.
 */
export async function POST(req: Request) {
  let body: { games?: { league?: unknown; id?: unknown }[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }
  const list = (Array.isArray(body.games) ? body.games : [])
    .map((g) => ({ league: String(g?.league ?? "").slice(0, 24), id: String(g?.id ?? "") }))
    .filter((g) => /^[a-z0-9.\-]+$/i.test(g.league) && /^\d+$/.test(g.id));
  const uniq = [...new Map(list.map((g) => [`${g.league}/${g.id}`, g])).values()].slice(0, 40);
  const out: Record<string, (Close & { state: string }) | null> = {};
  await Promise.all(
    uniq.map(async (g) => {
      const game = await getGame(g.league, g.id).catch(() => null);
      const p = game?.price;
      if (!game || game.state !== "post" || !p) {
        out[`${g.league}/${g.id}`] = null;
        return;
      }
      out[`${g.league}/${g.id}`] = {
        state: game.state,
        home: { abbr: game.home.abbr, name: game.home.name },
        away: { abbr: game.away.abbr, name: game.away.name },
        spreadHome: p.spreadHome,
        total: p.total,
        homeMl: num(p.homeMl),
        awayMl: num(p.awayMl),
        homeSpreadJuice: num(p.homeSpreadJuice),
        awaySpreadJuice: num(p.awaySpreadJuice),
        over: num(p.overJuice),
        under: num(p.underJuice),
      };
    })
  );
  return NextResponse.json({ closes: out }, { headers: { "cache-control": "private, max-age=600" } });
}
