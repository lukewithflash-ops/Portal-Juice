import assert from "node:assert/strict";
import { buildFacts, etDay, mainStat, pickCols, splitOf, trendOf } from "../src/lib/paperworkCore";
import { idFromHeadshot, paperworkHref } from "../src/lib/paperworkOpen";
import { statFromMarket } from "../src/lib/breakdown";

// Columns: the sport's key stats, never invented.
const nbaNames = ["minutes", "fieldGoalsMade-fieldGoalsAttempted", "totalRebounds", "assists", "steals", "blocks", "points"];
const cols = pickCols("basketball", "F", nbaNames, ["MIN", "FG", "REB", "AST", "STL", "BLK", "PTS"], () => true);
assert.deepEqual(cols.map((c) => c.label), ["MIN", "PTS", "REB", "AST", "STL", "BLK"]);
const qb = pickCols("football", "QB", ["passingYards", "passingTouchdowns", "interceptions", "rushingYards", "receptions"], ["YDS", "TD", "INT", "YDS", "REC"], (k) => k !== "receptions");
assert.ok(!qb.some((c) => c.k === "receptions"), "football hides columns he never records");

assert.equal(mainStat("football", "WR", { receivingYards: 900, rushingYards: 20 })?.key, "receivingYards");
assert.equal(mainStat("baseball", "SP", {})?.key, "strikeouts");
assert.equal(mainStat("soccer", null, {}), null);

const vals = [30, 28, 26, 25, 27, 10, 12, 11, 9, 10].map((v, i) => ({ date: `2026-11-${String(20 - i).padStart(2, "0")}`, value: v, home: i % 2 === 0, opp: "BOS" }));
const t = trendOf(vals)!;
assert.equal(t.l5, 27.2);
assert.equal(t.dir, "up");
assert.equal(trendOf([])?.dir ?? null, null);
const sp = splitOf(vals)!;
assert.equal(sp.nHome, 5);
assert.equal(splitOf([]), null);

const facts = buildFacts({ leagueLabel: "NBA", ranks: [{ name: "Points Per Game", value: "27.0", rank: 3, tied: true }], main: { short: "PTS" }, values: vals, trend: t, split: sp, experience: "5th Season", draft: null });
assert.ok(facts[0].startsWith("Tied for 3rd in the NBA in points per game"));
assert.ok(facts.some((f) => f.startsWith("Heating up: 27.2 PTS")));
assert.ok(facts.some((f) => f.startsWith("Season high: 30 PTS")));
assert.ok(facts.length <= 5);
assert.deepEqual(buildFacts({ leagueLabel: "NBA", ranks: [], main: null, values: [], trend: null, split: null, experience: null, draft: null }), [], "no data, no facts");

assert.equal(etDay("2026-12-01T00:30:00.000+00:00"), "2026-11-30");
assert.equal(idFromHeadshot("https://a.espncdn.com/i/headshots/nba/players/full/1966.png"), "1966");
assert.equal(idFromHeadshot(null), null);
assert.equal(paperworkHref({ league: "nba", id: "1966", name: "x", gameId: "401" }), "/player/nba/1966?game=401");
assert.equal(paperworkHref({ league: "nba", name: "x" }), null);

// "3-Point Field Goals" is threes, not soccer goals.
assert.equal(statFromMarket("nba", "3-Point Field Goals"), "threePointFieldGoalsMade");
assert.equal(statFromMarket("eng.1", "Goals"), "totalGoals");

console.log("paperwork ok");
