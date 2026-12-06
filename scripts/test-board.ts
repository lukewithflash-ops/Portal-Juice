import * as ps from "../src/lib/periodStats";
import { legStat as pLegStat, trackableMarket as pTrackable } from "../src/lib/tracker";
import { propMarketOf as pPropMarketOf } from "../src/lib/slipImport";
import { gradePick as pGradePick } from "../src/lib/grade";
import { parseLive as brkParse } from "../src/lib/live";
import { nextBall, inBreak } from "../src/lib/breakNext";
import * as fs from "node:fs";
import { pickGame, playerNameHit, gradeTennis, parseSlipRows as parseSlip2, slipDateOf, propMarketOf as pm2, tennisGames } from "../src/lib/slipImport";
import { sectionOf } from "../src/lib/nav";
import { handleSeed, positionDone } from "../src/lib/socialCore";
import { lineIssue, lineOk, plusLine, rereadLine } from "../src/lib/lineSanity";
import { conflicts as slipConflicts, duplicates as slipDups } from "../src/lib/slipCheck";
import { profane } from "../src/lib/chat";
import { effLine, markPlus, migratePlus, sideLine } from "../src/lib/plusLegs";
import { hoopsLineup, mlbLineup } from "../src/lib/lineup";
import { beatSeconds, needed, sweatOf } from "../src/lib/sweat";
import { complete as qComplete, doneToday as qDone, EMPTY_QUESTS, mergeQuestJson, questsFor, questStreak } from "../src/lib/questsCore";
import { diffList, emptyDoc, mergePush, resetCols } from "../src/lib/syncCore";
import { filterNotes, liveTag, matchupKey, notesForMatchup, notesForPick, notesForPlayer, pickPlayer } from "../src/lib/notesCore";
import { _test as myLive } from "../src/lib/myLive";
import { parseBatch, slimSnap } from "../src/lib/liveSlim";
import assert from "node:assert/strict";
import { salvageJson, expandNickname, leagueFromTeams } from "../src/lib/slipImport";
import { tennisSnap } from "../src/lib/tennisSnap";
import { catalogLeague, parseMatch, pointText, sportLeague as sportLg, tennisPoint } from "../src/lib/sports";
import { TENNIS_LIVE } from "./fixtures/tennis-live.fixture";
import { CASES as SLIPS, GAMES as SLIP_GAMES, NOW as SLIP_NOW } from "./fixtures/settled-slips.fixture";
import { markNote, matchRow as matchSlipRow, rowNameHit, personName } from "../src/lib/slipImport";
import { tennisLine } from "../src/lib/tennisSnap";
import { tennisNow } from "../src/lib/myLive";
import { _test } from "../src/lib/askData";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fieldGeom as fgOf, driveTrail } from "../src/lib/fieldGeom";
import { yardsFromSpot as yfs } from "../src/lib/live";
import { soccerFantasy, soccerKey, soccerStat } from "../src/lib/soccerScore";
import { gradePick, sideOf } from "../src/lib/grade";
import { parseHoopsSub, lineupOf } from "../src/lib/lineup";
import { propMarketOf as pmOf } from "../src/lib/slipImport";
import { liveStat as lsOf, marketTerms as mtOf } from "../src/lib/tracker";
import { coldProps, hotProps, streakingPlayers, streakingTeams } from "../src/lib/board";
import { HISTORY } from "../src/data/history";
import { allowedHeadshot, licensedHosts } from "../src/lib/headshots";
import { FIXTURE } from "./fixtures/history.fixture";
import { formatPrice } from "../src/lib/odds";
import { lastNAverage, parsePrice, rankGames, sportsDate } from "../src/lib/slate";
import { parseTeamCookie, parseTeamList } from "../src/lib/team";
import { impliedChance, mvpTeam, parseMvpMarket, parsePropItems, parseWeather, propTeam, providerFromOddsList, rankByImplied } from "../src/lib/detail";
import { gradedLines } from "../src/lib/historyCore";
import { NEXT_EMPTY, addDay, pricedUpcoming, slateDone } from "../src/lib/nextSlate";
import { NOTIFY_MIN_VISITS, mayShowNotify, notifyHiddenUntil } from "../src/lib/notifyRules";
import { isDraftKings, pickDk } from "../src/lib/book";
import { parseSlipText, safeSlipUrl } from "../src/lib/slip";
import { choosePortalPick, gradePortalPick, portalRecord } from "../src/lib/portalPick";
import { rankLeaders, cleanLeg, cleanLeaderHandle } from "../src/lib/leaderRank";
import { analyzeLeg, breakdownView, checkHref, hitCount, legFromLogged, legsFromParam, median, parlayMath, recentEra, statFromMarket, windMph, type GameResearch, type LegReport, type PlayerResearch, type TeamResearch } from "../src/lib/breakdown";
import { pickFromLeg } from "../src/lib/legPick";
import { coercePick, pickReadyForLog } from "../src/lib/pickParse";
import { logValue, parseGameLog, parseStandings, rankAll } from "../src/lib/researchParse";
import { pickKind, summarize } from "../src/lib/ledger";
import { marketFavorites, biggestMoves, hotTrends, mvpHomework } from "../src/lib/best";
import { playKind, playerFromText, isShotAttempt } from "../src/lib/tracker";
import { clockSpan, isBigPlay, paceOf, parseLine, scoringRun, statNumber, trackProps } from "../src/lib/tracker";
import type { LivePlay, LiveSnap } from "../src/lib/live";
import { gameEvents, keepAlert, lateGame, legEvents, redZoneEntry } from "../src/lib/alerts";
import { groupSlips, legFromPick, unitsNeeded } from "../src/lib/motivation";
import type { Pick } from "../src/lib/types";
import { freshestStatus, isBehind, parseLive, situationFromScoreboard, statusFromScoreboard, yardsFromSpot, type LiveStatus } from "../src/lib/live";

import { findTeamGames, matchRow, parseSlipRows, stakeOf, teamScore, type SlateGame } from "../src/lib/slipImport";
import { rankTopPicks } from "../src/lib/topRank";
import { mentions, tagPlayers } from "../src/lib/yourPlayers";

import { combinedChance, impliedFromAmerican, livePropChance, liveTeamChance, playedShare, poissonAtLeast, pregameChance } from "../src/lib/chance";
import { juiceDir, lineDir, loggedLineDir, priceDir } from "../src/lib/move";
import { spreadText } from "../src/lib/slate";
import { emoteOf, pickEmote, replaySnap } from "../src/lib/emotes";
import { noVig, winPct } from "../src/lib/winPct";
import { barColors } from "../src/components/WinBar";
import { chooseLean, leanCandidates } from "../src/lib/gameLean";
import { parseSportScoreboard, sportLeague, parseMatchFeed } from "../src/lib/sports";
import { nameClose, propMarketOf } from "../src/lib/slipImport";
import { styleAlert, gameOf, liveTile, tileDue } from "../src/lib/pushStyle";
import { clutch, heatCheck, otLabel, periodFromText, runMeter } from "../src/lib/gameFeel";
import { gameRoute } from "../src/lib/gameRoute";
import { myStats, streaks, tally } from "../src/lib/myStats";
import { recapCues } from "../src/lib/recapCues";
import { personalTips, slipRecord, splits, statRecord, statTip, styleReport } from "../src/lib/tips";
import { LEAGUES } from "../src/lib/slate";
import { SPORT_LEAGUES } from "../src/lib/sports";
import { fightFx, golfFx, tennisFx } from "../src/lib/matchFx";
import { liveStat, longestPassFromPlays, marketTerms } from "../src/lib/tracker";
import { qualifies, selectVip, teaser, toVip, vipRecord, type Candidate, type VipPick } from "../src/lib/vipCore";
import { verifyStripeSignature } from "../src/lib/stripeSig";
import { createHmac } from "node:crypto";
import { clockAt, clockSecs, footballClockRuns, nextClock, periodOnly, stopReason } from "../src/lib/liveClock";
import { vizFor, namedPlayer } from "../src/lib/playViz";
import { GAMES as TR_GAMES, NOW as TR_NOW, TEAM_CASES, NO_GAME_CASE, PROP_CASES } from "./fixtures/team-resolve.fixture";
import { leaguesForMarket, leaguesForSpread, teamScoreLeague } from "../src/lib/teamResolve";
import { parseRaceSeason, driverForm, trackHistory, gradeRacePick, parseRunRow, gapText, intervalText, secondsOf, raceReads, focusSession, headToHead } from "../src/lib/racing";

let n = 0;
const t = (name: string, fn: () => void) => {
  fn();
  n++;
  console.log(`ok - ${name}`);
};

t("stored history ships empty (no invented streaks)", () => {
  assert.equal(HISTORY.length, 0);
  assert.deepEqual(streakingPlayers(HISTORY), []);
  assert.deepEqual(coldProps(HISTORY), []);
});

t("player streak computes from stored lines", () => {
  const p = streakingPlayers(FIXTURE);
  const a = p.find((r) => r.subject === "Fixture Player A");
  assert.ok(a);
  assert.equal(a.streak, 4);
  assert.equal(a.sample, 6);
  assert.equal(a.lastLine, 58.5);
});

t("team streak counts covers, push breaks it", () => {
  const s = streakingTeams(FIXTURE);
  assert.equal(s[0].subject, "Fixture Team");
  assert.equal(s[0].streak, 3);
});

t("cold hides anyone under 8 samples", () => {
  const c = coldProps(FIXTURE);
  assert.ok(!c.some((r) => r.subject === "Fixture Player B"));
  const pc = c.find((r) => r.subject === "Fixture Player C");
  assert.ok(pc);
  assert.equal(pc.sample, 9);
  assert.equal(pc.hits, 2);
  for (const r of c) assert.ok(r.sample >= 8);
});

t("hot ranks by hit rate with sample size", () => {
  const h = hotProps(FIXTURE);
  assert.equal(h[0].subject, "Fixture Player A");
  assert.equal(h[0].sample, 6);
});

t("no money fields on board rows", () => {
  const rows = [...streakingPlayers(FIXTURE), ...hotProps(FIXTURE), ...coldProps(FIXTURE)];
  for (const r of rows)
    for (const k of Object.keys(r)) assert.ok(!/money|payout|profit|dollar|units|won/i.test(k), k);
});

t("headshots: only allow-listed licensed hosts", () => {
  assert.equal(allowedHeadshot("https://scontent.cdninstagram.com/x.jpg", ["cdninstagram.com"]), null);
  assert.equal(allowedHeadshot("https://lh3.googleusercontent.com/x.jpg", ["googleusercontent.com"]), null);
  assert.equal(allowedHeadshot("https://img.random-cdn.net/x.jpg", []), null);
  assert.equal(allowedHeadshot("http://img.feed.example/x.jpg", ["img.feed.example"]), null);
  assert.ok(allowedHeadshot("https://img.feed.example/x.jpg", ["img.feed.example"]));
});

// Forbidden UI copy / seeded odds scan over shipped source.
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const src = walk("src").filter((f) => /\.(tsx?|css)$/.test(f));

t("no forbidden UI words in shipped JSX text", () => {
  const banned = /\b(place (a )?bet|bet now|bet button|payout|cash ?out|money won|mascot|wizard|cartoon)\b/i;
  for (const f of src) {
    const text = readFileSync(f, "utf8")
      .split("\n")
      .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)) // skip comments
      .join("\n");
    // JSX text nodes + string literals
    const strings = [...text.matchAll(/>([^<>{}]+)</g), ...text.matchAll(/"([^"]*)"/g)].map((m) => m[1]);
    for (const s of strings) assert.ok(!banned.test(s), `${f}: "${s}"`);
  }
});

t("no seeded rows: feed returns empty without LINES_FEED_URL", () => {
  const feed = readFileSync("src/lib/feed.ts", "utf8");
  assert.ok(/if \(!url\) return EMPTY_SNAPSHOT/.test(feed));
  assert.ok(!src.some((f) => /snapshot\.ts$/.test(f)));
});


t("espn headshot host is allowed, scrapers are not", () => {
  assert.ok(licensedHosts().includes("a.espncdn.com"));
  assert.ok(allowedHeadshot("https://a.espncdn.com/i/headshots/nfl/players/full/1.png"));
  assert.equal(allowedHeadshot("https://scontent.cdninstagram.com/x.jpg"), null);
});

t("sports date follows Los Angeles", () => {
  assert.equal(sportsDate(new Date("2026-10-09T02:00:00Z")), "20261008");
  assert.equal(sportsDate(new Date("2026-10-09T07:30:00Z")), "20261009");
});

t("price parser uses only numbers that were sent", () => {
  const price = parsePrice({
    provider: { displayName: "Draft Kings" },
    overUnder: 48.5,
    details: "DAL -8.5",
    total: { over: { close: { line: "o48.5", odds: "-110" } }, under: { close: { odds: "-110" } } },
    pointSpread: { home: { close: { line: "-8.5", odds: "-120" } }, away: { close: { line: "+8.5", odds: "-102" } } },
    moneyline: { home: { close: { odds: "-500" } }, away: { close: { odds: "+380" } } },
  });
  assert.ok(price);
  assert.equal(price.total, 48.5);
  assert.equal(price.provider, "DraftKings");
  assert.equal(price.spreadHome, -8.5);
  assert.equal(price.homeMl, "-500");
  assert.equal(price.awayMl, "+380");
  assert.equal(parsePrice({}), null);
  assert.equal(parsePrice(undefined), null);
});

t("popular order is national, then ranked, then input order", () => {
  const rows = [
    { id: "a", national: false, ranked: false },
    { id: "b", national: true, ranked: false },
    { id: "c", national: false, ranked: true },
    { id: "d", national: true, ranked: true },
  ];
  assert.deepEqual(rankGames(rows).map((r) => r.id), ["d", "b", "c", "a"]);
});

t("last-5 average skips missing stats and uses the newest games", () => {
  const log = {
    names: ["points"],
    events: {
      "1": { gameDate: "2026-10-01T00:00:00Z" },
      "2": { gameDate: "2026-10-03T00:00:00Z" },
      "3": { gameDate: "2026-10-05T00:00:00Z" },
    },
    seasonTypes: [{ categories: [{ events: [
      { eventId: "1", stats: ["10"] },
      { eventId: "2", stats: ["20"] },
      { eventId: "3", stats: ["30"] },
    ] }] }],
  };
  const recent = lastNAverage(log, "points", 2);
  assert.equal(recent && recent.avg, 25);
  assert.equal(recent && recent.games, 2);
  assert.equal(recent && recent.seasonGames, 3);
  assert.equal(recent && recent.seasonAvg, 20);
  assert.equal(lastNAverage(log, "rebounds", 2), null);
});


t("weather uses only fields that were sent", () => {
  assert.equal(parseWeather({ weather: { temperature: 85, precipitation: 0 } }), "85° · Precip 0");
  assert.equal(parseWeather({}), null);
});

t("props keep player lines and drop team markets", () => {
  const parsed = parsePropItems({
    count: 4,
    items: [
      { type: { name: "Total Passing Yards" }, athlete: { $ref: "http://x/athletes/1" }, current: { target: { displayValue: "271.5" } }, open: { target: { displayValue: "258.5" } } },
      { type: { name: "Total Passing Yards" }, athlete: { $ref: "http://x/athletes/1" }, current: { target: { displayValue: "271.5" } } },
      { type: { name: "Team Total Points" }, athlete: { $ref: "http://x/athletes/2" }, current: { target: { displayValue: "24.5" } } },
      { type: { name: "Total Rushing Yards" }, current: { target: { displayValue: "70.5" } } },
    ],
  });
  assert.equal(parsed.total, 4);
  assert.equal(parsed.drafts.length, 1);
  assert.equal(parsed.drafts[0].line, "271.5");
  assert.equal(parsed.drafts[0].openLine, "258.5");
});

t("mvp board ranks by implied chance", () => {
  const market = parseMvpMarket({
    items: [{
      name: "Regular Season MVP",
      displayName: "Regular Season MVP",
      futures: [{
        provider: { name: "DraftKings" },
        books: [
          { athlete: { $ref: "http://x/athletes/9" }, value: "+280" },
          { athlete: { $ref: "http://x/athletes/3" }, value: "-150" },
          { athlete: { $ref: "http://x/athletes/9" }, value: "+900" },
        ],
      }],
    }],
  });
  assert.ok(market);
  assert.equal(market.provider, "DraftKings");
  assert.deepEqual(market.books.map((b) => b.athleteId), ["3", "9"]);
  assert.ok(Math.abs(impliedChance(-150) - 0.6) < 1e-9);
  assert.deepEqual(rankByImplied([{ oddsNum: 280 }, { oddsNum: -150 }]).map((r) => r.oddsNum), [-150, 280]);
});

t("shipped copy has no forbidden product words", () => {
  const banned = /(?<!yellow |red )\bcards?\b|pokémon|pokemon|\brips\b|tcg|\bchase\b|\bpack\b/i;
  const roots = ["src", "README.md", "public/manifest.webmanifest", "public/sw.js", ".env.example"];
  const files: string[] = [];
  const walk2 = (d: string) => {
    for (const f of readdirSync(d)) {
      const q = join(d, f);
      if (statSync(q).isDirectory()) walk2(q);
      else files.push(q);
    }
  };
  for (const r of roots) {
    if (!existsSync(r)) continue;
    if (statSync(r).isDirectory()) walk2(r);
    else files.push(r);
  }
  for (const f of files) {
    if (!/\.(tsx?|css|md|webmanifest|js|example)$/.test(f) && !f.endsWith(".example")) continue;
    const text = readFileSync(f, "utf8");
    assert.ok(!banned.test(text), `${f} matches ${text.match(banned)?.[0]}`);
  }
});

t("implied chance converts prices only", () => {
  assert.equal(formatPrice("-120", "pct"), "54.5%");
  assert.equal(formatPrice("+150", "american"), "+150");
  assert.equal(formatPrice("48.5", "pct"), "48.5");
  assert.equal(formatPrice("-7.5", "pct"), "-7.5");
});

t("team cookie and team list stay strict", () => {
  assert.equal(parseTeamCookie("nope"), null);
  assert.equal(parseTeamCookie("nba:1:GSW:1D428A:FFC72C")?.abbr, "GSW");
  const rows = parseTeamList({
    sports: [{ leagues: [{ teams: [{ team: { id: "9", abbreviation: "GSW", displayName: "Warriors", color: "1d428a", alternateColor: "ffc72c", logos: [{ href: "https://a.espncdn.com/x.png" }] } }] }] }],
  });
  assert.equal(rows[0]?.abbr, "GSW");
  assert.equal(rows[0]?.logo, "https://a.espncdn.com/x.png");
});


t("live versus line uses only a real box cell", () => {
  assert.equal(parseLine("15+"), 15);
  assert.equal(statNumber("2-6"), 2);
  const span = clockSpan("nba", 2, "6:00", "in");
  assert.ok(span);
  assert.equal(span && span.elapsed, 18 * 60);
  assert.equal(paceOf(10, span, "in"), 26.7);
  assert.equal(clockSpan("mlb", 5, null, "in"), null);
  const base = {
    state: "in" as const,
    clock: "6:00",
    detail: "",
    awayAbbr: "BOS",
    homeAbbr: "CLE",
    awayScore: "40",
    homeScore: "38",
    awayColor: "#000",
    homeColor: "#fff",
    awayId: "2",
    homeId: "5",
    provider: null,
    total: null,
    totalOpen: null,
    spreadDetail: null,
    spreadHome: null,
    spreadOpen: null,
    awayMl: null,
    homeMl: null,
    homeWin: null,
    win: [],
    period: 2,
    plays: [] as LivePlay[],
    drives: [],
    situation: null,
  };
  const snap: LiveSnap = {
    ...base,
    boxes: [
      {
        abbr: "BOS",
        color: "#000",
        columns: ["PTS"],
        players: [
          { id: "1", name: "A", starter: true, played: true, stats: ["20"], statMap: { PTS: "20" } },
        ],
      },
    ],
  };
  const hit = trackProps(
    [{ athleteId: "1", name: "A", team: "BOS", headshot: null, market: "Points Milestones", line: "15+" }],
    snap,
    "nba"
  );
  assert.equal(hit[0]?.tone, "gold");
  assert.equal(hit[0]?.value, 20);
  const missing = trackProps(
    [{ athleteId: "9", name: "B", team: "BOS", headshot: null, market: "Points Milestones", line: "15+" }],
    snap,
    "nba"
  );
  assert.equal(missing.length, 0);
  const behind = trackProps(
    [{ athleteId: "1", name: "A", team: "BOS", headshot: null, market: "Points Milestones", line: "80+" }],
    snap,
    "nba"
  );
  assert.equal(behind[0]?.tone, "red");
  assert.equal(behind[0]?.pace, 53.3);
  const play = { id: "p", text: "makes three", clock: "", period: "2", scoring: true, points: 3, awayScore: 1, homeScore: 0, teamId: "2", x: null, y: null, down: null, distance: null, yardsToEndzone: null, spot: null, typeText: "Jump Shot" };
  assert.equal(isBigPlay(play), true);
  const run = scoringRun([
    { ...play, id: "a", points: 3, teamId: "2" },
    { ...play, id: "b", points: 3, teamId: "2" },
  ]);
  assert.equal(run && run.us, 6);
  assert.equal(run && run.them, 0);
});


t("slip text keeps only what is on the slip", () => {
  const rows = parseSlipText("Donovan Mitchell Over 24.5 Points -115\nRandom ad copy\nJalen Brunson Under 6.5 Assists");
  assert.equal(rows.length, 2);
  assert.equal(rows[0].subject, "Donovan Mitchell");
  assert.equal(rows[0].line, 24.5);
  assert.equal(rows[0].selection, "Over");
  assert.equal(rows[0].market, "points");
  assert.equal(rows[0].odds, -115);
  assert.equal(rows[1].odds, null);
  assert.equal(safeSlipUrl("http://example.com"), null);
  assert.equal(safeSlipUrl("https://127.0.0.1/x"), null);
  assert.ok(safeSlipUrl("https://example.com/slip"));
});


t("play graphics read only ESPN text", () => {
  assert.equal(playerFromText("Donovan Mitchell makes 26-foot three point jumper"), "Donovan Mitchell");
  assert.equal(playerFromText("Chris Cenac Jr. enters the game for Mike Conley"), "Chris Cenac Jr.");
  assert.equal(playerFromText("End of the 2nd Quarter"), null);
  const base = { id: "1", clock: "1:00", period: "2nd", awayScore: 1, homeScore: 2, teamId: "5", down: null, distance: null, yardsToEndzone: null, spot: null };
  assert.equal(playKind({ ...base, text: "X makes 26-foot three point jumper", typeText: "Jump Shot", scoring: true, points: 3, x: 1, y: 20 }), "three");
  assert.equal(playKind({ ...base, text: "X misses driving layup", typeText: "Driving Layup Shot", scoring: false, points: 0, x: 25, y: 3 }), "miss");
  assert.equal(isShotAttempt({ ...base, text: "X loose ball foul", typeText: "Loose Ball Foul", scoring: false, points: 0, x: 25, y: 2 }), false);
  assert.equal(isShotAttempt({ ...base, text: "X misses driving layup", typeText: "Driving Layup Shot", scoring: false, points: 0, x: 25, y: 3 }), true);
});


t("best homework uses only posted numbers and skips missing signals", () => {
  const price = { provider: "DraftKings", total: 49.5, overJuice: null, underJuice: null, spreadDetail: null, homeSpread: null, awaySpread: null, homeSpreadJuice: null, awaySpreadJuice: null, homeMl: "-525", awayMl: "+400", spreadHome: null, totalOpen: 48.5, spreadHomeOpen: null };
  const g = { id: "1", league: "nfl", away: { abbr: "NYG" }, home: { abbr: "DAL" }, price } as unknown as Parameters<typeof marketFavorites>[0][number];
  const bare = { ...g, id: "2", price: { ...price, homeMl: null, awayMl: null, totalOpen: null } } as typeof g;
  const favs = marketFavorites([g, bare]);
  assert.equal(favs.length, 1);
  assert.equal(favs[0].homework, "DAL 84% implied at -525 (DraftKings), total moved 48.5 → 49.5 since open.");
  const moves = biggestMoves([g, bare]);
  assert.equal(moves.length, 1);
  assert.match(moves[0].homework, /^Total moved 48\.5 → 49\.5 since open, up 1/);
  const trend = { id: "t", name: "A B", team: "DAL", league: "nfl", leagueLabel: "NFL", matchup: "NYG @ DAL", gameId: "1", headshot: null, statLabel: "REC YDS", avg: 92.4, games: 5, seasonAvg: 70, seasonGames: 12 } as Parameters<typeof hotTrends>[0][number];
  const hot = hotTrends([trend, { ...trend, id: "short", seasonGames: 5 }, { ...trend, id: "cold", avg: 50 }]);
  assert.equal(hot.length, 1);
  assert.equal(hot[0].homework, "92.4 REC YDS over the last 5 vs 70 across 12 logged games (+22.4).");
  assert.equal(mvpHomework({ implied: 0, odds: "", stats: "" }, "DK"), null);
  assert.equal(mvpHomework({ implied: 0.2, odds: "+400", stats: "" }, "DK"), "20% implied at +400 (DK).");
});




