import assert from "node:assert/strict";
import { factorAdjustments, juiceBlocked, JUICE_CAP, JUICE_HARD_CAP, JUICE_CAP_EDGE, legEdge, marketNoVig, noVigPair, oneSidedNoVig, publishMinEdge, shrinkHitRate } from "../src/lib/pickEdge";
import { formSideOf, type FactorCtx } from "../src/lib/whyCore";
import type { LegInput } from "../src/lib/breakdown";

const nv = noVigPair(-110, -110)!;
assert.equal(nv.a, 50);
assert.equal(nv.b, 50);
const ml = noVigPair(-150, 130)!;
assert.ok(ml.a > 55 && ml.a < 61);
assert.equal(Math.round(ml.a + ml.b), 100);
assert.equal(noVigPair(-150, null), null);
assert.equal(oneSidedNoVig(-120), 50);

const awayMl: LegInput = { league: "nba", gameId: "1", kind: "moneyline", side: "away" };
const homeMl: LegInput = { league: "nba", gameId: "1", kind: "moneyline", side: "home" };
const tot: LegInput = { league: "nhl", gameId: "1", kind: "total", pick: "over", line: 5.5 };
const ncaaf: LegInput = { league: "ncaaf", gameId: "1", kind: "spread", side: "away", line: 3 };
const prop: LegInput = { league: "nba", gameId: "1", kind: "prop", athleteName: "X", stat: "points", line: 20.5, pick: "over" };

assert.equal(publishMinEdge(awayMl), 3);
assert.equal(publishMinEdge(homeMl), 5);
assert.equal(publishMinEdge(tot), 5);
assert.equal(publishMinEdge(ncaaf), 5);
assert.equal(juiceBlocked(-199, 0), null);
assert.equal(juiceBlocked(-201, 3), "price too short");
assert.equal(juiceBlocked(-201, JUICE_CAP_EDGE), null);
assert.equal(juiceBlocked(JUICE_HARD_CAP, 20), "price too short");
assert.equal(juiceBlocked(JUICE_HARD_CAP - 1, 20), "price too short");
assert.ok(JUICE_CAP === -200);

assert.equal(marketNoVig(homeMl, -150, { homeMl: -150, awayMl: 130 }), ml.a);
assert.equal(marketNoVig(awayMl, 130, { homeMl: -150, awayMl: 130 }), ml.b);
assert.equal(marketNoVig(homeMl, -150, null), null, "ML without the other side has no no-vig market");
assert.equal(marketNoVig(prop, -120, null), 50);

const ev0 = legEdge(awayMl, -110, { injuries: [], move: null, splits: null, home: "B", away: "A", juices: { homeMl: -110, awayMl: -110 } }, null);
assert.equal(ev0.market, 50);
assert.equal(ev0.edge, 0);
assert.equal(ev0.ok, false);
assert.match(ev0.whyNot ?? "", /edge under 3/);

const evProp = legEdge(prop, -120, null, { hits: 9, games: 10 });
assert.equal(evProp.market, 50);
assert.ok(evProp.model != null && evProp.model >= 80);
assert.equal(evProp.ok, true);

const evShort = legEdge(prop, -300, null, { hits: 9, games: 10 });
assert.equal(evShort.ok, false);
assert.equal(evShort.whyNot, "price too short");

const form = (w: number, l: number) => formSideOf([
  ...Array.from({ length: w }, () => ({ result: "W", pf: 110, pa: 100, home: false })),
  ...Array.from({ length: l }, () => ({ result: "L", pf: 90, pa: 100, home: false })),
]);
const ctx: FactorCtx = {
  injuries: [],
  move: null,
  splits: null,
  home: "BOS",
  away: "NYK",
  league: "nba",
  rest: { home: "B2B", away: "3d rest" },
  form: { home: form(1, 4), away: form(4, 1) },
  juices: { homeMl: -150, awayMl: 130 },
};
const adjs = factorAdjustments(awayMl, ctx);
assert.ok(adjs.some((a) => /back-to-back/.test(a.text) && a.pts > 0));
assert.ok(adjs.some((a) => /Form:/.test(a.text) && a.pts > 0));
const evAway = legEdge(awayMl, 130, ctx, { hits: 4, games: 5 });
assert.ok(evAway.edge != null && evAway.edge >= 3, String(evAway.edge));
assert.equal(evAway.ok, true);

const evHome = legEdge(homeMl, -150, ctx, { hits: 4, games: 5 });
assert.ok(evHome.edge != null && evHome.edge < evHome.min);
assert.equal(evHome.ok, false);

const nflKey: LegInput = { league: "nfl", gameId: "1", kind: "spread", side: "away", line: 3 };
const keyAdj = factorAdjustments(nflKey, { injuries: [], move: null, splits: null, home: "KC", away: "BUF", league: "nfl" });
assert.ok(keyAdj.some((a) => /key number/.test(a.text) && a.pts > 0));

assert.equal(shrinkHitRate({ hits: 9, games: 10 }), 83.3);
assert.equal(shrinkHitRate({ hits: 2, games: 2 }), null);
console.log("pick edge ok");
