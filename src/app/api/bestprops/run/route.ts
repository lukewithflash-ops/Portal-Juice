import { NextResponse } from "next/server";
import { bestPropsToday, settleBestProps } from "@/lib/bestPropsStore";
import { sportsDate } from "@/lib/slate";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Cron: lock today's Best Props of the Day (first run of the day wins) and grade finished ones. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "No." }, { status: 401 });
  const settled = await settleBestProps().catch(() => 0);
  const v = await bestPropsToday(sportsDate()).catch(() => null);
  return NextResponse.json({ ok: !!v, settled, locked: v?.locked ?? false, picks: v?.picks.length ?? 0 });
}