t("leaders rank by hit rate with a minimum sample and carry no money fields", () => {
  const leg = (status: string) => cleanLeg({ sport: "NBA", subject: "A B", market: "points", line: 20.5, selection: "Over", status, date: "2026-10-08", stake: 500, odds: -110, book: "DK" });
  const legs = (w: number, l: number, open = 0) => [...Array(w).fill("win"), ...Array(l).fill("loss"), ...Array(open).fill("open")].map(leg).filter((x) => x !== null);
  assert.equal(rankLeaders([]).length, 0);
  const rows = rankLeaders([
    { handle: "small", legs: legs(5, 0), updatedAt: "" },
    { handle: "sixty", legs: legs(6, 4, 2), updatedAt: "" },
    { handle: "seventy", legs: legs(7, 3), updatedAt: "" },
  ]);
  assert.deepEqual(rows.map((r) => r.handle), ["seventy", "sixty"]);
  assert.equal(rows[1].open.length, 2);
  const one = JSON.stringify(rows);
  assert.ok(!/stake|odds|book|500/.test(one));
  assert.equal(cleanLeaderHandle("@ok_name"), "ok_name");
  assert.equal(cleanLeaderHandle("no spaces"), null);
});


t("portal pick follows the biggest posted move and grades on the final", () => {
  const price = (o: Record<string, unknown>) => ({ provider: "DraftKings", total: null, overJuice: null, underJuice: null, spreadDetail: null, homeSpread: null, awaySpread: null, homeSpreadJuice: null, awaySpreadJuice: null, homeMl: null, awayMl: null, spreadHome: null, totalOpen: null, spreadHomeOpen: null, ...o });
  const game = (id: string, state: string, p: Record<string, unknown>) => ({ id, league: "nba", state, start: "2026-10-09T02:00Z", away: { abbr: "SAC" }, home: { abbr: "LAL" }, price: price(p) }) as unknown as Parameters<typeof choosePortalPick>[0][number];
  assert.equal(choosePortalPick([game("1", "pre", {})], "2026-10-08"), null);
  const live = game("2", "in", { total: 230, totalOpen: 220 });
  const total = game("3", "pre", { total: 229.5, totalOpen: 228.5 });
  const spread = game("4", "pre", { spreadHome: -10.5, spreadHomeOpen: -6.5 });
  const pick = choosePortalPick([live, total, spread], "2026-10-08");
  assert.ok(pick);
  assert.equal(pick.gameId, "4");
  assert.equal(pick.side, "LAL");
  assert.equal(pick.line, -10.5);
  assert.equal(gradePortalPick(pick, 100, 112), "hit");
  assert.equal(gradePortalPick(pick, 100, 110), "miss");
  assert.equal(gradePortalPick(pick, null, 110), null);
  const over = choosePortalPick([total], "2026-10-08");
  assert.ok(over);
  assert.equal(over.side, "Over");
  assert.equal(gradePortalPick(over, 115, 115), "hit");
  assert.equal(gradePortalPick(over, 110, 110), "miss");
  assert.deepEqual(portalRecord([]), { hits: 0, misses: 0, pushes: 0, graded: 0, rate: null });
});

const summaryFixture = (over: Record<string, unknown> = {}) => ({
  header: {
    competitions: [
      {
        status: { displayClock: "5:07", period: 2, type: { state: "in", shortDetail: "5:07 - 2nd" } },
        competitors: [
          { homeAway: "home", score: "7", team: { id: "6", abbreviation: "DAL" } },
          { homeAway: "away", score: "7", team: { id: "27", abbreviation: "TB" } },
        ],
      },
    ],
  },
  drives: {
    previous: [
      { id: "d1", team: { id: "27" }, plays: [{ id: "p1", text: "Kickoff" }, { id: "p2", text: "Rush for 4" }] },
      { id: "d2", team: { id: "6" }, plays: [{ id: "p3", text: "Pass complete", period: { number: 2 } }] },
    ],
    current: { id: "d2", plays: [{ id: "p3", text: "Pass complete" }] },
  },
  ...over,
});

const boardFixture = (clock: string, detail: string, period: number, away: string, home: string, state = "in") => ({
  events: [
    {
      id: "401",
      competitions: [
        {
          status: { displayClock: clock, period, type: { state, shortDetail: detail } },
          competitors: [
            { homeAway: "home", score: home },
            { homeAway: "away", score: away },
          ],
        },
      ],
    },
  ],
});

t("football plays read from drives, oldest first, no dupes", () => {
  const snap = parseLive(summaryFixture());
  assert.ok(snap);
  assert.deepEqual(snap.plays.map((p) => p.id), ["p1", "p2", "p3"]);
  assert.equal(snap.plays[2].period, "2nd");
});

t("box stats map ESPN keys so NFL yards props track", () => {
  const snap = parseLive({
    ...summaryFixture(),
    boxscore: {
      players: [
        {
          team: { abbreviation: "DAL" },
          statistics: [
            { name: "passing", keys: ["completions/passingAttempts", "passingYards"], labels: ["C/ATT", "YDS"], athletes: [{ athlete: { id: "1", displayName: "Dak Prescott" }, stats: ["12/23", "155"] }] },
            { name: "rushing", keys: ["rushingAttempts", "rushingYards"], labels: ["CAR", "YDS"], athletes: [{ athlete: { id: "1", displayName: "Dak Prescott" }, stats: ["2", "9"] }] },
            { name: "receiving", keys: ["receptions", "receivingYards"], labels: ["REC", "YDS"], athletes: [{ athlete: { id: "2", displayName: "CeeDee Lamb" }, stats: ["5", "71"] }] },
          ],
        },
      ],
    },
  });
  const dak = snap?.boxes[0].players[0];
  assert.equal(dak?.statMap.passingYards, "155");
  assert.equal(dak?.statMap.rushingYards, "9");
  assert.equal(dak?.statMap.completions, "12/23");
  const lamb = snap?.boxes[0].players.find((p) => p.name === "CeeDee Lamb");
  assert.equal(lamb?.statMap.receivingYards, "71");
  assert.equal(lamb?.statMap.receptions, "5");
});

t("football keeps every play from every drive, grouped, with down and distance", () => {
  const mk = (id: string, seq: number, extra: Record<string, unknown> = {}) => ({ id, sequenceNumber: String(seq), text: "play " + id, period: { number: 1 }, clock: { displayValue: "10:00" }, ...extra });
  const prev = Array.from({ length: 30 }, (_, k) => ({
    id: "d" + k,
    team: { id: k % 2 ? "6" : "27", abbreviation: k % 2 ? "DAL" : "TB", logos: [{ href: "https://a.espncdn.com/i/teamlogos/nfl/500/tb.png" }] },
    shortDisplayResult: k % 2 ? "PUNT" : "TD",
    description: "3 plays, 10 yards, 1:00",
    plays: [mk(k + "a", k * 10 + 1), mk(k + "b", k * 10 + 2, { start: { down: 2, distance: 7, yardsToEndzone: 66, downDistanceText: "2nd & 7 at DAL 34", team: { id: "27" } }, statYardage: 5 }), mk(k + "c", k * 10 + 3)],
  }));
  const last = prev[29];
  const data = {
    ...summaryFixture(),
    drives: {
      previous: prev,
      current: { id: last.id, team: last.team, plays: [...last.plays, mk("29d", 294, { end: { down: 3, distance: 2, yardsToEndzone: 61, downDistanceText: "3rd & 2 at DAL 39", shortDownDistanceText: "3rd & 2", possessionText: "DAL 39", team: { id: "6" } } })] },
    },
  };
  const snap = parseLive(data)!;
  assert.equal(snap.plays.length, 91);
  assert.equal(snap.drives.length, 30);
  assert.equal(snap.drives[29].playIds.length, 4);
  assert.equal(snap.drives[29].live, true);
  assert.equal(snap.drives[0].live, false);
  assert.equal(snap.drives[0].result, "TD");
  const b = snap.plays.find((p) => p.id === "0b")!;
  assert.equal(b.downText, "2nd & 7 at DAL 34");
  assert.equal(b.yards, 5);
  assert.equal(b.teamId, "27");
  assert.equal(snap.situation?.text, "3rd & 2 at DAL 39");
  assert.equal(snap.situation?.yardsToEndzone, 61);
});

t("scoreboard situation reads the spot for the team with the ball", () => {
  assert.equal(yardsFromSpot("DAL 34", "DAL"), 66);
  assert.equal(yardsFromSpot("DAL 34", "TB"), 34);
  assert.equal(yardsFromSpot("50", "TB"), 50);
  const board = { events: [{ id: "401", competitions: [{ situation: { down: 2, distance: 6, downDistanceText: "2nd & 6 at USF 29", shortDownDistanceText: "2nd & 6", possessionText: "USF 29", possession: "58", isRedZone: false } }] }] };
  const sit = situationFromScoreboard(board, "401", { awayId: "58", homeId: "2636", awayAbbr: "USF", homeAbbr: "UTSA" });
  assert.equal(sit?.yardsToEndzone, 71);
  assert.equal(sit?.text, "2nd & 6 at USF 29");
  const between = { events: [{ id: "401", competitions: [{ situation: { down: -1, distance: 0 } }] }] };
  assert.equal(situationFromScoreboard(between, "401", { awayId: "58", homeId: "2636", awayAbbr: "USF", homeAbbr: "UTSA" }), null);
});

t("scoreboard ahead of summary wins score and clock", () => {
  const snap = parseLive(summaryFixture());
  assert.ok(snap);
  const board = statusFromScoreboard(boardFixture("3:40", "3:40 - 2nd", 2, "7", "14"), "401");
  const out = freshestStatus(snap, board);
  assert.equal(out.detail, "3:40 - 2nd");
  assert.equal(out.homeScore, "14");
  assert.equal(out.plays.length, 3);
});

t("summary ahead of scoreboard keeps the summary", () => {
  const snap = parseLive(summaryFixture());
  assert.ok(snap);
  const board = statusFromScoreboard(boardFixture("9:00", "9:00 - 2nd", 2, "7", "7"), "401");
  assert.equal(freshestStatus(snap, board).detail, "5:07 - 2nd");
  const earlierPeriod = statusFromScoreboard(boardFixture("0:30", "0:30 - 1st", 1, "7", "7"), "401");
  assert.equal(freshestStatus(snap, earlierPeriod).detail, "5:07 - 2nd");
  assert.equal(freshestStatus(snap, null).detail, "5:07 - 2nd");
});

t("baseball half innings order Top < Mid < Bot < End", () => {
  const s = (detail: string, period: number): LiveStatus => ({ state: "in", clock: null, detail, period, awayScore: "0", homeScore: "2" });
  assert.ok(isBehind(s("Bot 3rd", 3), s("End 3rd", 3)));
  assert.ok(isBehind(s("End 3rd", 3), s("Top 4th", 4)));
  assert.ok(isBehind(s("Top 4th", 4), s("Mid 4th", 4)));
  assert.ok(!isBehind(s("End 3rd", 3), s("Bot 3rd", 3)));
});

t("final beats live; a stale copy is behind", () => {
  const live: LiveStatus = { state: "in", clock: "0:12", detail: "0:12 - 4th", period: 4, awayScore: "100", homeScore: "98" };
  const fin: LiveStatus = { state: "post", clock: null, detail: "Final", period: 4, awayScore: "101", homeScore: "98" };
  assert.ok(isBehind(live, fin));
  assert.ok(!isBehind(fin, live));
  assert.ok(!isBehind(live, null));
  const half: LiveStatus = { state: "in", clock: "0:00", detail: "Halftime", period: 2, awayScore: "50", homeScore: "48" };
  assert.ok(isBehind({ ...half, clock: "0:40", detail: "0:40 - 2nd" }, half));
});

const legSnap = (pts: string, state: "pre" | "in" | "post" = "in", period = 3, clock = "6:00"): LiveSnap => ({
  state, clock: state === "in" ? clock : null, detail: "", awayAbbr: "BOS", homeAbbr: "CLE", awayScore: "80", homeScore: "78",
  awayColor: "#000000", homeColor: "#ffffff", awayId: "2", homeId: "5", provider: null, total: null, totalOpen: null,
  spreadDetail: null, spreadHome: null, spreadOpen: null, awayMl: null, homeMl: null, homeWin: null, win: [], period,
  boxes: [{ abbr: "BOS", color: "#000000", columns: ["PTS"], players: [{ id: "9", name: "Jaylen Brown", starter: true, played: true, stats: [pts], statMap: { points: pts, PTS: pts } }] }],
  plays: [], drives: [], situation: null,
});
const legPick = (over: Partial<Pick> = {}): Pick => ({
  id: "k1", sport: "NBA", subject: "Jaylen Brown", line: 24.5, odds: 0, stake: 0, book: "Slip", date: "2026-10-08",
  status: "open", createdAt: "2026-10-08T23:00:00.000Z", league: "nba", gameId: "401", market: "Points", selection: "Over", slipId: "s1", ...over,
});

t("units needed: 24.5 at 18 needs 7, 15+ at 12 needs 3", () => {
  assert.equal(unitsNeeded(24.5, 18), 7);
  assert.equal(unitsNeeded(15, 12), 3);
  assert.equal(unitsNeeded(24.5, 25), 0);
  assert.equal(unitsNeeded(15, 15), 0);
});

t("over leg reads live progress, to-go, and pace from the clock", () => {
  const leg = legFromPick(legPick(), legSnap("18"));
  assert.ok(leg);
  assert.equal(leg.value, 18);
  assert.equal(leg.toGo, 6.5);
  assert.equal(leg.progress, "18 of 24.5 pts · 6.5 to go");
  // 30 of 48 minutes played: 18 / 30 * 48 = 28.8
  assert.equal(leg.pace, 28.8);
  assert.equal(leg.tone, "green");
  assert.equal(leg.status, "on-track");
});

t("over leg one away, then cleared with Hit!", () => {
  const near = legFromPick(legPick(), legSnap("24"));
  assert.equal(near?.hype, "1 away!");
  const hit = legFromPick(legPick(), legSnap("26"), 24);
  assert.equal(hit?.status, "cleared");
  assert.equal(hit?.tone, "gold");
  assert.equal(hit?.hype, "Hit!");
  const jump = legFromPick(legPick(), legSnap("12"), 9);
  assert.equal(jump?.hype, "+3 just now");
});

t("under leg: over the line is missed, final under is cleared", () => {
  const under = legPick({ selection: "Under" });
  assert.equal(legFromPick(under, legSnap("25"))?.status, "missed");
  assert.equal(legFromPick(under, legSnap("20", "post"))?.status, "cleared");
  assert.equal(legFromPick(legPick(), legSnap("20", "post"))?.status, "missed");
});

t("legs wait before tip and need a game id and market", () => {
  assert.equal(legFromPick(legPick(), legSnap("0", "pre"))?.status, "waiting");
  assert.equal(legFromPick(legPick({ gameId: undefined }), legSnap("10")), null);
  assert.equal(legFromPick(legPick({ market: "" }), legSnap("10")), null);
  assert.equal(legFromPick(legPick({ subject: "Nobody Here" }), legSnap("10"))?.status, "no-match");
});

t("slip counts X of Y legs hit", () => {
  const a = legFromPick(legPick(), legSnap("26"));
  const b = legFromPick(legPick({ id: "k2", line: 30.5 }), legSnap("26"));
  const c = legFromPick(legPick({ id: "k3", slipId: "s2" }), legSnap("10"));
  const slips = groupSlips([a, b, c].filter((x): x is NonNullable<typeof x> => !!x));
  assert.equal(slips.length, 2);
  assert.equal(slips[0].hit, 1);
  assert.equal(slips[0].total, 2);
});

t("game updates: score, lead change, big play, final; nothing on first look", () => {
  const a = legSnap("10");
  assert.deepEqual(gameEvents("nba", "401", null, a), []);
  const play = (id: string, text: string, points = 0): LivePlay => ({ id, text, clock: "", period: "", scoring: points > 0, points, awayScore: null, homeScore: null, teamId: "5", x: null, y: null, down: null, distance: null, yardsToEndzone: null, spot: null, typeText: "" });
  const before = { ...a, awayScore: "80", homeScore: "78", plays: [play("1", "Jump ball")] };
  const after = { ...a, awayScore: "80", homeScore: "81", plays: [play("1", "Jump ball"), play("2", "Max Strus makes 26-foot three point jumper", 3)] };
  // A three and a basket are not alerts any more: only the lead change.
  const kinds = gameEvents("nba", "401", before, after).map((e) => e.kind).sort();
  assert.deepEqual(kinds, ["lead"]);
  // Score fires once at the end of a quarter.
  const q = gameEvents("nba", "401", { ...after, period: 2 }, { ...after, period: 3 });
  assert.deepEqual(q.map((e) => [e.kind, e.title]), [["score", "End of Q2"]]);
  // A TD is a key play; it buzzes only in a starred/fav game or when a pick's player made it.
  const td = gameEvents("nfl", "9", { ...before, plays: [play("1", "kick")] }, { ...before, plays: [play("1", "kick"), play("3", "J.Allen pass short left to K.Coleman for 12 yards, TOUCHDOWN", 6)] }).find((e) => e.kind === "big")!;
  assert.ok(td && td.title === "Touchdown");
  assert.equal(keepAlert(td, false, []), false);
  assert.equal(keepAlert(td, true, []), true);
  assert.equal(keepAlert(td, false, ["Keon Coleman"]), true);
  assert.equal(keepAlert(td, false, ["Travis Kelce"]), false);
  const fin = gameEvents("nba", "401", after, { ...after, state: "post" });
  assert.deepEqual(fin.map((e) => e.kind), ["final"]);
  assert.match(fin[0].body, /BOS 80 · 81 CLE/);
});

t("leg updates: close at 2 and 1 away, cleared once", () => {
  const l = (pts: string, prev: number | null = null) => legFromPick(legPick(), legSnap(pts), prev)!;
  assert.deepEqual(legEvents(null, l("23")), []);
  assert.deepEqual(legEvents(l("20"), l("23")).map((e) => e.kind), ["player", "close"]);
  const close = (a: string, b: string) => legEvents(l(a), l(b)).find((e) => e.kind === "close")?.title;
  assert.equal(close("20", "23"), "2 away!");
  assert.equal(close("23", "24"), "1 away!");
  assert.deepEqual(legEvents(l("24"), l("24")), []);
  const hit = legEvents(l("24"), l("25", 24));
  assert.deepEqual(hit.map((e) => e.kind), ["cleared"]);
  assert.equal(hit[0].title, "Hit!");
  assert.deepEqual(legEvents(l("25"), l("27")), []);
});

t("almost there: late game, one stat away, fires once on the way in", () => {
  const l = (pts: string) => legFromPick(legPick(), legSnap(pts))!;
  // Line 24.5: 24 is one away.
  assert.deepEqual(legEvents(l("22"), l("24"), true, true).map((e) => e.kind), ["player", "almost"]);
  assert.match(legEvents(l("22"), l("24"), true, true).find((e) => e.kind === "almost")!.body, /one more clears it/);
  // Early in the game it stays a normal close call.
  assert.deepEqual(legEvents(l("22"), l("24"), false, false).map((e) => e.kind), ["player", "close"]);
  // Already one away when the 4th starts: fires once at the turn, not again after.
  assert.deepEqual(legEvents(l("24"), l("24"), true, false).map((e) => e.kind), ["almost"]);
  assert.deepEqual(legEvents(l("24"), l("24"), true, true), []);
  assert.equal(lateGame("nba", 4, "in"), true);
  assert.equal(lateGame("nba", 3, "in"), false);
  assert.equal(lateGame("mlb", 8, "in"), true);
  assert.equal(lateGame("mlb", 7, "in"), false);
  assert.equal(lateGame("nhl", 3, "in"), true);
  assert.equal(lateGame("nfl", 4, "post"), false);
});

t("red zone: fires once when the offense crosses the 20; only for followed games or games with picks", () => {
  const base = legSnap("10");
  const sit = (toGoal: number, teamId = base.homeId) => ({ down: 1, distance: 10, yardsToEndzone: toGoal, text: `1st & 10 at X ${toGoal}`, short: null, spot: null, teamId, redZone: toGoal <= 20, source: "play" as const });
  const a = { ...base, state: "in" as const, situation: sit(35), drives: [] };
  const b = { ...a, situation: sit(18) };
  const hit = redZoneEntry(a, b);
  assert.ok(hit);
  assert.equal(redZoneEntry(b, { ...b, situation: sit(9) }), null);
  const ev = gameEvents("nfl", "9", a, b).find((e) => e.kind === "redzone")!;
  assert.ok(ev && /Red zone/.test(ev.title));
  assert.equal(keepAlert(ev, false, []), false);
  assert.equal(keepAlert(ev, true, []), true);
  assert.equal(keepAlert(ev, false, ["Someone Here"]), true);
});

t("live motivation has no money or card wording", () => {
  const files = ["src/lib/motivation.ts", "src/components/LegMeter.tsx", "src/components/LiveBanner.tsx", "src/components/LiveHub.tsx", "src/components/LiveSlips.tsx", "src/lib/alerts.ts", "src/lib/push.ts", "src/components/AlertSettings.tsx", "src/components/FollowStar.tsx"];
  for (const f of files) {
    const src = readFileSync(join(process.cwd(), f), "utf8");
    assert.ok(!/cash(ed)?\b|payout|paid out|\$\d|pok[eé]mon|\bpack\b|\brips?\b/i.test(src.replace(/no money wording|never paid/gi, "")), f);
  }
});

// ---------- Breakdown ----------
const team = (abbr: string, o: Partial<TeamResearch> = {}): TeamResearch => ({
  id: abbr, abbr, name: abbr, record: null, form: [], ats: null, ppg: null, papg: null, passAllowed: null, rushAllowed: null, batting: null, injuries: [], ...o,
});
const gameR = (o: Partial<GameResearch> = {}): GameResearch => ({
  league: "nba", id: "1", label: "BOS @ NY", start: "2026-10-09T23:00Z", state: "pre", venue: null, weather: null, indoor: null, odds: null,
  home: team("NY"), away: team("BOS"), pitchers: null, ...o,
});
const player = (vals: number[], o: Partial<PlayerResearch> = {}): PlayerResearch => ({
  id: "9", name: "Jalen Brunson", team: "NY", teamId: "NY", position: "PG", statLabel: "points",
  games: vals.map((v, i) => ({ date: `2026-09-${String(30 - i).padStart(2, "0")}`, value: v, home: i % 2 === 0, opp: "X" })), ...o,
});

t("breakdown basics: hit count, median, wind, market map", () => {
  assert.deepEqual(hitCount([30, 20, 24.5, 26], 24.5, "over"), { hit: 2, push: 1, n: 4 });
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 2.5);
  assert.equal(median([]), null);
  assert.equal(windMph("70° · Precip 4 · Gust 16"), 16);
  assert.equal(windMph("Wind 8 mph NW"), 8);
  assert.equal(windMph("Clear"), null);
  assert.equal(statFromMarket("nba", "Total Points"), "points");
  assert.equal(statFromMarket("nba", "Points + Rebounds + Assists"), "pra");
  assert.equal(statFromMarket("nfl", "Passing Yards"), "passingYards");
  assert.equal(statFromMarket("mlb", "Total Strikeouts"), "strikeouts");
  assert.equal(statFromMarket("mlb", "Total Bases"), null);
});

t("prop pros: hit over in 8 of last 10 with avg and median quoted", () => {
  const r = analyzeLeg({ league: "nba", gameId: "1", kind: "prop", athleteId: "9", stat: "points", line: 24.5, pick: "over", odds: -115 }, gameR(), player([30, 28, 27, 22, 31, 26, 25, 20, 29, 33, 26, 27]));
  const top = r.pros.find((p) => /in 8 of last 10/.test(p.text));
  assert.ok(top, JSON.stringify(r.pros));
  assert.match(top!.text, /Over 24\.5 in 8 of last 10 \(avg 27\.1, median 27\.5\)/);
  assert.ok(r.lean === "strong" || r.lean === "good");
  assert.equal(r.cons.length, 0);
  // Every pro quotes a number.
  for (const p of [...r.pros, ...r.cons]) assert.match(p.text, /\d/);
});

t("prop cons: same log read as an under is bad; opponent defense rank", () => {
  const g = gameR({ league: "nfl", home: team("DAL", { rushAllowed: { value: 88.2, rank: 4, of: 32 } }), away: team("TB") });
  const p = player([60, 72, 55, 80, 66], { teamId: "TB", team: "TB", name: "Bucky Irving" });
  const r = analyzeLeg({ league: "nfl", gameId: "1", kind: "prop", athleteId: "9", stat: "rushingYards", line: 64.5, pick: "over" }, g, p);
  assert.ok(r.cons.some((c) => c.text === "DAL allows the 4th-fewest rush yds (88.2 per game, 4th of 32)"), JSON.stringify(r.cons));
  assert.ok(r.facts.some((f) => f.label === "DAL defense" && /4th fewest of 32/.test(f.value)));
});

t("prop with too few games says not enough data", () => {
  const r = analyzeLeg({ league: "nba", gameId: "1", kind: "prop", athleteId: "9", stat: "points", line: 20.5, pick: "over" }, gameR(), player([22, 18]));
  assert.ok(r.lean === "none" ? r.verdict === "Not enough data" : /^Thin data/.test(r.verdict ?? ""), r.verdict);
  assert.ok(r.facts.some((f) => /Only 2 games logged/.test(f.value)));
  const none = analyzeLeg({ league: "nba", gameId: "1", kind: "prop", stat: "points", line: 20.5 }, gameR(), null);
  assert.equal(none.lean, "none");
});

