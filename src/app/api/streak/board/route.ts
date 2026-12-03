import { NextResponse } from "next/server";
import { streakBoard } from "@/lib/dayStreak";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await streakBoard().catch(() => []);
  return NextResponse.json({ rows }, { headers: { "cache-control": "public, max-age=60, s-maxage=120" } });
}
