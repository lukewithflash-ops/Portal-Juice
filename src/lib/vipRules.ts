/**
 * VIP model rules (Phase 1 tightening). Pure and dependency-free so the live selector (vipCore.qualifies)
 * and the audit backtest (scripts/backtest-vip-rules.ts) run the exact same code.
 *
 * Why: the 241-pick audit (Oct 17 – Dec 11 2026) had VIP at 88-87 (-22.65u, -12.9% ROI) while
 * Free Bettor's Choice was 6-0, VIP NHL puck lines 6-1 (+53%) and ML favorites -151+ were 38-15.
 * The drags were VIP totals (17-30, -15.8u), short favorites -101..-150 (53-70, -24.9u) and
 * NFL / NCAAF spreads. These rules only change which NEW picks get locked. Nothing already stored
 * or graded is touched.
 *
 * Rules, in order (first hit wins):
 *   1. PAUSED MARKETS: NHL totals, NCAAF totals, NFL spreads, NCAAF spreads are not published.
 *   2. SHORT FAVORITES: any non-prop leg priced -101..-150 (spreads, totals and moneylines at -110
 *      all land here):
 *        - -116..-150  -> not published (audit: 25-40, -20.7u, about -32% ROI).
 *        - -101..-115  -> published only with an after-vig edge of VIP_SHORT_FAV_MIN_EDGE (6) or more.
 *      NHL puck lines are exempt (audit: 6-1, +53% ROI). Prices -151 and longer, and underdogs, are untouched.
 *   3. OTHER TOTALS (NBA, NFL, MLB...): after-vig edge of VIP_TOTAL_MIN_EDGE (7) or more. Totals are 5 for everything
 *      else today, so this is a materially higher bar.
 * Player props are out of scope here: they have their own hit-rate gate in vipCore.
 */

export const VIP_SHORT_FAV_HI = -101;
export const VIP_SHORT_FAV_LO = -150;
/** Short favorites at -116 or longer than this price (-116..-150) are not published. */
export const VIP_SHORT_FAV_BAND_CUT = -115;
export const VIP_SHORT_FAV_MIN_EDGE = 6;
export const VIP_TOTAL_MIN_EDGE = 7;

/** league (lowercase) + kind. Edit this list to un-pause a market. */
export const VIP_PAUSED_MARKETS: readonly { league: string; kind: "total" | "spread"; why: string }[] = [
  { league: "nhl", kind: "total", why: "VIP NHL totals paused (audit 8-15, -8.9u)" },
  { league: "ncaaf", kind: "total", why: "VIP NCAAF totals paused (audit 5-8, -3.5u)" },
  { league: "nfl", kind: "spread", why: "VIP NFL spreads paused (audit 4-4, -0.5u)" },
  { league: "ncaaf", kind: "spread", why: "VIP NCAAF spreads paused (audit 3-7, -4.3u)" },
];

export type RuleLeg = { league: string; kind: string; odds: number | null | undefined };

/** ok:false = blocked outright. ok:true with minEdge = published only if the after-vig edge is at least that. */
export type RuleResult = { ok: false; why: string } | { ok: true; minEdge: number | null; reason: string | null };

export function isShortFav(odds: number | null | undefined): boolean {
  return odds != null && Number.isFinite(odds) && odds <= VIP_SHORT_FAV_HI && odds >= VIP_SHORT_FAV_LO;
}

/** NHL spreads are puck lines (+/-1.5). */
export function isPuckLine(leg: Pick<RuleLeg, "league" | "kind">): boolean {
  return leg.league.toLowerCase() === "nhl" && leg.kind === "spread";
}

export function vipRule(leg: RuleLeg): RuleResult {
  const league = leg.league.toLowerCase();
  const kind = leg.kind;
  if (kind === "prop") return { ok: true, minEdge: null, reason: null };
  const paused = VIP_PAUSED_MARKETS.find((m) => m.league === league && m.kind === kind);
  if (paused) return { ok: false, why: paused.why };
  let minEdge: number | null = null;
  let reason: string | null = null;
  if (isShortFav(leg.odds) && !isPuckLine({ league, kind })) {
    if ((leg.odds as number) < VIP_SHORT_FAV_BAND_CUT) return { ok: false, why: "short favorite -116 to -150 paused" };
    minEdge = VIP_SHORT_FAV_MIN_EDGE;
    reason = `short favorite needs ${VIP_SHORT_FAV_MIN_EDGE}%+ edge`;
  }
  if (kind === "total" && (minEdge == null || minEdge < VIP_TOTAL_MIN_EDGE)) {
    minEdge = VIP_TOTAL_MIN_EDGE;
    reason = `totals need ${VIP_TOTAL_MIN_EDGE}%+ edge`;
  }
  return { ok: true, minEdge, reason };
}

/** Full check against an after-vig edge. Null edge fails any edge gate. Returns the reason it was blocked, or null. */
export function vipRuleBlock(leg: RuleLeg, edge: number | null | undefined): string | null {
  const r = vipRule(leg);
  if (!r.ok) return r.why;
  if (r.minEdge != null && (edge == null || !Number.isFinite(edge) || edge < r.minEdge)) return r.reason ?? `edge under ${r.minEdge}%`;
  return null;
}