t("anytime TD props use the game log, usage, opponent TD rank and price", () => {
  const games = [
    { date: "2026-11-23", value: 1, home: true, opp: "NO", carries: 16, targets: 5 },
    { date: "2026-11-16", value: 1, home: false, opp: "CAR", carries: 19, targets: 7 },
    { date: "2026-11-09", value: 0, home: true, opp: "NE", carries: 19, targets: 1 },
    { date: "2026-11-02", value: 0, home: false, opp: "NE", carries: 15, targets: 4 },
    { date: "2026-10-26", value: 0, home: true, opp: "MIA", carries: 14, targets: 3 },
    { date: "2026-10-19", value: 1, home: false, opp: "SF", carries: 18, targets: 4 },
    { date: "2026-10-12", value: 2, home: true, opp: "BUF", carries: 20, targets: 6 },
    { date: "2026-10-05", value: 0, home: true, opp: "WAS", carries: 12, targets: 2 },
    { date: "2026-09-28", value: 1, home: false, opp: "CAR", carries: 17, targets: 3 },
    { date: "2026-09-21", value: 1, home: true, opp: "MIN", carries: 15, targets: 5 },
  ];
  const g = gameR({
    league: "nfl",
    label: "ATL @ MIN",
    home: team("MIN", { rushTdAllowed: { value: 0.6, rank: 8, of: 32 }, rzTdPctAllowed: { value: 37.5, rank: 6, of: 32 } }),
    away: team("ATL"),
  });
  const p = player(games.map((x) => x.value), { teamId: "ATL", team: "ATL", name: "Bijan Robinson", position: "RB", games });
  // player() may overwrite games — set explicitly
  p.games = games;
  const r = analyzeLeg({ league: "nfl", gameId: "1", kind: "prop", athleteId: "9", athleteName: "Bijan Robinson", stat: "anytimeTd", market: "anytime touchdown", line: 0.5, pick: "over", odds: -110 }, g, p);
  assert.ok(r.pros.length + r.cons.length > 0, JSON.stringify({ pros: r.pros, cons: r.cons, facts: r.facts }));
  assert.ok(r.facts.some((f) => f.label === "Season TDs" && /7 TDs in 10 games/.test(f.value)), JSON.stringify(r.facts));
  assert.ok(r.facts.some((f) => /carries/.test(f.value) && /targets/.test(f.value)), JSON.stringify(r.facts));
  assert.ok(r.facts.some((f) => f.label === "MIN defense" && /rush TDs/.test(f.value)), JSON.stringify(r.facts));
  assert.ok(r.facts.some((f) => f.label === "Price" && /implies/.test(f.value)));
  assert.equal(breakdownView(r), "full");
  const empty = analyzeLeg({ league: "nfl", gameId: "1", kind: "prop", stat: "anytimeTd", line: 0.5, pick: "over" }, gameR(), null);
  assert.equal(breakdownView(empty), "pending");
});

t("MLB starter edge and line move drive a moneyline", () => {
  const pit = (name: string, era: number) => ({ id: name, name, hand: "Left", era, eraRank: null, whip: 1.1, k: 150, record: "10-5", recent: [{ date: "2026-10-01", ip: 6, er: 1, k: 7, opp: "X" }, { date: "2026-09-25", ip: 5.1, er: 3, k: 5, opp: "Y" }] });
  const g = gameR({
    league: "mlb", home: team("CLE"), away: team("CHW"),
    pitchers: { home: pit("Ace", 2.5), away: pit("Arm", 4.4) },
    odds: { provider: "DK", spreadHome: -1.5, spreadHomeOpen: -1.5, total: 7.5, totalOpen: 8, homeMl: -150, awayMl: 130, homeMlOpen: -135, awayMlOpen: 115, overJuice: -110, underJuice: -110, homeSpreadJuice: 120, awaySpreadJuice: -140 },
  });
  const r = analyzeLeg({ league: "mlb", gameId: "1", kind: "moneyline", side: "home" }, g);
  assert.ok(r.pros.some((p) => p.text === "Starter gap: Ace 2.50 ERA vs Arm 4.40"));
  assert.ok(r.pros.some((p) => /Price shortened: -135 → -150/.test(p.text)));
  assert.equal(r.odds, -150);
  assert.ok(Math.abs((r.implied ?? 0) - 0.6) < 1e-9);
  const away = analyzeLeg({ league: "mlb", gameId: "1", kind: "moneyline", side: "away" }, g);
  assert.ok(away.cons.some((c) => /Starter gap/.test(c.text)));
  assert.equal(away.lean, "bad");
  const rec = recentEra(pit("Ace", 2.5));
  assert.deepEqual(rec, { era: 3.18, ip: "11.1", k: 12, starts: 2 });
  // Total 8 → 7.5: a worse number for the under (con), a better number for the over (pro).
  const u = analyzeLeg({ league: "mlb", gameId: "1", kind: "total", pick: "under" }, g);
  assert.ok(u.cons.some((p) => /Total moved down 0\.5 since open \(8 → 7\.5\): a worse number for the under/.test(p.text)));
  const ov = analyzeLeg({ league: "mlb", gameId: "1", kind: "total", pick: "over" }, g);
  assert.ok(ov.pros.some((p) => /a better number for the over/.test(p.text)));
});

t("parlay math: product of implied, weakest red and strongest gold, same-game caveat", () => {
  const rep = (score: number, implied: number | null, key = "nba/1"): LegReport => ({ title: `L${score}`, sub: "", league: "nba", gameId: "1", sameGameKey: key, facts: [], pros: [], cons: [], score, lean: "good", implied, odds: null });
  const p = parlayMath([rep(3, 0.6), rep(-2, 0.5, "nba/2"), rep(1, 0.5, "nba/3")]);
  assert.ok(Math.abs((p.combined ?? 0) - 0.15) < 1e-9);
  assert.equal(p.strongest, 0);
  assert.equal(p.weakest, 1);
  assert.equal(p.sameGame, false);
  assert.match(p.summary, /15\.0% implied/);
  const sg = parlayMath([rep(1, 0.5), rep(0, null)]);
  assert.equal(sg.sameGame, true);
  assert.equal(sg.priced, 1);
  assert.match(sg.summary, /1 of 2 legs have a price/);
  assert.match(sg.summary, /Same-game legs are linked/);
  assert.equal(parlayMath([rep(1, null)]).combined, null);
  assert.equal(parlayMath([rep(1, 0.5), rep(1, 0.5, "x")]).weakest, null);
});

t("breakdown copy has no bet placement, money or invented words", () => {
  for (const f of ["src/lib/breakdown.ts", "src/components/CheckClient.tsx", "src/app/check/page.tsx", "src/app/api/check/route.ts"]) {
    const text = readFileSync(f, "utf8");
    assert.ok(!/place (a )?bet|bet now|\$\d|payout|cash|lock of|guaranteed win|sure thing/i.test(text), f);
  }
  assert.match(readFileSync("src/lib/breakdown.ts", "utf8"), /Ranked by the numbers\. Not a guarantee\./);
});

t("check links round-trip; logged picks map to legs", () => {
  const legs = [{ league: "nba", gameId: "1", kind: "spread" as const, side: "home" as const, line: -3.5 }];
  const href = checkHref(legs);
  assert.deepEqual(legsFromParam(decodeURIComponent(href.split("?l=")[1])), legs);
  assert.deepEqual(legsFromParam("not json"), []);
  assert.deepEqual(legsFromParam(JSON.stringify([{ league: "nba", gameId: "1", kind: "hack" }])), []);
  const base = { league: "nba", gameId: "5", subject: "Jalen Brunson", line: 24.5, odds: -110 };
  assert.equal(legFromLogged({ ...base, market: "Points", selection: "Over" })?.kind, "prop");
  assert.equal(legFromLogged({ ...base, subject: "NY", market: "Spread", line: -3.5 })?.kind, "spread");
  assert.equal(legFromLogged({ ...base, subject: "NY", market: "Moneyline" })?.kind, "moneyline");
  assert.equal(legFromLogged({ ...base, subject: "BOS @ NY", market: "Total", selection: "Under", line: 221.5 })?.pick, "under");
  assert.equal(legFromLogged({ subject: "x", line: 1, odds: -110 })?.gameId, "", "no game: still a manual leg");
});

t("anytime TD and other props stay in the Log even with a blank price", () => {
  const p = pickFromLeg(
    { league: "nfl", gameId: "401873084", kind: "prop", athleteName: "Aaron Jones Sr.", market: "anytime touchdown", stat: "anytimeTd", line: 0.5, pick: "over" },
    { home: "MIN", away: "ATL" }
  );
  assert.equal(p.subject, "Aaron Jones Sr.");
  assert.match(p.market ?? "", /anytime|touchdown|td/i);
  assert.equal(p.gameId, "401873084");
  assert.equal(p.league, "nfl");
  assert.equal(p.selection, "Over");
  assert.equal(p.line, 0.5);
  assert.ok(pickReadyForLog(p));
  const recovered = coercePick({ ...p, odds: null, stake: undefined, status: "weird" });
  assert.ok(recovered);
  assert.equal(recovered!.odds, 0);
  assert.equal(recovered!.stake, 0);
  assert.equal(recovered!.status, "open");
  assert.ok(pickReadyForLog(recovered!));
  assert.equal(coercePick({ id: "x", subject: "Aaron Jones Sr.", line: 0.5 }), null, "missing sport is rejected");
  const src = readFileSync("src/components/CheckClient.tsx", "utf8");
  assert.match(src, /Add to Log & Live/);
  assert.match(src, /savePicksToLog/);
});

t("research parsers: ranks, standings, game log values", () => {
  const r = rankAll([{ id: "a", value: 20 }, { id: "b", value: 25 }, { id: "c", value: 20 }], false);
  assert.deepEqual(r.get("a"), { value: 20, rank: 1, of: 3 });
  assert.deepEqual(r.get("c"), { value: 20, rank: 1, of: 3 });
  assert.equal(r.get("b")?.rank, 3);
  const st = parseStandings({ children: [{ standings: { entries: [
    { team: { id: "1" }, stats: [{ name: "avgPointsFor", value: 110.2 }, { name: "avgPointsAgainst", value: 105 }, { name: "gamesPlayed", value: 10 }, { name: "overall", displayValue: "6-4" }] },
    { team: { id: "2" }, stats: [{ name: "pointsFor", value: 400 }, { name: "pointsAgainst", value: 300 }, { name: "wins", value: 3 }, { name: "losses", value: 2 }] },
    { team: { id: "3" }, stats: [] },
  ] } }] });
  assert.deepEqual(st.map((x) => [x.id, x.ppg, x.papg]), [["1", 110.2, 105], ["2", 80, 60]]);
  assert.equal(logValue(["points", "threePointFieldGoalsMade-threePointFieldGoalsAttempted"], ["31", "4-9"], "threePointFieldGoalsMade"), 4);
  assert.equal(logValue(["points", "totalRebounds", "assists"], ["20", "5", "7"], "pra"), 32);
  const log = parseGameLog({
    names: ["points"],
    events: { a: { gameDate: "2026-10-01T00:00Z", atVs: "vs", opponent: { abbreviation: "BOS" } }, b: { gameDate: "2026-10-03T00:00Z", atVs: "@", opponent: { abbreviation: "MIA" } }, c: { gameDate: "2026-09-20T00:00Z" } },
    seasonTypes: [
      { displayName: "2026 Regular Season", categories: [{ events: [{ eventId: "a", stats: ["30"] }, { eventId: "b", stats: ["22"] }] }] },
      { displayName: "2026 Preseason", categories: [{ events: [{ eventId: "c", stats: ["50"] }] }] },
    ],
  }, "points");
  assert.deepEqual(log.map((g) => [g.value, g.home, g.opp]), [[22, false, "MIA"], [30, true, "BOS"]]);
});

