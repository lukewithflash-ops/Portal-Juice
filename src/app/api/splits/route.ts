import { NextResponse } from "next/server";
import { publicSplitsBoard } from "@/lib/teamData";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Public betting splits (DraftKings Network). Always 200: empty payload if the source is down or off. */
export async function GET() {
  try {
    const board = await publicSplitsBoard();
    return NextResponse.json(board, { headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=120" } });
  } catch {
    return NextResponse.json({ at: null, leagues: {} }, { headers: { "cache-control": "no-store" } });
  }
}
