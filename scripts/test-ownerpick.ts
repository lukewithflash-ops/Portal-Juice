import assert from "node:assert";
import { buildOwnerPick, gradeOwnerPick, mergeOwnerDay, ownerPickKey, ownerRecord, ownerPickText, parseOwnerDay } from "../src/lib/ownerPick";
const g = { id: "1", league: "nba", leagueLabel: "NBA", start: "2099-01-01T00:00:00Z", state: "pre", away: { abbr: "BOS" }, home: { abbr: "NYK" },
  price: { provider: "DraftKings", total: 220.5, overJuice: "-110", underJuice: "-110", homeSpread: "-3.5", awaySpread: "+3.5", homeSpreadJuice: "-108", awaySpreadJuice: "-112", homeMl: "-160", awayMl: "+135", spreadHome: -3.5, totalOpen: null, spreadHomeOpen: null, spreadDetail: null } } as never;
const s = buildOwnerPick(g, "free", "spread", "BOS", " ok ", "20261026");
assert.ok(typeof s !== "string"); assert.equal(s.line, 3.5); assert.equal(s.odds, "-112"); assert.equal(ownerPickText(s), "BOS +3.5");
assert.equal(gradeOwnerPick(s, 100, 103), "hit"); assert.equal(gradeOwnerPick(s, 100, 104), "miss");
const t = buildOwnerPick(g, "vip", "total", "Under", "", "20261026"); assert.ok(typeof t !== "string"); assert.equal(gradeOwnerPick(t, 100, 100), "hit");
const m = buildOwnerPick(g, "vip", "ml", "NYK", "", "20261026"); assert.ok(typeof m !== "string"); assert.equal(m.odds, "-160"); assert.equal(gradeOwnerPick(m, 99, 100), "hit");
assert.equal(typeof buildOwnerPick({ ...(g as object), price: { ...(g as { price: object }).price, provider: "ESPN BET" } } as never, "free", "ml", "NYK", "", "d"), "string");
assert.equal(typeof buildOwnerPick(g, "free", "ml", "LAL", "", "d"), "string");
const r = ownerRecord([{ date: "3", result: "hit" }, { date: "2", result: "push" }, { date: "1", result: "hit" }, { date: "0", result: "miss" }, { date: "4", result: null }]);
assert.deepEqual(r, { w: 2, l: 1, p: 1, rate: 66.7, streak: "W2" });
const past = { ...(g as object), start: new Date(Date.now() - 60000).toISOString() } as never;
assert.equal(buildOwnerPick(past, "free", "ml", "NYK", "", "d"), "That game has started.");
assert.equal(buildOwnerPick(g, "free", "ml", "NYK", "", "d", new Date("2099-01-01T00:00:00Z")), "That game has started.");
const legacy = JSON.stringify(s);
assert.equal(parseOwnerDay(legacy).length, 1);
assert.equal(parseOwnerDay(JSON.stringify([s, t])).length, 2);
assert.deepEqual(parseOwnerDay(null), []);
assert.equal(ownerPickKey(s), "1:spread:BOS");
const day = mergeOwnerDay([s], { ...s, note: "updated" });
assert.equal(day.replaced, true); assert.equal(day.picks[0].note, "updated"); assert.equal(day.picks.length, 1);
const added = mergeOwnerDay([s], t);
assert.equal(added.picks.length, 2); assert.equal(added.replaced, false);
const sameDay = ownerRecord([
  { date: "2026-11-29", postedAt: "2026-11-29T18:00:00Z", result: "hit" },
  { date: "2026-11-29", postedAt: "2026-11-29T17:00:00Z", result: "miss" },
]);
assert.equal(sameDay.streak, "W1");
assert.deepEqual(sameDay, { w: 1, l: 1, p: 0, rate: 50, streak: "W1" });
import { agentAuthorized } from "../src/lib/ownerAgent";
const sec = "x".repeat(40);
assert.equal(agentAuthorized(sec, sec), true); assert.equal(agentAuthorized("y".repeat(40), sec), false);
assert.equal(agentAuthorized(null, sec), false); assert.equal(agentAuthorized("short", "short"), false); assert.equal(agentAuthorized(sec, undefined), false);
console.log("ownerpick ok");

import { buildOwnerPropPick } from "../src/lib/ownerPick";
import { rowFromOwner } from "../src/lib/officialRecord";
const pp = buildOwnerPropPick(g, "free", { athleteId: "3112335", name: "Jalen Brunson", team: "NYK", stat: "pts", statLabel: "Points", line: 26.5, provider: "ESPN" }, "Over", "", "20261026");
assert.ok(typeof pp !== "string"); assert.equal(pp.odds, null); assert.equal(ownerPickText(pp), "Jalen Brunson Over 26.5 Points");
assert.equal(ownerPickKey(pp), "1:prop:3112335:pts");
assert.equal(typeof buildOwnerPropPick(g, "free", { athleteId: "1", name: "X", team: "NYK", stat: "pts", statLabel: "Points", line: 20.5, provider: null }, "BOS", "", "d"), "string");
const prow = rowFromOwner({ ...pp, result: "hit", final: "BOS 100 – NYK 110" }, "choice-free");
assert.ok(prow && prow.prop === true && prow.result === "win" && prow.units === null);
const grow = rowFromOwner({ ...(s as object), result: "miss", final: "x" } as never, "choice-free");
assert.ok(grow && !grow.prop);
console.log("ownerpick props ok");