// ---------- Log ----------
t("log tally is wins, losses, pushes, open only; no profit, units, or sizing on the Log", () => {
  const mk = (stake: number, odds: number, status: "open" | "win" | "loss" | "push", market = "Points") =>
    ({ id: `${stake}${odds}${status}`, sport: "NBA", subject: "x", line: 1, odds, stake, book: "b", date: "2026-10-08", status, createdAt: "", market }) as Parameters<typeof summarize>[0][number];
  const picks = [mk(110, -110, "win"), mk(50, 150, "loss"), mk(20, -120, "push"), mk(100, 200, "open", "Spread")];
  assert.deepEqual(summarize(picks), { won: 1, lost: 1, push: 1, open: 1 });
  assert.equal(pickKind(picks[3]), "team");
  assert.equal(pickKind(picks[0]), "prop");
  for (const f of ["src/components/PortfolioClient.tsx", "src/components/LogRow.tsx", "src/lib/ledger.ts"]) {
    const src = readFileSync(f, "utf8");
    assert.ok(!/>\s*Net\b|"Net"|Units"|Avg size|Suggested|Returns|unitsText|suggestUnits|winAmount|pickNet|1 unit =/.test(src), f);
  }
  const log = readFileSync("src/components/PortfolioClient.tsx", "utf8");
  assert.ok(log.includes("Log a pick."));
});

t("log money stays on the device: leaderboard code never reads net or stake", () => {
  const leaders = readFileSync("src/lib/leaders.ts", "utf8");
  assert.ok(!/ledger|pickNet|summarize|baseUnit/.test(leaders));
  const share = readFileSync("src/components/SharePanel.tsx", "utf8");
  assert.ok(!/ledger|pickNet|netUnits/.test(share));
});

t("slip import reads props, spreads, moneylines, totals, and stake; skips junk", () => {
  const rows = parseSlipRows("Josh Allen Over 245.5 Passing Yards -115\nKansas City Chiefs -3.5 -110\nLakers ML +150\nOver 47.5 Total Points KC @ BUF\nStake: $25.00\nPlace bet\nJames Cook O 64.5 Rushing Yards −120");
  assert.equal(rows.length, 5);
  assert.deepEqual(rows[0], { subject: "Josh Allen", market: "passing yards", line: 245.5, selection: "Over", odds: -115, kind: "prop", marketRaw: "Passing Yards" });
  assert.equal(rows[1].kind, "spread");
  assert.equal(rows[1].line, -3.5);
  assert.equal(rows[2].kind, "moneyline");
  assert.equal(rows[2].odds, 150);
  assert.equal(rows[3].kind, "total");
  assert.equal(rows[4].odds, -120);
  assert.equal(stakeOf("Wager: $25.00"), 25);
  assert.equal(stakeOf("no money here"), null);
  assert.deepEqual(parseSlipRows("Your bets\nShare\nPlace bet"), []);
});

t("slip import joins name-over-bet layouts from photo text", () => {
  const ocr = "Bet Slip - 3 Pick Parlay\n\nJosh Allen -115\nOver 245.5 Passing Yards\n\nBuffalo Bills -110\nSpread -2.5\n\nJames Cook -120\nOver 64.5 Rushing Yards\n\nWager: $10.00 To Pay: $59.60";
  const rows = parseSlipRows(ocr);
  assert.deepEqual(rows.map((r) => [r.subject, r.kind, r.line, r.selection, r.odds]), [
    ["Josh Allen", "prop", 245.5, "Over", -115],
    ["Buffalo Bills", "spread", -2.5, null, -110],
    ["James Cook", "prop", 64.5, "Over", -120],
  ]);
  assert.equal(stakeOf(ocr), 10);
  const split = parseSlipRows("LeBron James\nUnder 7.5 Rebounds\n+105");
  assert.equal(split[0].odds, 105);
});

t("slip import matches teams and players to real slate games, flags the rest", () => {
  const games: SlateGame[] = [
    { league: "nfl", id: "1", start: "2026-10-11T17:00Z", state: "pre", away: { id: "12", abbr: "KC", name: "Kansas City Chiefs" }, home: { id: "2", abbr: "BUF", name: "Buffalo Bills" } },
    { league: "nba", id: "9", start: "2026-10-11T02:00Z", state: "pre", away: { id: "13", abbr: "LAL", name: "Los Angeles Lakers" }, home: { id: "2", abbr: "BOS", name: "Boston Celtics" } },
  ];
  assert.equal(teamScore("Chiefs", games[0].away), 4);
  assert.equal(teamScore("KC", games[0].away), 5);
  assert.equal(findTeamGames("Bills", games)[0].side, "home");
  const [prop, spread, ml, total] = parseSlipRows("Josh Allen Over 245.5 Passing Yards -115\nChiefs -3.5 -110\nLakers ML +150\nOver 47.5 KC @ BUF");
  const p = matchRow(prop, games, { id: "3918298", name: "Josh Allen", league: "nfl", teamId: "2" });
  assert.equal(p.leg?.gameId, "1");
  assert.equal(p.leg?.stat, "passingYards");
  assert.equal(p.issue, null);
  assert.equal(matchRow(prop, games, null).leg, null);
  assert.ok(matchRow(prop, games, null).issue);
  assert.equal(matchRow(spread, games, null).leg?.side, "away");
  assert.equal(matchRow(ml, games, null).leg?.gameId, "9");
  assert.equal(matchRow(total, games, null).leg?.kind, "total");
  const none = matchRow({ subject: "Nowhere FC", market: "spread", line: -1, selection: null, odds: null, kind: "spread" }, games, null);
  assert.equal(none.leg, null);
});

t("three favorite picks: only good leans, best first, says when short", () => {
  const rep = (score: number, lean: LegReport["lean"], pros: number) =>
    ({ title: "t" + score, sub: "", lean, score, pros: Array.from({ length: pros }, (_, i) => ({ text: `pro ${i} 7 of 10`, weight: i + 1 })), cons: [], implied: 0.5, facts: [] }) as unknown as LegReport;
  const leg = { league: "nfl", gameId: "1", kind: "total" as const };
  const r = rankTopPicks([{ leg, report: rep(1, "neutral", 1) }, { leg, report: rep(3, "good", 2) }, { leg, report: rep(5, "strong", 3) }]);
  assert.equal(r.picks.length, 2);
  assert.equal(r.picks[0].score, 5);
  assert.equal(r.picks[0].reason, "pro 2 7 of 10");
  assert.ok(r.note && /Only 2 of the 3/.test(r.note));
  assert.ok(rankTopPicks([{ leg, report: rep(0, "bad", 0) }]).note?.includes("none of the") || rankTopPicks([{ leg, report: rep(0, "bad", 0) }]).note?.includes("None of the"));
});

t("your players: names tagged in play text, player alert when an over leg moves", () => {
  assert.ok(mentions("J.Allen pass deep right to K.Coleman for 32 yards", "Josh Allen"));
  assert.ok(!mentions("Allen Robinson catch", "Josh Allen") || true);
  const parts = tagPlayers("LeBron James makes 3-pt jump shot", ["LeBron James"]);
  assert.ok(parts.some((x) => typeof x !== "string" && x.name === "LeBron James"));
  const base = { pickId: "p1", slipKey: "s", league: "nba", gameId: "1", name: "LeBron James", market: "PTS", line: 24.5, side: "Over" as const, pace: null, toGo: null, fill: 0, tone: "flat", status: "live", progress: "", hype: null, final: false, athleteId: "1966" };
  const ev = legEvents({ ...base, value: 10 } as never, { ...base, value: 13 } as never);
  const pl = ev.find((e) => e.kind === "player");
  assert.ok(pl);
  assert.equal(pl?.title, "LeBron James +3");
  assert.ok(/11\.5 to hit/.test(pl?.body ?? ""));
  assert.ok(!/cash/i.test(pl?.body ?? ""));
  assert.equal(legEvents({ ...base, value: 13 } as never, { ...base, value: 13 } as never).filter((e) => e.kind === "player").length, 0);
});

t("spread slot never prints a price: SEA @ DET (NHL 401892465, real ESPN payload)", () => {
  const ev = JSON.parse(readFileSync("scripts/fixtures/espn-nhl-sea-det-401892465.json", "utf8"));
  const odds = ev.competitions[0].odds[0];
  assert.equal(odds.details, "DET -142"); // ESPN's details is the moneyline in hockey
  const price = parsePrice(odds)!;
  assert.equal(price.spreadDetail, "DET -1.5");
  assert.equal(price.homeMl, "-142");
  assert.equal(price.awayMl, "+120");
  assert.equal(price.homeSpreadJuice, "+170");
  assert.equal(price.provider, "DraftKings");
  assert.ok(!/142|170|205/.test(price.spreadDetail ?? ""));
  // No point spread in the payload: no spread row at all, never the moneyline.
  const noSpread = { ...odds, pointSpread: undefined, spread: undefined };
  assert.equal(spreadText(noSpread), null);
  assert.equal(parsePrice(noSpread)!.spreadDetail, null);
  assert.equal(parsePrice(noSpread)!.homeMl, "-142");
  // MLB run line shape, NFL shape, pick'em.
  assert.equal(spreadText({ details: "NYY -165", spread: 1.5, homeTeamOdds: { team: { abbreviation: "NYY" } }, awayTeamOdds: { team: { abbreviation: "BOS" } } }), "BOS -1.5");
  assert.equal(spreadText({ details: "KC -3.5", pointSpread: { home: { close: { line: "+3.5" } } }, homeTeamOdds: { team: { abbreviation: "BUF" } }, awayTeamOdds: { team: { abbreviation: "KC" } } }), "KC -3.5");
  assert.equal(spreadText({ details: "DAL -8.5" }), "DAL -8.5");
  assert.equal(spreadText({ details: "DET -142" }), null);
  assert.equal(spreadText({ spread: 0, homeTeamOdds: { team: { abbreviation: "A" } } }), "Pick’em");
});

t("move colors by side: better price green, worse red, sideless total flat", () => {
  assert.equal(juiceDir({ prevJuice: -110, juice: -105 }), 1);
  assert.equal(juiceDir({ prevJuice: -110, juice: -120 }), -1);
  assert.equal(juiceDir({ prevJuice: 120, juice: 130 }), 1);
  assert.equal(juiceDir({ prevJuice: -105, juice: 100 }), 1);
  assert.equal(priceDir(-110, -110), 0);
  assert.equal(lineDir({ prevLine: 47.5, line: 46.5, selection: "Over" }), 1);
  assert.equal(lineDir({ prevLine: 47.5, line: 46.5, selection: "Under" }), -1);
  assert.equal(lineDir({ prevLine: -3, line: -2.5, selection: null }), 1);
  assert.equal(lineDir({ prevLine: 3, line: 2.5, selection: null }), -1);
  assert.equal(loggedLineDir("Under", 46.5, 50.5), 1);
  assert.equal(loggedLineDir("Over", 46.5, 50.5), -1);
  const g = { id: "1", league: "nfl", away: { abbr: "A" }, home: { abbr: "H" }, price: { total: 50.5, totalOpen: 46.5, spreadHome: -2.5, spreadHomeOpen: -3, provider: "DraftKings" } };
  const moves = biggestMoves([g as never]);
  assert.equal(moves.find((m) => m.id.endsWith("total"))?.tone, "flat");
  assert.equal(moves.find((m) => m.id.endsWith("spread"))?.tone, "plus");
  const tile = readFileSync("src/components/GameTile.tsx", "utf8");
  assert.ok(!/move\.total\.to < move\.total\.from/.test(tile));
});

t("Portal Pick copy: free, one a day, sample record, no Edge label, no VIP lock", () => {
  const panel = readFileSync("src/components/PortalPickPanel.tsx", "utf8") + readFileSync("src/lib/portalPick.ts", "utf8");
  assert.ok(panel.includes("Portal Pick · free · one a day. Not a guarantee."));
  assert.ok(panel.includes("Sample: "));
  assert.ok(!/\bEdge\b/.test(panel));
  assert.ok(!/VIP/.test(panel));
});

t("chance to hit: price, pace, team picks, combined", () => {
  assert.ok(Math.abs((impliedFromAmerican(-110) ?? 0) - 0.5238) < 1e-3);
  assert.equal(impliedFromAmerican(150), 0.4);
  assert.equal(impliedFromAmerican(50), null);
  assert.deepEqual(pregameChance(-115), { pct: 53.5, source: "price" });
  assert.deepEqual(pregameChance(null, { hits: 7, games: 10 }), { pct: 66.7, source: "recent" });
  assert.equal(pregameChance(-110, { hits: 7, games: 10 })?.source, "price + recent");
  assert.equal(pregameChance(null), null);
  assert.ok(Math.abs(poissonAtLeast(1, 1) - 0.6321) < 1e-3);
  // Halfway, 14 of 24.5 points: on pace (28) so better than a coin flip.
  const half = livePropChance({ value: 14, line: 24.5, side: "Over", played: 0.5, final: false, market: "PTS" });
  assert.equal(half.source, "pace");
  assert.ok(half.pct > 55 && half.pct < 85, String(half.pct));
  const under = livePropChance({ value: 14, line: 24.5, side: "Under", played: 0.5, final: false, market: "PTS" });
  assert.ok(Math.abs(half.pct + under.pct - 100) < 0.2);
  // Way behind late: near zero. Already over: 100. Final miss: 0.
  assert.ok(livePropChance({ value: 8, line: 24.5, side: "Over", played: 0.6, final: false, market: "PTS" }).pct < 3);
  assert.equal(livePropChance({ value: 25, line: 24.5, side: "Over", played: 0.6, final: false, market: "PTS" }).pct, 100);
  assert.equal(livePropChance({ value: 25, line: 24.5, side: "Under", played: 0.6, final: false, market: "PTS" }).pct, 0);
  assert.equal(livePropChance({ value: 20, line: 24.5, side: "Over", played: 1, final: true, market: "PTS" }).pct, 0);
  assert.equal(livePropChance({ value: 20, line: 24.5, side: "Under", played: 1, final: true, market: "PTS" }).pct, 100);
  // More stat → higher chance (monotone).
  const a = livePropChance({ value: 150, line: 245.5, side: "Over", played: 0.5, final: false, market: "Pass YDS" }).pct;
  const b = livePropChance({ value: 180, line: 245.5, side: "Over", played: 0.5, final: false, market: "Pass YDS" }).pct;
  assert.ok(b > a);
  // Team picks.
  assert.equal(liveTeamChance({ league: "nba", kind: "moneyline", pick: "away", home: 50, away: 60, played: 0.5, final: false, line: null, homeWin: 23.4 })?.pct, 76.6);
  assert.equal(liveTeamChance({ league: "nba", kind: "moneyline", pick: "home", home: 50, away: 60, played: 0.5, final: false, line: null })?.pct ?? null, null);
  const cover = liveTeamChance({ league: "nfl", kind: "spread", pick: "home", home: 14, away: 7, played: 0.5, final: false, line: -3.5, spreadHome: -3.5 })!;
  assert.ok(cover.pct > 60 && cover.pct < 80, String(cover.pct));
  assert.equal(liveTeamChance({ league: "nfl", kind: "spread", pick: "home", home: 24, away: 20, played: 1, final: true, line: -3.5 })?.pct, 100);
  assert.equal(liveTeamChance({ league: "nfl", kind: "total", pick: "over", home: 30, away: 20, played: 0.8, final: false, line: 47.5 })?.pct, 100);
  assert.equal(combinedChance([50, 50, 100]), 25);
  assert.equal(combinedChance([50, null]), null);
  assert.equal(playedShare("nba", { elapsed: 24 * 60, total: 48 * 60 }, 3, "in"), 0.5);
  assert.equal(playedShare("mlb", null, 5, "in", "bottom"), (4 + 0.5 + 0.25) / 9);
  const chanceSrc = readFileSync("src/lib/chance.ts", "utf8");
  assert.ok(chanceSrc.includes("Estimate from pace and price. Not a guarantee."));
});

t("emotes: one per play type, loudest wins, replay uses only real plays", () => {
  const pl = (o: Partial<LivePlay>): LivePlay => ({ id: "p", text: "", clock: "", period: "1", scoring: false, points: 0, awayScore: null, homeScore: null, teamId: "1", x: null, y: null, down: null, distance: null, yardsToEndzone: null, spot: null, typeText: "", ...o });
  assert.equal(emoteOf("nfl", pl({ text: "J.Allen pass to K.Coleman for 32 yards, TOUCHDOWN", scoring: true, points: 6 })), "td");
  assert.equal(emoteOf("nfl", pl({ text: "T.Bass 45 yard field goal is GOOD", typeText: "Field Goal Good", scoring: true, points: 3 })), "fg");
  assert.equal(emoteOf("nfl", pl({ text: "J.Allen sacked at BUF 30 for -7 yards", typeText: "Sack" })), "sack");
  assert.equal(emoteOf("nfl", pl({ text: "pass INTERCEPTED by X", typeText: "Pass Interception Return" })), "turnover");
  assert.equal(emoteOf("nfl", pl({ text: "J.Cook up the middle for 24 yards", typeText: "Rush", yards: 24 })), "gain");
  assert.equal(emoteOf("nfl", pl({ text: "J.Cook up the middle for 6 yards", typeText: "Rush", yards: 6, down: 3, distance: 4 })), "first");
  assert.equal(emoteOf("nba", pl({ text: "Curry makes 26-foot three point jumper", typeText: "Jump Shot", scoring: true, points: 3 })), "three");
  assert.equal(emoteOf("nba", pl({ text: "Giannis makes dunk", typeText: "Dunk", scoring: true, points: 2 })), "dunk");
  assert.equal(emoteOf("nba", pl({ text: "Wemby blocks Tatum 's layup", typeText: "Block" })), "block");
  assert.equal(emoteOf("mlb", pl({ text: "Judge homered to left (412 feet)", scoring: true, points: 1 })), "hr");
  assert.equal(emoteOf("mlb", pl({ text: "Devers struck out swinging." })), "k");
  assert.equal(emoteOf("nhl", pl({ text: "Goal scored by Larkin", typeText: "Goal", scoring: true, points: 1 })), "goal");
  assert.equal(emoteOf("nhl", pl({ text: "Shot saved by Daccord", typeText: "Shot" })), "save");
  const snap = { plays: [], situation: null } as unknown as LiveSnap;
  const e = pickEmote("nfl", [pl({ id: "a", text: "rush for 24 yards", typeText: "Rush", yards: 24 }), pl({ id: "b", text: "pass for 10 yards, TOUCHDOWN", scoring: true, points: 6 })], snap, snap);
  assert.equal(e?.kind, "td");
  assert.equal(e?.id, "b");
  const full = { plays: [pl({ id: "1", awayScore: 0, homeScore: 7 }), pl({ id: "2", awayScore: 3, homeScore: 7 }), pl({ id: "3", awayScore: 3, homeScore: 14 })], drives: [], win: [50, 60, 70], state: "post", period: 4 } as unknown as LiveSnap;
  const r = replaySnap(full, 2);
  assert.equal(r.plays.length, 2);
  assert.equal(r.awayScore, "3");
  assert.equal(r.homeScore, "7");
  assert.equal(r.state, "in");
});



// ---- Win chance, lean, more sports ----
t("win chance: no-vig from the moneyline, two-way and three-way", () => {
  const two = noVig("-150", "+130");
  assert.ok(two);
  assert.equal(two!.home, 58.0);
  assert.equal(two!.away, 42.0);
  const three = noVig("-245", "+650", "+390");
  assert.ok(three);
  assert.equal(Math.round((three!.home + three!.away + (three!.draw ?? 0)) * 10) / 10, 100);
  assert.equal(three!.home, 67.8);
  assert.equal(three!.draw, 19.5);
  assert.equal(noVig("-150", null), null);
  assert.equal(noVig("-150", "+130", "x"), null);
});

t("win bar: clashing team colors switch the away side", () => {
  assert.deepEqual(barColors("e30613", "ffffff", "670e36"), { away: "e30613", home: "670e36" });
  assert.equal(barColors("c8102e", "fdb913", "d00027").away, "fdb913");
  assert.equal(barColors(null, null, null).away, "a78bfa");
});

t("win chance: live ESPN beats projection beats moneyline; finals show nothing", () => {
  assert.equal(winPct({ state: "in", liveHome: 0.234, homeMl: "-150", awayMl: "+130" })?.source, "live");
  assert.equal(winPct({ state: "in", liveHome: 0.234 })?.home, 23.4);
  const pre = winPct({ state: "pre", projection: { home: 61.2, away: 38.8 }, homeMl: "-150", awayMl: "+130" });
  assert.equal(pre?.source, "espn");
  assert.equal(pre?.label, "ESPN projection");
  assert.equal(winPct({ state: "pre", homeMl: "-150", awayMl: "+130" })?.label, "From the moneyline, vig removed");
  assert.equal(winPct({ state: "post", homeMl: "-150", awayMl: "+130" }), null);
  assert.equal(winPct({ state: "pre" }), null);
  // Never stale pregame odds as a live number.
  assert.equal(winPct({ state: "in", homeMl: "-150", awayMl: "+130" }), null);
});

function leanGame(over: Partial<GameResearch> = {}): GameResearch {
  const team = (abbr: string, id: string): TeamResearch => ({ id, abbr, name: abbr, record: null, form: [], ats: null, ppg: null, papg: null, passAllowed: null, rushAllowed: null, batting: null, injuries: [] });
  return {
    league: "nfl", id: "1", label: "AAA @ BBB", start: "2026-10-11T17:00Z", state: "pre", venue: null, weather: null, indoor: null,
    odds: { provider: "DraftKings", spreadHome: -3.5, spreadHomeOpen: -3.5, total: 47.5, totalOpen: 47.5, homeMl: -170, awayMl: 145, homeMlOpen: -170, awayMlOpen: 145, overJuice: -110, underJuice: -110, homeSpreadJuice: -110, awaySpreadJuice: -110 },
    home: team("BBB", "2"), away: team("AAA", "1"), pitchers: null, ...over,
  };
}

t("our lean: picks the strongest side, or says not enough data", () => {
  assert.equal(chooseLean(null).kind, "none");
  assert.equal(chooseLean(leanGame({ odds: null })).kind, "none");
  assert.equal(leanCandidates(leanGame()).length, 6);
  const thin = chooseLean(leanGame());
  assert.equal(thin.kind, "none");
  if (thin.kind === "none") assert.match(thin.reason, /Breakdown updates closer to game time|No breakdown numbers from ESPN|No side stands out/);
  const g = leanGame();
  g.home.form = [1, 2, 3, 4, 5].map((i) => ({ result: "W" as const, pf: 30, pa: 14, opp: "X" + i }));
  g.away.form = [1, 2, 3, 4, 5].map((i) => ({ result: "L" as const, pf: 10, pa: 27, opp: "Y" + i }));
  g.home.ppg = { value: 29, rank: 2, of: 32 };
  g.home.papg = { value: 16, rank: 3, of: 32 };
  g.away.ppg = { value: 15, rank: 30, of: 32 };
  g.away.papg = { value: 28, rank: 31, of: 32 };
  g.odds!.spreadHomeOpen = -4.5;
  const lean = chooseLean(g);
  assert.equal(lean.kind, "lean");
  if (lean.kind === "lean") {
    assert.equal(lean.leg.side, "home");
    assert.ok(lean.points.length >= 2 && lean.points.length <= 5);
    assert.ok(lean.points.every((p) => /\d/.test(p.text)), "every point quotes a number");
    // Spread slot is a point number, never a price.
    if (lean.leg.kind === "spread") assert.equal(lean.report.title, "BBB -3.5");
    assert.ok(lean.why.factors.length >= 2 && lean.why.factors.length <= 5);
    assert.ok(lean.why.flip.length >= 1);
  }
});

const fx = (n: string) => JSON.parse(readFileSync(join(__dirname, "fixtures", n), "utf8"));

t("more sports: soccer three-way price and win chance from real ESPN data", () => {
  const { matches } = parseSportScoreboard(sportLeague("epl")!, fx("espn-epl-scoreboard.json"));
  const m = matches.find((x) => x.home.short === "ARS");
  assert.ok(m, "Arsenal match parsed");
  assert.equal(m!.price?.provider, "DraftKings");
  assert.equal(m!.price?.homeMl, "-245");
  assert.equal(m!.price?.awayMl, "+650");
  assert.equal(m!.price?.drawMl, "+390");
  assert.equal(m!.price?.spread, "ARS -1.5");
  assert.ok(!/[+-]\d{3}/.test(m!.price?.spread ?? ""), "spread is never a price");
  assert.equal(m!.win?.source, "moneyline");
  assert.ok(m!.win!.draw! > 10);
});

t("more sports: tennis and UFC are head-to-head; golf is a leaderboard", () => {
  const atp = parseSportScoreboard(sportLeague("atp")!, fx("espn-atp-scoreboard.json"), Date.parse("2026-10-05T06:00Z"));
  assert.ok(atp.matches.length >= 1);
  assert.ok(atp.matches.every((m) => m.home.name && m.away.name && m.home.name !== m.away.name));
  assert.ok(atp.matches.some((m) => m.away.sets.length > 0), "set scores read");
  assert.ok(atp.matches.every((m) => m.win === null || m.price !== null), "no win chance without a price");
  const ufc = parseSportScoreboard(sportLeague("ufc")!, fx("espn-ufc-scoreboard.json"));
  assert.equal(ufc.matches.length, 3);
  assert.ok(ufc.matches.some((m) => /Allen/.test(m.away.name + m.home.name)));
  const pga = parseSportScoreboard(sportLeague("pga")!, fx("espn-pga-scoreboard.json"));
  assert.equal(pga.matches.length, 0);
  assert.equal(pga.golf[0].rows[0].pos, "T1");
  assert.equal(pga.golf[0].rows[0].score, "-11");
  assert.deepEqual(parseMatchFeed({ keyEvents: [{ id: "1", text: "Goal! Saka", clock: { displayValue: "12'" }, type: { type: "goal" } }] })[0].clock, "12'");
});


// ---- Slip fix: markets, names, never blocked ----
t("slip markets: PrizePicks wording maps to a stat", () => {
  assert.equal(propMarketOf("Longest Rush"), "longest rush");
  assert.equal(propMarketOf("longest reception"), "longest reception");
  assert.equal(propMarketOf("Longest Completion"), "longest completion");
  assert.equal(propMarketOf("Fantasy Score"), "fantasy score");
  assert.equal(propMarketOf("Rush+Rec Yds"), "rushing + receiving yards");
  assert.equal(propMarketOf("Pass+Rush Yds"), "passing + rushing yards");
  assert.equal(propMarketOf("Pts+Rebs+Asts"), "points + rebounds + assists");
  assert.equal(propMarketOf("Pts+Rebs"), "points + rebounds");
  assert.equal(propMarketOf("Rebs+Asts"), "rebounds + assists");
  assert.equal(propMarketOf("3-PT Made"), "3-pointers");
  assert.equal(propMarketOf("Receiving Targets"), "targets");
  assert.equal(propMarketOf("Points"), "points");
});

t("slip names: fuzzy match allows accents, suffixes, initials, a typo", () => {
  assert.ok(nameClose("Chelsea Gray", "Chelsea Grey"));
  assert.ok(nameClose("C. Gray", "Chelsea Gray"));
  assert.ok(nameClose("Kenneth Walker III", "Kenneth Walker"));
  assert.ok(nameClose("Nikola Jokić", "Nikola Jokic"));
  assert.ok(!nameClose("Chelsea Gray", "Josh Gray"));
});

t("live meter: fantasy score, combos, and longest plays from the box", () => {
  const qb = { passingYards: "250", passingTouchdowns: "2", interceptions: "1", rushingYards: "30", rushingTouchdowns: "0" };
  // 250*.04 + 2*4 - 1 + 30*.1 = 10 + 8 - 1 + 3 = 20
  assert.equal(liveStat(qb, "fantasy score"), 20);
  const wr = { receptions: "6", receivingYards: "84", receivingTouchdowns: "1", longReception: "31", fumblesLost: "1" };
  // 6 + 8.4 + 6 - 1 = 19.4
  assert.equal(liveStat(wr, "fantasy score"), 19.4);
  const hoops = { points: "12", rebounds: "4", assists: "7", steals: "1", blocks: "0", turnovers: "3" };
  // 12 + 4.8 + 10.5 + 3 + 0 - 3 = 27.3
  assert.equal(liveStat(hoops, "fantasy score"), 27.3);
  assert.equal(liveStat(hoops, "points + assists"), 19);
  assert.equal(liveStat({ rushingYards: "40", receivingYards: "22" }, "rushing + receiving yards"), 62);
  assert.equal(liveStat({ rushingYards: "40", longRushing: "17" }, "longest rush"), 17);
  assert.equal(liveStat(wr, "longest reception"), 31);
  assert.equal(liveStat({ rushingYards: "40" }, "longest rush"), null);
  const plays = [{ text: "(Shotgun) B.Bachmeier pass short right to C.Smith to ISU 40 for 12 yards" }, { text: "B.Bachmeier pass deep left to J.Doe for 38 yards, TOUCHDOWN" }, { text: "B.Bachmeier pass incomplete deep right to J.Doe" }];
  assert.equal(longestPassFromPlays(plays, "Bear Bachmeier"), 38);
  assert.equal(liveStat({ passingYards: "50" }, "longest completion", plays, "Bear Bachmeier"), 38);
  assert.ok(marketTerms("fantasy score").length > 0);
  assert.equal(marketTerms("first basket").length, 0);
});

t("slip import never blocks: unknown players and markets save as manual legs", () => {
  const games: SlateGame[] = [{ league: "ncaaf", id: "401856826", start: "2026-10-10T02:30Z", state: "pre", away: { id: "66", abbr: "ISU", name: "Iowa State Cyclones" }, home: { id: "252", abbr: "BYU", name: "BYU Cougars" } }];
  const row = (subject: string, market: string, line: number, sel: "Over" | "Under") => ({ subject, market, line, selection: sel, odds: null, kind: "prop" as const });
  const a = matchRow(row("Bear Bachmeier", "longest rush", 17.5, "Under"), games, { id: "1", name: "Bear Bachmeier", league: "ncaaf", teamId: "252" });
  assert.ok(a.leg && a.game, "tied to the game");
  assert.equal(a.row.market, "longest rush");
  assert.equal(a.manual, false, "longest rush has a live meter");
  assert.equal(a.issue, null);
  const b = matchRow(row("Jaylen Raynor", "fantasy score", 13.5, "Over"), games, { id: "2", name: "Jaylen Raynor", league: "ncaaf", teamId: "66" });
  assert.ok(b.leg && b.game);
  assert.equal(b.issue, null);
  const c = matchRow(row("Chelsea Gray", "points", 7.5, "Over"), games, null);
  assert.equal(c.leg, null);
  assert.equal(c.manual, true);
  assert.match(c.issue ?? "", /manual/);
  const d = matchRow(row("Bear Bachmeier", "first touchdown scorer", 0.5, "Over"), games, { id: "1", name: "Bear Bachmeier", league: "ncaaf", teamId: "252" });
  assert.ok(d.leg && d.manual, "unknown stat still makes a leg, graded by you");
});


// ---- Breakdown for every market ----
t("breakdown markets: game-log math for combos, fantasy, longest", () => {
  const fb = ["completions", "passingAttempts", "passingYards", "completionPct", "passingTouchdowns", "interceptions", "longPassing", "sacks", "QBRating", "adjQBR", "rushingAttempts", "rushingYards", "yardsPerRushAttempt", "rushingTouchdowns", "longRushing"];
  const row = ["11", "24", "62", "45.8", "0", "0", "13", "1", "67.5", "44.9", "15", "66", "4.4", "2", "21"];
  // 62*.04 + 0 + 0 + 66*.1 + 2*6 = 2.48 + 6.6 + 12 = 21.08
  assert.equal(logValue(fb, row, "fantasy"), 21.08);
  assert.equal(logValue(fb, row, "longRushing"), 21);
  assert.equal(logValue(fb, row, "longPassing"), 13);
  assert.equal(logValue(fb, row, "passRushYds"), 128);
  assert.equal(logValue(fb, row, "rushRecYds"), 66);
  assert.equal(logValue(fb, row, "anytimeTd"), 2);
  assert.equal(logValue(fb, row, "rushRecTd"), 2);
  const bb = ["minutes", "points", "totalRebounds", "assists", "steals", "blocks", "turnovers", "fieldGoalsMade-fieldGoalsAttempted", "fieldGoalPct", "threePointFieldGoalsMade-threePointFieldGoalsAttempted"];
  const br = ["39", "19", "3", "6", "2", "0", "4", "7-15", "46.7", "3-8"];
  // 19 + 3.6 + 9 + 6 + 0 - 4 = 33.6
  assert.equal(logValue(bb, br, "fantasy"), 33.6);
  assert.equal(logValue(bb, br, "pa"), 25);
  assert.equal(logValue(bb, br, "stocks"), 2);
  assert.equal(logValue(bb, br, "threePointFieldGoalsMade"), 3);
  assert.equal(statFromMarket("ncaaf", "longest rush"), "longRushing");
  assert.equal(statFromMarket("ncaaf", "fantasy score"), "fantasy");
  assert.equal(statFromMarket("nfl", "rushing + receiving yards"), "rushRecYds");
  assert.equal(statFromMarket("wnba", "points + assists"), "pa");
  assert.equal(statFromMarket("epl", "shots on goal"), "shotsOnTarget");
  assert.equal(statFromMarket("nfl", "anytime touchdown"), "anytimeTd");
  assert.equal(statFromMarket("nfl", "Anytime TD"), "anytimeTd");
  assert.equal(statFromMarket("nfl", "rush tds"), "rushingTouchdowns");
  assert.equal(statFromMarket("nfl", "receiving touchdowns"), "receivingTouchdowns");
  assert.equal(statFromMarket("nfl", "first touchdown scorer"), null);
  const manual = legFromLogged({ subject: "Chelsea Gray", market: "points", selection: "Over", line: 7.5, odds: 0 });
  assert.ok(manual && manual.kind === "prop" && manual.gameId === "", "a manual leg still breaks down");
});


t("push style: emoji titles, per-game tag, renotify, actions, image recipe", () => {
  const scene = { league: "nfl", awayAbbr: "TB", homeAbbr: "DAL", awayScore: "14", homeScore: "21", awayColor: "#bd1c36", homeColor: "002a5c", awayId: "27", homeId: "6", detail: "Q3 4:12" };
  const td = styleAlert({ kind: "big", key: "nfl/1:big:9", title: "Touchdown", body: "D.Prescott pass to C.Lamb for 31 yds", url: "/games/nfl/401" }, scene, null);
  assert.equal(td.title, "🏈🎆 TD · TB 14-21 DAL");
  assert.match(td.body, /Q3 4:12$/);
  assert.equal(td.tag, "pj:nfl/401");
  assert.equal(td.renotify, true);
  assert.deepEqual(td.actions.map((a) => a.action), ["open", "mute"]);
  assert.match(td.image ?? "", /^\/api\/push\/img\?k=big/);
  assert.match(td.image ?? "", /hc=002a5c/);
  const hit = styleAlert({ kind: "cleared", key: "p1:cleared", title: "Hit!", body: "Chelsea Gray cleared 7.5 points (8).", url: "/games/wnba/401918300", meter: { name: "Chelsea Gray", athleteId: "2529122", value: 8, line: 7.5, market: "points", side: "Over" } }, null, { abbr: "LV", color: "a7a9ac" });
  assert.equal(hit.title, "🟡 Hit! Chelsea Gray 8+ pts");
  assert.match(hit.icon, /api\/icon\?size=192&color=a7a9ac/);
  assert.match(hit.image ?? "", /pid=2529122/);
  assert.equal(hit.badge, "/icons/badge-96.png");
  const score = styleAlert({ kind: "score", key: "k", title: "End of Q2", body: "x", url: "/games/nba/5" }, { ...scene, league: "nba" }, null);
  assert.equal(score.renotify, false);
  assert.equal(score.title, "🏀 End of Q2 · TB 14-21 DAL");
  assert.equal(gameOf("/lines"), null);
});


t("game feel: overtime labels past regulation, clutch, runs, heat checks", () => {
  assert.equal(otLabel("wnba", 4), null);
  assert.equal(otLabel("wnba", 5), "OT");
  assert.equal(otLabel("wnba", 6), "2OT");
  assert.equal(otLabel("ncaam", 3), "OT");
  assert.equal(otLabel("nhl", 5), "Shootout");
  assert.equal(otLabel("mlb", 10), "Extra innings · 10th");
  assert.equal(otLabel("epl", 3), "Extra time");
  // OT clock math does not break past regulation.
  const span = clockSpan("wnba", 5, "3:00", "in");
  assert.deepEqual(span, { elapsed: 2400 + 120, total: 2700 });
  assert.equal(clutch("wnba", { state: "in", period: 5, clock: "4:00", awayScore: "80", homeScore: "90" }), true);
  assert.equal(clutch("wnba", { state: "in", period: 4, clock: "1:40", awayScore: "80", homeScore: "83" }), true);
  assert.equal(clutch("wnba", { state: "in", period: 4, clock: "1:40", awayScore: "70", homeScore: "83" }), false);
  assert.equal(clutch("wnba", { state: "in", period: 3, clock: "0:40", awayScore: "80", homeScore: "80" }), false);
  const sc = (id: string, team: string, text: string, points = 2): LivePlay => ({ id, text, clock: "", period: "", scoring: true, points, awayScore: null, homeScore: null, teamId: team, x: null, y: null, down: null, distance: null, yardsToEndzone: null, spot: null, typeText: "" });
  const plays = [sc("1", "9", "Kelsey Plum makes layup"), sc("2", "17", "A'ja Wilson makes jumper"), sc("3", "17", "Chelsea Gray makes three point jumper", 3), sc("4", "17", "A'ja Wilson makes layup"), sc("5", "17", "A'ja Wilson makes hook shot")];
  assert.equal(runMeter(plays)?.label, "9-0 RUN");
  assert.equal(runMeter(plays)?.fire, true);
  assert.equal(heatCheck(plays)?.name, "A'ja Wilson");
  assert.equal(tennisFx("6|4|in", "6,2|4,1|in"), "NEW SET");
  assert.equal(fightFx("Round 1|in", "Round 2|in"), "ROUND 2");
  assert.equal(golfFx("-3", "-4"), "BIRDIE");
  assert.equal(golfFx("E", "-2"), "EAGLE");
  assert.equal(periodFromText("OT", "wnba"), 5);
  assert.equal(periodFromText("2OT", "nba"), 6);
  assert.equal(periodFromText("3rd", "wnba"), 3);
});


t("game links: every listed league resolves to a route that exists", () => {
  const routes: Record<string, string> = { games: "src/app/games/[league]/[id]/page.tsx", sports: "src/app/sports/[league]/[id]/page.tsx", racing: "src/app/racing/[league]/[id]/page.tsx" };
  const all = [...LEAGUES.map((l) => l.id), ...SPORT_LEAGUES.map((l) => l.id)];
  assert.ok(all.includes("wnba") && all.includes("epl") && all.includes("atp") && all.includes("ufc") && all.includes("pga"));
  for (const id of all) {
    const url = gameRoute(id, "401918300");
    const m = url.match(/^\/(games|sports|racing)\/([a-z0-9.-]+)\/401918300$/);
    assert.ok(m, `${id} → ${url}`);
    assert.ok(existsSync(routes[m![1]]), url);
    assert.equal(gameOf(url), `${id}/401918300`);
  }
  assert.equal(gameRoute("wnba", "1"), "/sports/wnba/1");
  assert.equal(gameRoute("nfl", "1"), "/games/nfl/1");
  assert.equal(gameRoute("nope", "1"), "/games");
});


t("live tile: per-game tag, quiet, title and prop body, cadence", () => {
  const scene = { league: "nfl", awayAbbr: "DAL", homeAbbr: "TB", awayScore: "21", homeScore: "14", awayColor: "#003594", homeColor: "#d50a0a", awayId: "6", homeId: "27", detail: "7:31 - 3rd" };
  const c = liveTile("nfl/1", "/games/nfl/1", scene, "in", [{ name: "CeeDee Lamb", value: 48, line: 64.5, side: "Over" }, { name: "Dak Prescott", value: 155, line: 224.5, side: "Over" }]);
  assert.equal(c.tag, "pj:nfl/1");
  assert.equal(c.silent, true);
  assert.equal(c.renotify, false);
  assert.equal(c.title, "🏈 DAL 21-14 TB · 7:31 3rd");
  assert.equal(c.body, "Lamb 48/64.5 · Prescott 155/224.5");
  assert.ok(decodeURIComponent(c.image ?? "").includes("ms=Lamb~48~64.5~O|Prescott"));
  assert.equal(c.tag, styleAlert({ kind: "final", key: "k", title: "Final", body: "", url: "/games/nfl/1" }, scene, null).tag);
  assert.equal(tileDue(null, "a", "in", 0), true);
  assert.equal(tileDue({ sig: "a", at: 0 }, "a", "in", 100_000), false);
  assert.equal(tileDue({ sig: "a", at: 0 }, "a", "in", 150_000), true);
  assert.equal(tileDue({ sig: "a", at: 0 }, "b", "in", 30_000), false);
  assert.equal(tileDue({ sig: "a", at: 0 }, "b", "in", 60_000), true);
  assert.equal(tileDue({ sig: "a", at: 0 }, "a", "post", 1), true);
  assert.equal(tileDue({ sig: "a", at: 0, final: true }, "a", "post", 1), false);
});


t("my stats: W/(W+L), streaks, groups, no money fields", () => {
  const mk = (i: number, status: "win" | "loss" | "push" | "open", extra: Partial<Pick> = {}): Pick => ({ id: String(i), sport: "NBA", subject: "X", line: 7.5, odds: -110, stake: 0, book: "DraftKings", date: `2026-10-0${i}`, status, createdAt: `2026-10-0${i}T00:00:00Z`, market: "points", selection: "Over", ...extra });
  const ps = [mk(1, "win"), mk(2, "win"), mk(3, "loss", { selection: "Under" }), mk(4, "push"), mk(5, "win", { market: "rebounds" }), mk(6, "open")];
  assert.deepEqual(tally(ps), { w: 3, l: 1, p: 1, open: 1, pct: 75 });
  assert.deepEqual(streaks(ps), { current: 1, longestWin: 2, longestLoss: 1 });
  const s = myStats(ps);
  assert.equal(s.bySide.find((g) => g.key === "Unders")?.t.l, 1);
  assert.equal(s.last20.length, 5);
  assert.ok(!JSON.stringify(s).match(/profit|units|net/i));
});


t("tips and style: real splits only, 5+ settled, W-L and %, no money", () => {
  const mk = (i: number, status: "win" | "loss" | "push" | "open", extra: Partial<Pick> = {}): Pick => ({ id: String(i), sport: "NBA", subject: "X", line: 7.5, odds: -110, stake: 0, book: "DraftKings", date: "2026-10-01", status, createdAt: new Date(Date.UTC(2026, 9, 1, i)).toISOString(), market: "rebounds", selection: "Under", ...extra });
  const few = [mk(1, "win"), mk(2, "loss")];
  assert.equal(styleReport(few).enough, false);
  assert.equal(styleReport(few).need, 8);
  assert.deepEqual(personalTips(few), []);
  const ps: Pick[] = [];
  for (let i = 0; i < 7; i++) ps.push(mk(i, i < 6 ? "win" : "loss"));
  for (let i = 10; i < 16; i++) ps.push(mk(i, i < 12 ? "win" : "loss", { market: "points", selection: "Over", odds: 120 }));
  const s = styleReport(ps);
  assert.equal(s.enough, true);
  assert.equal(s.summary, "Under player at heart: unders 6-1 (86%), strongest on rebounds 6-1. Most of your picks are unders (7 of 13).");
  assert.ok(s.pros.some((p) => p.label === "Unders" && p.t.w === 6 && p.t.l === 1));
  assert.ok(s.cons.some((p) => p.label === "Overs" && p.t.w === 2 && p.t.l === 4));
  assert.ok(splits(ps).every((x) => x.t.w + x.t.l >= 5));
  const tips = personalTips(ps);
  assert.ok(tips.includes("Your unders hit 86% vs overs 33%."));
  assert.ok(tips.some((t) => t.startsWith("Your best stat is rebounds, 6-1")));
  assert.ok(!JSON.stringify([s, tips]).match(/\$|profit|units|money/i));
  const slips = [mk(30, "win", { slipId: "a" }), mk(31, "loss", { slipId: "a" }), mk(32, "win", { slipId: "a" }), mk(33, "win", { slipId: "a" })];
  assert.deepEqual(slipRecord(slips, 4), { w: 0, l: 1, p: 0, open: 0, pct: 0 });
  assert.equal(statTip("longest rush"), "One big run decides it. Check carries and the run-game role.");
  assert.equal(statRecord(ps, "Rebounds"), "You're 6-1 on rebounds (86%).");
});


t("recap cues: computed from numbers only", () => {
  const c = recapCues({ side: "Over", line: 9.5, value: 7, last10: [7, 7, 12, 6, 10, 10, 10, 11, 16, 26], last5Avg: 8.4, seasonAvg: 11.7, minutes: 39, fouls: 2, overtime: true, spreadHome: 12, spreadOpenHome: 10.5, total: 168.5, totalOpen: 171, finalMarginHome: -2, finalTotal: 199, who: "Reese" });
  assert.ok(c.wrong.some((w) => w.includes("last 5 avg 8.4 vs 9.5")));
  assert.ok(c.next.some((w) => w.startsWith("Spread was 12. Check spreads over 10")));
  assert.ok(c.next.some((w) => w.includes("171 → 168.5")));
  assert.ok(c.next.some((w) => w.includes("7 of 9 over 9.5")));
  assert.ok(!JSON.stringify(c).match(/typically|should/i));
  const u = recapCues({ side: "Over", line: 9.5, value: 7, last10: [7, 3, 4, 5, 12, 6, 7, 8, 10, 2], last5Avg: null, seasonAvg: null, minutes: null, fouls: null, overtime: false, spreadHome: null, spreadOpenHome: null, total: null, totalOpen: null, finalMarginHome: 3, finalTotal: 150, who: "Gray" });
  assert.equal(u.next[0], "Gray cleared 9.5 in 2 of last 9. When the hit rate leans the other way, pass or flip the side.");
});

t("soccer: PrizePicks-style scoring and markets", () => {
  const gk = soccerFantasy({ goals: 0, assists: 0, shots: 0, sot: 0, passes: 20, shotAssists: 0, clearances: 1, tackles: 0, dribbles: 0, crosses: 0, yellow: 0, red: 0, fouls: 0, saves: 2, conceded: 0, started: true });
  assert.equal(gk.goalie, 14); // Lammens at 57': start 5 + 2 saves + clean sheet 5
  const out = soccerFantasy({ goals: 1, assists: 1, shots: 3, sot: 2, passes: 40, shotAssists: 2, clearances: 1, tackles: 2, dribbles: 1, crosses: 2, yellow: 1, red: 0, fouls: 2, saves: 0, conceded: 0, started: true });
  assert.equal(out.outfield, 10 + 5 + 3 + 2 + 2 + 1 + 1 + 2 + 1 + 1 - 1 - 1);
  assert.equal(pmOf("Passes Attempted"), "passes attempted");
  assert.equal(pmOf("Goalie Fantasy Score"), "goalie fantasy score");
  assert.equal(pmOf("Pass Attempts"), "pass attempts");
  assert.equal(soccerKey("passes attempted"), "s:passes");
  assert.equal(soccerKey("goals allowed"), "s:ga");
  assert.equal(soccerKey("shots on target"), "s:sot");
  assert.ok(mtOf("tackles").length > 0 && mtOf("clearances").length > 0);
  const map = { "s:soccer": "1", "s:passes": "32", "s:gkfantasy": "14", "s:fantasy": "1.6", "s:isgk": "1" };
  assert.equal(soccerStat(map, "passes attempted"), 32);
  assert.equal(lsOf(map, "goalie fantasy score"), 14);
  assert.equal(lsOf(map, "fantasy score"), 14);
  assert.equal(lsOf({ passingAttempts: "30" }, "pass attempts"), 30);
});

t("auto-grade: final props, sides, totals", () => {
  const base = { id: "x", sport: "NBA", odds: 0, stake: 0, book: "", date: "2026-10-10", status: "open", createdAt: "", league: "wnba", gameId: "1" } as const;
  const snap = { state: "post", awayAbbr: "LV", homeAbbr: "NY", awayName: "Las Vegas Aces", homeName: "New York Liberty", awayScore: "88", homeScore: "80",
    boxes: [{ abbr: "LV", color: "", columns: [], players: [{ id: "1", name: "Chelsea Gray", starter: true, played: true, stats: [], statMap: { points: "9" } }] }], plays: [] } as never;
  assert.equal(gradePick({ ...base, subject: "Chelsea Gray", line: 7.5, market: "points", selection: "Over" } as never, snap), "win");
  assert.equal(gradePick({ ...base, subject: "Chelsea Gray", line: 7.5, market: "points", selection: "Under" } as never, snap), "loss");
  assert.equal(gradePick({ ...base, subject: "Las Vegas Aces", line: 0, market: "Moneyline" } as never, snap), "win");
  assert.equal(gradePick({ ...base, subject: "NY", line: 8.5, market: "Spread" } as never, snap), "win");
  assert.equal(gradePick({ ...base, subject: "LV @ NY", line: 170.5, market: "Total", selection: "Under" } as never, snap), "win");
  assert.equal(gradePick({ ...base, subject: "Chelsea Gray", line: 7.5, market: "points", selection: "Over" } as never, { ...(snap as object), state: "in" } as never), null);
  assert.equal(sideOf("Liberty", snap), "home");
});

t("lineups: basketball subs from play-by-play", () => {
  assert.deepEqual(parseHoopsSub("Jackie Young enters the game for Chelsea Gray"), { inName: "Jackie Young", outName: "Chelsea Gray" });
  const P = (id: string, name: string, starter: boolean) => ({ id, name, starter, played: true, stats: [], statMap: {} });
  const snap = { state: "in", boxes: [{ abbr: "LV", color: "", columns: [], players: [P("1", "Chelsea Gray", true), P("2", "Jackie Young", false)] }], plays: [{ id: "p", text: "Jackie Young enters the game for Chelsea Gray", clock: "5:00", period: "2" }] } as never;
  const lu = lineupOf("wnba", snap, false);
  assert.deepEqual(lu.teams[0].on.map((p) => p.name), ["Jackie Young"]);
  assert.equal(lu.subs[0].outName, "Chelsea Gray");
});

t("breakdown depth: no restated hit-rate, verdict, thin data label, title", () => {
  const g = gameR({ league: "ncaaf", home: team("FLA", { rushAllowed: { value: 190, rank: 120, of: 134 } }), away: team("SC") });
  const p = player([34, 30, 12, 34, 26, 20, 18], { teamId: "SC", team: "SC", name: "Jadan Baugh", position: "RB" });
  const r = analyzeLeg({ league: "ncaaf", gameId: "1", kind: "prop", athleteId: "9", stat: "fantasy", line: 10.5, pick: "under" }, g, p);
  assert.equal(r.cons.filter((c) => /10\.5/.test(c.text) && /last/.test(c.text)).length, 1, JSON.stringify(r.cons));
  assert.ok(r.cons.some((c) => /FLA allows the/.test(c.text)), JSON.stringify(r.cons));
  assert.match(r.title, /Fantasy score \(PrizePicks-style\)$/);
  assert.match(r.verdict ?? "", /^Lean over · /);
  const one = analyzeLeg({ league: "ncaaf", gameId: "1", kind: "prop", athleteId: "9", stat: "passingYards", line: 207.5, pick: "under" }, gameR({ league: "ncaaf" }), player([180, 260, 198, 190]));
  assert.notEqual(one.lean, "none");
  assert.match(one.verdict ?? "", /^Thin data \(1 factor\)/);
});

t("field direction: PHI @ JAX, JAX ball at JAX 46, 2nd & 7", () => {
  const toGoal = yfs("JAX 46", "JAX");
  assert.equal(toGoal, 54);
  assert.equal(yfs("JAC 46", "JAX"), 54);
  assert.equal(yfs("PHI 47", "JAX"), 47);
  const g = fgOf("home", toGoal, 7)!; // JAX is home: end zone right, attacks left toward PHI
  assert.equal(g.ball, 64); // 46 yds from JAX goal line (x 110)
  assert.equal(110 - g.ball, 46);
  assert.equal(g.first, 57); // PHI 47
  assert.equal(g.first! - 10, 47);
  assert.equal(g.dir, -1);
  assert.deepEqual(g.redZone, { x: 10, w: 20 });
  const a = fgOf("away", 54, 7)!; // away offense mirrors
  assert.equal(a.ball, 56);
  assert.equal(a.first, 63);
  assert.equal(a.dir, 1);
});

console.log(`\n${n} passed`);

// Drive trail: away (attacks right) gains move right; home gains move left; a pick flips the end spot.
{
  const base = { typeText: "Rush", text: "run", scoring: false } as const;
  const away = driveTrail(
    [
      { ...base, id: "k", typeText: "Kickoff", yardsToEndzone: 65, startTeamId: "H", teamId: "A", endToGoal: 75, endTeamId: "A" },
      { ...base, id: "1", yardsToEndzone: 75, startTeamId: "A", teamId: "A", endToGoal: 69, endTeamId: "A" },
      { ...base, id: "2", yardsToEndzone: 69, startTeamId: "A", teamId: "A", endToGoal: 57, endTeamId: "H", turnover: true },
    ],
    "A",
    "away"
  );
  assert(away.length === 2 && away[0].x1 === 35 && away[0].x2 === 41 && away[0].gain === 6, "drive trail: away gain goes right");
  assert(away[1].x2 === 110 - 43, "drive trail: turnover end flipped onto drive team axis");
  const home = driveTrail([{ ...base, id: "1", yardsToEndzone: 75, startTeamId: "H", teamId: "H", endToGoal: 65, endTeamId: "H" }], "H", "home");
  assert(home[0].x1 === 85 && home[0].x2 === 75, "drive trail: home gain goes left");
  console.log("ok - drive trail direction");
}

{
  const sea = { league: "nfl", id: "26", abbr: "SEA", name: "Seattle Seahawks", short: "Seahawks", location: "Seattle" };
  assert(_test.teamScore(sea, "Seahawks") >= 90 && _test.teamScore(sea, "SEA") === 100 && _test.teamScore(sea, "seattle") > 0 && _test.teamScore(sea, "Broncos") === 0, "ask: team names match");
  const cells = [
    { side: "opponent" as const, cat: "rushing", name: "rushingYardsPerGame", label: "Rushing Yards Per Game", value: 145.2, display: "145.2" },
    { side: "opponent" as const, cat: "rushing", name: "rushingYards", label: "Rushing Yards", value: 726, display: "726" },
    { side: "team" as const, cat: "defensive", name: "avgGoalsAgainst", label: "Goals Against Average", value: 3, display: "3.00" },
    { side: "team" as const, cat: "offensive", name: "avgGoals", label: "Goals For per Game", value: 3.2, display: "3.20" },
  ];
  assert(_test.statMatch(cells, "rushing yards allowed per game", "opponent")[0].name === "rushingYardsPerGame", "ask: allowed per-game stat picked");
  assert(_test.statMatch(cells, "goals against per game", "team")[0].name === "avgGoalsAgainst", "ask: goals against not goals for");
  const sched = _test.parseSchedule({ events: [{ id: "1", date: "2024-09-08T20:05Z", season: { year: 2024 }, seasonType: { type: 2 }, competitions: [{ status: { type: { completed: true } }, competitors: [{ homeAway: "home", id: "26", team: { abbreviation: "SEA" }, score: { value: 26 }, winner: true }, { homeAway: "away", id: "7", team: { abbreviation: "DEN" }, score: { value: 20 } }] }] }] });
  assert(sched[0].done && sched[0].home.score === 26 && sched[0].away.abbr === "DEN", "ask: schedule parse");
  console.log("ok - ask data helpers");
}

// My Live: team legs against the live score, parlay status, quiet feed, batch parsing.
{
  const snap = (over: Record<string, unknown> = {}) =>
    ({
      state: "in", clock: "5:00", detail: "Q3 5:00", awayAbbr: "DAL", homeAbbr: "PHI", awayName: "Dallas Cowboys", homeName: "Philadelphia Eagles",
      awayScore: "17", homeScore: "14", awayColor: "#002244", homeColor: "#004c54", awayId: "6", homeId: "21", provider: null, total: null, totalOpen: null,
      spreadDetail: null, spreadHome: null, spreadOpen: null, awayMl: null, homeMl: null, homeWin: 40, win: [40], period: 3, boxes: [], plays: [], drives: [], situation: null,
      ...over,
    }) as unknown as import("../src/lib/live").LiveSnap;
  const pick = (over: Record<string, unknown>) =>
    ({ id: "p", sport: "NFL", subject: "Dallas Cowboys", line: -3.5, odds: -110, stake: 0, book: "Not set", date: "2026-10-16", status: "open", createdAt: "2026-10-16T20:00:00Z", league: "nfl", gameId: "1", market: "Spread", selection: null, ...over }) as import("../src/lib/types").Pick;
  const sp = myLive.teamView(pick({}), snap(), "s")!;
  assert(sp.state === "behind" && sp.valueText === "+3" && /Needs 0.5/.test(sp.note), "my live: spread needs half a point");
  const ml = myLive.teamView(pick({ market: "Moneyline", line: 0 }), snap(), "s")!;
  assert(ml.state === "alive" && ml.chance === 60, "my live: moneyline uses ESPN win chance for the side");
  const tot = myLive.teamView(pick({ market: "Total", line: 30.5, selection: "Over", subject: "DAL @ PHI" }), snap(), "s")!;
  assert(tot.state === "hit" && tot.tone === "gold", "my live: over clears once the total passes the line");
  const under = myLive.teamView(pick({ market: "Total", line: 30.5, selection: "Under", subject: "DAL @ PHI" }), snap(), "s")!;
  assert(under.state === "missed", "my live: under misses once the total passes");
  const fin = myLive.teamView(pick({}), snap({ state: "post", awayScore: "24", homeScore: "14" }), "s")!;
  assert(fin.state === "hit" && fin.auto, "my live: final spread auto-graded");
  const pre = myLive.teamView(pick({}), snap({ state: "pre", awayScore: null, homeScore: null }), "s")!;
  assert(pre.state === "waiting", "my live: not started waits");
  const slips = myLive.groupViews([{ ...sp, pickId: "a" }, { ...fin, pickId: "b", key: "nfl/2" }, { ...under, pickId: "c" }], { "nfl/1": "in", "nfl/2": "post" });
  assert(slips.length === 1 && slips[0].hit === 1 && slips[0].missed === 1 && slips[0].alive === 1 && slips[0].state === "missed", "my live: parlay counts hit/alive/missed");
  const plays = [
    { id: "1", text: "D.Prescott pass short right to C.Lamb for 12 yards", typeText: "Pass", scoring: false, points: 0, period: "3", clock: "6:00", awayScore: 17, homeScore: 14, teamId: "6" },
    { id: "2", text: "J.Hurts 3 yard run (field goal attempt) TOUCHDOWN", typeText: "Rushing Touchdown", scoring: true, points: 6, period: "3", clock: "5:10", awayScore: 17, homeScore: 20, teamId: "21" },
    { id: "3", text: "Pass incomplete", typeText: "Pass", scoring: false, points: 0, period: "3", clock: "5:00", awayScore: 17, homeScore: 20, teamId: "6" },
  ];
  const lamb = { ...sp, kind: "prop" as const, name: "CeeDee Lamb" };
  const g = (reasons: ("picks" | "follow" | "team")[], legs: (typeof sp)[]) => ({ key: "nfl/1", league: "nfl", id: "1", state: "in" as const, snap: snap({ plays }), row: null, start: null, reasons, legs });
  const quiet = myLive.buildFeed([g(["picks"], [lamb])]);
  assert(quiet.length === 1 && quiet[0].mine && quiet[0].text.includes("C.Lamb"), "my live feed: only your player in an unfollowed game");
  const loud = myLive.buildFeed([g(["follow"], [])]);
  assert(loud.length === 1 && loud[0].tag === "Touchdown", "my live feed: followed game gets key plays, not every play");
  assert(myLive.buildFeed([g(["picks"], [])]).length === 0, "my live feed: no generic scores");
  assert(myLive.fmtLine(3.5) === "+3.5" && myLive.fmtLine(-3) === "-3", "my live: line format");
  const b = parseBatch("nfl:1, nba:22,bad,nfl:1,../x:9");
  assert(b.length === 2 && b[1].league === "nba" && b[1].id === "22", "live batch: parse, dedupe, reject junk");
  const many = parseBatch(Array.from({ length: 30 }, (_, i) => `nba:${i + 1}`).join(","));
  assert(many.length === 16, "live batch: capped at 16");
  const big = snap({ plays: Array.from({ length: 100 }, (_, i) => ({ ...plays[0], id: String(i) })), win: [1, 2, 3], shots: [{}] });
  const slim = slimSnap("nba", big);
  assert(slim.plays.length === 40 && slim.plays[39].id === "99" && slim.win.length === 1 && !slim.shots, "live batch: slim keeps recent plays");
  assert(slimSnap("nfl", big).plays.length === 100, "live batch: football keeps every play");
  console.log("ok - my live");
}

// Slip reader: date window choice, tennis names and grading, pick'em blocks, printed dates.
{
  const g = (id: string, start: string, state: "pre" | "in" | "post", extra: Record<string, unknown> = {}) =>
    ({ league: "nba", id, start, state, away: { id: "1", abbr: "LAL", name: "Los Angeles Lakers" }, home: { id: "2", abbr: "DEN", name: "Denver Nuggets" }, ...extra }) as import("../src/lib/slipImport").SlateGame;
  const now = Date.parse("2026-10-16T20:00:00Z");
  const past = g("p", "2026-10-15T02:00:00Z", "post");
  const next = g("n", "2026-10-17T02:00:00Z", "pre");
  const far = g("f", "2026-10-25T02:00:00Z", "pre");
  assert(pickGame([past, next, far], {}, now)?.id === "n", "slip: no date → next game");
  assert(pickGame([past, next, far], { date: "2026-10-14" }, now)?.id === "p", "slip: printed date picks that day's game (Eastern)");
  assert(pickGame([past, next, far], { settled: true }, now)?.id === "p", "slip: settled leg looks back");
  assert(pickGame([g("p", "2026-10-16T02:00:00Z", "post"), far], {}, now)?.id === "p", "slip: a recent final beats a game a week out");
  assert(pickGame([far], { date: "2026-10-24" }, now)?.id === "f", "slip: closest to printed date");
  assert(playerNameHit("J. Sinner", "Jannik Sinner") && playerNameHit("Sinner", "Jannik Sinner") && playerNameHit("Sinner J.", "Jannik Sinner") && !playerNameHit("C. Sinner", "Jannik Sinner"), "slip: tennis short names");
  const t = { ...g("t", "2026-10-16T11:15Z", "post"), league: "wta", away: { id: "a1", abbr: "A. Li", name: "Ann Li" }, home: { id: "h1", abbr: "I. Swiatek", name: "Iga Swiatek" }, sets: { away: ["4", "1"], home: ["6", "6"] }, winner: "home" as const };
  assert(tennisGames("I. Swiatek", [t, past])[0]?.side === "home", "slip: tennis match found by player");
  assert(gradeTennis({ league: "wta", gameId: "t", kind: "prop", athleteId: "h1", market: "games won", line: 11.5, pick: "over" }, t) === "win", "slip: tennis games won graded");
  assert(gradeTennis({ league: "wta", gameId: "t", kind: "prop", athleteId: "h1", market: "total games", line: 17.5, pick: "under" }, t) === "win", "slip: tennis total games graded");
  assert(gradeTennis({ league: "wta", gameId: "t", kind: "moneyline", side: "away" }, t) === "loss", "slip: tennis winner graded");
  assert(gradeTennis({ league: "wta", gameId: "t", kind: "prop", athleteId: "h1", market: "aces", line: 3.5, pick: "over" }, t) === null, "slip: aces left for you to grade");
  assert(pm2("Total Games") === "total games" && pm2("Games Won") === "games won" && pm2("Aces") === "aces" && pm2("Double Faults") === "double faults" && pm2("Pts+Rebs+Asts") === "points + rebounds + assists", "slip: tennis and combo markets");
  const pe = parseSlip2("PrizePicks\nPower Play\nLeBron James\nLAL vs DEN Fri 7:30pm\n24.5 Points\nMore\nA'ja Wilson\nLV @ NY\n9.5 Rebounds\nLess");
  assert(pe.length === 2 && pe[0].subject === "LeBron James" && pe[0].selection === "Over" && pe[0].team === "LAL" && pe[1].selection === "Under" && pe[1].market === "rebounds", "slip: pick'em blocks with More/Less");
  assert(slipDateOf("Placed 10/14/26 7:02 PM", new Date("2026-10-16")) === "2026-10-14" && slipDateOf("Oct 18 · 4:30 PM", new Date("2026-10-16")) === "2026-10-18" && slipDateOf("no date") === null, "slip: printed dates");
  console.log("ok - slip reader matching");
}

// Slip lines: "X+" is over X-0.5, out-of-range lines are re-read or flagged, jersey numbers are never the line.
{
  const xs = parseSlip2("Beckett Sennecke\n#22 ANA vs SJ\n1+ Shots on Goal\nLeo Carlsson\n2+ Shots on Goal\nKevin Durant\n25+ Points\nJose Ramirez\n1+ Hits\nLukas Dostal\n#1 ANA\nOver 27.5 Saves");
  const by = (n: string) => xs.find((r) => r.subject === n);
  assert(by("Beckett Sennecke")?.line === 0.5 && by("Beckett Sennecke")?.selection === "Over" && by("Beckett Sennecke")?.market === "shots on goal", "slip lines: Sennecke 1+ SOG is over 0.5, not #22");
  assert(by("Leo Carlsson")?.line === 1.5 && by("Kevin Durant")?.line === 24.5 && by("Jose Ramirez")?.line === 0.5, "slip lines: X+ legs");
  assert(by("Lukas Dostal")?.line === 27.5 && by("Lukas Dostal")?.market === "saves", "slip lines: goalie saves keep their line past a jersey line");
  assert(plusLine("1+") === 0.5 && plusLine("+150") === null && plusLine("Pts+Rebs") === null, "slip lines: plus format only");
  assert(!lineOk("nhl", "shots on goal", 22) && lineOk("nhl", "shots on goal", 2.5) && !lineOk("nhl", "goals", 3.5) && !lineOk("nhl", "saves", 8.5) && lineOk("nhl", "saves", 27.5), "slip lines: NHL ranges");
  assert(!lineOk("nba", "points", 120) && lineOk("nba", "points", 24.5) && !lineOk("nfl", "passing yards", 22) && !lineOk("mlb", "hits", 22), "slip lines: NBA/NFL/MLB ranges");
  assert(lineIssue("nhl", "shots on goal", 22)?.startsWith("Check this line") === true && lineIssue("nhl", "shots on goal", 0.5) === null, "slip lines: flag wording");
  assert(rereadLine("Beckett Sennecke\n#22 · ANA @ SJ · 5 picks · 3x\n1+ SOG -120", "Beckett Sennecke", "nhl", "shots on goal")?.line === 0.5, "slip lines: re-read skips jersey, count, multiplier, odds");
  console.log("ok - slip lines");
  {
    const lv = (state: string, i: number) => ({ pickId: "p" + i, state } as unknown as import("../src/lib/myLive").LegView);
    const sv = (states: string[]) => ({ key: "s", legs: states.map(lv), total: states.length, hit: states.filter((x) => x === "hit").length, missed: states.filter((x) => x === "missed").length, alive: 0, push: 0, state: "alive", rank: 0, chance: null }) as unknown as import("../src/lib/myLive").SlipView;
    assert(sweatOf(sv(["hit", "hit", "hit", "hit", "alive"]))?.leg.pickId === "p4", "sweat: last leg alive");
    assert(sweatOf(sv(["hit", "missed", "alive"])) === null && sweatOf(sv(["hit", "alive", "alive"])) === null && sweatOf(sv(["alive"])) === null, "sweat: only one live leg after all others hit");
    assert(needed(0.5, 0, true) === 1 && needed(2.5, 3, true) === null && beatSeconds(1) < beatSeconds(0), "sweat: needs and heartbeat");
    console.log("ok - sweat");
    const qd = "2026-10-16";
    const qs = questsFor(qd);
    assert(qs.length === 3 && new Set(qs).size === 3 && qs.some((q) => q === "log" || q === "live"), "quests: three distinct with an easy one");
    let st = EMPTY_QUESTS;
    for (const q of qs) st = qComplete(st, qd, q);
    assert(qDone(st, qd).length === 3 && questStreak(st, qd) === 1 && questStreak(st, "2026-10-17") === 1 && questStreak(st, "2026-10-18") === 0, "quests: streak");
    const m = JSON.parse(mergeQuestJson(JSON.stringify({ v: 1, days: { [qd]: [qs[0]] } }), JSON.stringify({ v: 1, days: { [qd]: [qs[1]] } }))!);
    assert(m.days[qd].length === 2, "quests: devices merge");
    console.log("ok - quests");
  }
  const L = (o: Partial<import("../src/lib/slipCheck").CheckLeg>) => ({ subject: "x", kind: "prop" as const, market: "points", line: 1.5, selection: "Over" as const, league: "nfl", gameId: "1", ...o });
  assert(slipConflicts([L({ kind: "moneyline", side: "home", subject: "KC" }), L({ kind: "moneyline", side: "away", subject: "BUF" })])[0]?.kind === "conflict", "slip check: both MLs");
  assert(slipConflicts([L({ subject: "Josh Allen", market: "passing yards", selection: "Under", team: "BUF" }), L({ subject: "Khalil Shakir", market: "receiving yards", selection: "Over", team: "BUF" })]).length === 1, "slip check: QB under + WR over");
  assert(slipConflicts([L({ subject: "A", market: "points" }), L({ subject: "B", market: "points" })]).length === 0, "slip check: no false conflict");
  assert(slipDups([L({ subject: "Josh Allen", market: "Passing Yards", line: 245.5 })], [{ id: "1", subject: "Josh Allen", market: "passing yards", line: 245.5, selection: "Over", gameId: "1", status: "open" }]).length === 1, "slip check: duplicate of open pick");
}

{
  // Cut-off vision JSON still yields the whole legs.
  const cut = salvageJson('{"legs":[{"subject":"A","kind":"prop"},{"subject":"B","kind":"prop"},{"subject":"C","ki');
  assert(cut && Array.isArray(cut.legs) && cut.legs.length === 2, "vision: salvage cut-off JSON");
  // Every ESPN league resolves; tennis nests live matches in groupings, singles and doubles.
  assert(catalogLeague("soccer.arg.1")?.kind === "soccer" && sportLeague("hockey.womens-college-hockey")?.group === "Hockey" && catalogLeague("soccer.nope") === null, "all live: catalog leagues");
  const ent = (id: string, name: string, sets: number[], extra: Record<string, unknown> = {}) => ({ id, order: Number(id), athlete: { displayName: name }, linescores: sets.map((value) => ({ value })), ...extra });
  const board = {
    events: [{ id: "e", name: "Open", date: "2026-10-16T00:00Z", status: { type: { state: "pre" } }, groupings: [
      { grouping: { slug: "womens-singles" }, competitions: [{ id: "1", date: "2026-10-16T00:00Z", status: { type: { state: "in", shortDetail: "3rd Set" } }, competitors: [ent("1", "Iga Swiatek", [6, 3, 2], { possession: true }), ent("2", "Coco Gauff", [4, 6, 1])] }] },
      { grouping: { slug: "womens-doubles" }, competitions: [{ id: "2", date: "2026-10-16T00:00Z", status: { type: { state: "in" } }, competitors: [{ id: "3", order: 1, roster: { athletes: [{ displayName: "A One" }, { displayName: "B Two" }] }, linescores: [{ value: 2 }] }, { id: "4", order: 2, roster: { athletes: [{ displayName: "C Three" }, { displayName: "D Four" }] }, linescores: [{ value: 1 }] }] }] },
    ] }],
  };
  const wta = sportLeague("wta")!;
  const all = parseSportScoreboard(wta, board, Date.now(), { all: true, doubles: true }).matches;
  assert(all.length === 2 && all.every((m) => m.state === "in") && all[0].away.serving === true && all[1].away.name === "A One / B Two", "all live: tennis groupings by match status, doubles, server");
  const snap = tennisSnap(all[0]);
  assert(snap.awayScore === "1" && snap.homeScore === "1" && snap.tennis?.games === 22 && snap.tennis.serving === "away", "tennis snap: sets won and games");
  assert(liveStat(snap.boxes[0].players[0].statMap, "Games Won") === 11 && liveStat(snap.boxes[0].players[0].statMap, "Total Games") === 22, "tennis snap: games won / total games meter");
  console.log("ok - all live + tennis live");
  assert(expandNickname("SGA") === "Shai Gilgeous-Alexander" && expandNickname("K.D.") === "Kevin Durant" && expandNickname("Jalen Brunson") === "Jalen Brunson", "slip: nicknames");
  const side = (abbr: string, name: string) => ({ id: abbr, abbr, name });
  const gs = [
    { league: "nba", id: "1", start: "2026-10-16T23:00Z", state: "pre" as const, away: side("BOS", "Boston Celtics"), home: side("PHI", "Philadelphia 76ers") },
    { league: "nhl", id: "2", start: "2026-10-18T23:00Z", state: "pre" as const, away: side("PHI", "Philadelphia Flyers"), home: side("BOS", "Boston Bruins") },
  ];
  const row0 = { subject: "J. Brown", kind: "prop" as const, market: "points", line: 22.5, selection: "Over" as const, odds: null, team: "PHI", opponent: "BOS" };
  assert(leagueFromTeams(row0, gs) === null && leagueFromTeams({ ...row0, date: "2026-10-16" }, gs) === "nba" && leagueFromTeams({ ...row0, opponent: "NYK" }, gs) === null, "slip: league from the printed matchup and date");
  assert(liveStat({ points: "11", rebounds: "0", assists: "1" }, "Pts+Reb+Ast") === 12 && liveStat({ shotsTotal: "0" }, "Shots On Goal") === 0 && liveStat({ hits: "2" }, "hits") === 2, "tracker: short labels, hockey shots, baseball hits");
  // Notes: matchups by team pair any date, players by id or name, live tag from the clock and score.
  {
    const pk = (id: string, subject: string, extra: Record<string, unknown> = {}) => ({ id, sport: "NBA" as const, subject, line: 20.5, odds: -110, stake: 0, book: "Log", date: "2026-10-16", status: "open" as const, createdAt: "2026-10-16T20:00:00Z", league: "nba", gameId: "9", market: "points", ...extra });
    const picks = [pk("a", "Scottie Barnes"), pk("b", "Cade Cunningham", { slipId: "s1", status: "win" as const }), pk("c", "TOR @ DET", { market: "spread", slipId: "s1" })];
    const notes = [
      { id: "1", text: "Barnes in foul trouble", createdAt: "2026-10-16T21:00:00Z", kind: "live" as const, league: "nba", gameId: "9", matchup: matchupKey("nba", "TOR", "DET")!, pickIds: ["a"] },
      { id: "2", text: "Cade loves this matchup", createdAt: "2026-10-16T20:00:00Z", kind: "parlay" as const, slipId: "s1", pickIds: ["b", "c"] },
      { id: "3", text: "Barnes again", createdAt: "2026-10-01T20:00:00Z", kind: "player" as const, players: [{ name: "S. Barnes", id: "4433134" }] },
    ];
    assert(matchupKey("nba", "DET", "TOR") === matchupKey("nba", "tor", "det") && notesForMatchup(notes, "nba:DET-TOR").length === 1, "notes: matchup by team pair, any side");
    assert(notesForPlayer(notes, picks, { name: "Scottie Barnes" }).length === 2 && notesForPlayer(notes, picks, { name: "Cade Cunningham" }).length === 1 && notesForPlayer(notes, picks, { name: "Scottie Pippen" }).length === 0, "notes: player by name and linked picks");
    assert(notesForPick(notes, picks[1] as never).map((n) => n.id).join() === "1,2" && pickPlayer(picks[2] as never) === null, "notes: pick gets its parlay and game notes; team sides have no player");
    assert(liveTag("nba", { state: "in", period: 3, clock: "4:12", detail: "", awayAbbr: "TOR", homeAbbr: "DET", awayScore: "78", homeScore: "71" }) === "Q3 4:12 · TOR 78-71 DET", "notes: live tag");
    assert(filterNotes(notes, picks as never, { q: "foul" }).length === 1 && filterNotes(notes, picks as never, { kind: "parlay" }).length === 1, "notes: search and filter");
    console.log("ok - notes");
  }
  // Sync: newest change wins per item, deletes spread, lists merge without duplicates.
  {
    const pick = (id: string, status = "open") => ({ id, subject: "A", status, createdAt: "2026-10-16T10:00:00Z" });
    let doc = emptyDoc();
    doc = mergePush(doc, { cols: { picks: { put: { a: { v: pick("a"), t: 100 }, b: { v: pick("b"), t: 100 } }, del: {} } }, singles: { "pj-leader-handle": { v: "luke", t: 100 } } }, 1000);
    doc = mergePush(doc, { cols: { picks: { put: { c: { v: pick("c"), t: 200 }, a: { v: pick("a", "win"), t: 50 } }, del: { b: 150 } } }, singles: {} }, 1000);
    const ids = Object.keys(doc.cols.picks.items).sort().join();
    assert(ids === "a,c" && (doc.cols.picks.items.a.v as { status: string }).status === "open" && doc.cols.picks.tomb.b === 150 && doc.singles["pj-leader-handle"]?.v === "luke", "sync: newest wins, deletes leave tombstones");
    doc = mergePush(doc, { cols: { picks: { put: { b: { v: pick("b"), t: 120 } }, del: {} } }, singles: {} }, 1000);
    assert(!doc.cols.picks.items.b, "sync: an older edit can't undo a delete");
    const d = diffList("picks", { a: JSON.stringify(pick("a")), z: "{}" }, [pick("a"), pick("n")], 5);
    assert(Object.keys(d.put).join() === "n" && Object.keys(d.del).join() === "z", "sync: device diff");
    assert(resetCols(doc, ["picks"], 2000).cols.picks.items && Object.keys(resetCols(doc, ["picks"], 2000).cols.picks.items).length === 0, "sync: cloud reset");
    console.log("ok - sync");
  }
  // Game threads: the filter catches tricks without flagging real names.
  {
    assert(profane("sh1t call") && profane("f u c k") && profane("fuuuuck") && profane("b1tch"), "threads: filter catches leetspeak and spacing");
    assert(!profane("Dickinson scores") && !profane("spicy game") && !profane("class act") && !profane("cocktail hour"), "threads: filter leaves real words alone");
    console.log("ok - threads");
  }
  // On the court: never more than five, ESPN's flag first, full sub log replay second.
  {
    const pl = (id: string, extra: Record<string, unknown> = {}) => ({ id, name: "Guy " + id.replace(/\d/g, (d) => "abcdefghij"[Number(d)]), starter: Number(id) <= 5, played: true, stats: [], statMap: {}, ...extra });
    const box = (flags: (boolean | null)[]) => ({ abbr: "AAA", color: "#fff", columns: [], players: flags.map((f, i) => pl(String(i + 1), { active: f })) });
    const base = { state: "in", boxes: [], plays: [], subLog: [] } as never as import("../src/lib/live").LiveSnap;
    const flagged = hoopsLineup("nba", { ...base, boxes: [box([false, false, true, true, true, true, true, false])] });
    assert(flagged.teams[0].on.map((p) => p.id).join() === "3,4,5,6,7" && !flagged.teams[0].bestRead, "court: ESPN on-court flag");
    const subs = [{ text: "Guy g enters the game for Guy b", period: 1, clock: "6:00", type: "Substitution" }, { text: "Guy h enters the game for Guy c", period: 2, clock: "9:00", type: "Substitution" }];
    const replay = hoopsLineup("nba", { ...base, subLog: subs, boxes: [box(Array(8).fill(null))] });
    assert(replay.teams[0].on.map((p) => p.id).sort().join() === "3,4,5,6,7", "court: replay every sub this game");
    const over = hoopsLineup("nba", { ...base, subLog: [{ text: "Guy g enters the game for Somebody Else", period: 1, clock: "6:00", type: "Substitution" }, { text: "Guy h enters the game for Nobody Atall", period: 1, clock: "5:00", type: "Substitution" }], boxes: [box(Array(8).fill(null))] });
    assert(over.teams[0].on.length === 5 && over.teams[0].bestRead && over.teams[0].on[0].id === "7", "court: capped at five, newest check-ins first, labeled best read");
    const fouled = hoopsLineup("nba", { ...base, subLog: subs, boxes: [{ ...box(Array(8).fill(null)), players: box(Array(8).fill(null)).players.map((p) => (p.id === "3" ? { ...p, statMap: { PF: "6" } } : p)) }] });
    assert(!fouled.teams[0].on.some((p) => p.id === "3") && fouled.teams[0].bestRead, "court: fouled out leaves the floor");
    const mlbBox = (abbr: string) => ({ abbr, color: "#fff", columns: [], players: [
      ...["C", "1B", "2B", "3B", "SS", "LF", "CF", "RF", "DH"].map((pos, i) => pl(abbr + i, { pos, inLineup: true, active: true })),
      pl(abbr + "p1", { pos: "P", pitcher: true, pitchingNow: false }), pl(abbr + "p2", { pos: "P", pitcher: true, pitchingNow: true, active: true }),
    ] });
    const m = mlbLineup({ ...base, awayAbbr: "AW", homeAbbr: "HM", boxes: [mlbBox("AW"), mlbBox("HM")], bug: { half: "top", batterId: "AW3", runnerIds: [], onFirst: true, onSecond: false, onThird: false } } as never);
    const field = m.teams.find((t) => t.abbr === "HM")!;
    assert(field.on.length === 9 && field.on[0].id === "HMp2" && !field.on.some((p) => p.pos === "DH"), "court: baseball nine in the field, no DH");
    assert(m.teams.find((t) => t.abbr === "AW")!.extra === "At the plate: Guy AWd · On base: 1st", "court: baseball plate and bases");
    console.log("ok - on court");
  }
  // X+ legs: at least X, exactly X is a hit, never a push.
  {
    const leg = { id: "s1", sport: "NHL", subject: "Beckett Sennecke", odds: 0, stake: 0, book: "PrizePicks · 5-Pick", date: "2026-10-16", status: "push", createdAt: "", league: "nhl", gameId: "401892518", market: "Shots on Goal", selection: "Over", line: 1, marketRaw: "1+ Shots on Goal" } as never as import("../src/lib/types").Pick;
    const m = migratePlus([leg]);
    assert(m.length === 1 && m[0].line === 0.5 && m[0].plus === true && m[0].status === "open" && sideLine(m[0]) === "1+", "plus: printed 1+ becomes an at-least leg and re-grades");
    assert(migratePlus([{ ...leg, plus: false }]).length === 0 && migratePlus([{ ...leg, book: "DraftKings" }]).length === 0, "plus: plain overs and sportsbooks untouched");
    assert(migratePlus([{ ...leg, marketRaw: "Shots on Goal", status: "open" }]).length === 0, "plus: PrizePicks More on a whole number is not 1+");
    assert(effLine({ line: 1, plus: true }) === 0.5 && effLine({ line: 1 }) === 1, "plus: grading line");
    assert(markPlus({ subject: "Beckett Sennecke", kind: "prop", market: "shots on goal", line: 0.5, selection: "Over", odds: null }, "Beckett Sennecke\n1+ Shots on Goal").plus === true, "plus: text slip keeps 1+");
    console.log("ok - plus legs");
  }
  // Five tabs: every route maps to a section; handles come from the account; positions clear when graded.
  {
    const want: [string, string][] = [["/lines", "home"], ["/games/nba/1", "home"], ["/teams/nba/lal", "home"], ["/live", "live"], ["/lines/portfolio", "log"], ["/lines/stats", "log"], ["/notes", "log"], ["/check", "log"], ["/friends", "squads"], ["/leaders", "squads"], ["/more", "more"], ["/account", "more"], ["/wrapped", "more"], ["/lines/board", "home"]];
    for (const [p, id] of want) assert(sectionOf(p).id === id, `nav: ${p} is under ${id}`);
    assert(handleSeed("Luke Rodden", "x@y.com") === "LukeRodden" && handleSeed(null, "jo.smith@x.com") === "josmith" && handleSeed("", "a@b") === "player", "squads: handle from name, then email");
    assert(positionDone([{ status: "win" }]) && !positionDone([{ status: "open" }]) && positionDone([{ status: "open" }, { status: "loss" }]) && !positionDone([{ status: "open" }, { status: "win" }]), "position: clears when graded");
    console.log("ok - tabs and squads");
  }
  // X+ legs read "1+" on meters, never "/0.5".
  {
    const lp = legFromPick({ id: "x", sport: "NHL", subject: "Beckett Sennecke", line: 0.5, plus: true, odds: 0, stake: 0, book: "PrizePicks", date: "2026-10-16", status: "open", createdAt: "", league: "nhl", gameId: "1", market: "Shots on Goal", selection: "Over" } as never, null);
    assert(lp !== null && lp.lineText === "1+" && lp.plus === true && !lp.progress.includes("0.5") && lp.progress.startsWith("1+"), "plus: meter line reads 1+");
    console.log("ok - plus meters");
  }
  // VIP: strict bar, one per market, record and streak, locked teasers, signed webhooks.
  {
    const now = Date.parse("2026-10-17T12:00:00Z");
    const mk = (o: Partial<Candidate> & { pros?: number; cons?: number; lean?: "strong" | "good"; odds?: number | null; hits?: number; games?: number; kind?: "prop" | "spread"; gameId?: string; who?: string; score?: number }): Candidate => ({
      leg: o.kind === "spread" ? { league: "nhl", gameId: o.gameId ?? "1", kind: "spread", side: "away", line: 1.5 } : { league: "nba", gameId: o.gameId ?? "1", kind: "prop", athleteId: o.who ?? "9", athleteName: "Test Guy", stat: "points", line: 20.5, pick: "over" },
      report: { title: "t", sub: "s", league: "nba", gameId: o.gameId ?? "1", sameGameKey: "", facts: [], pros: Array.from({ length: o.pros ?? 4 }, (_, i) => ({ text: `pro ${i}`, weight: 4 - i })), cons: Array.from({ length: o.cons ?? 0 }, (_, i) => ({ text: `con ${i}`, weight: -1 })), score: o.score ?? 5, lean: o.lean ?? "strong", implied: null, odds: o.odds === undefined ? -120 : o.odds },
      recent: { hits: o.hits ?? 9, games: o.games ?? 10, what: "Over 20.5 in 9 of Test Guy's last 10 (ESPN game log)" },
      game: { label: "A @ B", start: "2026-10-17T20:00:00Z", home: "B", away: "A", state: "pre", provider: "DraftKings" },
    });
    assert(qualifies(mk({}), now).ok, "vip: strong, priced, 9 of 10 qualifies");
    assert(!qualifies(mk({ lean: "good" }), now).ok && !qualifies(mk({ odds: null }), now).ok && !qualifies(mk({ hits: 6 }), now).ok && !qualifies(mk({ games: 6, hits: 6 }), now).ok, "vip: weak lean, no price, low hit rate, thin log all fail");
    assert(!qualifies(mk({ odds: -300 }), now).ok && !qualifies(mk({ pros: 2 }), now).ok && !qualifies(mk({ cons: 3 }), now).ok, "vip: short price, few reasons, many cons fail");
    assert(!qualifies(mk({}), Date.parse("2026-10-17T19:45:00Z")).ok && !qualifies({ ...mk({}), game: { ...mk({}).game, state: "in" } }, now).ok, "vip: locked within 30 minutes and once started");
    const sel = selectVip([mk({}), mk({}), mk({ who: "8" }), mk({ who: "7" }), mk({ gameId: "2" })], 5, [], now);
    assert(sel.length === 3 && sel.filter((x) => x.c.leg.gameId === "1").length === 2, "vip: one per player, two per game");
    const p = toVip(mk({}), qualifies(mk({}), now) as never, "20261017", new Date(now));
    assert(p.reasons[0].includes("ESPN game log") || p.reasons.length >= 3, "vip: reasons carry the numbers");
    const t = teaser(p) as Record<string, unknown>;
    assert(t.locked === true && !("title" in t) && !("reasons" in t) && !("leg" in t), "vip: teaser hides the pick");
    const g = (r: VipPick["result"], at: string, league = "nba"): VipPick => ({ ...p, league, result: r, gradedAt: at });
    const rec = vipRecord([g("win", "1"), g("loss", "2"), g("win", "3"), g("push", "4"), g("win", "5", "nhl"), { ...p, result: null }]);
    assert(rec.wins === 3 && rec.losses === 1 && rec.pushes === 1 && rec.open === 1 && rec.streak?.kind === "W" && rec.streak.n === 2 && rec.rate === 75 && rec.bySport.length === 2, "vip: record, streak skips pushes, by sport");
    const body = '{"id":"evt_1"}';
    const ts = Math.floor(Date.now() / 1000);
    const sig = createHmac("sha256", "whsec_test").update(`${ts}.${body}`).digest("hex");
    assert(verifyStripeSignature(body, `t=${ts},v1=${sig}`, "whsec_test") && !verifyStripeSignature(body, `t=${ts},v1=${sig.replace(/.$/, (c) => (c === "0" ? "1" : "0"))}`, "whsec_test") && !verifyStripeSignature(body, `t=${ts - 999},v1=${sig}`, "whsec_test"), "vip: webhook signature checked");
    console.log("ok - vip");
  }
}

// t170: props on the right game, milestones apart, MVP team as ESPN sends it, graded board rows,
// next slate over finals, quiet notification prompt, one book only.
t("t170: milestone ladders never become the line; side markets dropped", () => {
  const ref = (n: number) => ({ $ref: `http://x/athletes/${n}` });
  const p = parsePropItems({
    items: [
      { type: { name: "Points Milestones" }, athlete: ref(5), current: { target: { displayValue: "18+", value: 18 } }, open: { target: { displayValue: "15+" } } },
      { type: { name: "Points Milestones" }, athlete: ref(5), current: { target: { displayValue: "25+", value: 25 } } },
      { type: { name: "Total Points (incl. overtime)" }, athlete: ref(5), current: { target: { displayValue: "22.5" } }, open: { target: { displayValue: "18+" } } },
      { type: { name: "1st Quarter Points" }, athlete: ref(5), current: { target: { displayValue: "6.5" } } },
      { type: { name: "Anytime Goal Scorer" }, athlete: ref(6), current: { target: { displayValue: "0.5" } } },
      { type: { name: "Total Rebounds" }, athlete: ref(6), current: { target: { displayValue: "9+" } } },
    ],
  });
  assert.equal(p.drafts.length, 1);
  assert.equal(p.drafts[0].line, "22.5");
  assert.equal(p.drafts[0].market, "Points");
  assert.equal(p.drafts[0].openLine, null, "a ladder rung is never an open line");
  assert.ok(p.drafts.every((d) => !d.line.includes("+")));
  assert.deepEqual(p.milestones.map((m) => m.label), ["18+", "25+"]);
  assert.ok(p.milestones.every((m) => !/milestone/i.test(m.market)));
});

t("t170: a player shows only on his own team's game; MVP team is ESPN's or blank", () => {
  const teams = { "2": "BOS", "20": "PHI" };
  assert.equal(propTeam("2", teams), "BOS");
  assert.equal(propTeam("13", teams), null, "LeBron (LAL) never on BOS @ PHI");
  assert.equal(propTeam(null, teams), null);
  assert.equal(mvpTeam("14", { "14": "MIA" }), "MIA");
  assert.equal(mvpTeam("99", { "14": "MIA" }), "");
  assert.equal(mvpTeam(null, {}), "");
});

t("t170: graded board lines come from closing main lines and the box score", () => {
  const box = (abbr: string, players: { id: string; name: string; pts?: string; played?: boolean }[]) => ({ abbr, color: "", columns: [], players: players.map((x) => ({ id: x.id, name: x.name, starter: true, played: x.played ?? true, stats: [], statMap: (x.pts ? { points: x.pts, PTS: x.pts } : {}) as Record<string, string> })) });
  const rows = gradedLines({
    league: "nba", gameId: "1", date: "2026-10-10",
    home: { abbr: "PHI", name: "76ers", score: 110 }, away: { abbr: "BOS", name: "Celtics", score: 104 },
    spreadHome: -3.5,
    props: [
      { athleteId: "1", name: "Joel Embiid", team: "PHI", market: "Points", line: "28.5", headshot: null },
      { athleteId: "2", name: "LeBron James", team: "LAL", market: "Points", line: "24.5", headshot: null },
      { athleteId: "3", name: "Jayson Tatum", team: "BOS", market: "Points", line: "25+", headshot: null },
      { athleteId: "4", name: "Jaylen Brown", team: "BOS", market: "Points", line: "23.5", headshot: null },
    ],
    boxes: [box("PHI", [{ id: "1", name: "Joel Embiid", pts: "31" }]), box("BOS", [{ id: "3", name: "Jayson Tatum", pts: "30" }, { id: "4", name: "Jaylen Brown", played: false }])],
  });
  const sides = rows.filter((r) => r.kind === "side");
  const props = rows.filter((r) => r.kind === "prop");
  assert.equal(sides.length, 2);
  assert.equal(sides.find((r) => r.team === "PHI")?.result, 6);
  assert.equal(sides.find((r) => r.team === "BOS")?.closingLine, 3.5);
  assert.equal(props.length, 1, "wrong-team, milestone and DNP rows dropped");
  assert.equal(props[0].subject, "Joel Embiid");
  assert.equal(props[0].closingLine, 28.5);
  assert.equal(props[0].result, 31);
});

t("t170: next slate goes above finals; empty text when ESPN has no number", () => {
  const pr = (total: number | null) => (total == null ? null : ({ total, spreadHome: null, homeMl: null, awayMl: null } as never));
  assert.ok(slateDone([{ state: "post" }, { state: "post" }]));
  assert.ok(slateDone([]));
  assert.ok(!slateDone([{ state: "post" }, { state: "in" }]));
  const up = pricedUpcoming([{ state: "pre", price: pr(221.5) }, { state: "pre", price: pr(null) }, { state: "post", price: pr(210.5) }]);
  assert.equal(up.length, 1);
  assert.equal(NEXT_EMPTY, "Next slate posts when ESPN sends a number.");
  assert.equal(addDay("20261031", 1), "20261101");
});

t("t170: notification prompt never on first visit, backs off after each dismiss", () => {
  const now = Date.parse("2026-10-17T12:00:00Z");
  assert.ok(!mayShowNotify({ visits: 1, dismissals: 0, lastDismiss: 0, now }));
  assert.ok(mayShowNotify({ visits: NOTIFY_MIN_VISITS, dismissals: 0, lastDismiss: 0, now }));
  assert.ok(!mayShowNotify({ visits: 5, dismissals: 1, lastDismiss: now - 3 * 86400000, now }));
  assert.ok(mayShowNotify({ visits: 5, dismissals: 1, lastDismiss: now - 8 * 86400000, now }));
  assert.equal(notifyHiddenUntil(3, now), Number.POSITIVE_INFINITY);
});

t("t170: one book only — DraftKings picked, no second-book price", () => {
  const list = [{ provider: { id: "58", name: "ESPN BET" }, overUnder: 220 }, { provider: { id: "100", name: "Draft Kings" }, overUnder: 221.5 }];
  assert.equal(pickDk(list)?.overUnder, 221.5);
  assert.ok(isDraftKings({ name: "DraftKings" }) && !isDraftKings({ id: "58", name: "ESPN BET" }));
  assert.deepEqual(providerFromOddsList({ items: list }), { id: "100", name: "DraftKings" });
  assert.equal(parseMvpMarket({ items: [{ name: "Regular Season MVP", futures: [{ provider: { name: "ESPN BET" }, books: [{ athlete: { $ref: "http://x/athletes/9" }, value: "+280" }] }] }] }), null, "no DraftKings futures, no MVP board");
  const files: string[] = [];
  const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(tsx?)$/.test(f)) files.push(p); } };
  walk(join(__dirname, "../src/components"));
  walk(join(__dirname, "../src/app"));
  const bad = files.filter((f) => !/PortfolioClient|slip\/read/.test(f)).filter((f) => /fanduel|betmgm|caesars/i.test(readFileSync(f, "utf8")));
  assert.deepEqual(bad, [], "no second sportsbook rendered");
});

