/**
 * VIP Phase 1 rules (src/lib/vipRules.ts + vipCore.qualifies) and Portal Pick price storage.
 *   npx tsx scripts/test-vip-rules.ts
 */
import assert from "node:assert/strict";
import { VIP_PAUSED_MARKETS, VIP_SHORT_FAV_MIN_EDGE, VIP_TOTAL_MIN_EDGE, isPuckLine, isShortFav, vipRule, vipRuleBlock } from "../src/lib/vipRules";
import { qualifies, toVip, type Candidate } from "../src/lib/vipCore";
import { choosePortalPick, gradePortalPick } from "../src/lib/portalPick";
import { buildOfficialBoard, rowFromPortal, rowFromVip } from "../src/lib/officialRecord";
import type { FactorCtx } from "../src/lib/whyCore";
import type { Game } from "../src/lib/slate";
import type { PortalPick } from "../src/lib/portalPick";

let n = 0;
const t = (name: string, fn: () => void) => {
  fn();
  n++;
  console.log(`ok - ${name}`);
};

const blocked = (league: string, kind: string, odds: number | null, edge: number | null = 99) => vipRuleBlock({ league, kind, odds }, edge);

// ---------- pure rules ----------
t("paused markets: NHL + NCAAF totals, NFL + NCAAF spreads are blocked at any edge", () => {
  assert.equal(VIP_PAUSED_MARKETS.length, 4);
  for (const [lg, k] of [["nhl", "total"], ["ncaaf", "total"], ["nfl", "spread"], ["ncaaf", "spread"]] as const) {
    for (const odds of [-110, -125, -180, 120]) assert.ok(blocked(lg, k, odds), `${lg} ${k} ${odds}`);
    assert.equal(vipRule({ league: lg.toUpperCase(), kind: k, odds: -110 }).ok, false, "league case-insensitive");
  }
});

t("kept winners stay open: NHL puck lines, ML favorites -151+, NFL/NCAAF moneylines", () => {
  assert.equal(blocked("nhl", "spread", -110, null), null, "puck line at -110 needs no extra edge");
  assert.equal(blocked("nhl", "spread", -148, null), null, "puck line at -148 is exempt from the short-favorite band");
  assert.equal(blocked("nhl", "spread", 130, null), null);
  assert.ok(isPuckLine({ league: "nhl", kind: "spread" }) && !isPuckLine({ league: "nba", kind: "spread" }) && !isPuckLine({ league: "nhl", kind: "moneyline" }));
  for (const odds of [-151, -180, -200, -420]) assert.equal(blocked("nba", "moneyline", odds, null), null, `ML ${odds}`);
  assert.equal(blocked("ncaaf", "moneyline", -180, null), null);
  assert.equal(blocked("nfl", "moneyline", -180, null), null);
  assert.equal(blocked("nhl", "moneyline", 120, null), null, "underdogs untouched");
});

t("short favorites: -101..-150 band edges", () => {
  assert.ok(isShortFav(-101) && isShortFav(-150) && !isShortFav(-100) && !isShortFav(-151) && !isShortFav(120) && !isShortFav(null));
});

t("short favorites -116..-150 are paused for moneylines, spreads and totals", () => {
  for (const k of ["moneyline", "spread", "total"]) for (const odds of [-116, -125, -135, -150]) assert.match(blocked("nba", k, odds) ?? "", /-116 to -150/, `${k} ${odds}`);
  assert.match(blocked("nhl", "moneyline", -140) ?? "", /-116 to -150/);
});

t("short favorites -101..-115 need the stronger edge", () => {
  assert.equal(VIP_SHORT_FAV_MIN_EDGE, 6);
  for (const k of ["moneyline", "spread"]) {
    for (const odds of [-101, -110, -115]) {
      assert.ok(blocked("nba", k, odds, 5.9), `${k} ${odds} at 5.9`);
      assert.ok(blocked("nba", k, odds, null), "null edge fails the gate");
      assert.equal(blocked("nba", k, odds, 6), null, `${k} ${odds} at 6`);
    }
  }
  assert.equal(vipRule({ league: "nba", kind: "spread", odds: -110 }).ok && (vipRule({ league: "nba", kind: "spread", odds: -110 }) as { minEdge: number }).minEdge, 6);
});

