import assert from "node:assert/strict";
import { milestoneItem, rankItem, runLength, STATS, streakItems, teamItems } from "../src/lib/milestonesCore";

const b = { league: "nba", gameId: "1", start: "2026-12-04T00:30Z", state: "pre" as const, team: "MIA", opp: "WSH", player: "Klay Thompson", athleteId: "6475" };
const threes = STATS.nba.find((d) => d.stat === "threes")!;
const rows = [
  { rank: 1, name: "Stephen Curry", value: 4291, active: true },
  { rank: 2, name: "James Harden", value: 3442, active: true },
  { rank: 3, name: "Ray Allen", value: 2973, active: false },
  { rank: 4, name: "Klay Thompson", value: 2972, active: true },
];
const r = rankItem(b, threes, 2972, 3.8, rows, new Map(), "x")!;
assert.equal(r.away, 2);
assert.match(r.headline, /2 threes to pass Ray Allen \(2,973\) for #3 all-time \(1 ties him\)/);
assert.equal(rankItem(b, threes, 2900, 3.8, rows, new Map(), "x"), null);
// live total replaces a stale active snapshot
assert.match(rankItem({ ...b, player: "X" }, threes, 3443, 3, rows, new Map([["jamesharden", 3445]]), "x")!.headline, /3445|3,445/);
const m = milestoneItem(b, threes, 2997, 3.8, "x")!;
assert.equal(m.target, 3000);
assert.equal(m.away, 3);
assert.equal(milestoneItem(b, threes, 2990, 3.8, "x"), null);
assert.equal(milestoneItem(b, threes, 398, 3.8, "x"), null); // under the 500 floor
assert.equal(runLength([1, 1, 0, 1], (x) => x === 1), 2);
const s = streakItems(b, [{ threes: 2, points: 22 }, { threes: 1, points: 25 }, { threes: 0, points: 30 }], "x");
assert.equal(s.length, 0);
const t = teamItems({ ...b, player: null, athleteId: null }, 4, [true, true, true, true, false], "x");
assert.deepEqual(t.map((x) => x.headline), ["MIA have won 4 straight", "MIA have covered 4 straight"]);
assert.deepEqual(teamItems({ ...b, player: null, athleteId: null }, -5, null, "x").map((x) => x.headline), ["MIA have lost 5 straight"]);
console.log("milestones ok");
