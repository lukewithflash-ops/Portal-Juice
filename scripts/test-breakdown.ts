import assert from "node:assert/strict";
import { buildBreakdown, isRoofed, rollup, teamOfSide, type BdInput } from "../src/lib/gameBreakdownCore";

const base: BdInput = {
  league: "nfl", gameId: "1", start: "2026-12-06T18:00:00Z", state: "pre", asOf: "2026-12-06T17:00:00Z", splitsAt: "2026-12-06T16:55:00Z",
  away: { abbr: "CIN", name: "Cincinnati Bengals" }, home: { abbr: "CLE", name: "Cleveland Browns" },
  splits: [
    { name: "Spread", kind: "spread", rows: [{ side: "CIN Bengals -7", odds: "-110", handle: 38, bets: 62, sharp: false }, { side: "CLE Browns +7", odds: "-110", handle: 62, bets: 38, sharp: true }] },
    { name: "Total", kind: "total", rows: [{ side: "Over 45.5", odds: "-110", handle: 40, bets: 58, sharp: false }, { side: "Under 45.5", odds: "-110", handle: 60, bets: 42, sharp: true }] },
  ],
  move: { provider: "DraftKings", spreadHome: 7, spreadHomeOpen: 8.5, total: 39.5, totalOpen: 45.5, homeMl: 260, awayMl: -320, homeMlOpen: 205, awayMlOpen: -250 },
  venue: "Huntington Bank Field · Cleveland, OH", wx: { temp: 36, precip: 78, gust: 30 },
  injuries: [{ team: "CIN", name: "A QB", status: "Questionable", pos: "QB" }, { team: "CLE", name: "Lineman", status: "Out", pos: "OT" }, { team: "CLE", name: "Healthy", status: "Active", pos: "WR" }],
};
const b = buildBreakdown(base);
assert.equal(teamOfSide("CLE Browns +7", base.away, base.home), "home");
assert.equal(teamOfSide("Over 45.5", base.away, base.home), null);
assert.equal(b.sharps.length, 2);
assert.equal(b.sharps[0].againstPublic, true);
assert.match(b.verdict[0], /Money backing CLE Browns \+7 against the public: 62% of money on 38% of bets\. The line moved the same way\./);
assert.ok(b.verdict.some((v) => /Total down 6 \(45\.5 → 39\.5\) with 78% precip, 30 mph gusts, 36°? ?.*forecast|Total down 6 \(45\.5 → 39\.5\) with 78% precip, 30 mph gusts forecast/.test(v)), b.verdict.join("|"));
assert.ok(b.verdict.some((v) => /QB\) questionable/.test(v)));
assert.equal(b.injuries.length, 2); // Active is not listed
assert.equal(b.injuries.find((x) => x.name === "Lineman")!.key, false); // OT is not a key skill position
assert.equal(b.moves.find((m) => m.kind === "spread")!.toward, "home"); // home +8.5 -> +7: moved toward home
assert.equal(isRoofed("Mercedes-Benz Stadium · Atlanta, GA"), true);
const dome = buildBreakdown({ ...base, venue: "Mercedes-Benz Stadium · Atlanta, GA" });
assert.equal(dome.weather!.applies, false);
assert.equal(dome.weather!.flags.length, 0);
// NBA: no weather block, no invented text when nothing is posted
const empty = buildBreakdown({ ...base, league: "nba", splits: null, move: null, wx: null, injuries: [] });
assert.equal(empty.weather, null);
assert.match(empty.verdict[0], /Not enough data/);
assert.ok(empty.gaps.length >= 2);
const quiet = buildBreakdown({ ...base, splits: [{ name: "Spread", kind: "spread", rows: [{ side: "CIN -7", odds: "-110", handle: 52, bets: 55, sharp: false }, { side: "CLE +7", odds: "-110", handle: 48, bets: 45, sharp: false }] }], move: { ...base.move!, spreadHomeOpen: 7, total: 45.5, totalOpen: 45.5, homeMl: 260, awayMl: -320, homeMlOpen: 260, awayMlOpen: -320 }, wx: { temp: 60, precip: 10, gust: 5 }, injuries: [] });
assert.match(quiet.verdict[0], /Nothing stands out/);
const r = rollup([b, quiet]);
assert.equal(r.sharp[0].s.gap, 24);
assert.equal(r.weather.length, 1);
console.log("breakdown ok");