t("other totals (NBA, NFL, MLB) need a materially higher edge", () => {
  assert.equal(VIP_TOTAL_MIN_EDGE, 7);
  for (const lg of ["nba", "nfl", "mlb"]) {
    assert.ok(blocked(lg, "total", -110, 6.9), `${lg} total at 6.9`);
    assert.ok(blocked(lg, "total", 105, 5.5), `${lg} plus-money total at 5.5`);
    assert.equal(blocked(lg, "total", -110, 7), null);
    assert.equal(blocked(lg, "total", 105, 7.2), null);
  }
});

t("props are out of scope for these rules", () => {
  assert.equal(blocked("nba", "prop", -120, null), null);
  assert.equal(blocked("nhl", "prop", -140, null), null);
});

t("no price: only gates that need an edge apply, price bands do not guess", () => {
  assert.equal(blocked("nba", "moneyline", null, null), null, "qualifies() separately refuses a leg with no DK price");
});

// ---------- qualifies() integration ----------
const now = Date.parse("2026-10-17T12:00:00Z");
const ctx = (o: Partial<FactorCtx> = {}): FactorCtx => ({
  injuries: [],
  move: null,
  splits: null,
  home: "BEE",
  away: "AAY",
  league: "nba",
  form: { home: { w: 1, l: 4, t: 0, pf: 0, pa: 0, homeW: 0, homeL: 0, awayW: 0, awayL: 0 }, away: { w: 4, l: 1, t: 0, pf: 0, pa: 0, homeW: 0, homeL: 0, awayW: 0, awayL: 0 } },
  juices: { homeSpreadJuice: -110, awaySpreadJuice: -110, overJuice: -110, underJuice: -110, homeMl: -110, awayMl: -110 },
  ...o,
});
function cand(o: { league: string; kind: "spread" | "moneyline" | "total"; odds: number; ctx: FactorCtx; side?: "home" | "away"; pick?: "over" | "under" }): Candidate {
  const leg = { league: o.league, gameId: "1", kind: o.kind, side: o.kind === "total" ? undefined : (o.side ?? "away"), pick: o.kind === "total" ? (o.pick ?? "over") : undefined, line: o.kind === "moneyline" ? null : -2.5 } as Candidate["leg"];
  return {
    leg,
    report: { title: "t", sub: "s", league: o.league, gameId: "1", sameGameKey: "", facts: [], pros: [1, 2, 3, 4].map((i) => ({ text: `pro ${i}`, weight: 5 - i })), cons: [], score: 5, lean: "strong", implied: null, odds: o.odds },
    recent: { hits: 9, games: 10, what: "covered 9 of last 10" },
    game: { label: "A @ B", start: "2026-10-17T20:00:00Z", home: "BEE", away: "AAY", state: "pre", provider: "DraftKings" },
    ctx: o.ctx,
  };
}
const why = (c: Candidate) => {
  const v = qualifies(c, now);
  return v.ok ? null : v.why;
};

t("qualifies: NHL totals and NCAAF totals are paused even with a huge edge", () => {
  const nhl = cand({ league: "nhl", kind: "total", odds: -110, ctx: ctx({ league: "nhl" }) });
  assert.match(why(nhl) ?? "", /NHL totals paused|lean|edge|reasons/, "reaches a rule or an earlier check");
  // Use a leg that clears every other bar so the rule is what blocks it.
  const strong = (league: string, kind: "total" | "spread") => cand({ league, kind, odds: -110, ctx: ctx({ league, rest: { home: "B2B", away: "2d" }, pace: { homePpg: 120, homePapg: 118, awayPpg: 119, awayPapg: 117 } as never, total: 225 }) });
  assert.match(why(strong("nhl", "total")) ?? "", /NHL totals paused/);
  assert.match(why(strong("ncaaf", "total")) ?? "", /NCAAF totals paused/);
  assert.match(why(strong("nfl", "spread")) ?? "", /NFL spreads paused/);
  assert.match(why(strong("ncaaf", "spread")) ?? "", /NCAAF spreads paused/);
});

