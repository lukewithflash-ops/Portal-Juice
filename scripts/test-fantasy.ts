import assert from "node:assert/strict";
import { propMarketOf, parseSlipRows, resolveMarketForLeague, statFromNearbyText } from "@/lib/slipImport";
import { liveStat, twoPointFromPlays } from "@/lib/tracker";
import { reResolve } from "@/lib/pickStore";
import { resolveStat, findStatIn, marketFitsLeague } from "@/lib/statAlias";
import { migratePlus, sideLine } from "@/lib/plusLegs";
for (const s of ["Fantasy Score", "Fantasy Pts", "Fantasy Points", "FS", "FPTS", "Player Fantasy Score"]) assert.equal(propMarketOf(s), "fantasy score", s);
// NBA box: 20 pts, 5 reb, 8 ast, 2 stl, 1 blk, 3 TO = 20 + 6 + 12 + 6 + 3 - 3 = 44
assert.equal(liveStat({ PTS: "20", REB: "5", AST: "8", STL: "2", BLK: "1", TO: "3" }, "fantasy score"), 44);
const base = { id: "x", sport: "nba", subject: "Ja Morant", line: 40.5, odds: 0, stake: 0, book: "PrizePicks", date: "2026-10-27", status: "open", createdAt: "" };
// Misread slip text still re-reads while you haven't touched it...
assert.equal(reResolve({ ...base, market: "fantasy score", marketRaw: "Points" } as never).market, "points");
// ...but once you edit the stat, the edit drops marketRaw and your stat sticks.
const edited = { ...base, market: "fantasy score", marketRaw: "Points" } as Record<string, unknown>;
delete edited.marketRaw;
assert.equal(reResolve(edited as never).market, "fantasy score");
console.log("fantasy tests ok");


// League-aware: "TB" in an NFL block is Tampa Bay, never MLB total bases.
assert.equal(propMarketOf("Fantasy Score"), "fantasy score");
assert.equal(propMarketOf("Fantasy Score", "nfl"), "fantasy score");
assert.equal(propMarketOf("total bases", "mlb"), "total bases");
assert.equal(propMarketOf("TB", "mlb"), "total bases");
assert.equal(propMarketOf("TB", "nfl"), "");
assert.equal(propMarketOf("TB RB"), "");
assert.equal(propMarketOf("CAR @ TB"), "");
assert.equal(propMarketOf("TB vs CAR"), "");
assert.equal(propMarketOf("carries"), "rush attempts");
assert.equal(propMarketOf("Over 24 car"), "rush attempts");
assert.ok(!findStatIn("TB RB") || findStatIn("TB RB")?.label !== "total bases");
assert.equal(findStatIn("2.5 total bases", "mlb")?.label, "total bases");
assert.equal(resolveStat("total bases", { league: "nfl" }), null);
assert.ok(!marketFitsLeague("total bases", "nfl"));
assert.ok(marketFitsLeague("fantasy score", "nfl"));
assert.ok(marketFitsLeague("total bases", "mlb"));

// Vision read "Fantasy Score" correctly; nearby "TB RB" must not overwrite it.
assert.equal(
  statFromNearbyText(["Bucky Irving", "RB · TB vs CAR", "17 Fantasy Score", "More"], "Bucky Irving", "fantasy score"),
  null,
);
assert.equal(
  statFromNearbyText(["Bucky Irving", "TB RB", "17", "More"], "Bucky Irving", "fantasy score"),
  null,
);

// PrizePicks-style block: discounted 10.5, demon 3.5, INT, whole-number More/Less.
const pasted = `Chuba Hubbard
CAR @ TB
10.5 Fantasy Score
More
Bryce Young
CAR @ TB
0.5 INT
More
Baker Mayfield
CAR @ TB
16 Fantasy Score
Less
Bucky Irving
CAR @ TB
17 Fantasy Score
More
Darren Waller
CAR @ TB
3.5 Fantasy Score
More`;
const rows = parseSlipRows(pasted);
assert.equal(rows.length, 5, "all 5 legs import: " + JSON.stringify(rows.map((r) => r.subject + " " + r.market + " " + r.line)));
const by = (n: string) => rows.find((r) => r.subject.includes(n));
assert.equal(by("Chuba")?.market, "fantasy score");
assert.equal(by("Chuba")?.line, 10.5);
assert.equal(by("Chuba")?.selection, "Over");
assert.equal(by("Bryce")?.market, "interceptions");
assert.equal(by("Bryce")?.line, 0.5);
assert.equal(by("Baker")?.market, "fantasy score");
assert.equal(by("Baker")?.line, 16);
assert.equal(by("Baker")?.selection, "Under");
assert.equal(by("Bucky")?.market, "fantasy score");
assert.equal(by("Bucky")?.line, 17);
assert.equal(by("Bucky")?.selection, "Over");
assert.equal(by("Bucky")?.plus, undefined);
assert.equal(by("Waller")?.market, "fantasy score");
assert.equal(by("Waller")?.line, 3.5);
assert.equal(by("Waller")?.selection, "Over");

// Recover a saved slip whose market (and maybe marketRaw) was overwritten to total bases.
assert.equal(resolveMarketForLeague("total bases", "nfl", "Fantasy Score"), "fantasy score");
assert.equal(resolveMarketForLeague("total bases", "nfl", "total bases"), "fantasy score");
assert.equal(resolveMarketForLeague("total bases", "mlb", "TB"), "total bases");

const nflBase = { id: "bucky", sport: "nfl", subject: "Bucky Irving", line: 16.5, odds: 0, stake: 0, book: "PrizePicks · Power Play", date: "2026-11-30", status: "open", createdAt: "", league: "nfl", selection: "Over" as const, plus: true };
assert.equal(reResolve({ ...nflBase, line: 17, plus: false, market: "total bases", marketRaw: "Fantasy Score" } as never).market, "fantasy score");
assert.equal(reResolve({ ...nflBase, line: 17, plus: false, market: "total bases", marketRaw: "total bases" } as never).market, "fantasy score");

// PrizePicks "More 17" must not display as 17+, and already-migrated legs are undone.
const undone = migratePlus([{ ...nflBase, market: "fantasy score", marketRaw: "Fantasy Score" } as never]);
assert.equal(undone.length, 1);
assert.equal(undone[0].plus, false);
assert.equal(undone[0].line, 17);
assert.equal(sideLine(undone[0]), "Over 17");
// A printed "1+" leg stays at-least.
const realPlus = { ...nflBase, id: "sog", market: "shots on goal", marketRaw: "1+ Shots on Goal", line: 0.5, plus: true as const, book: "PrizePicks" };
assert.equal(migratePlus([realPlus as never]).length, 0);
assert.equal(sideLine(realPlus), "1+");

// NFL PrizePicks scoring: 250 pass yd, 2 pass TD, 1 INT, 30 rush yd, 1 rush TD, 1 two-point = 28.
assert.equal(
  liveStat(
    { passingYards: "250", passingTouchdowns: "2", interceptions: "1", rushingYards: "30", rushingTouchdowns: "1" },
    "fantasy score",
    [{ text: "B.Mayfield pass complete to D.Waller for 1 yard for a two-point conversion" }],
    "Baker Mayfield",
    "nfl",
  ),
  28,
);
// League wins if a box also has a "points" cell (never use hoops scoring on an NFL game).
assert.equal(liveStat({ passingYards: "100", points: "6" }, "fantasy score", undefined, undefined, "nfl"), 4);
assert.equal(twoPointFromPlays([{ text: "B.Mayfield two-point conversion failed" }], "Baker Mayfield"), 0);

console.log("fantasy nfl mapping tests ok");
