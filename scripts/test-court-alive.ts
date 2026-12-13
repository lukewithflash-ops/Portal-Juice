import { choreoFrame, crewPhase, possessionAfter, dist, RIM, COURT_X, COURT_Y, SET_NAMES } from "../src/lib/courtAlive";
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

// ---------- Play choreography ----------
{
  type F = ReturnType<typeof choreoFrame>;
  const inBounds = (f: F, maxY = 45) => [...f.off, ...f.def, f.ball].every(([x, y]) => x >= COURT_X[0] && x <= COURT_X[1] && y >= COURT_Y[0] && y <= maxY);
  const seeds = ["401", "402", "403", "404", "405", "406", "abc", "777777", "9"];
  const setsSeen = new Set<string>();
  const passKinds = new Set<string>();
  for (const seed of seeds) for (const flip of [false, true]) for (const maxY of [45, 30]) {
    let prev: F | null = null;
    for (let t = 0; t < 160; t++) {
      const f = choreoFrame(seed, t, flip, maxY);
      setsSeen.add(f.set);
      assert.ok(inBounds(f, maxY), "court bounds " + seed + " t" + t + " " + f.set);
      assert.equal(f.off.length, 5); assert.equal(f.def.length, 5);
      assert.deepEqual(f, choreoFrame(seed, t, flip, maxY), "deterministic");
      assert.ok(f.holder >= 0 && f.holder < 5);
      assert.ok(f.cue.length > 0 && f.name === SET_NAMES[f.set]);
      if (prev) {
        // Ball continuity: the ball only changes hands on a pass, and every pass comes from the previous holder.
        if (f.holder !== prev.holder) assert.ok(f.pass, "hand change without a pass " + f.set + " b" + f.beat);
        if (f.pass) { assert.equal(f.pass.from, prev.holder, "pass from the holder " + f.set + " b" + f.beat); assert.notEqual(f.pass.to, f.pass.from, "no pass to self"); passKinds.add(f.pass.kind); }
        // Multi-beat progression: beat advances by one inside a set, or a new set starts at beat 0.
        assert.ok((f.set === prev.set && f.beat === prev.beat + 1) || f.beat === 0, "beat progression");
      }
      // No ping-pong: never pass on consecutive beats more than twice in a row.
      // On-ball defense: between the handler and the rim unless screened (trail).
      if (f.trail !== f.holder && f.closeout !== f.holder && !f.help.length) assert.ok(dist(f.def[f.holder], RIM) < dist(f.off[f.holder], RIM), "on-ball D sits between ball and rim " + f.set + " b" + f.beat);
      if (f.trail !== null) assert.ok(dist(f.def[f.trail], RIM) > dist(f.off[f.trail], RIM), "trailing over the screen");
      if (f.closeout !== null) assert.ok(dist(f.def[f.closeout], f.off[f.closeout]) < 1.5, "hard closeout");
      for (const h of f.help) assert.ok(dist(f.def[h], RIM) < dist(f.off[h], RIM) - 3 && Math.abs(f.def[h][0] - 25) < 10, "help sags into the paint");
      if (f.screen) assert.ok(dist(f.off[f.screen.by], f.off[f.screen.on]) < 4.5 || dist(f.off[f.screen.by], f.def[f.screen.on]) < 3, "screener next to the screened");
      prev = f;
    }
  }
  assert.deepEqual([...setsSeen].sort(), ["drive", "horns", "pindown", "pnr", "transition"], "all five sets run");
  for (const k of ["entry", "kick", "roller", "swing", "handoff", "backdoor", "catch", "reset"]) assert.ok(passKinds.has(k), "pass reason " + k);
  // Dribble beats between passes: across a full cycle most beats are carries, not passes.
  let passes = 0, run = 0, maxRun = 0;
  for (let t = 0; t < 60; t++) { const f = choreoFrame("401", t, false); if (f.pass) { passes++; run++; } else run = 0; maxRun = Math.max(maxRun, run); }
  assert.ok(passes < 60 * 0.45, "not ping-ponging: " + passes + " passes in 60 beats");
  assert.ok(maxRun <= 2, "never 3 passes in a row");
  // Transition first on a possession flip, then a half-court set; no flip goes straight into a set.
  assert.equal(choreoFrame("401", 0, true).set, "transition");
  assert.ok(choreoFrame("401", 0, true).off[0][1] > 40, "PG brings it across half-court");
  assert.notEqual(choreoFrame("401", 4, true).set, "transition");
  assert.notEqual(choreoFrame("401", 0, false).set, "transition");
  // PnR beats: screen, then curl + roll, then roller/corner.
  let pnrSeed = seeds.find((s) => choreoFrame(s, 0, false).set === "pnr")!;
  const pnr = Array.from({ length: 8 }, (_, t) => choreoFrame(pnrSeed, t, false));
  assert.ok(pnr[2].screen && pnr[2].screen.by === 4 && pnr[2].screen.on === 0, "big screens the handler");
  assert.equal(pnr[2].hedge, 4, "screener's man hedges");
  assert.ok(pnr[4].off[4][1] < pnr[2].off[4][1] - 10, "big rolls to the rim");
  assert.ok(pnr[5].pass && (pnr[5].pass.kind === "roller" || pnr[5].pass.kind === "kick"));
  // Break / huddle override and hold on the real play.
  assert.equal(crewPhase({ brk: "timeout", tick: 50, hold: 1, seed: "1", flip: false }).phase, "huddle");
  assert.equal(crewPhase({ brk: "half", tick: 0, hold: 3, seed: "1", flip: true }).phase, "huddle");
  assert.equal(crewPhase({ brk: null, tick: 2, hold: 3, seed: "1", flip: false }).phase, "hold", "real shot held first");
  const ph = crewPhase({ brk: null, tick: 3, hold: 3, seed: "1", flip: true });
  assert.ok(ph.phase === "play" && ph.frame.set === "transition" && ph.frame.beat === 0);
  // Possession after real plays.
  const pp = (text: string, o: Partial<LivePlay> = {}) => possessionAfter(P(text, { teamId: "h", ...o }), "h", "a");
  assert.equal(pp("Kyle Kuzma makes 12-foot jumper", { scoring: true, points: 2 }), "a", "made bucket flips");
  assert.equal(pp("Kyle Kuzma misses 12-foot jumper"), "h");
  assert.equal(pp("Kyle Kuzma defensive rebound"), "h");
  assert.equal(pp("Jordan Poole bad pass (LaMelo Ball steals)"), "a", "turnover flips");
  assert.equal(pp("Naz Reid makes free throw 1 of 2", { scoring: true, points: 1 }), "h", "still at the line");
  assert.equal(pp("Naz Reid makes free throw 2 of 2", { scoring: true, points: 1 }), "a");
  assert.equal(pp("Kyle Kuzma personal foul"), "a");
  assert.equal(possessionAfter(P("Official timeout"), "h", "a"), null);
  console.log("court choreography ok");
}