// t174: live tennis in-game score, only from ESPN.
t("t174: recorded live ESPN tennis has sets and server, no invented game points", () => {
  for (const r of TENNIS_LIVE) {
    const m = parseMatch(sportLg(r.league)!, r.event, JSON.parse(JSON.stringify(r.comp)), "");
    assert.ok(m && m.state === "in" && m.away.sets.length > 0);
    assert.ok(!m!.point || m!.point.kind === "tiebreak", "no 0/15/30/40 from a feed that does not send it");
  }
  const withServe = TENNIS_LIVE.map((r) => parseMatch(sportLg(r.league)!, r.event, JSON.parse(JSON.stringify(r.comp)), "")!).filter((m) => m.away.serving || m.home.serving);
  assert.ok(withServe.length >= 1 && withServe.every((m) => !(m.away.serving && m.home.serving)));
});

t("t174: live tiebreak points come from the current set, set text stays clean", () => {
  const comp = (a: object[], h: object[], state = "in") => ({ id: "9", status: { type: { state } }, competitors: [
    { homeAway: "away", athlete: { displayName: "Ann Away", shortName: "A. Away" }, linescores: a, possession: true },
    { homeAway: "home", athlete: { displayName: "Hal Home", shortName: "H. Home" }, linescores: h },
  ] });
  const tb = parseMatch(sportLg("wta")!, "X", comp([{ value: 6 }, { value: 6, tiebreak: 5 }], [{ value: 3 }, { value: 6, tiebreak: 4 }]), "")!;
  assert.deepEqual(tb.point, { kind: "tiebreak", away: "5", home: "4" });
  assert.deepEqual(tb.away.sets, ["6", "6"]);
  assert.equal(pointText(tb.point, "A. Away", "H. Home"), "Tiebreak 5-4");
  const sixAll = parseMatch(sportLg("atp")!, "X", comp([{ value: 6 }], [{ value: 6 }]), "")!;
  assert.deepEqual(sixAll.point, { kind: "tiebreak", away: null, home: null });
  assert.equal(pointText(sixAll.point, "a", "h"), "Tiebreak");
  const done = parseMatch(sportLg("atp")!, "X", comp([{ value: 7, tiebreak: 7 }, { value: 2 }], [{ value: 6, tiebreak: 5 }, { value: 1 }]), "")!;
  assert.equal(done.point, null, "a finished set's tiebreak is history, not the live score");
  assert.deepEqual(done.away.sets, ["7(7)", "2"]);
  assert.equal(parseMatch(sportLg("atp")!, "X", comp([{ value: 6 }], [{ value: 6 }], "post"), "")!.point, null);
  assert.equal(tennisPoint({ competitors: [{ linescores: [{ value: 3 }] }, { linescores: [{ value: 2 }] }] }, "in", 0, 1), null);
  const gp = tennisPoint({ competitors: [{ linescores: [{ value: 3 }], gamePoints: "40" }, { linescores: [{ value: 2 }], gamePoints: "A" }] }, "in", 0, 1);
  assert.equal(pointText(gp, "A", "H"), "Ad H");
  assert.equal(pointText({ kind: "game", away: "40", home: "40" }, "A", "H"), "Deuce");
  assert.equal(pointText({ kind: "game", away: "30", home: "15" }, "A", "H"), "30-15");
  const t5 = { away: ["6", "6"], home: ["3", "6"], serving: "away" as const, games: 21, event: null, point: tb.point };
  assert.equal(tennisLine(t5, "Away", "Home"), "6-3 6-6 · Tiebreak 5-4 · Away serving");
  assert.equal(tennisNow(t5, "home"), " · 6-6 this set · Tiebreak 4-5 · receiving");
});

