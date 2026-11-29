import assert from "node:assert/strict";
import { americanToDecimal, decimalToAmerican, parlayPayout, payoutOnWin, pickProfit, unitsRoi } from "../src/lib/oddsCalc";

assert.equal(americanToDecimal(-110)?.toFixed(4), (1 + 100 / 110).toFixed(4));
assert.equal(americanToDecimal(150), 2.5);
assert.equal(decimalToAmerican(2.5), 150);
const single = payoutOnWin(110, -110)!;
assert.equal(single.profit, 100);
assert.equal(single.payout, 210);
assert.ok(Math.abs(single.implied - 110 / 210) < 0.0001);

const parlay = parlayPayout(["-110", "-110"], 100)!;
assert.ok(parlay.american > 200 && parlay.american < 280);
assert.ok(parlay.profit > 260 && parlay.profit < 280);
assert.ok(parlay.payout > 360 && parlay.payout < 380);

assert.equal(pickProfit("loss", -110, 0), -1);
assert.equal(pickProfit("win", -110, 110), 100);
assert.equal(pickProfit("push", -110, 100), 0);
assert.equal(pickProfit("open", -110, 100), null);

const u = unitsRoi([
  { status: "win", odds: -110, stake: 110 },
  { status: "loss", odds: -110, stake: 110 },
  { status: "push", odds: -110, stake: 110 },
  { status: "open", odds: -110, stake: 110 },
]);
assert.equal(u.counted, 3);
assert.equal(u.risked, 220);
assert.equal(u.profit, -10);
assert.equal(u.roi, -4.5);

console.log("odds calc ok");
