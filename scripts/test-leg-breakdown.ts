import assert from "node:assert/strict";
import { injuryFlag, injuryNote, normalizeStat, pendingMessage, statFromMarket, statLabel, PENDING_BREAKDOWN } from "../src/lib/breakdown";
import { parseGameLog } from "../src/lib/researchParse";

// NFL stat names: a kicker's "goals" are field goals, tackles and sacks are the defender's own.
assert.equal(statFromMarket("nfl", "goals"), "fieldGoalsMade");
assert.equal(statFromMarket("nfl", "Field Goals Made"), "fieldGoalsMade");
assert.equal(statFromMarket("nfl", "tackles"), "totalTackles");
assert.equal(statFromMarket("nfl", "Tackles + Assists"), "totalTackles");
assert.equal(statFromMarket("nfl", "solo tackles"), "soloTackles");
assert.equal(statFromMarket("nfl", "sacks"), "sacks");
assert.equal(statFromMarket("nfl", "kicking points"), "totalKickingPoints");
assert.equal(statFromMarket("nfl", "extra points made"), "extraPointsMade");
assert.equal(statFromMarket("nfl", "longest field goal"), "longFieldGoalMade");
assert.equal(statFromMarket("nfl", "rushing yards"), "rushingYards");
assert.equal(statFromMarket("nfl", "receiving yards"), "receivingYards");
assert.equal(statFromMarket("nfl", "passing yards"), "passingYards");
assert.equal(statFromMarket("nfl", "anytime touchdown scorer"), "anytimeTd");
assert.equal(statFromMarket("nfl", "first half tackles"), null); // a half prop is not the full-game log
// other sports unchanged
assert.equal(statFromMarket("nba", "points"), "points");
assert.equal(statFromMarket("nba", "3-pointers made"), "threePointFieldGoalsMade");
assert.equal(statFromMarket("nhl", "goals"), "goals");
assert.equal(statFromMarket("nba", "field goals made"), "fieldGoalsMade");
assert.equal(statFromMarket("epl", "goals"), "totalGoals");
// a saved soccer-style key on a football slip is repaired
assert.equal(normalizeStat("nfl", "totalGoals", "goals"), "fieldGoalsMade");
assert.equal(normalizeStat("nfl", "goals"), "fieldGoalsMade");
assert.equal(normalizeStat("nhl", "goals"), "goals");
assert.equal(normalizeStat("epl", "totalGoals"), "totalGoals");
assert.equal(statLabel("nfl", "fieldGoalsMade"), "Field goals made");
assert.equal(statLabel("nfl", "totalTackles"), "Tackles");

// Real ESPN game-log shapes: the kicker's FG made ("3-3" counts makes) and the linebacker's tackles.
const kicker = { names: ["fieldGoalsMade-fieldGoalAttempts", "totalKickingPoints"], events: { a: { gameDate: "2026-11-29T18:00Z", atVs: "vs", opponent: { abbreviation: "TEN" } }, b: { gameDate: "2026-11-22T18:00Z", atVs: "@", opponent: { abbreviation: "HOU" } } }, seasonTypes: [{ displayName: "2026 Regular Season", categories: [{ events: [{ eventId: "a", stats: ["3-3", "13"] }, { eventId: "b", stats: ["0-1", "4"] }] }] }] };
assert.deepEqual(parseGameLog(kicker, "fieldGoalsMade").map((g) => g.value), [3, 0]);
assert.deepEqual(parseGameLog(kicker, "totalKickingPoints").map((g) => g.value), [13, 4]);
const lb = { names: ["totalTackles", "soloTackles", "sacks"], events: { a: { gameDate: "2026-11-29T18:00Z", atVs: "@", opponent: { abbreviation: "DAL" } } }, seasonTypes: [{ displayName: "2026 Regular Season", categories: [{ events: [{ eventId: "a", stats: ["9", "4", "0"] }] }] }] };
assert.deepEqual(parseGameLog(lb, "totalTackles").map((g) => g.value), [9]);

// "Closer to game time" only while the game is hours away.
const now = Date.parse("2026-12-06T12:00:00Z");
const facts = [{ label: "Game log", value: "Not enough data: ESPN has no tackles game log for X" }];
assert.equal(pendingMessage({ facts, gameState: "in" }, now).includes("closer to game time"), false);
assert.equal(pendingMessage({ facts, gameState: "pre", gameStart: "2026-12-06T13:00:00Z" }, now).includes("closer to game time"), false); // near kickoff
assert.equal(pendingMessage({ facts, gameState: "pre", gameStart: "2026-12-06T21:00:00Z" }, now), PENDING_BREAKDOWN);
assert.match(pendingMessage({ facts, gameState: "in" }, now), /ESPN has no tackles game log for X/);
// Injury flag: only real risk statuses on the ESPN report.
assert.equal(injuryFlag("Questionable")?.level, "questionable");
assert.equal(injuryFlag("Doubtful")?.level, "doubtful");
assert.equal(injuryFlag("Out")?.level, "out");
assert.equal(injuryFlag("Injured Reserve")?.level, "out");
assert.equal(injuryFlag("Day-To-Day")?.level, "other");
assert.equal(injuryFlag("Probable"), null);
assert.equal(injuryFlag(undefined), null);
assert.match(injuryNote("nfl"), /no injury protection: once he plays a snap, his stats stand; if he doesn't play, the leg settles at last fair price/);
console.log("leg breakdown ok");
