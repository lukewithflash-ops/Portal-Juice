import { NextResponse } from "next/server";
import { rlLive, rlMatch } from "@/lib/blastRl";

export const dynamic = "force-dynamic";

/** Lightweight live snapshot for the RLCS arena poller: series score, per-game goals, live game, roster and (when BLAST has them) player stats. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const m = await rlMatch(id).catch(() => null);
  if (!m) return NextResponse.json({ error: "No match." }, { status: 404, headers: { "cache-control": "no-store" } });
  return NextResponse.json(rlLive(m), { headers: { "cache-control": "s-maxage=5, stale-while-revalidate=10" } });
}
