import assert from "node:assert/strict";
import { hitWindows, hitStreak, cleared } from "../src/lib/hitRates";

const g = (v: number, home = true, opp = "DAL") => ({ date: "2026-11-01", value: v, home, opp });
const games = [g(30), g(20, false, "BOS"), g(25), g(28, false), g(10), g(31), g(26, true, "BOS")];
const w = hitWindows(games, 24.5, "over", "bos");
const by = Object.fromEntries(w.map((x) => [x.key, x]));
assert.equal(by.l5.hit, 3);
assert.equal(by.l5.n, 5);
assert.equal(by.l5.pct, 60);
assert.equal(by.l10.n, 7);
assert.equal(by.opp.label, "vs BOS");
assert.equal(by.opp.n, 2);
assert.equal(by.opp.hit, 1);
assert.equal(by.road.n, 2);
assert.equal(by.home.n, 5);
assert.equal(hitWindows([], 10, "over")[0].pct, null);
assert.equal(hitWindows([], 10, "over")[0].avg, null);
assert.equal(cleared(25, 25, "over"), null);
assert.deepEqual(hitStreak(games, 24.5, "over"), { kind: "hit", len: 1 });
assert.deepEqual(hitStreak([g(1), g(2), g(30)], 24.5, "under"), { kind: "hit", len: 2 });
// Pushes do not count toward pct.
assert.equal(hitWindows([g(25), g(30)], 25, "over")[0].pct, 100);
console.log("hitrates ok");
