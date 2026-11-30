import assert from "node:assert/strict";
import { bankroll, clvOf, clvSummary, currentStreak, marketOf, moneyBy, type Close } from "../src/lib/trackerPro";
import type { Pick } from "../src/lib/types";

let n = 0;
const pk = (o: Partial<Pick>): Pick => ({ id: String(++n), sport: "NFL", subject: "MIN", line: 0, odds: -110, stake: 0, book: "DK", date: `2026-11-${String(10 + n).padStart(2, "0")}`, status: "win", createdAt: "2026-11-01T00:00:00Z", market: "Moneyline", selection: null, ...o });
const ps = [pk({ status: "win", odds: 100 }), pk({ status: "loss" }), pk({ status: "win", odds: 150, sport: "NBA", market: "Points", selection: "Over", subject: "AD" }), pk({ status: "open" }), pk({ status: "push" })];
const b = bankroll(ps);
assert.equal(b.points.length, 5); // start + 4 settled
assert.equal(b.now, 1.5);
assert.equal(b.peak, 1.5);
assert.equal(b.maxDrawdown, 1);
assert.equal(currentStreak(ps), 1);
assert.equal(marketOf(ps[2]), "Points");
assert.equal(marketOf(ps[0]), "Moneyline");
const bySport = moneyBy(ps, (p) => p.sport);
assert.equal(bySport.find((r) => r.key === "NFL")?.w, 1);
assert.equal(bySport.find((r) => r.key === "NFL")?.p, 1);
assert.equal(bySport.find((r) => r.key === "NBA")?.units, 1.5);

const close: Close = { home: { abbr: "ATL", name: "Atlanta Falcons" }, away: { abbr: "MIN", name: "Minnesota Vikings" }, spreadHome: 6.5, total: 44.5, homeMl: 250, awayMl: -320, homeSpreadJuice: -110, awaySpreadJuice: -110, over: -110, under: -110 };
const ml = clvOf(pk({ subject: "Vikings", market: "Moneyline", odds: -300 }), close)!;
assert.ok(ml.pct! > 0 && ml.beat === true, "−300 beat a −320 close");
const sp = clvOf(pk({ subject: "MIN", market: "Spread", line: -6, odds: -110 }), close)!;
assert.equal(sp.pts, 0.5);
assert.equal(sp.beat, true);
const tot = clvOf(pk({ subject: "MIN @ ATL", market: "Total", line: 46, selection: "Under", odds: -110 }), close)!;
assert.equal(tot.pts, 1.5);
assert.equal(clvOf(pk({ subject: "Jefferson", market: "Rec Yds", selection: "Over" }), close), null, "props: no closing feed");
assert.equal(clvOf(pk({ subject: "Unknown FC", market: "Moneyline" }), close), null, "no side match, no guess");
const s = clvSummary([ml, sp, tot]);
assert.equal(s.beatPct, 100);
console.log("trackerpro ok");
