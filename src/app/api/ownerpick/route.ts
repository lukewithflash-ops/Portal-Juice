import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { isOwner, isVipUid } from "@/lib/vipAccess";
import { getGameDetail, getSlate } from "@/lib/espn";
import { statFromMarket, statLabel } from "@/lib/breakdown";
import { sportsDate } from "@/lib/slate";
import { buildOwnerPick, buildOwnerPropPick, DAILY_PICK_NAME, ownerPickText, type OwnerMarket, type OwnerSlot } from "@/lib/ownerPick";
import { saveOwnerPick } from "@/lib/ownerPickStore";
import { vipPush } from "@/lib/push";
import { agentAuthorized } from "@/lib/ownerAgent";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const agent = agentAuthorized(req.headers.get("x-pj-owner-agent"));
  if (!agent) {
    const u = await currentUser().catch(() => null);
    if (!isOwner(u)) return NextResponse.json({ error: "Owner only." }, { status: 403 });
  }
  const b = (await req.json().catch(() => ({}))) as Record<string, string>;
  if (agent && b.list === "1") {
    const slate = await getSlate();
    const games = slate.games.filter((x) => !b.league || x.league === b.league).map((x) => ({ id: x.id, league: x.league, start: x.start, state: x.state, away: x.away.abbr, home: x.home.abbr, awayName: x.away.name, homeName: x.home.name }));
    return NextResponse.json({ ok: true, games });
  }
  const slot = b.slot === "vip" ? "vip" : b.slot === "free" ? "free" : null;
  const market = (["spread", "total", "ml", "prop"] as const).find((m) => m === b.market) ?? null;
  if (!slot || !market) return NextResponse.json({ error: "Pick a slot and market." }, { status: 400 });
  const slate = await getSlate();
  const g = slate.games.find((x) => x.id === b.gameId && x.league === b.league);
  if (!g) return NextResponse.json({ error: "Game not on today's slate." }, { status: 400 });
  let pick: ReturnType<typeof buildOwnerPick>;
  if (market === "prop") {
    // Player prop: must match a prop this game actually has posted (athleteId + stat), at the posted line.
    const d = await getGameDetail(g.league, g.id).catch(() => null);
    const want = String(b.athleteId ?? ""), stat = String(b.stat ?? "");
    const found = (d?.props ?? []).map((p) => ({ p, stat: statFromMarket(g.league, p.market), line: Number(/-?\d+(?:\.\d+)?/.exec(p.line ?? "")?.[0]) })).find((x) => x.p.athleteId === want && x.stat === stat && Number.isFinite(x.line));
    if (!found || !found.stat) return NextResponse.json({ error: "That player prop is not posted for this game." }, { status: 400 });
    if (b.line !== undefined && b.line !== "" && Number(b.line) !== found.line) return NextResponse.json({ error: `Posted line is ${found.line}.` }, { status: 400 });
    pick = buildOwnerPropPick(g, slot as OwnerSlot, { athleteId: found.p.athleteId, name: found.p.name, team: found.p.team, stat: found.stat, statLabel: statLabel(g.league, found.stat), line: found.line, provider: d?.propProvider ?? null }, String(b.side ?? ""), String(b.note ?? ""), sportsDate());
  } else {
    pick = buildOwnerPick(g, slot as OwnerSlot, market as OwnerMarket, String(b.side ?? ""), String(b.note ?? ""), sportsDate());
  }
  if (typeof pick === "string") return NextResponse.json({ error: pick }, { status: 400 });
  if (agent) pick.postedBy = "assistant for owner";
  if (b.dryRun === "1") return NextResponse.json({ ok: true, dryRun: true, pick, text: ownerPickText(pick) });
  if (agent) console.log(`[ownerpick] posted by assistant for owner: ${pick.slot} ${pick.league} ${ownerPickText(pick)}`);
  const err = await saveOwnerPick(pick);
  if (err) return NextResponse.json({ error: err }, { status: 409 });
  // Quiet: only the VIP slot, only to VIP accounts that opted into VIP drop alerts (off by default), silent.
  if (slot === "vip" && b.notify === "1") {
    await vipPush("vipdrop", isVipUid, () => ({ title: `💎 ${DAILY_PICK_NAME} is in`, body: `Today's VIP ${DAILY_PICK_NAME} is posted. Not a guarantee.`, url: "/vip", tag: `ownerpick:${pick.date}` })).catch(() => 0);
  }
  return NextResponse.json({ ok: true, pick, text: ownerPickText(pick) });
}
