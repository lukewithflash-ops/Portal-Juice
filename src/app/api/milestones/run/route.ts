import { NextResponse } from "next/server";
import { runMilestones } from "@/lib/milestones";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Cron: rebuild today's streak and milestone watch. Without the cron secret it only runs when today's copy is 45+ minutes old. No pushes. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const cron = !!secret && req.headers.get("authorization") === `Bearer ${secret}`;
  const r = await runMilestones(cron).catch((e) => ({ ran: false, why: String(e).slice(0, 200) }));
  return NextResponse.json(r, { headers: { "cache-control": "no-store" } });
}
