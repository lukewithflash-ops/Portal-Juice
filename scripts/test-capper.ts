import assert from "node:assert";
import { buildCapperPick, canDelete, capperByUid, capperCurve, capperTally, clvFor, closeFor, gradeCapper, CAPPERS, type CapperPick } from "../src/lib/capper";
import { addDays } from "../src/lib/capperGames";
import type { Game } from "../src/lib/slate";

const rich = CAPPERS[0];
assert.equal(capperByUid("mz-2k6x335aGz67O")?.slug, "richofftheball");
assert.equal(capperByUid("5CDNE7Z-8aImBosH"), null, "other accounts cannot post");
assert.equal(capperByUid(null), null);
assert.equal(addDays("20261130", 1), "20261201");
assert.equal(addDays("20261231", 1), "20270101");

const start = "2026-12-01T01:15:00Z";
const g = {
  id: "401", league: "nfl", leagueLabel: "NFL", start, state: "pre", detail: "", clock: null, broadcasts: [], national: false, ranked: false,
  home: { abbr: "SEA", name: "Seahawks" }, away: { abbr: "SF", name: "49ers" },
  price: { provider: "DraftKings", total: 44.5, overJuice: "-110", underJuice: "-110", spreadDetail: "SEA -3.5", homeSpread: "-3.5", awaySpread: "+3.5", homeSpreadJuice: "-105", awaySpreadJuice: "-115", homeMl: "-180", awayMl: "+150", spreadHome: -3.5, totalOpen: null, spreadHomeOpen: null },
} as unknown as Game;
const before = new Date("2026-12-01T00:00:00Z");

// Prefill from DK.
const p = buildCapperPick(rich, g, { market: "spread", side: "SF" }, "a", before) as CapperPick;
assert.equal(typeof p, "object");
assert.equal(p.line, 3.5);
assert.equal(p.odds, -115);
assert.equal(p.units, 1);
assert.equal(p.provider, "DraftKings");
assert.equal(p.vipOnly, false);
assert.equal(p.result, null);
assert.equal(p.postedAt, before.toISOString());

// Custom number.
const c = buildCapperPick(rich, g, { market: "total", side: "Under", line: "45", odds: "-105", units: "2" }, "b", before) as CapperPick;
assert.equal(c.provider, "Custom");
assert.equal(c.units, 2);

// Rejections.
assert.equal(typeof buildCapperPick(rich, g, { market: "spread", side: "SF" }, "x", new Date(start)), "string", "no posting at/after start");
assert.equal(typeof buildCapperPick(rich, { ...g, state: "in" } as Game, { market: "ml", side: "SF" }, "x", before), "string");
assert.equal(typeof buildCapperPick(rich, g, { market: "ml", side: "DAL" }, "x", before), "string");
assert.equal(typeof buildCapperPick(rich, g, { market: "ml", side: "SF", odds: "50" }, "x", before), "string");
assert.equal(typeof buildCapperPick(rich, g, { market: "spread", side: "SF", line: "3.3" }, "x", before), "string");
assert.equal(typeof buildCapperPick(rich, g, { market: "ml", side: "SF", units: "0" }, "x", before), "string");
assert.equal(typeof buildCapperPick(rich, { ...g, price: null } as Game, { market: "ml", side: "SF" }, "x", before), "string", "no DK price needs manual odds");
assert.equal(typeof buildCapperPick(rich, { ...g, price: null } as Game, { market: "ml", side: "SF", odds: "+140" }, "x", before), "object");

// Delete window.
const posted = Date.parse(p.postedAt);
assert.ok(canDelete(p, posted + 60_000));
assert.ok(!canDelete(p, posted + 5 * 60_000 + 1), "locked after 5 minutes");
assert.ok(!canDelete({ ...p, postedAt: "2026-12-01T01:14:00Z" }, Date.parse(start) + 1), "locked once the game starts");

// Grading: SF +3.5, SEA wins by 3 → SF covers.
assert.equal(gradeCapper(p, 20, 23), "win");
assert.equal(gradeCapper(p, 17, 24), "loss");
assert.equal(gradeCapper(c, 20, 25), "push");
assert.equal(gradeCapper(c, 20, 30), "loss");

// CLV: took SF +3.5, closed SF +2.5 → +1 pt.
const close = closeFor(p, { ...g, price: { ...g.price!, spreadHome: -2.5, awaySpreadJuice: "-110" } } as Game);
assert.deepEqual(close, { line: 2.5, odds: -110 });
assert.deepEqual(clvFor(p, close), { pct: null, pts: 1, beat: true });
const ml = buildCapperPick(rich, g, { market: "ml", side: "SF" }, "m", before) as CapperPick;
const mclv = clvFor(ml, { line: null, odds: 130 });
assert.ok(mclv && mclv.beat === true && mclv.pct! > 0, "+150 vs +130 close beats it");

// Tally + curve from zero; empty is 0-0.
const empty = capperTally([]);
assert.equal(`${empty.w}-${empty.l}-${empty.p}`, "0-0-0");
assert.equal(empty.roi, null);
assert.deepEqual(capperCurve([]), [{ cum: 0, at: "" }]);
const graded: CapperPick[] = [
  { ...p, result: "win", clv: { pct: null, pts: 1, beat: true } },
  { ...c, postedAt: "2026-12-01T00:01:00.000Z", result: "loss", clv: { pct: null, pts: -0.5, beat: false } },
  { ...ml, postedAt: "2026-12-01T00:02:00.000Z", result: "push" },
];
const t = capperTally(graded);
assert.equal(`${t.w}-${t.l}-${t.p}`, "1-1-1");
assert.equal(t.units, Math.round((100 / 115 - 2) * 100) / 100);
assert.equal(t.risked, 3);
assert.equal(t.clvN, 2);
assert.equal(t.clvBeatPct, 50);
assert.equal(t.streak, "L1");
assert.equal(capperCurve(graded).length, 4);

console.log("capper tests passed");
