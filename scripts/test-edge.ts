import assert from "node:assert/strict";
import { edgeCheck, formLines, noVig, parseAmerican } from "../src/lib/edge";

assert.equal(parseAmerican("-150"), -150);
assert.equal(parseAmerican("+130"), 130);
assert.equal(parseAmerican("EVEN"), 100);
assert.equal(parseAmerican(""), null);
assert.equal(parseAmerican("-50"), null);

const nv = noVig("-150", "+130")!;
assert.ok(Math.abs(nv.home + nv.away - 100) < 0.2, "no-vig sums to 100");
assert.ok(nv.home > 55 && nv.home < 60);
assert.ok(nv.hold > 0);
assert.equal(noVig(null, "+130"), null);

const e = edgeCheck({ home: 70, away: 30 }, { homeMl: "-150", awayMl: "+130" }, { home: "BUF", away: "MIA" })!;
assert.equal(e.lean?.team, "BUF");
assert.ok(e.lean!.gap > 10);
const flat = edgeCheck({ home: 58, away: 42 }, { homeMl: "-150", awayMl: "+130" }, { home: "BUF", away: "MIA" })!;
assert.equal(flat.lean, null);
assert.equal(edgeCheck(null, { homeMl: "-150", awayMl: "+130" }, { home: "A", away: "B" }), null);

const fl = formLines(
  [
    { team: "BUF", label: "@ MIA", result: "W", score: "27-20" },
    { team: "BUF", label: "vs NYJ", result: "W", score: "30-10" },
    { team: "BUF", label: "vs NE", result: "L", score: "24-17" },
    { team: "MIA", label: "vs BUF", result: "L", score: "27-20" },
  ],
  ["BUF", "MIA"]
);
assert.deepEqual(
  { w: fl[0].w, l: fl[0].l, home: fl[0].home, away: fl[0].away, streak: fl[0].streak, avgFor: fl[0].avgFor, avgAgainst: fl[0].avgAgainst },
  { w: 2, l: 1, home: "1-1", away: "1-0", streak: "W2", avgFor: 24.7, avgAgainst: 18 }
);
assert.equal(fl[1].avgFor, 20);
console.log("edge ok");
