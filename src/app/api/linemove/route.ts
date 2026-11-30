import { NextResponse } from "next/server";
import { lineSeries } from "@/lib/lineTrackStore";

export const dynamic = "force-dynamic";

/** GET ?league&id&day(YYYYMMDD) → stored DraftKings line reads for one game, oldest first. Empty when none yet. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const league = String(q.get("league") || "").slice(0, 24);
  const id = String(q.get("id") || "");
  const day = String(q.get("day") || "");
  if (!/^[a-z0-9.\-]+$/i.test(league) || !/^\d+$/.test(id) || !/^\d{8}$/.test(day)) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  const series = await lineSeries(day, league, id);
  return NextResponse.json({ series }, { headers: { "cache-control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" } });
}
