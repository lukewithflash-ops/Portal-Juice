import assert from "node:assert/strict";
import { breakKind, currentBreak, elapsedMinutes, foulTrouble, livePace, pickChoices, resolvePick, scoringRun, scorerOf, shotType, teamShooting, tickerItems, winSwing } from "../src/lib/courtAlive";
import type { LiveBox, LivePlay, LivePlayer, LiveSnap } from "../src/lib/live";

let id = 0;
const P = (text: string, o: Partial<LivePlay> = {}): LivePlay => ({ id: String(++id), text, clock: "5:00", period: "1", scoring: false, points: 0, awayScore: null, homeScore: null, teamId: null, x: null, y: null, down: null, distance: null, yardsToEndzone: null, spot: null, typeText: "", ...o });
const pl = (pid: string, name: string, o: Partial<LivePlayer> = {}, sm: Record<string, string> = {}): LivePlayer => ({ id: pid, name, starter: true, played: true, stats: [], statMap: sm, active: true, jersey: pid, ...o });

// Breaks
assert.equal(breakKind({ text: "Charlotte Hornets Full Timeout" }), "timeout");
assert.equal(breakKind({ text: "End of the 1st Quarter" }), "period");
assert.equal(breakKind({ text: "End of 2nd Half" }), "period");
assert.equal(breakKind({ text: "Halftime" }), "half");
assert.equal(breakKind({ text: "LaMelo Ball makes 26-foot three point jumper" }), null);
assert.equal(currentBreak([P("x"), P("Official timeout")]), "timeout");

// Shot types + scorer
assert.equal(shotType({ text: "Jayson Tatum makes 25-foot three point jumper", points: 3 }), "3PT");
assert.equal(shotType({ text: "Naz Reid makes free throw 1 of 2", points: 1 }), "FT");
assert.equal(shotType({ text: "Anthony Davis makes driving layup", points: 2 }), "2PT");
assert.equal(scorerOf("Naz Reid makes free throw 1 of 2"), "Naz Reid");
assert.equal(scorerOf("Shai Gilgeous-Alexander makes 14-foot pullup jump shot"), "Shai Gilgeous-Alexander");

// Mini-game resolution: HIT vs MISS
const anchor = P("Wizards Full Timeout");
const miss1 = P("Jordan Poole misses 26-foot three point jumper");
const score1 = P("Kyle Kuzma makes 12-foot jumper (Jordan Poole assists)", { scoring: true, points: 2, homeScore: 10, awayScore: 8 });
const plays = [P("start"), anchor, miss1, score1];
assert.deepEqual(resolvePick({ kind: "player", id: "1", name: "Kyle Kuzma", teamId: "h", anchorId: anchor.id }, plays.slice(0, 3)), null, "still waiting");
const hit = resolvePick({ kind: "player", id: "1", name: "Kyle Kuzma", teamId: "h", anchorId: anchor.id }, plays)!;
assert.equal(hit.hit, true);
const miss = resolvePick({ kind: "player", id: "2", name: "Jordan Poole", teamId: "h", anchorId: anchor.id }, plays)!;
assert.equal(miss.hit, false);
assert.equal(miss.scorer, "Kyle Kuzma");
assert.equal(resolvePick({ kind: "shot", shot: "2PT", anchorId: anchor.id }, plays)!.hit, true);
assert.equal(resolvePick({ kind: "shot", shot: "3PT", anchorId: anchor.id }, plays)!.hit, false);
assert.equal(resolvePick({ kind: "player", id: "1", name: "Kyle Kuzma", teamId: "h", anchorId: "nope" }, plays), null, "scrubbed before the pick");

// Scoring run
const run = [
  P("a", { scoring: true, points: 2, teamId: "a", awayScore: 10, homeScore: 8 }),
  P("b", { scoring: true, points: 2, teamId: "h", awayScore: 10, homeScore: 10 }),
  P("c", { scoring: true, points: 3, teamId: "h", awayScore: 10, homeScore: 13 }),
  P("d", { scoring: true, points: 1, teamId: "h", awayScore: 10, homeScore: 14 }),
];
assert.deepEqual(scoringRun(run, "h"), { side: "home", pts: 6 });

