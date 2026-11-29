import assert from "node:assert/strict";
import {
  americanStr,
  dash,
  defenseKeyForCategory,
  formStr,
  lineMove,
  notableRank,
  playerAngle,
  restStr,
  splitStr,
  spreadFor,
  statEdge,
} from "../src/lib/cheatSheetFormat";

assert.equal(dash(null), "—");
assert.equal(dash(""), "—");
assert.equal(dash("8-5"), "8-5");
assert.equal(formStr([]), "—");
assert.equal(formStr([{ result: "W" }, { result: "L" }, { result: "W" }]), "WLW");
assert.equal(splitStr([{ result: "W", home: true }, { result: "L", home: true }, { result: "W", home: false }], true), "1-1");
assert.equal(splitStr([{ result: "W", home: true }], false), "—");
assert.equal(spreadFor("KC", "BUF", -3.5), "KC -3.5");
assert.equal(spreadFor("KC", "BUF", 2.5), "BUF -2.5");
assert.equal(spreadFor("KC", "BUF", 0), "PK KC");
assert.equal(spreadFor("KC", "BUF", null), "—");
assert.equal(lineMove(-3.5, -2.5), "-3.5 (open -2.5)");
assert.equal(lineMove(-3.5, -3.5), "-3.5");
assert.equal(lineMove(null, -2.5), "—");
assert.equal(americanStr(-150), "-150");
assert.equal(americanStr(130), "+130");
assert.equal(americanStr(null), "—");
assert.equal(statEdge(22.1, 24.8, "low"), "home");
assert.equal(statEdge(22.1, 21.0, "low"), "away");
assert.equal(statEdge(22.1, 22.1, "low"), null);
assert.equal(statEdge(null, 21, "low"), null);
assert.equal(defenseKeyForCategory("Receiving Yards"), "passYds");
assert.equal(defenseKeyForCategory("Passing"), "passYds");
assert.equal(defenseKeyForCategory("Rushing Yards"), "rushYds");
assert.equal(defenseKeyForCategory("Opponent 3-Pointers"), "opp3p");
assert.equal(notableRank(28, 32), "soft");
assert.equal(notableRank(3, 32), "tough");
assert.equal(notableRank(16, 32), null);
assert.equal(notableRank(1, 8), "tough");

const angle = playerAngle(
  { name: "Hill", team: "away", category: "Receiving Yards" },
  [{ key: "passYds", label: "Pass yds allowed/g", homeRank: 28, awayRank: 4, of: 32, better: "low" }],
  "NYJ"
);
assert.ok(angle && angle.includes("Hill") && angle.includes("28 of 32") && angle.includes("softer"));
assert.equal(
  playerAngle(
    { name: "Hill", team: "away", category: "Receiving Yards" },
    [{ key: "passYds", label: "Pass yds allowed/g", homeRank: 16, awayRank: 4, of: 32, better: "low" }],
    "NYJ"
  ),
  null
);

// B2B: last game 20 hours before start
assert.equal(restStr("2026-11-28T20:00:00Z", "2026-11-29T16:00:00Z"), "B2B");
assert.equal(restStr("2026-11-23T20:00:00Z", "2026-11-29T20:00:00Z"), "6d rest");
assert.equal(restStr(null, "2026-11-29T20:00:00Z"), "—");

console.log("sheet format ok");
