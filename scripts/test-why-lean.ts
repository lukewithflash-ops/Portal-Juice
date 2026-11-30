import assert from "node:assert/strict";
import type { GameResearch, TeamResearch } from "../src/lib/breakdown";
import { chooseLean } from "../src/lib/gameLean";
import { buildWhyLean } from "../src/lib/whyLean";

function team(abbr: string, id: string): TeamResearch {
  return { id, abbr, name: abbr, record: null, form: [], ats: null, ppg: null, papg: null, passAllowed: null, rushAllowed: null, batting: null, injuries: [] };
}

function game(): GameResearch {
  return {
    league: "nba",
    id: "9",
    label: "NYK @ BOS",
    start: "2026-11-30T23:00:00Z",
    state: "pre",
    venue: null,
    weather: null,
    indoor: true,
    odds: {
      provider: "DraftKings",
      spreadHome: -4.5,
      spreadHomeOpen: -3.5,
      total: 226.5,
      totalOpen: 226.5,
      homeMl: -180,
      awayMl: 150,
      homeMlOpen: -165,
      awayMlOpen: 140,
      overJuice: -110,
      underJuice: -110,
      homeSpreadJuice: -110,
      awaySpreadJuice: -110,
    },
    home: {
      ...team("BOS", "2"),
      form: [
        { result: "L", pf: 100, pa: 110, opp: "MIA", home: true, date: "2026-11-29T00:00:00Z" },
        { result: "L", pf: 98, pa: 112, opp: "ORL", home: true },
        { result: "W", pf: 120, pa: 110, opp: "CHI", home: true },
        { result: "L", pf: 101, pa: 108, opp: "MIL", home: false },
        { result: "L", pf: 99, pa: 115, opp: "CLE", home: false },
      ],
    },
    away: {
      ...team("NYK", "1"),
      form: [
        { result: "W", pf: 121, pa: 100, opp: "DET", home: false, date: "2026-11-28T00:00:00Z" },
        { result: "W", pf: 118, pa: 102, opp: "WAS", home: false },
        { result: "W", pf: 115, pa: 108, opp: "CHA", home: true },
        { result: "W", pf: 111, pa: 99, opp: "ATL", home: true },
        { result: "L", pf: 104, pa: 109, opp: "PHI", home: false },
      ],
    },
    pitchers: null,
  };
}

const g = game();
const lean = chooseLean(g);
assert.equal(lean.kind, "lean");
if (lean.kind !== "lean") throw new Error("expected a lean");
assert.ok(lean.why.factors.length >= 3 && lean.why.factors.length <= 5, String(lean.why.factors.length));
assert.ok(lean.why.factors.every((f) => f.text.trim() && (/\d/.test(f.text) || /back-to-back|Form|No-vig/i.test(f.text))));
assert.ok(lean.why.flip.length >= 1);
assert.match(lean.why.note, /Not a guarantee/);
assert.ok(["Max", "High", "Solid", "Lean", "None"].includes(lean.why.confidence));
const why = buildWhyLean(g, { leg: lean.leg, report: lean.report });
assert.equal(why.title, lean.why.title);
assert.ok(why.marketPct == null || (why.marketPct > 0 && why.marketPct < 100));
console.log("why lean ok");
