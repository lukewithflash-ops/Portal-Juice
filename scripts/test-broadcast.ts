import assert from "node:assert/strict";
import { emoteFor, bannerSpot, calloutFor, camTransform, cameraFor, jerseyFor } from "../src/lib/broadcast";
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
console.log("broadcast ok");
