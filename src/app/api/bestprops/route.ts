import { NextResponse } from "next/server";
import { bestPropsToday } from "@/lib/bestPropsStore";
import { sportsDate } from "@/lib/slate";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Best Props of the Day: today's locked list, real graded record. Nothing invented. */
export async function GET() {
  const v = await bestPropsToday(sportsDate()).catch(() => null);
  if (!v) return NextResponse.json({ error: "Could not load." }, { status: 500 });
  return NextResponse.json(v, { headers: { "cache-control": "public, max-age=30, s-maxage=60, stale-while-revalidate=300" } });
}
