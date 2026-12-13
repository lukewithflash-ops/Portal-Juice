import assert from "node:assert/strict";
import { logValue, parseGameLog } from "../src/lib/researchParse";
import { statFromMarket } from "../src/lib/breakdown";
import { pickTeamGame, playsIn, type TeamGame } from "../src/lib/legGame";

// Real ESPN NBA gamelog column names: pairs are one "made-attempted" column.
const names = ["minutes", "fieldGoalsMade-fieldGoalsAttempted", "fieldGoalPct", "threePointFieldGoalsMade-threePointFieldGoalsAttempted", "threePointPct", "freeThrowsMade-freeThrowsAttempted", "freeThrowPct", "totalRebounds", "assists", "blocks", "steals", "fouls", "turnovers", "points"];
const row = ["31", "5-11", "45.5", "2-5", "40.0", "3-4", "75.0", "6", "1", "0", "1", "2", "1", "15"];
const v = (k: string) => logValue(names, row, k);
assert.equal(v("freeThrowsAttempted"), 4);
assert.equal(v("freeThrowsMade"), 3);
assert.equal(v("fieldGoalsAttempted"), 11);
assert.equal(v("fieldGoalsMade"), 5);
assert.equal(v("threePointFieldGoalsAttempted"), 5);
assert.equal(v("threePointFieldGoalsMade"), 2);
assert.equal(v("points"), 15);
assert.equal(v("pra"), 22);
// A DNP row with no pair filled has no attempts, not a zero.
assert.equal(logValue(names, ["--", "--", "--", "--", "--", "--", "--", "--", "--", "--", "--", "--", "--", "--"], "freeThrowsAttempted"), null);

// The market text maps to those keys.
assert.equal(statFromMarket("nba", "free throws attempted"), "freeThrowsAttempted");
assert.equal(statFromMarket("nba", "FTA"), "freeThrowsAttempted");
assert.equal(statFromMarket("nba", "free throws made"), "freeThrowsMade");
assert.equal(statFromMarket("nba", "field goals attempted"), "fieldGoalsAttempted");
assert.equal(statFromMarket("nba", "3-pointers attempted"), "threePointFieldGoalsAttempted");

// Whole game log: Naz Reid free throws attempted, newest first.
const log = {
  names,
  events: { a: { gameDate: "2026-12-10T02:00Z", atVs: "vs", opponent: { abbreviation: "DEN" } }, b: { gameDate: "2026-12-08T02:00Z", atVs: "@", opponent: { abbreviation: "UTA" } } },
  seasonTypes: [{ displayName: "2026-27 Regular Season", categories: [{ events: [{ eventId: "a", stats: row }, { eventId: "b", stats: ["20", "2-6", "33.3", "0-3", "0.0", "0-0", "0.0", "3", "0", "0", "0", "1", "0", "4"] }] }] }],
};
assert.deepEqual(parseGameLog(log, "freeThrowsAttempted").map((g) => g.value), [4, 0]);
assert.deepEqual(parseGameLog(log, "fieldGoalsAttempted").map((g) => g.value), [11, 6]);
assert.deepEqual(parseGameLog(log, "threePointFieldGoalsAttempted").map((g) => g.value), [5, 3]);

// Other sports: NFL kicker attempts ("fieldGoalAttempts" half), passing completions-attempts, MLB hits-atBats.
const k = ["fieldGoalsMade-fieldGoalAttempts", "extraPointsMade-extraPointAttempts"];
assert.equal(logValue(k, ["2-3", "4-4"], "fieldGoalsAttempted"), 3);
assert.equal(logValue(k, ["2-3", "4-4"], "fieldGoalsMade"), 2);
assert.equal(logValue(k, ["2-3", "4-4"], "extraPointsAttempted"), 4);
const qb = ["completions-passingAttempts", "passingYards"];
assert.equal(logValue(qb, ["21-30", "250"], "passingAttempts"), 30);
assert.equal(logValue(qb, ["21-30", "250"], "completions"), 21);
assert.equal(logValue(qb, ["21-30", "250"], "passingYards"), 250);
assert.equal(logValue(["hits-atBats", "RBIs"], ["2-4", "1"], "atBats"), 4);
// An exact column name still wins over a pair half.
assert.equal(logValue(["freeThrowsAttempted", "freeThrowsMade-freeThrowsAttempted"], ["9", "1-2"], "freeThrowsAttempted"), 9);

// Per-leg game resolution: a prop moves to its own player's game.
const g = (id: string, league: string, state: TeamGame["state"], start: string, h: string, a: string): TeamGame => ({ league, id, state, start, home: { id: h }, away: { id: a } });
const games = [g("1", "nba", "pre", "2026-12-12T01:00Z", "27", "30"), g("2", "nba", "pre", "2026-12-12T03:00Z", "16", "9"), g("3", "nba", "post", "2026-12-10T03:00Z", "16", "5"), g("4", "wnba", "pre", "2026-12-12T01:00Z", "16", "7")];
const now = Date.parse("2026-12-12T00:00:00Z");
assert.equal(playsIn(games[0], "16"), false); // MIN (16) is not in CHA @ WSH
assert.equal(playsIn(games[1], "16"), true);
assert.equal(playsIn(games[0], null), true);
assert.equal(pickTeamGame(games, "nba", "16", now)?.id, "2"); // next game, not the older final, not the WNBA team 16
assert.equal(pickTeamGame(games, "nba", "27", now)?.id, "1");
assert.equal(pickTeamGame(games, "nba", "99", now), null);
assert.equal(pickTeamGame([games[2]], "nba", "16", now)?.id, "3"); // only a final: the most recent one
assert.equal(pickTeamGame([...games, g("5", "nba", "in", "2026-12-11T23:30Z", "16", "20")], "nba", "16", now)?.id, "5"); // live first
console.log("gamelog compound + per-leg game OK");
