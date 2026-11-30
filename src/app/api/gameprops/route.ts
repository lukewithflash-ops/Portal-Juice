import { NextResponse } from "next/server";
import { getGameDetail } from "@/lib/espn";
import { statFromMarket, statLabel } from "@/lib/breakdown";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const num = (s: string | null) => {
  const m = /-?\d+(?:\.\d+)?/.exec(s ?? "");
  return m ? Number(m[0]) : null;
};

/** GET ?league&id → the game's posted player props (ESPN / DraftKings) with the stat key each hit rate needs. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const league = String(q.get("league") || "").slice(0, 24);
  const id = String(q.get("id") || "");
  if (!league || !/^\d+$/.test(id)) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  const b = await getGameDetail(league, id).catch(() => null);
  const props = (b?.props ?? [])
    .map((p) => {
      const stat = statFromMarket(league, p.market);
      const line = num(p.line);
      return stat && line != null && /^\d+$/.test(p.athleteId) ? { athleteId: p.athleteId, name: p.name, team: p.team, market: p.market, stat, statLabel: statLabel(league, stat), line, openLine: num(p.openLine), headshot: p.headshot } : null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x)
    .slice(0, 24);
  return NextResponse.json({ props, provider: b?.propProvider ?? null }, { headers: { "cache-control": "public, max-age=120, s-maxage=300, stale-while-revalidate=900" } });
}
