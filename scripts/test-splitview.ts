import assert from "node:assert/strict";
import { lookupSplit, matchSplitEvent, publicSplit, SHARP_GAP, type SplitEventLite } from "../src/lib/splitView";
import type { DkSplitEvent } from "../src/lib/teamDataCore";

const ev = (over: Partial<DkSplitEvent> & Pick<DkSplitEvent, "title" | "away" | "home">): DkSplitEvent => ({
  id: "1",
  awayAbbr: null,
  homeAbbr: null,
  when: "",
  markets: [],
  ...over,
});

const carTb = ev({
  title: "CAR Panthers @ TB Buccaneers",
  away: "CAR Panthers",
  home: "TB Buccaneers",
  awayAbbr: "CAR",
  homeAbbr: "TB",
  markets: [
    { name: "Moneyline", rows: [{ side: "TB Buccaneers", odds: "-192", handle: 39, bets: 49 }, { side: "CAR Panthers", odds: "+161", handle: 61, bets: 51 }] },
    { name: "Spread", rows: [{ side: "TB Buccaneers -3.5", odds: "-103", handle: 58, bets: 52 }, { side: "CAR Panthers +3.5", odds: "-116", handle: 42, bets: 48 }] },
    { name: "Total", rows: [{ side: "Over 43.5", odds: "-110", handle: 91, bets: 74 }, { side: "Under 43.5", odds: "-110", handle: 9, bets: 26 }] },
  ],
});
const view = publicSplit(carTb)!;
assert.equal(view.markets.length, 3);
assert.equal(SHARP_GAP, 10);
assert.equal(view.markets[0].rows.find((r) => r.side.startsWith("CAR"))!.sharp, true, "CAR ML 61 money vs 51 bets");
assert.equal(view.markets[0].rows.find((r) => r.side.startsWith("TB"))!.sharp, false);
assert.equal(view.markets[2].rows.find((r) => r.side.startsWith("Over"))!.sharp, true, "Over 91 vs 74");
assert.equal(view.markets[1].rows.every((r) => !r.sharp), true, "spread gaps under 10");

const thin = ev({
  title: "A @ B",
  away: "A",
  home: "B",
  markets: [{ name: "Moneyline", rows: [{ side: "A", odds: "-110", handle: 100, bets: 100 }, { side: "B", odds: "+100", handle: 0, bets: 0 }] }],
});
assert.equal(publicSplit(thin), null, "100/0 market hidden");

const wsu = ev({ title: "Washington State @ Murray State", away: "Washington State", home: "Murray State", markets: carTb.markets });
const other = ev({ title: "Montana @ Arizona State", away: "Montana", home: "Arizona State", markets: carTb.markets });
assert.equal(
  matchSplitEvent([wsu, other], { homeAbbr: "MUR", awayAbbr: "WSU", homeName: "Murray State Racers", awayName: "Washington State Cougars" })?.title,
  "Washington State @ Murray State",
  "college full-name match, not last-word State/State",
);
assert.equal(
  matchSplitEvent([carTb], { homeAbbr: "TB", awayAbbr: "CAR", homeName: "Tampa Bay Buccaneers", awayName: "Carolina Panthers" })?.awayAbbr,
  "CAR",
);
const ohio = ev({ title: "Ohio State @ Michigan State", away: "Ohio State", home: "Michigan State", markets: carTb.markets });
assert.equal(
  matchSplitEvent([wsu, ohio], { homeAbbr: "X", awayAbbr: "Y", homeName: "State", awayName: "State" }),
  null,
  "ambiguous nickname is not a match",
);

const lite: SplitEventLite = { away: wsu.away, home: wsu.home, awayAbbr: null, homeAbbr: null, markets: publicSplit(wsu)!.markets };
const hit = lookupSplit({ at: null, leagues: { ncaab: { at: "", events: [lite] } } }, "ncaam", {
  homeAbbr: "MUR",
  awayAbbr: "WSU",
  homeName: "Murray State Racers",
  awayName: "Washington State Cougars",
});
assert.ok(hit && hit.markets.length === 3, "ncaam alias looks up ncaab board");
console.log("splitview ok");
