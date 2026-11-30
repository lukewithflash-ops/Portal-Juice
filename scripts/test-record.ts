import assert from "node:assert";
import { buildOfficialBoard, formatUnits, inLastDays, isPublicOfficial, officialTally, rowFromOwner, rowFromPortal, rowFromVip, type OfficialRow } from "../src/lib/officialRecord";
import { pickProfit } from "../src/lib/oddsCalc";
import type { OwnerPick } from "../src/lib/ownerPick";
import type { VipPick } from "../src/lib/vipCore";
import type { PortalPick } from "../src/lib/portalPick";

const now = Date.parse("2026-11-30T17:43:00Z"); // 9:43 AM PT

const ownerBase = {
  slot: "free" as const,
  date: "20261129",
  league: "nfl",
  gameId: "401873084",
  label: "ATL @ MIN",
  awayAbbr: "ATL",
  homeAbbr: "MIN",
  start: "2026-11-29T18:00:00Z",
  market: "ml" as const,
  side: "MIN",
  line: null,
  odds: "-316",
  provider: "DraftKings",
  note: "",
  postedAt: "2026-11-29T16:53:27.625Z",
  result: "hit" as const,
  final: "ATL 14 – MIN 28",
};

const win = rowFromOwner(ownerBase as OwnerPick, "choice-free");
assert.ok(win);
assert.equal(win!.pick, "MIN ML");
assert.equal(win!.odds, -316);
assert.equal(win!.result, "win");
assert.equal(win!.sport, "NFL");
assert.equal(win!.final, "ATL 14 – MIN 28");
assert.ok(win!.postedAt && Date.parse(win!.postedAt) < Date.parse(win!.start), "posted before kickoff");
const expectedUnits = pickProfit("win", -316, 1);
assert.equal(win!.units, expectedUnits);
assert.equal(formatUnits(win!.units), "+0.32");

const miss = rowFromOwner({ ...ownerBase, result: "miss", slot: "vip", date: "20261027", gameId: "x", start: "2026-10-27T00:00:00Z", postedAt: "2026-10-26T16:00:00Z" } as OwnerPick, "choice-vip");
assert.ok(miss);
assert.equal(miss!.result, "loss");
assert.equal(miss!.units, -1);
assert.equal(miss!.kindLabel, "VIP Bettor's Choice");

const futureVip: OfficialRow = {
  ...miss!,
  id: "vip-future",
  kind: "vip",
  kindLabel: "VIP pick",
  start: "2026-12-01T18:00:00Z",
  result: "win",
};
assert.equal(isPublicOfficial(futureVip, now), false, "VIP stays hidden until kickoff");
assert.equal(isPublicOfficial(miss!, now), true);
assert.equal(isPublicOfficial({ ...win!, result: null as never }, now), false);

const vipLoss = rowFromVip({
  id: "v1",
  date: "20261120",
  league: "nba",
  gameId: "9",
  game: "BOS @ NY",
  start: "2026-11-20T00:00:00Z",
  title: "BOS -3.5",
  sub: "",
  kind: "spread",
  leg: { league: "nba", gameId: "9", kind: "spread" },
  home: "NY",
  away: "BOS",
  reasons: [],
  risk: null,
  recent: null,
  odds: -110,
  provider: "DraftKings",
  tier: "High",
  chance: 60,
  chanceSource: "",
  score: 1,
  createdAt: "2026-11-19T18:00:00Z",
  result: "loss",
  final: "BOS 100 – NY 110",
  gradedAt: "2026-11-20T03:00:00Z",
} as VipPick);
assert.ok(vipLoss);
assert.equal(vipLoss!.result, "loss");
assert.equal(vipLoss!.units, -1);
assert.equal(vipLoss!.sport, "NBA");

const portal = rowFromPortal({
  date: "20261115",
  league: "nfl",
  gameId: "2",
  label: "CHI @ GB",
  awayAbbr: "CHI",
  homeAbbr: "GB",
  kind: "total",
  side: "Over",
  line: 41.5,
  open: 40,
  homeSpread: null,
  provider: "DraftKings",
  start: "2026-11-15T18:00:00Z",
  homework: "",
  result: "hit",
  final: "CHI 20 – GB 24",
} as PortalPick);
assert.ok(portal);
assert.equal(portal!.pick, "Over 41.5");
assert.equal(portal!.odds, null);
assert.equal(portal!.units, null, "no invented price, so no units");
assert.equal(portal!.postedAt, null);

const portalLoss = rowFromPortal({
  date: "20261114",
  league: "nfl",
  gameId: "3",
  label: "CHI @ GB",
  awayAbbr: "CHI",
  homeAbbr: "GB",
  kind: "total",
  side: "Under",
  line: 41.5,
  open: 40,
  homeSpread: null,
  provider: "DraftKings",
  start: "2026-11-14T18:00:00Z",
  homework: "",
  result: "miss",
  final: "CHI 20 – GB 24",
} as PortalPick);
assert.ok(portalLoss);
assert.equal(portalLoss!.result, "loss");
assert.equal(portalLoss!.units, null, "unpriced portal losses are not counted as -1u");
assert.equal(officialTally([portal!, portalLoss!]).units, 0);
assert.equal(officialTally([portal!, portalLoss!]).counted, 0);

const board = buildOfficialBoard([win!, miss!, vipLoss!, portal!, futureVip], now);
assert.equal(board.rows.length, 4, "future VIP excluded; losses included");
assert.ok(board.rows.some((r) => r.result === "loss"));
assert.deepEqual({ w: board.overall.w, l: board.overall.l, p: board.overall.p }, { w: 2, l: 2, p: 0 });
assert.equal(board.overall.rate, 50);
assert.ok(board.byKind.some((k) => k.label === "Bettor's Choice"));
assert.ok(board.bySport.some((s) => s.label === "NFL" && s.tally.n === 3));
assert.equal(inLastDays(win!, 7, now), true);
assert.equal(inLastDays(miss!, 7, now), false);
assert.equal(board.last7.w, 1);
assert.equal(board.last7.l, 0);
assert.ok(board.last30.l >= 1);
const t = officialTally([win!]);
assert.equal(t.units, expectedUnits);
console.log("official record ok");
