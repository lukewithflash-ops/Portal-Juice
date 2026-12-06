import assert from "node:assert/strict";
import { analyzeParlay, fmtPct, legChance, oneIn, parseQuote, type LegInput } from "../src/lib/parlayBreakdown";

const mk = (vals: string[], mode: "odds" | "pct" = "pct", game = ""): LegInput[] => vals.map((v, i) => ({ id: String(i), label: `L${i + 1}`, mode, value: v, game }));

// Luke's real ticket: 53, 59, 83, 84, 74, 83, 60, 66 % at a 12.73x quote
const r = analyzeParlay(mk(["53", "59", "83", "84", "74", "83", "60", "66"]), "12.73x", "10");
assert.ok(r.p != null && Math.abs(r.p - 0.0530) < 0.0005, String(r.p));
assert.equal(fmtPct(r.p!), "5.3%");
assert.equal(r.oneIn, "1 in 19");
assert.ok(Math.abs(r.fair! - 18.86) < 0.05);
assert.ok(Math.abs(r.under! - 0.325) < 0.005); // pays ~32.5% under fair
assert.ok(Math.abs(r.ev! - -0.325) < 0.005);
assert.equal(r.weakest!.label, "L1"); // 53% is the weakest
assert.ok(Math.abs(r.without! - 0.1) < 0.001);
assert.equal(r.correlated.length, 0);
assert.match(r.verdict[1], /pays 32\.\d% under fair/);
assert.match(r.verdict[1], /-\$3\.2\d expected per ticket/);

// odds legs: -110 -> 52.38%, +150 -> 40%
assert.ok(Math.abs(legChance("odds", "-110")! - 0.5238) < 0.0001);
assert.equal(legChance("odds", "+150"), 0.4);
assert.equal(legChance("odds", "53"), null); // not American odds
assert.equal(legChance("pct", "0"), null);
assert.equal(legChance("pct", "100"), null);
assert.equal(legChance("pct", "62.5%"), 0.625);
assert.equal(legChance("pct", ""), null);
assert.equal(parseQuote("12.73x"), 12.73);
assert.equal(parseQuote("1"), null);
assert.equal(parseQuote(""), null);
assert.equal(oneIn(0.5), "1 in 2");
assert.equal(oneIn(0.004), "1 in 250");

// correlated legs: same game, normalized
const c = analyzeParlay([{ ...mk(["60"])[0], game: "CIN @ CLE" }, { ...mk(["55"])[0], id: "b", game: "cin@cle" }, { ...mk(["70"])[0], id: "c", game: "DEN @ LV" }], "", "");
assert.equal(c.correlated.length, 1);
assert.equal(c.correlated[0].legs.length, 2);
assert.match(c.verdict.join(" "), /share CIN @ CLE/);
assert.match(c.verdict.join(" "), /Add the quoted multiplier/);

// quote above fair -> positive EV, worded as over fair; invalid leg blocks results; blanks ignored
const o = analyzeParlay(mk(["50", "50"]), "5x", "");
assert.ok(Math.abs(o.ev! - 0.25) < 1e-9);
assert.match(o.verdict[1], /over fair/);
const bad = analyzeParlay([...mk(["50"]), { id: "x", label: "Bad", mode: "odds", value: "50", game: "" }, { id: "y", label: "", mode: "pct", value: "", game: "" }], "3x", "");
assert.equal(bad.p, null);
assert.equal(bad.problems.length, 1);
assert.equal(analyzeParlay(mk(["", ""]), "", "").legs.length, 0);
console.log("parlay breakdown ok");
