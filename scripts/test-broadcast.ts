import assert from "node:assert/strict";
import { groupPlays, markStarts, emoteFor, bannerSpot, calloutFor, camTransform, cameraFor, jerseyFor } from "../src/lib/broadcast";
import { situationAt } from "../src/lib/emotes";
import { isBigPlay } from "../src/lib/tracker";
import type { VizSpec } from "../src/lib/playViz";

const base = { id: "1", teamId: "1", side: "home", player: "C.Williams", caption: "x", big: null } as const;
const fb = (o: Record<string, unknown>) => ({ ...base, sport: "football", kind: "pass", x1: 30, x2: 50, first: false, td: false, turnover: false, penalty: false, good: null, ...o }) as unknown as VizSpec;
const ct = (o: Record<string, unknown>) => ({ ...base, sport: "court", kind: "shot", x: 10, y: 20, made: true, points: 2, ...o }) as unknown as VizSpec;

assert.equal(calloutFor(fb({ td: true }))?.text, "TOUCHDOWN");
assert.equal(calloutFor(fb({ turnover: true, caption: "pass INTERCEPTED by X" }))?.text, "INTERCEPTION");
assert.equal(calloutFor(fb({ turnover: true, caption: "FUMBLES, recovered by Y" }))?.text, "FUMBLE");
assert.equal(calloutFor(fb({ kind: "sack" }))?.text, "SACK");
assert.equal(calloutFor(fb({ first: true }))?.text, "FIRST DOWN");
assert.equal(calloutFor(fb({ kind: "fg", good: false }))?.text, "NO GOOD");
assert.equal(calloutFor(fb({})), null, "an ordinary play gets no banner");
assert.equal(calloutFor(ct({ points: 3 }))?.text, "FROM DEEP");
assert.equal(calloutFor(ct({ points: 2 })), null);
assert.equal(calloutFor({ ...base, sport: "diamond", kind: "hr" } as unknown as VizSpec)?.text, "HOME RUN");

assert.equal(cameraFor(fb({ x1: 30, x2: 40 }))?.s, 1.9, "short gain: close");
assert.equal(cameraFor(fb({ x1: 20, x2: 70 }))?.s, 1.22, "long gain: wide");
assert.equal(cameraFor(fb({ kind: "penalty" })), null);
assert.equal(cameraFor(ct({ x: null, y: null })), null, "no ESPN coordinates: no camera");
assert.ok(cameraFor(ct({})));
{
  // a field goal near the left goal line, zoomed: the banner must sit inside what the camera shows (x from 0)
  const k = fb({ kind: "fg", x1: 12, x2: 0 });
  const bs = bannerSpot(k, cameraFor(k), 10);
  assert.ok(bs.x - 25 >= 0, "banner left edge on screen: " + bs.x);
}

// camera never shows past the edge of the field
const vb = { x: 0, y: 0, w: 120, h: 54 };
assert.equal(camTransform(null, vb), "translate(0px, 0px) scale(1) translate(0px, 0px)");
assert.ok(camTransform({ x: 2, y: 27, s: 2 }, vb).endsWith("translate(-30px, -27px)"), "clamped at the left edge: view starts at x=0");