t("qualifies: NBA spread at -110 needs 6%+ edge; -125 is paused outright", () => {
  const weak = cand({ league: "nba", kind: "spread", odds: -110, ctx: ctx() });
  const v = qualifies(weak, now);
  assert.equal(v.ok, false);
  assert.match((v as { why: string }).why, /short favorite needs 6%\+ edge/, "edge 5 clears the old 3% bar but not the new 6%");
  const strong = cand({ league: "nba", kind: "spread", odds: -110, ctx: ctx({ rest: { home: "B2B", away: "2d" } }) });
  const ok = qualifies(strong, now);
  assert.equal(ok.ok, true, JSON.stringify(ok));
  assert.ok(ok.ok && (ok.edge ?? 0) >= 6);
  const mid = cand({ league: "nba", kind: "spread", odds: -125, ctx: ctx({ rest: { home: "B2B", away: "2d" }, juices: { homeSpreadJuice: -105, awaySpreadJuice: -125 } }) });
  assert.match(why(mid) ?? "", /-116 to -150/);
});

t("qualifies: NHL puck line is exempt from the short-favorite band", () => {
  const puck = cand({ league: "nhl", kind: "spread", odds: -148, ctx: ctx({ league: "nhl", rest: { home: "B2B", away: "2d" }, juices: { homeSpreadJuice: 125, awaySpreadJuice: -148 } }) });
  const v = qualifies(puck, now);
  assert.equal(v.ok, true, JSON.stringify(v));
});

t("qualifies: ML favorite -151+ keeps the baseline bar; -135 moneyline is paused", () => {
  const fav = cand({ league: "nba", kind: "moneyline", odds: -180, ctx: ctx({ juices: { homeMl: 150, awayMl: -180 }, rest: { home: "B2B", away: "2d" } }) });
  const v = qualifies(fav, now);
  assert.equal(v.ok, true, JSON.stringify(v));
  const short = cand({ league: "nba", kind: "moneyline", odds: -135, ctx: ctx({ juices: { homeMl: 115, awayMl: -135 }, rest: { home: "B2B", away: "2d" } }) });
  assert.match(why(short) ?? "", /-116 to -150/);
});

t("qualifies: NBA total below 7% edge is blocked (old bar was 5%)", () => {
  const weakTotal = cand({ league: "nba", kind: "total", odds: -110, ctx: ctx({ pace: { homePpg: 118, homePapg: 117, awayPpg: 119, awayPapg: 116 } as never, total: 222 }) });
  const v = qualifies(weakTotal, now);
  assert.equal(v.ok, false, JSON.stringify(v));
  assert.match((v as { why: string }).why, /totals need 7%\+ edge/);
});

t("qualifies: an NFL total with 7%+ edge still publishes (board not starved)", () => {
  const strongTotal = cand({
    league: "nfl",
    kind: "total",
    odds: -110,
    ctx: ctx({ league: "nfl", pace: { homePpg: 18, homePapg: 17, awayPpg: 17, awayPapg: 16 } as never, total: 44.5, weather: "Wind 18 mph", indoor: false, move: { spreadHome: null, spreadHomeOpen: null, total: 44.5, totalOpen: 46 } }),
  });
  strongTotal.leg = { ...strongTotal.leg, pick: "under", line: 44.5 };
  const v = qualifies(strongTotal, now);
  assert.equal(v.ok, true, JSON.stringify(v));
  assert.ok(v.ok && (v.edge ?? 0) >= 7);
});

t("toVip stores the exact American price", () => {
  const c = cand({ league: "nba", kind: "moneyline", odds: -180, ctx: ctx({ juices: { homeMl: 150, awayMl: -180 }, rest: { home: "B2B", away: "2d" } }) });
  const v = qualifies(c, now);
  assert.ok(v.ok);
  const p = toVip(c, v as never, "20261017", new Date(now));
  assert.equal(p.odds, -180);
  assert.equal(typeof p.odds, "number");
});

// ---------- Portal Pick price storage ----------
const price = (o: Record<string, unknown>) => ({ provider: "DraftKings", total: null, overJuice: null, underJuice: null, spreadDetail: null, homeSpread: null, awaySpread: null, homeSpreadJuice: null, awaySpreadJuice: null, homeMl: null, awayMl: null, spreadHome: null, totalOpen: null, spreadHomeOpen: null, ...o });
const game = (id: string, p: Record<string, unknown>) => ({ id, league: "nba", state: "pre", start: "2026-10-09T02:00Z", away: { abbr: "SAC" }, home: { abbr: "LAL" }, price: price(p) }) as unknown as Game;
const lockAt = new Date("2026-10-08T17:00:00Z");

