import { NextResponse } from "next/server";
import { loadMilestones } from "@/lib/milestones";

export const dynamic = "force-dynamic";

/** Today's streak and milestone watch (built by the cron). */
export async function GET() {
  const d = await loadMilestones().catch(() => null);
  return NextResponse.json(d ?? { items: [], builtAt: null }, { headers: { "cache-control": "public, max-age=60, s-maxage=300" } });
}
