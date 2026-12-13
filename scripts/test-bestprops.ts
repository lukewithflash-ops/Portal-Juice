import assert from "node:assert/strict";
import { actualText, bestPropsRecord, gradeBestProp, pctText, propTitle, rankBestProps, recordText, type BestProp, type Candidate } from "../src/lib/bestProps";
import { rankTopPicks } from "../src/lib/topRank";
import type { LegReport } from "../src/lib/breakdown";

const rep = (score: number, pros = 3, cons = 1): LegReport =>
  ({ title: "t", sub: "s", league: "nba", gameId: "1", pros: Array.from({ length: pros }, (_, i) => ({ text: "pro" + i, weight: 3 - i })), cons: Array.from({ length: cons }, () => ({ text: "c", weight: -1 })), facts: [], score, lean: score >= 3 ? "strong" : score >= 1 ? "good" : "neutral", verdict: "", implied: null, odds: null }) as unknown as LegReport;
const cand = (name: string, id: string, game: string, hits: number, games: number, score = 3, pick: "over" | "under" = "over", line = 20.5): Candidate => ({
  leg: { league: "nba", gameId: game, kind: "prop", athleteId: id, athleteName: name, stat: "points", line, pick },
  report: rep(score),
  recent: { hits, games },
  matchup: "MIN @ DEN",
  start: "2026-12-13T02:00:00Z",
  team: "MIN",
  statLabel: "Points",
});

const rows: Candidate[] = [
  cand("A One", "1", "g1", 8, 10),
  cand("B Two", "2", "g1", 9, 10),
  cand("C Three", "3", "g1", 7, 10), // third from the same game: capped at 2
  cand("D Four", "4", "g2", 6, 10), // 60%: below the bar
  cand("E Five", "5", "g2", 5, 5), // too few games
  cand("F Six", "6", "g2", 8, 10, 0), // breakdown does not lean it
  cand("G Seven", "7", "g3", 7, 10, 2),
  cand("G Seven", "7", "g3", 3, 10, 2, "under"), // the other side of the same player never doubles up
];
const picks = rankBestProps(rows, "2026-12-12");
assert.deepEqual(picks.map((p) => p.name), ["B Two", "A One", "G Seven"]);
assert.equal(picks[0].rate, 0.9);
assert.equal(pctText(picks[0].rate), "90%");
assert.equal(picks[0].result, null);
assert.equal(propTitle(picks[0]), "B Two over 20.5 points");
assert.equal(rankBestProps([], "2026-12-12").length, 0);

// Grading from the final stat.
assert.equal(gradeBestProp({ line: 20.5, pick: "over" }, 22), "W");
assert.equal(gradeBestProp({ line: 20.5, pick: "over" }, 20), "L");
assert.equal(gradeBestProp({ line: 20.5, pick: "under" }, 20), "W");
assert.equal(gradeBestProp({ line: 20, pick: "over" }, 20), "P");
assert.equal(gradeBestProp({ line: 20.5, pick: "over" }, null), null);

// Record: pushes and open picks never count toward the hit rate; nothing graded means no rate.
const mk = (result: BestProp["result"]) => ({ ...picks[0], result });
const none = bestPropsRecord([{ date: "2026-12-12", lockedAt: "", picks: [mk(null), mk(null)] }]);
assert.equal(none.rate, null);
assert.equal(none.open, 2);
const rec = bestPropsRecord([
  { date: "2026-12-12", lockedAt: "", picks: [mk("W"), mk("W"), mk("L"), mk("P"), mk(null)] },
  { date: "2026-12-11", lockedAt: "", picks: [mk("W"), mk("L")] },
]);
assert.deepEqual([rec.w, rec.l, rec.p, rec.graded, rec.open, rec.days], [3, 2, 1, 5, 1, 2]);
assert.equal(rec.rate, 0.6);
assert.equal(recordText(rec), "3-2-1");
assert.equal(actualText({ actual: 14, statLabel: "Points" }), "14 pts");
assert.equal(actualText({ actual: 7, statLabel: "Free throws attempted" }), "7 free throws attempted");
assert.equal(actualText({ actual: null, statLabel: "Points", dnp: true }), "DNP");

// Favorite Picks carry the last-N hit rate so the percentage can show beside each pick.
const top = rankTopPicks([{ leg: rows[0].leg, report: rep(3), recent: { hits: 8, games: 10 } }, { leg: rows[1].leg, report: rep(2) }]);
assert.deepEqual(top.picks[0].recent, { hits: 8, games: 10 });
assert.equal(top.picks[1].recent, null);
console.log("bestprops ok");
