import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { getCheatSheet, sheetLeague, teaserOf } from "@/lib/cheatSheet";
import { vipState } from "@/lib/vipAccess";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const lg = (url.searchParams.get("lg") ?? "nfl").toLowerCase();
  const id = (url.searchParams.get("id") ?? "").trim();
  if (!sheetLeague(lg)) return NextResponse.json({ error: "unknown league" }, { status: 400 });
  try {
    const sheet = await getCheatSheet(lg);
    const one = id ? { ...sheet, games: sheet.games.filter((g) => g.id === id) } : sheet;
    const vip = (await vipState(await currentUser().catch(() => null)).catch(() => null))?.vip ?? false;
    const body = vip ? one : teaserOf(one);
    return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    console.error("cheatsheet", e);
    return NextResponse.json({ error: "sheet failed" }, { status: 500 });
  }
}