t("portal pick: Over stores the Over price, Under stores the Under price", () => {
  const over = choosePortalPick([game("1", { total: 229.5, totalOpen: 228, overJuice: "-115", underJuice: "-105" })], "2026-10-08", lockAt)!;
  assert.equal(over.side, "Over");
  assert.equal(over.odds, -115);
  const under = choosePortalPick([game("1", { total: 226.5, totalOpen: 228, overJuice: "-115", underJuice: "+100" })], "2026-10-08", lockAt)!;
  assert.equal(under.side, "Under");
  assert.equal(under.odds, 100);
  assert.equal(under.lockedAt, lockAt.toISOString());
});

t("portal pick: spread stores the price of the picked side (home or away)", () => {
  const home = choosePortalPick([game("1", { spreadHome: -10.5, spreadHomeOpen: -6.5, homeSpreadJuice: "-108", awaySpreadJuice: "-112" })], "2026-10-08", lockAt)!;
  assert.equal(home.side, "LAL");
  assert.equal(home.odds, -108);
  const away = choosePortalPick([game("1", { spreadHome: -4.5, spreadHomeOpen: -6.5, homeSpreadJuice: "-108", awaySpreadJuice: "-112" })], "2026-10-08", lockAt)!;
  assert.equal(away.side, "SAC");
  assert.equal(away.odds, -112);
});

t("portal pick: no posted price stays null (nothing invented), still grades", () => {
  const p = choosePortalPick([game("1", { total: 229.5, totalOpen: 228 })], "2026-10-08", lockAt)!;
  assert.equal(p.odds, null);
  assert.equal(gradePortalPick(p, 120, 120), "hit");
});

const stored = (o: Partial<PortalPick>): PortalPick => ({ date: "20261110", league: "nba", gameId: "9", label: "SAC @ LAL", awayAbbr: "SAC", homeAbbr: "LAL", kind: "total", side: "Over", line: 229.5, open: 228, homeSpread: null, provider: "DraftKings", start: "2026-11-10T03:00:00Z", homework: "", result: "hit", final: "SAC 120 – LAL 120", ...o }) as PortalPick;

t("record: a stored price drives units/ROI exactly; a legacy pick falls back to no units", () => {
  const priced = rowFromPortal(stored({ odds: -115, lockedAt: "2026-11-09T17:00:00Z" }))!;
  assert.equal(priced.odds, -115);
  assert.equal(priced.oddsText, "-115");
  assert.equal(priced.units, 0.87, "win at -115 = +0.87u");
  const lost = rowFromPortal(stored({ odds: 105, result: "miss", lockedAt: "2026-11-09T17:00:00Z" }))!;
  assert.equal(lost.units, -1);
  const plus = rowFromPortal(stored({ odds: 105 }))!;
  assert.equal(plus.units, 1.05);
  const legacy = rowFromPortal(stored({}))!;
  assert.equal(legacy.odds, null);
  assert.equal(legacy.units, null);
  assert.equal(legacy.postedAt, null, "legacy rows keep their old shape");
  assert.equal(rowFromPortal(stored({ odds: null }))!.units, null);
  assert.equal(rowFromPortal(stored({ odds: 7 as never }))!.odds, null, "not an American price: ignored, not trusted");
  const board = buildOfficialBoard([priced, lost, legacy], Date.parse("2026-12-01T00:00:00Z"));
  const portal = board.byKind.find((b) => b.key === "portal")!.tally;
  assert.equal(portal.n, 3);
  assert.equal(portal.counted, 2, "only the two priced picks count toward units/ROI");
  assert.equal(portal.units, -0.13);
});

t("record: VIP row uses the price stored at lock time", () => {
  const c = cand({ league: "nba", kind: "moneyline", odds: -180, ctx: ctx({ juices: { homeMl: 150, awayMl: -180 }, rest: { home: "B2B", away: "2d" } }) });
  const p = toVip(c, qualifies(c, now) as never, "20261017", new Date(now));
  const row = rowFromVip({ ...p, result: "win", final: "x", gradedAt: "2026-10-18T00:00:00Z" })!;
  assert.equal(row.odds, -180);
  assert.equal(row.units, 0.56);
});

console.log(`${n} passed`);
