import "server-only";
import { getSlate } from "@/lib/espn";
import { sportsDate } from "@/lib/slate";
import { portalPickToday } from "@/lib/portalPickStore";
import { publicSplitsBoard } from "@/lib/teamData";
import { lookupSplit, type PublicSplitMarket } from "@/lib/splitView";
import { loadOfficialBoard } from "@/lib/officialRecordStore";
import { buildOfficialBoard, formatRecord, formatUnits, type OfficialRow, type OfficialTally } from "@/lib/officialRecord";
import type { PortalPick } from "@/lib/portalPick";

export const n1 = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10));
export const signed = (n: number) => (n > 0 ? `+${n1(n)}` : n1(n));

export function pickText(p: PortalPick): string {
  return p.kind === "total" ? `${p.side} ${n1(p.line)}` : `${p.side} ${signed(p.line)}`;
}

export type DailyCard = {
  date: string;
  pick: PortalPick | null;
  /** Public Bets % vs Money % for the market the pick is on (spread or total), when DraftKings split data matches. */
  market: PublicSplitMarket | null;
  splitAt: string | null;
  last7: OfficialTally;
  last30: OfficialTally;
  recent: OfficialRow[];
};

/** One free pick (the public-rule Portal Pick) with its public money split, plus the honest recent results. */
export async function loadDailyCard(): Promise<DailyCard> {
  const date = sportsDate();
  const [slate, board] = await Promise.all([getSlate(), loadOfficialBoard().catch(() => buildOfficialBoard([]))]);
  const { pick } = await portalPickToday(slate.games, date);
  let market: PublicSplitMarket | null = null;
  let splitAt: string | null = null;
  if (pick) {
    const g = slate.games.find((x) => x.id === pick.gameId);
    const sb = await publicSplitsBoard().catch(() => null);
    const sp = sb && g ? lookupSplit(sb, pick.league, { homeAbbr: g.home.abbr, awayAbbr: g.away.abbr, homeName: g.home.name, awayName: g.away.name }) : null;
    market = sp?.markets.find((m) => m.kind === pick.kind) ?? null;
    splitAt = market ? sb?.at ?? null : null;
  }
  return { date, pick, market, splitAt, last7: board.last7, last30: board.last30, recent: board.rows.slice(0, 10) };
}

export function tallyLine(t: OfficialTally): string {
  return t.n ? `${formatRecord(t)}${t.counted ? ` · ${formatUnits(t.units)}u` : ""}` : "none graded yet";
}
