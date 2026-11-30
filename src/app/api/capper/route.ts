import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { getSlate, getSlateFor } from "@/lib/espn";
import { buildCapperPick, capperByUid, capperPickText } from "@/lib/capper";
import { addCapperPick, deleteCapperPick } from "@/lib/capperStore";
import { capperGames } from "@/lib/capperGames";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * POST { action: "post", league, gameId, market, side, line?, odds?, units?, note? } or { action: "delete", id }.
 * Server-gated by the signed-in account's uid (CAPPERS allowlist). The server sets the timestamp.
 */
export async function POST(req: Request) {
  const u = await currentUser().catch(() => null);
  const capper = capperByUid(u?.id);
  if (!capper) return NextResponse.json({ error: "Only the capper's own account can post here." }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (b.action === "delete") {
    const err = await deleteCapperPick(capper.slug, String(b.id ?? "").slice(0, 64));
    return err ? NextResponse.json({ error: err }, { status: 409 }) : NextResponse.json({ ok: true });
  }
  if (b.action !== "post") return NextResponse.json({ error: "Bad request." }, { status: 400 });
  const games = await capperGames(getSlate, getSlateFor);
  const g = games.find((x) => x.id === String(b.gameId ?? "") && x.league === String(b.league ?? ""));
  if (!g) return NextResponse.json({ error: "That game is not open for picks." }, { status: 400 });
  const pick = buildCapperPick(capper, g, { market: String(b.market ?? ""), side: String(b.side ?? ""), line: b.line, odds: b.odds, units: b.units, note: b.note, vipOnly: b.vipOnly }, crypto.randomUUID());
  if (typeof pick === "string") return NextResponse.json({ error: pick }, { status: 400 });
  const err = await addCapperPick(pick);
  if (err) return NextResponse.json({ error: err }, { status: 409 });
  return NextResponse.json({ ok: true, pick, text: capperPickText(pick) });
}
