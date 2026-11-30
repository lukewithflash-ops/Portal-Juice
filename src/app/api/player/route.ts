import { NextResponse } from "next/server";
import { findAthleteId, loadPaperwork } from "@/lib/paperwork";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** GET ?league&(id | name)[&gameId] → Portal Paperwork for one player. Real ESPN data; missing fields stay null. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const league = String(q.get("league") || "").toLowerCase().slice(0, 24);
  let id = String(q.get("id") || "");
  const name = String(q.get("name") || "").slice(0, 80);
  const gameId = String(q.get("gameId") || "");
  if (!league || !/^[a-z0-9._-]+$/.test(league)) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  if (!/^\d+$/.test(id) && name) id = (await findAthleteId(league, name).catch(() => null)) ?? "";
  if (!/^\d+$/.test(id)) return NextResponse.json({ paperwork: null, error: "Player not found in ESPN's data." }, { status: 404 });
  const paperwork = await loadPaperwork(league, id, gameId).catch(() => null);
  return NextResponse.json(
    { paperwork },
    { status: paperwork ? 200 : 404, headers: paperwork ? { "cache-control": "public, max-age=300, s-maxage=900, stale-while-revalidate=3600" } : {} }
  );
}
