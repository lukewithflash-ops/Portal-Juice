import assert from "node:assert/strict";
import { groupSlips, legFromPick, legState, withFootballMarket, type Leg } from "../src/lib/motivation";
import type { Pick } from "../src/lib/types";

const mk = (status: Leg["status"], key = "s1"): Leg => ({ pickId: status + Math.random(), slipKey: key, league: "nfl", gameId: "1", name: "A B", market: "tackles", line: 6.5, side: "Over", value: null, pace: null, toGo: null, fill: 0, tone: "flat", status, progress: "", hype: null, final: false });
const [s] = groupSlips([mk("cleared"), mk("on-track"), mk("behind"), mk("no-match"), mk("missed"), mk("waiting")]);
assert.deepEqual([s.hit, s.live, s.dead, s.toPlay, s.total], [1, 3, 1, 1, 6]);
assert.equal(legState(mk("missed")), "dead");
assert.equal(legState(mk("waiting")), "toPlay");

// A football slip's "goals" is a kicker's field goals made.
const pick = { id: "p", league: "nfl", gameId: "401873100", subject: "Cam Little", market: "goals", line: 0.5, selection: "Over", createdAt: "2026-12-06T10:00:00Z" } as unknown as Pick;
assert.equal(withFootballMarket(pick).market, "Field Goals Made");
assert.equal(withFootballMarket({ ...pick, league: "nhl" } as Pick).market, "goals");
const leg = legFromPick(pick, null);
assert.ok(leg && /field goals made/i.test(leg.market), leg?.market);
console.log("live slip ok");