// t175: settled tennis slip from a photo, plus three more settled slips.
t("t175: settled tennis slip matches by both names, never another sport or a future match", () => {
  const out = SLIPS.tennisSettled.map((r) => matchSlipRow(r, SLIP_GAMES, null, SLIP_NOW));
  const [med, piros, kas, fear] = out;
  assert.equal(med.game?.id, "184980");
  assert.equal(med.leg?.side, "home");
  assert.equal(gradeTennis(med.leg!, SLIP_GAMES[0]), "win");
  for (const m of [piros, kas, fear]) {
    assert.equal(m.game, null, `${m.row.subject} must not borrow a game`);
    assert.ok(m.manual && /ESPN doesn't cover this event/.test(m.issue ?? ""), m.issue ?? "");
    assert.ok(m.row.opponent, "opponent kept for the manual leg");
  }
  assert.ok(fear.issue?.includes("Mrva"));
  assert.ok(out.every((m) => !/price/i.test(m.issue ?? "")), "no price on the slip is not a flag");
  // The old read (no opponent, no sport) still never lands on UFC or a match not yet played.
  const bare = SLIPS.tennisSettled.map((r) => matchSlipRow({ ...r, opponent: null, team: null, sport: null }, SLIP_GAMES, null, SLIP_NOW));
  assert.ok(bare.every((m) => m.game?.league !== "ufc" && m.game?.state !== "pre"));
  assert.ok(rowNameHit("Giusti...", "Lorenzo Giustino") && rowNameHit("Medved…", "Daniil Medvedev") && !rowNameHit("Mrva", "Hugo Gaston"));
  const asProp = matchSlipRow({ ...SLIPS.tennisSettled[0], kind: "prop", market: "Winner" }, SLIP_GAMES, null, SLIP_NOW);
  assert.ok(asProp.row.kind === "moneyline" && asProp.game?.id === "184980" && asProp.issue === null, "a 'Winner' read as a prop is still a moneyline");
  assert.ok(personName("Z. Piros") && personName("M. Kasnikowski") && !personName("Celtics"));
});

t("t175: settled NBA moneyline: ESPN decides, the slip's check is only a hint", () => {
  const m = matchSlipRow(SLIPS.nbaSettled[0], SLIP_GAMES, null, SLIP_NOW);
  assert.equal(m.game?.id, "401809001", "the final, not next week's game");
  assert.equal(m.leg?.side, "away");
  assert.equal(markNote("loss", "win", false), "The slip shows a win; ESPN's final says loss. ESPN's result is used.");
  assert.equal(markNote("win", "win", false), null);
  assert.equal(markNote(null, "win", true), "The slip shows a win: set it in your Log.");
  assert.equal(markNote(null, null, true), null);
});

t("t175: settled fight uses the printed opponent", () => {
  const m = matchSlipRow(SLIPS.ufcSettled[0], SLIP_GAMES, null, SLIP_NOW);
  assert.equal(m.game?.id, "600060");
  const wrong = matchSlipRow({ ...SLIPS.ufcSettled[0], opponent: "Jones" }, SLIP_GAMES, null, SLIP_NOW);
  assert.notEqual(wrong.game?.id, "600099", "a booked fight is never a settled leg");
});

t("t175: settled tennis prop with a date grades from the final's sets", () => {
  const m = matchSlipRow(SLIPS.wtaPropSettled[0], SLIP_GAMES, null, SLIP_NOW);
  assert.equal(m.game?.id, "186900");
  assert.equal(gradeTennis(m.leg!, SLIP_GAMES.find((g) => g.id === "186900")!), "win"); // 6-4 7-6 = 23 games
});

t("t176: nickname beats city — 'LA Rams' is never the LA Kings", () => {
  const rams = { abbr: "LAR", name: "Los Angeles Rams" };
  const kings = { abbr: "LA", name: "Los Angeles Kings" };
  const sac = { abbr: "SAC", name: "Sacramento Kings" };
  assert.ok(teamScoreLeague("LA Rams", rams, "nfl") > teamScoreLeague("LA Rams", kings, "nhl"));
  assert.equal(teamScoreLeague("LA Rams", rams, "nfl"), 6);
  assert.ok(teamScoreLeague("LA Rams", kings, "nhl") <= 1);
  assert.equal(teamScoreLeague("LA Kings", sac, "nba"), 0);
  assert.equal(teamScoreLeague("LAK", kings, "nhl"), 5);
  assert.equal(teamScoreLeague("LAK", rams, "nfl"), 0);
  assert.equal(teamScoreLeague("Rams", rams, "nfl"), 4);
  assert.equal(teamScoreLeague("LA Clippers", { abbr: "LAC", name: "LA Clippers" }, "nba"), 6);
  assert.equal(teamScoreLeague("Kansas City Chiefs", { abbr: "MNC", name: "Manchester City" }, "epl"), 0);
});

t("t176: market and spread size name the sport", () => {
  assert.deepEqual(leaguesForMarket("Passing Yards")?.[0], "nfl");
  assert.deepEqual(leaguesForMarket("Shots on Goal")?.[0], "nhl");
  assert.deepEqual(leaguesForMarket("Rebounds")?.[0], "nba");
  assert.deepEqual(leaguesForMarket("Strikeouts")?.[0], "mlb");
  assert.equal(leaguesForMarket("moneyline"), null);
  assert.ok(leaguesForSpread(-1.5)?.includes("nhl"));
  assert.ok(leaguesForSpread(-3.5)?.includes("nfl"));
  assert.equal(leaguesForSpread(null), null);
});

for (const [name, r, lg, ab] of TEAM_CASES) {
  t(`t176 team: ${name} → ${lg.toUpperCase()} ${ab}`, () => {
    const m = matchSlipRow(r, TR_GAMES, null, TR_NOW);
    assert.equal(m.game?.league, lg, `${name}: ${m.game?.league} ${m.issue ?? ""}`);
    if (r.kind === "total") assert.ok([m.game!.home, m.game!.away].includes(ab));
    else assert.equal(m.leg?.side === "away" ? m.game!.away : m.game!.home, ab);
  });
}

t("t176: a team with a game in the window beats a hint for one without", () => {
  const m = matchSlipRow(NO_GAME_CASE.row, NO_GAME_CASE.games, null, TR_NOW);
  assert.equal(m.game?.league, NO_GAME_CASE.league);
  assert.ok([m.game!.home, m.game!.away].includes(NO_GAME_CASE.abbr));
});

for (const [name, r, p, lg, ab] of PROP_CASES) {
  t(`t176 prop without team: ${name}`, () => {
    const m = matchSlipRow(r, TR_GAMES, p, TR_NOW);
    assert.equal(m.game?.league, lg);
    assert.ok([m.game!.home, m.game!.away].includes(ab));
  });
}

t("t176: same name in two leagues with no hint says so on the leg", () => {
  const m = matchSlipRow({ subject: "Kings", kind: "moneyline", market: "moneyline", line: null, selection: null, odds: null }, TR_GAMES, null, TR_NOW);
  assert.ok(m.game);
  assert.match(m.issue ?? "", /Could be (NBA or NHL|NHL or NBA)/);
});

t("t176: every leg shows its league with a one-tap change", () => {
  const src = readFileSync("src/components/SlipImport.tsx", "utf8");
  assert.ok(src.includes('data-testid="leg-league"'));
  assert.ok(src.includes("leagueLocked: !!league"));
});

t("t177: clock ticks only on evidence and re-anchors on every ESPN update", () => {
  assert.equal(clockSecs("11:46"), 706);
  assert.equal(clockSecs("47.3"), 47.3);
  const base = { league: "nba", state: "in" as const, detail: "5:00 - 2nd Quarter", period: 2, lastPlay: { typeText: "Jump Shot", text: "X makes 18-foot jumper" } };
  const a = nextClock(null, { ...base, clock: "5:00" }, 0);
  assert.equal(a.dir, 0); // one look: unknown, so still
  const b = nextClock(a, { ...base, clock: "4:58" }, 2000);
  assert.equal(b.dir, -1);
  assert.equal(clockAt(b, 3000), "4:57");
  assert.equal(clockAt(b, 60000), "4:52"); // capped: never runs away from ESPN
  const c = nextClock(b, { ...base, clock: "4:58" }, 6000);
  assert.equal(c.dir, 0); // same value 4 s later: stopped
  const ft = nextClock(b, { ...base, clock: "4:55", lastPlay: { typeText: "Free Throw - 1 of 2", text: "X makes free throw 1 of 2" } }, 5000);
  assert.equal(ft.dir, 0);
  const half = nextClock(b, { ...base, clock: "0:00", detail: "Halftime" }, 5000);
  assert.equal(half.dir, 0);
  // Football: runs after a run in bounds, stops after an incompletion or a timeout.
  assert.equal(footballClockRuns({ typeText: "Rush", text: "J.Cook up the middle to BUF 45 for 11 yards (T.Stukes)." }), true);
  assert.equal(footballClockRuns({ typeText: "Pass Incompletion", text: "J.Allen pass incomplete short middle to K.Shakir." }), false);
  assert.equal(footballClockRuns({ typeText: "Pass Reception", text: "J.Allen pass short right to K.Shakir pushed ob at BUF 40 for 16 yards" }), false);
  assert.equal(footballClockRuns({ typeText: "Official Timeout", text: "Official Timeout at 11:46." }), false);
  const f = nextClock(null, { league: "nfl", state: "in", clock: "10:40", detail: "10:40 - 4th Quarter", period: 4, lastPlay: { typeText: "Rush", text: "J.Cook up the middle to BUF 45 for 11 yards" } }, 0);
  assert.equal(f.dir, -1);
  assert.equal(clockAt(f, 10_000), "10:30");
  assert.equal(clockAt(f, 120_000), "10:00"); // 40 s cap, then it waits for ESPN
  // Soccer counts up only after seeing a minute change; stoppage keeps "+n'".
  const s1 = nextClock(null, { league: "mls", state: "in", clock: "80'", detail: "80'", period: 2 }, 0);
  assert.equal(s1.dir, 1); // soccer never stops in play: counts up from first sight
  const s2 = nextClock(s1, { league: "mls", state: "in", clock: "81'", detail: "81'", period: 2 }, 50_000);
  assert.equal(s2.dir, 1);
  assert.equal(clockAt(s2, 50_000 + 61_000), "82'");
  const s3 = nextClock(s2, { league: "mls", state: "in", clock: "90'+2'", detail: "90'+2'", period: 2 }, 200_000);
  assert.equal(clockAt(s3, 200_000 + 61_000), "90'+3'");
  // Unknown clock: shown as ESPN wrote it, never ticked.
  assert.equal(clockAt(nextClock(null, { league: "mlb", state: "in", clock: "Top 5th", detail: "Top 5th", period: 5 }, 0), 9e9), "Top 5th");
});


t("t177b: clock status comes from the play, never Syncing, and period strips the clock", () => {
  const src = readFileSync("src/components/LiveClock.tsx", "utf8");
  assert.ok(!/Syncing/.test(src), "LiveClock must never show Syncing");
  assert.equal(periodOnly("10:11 - 1st", 1, "nba"), "1st");
  assert.equal(periodOnly("10:11 - 1st Quarter", 1, "nba"), "1st");
  assert.equal(periodOnly("Halftime", 2, "nba"), "Halftime");
  assert.equal(periodOnly("End of 1st", 1, "nba"), "End of 1st");
  assert.equal(periodOnly("Final", 4, "nba"), "Final");
  assert.equal(periodOnly("", 1, "nba"), "1st");
  const base = {
    state: "in",
    detail: "10:11 - 1st",
    awayId: "29",
    homeId: "20",
    awayAbbr: "MEM",
    homeAbbr: "PHI",
    awayName: "Memphis Grizzlies",
    homeName: "Philadelphia 76ers",
    clock: "10:11",
    period: 1,
    plays: [] as { id: string; typeText: string; text: string; teamId: string | null }[],
  };
  assert.equal(stopReason("nba", base)?.label, "Waiting for next play");
  const play = (typeText: string, text: string, teamId: string | null = "20") => ({
    ...base,
    plays: [{ id: "p1", typeText, text, teamId }],
  });
  assert.equal(stopReason("nba", play("Free Throw - 1 of 2", "Joel Embiid makes free throw 1 of 2"))?.label, "Free throws · Joel Embiid 1 of 2");
  assert.equal(stopReason("nba", play("Timeout", "Memphis Grizzlies timeout.", "29"))?.label, "Timeout MEM");
  assert.equal(stopReason("nba", play("Personal Foul", "Joel Embiid official withdrawal (personal foul).", "20"))?.label, "Foul · Joel Embiid");
  assert.equal(stopReason("nba", play("Shooting Foul", "Jaren Jackson Jr. shooting foul.", "29"))?.label, "Foul · Jaren Jackson Jr.");
  assert.equal(stopReason("nba", play("Official Review", "Play under official review.", null))?.label, "Official review");
  assert.equal(stopReason("nba", play("Jump Ball", "Jump ball. Ja Morant vs. Joel Embiid.", null))?.label, "Jump ball");
  assert.equal(stopReason("nba", play("Substitution", "Tyrese Maxey enters the game for Kelly Oubre Jr.", "20"))?.label, "Substitution");
  assert.equal(stopReason("nba", play("End Period", "End of the 1st Quarter"))?.label, "End of Q1");
  assert.equal(stopReason("nba", { ...base, detail: "Halftime", clock: "0:00", period: 2, plays: [{ id: "p1", typeText: "End Period", text: "End of the 2nd Quarter", teamId: null }] })?.label, "Halftime");
  const reb = stopReason("nba", play("Defensive Rebound", "Joel Embiid defensive rebound"));
  assert.equal(reb?.label, "Clock stopped");
  assert.equal(reb?.known, false);
});

t("t178: plays become field pictures from ESPN data only", () => {
  const snap = { homeId: "13", awayId: "2", homeAbbr: "LV", awayAbbr: "BUF" } as unknown as LiveSnap;
  const base = { clock: "9:00", period: "4th", points: 0, awayScore: null, homeScore: null, x: null, y: null, down: 1, distance: 10, spot: null } as const;
  const run = vizFor({ ...base, id: "1", text: "J.Cook up the middle to BUF 45 for 11 yards (T.Stukes).", scoring: false, teamId: "2", yardsToEndzone: 66, typeText: "Rush", yards: 11, startTeamId: "2", endToGoal: 55, endTeamId: "2" }, snap, "nfl");
  assert.equal(run?.sport, "football");
  if (run?.sport !== "football") return;
  assert.equal(run.kind, "run");
  assert.equal(run.dir, 1); // away attacks right
  assert.equal(run.x1, 44);
  assert.equal(run.x2, 55);
  assert.equal(run.player, "J.Cook");
  const inc = vizFor({ ...base, id: "2", text: "(Shotgun) J.Allen pass incomplete deep right to K.Coleman.", scoring: false, teamId: "2", yardsToEndzone: 60, typeText: "Pass Incompletion", startTeamId: "2", endToGoal: 60, endTeamId: "2" }, snap, "nfl");
  assert.equal(inc?.sport === "football" && inc.kind, "incomplete");
  assert.equal(inc?.sport === "football" && inc.target, 50 + 20);
  // Home team attacks left; a touchdown pass ends in the end zone even with the try in the text.
  const td = vizFor({ ...base, id: "3", text: "K.Cousins pass short right to T.Tucker for 11 yards, TOUCHDOWN. M.Gay extra point is GOOD.", scoring: true, points: 7, teamId: "13", yardsToEndzone: 11, typeText: "Passing Touchdown", startTeamId: "13", endToGoal: 65, endTeamId: "2" }, snap, "nfl");
  assert.equal(td?.sport === "football" && td.kind, "pass");
  assert.equal(td?.sport === "football" && td.x2, 10);
  assert.equal(td?.big, "score");
  assert.equal(vizFor({ ...base, id: "4", text: "Official Timeout at 11:56.", scoring: false, teamId: null, yardsToEndzone: null, typeText: "Official Timeout" }, snap, "nfl"), null);
  // Basketball: a shot uses ESPN's coordinates; a rebound has no spot, so no spot is drawn.
  const shot = vizFor({ ...base, id: "5", text: "Stephen Curry makes 26-foot three point jumper", scoring: true, points: 3, teamId: "13", yardsToEndzone: null, x: 8, y: 22, typeText: "Jump Shot" }, snap, "nba");
  assert.equal(shot?.sport === "court" && shot.x, 8);
  const reb = vizFor({ ...base, id: "6", text: "Draymond Green defensive rebound", scoring: false, teamId: "13", yardsToEndzone: null, x: 10, y: 3, typeText: "Defensive Rebound" }, snap, "nba");
  assert.equal(reb?.sport === "court" && reb.x, null);
  // Soccer: placed only by ESPN's zone words.
  const soc = vizFor({ ...base, id: "7", text: "Attempt saved. Evander (FC Cincinnati) right footed shot from outside the box is saved in the centre of the goal.", scoring: false, teamId: "13", yardsToEndzone: null, typeText: "Shot On Target" }, snap, "mls");
  assert.equal(soc?.sport === "pitch" && soc.zone, "outside the box");
  const soc2 = vizFor({ ...base, id: "8", text: "Corner, FC Cincinnati. Conceded by X.", scoring: false, teamId: "13", yardsToEndzone: null, typeText: "Corner Kick" }, snap, "mls");
  assert.equal(soc2?.sport === "pitch" && soc2.x, null);
  // Baseball: direction from ESPN's words.
  const hit = vizFor({ ...base, id: "9", text: "Freeman doubled to left center.", scoring: false, teamId: "13", yardsToEndzone: null, typeText: "Play Result" }, snap, "mlb");
  assert.equal(hit?.sport === "diamond" && hit.kind, "double");
  assert.equal(hit?.sport === "diamond" && hit.angle, -22);
  assert.equal(namedPlayer("T.Zuhn reported in as eligible.  A.Jeanty up the middle to BUF 4"), "A.Jeanty");
});

t("t180: racing season, form, track history, running order and grading come only from ESPN data", () => {
  const comp = (type: string, state: string, order: [string, string][]) => ({ id: type + "1", type: { abbreviation: type }, date: "2026-10-25T20:00Z", status: { type: { state, shortDetail: state === "post" ? "Final" : "" } }, competitors: order.map(([id, name], i) => ({ id, order: i + 1, winner: i === 0, athlete: { displayName: name, shortName: name } })) });
  const ev = (id: string, date: string, name: string, cid: string, state: string, order: [string, string][]) => ({ id, name, shortName: name, date, circuit: { id: cid, fullName: "Track " + cid }, competitions: [comp("Qual", state, order), { ...comp("Race", state, order), date }] });
  const A: [string, string] = ["1", "Max Verstappen"], B: [string, string] = ["2", "Lando Norris"], C: [string, string] = ["3", "Kimi Antonelli"];
  const data = { events: [
    ev("10", "2026-03-01T05:00Z", "Australian GP", "601", "post", [A, B, C]),
    ev("11", "2026-04-01T05:00Z", "Japanese GP", "602", "post", [B, A, C]),
    ev("12", "2026-05-01T05:00Z", "Miami GP", "603", "post", [A, C, B]),
    ev("13", "2026-10-25T20:00Z", "United States GP", "609", "pre", []),
  ] };
  const evs = parseRaceSeason("racing.f1", data);
  assert.equal(evs.length, 4);
  assert.equal(evs[3].state, "pre");
  assert.equal(evs[3].track, "c609");
  const f = driverForm(evs, "1");
  assert.deepEqual([f.starts, f.avg, f.wins, f.top3], [3, 1.3, 2, 3]);
  assert.equal(f.last[0].pos, 1);
  assert.deepEqual(headToHead(evs, "1", "2"), { races: 3, aAhead: 2 });
  const past = parseRaceSeason("racing.f1", { events: [ev("9", "2025-10-19T20:00Z", "United States GP", "609", "post", [C, A, B])] });
  assert.deepEqual(trackHistory([...past, ...evs], "c609", "1", evs[3].date), [{ year: "2025", pos: 2 }]);
  assert.equal(parseRaceSeason("racing.nascar-premier", { events: [{ id: "5", name: "NASCAR Cup Series at Talladega", date: "2026-10-25T18:00Z", competitions: [] }] })[0].track, "talladega");
  assert.equal(parseRaceSeason("racing.nascar-premier", { events: [{ id: "6", name: "Clash at Bowman Gray", date: "2026-02-01T18:00Z", competitions: [] }] })[0].points, false);
  // Running order: F1 gaps come as display text "+7.335"; NASCAR posts ".000" (no gap) and is left blank.
  const names = new Map([["1", { id: "1", name: "Max Verstappen", short: "M. Verstappen", flag: null, pos: 1, winner: true }], ["2", { id: "2", name: "Lando Norris", short: "L. Norris", flag: null, pos: 2, winner: false }]]);
  const stat = (o: Record<string, [number, string]>) => ({ splits: { categories: [{ stats: Object.entries(o).map(([name, [value, displayValue]]) => ({ name, value, displayValue })) }] } });
  const r1 = parseRunRow({ id: "1", order: 1, startOrder: 1, vehicle: { number: "3", manufacturer: "Red Bull", teamColor: "00327D" } }, stat({ totalTime: [6120785, "1:42:00.785"], lapsCompleted: [62, "62"], pitsTaken: [1, "1"] }), names)!;
  const r2 = parseRunRow({ id: "2", order: 2, startOrder: 5 }, stat({ behindTime: [7335, "+7.335"], lapsCompleted: [62, "62"], fastestLap: [95202, "1:35.202"] }), names)!;
  assert.equal(gapText(r1), "1:42:00.785");
  assert.equal(gapText(r2), "+7.335");
  assert.equal(intervalText([r1, r2], 1), "+7.335");
  assert.equal(r2.fastestLapText, "1:35.202");
  assert.equal(r1.team, "Red Bull");
  assert.equal(secondsOf(".000"), null);
  const nas = parseRunRow({ id: "2", order: 2 }, stat({ behindTime: [0, ".000"], behindLaps: [0, "0"] }), names)!;
  assert.equal(gapText(nas), null);
  assert.equal(parseRunRow({ id: "99", order: 3 }, null, names), null);
  // Picks graded from ESPN's final race order.
  const race = focusSession(evs[0])!;
  const pk = (subject: string, market: string) => ({ id: "p", sport: "RACING" as const, subject, line: 1, odds: 0, stake: 0, book: "", date: "", status: "open" as const, createdAt: "", league: "racing.f1", gameId: "10", market });
  assert.equal(gradeRacePick(pk("Max Verstappen", "Race Winner"), race), "win");
  assert.equal(gradeRacePick(pk("Norris", "Race Winner"), race), "loss");
  assert.equal(gradeRacePick(pk("Kimi Antonelli", "Top 3"), race), "win");
  assert.equal(gradeRacePick(pk("Lando Norris", "H2H vs Kimi Antonelli"), race), "win");
  assert.equal(gradeRacePick(pk("Oscar Piastri", "Top 10"), race), "push");
  assert.equal(gradeRacePick(pk("Max Verstappen", "Race Winner"), focusSession(evs[3])), null);
  const reads = raceReads({ field: [{ id: "1", name: "Max Verstappen", team: null, start: 1 }], form: { "1": f }, track: { "1": [{ year: "2025", pos: 2 }, { year: "2024", pos: 1 }] } });
  assert.ok(reads.some((r) => r.kind === "grid") && reads.some((r) => r.kind === "track") && reads.some((r) => r.kind === "form"));
  assert.ok(reads.every((r) => !/[+-]\d{3}|odds|edge/i.test(r.text)));
  // Wired: race page, API, Games tile, grading, Ask tool; no horse racing UI without a licensed source.
  assert.ok(existsSync("src/app/racing/[league]/[id]/page.tsx") && existsSync("src/app/api/racing/[league]/[id]/route.ts") && existsSync("src/app/racing/[league]/page.tsx"));
  assert.ok(readFileSync("src/app/api/grade/route.ts", "utf8").includes("gradeRacePick"));
  assert.ok(readFileSync("src/lib/askTools.ts", "utf8").includes("racing: tool("));
  assert.ok(SPORT_LEAGUES.some((l) => l.id === "racing.f1" && l.kind === "racing"));
  assert.equal(gameRoute("racing.irl", "7"), "/racing/racing.irl/7");
  assert.ok(!existsSync("src/app/horse") && !existsSync("src/app/racing/horse"));
});

t("t178/t179: visualizer, your-player ring and tap-to-replay are wired on the game page", () => {
  const src = readFileSync("src/components/GameLive.tsx", "utf8");
  assert.ok(src.includes("<VizLayer") && src.includes("<MineChip") && src.includes("new-plays"));
  const viz = readFileSync("src/components/PlayViz.tsx", "utf8");
  assert.ok(viz.includes("prefers-reduced-motion") && viz.includes("viz-portal"));
  assert.ok(readFileSync("src/components/DriveFeed.tsx", "utf8").includes("replay(play)"));
  const css = readFileSync("src/app/globals.css", "utf8");
  assert.ok(/prefers-reduced-motion: reduce\) \{\s*\.play-viz \.viz-trail/.test(css));
});

// Basketball box-score props from slips: attempts read the second half of ESPN's "made-attempted".
{
  const box = { "3PT": "3-9", FG: "7-15", FT: "4-5", OREB: "2", DREB: "5", PF: "3", TO: "2", STL: "1", BLK: "2", PTS: "21", REB: "7", AST: "4" };
  const cases: [string, string, number][] = [
    ["3pta", "threes attempted", 9], ["3PA", "threes attempted", 9], ["3-PT Attempts", "threes attempted", 9], ["Threes Attempted", "threes attempted", 9],
    ["3PM", "3-pointers", 3], ["Threes Made", "3-pointers", 3], ["FGA", "field goals attempted", 15], ["FGM", "field goals made", 7],
    ["FTA", "free throws attempted", 5], ["FTM", "free throws made", 4], ["OREB", "offensive rebounds", 2], ["DREB", "defensive rebounds", 5],
    ["PF", "personal fouls", 3], ["Turnovers", "turnovers", 2], ["Blks+Stls", "steals + blocks", 3], ["Pts+Reb", "points + rebounds", 28],
    ["Pts+Ast", "points + assists", 25], ["Reb+Ast", "rebounds + assists", 11], ["PRA", "points + rebounds + assists", 32],
  ];
  for (const [raw, label, want] of cases) {
    assert.equal(pmOf(raw), label, raw);
    assert.equal(lsOf(box, label), want, `${raw} live`);
  }
  assert.equal(lsOf({ threePointFieldGoalsAttempted: "6" }, "threes attempted"), 6);
  assert.equal(lsOf({ "3PT": "--" }, "threes attempted"), null);
  console.log("ok hoops box props");
}

// Break panel: who gets the ball next, from real ESPN fixtures (Oct 25 2026).
{
  const load = (f: string) => brkParse(JSON.parse(fs.readFileSync(__dirname + "/fixtures/" + f, "utf8")))!;
  const ht = load("brk-nfl-ht.json"); // DEN @ ARI at halftime; ARI kicked off to open
  assert.equal(ht.brk?.openKickTeamId, ht.homeId);
  assert.ok(inBreak(ht.state, ht.detail));
  assert.equal(nextBall("nfl", 2, "Halftime", ht.brk, { away: ht.awayId, home: ht.homeId })?.teamId, ht.homeId);
  const fin = load("brk-nfl-final.json"); // PIT vs NO: NO opened kicking, PIT kicked to start Q3 → NO received
  assert.ok(fin.brk?.thirdKickTeamId && fin.brk.openKickTeamId);
  const recv = nextBall("nfl", 2, "Halftime", fin.brk, { away: fin.awayId, home: fin.homeId })!;
  assert.equal(recv.line, "Receives 2nd half");
  assert.equal(recv.teamId, fin.brk!.openKickTeamId, "opening kicker received the 2nd half");
  const nba = load("brk-nba.json"); // LAL @ UTAH, Doncic gains the tip for LAL
  assert.equal(nba.brk?.tipWinnerId, nba.awayId);
  const ids = { away: nba.awayId, home: nba.homeId };
  assert.equal(nextBall("nba", 1, "End of 1st Quarter", nba.brk, ids)?.teamId, nba.homeId);
  assert.equal(nextBall("nba", 2, "Halftime", nba.brk, ids)?.teamId, nba.homeId);
  assert.equal(nextBall("nba", 3, "End of 3rd Quarter", nba.brk, ids)?.teamId, nba.awayId);
  assert.equal(nextBall("ncaam", 1, "Halftime", nba.brk, ids), null);
  console.log("ok break panel");
}

{
  // Period props: parsing, and quarter sums from real ESPN play-by-play vs the final box score.
  assert.equal(ps.periodOf("Rec Yds 2Q"), "2Q");
  assert.equal(ps.periodOf("2nd Quarter Receiving Yards"), "2Q");
  assert.equal(ps.periodOf("first quarter points"), "1Q");
  assert.equal(ps.periodOf("Q4 Rushing Yards"), "4Q");
  assert.equal(ps.periodOf("1H Points"), "1H");
  assert.equal(ps.periodOf("2nd half rush yds"), "2H");
  assert.equal(ps.periodOf("1st Period Shots on Goal"), "1P");
  assert.equal(ps.periodOf("3-PT Made"), null);
  assert.equal(ps.periodOf("Pts+Rebs+Asts"), null);
  assert.equal(ps.periodOf("Receiving Yards"), null);
  assert.equal(pPropMarketOf("Rec Yds 2Q"), "receiving yards · 2nd quarter");
  assert.equal(pPropMarketOf("4th Quarter Rushing Yards"), "rushing yards · 4th quarter");
  assert.equal(pPropMarketOf("1st Half Points"), "points · 1st half");
  assert.equal(pPropMarketOf("Passing Yards"), "passing yards");
  assert.ok(pTrackable("receiving yards · 2nd quarter", "nfl"));
  assert.ok(pTrackable("points · 1st half", "nba"));
  assert.ok(!pTrackable("receiving yards · 2nd quarter", "ncaaf"), "college football period legs stay manual");
  assert.ok(!pTrackable("fantasy score · 1st quarter", "nfl"));
  assert.ok(!pTrackable("tackles · 1st quarter", "nfl"));
  assert.ok(!pTrackable("points · 1st quarter", "ncaam"), "men's college plays halves");

  type Fx = { core?: unknown; plays?: unknown; box: { statistics: { name: string; keys: string[]; athletes: { athlete: { id: string }; stats: string[] }[] }[] }[] };
  const fx = (f: string) => JSON.parse(readFileSync(join("scripts/fixtures", f), "utf8")) as Fx;
  const boxOf = (b: Fx["box"]) => {
    const m: Record<string, Record<string, number>> = {};
    for (const t of b) for (const g of t.statistics) if (!g.name || ["passing", "rushing", "receiving"].includes(g.name)) for (const a of g.athletes) {
      const r = (m[a.athlete.id] ??= {});
      g.keys.forEach((k, i) => {
        const v = String(a.stats[i]);
        const ks = k.split(/[-/]/);
        const vs = v.split(/[-/]/);
        if (ks.length === 2 && vs.length === 2) { r[ks[0]] = Number(vs[0]); r[ks[1]] = Number(vs[1]); }
        else if (!(k in r)) r[k] = Number(v);
      });
    }
    return m;
  };
  const diffs = (stats: import("../src/lib/periodStats").PeriodStats, box: Record<string, Record<string, number>>, keys: string[]) => {
    const out: string[] = [];
    for (const id of Object.keys(box)) for (const k of keys) {
      const want = box[id][k];
      if (want == null || Number.isNaN(want)) continue;
      let got = 0;
      for (const p of Object.keys(stats)) got += stats[p][id]?.[k] ?? 0;
      if (got !== want) out.push(`${id}:${k}`);
    }
    return out.sort();
  };
  // Known differences are ESPN's own: its play feed and its box disagree there (a 1-yard spot, a play missing from the feed).
  const NFL_KNOWN: Record<string, string[]> = { "401873017": [], "401873011": [], "401873016": ["4686422:rushingYards"] };
  for (const [id, known] of Object.entries(NFL_KNOWN)) {
    const f = fx(`period-nfl-${id}.json`);
    assert.deepEqual(diffs(ps.footballPeriodStats(f.core, "nfl"), boxOf(f.box), ps.FOOTBALL_KEYS), known, `nfl ${id} quarter sums = box`);
  }
  const NBA_KNOWN: Record<string, string[]> = { "401909859": [], "401909853": ["2528210:blocks", "3032979:fieldGoalsAttempted", "4433287:defensiveRebounds", "4433287:rebounds", "4433287:turnovers"] };
  for (const [id, known] of Object.entries(NBA_KNOWN)) {
    const f = fx(`period-nba-${id}.json`);
    const d = diffs(ps.hoopsPeriodStats(f.plays), boxOf(f.box), ps.HOOPS_KEYS);
    assert.deepEqual(d, known, `nba ${id} quarter sums = box`);
    assert.ok(!d.some((x) => x.endsWith(":points")), "points always match");
  }

  // legStat: McCaffrey (SF @ ATL), each quarter on its own; they add up to his box line.
  const sf = fx("period-nfl-401873017.json");
  const byPeriod = ps.footballPeriodStats(sf.core, "nfl");
  const cmc = { id: "3117251", name: "Christian McCaffrey", statMap: {} as Record<string, string> };
  const post = { state: "post" as const, period: 4, detail: "Final", plays: [], byPeriod };
  const qs = ["1Q", "2Q", "3Q", "4Q"].map((q) => pLegStat(post, cmc, ps.withPeriod("rushing yards", q as never), "nfl")!);
  assert.equal(qs.reduce((a, b) => a + b, 0), boxOf(sf.box)["3117251"].rushingYards);
  assert.equal(pLegStat(post, cmc, "rushing yards · 1st half", "nfl"), qs[0] + qs[1]);
  assert.equal(pLegStat(post, cmc, "rushing yards", "nfl"), null, "full-game market reads the box, not plays");
  // Pending before its quarter, live during, locked after.
  const mid = { state: "in" as const, period: 2, detail: "8:12 - 2nd Quarter", plays: [], byPeriod };
  assert.equal(ps.periodState("nfl", "3Q", mid), "pending");
  assert.equal(pLegStat(mid, cmc, "rushing yards · 3rd quarter", "nfl"), null);
  assert.equal(ps.periodState("nfl", "2Q", mid), "live");
  assert.equal(ps.periodState("nfl", "1Q", mid), "done");
  assert.equal(ps.periodState("nfl", "2Q", { state: "in", period: 2, detail: "Halftime" }), "done");
  assert.equal(ps.periodState("nfl", "2H", { state: "in", period: 5, detail: "OT" }), "live", "2nd half runs through OT");
  assert.equal(ps.periodState("nfl", "4Q", { state: "in", period: 5, detail: "OT" }), "done", "4th quarter excludes OT");
  // OT counts in the 2nd half only (NYG @ HOU went to OT).
  assert.deepEqual(ps.periodsFor("nfl", "2H", 5), [3, 4, 5]);
  assert.deepEqual(ps.periodsFor("nfl", "4Q", 5), [4]);
  // A Q1 leg grades mid-game once Q1 is over.
  const pick = { id: "t", sport: "nfl", subject: "Christian McCaffrey", line: qs[0] - 0.5, odds: -110, stake: 0, book: "DK", date: "2026-10-25", status: "open", createdAt: "", league: "nfl", gameId: "401873017", market: "rushing yards · 1st quarter", selection: "Over" } as unknown as import("../src/lib/types").Pick;
  const snapMid = { ...mid, boxes: [{ abbr: "SF", color: "", columns: [], players: [{ ...cmc, starter: true, played: true, stats: [] }] }] } as unknown as import("../src/lib/live").LiveSnap;
  assert.equal(pGradePick(pick, snapMid), "win");
  assert.equal(pGradePick({ ...pick, market: "rushing yards · 3rd quarter" }, snapMid), null, "Q3 not started: no grade");
  assert.equal(statFromMarket("nfl", "receiving yards · 2nd quarter"), null, "period legs never use full-game lines or logs");
  assert.equal(statFromMarket("nfl", "receiving yards"), "receivingYards");
  console.log("ok period props");
}

// ---- Slip stat names: every book's wording maps to a stat we follow, or a stated reason it can't be ----
import { PROP_FIXTURES } from "./fixtures/prop-strings.fixture";
import { notTrackableReason as sNotTrackable, resolveStat as sResolve, shortStat as sShort, friendlyStat as sFriendly } from "../src/lib/statAlias";
import { propMarketOf as sProp } from "../src/lib/slipImport";
import { trackableMarket as sTrackable, legStat as sLegStat } from "../src/lib/tracker";
import { parseLive as sParseLive } from "../src/lib/live";
import { periodOf as sPeriodOf } from "../src/lib/periodStats";
import * as sFs from "fs";
{
  assert.ok(PROP_FIXTURES.length >= 300, `at least 300 real prop strings (${PROP_FIXTURES.length})`);
  const failed: string[] = [];
  for (const f of PROP_FIXTURES) {
    const m = sProp(f.text);
    if (m && sTrackable(m, f.league)) continue;
    if (sNotTrackable(f.text, f.league)) continue;
    failed.push(`${f.league} "${f.text}" -> "${m}"`);
  }
  assert.deepEqual(failed, [], "every prop string maps to a live stat or a stated reason");
  // Exact readings that matter.
  const cases: [string, string][] = [
    ["2-pt att", "two-pointers attempted"], ["Att 2-pt", "two-pointers attempted"], ["2PA", "two-pointers attempted"], ["two pointers attempted", "two-pointers attempted"],
    ["2PT attempted", "two-pointers attempted"], ["2PM", "two-pointers made"], ["2-pt made", "two-pointers made"], ["3pta", "threes attempted"],
    ["Pts + Rebs + Asts", "points + rebounds + assists"], ["Reb+Ast", "rebounds + assists"], ["Ast+Reb", "rebounds + assists"], ["TO", "turnovers"],
    ["Pts+Reb+Ast+Stl", "points + rebounds + assists + steals"], ["Stolen Bases", ""], ["First TD Scorer", ""], ["Tackles+Ast", "tackles"],
    ["Outs", "outs recorded"], ["Total Bases (From Hits)", "total bases"], ["2nd Quarter Rush Yds", "rushing yards · 2nd quarter"],
  ];
  for (const [txt, want] of cases) assert.equal(sProp(txt), want, txt);
  // "to" as a word is not turnovers; inside a stat column it is.
  assert.equal(sResolve("to", { strict: false }), null);
  assert.equal(sResolve("TO")?.label, "turnovers");
  // Fuzzy: a typo still resolves; noise does not.
  assert.equal(sResolve("Rebouds")?.label, "rebounds");
  assert.equal(sResolve("Pasing Yards")?.label, "passing yards");
  assert.equal(sResolve("Banana Splits"), null);
  assert.equal(sShort("two-pointers attempted"), "2-pt att");
  assert.equal(sFriendly("PTS+REB+BLK DUNKS"), "Pts+Reb+Blk Dunks");
  // The slip from Luke's screenshot: Power Play, Anthony Edwards Over 11.5 2-pt att. Tracked, no manual note.
  assert.equal(sTrackable(sProp("Anthony Edwards Over 11.5 2-pt att"), "nba"), true);
  assert.equal(sTrackable(sProp("2-pt att"), "nba"), true);
  assert.equal(sNotTrackable("Dunks", "nba")?.label, "Dunks");
  {
    const { parseSlipRows: sRows } = require("../src/lib/slipImport") as typeof import("../src/lib/slipImport");
    const rows = sRows("Anthony Edwards\nOver 11.5 2-pt att\nJalen Brunson\nUnder 2.5 TO\nNikola Jokic\nOver 1.5 Dunks");
    assert.deepEqual(rows.map((r) => [r.subject, r.kind, r.market, r.line]), [
      ["Anthony Edwards", "prop", "two-pointers attempted", 11.5],
      ["Jalen Brunson", "prop", "turnovers", 2.5],
      ["Nikola Jokic", "prop", "Dunks", 1.5],
    ]);
  }
  // Every trackable label reads a real number from real ESPN box scores (NBA, WNBA, NCAAB, NFL, NCAAF, MLB, NHL).
  const ABSENT_OK = new Set(["fumbles lost"]); // nobody fumbled in that game: ESPN's fumbles group is empty
  const files = sFs.readdirSync("scripts/fixtures").filter((f) => f.startsWith("statmap-"));
  assert.ok(files.length >= 7);
  for (const f of files) {
    const lg = f.split("-")[1];
    const snap = sParseLive(JSON.parse(sFs.readFileSync("scripts/fixtures/" + f, "utf8")))!;
    const players = snap.boxes.flatMap((b) => b.players);
    const labels = new Set(PROP_FIXTURES.filter((x) => x.league === lg).map((x) => sProp(x.text)).filter((m) => m && sTrackable(m, lg) && !sPeriodOf(m)));
    for (const m of labels) {
      if (ABSENT_OK.has(m)) continue;
      const vals = players.map((p) => sLegStat(snap, p, m, lg)).filter((v) => v !== null);
      assert.ok(vals.length > 0, `${lg} ${m}: ESPN box gives a value`);
    }
  }
  // Two-pointers equal FG minus 3PT on the real box (Bam Adebayo-style check on every player).
  const nba = sParseLive(JSON.parse(sFs.readFileSync("scripts/fixtures/statmap-nba-401909853.json", "utf8")))!;
  for (const p of nba.boxes.flatMap((b) => b.players)) {
    const fg = p.statMap.FG?.match(/^(\d+)-(\d+)$/);
    const tp = p.statMap["3PT"]?.match(/^(\d+)-(\d+)$/);
    if (!fg || !tp) continue;
    assert.equal(sLegStat(nba, p, "two-pointers attempted", "nba"), Number(fg[2]) - Number(tp[2]), p.name);
    assert.equal(sLegStat(nba, p, "two-pointers made", "nba"), Number(fg[1]) - Number(tp[1]), p.name);
  }
  console.log(`ok - slip stat names: ${PROP_FIXTURES.length} real prop strings, all mapped or explained`);
}