const snap = {
  homeAbbr: "CHI", awayAbbr: "DET",
  boxes: [
    { abbr: "CHI", players: [{ name: "Caleb Williams", jersey: "18" }, { name: "Zach Williams", jersey: "5" }] },
    { abbr: "DET", players: [{ name: "Jameson Williams", jersey: "1" }, { name: "Amon-Ra St. Brown", jersey: "14" }] },
  ],
} as never;
assert.equal(jerseyFor(snap, "C.Williams", "home"), "18");
assert.equal(jerseyFor(snap, "Z.Williams", "home"), "5");
assert.equal(jerseyFor(snap, "J.Williams", "away"), "1");
assert.equal(jerseyFor(snap, "Williams", "home"), null, "last name only is not enough");
assert.equal(jerseyFor(snap, "D.Williams", "home"), null, "no match: no number");
assert.equal(jerseyFor(snap, "K.Nobody", null), null);
assert.equal(emoteFor("Receiving Yards").word, "CATCH");
assert.equal(emoteFor("Rebounds").word, "BOARD");
assert.equal(emoteFor("Mystery").word, "MOMENT");
// Timeline: drives group the plays; skip buttons land on drive starts.
const P = (id: string, driveId: string | null, period = "1") => ({ id, driveId, period, text: id, scoring: false, turnover: false }) as never;
const plays = [P("a", "d1"), P("b", "d1"), P("c", "d2"), P("d", "d2"), P("e", "d3", "2")];
assert.deepEqual(markStarts(plays, true), [1, 3, 5]);
assert.deepEqual(markStarts([P("a", null, "1"), P("b", null, "1"), P("c", null, "2")], false), [1, 3]);
const gs = groupPlays({ plays, drives: [{ id: "d1", abbr: "TB", result: "FG", resultLong: "Field Goal", description: "5 plays", isScore: true }] } as never, true);
assert.equal(gs.length, 3);
assert.equal(gs[0].title, "TB · Field Goal");
assert.deepEqual(gs[0].items.map((x) => x.i), [1, 2]);
assert.equal(gs[2].items[0].i, 5);
// Formation placement: a timeout carries a bogus 0 yards-to-end-zone, so the spot comes from ESPN's own down text.
const sn = { homeId: "27", homeAbbr: "TB", awayAbbr: "LAC" };
const tp = (o: Record<string, unknown>) => ({ down: 4, distance: 1, yardsToEndzone: 0, teamId: "27", typeText: "Timeout", downText: "4th & 1 at TB 44", spot: null, ...o }) as never;
assert.equal(situationAt(sn, tp({}))?.yardsToEndzone, 56, "TB own 44 = 56 from the goal TB attacks");
assert.equal(situationAt(sn, tp({ yardsToEndzone: 57, typeText: "Pass", downText: "3rd & 2 at TB 43" }))?.yardsToEndzone, 57, "a real snap keeps ESPN's number");
assert.equal(situationAt(sn, tp({ downText: null })), null, "no spot, no formation");
assert.equal(situationAt(sn, tp({ down: null })), null);

// Big plays: kicks and routine field goals are not; 20+ scrimmage yards, long FGs, TDs, turnovers and 3rd-down sacks are.
const bp = (text: string, o: Record<string, unknown> = {}) => isBigPlay({ text, typeText: "", points: 0, down: 1, ...o } as never);
assert.equal(bp("C.McLaughlin kicks 65 yards from TB 35 to end zone, Touchback to the LAC 35."), false);
assert.equal(bp("C.McLaughlin 48 yard field goal is GOOD", { points: 3 }), false);
assert.equal(bp("C.McLaughlin 54 yard field goal is GOOD", { points: 3 }), true);
assert.equal(bp("B.Mayfield pass deep right to C.Godwin for 31 yards"), true);
assert.equal(bp("B.Irving right tackle for 4 yards"), false);
assert.equal(bp("J.Herbert sacked at LAC 20 for -8 yards", { down: 3 }), true);
assert.equal(bp("J.Herbert sacked at LAC 20 for -8 yards", { down: 1 }), false);
assert.equal(bp("PENALTY on TB, Holding, 10 yards"), false);
assert.equal(bp("J.Smith 3-pointer made", { points: 3 }), true, "basketball threes still count");
assert.equal(bp("pass intercepted by X", { typeText: "Pass Interception Return" }), true);

// Portrait window: 54 of the 120 yards across, following the ball.
const f = fb({ x1: 60, x2: 66 });
assert.equal(cameraFor(f, 54)?.s, 1.5, "short play: tight, capped so the sidelines stay in");
assert.ok((cameraFor(fb({ x1: 20, x2: 85 }), 54)?.s ?? 9) < 0.8, "long play: pull back to hold the whole run");
assert.equal(cameraFor(f)?.s, 1.9, "landscape unchanged");
const win = { x: 0, y: 0, w: 54, h: 54 }, whole = { x: 0, y: 0, w: 120, h: 54 };
assert.ok(camTransform({ x: 60, y: 27, s: 1 }, win, whole).endsWith("translate(-60px, -27px)"));
assert.ok(camTransform({ x: 2, y: 27, s: 1 }, win, whole).endsWith("translate(-27px, -27px)"), "clamped at the left goal line");
assert.ok(camTransform({ x: 118, y: 27, s: 1 }, win, whole).endsWith("translate(-93px, -27px)"), "clamped at the right goal line");
{
  const k = fb({ x1: 60, x2: 66 });
  const bs = bannerSpot(k, cameraFor(k, 54), 10, 54);
  assert.ok(bs.size < 5.2 && bs.size >= 2.2, "banner text shrinks to fit the narrow window: " + bs.size);
  assert.ok(bs.y + bs.size < 24, "banner stays above the formation at the hash: y=" + bs.y);
}
console.log("broadcast ok");
