import assert from "node:assert/strict";
import { appendPoint, bestOf, clvPct, clvPoints, columnOf, sparkPath, type LinePoint } from "../src/lib/lineTrack";

let s = appendPoint(undefined, [100, -3, 45, -150, 130, -110, -110]);
s = appendPoint(s, [110, -3, 45, -150, 130, -110, -110]); // unchanged within the hour: skipped
assert.equal(s.length, 1);
s = appendPoint(s, [120, -3.5, 45, -160, 135, -110, -110]);
s = appendPoint(s, [190, -3.5, 45, -160, 135, -110, -110]); // hourly heartbeat
assert.equal(s.length, 3);
s = appendPoint(s, [90, -1, 1, 1, 1, 1, 1] as LinePoint); // older read ignored
assert.equal(s.length, 3);
assert.deepEqual(columnOf(s, "spread").map((x) => x.v), [-3, -3.5, -3.5]);
let big = s;
for (let i = 0; i < 300; i++) big = appendPoint(big, [1000 + i, i, 1, 1, 1, 1, 1]);
assert.equal(big.length, 120);
assert.equal(big[0][0], 100, "keeps the first read we saw");
assert.equal(sparkPath([1]), null);
assert.ok(sparkPath([1, 2, 3])?.startsWith("M"));
assert.deepEqual(bestOf([{ book: "DK", price: -115 }, { book: "FD", price: -105 }, { book: "X", price: null }]), { book: "FD", price: -105 });
assert.equal(bestOf([]), null);
assert.ok((clvPct(-105, -120) ?? 0) > 0, "beat the close");
assert.ok((clvPct(+150, +130) ?? 0) > 0);
assert.ok((clvPct(-130, -110) ?? 0) < 0);
assert.equal(clvPct(null, -110), null);
assert.equal(clvPct(50, -110), null);
assert.equal(clvPoints("spread", 7, 6), 1);
assert.equal(clvPoints("over", 44.5, 46), 1.5);
assert.equal(clvPoints("under", 44.5, 46), -1.5);
console.log("linetrack ok");
