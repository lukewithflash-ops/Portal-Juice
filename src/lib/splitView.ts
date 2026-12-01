/**
 * Public money-vs-tickets view and game matching for DraftKings Network splits. Pure functions (tested).
 */
import type { DkSplitEvent, DkSplitRow } from "@/lib/teamDataCore";

export type SplitKind = "spread" | "total" | "moneyline";

export const splitKind = (name: string): SplitKind | null =>
  /total/i.test(name) ? "total" : /spread|puck|run line/i.test(name) ? "spread" : /money/i.test(name) ? "moneyline" : null;

/** Money % must beat ticket % by this many points to earn the Sharp lean tag. */
export const SHARP_GAP = 10;

export type PublicSplitRow = { side: string; odds: string; handle: number; bets: number; sharp: boolean };
export type PublicSplitMarket = { name: string; kind: SplitKind; rows: PublicSplitRow[] };
export type PublicSplit = { markets: PublicSplitMarket[] };
export type SplitEventLite = { away: string; home: string; awayAbbr: string | null; homeAbbr: string | null; markets: PublicSplitMarket[] };
export type SplitsBoard = { at: string | null; leagues: Record<string, { at: string; events: SplitEventLite[] }> };

/** Drop one-sided / thin markets (100% on one side) so we never render junk bars. */
export function usableRows(rows: DkSplitRow[]): DkSplitRow[] | null {
  if (rows.length !== 2) return null;
  if (rows.some((r) => r.handle >= 100 || r.bets >= 100)) return null;
  return rows;
}

export function publicMarkets(ev: Pick<DkSplitEvent, "markets">): PublicSplitMarket[] {
  const out: PublicSplitMarket[] = [];
  for (const m of ev.markets) {
    const kind = splitKind(m.name);
    const rows = usableRows(m.rows);
    if (!kind || !rows) continue;
    out.push({
      name: m.name,
      kind,
      rows: rows.map((r) => ({ side: r.side, odds: r.odds, handle: r.handle, bets: r.bets, sharp: r.handle - r.bets >= SHARP_GAP })),
    });
  }
  return out;
}

export function publicSplit(ev: DkSplitEvent | null | undefined): PublicSplit | null {
  if (!ev) return null;
  const markets = publicMarkets(ev);
  return markets.length ? { markets } : null;
}

export function liteEvent(ev: DkSplitEvent): SplitEventLite | null {
  const markets = publicMarkets(ev);
  if (!markets.length) return null;
  return { away: ev.away, home: ev.home, awayAbbr: ev.awayAbbr, homeAbbr: ev.homeAbbr, markets };
}

const nick = (s: string) => s.trim().split(/\s+/).pop()?.toLowerCase() ?? "";
const compact = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const namesMatch = (a: string, b: string) => {
  const ca = compact(a);
  const cb = compact(b);
  if (!ca || !cb) return false;
  // startsWith, not includes: "state" must not match "Murray State".
  return ca === cb || ca.startsWith(cb) || cb.startsWith(ca);
};

export type SplitTarget = { homeAbbr: string; awayAbbr: string; homeName: string; awayName: string };

/** Match a DK event to an ESPN game: abbreviations, then full names (college), then a unique nickname. */
export function matchSplitEvent<T extends { away: string; home: string; awayAbbr: string | null; homeAbbr: string | null }>(events: T[], g: SplitTarget): T | null {
  const byAbbr = events.find((e) => e.homeAbbr && e.awayAbbr && e.homeAbbr === g.homeAbbr && e.awayAbbr === g.awayAbbr);
  if (byAbbr) return byAbbr;
  const byName = events.find((e) => namesMatch(e.home, g.homeName) && namesMatch(e.away, g.awayName));
  if (byName) return byName;
  const nickHits = events.filter((e) => nick(e.home) === nick(g.homeName) && nick(e.away) === nick(g.awayName));
  return nickHits.length === 1 ? nickHits[0] : null;
}

/** ncaam (ESPN / sports chip) shares the ncaab DK board. */
export function splitsLeague(lg: string): string {
  return lg === "ncaam" ? "ncaab" : lg;
}

export function lookupSplit(board: SplitsBoard | null | undefined, lg: string, g: SplitTarget): PublicSplit | null {
  if (!board) return null;
  const ev = matchSplitEvent(board.leagues[splitsLeague(lg)]?.events ?? [], g);
  return ev ? { markets: ev.markets } : null;
}