// Pace math
assert.equal(elapsedMinutes("nba", 1, "12:00"), 0);
assert.equal(elapsedMinutes("nba", 2, "6:00"), 18);
assert.equal(elapsedMinutes("ncaam", 2, "10:00"), 30);
assert.equal(elapsedMinutes("nba", 5, "2:30"), 50.5);
assert.equal(livePace(3, 0.5, "nba"), null, "no wild pace in the first minute");
assert.equal(livePace(10, 24, "nba"), 20);
assert.equal(livePace(8, 18, "nba"), 21.3);
assert.equal(livePace(null, 30, "nba"), null);

// Box-derived facts
const away: LiveBox = { abbr: "CHA", color: "", columns: [], players: [pl("1", "LaMelo Ball", {}, { "fieldGoalsMade-fieldGoalsAttempted": "3-7", fouls: "3", points: "9" }), pl("2", "Miles Bridges", {}, { "fieldGoalsMade-fieldGoalsAttempted": "1-4", fouls: "1", points: "2" })] };
const home: LiveBox = { abbr: "WSH", color: "", columns: [], players: [pl("3", "Kyle Kuzma", {}, { "fieldGoalsMade-fieldGoalsAttempted": "6-10", fouls: "2", points: "14" }), pl("4", "Jordan Poole", {}, { "fieldGoalsMade-fieldGoalsAttempted": "0-0", fouls: "0", points: "0" })] };
assert.deepEqual(teamShooting(away), { made: 4, att: 11 });
assert.deepEqual(teamShooting(home), { made: 6, att: 10 });
const snap = { awayAbbr: "CHA", homeAbbr: "WSH", awayId: "a", homeId: "h", boxes: [away, home], plays: run, period: 2, clock: "4:00", win: [50, 52, 55, 61], spreadHome: -3, spreadOpen: -1.5 } as unknown as LiveSnap;
assert.deepEqual(foulTrouble(snap, "nba").map((f) => f.name), ["LaMelo Ball", "Kyle Kuzma"]);
assert.deepEqual(foulTrouble({ ...snap, period: 3 }, "nba"), [], "2H needs 4+");
assert.deepEqual(winSwing(snap.win), { side: "home", delta: 11, now: 61 });
const items = tickerItems(snap, "nba");
assert.deepEqual(items.map((i) => i.key), ["run", "fg", "fouls", "win", "line"]);
assert.equal(items[0].text, "WSH on a 6–0 run");
assert.equal(items[1].text, "CHA 4/11 FG · WSH 6/10 FG");
assert.equal(items.find((i) => i.key === "line")!.webOnly, true, "line move stays web-only");
assert.ok(!items.filter((i) => !i.webOnly).some((i) => /odds|bet|wager|spread|line|parlay/i.test(i.text)), "native items carry no betting words");
const ch = pickChoices(snap);
assert.equal(ch.length, 4);
assert.equal(ch[0].name, "LaMelo Ball");
assert.equal(ch[2].name, "Kyle Kuzma");
const unnamed = P("makes 16-foot shot", { scoring: true, points: 2, teamId: "h" });
assert.equal(resolvePick({ kind: "player", id: "1", name: "Kyle Kuzma", teamId: "h", anchorId: anchor.id }, [anchor, unnamed]), null, "waits for ESPN to name the scorer");
assert.equal(resolvePick({ kind: "player", id: "9", name: "LaMelo Ball", teamId: "a", anchorId: anchor.id }, [anchor, unnamed])!.hit, false, "other team scored = miss");
assert.equal(resolvePick({ kind: "shot", shot: "2PT", anchorId: anchor.id }, [anchor, unnamed])!.hit, true);
console.log("court-alive ok");
