import assert from "node:assert/strict";
import { checkIn, liveCount, prevDay } from "../src/lib/dayStreakCore";

assert.equal(prevDay("2026-03-01"), "2026-02-28");
assert.equal(prevDay("2027-01-01"), "2026-12-31");
let s = checkIn(null, "2026-12-01");
assert.deepEqual(s, { last: "2026-12-01", count: 1, best: 1 });
assert.equal(checkIn(s, "2026-12-01"), s);
s = checkIn(s, "2026-12-02");
s = checkIn(s, "2026-12-03");
assert.deepEqual(s, { last: "2026-12-03", count: 3, best: 3 });
assert.equal(liveCount(s, "2026-12-04"), 3);
assert.equal(liveCount(s, "2026-12-05"), 0);
s = checkIn(s, "2026-12-06");
assert.deepEqual(s, { last: "2026-12-06", count: 1, best: 3 });
console.log("daystreak ok");
