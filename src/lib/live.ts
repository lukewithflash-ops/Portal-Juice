import { breakFacts } from "@/lib/breakNext";
/** Slim live snapshot parsed from an ESPN summary. No network. */

import { pickDk } from "@/lib/book";
import { parseOddsMove } from "@/lib/detail";

type Dict = Record<string, unknown>;
const asDict = (v: unknown): Dict => (v && typeof v === "object" ? (v as Dict) : {});
const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

export type LivePlayer = {
  id: string;
  name: string;
  starter: boolean;
  played: boolean;
  stats: string[];
  /** Stable ESPN stat name or label → cell. Used to match a prop. */
  statMap: Record<string, string>;
  /** The full box line per ESPN group ("passing", "rushing"…), labels as ESPN prints them. */
  lines?: { group: string; labels: string[]; cells: string[] }[];
  position?: string | null;
  jersey?: string | null;
  headshot?: string | null;
  /** On the field/court/ice right now, when the sport's data says so. */
  onField?: boolean | null;
  /** ESPN's own flag: basketball = on the court now; baseball = in the current lineup / pitching now. Null when ESPN doesn't send it. */
  active?: boolean | null;
  /** Baseball: listed in the pitching group, and pitching right now; in the batting order now. */
  pitcher?: boolean;
  inLineup?: boolean;
  pitchingNow?: boolean;
  ejected?: boolean;
  /** Short position ("SS", "DH", "PH", "G", "C"). */
  pos?: string | null;
};

export type LineupSub = { clock: string; teamAbbr: string; inName: string | null; outName: string | null; text: string };

export type LiveBox = {
  abbr: string;
  color: string;
  columns: string[];
  players: LivePlayer[];
};

export type LivePlay = {
  id: string;
  text: string;
  clock: string;
  period: string;
  scoring: boolean;
  points: number;
  awayScore: number | null;
  homeScore: number | null;
  teamId: string | null;
  x: number | null;
  y: number | null;
  down: number | null;
  distance: number | null;
  yardsToEndzone: number | null;
  spot: string | null;
  typeText: string;
  /** Football only. "2nd & 7 at DAL 34" before the snap. */
  downText?: string | null;
  /** Football only. Yards gained on the play, as ESPN scored it. */
  yards?: number | null;
  penalty?: boolean;
  turnover?: boolean;
  driveId?: string | null;
  /** Football only. Team whose yardsToEndzone the start spot is measured for. */
  startTeamId?: string | null;
  /** Football only. Where the play ended: yards to the end zone for endTeamId. */
  endToGoal?: number | null;
  endTeamId?: string | null;
};

/** Basketball shot with ESPN court coordinates (feet: x 0–50 across, y from the baseline). */
export type LiveShot = { id: string; x: number; y: number; made: boolean; points: number; teamId: string | null; text: string };

/** One pitch of an at-bat, ESPN pitch coordinates (catcher's view). */
export type LivePitch = { id: string; n: number; x: number; y: number; call: "ball" | "strike" | "foul" | "play"; label: string; pitch: string | null; mph: number | null };

export type LiveAtBat = { id: string; text: string | null; bats: string | null; pitches: LivePitch[]; result: string | null; teamId: string | null; final: boolean };

/** Baseball: one pitcher's real pitch count and fastball velocity, first inning vs now (ESPN pitch data). */
export type LiveArm = {
  id: string;
  name: string;
  teamId: string | null;
  pitches: number;
  firstInning: number;
  /** Average velocity of his main fastball in his first inning, and over his latest ones. */
  firstMph: number | null;
  nowMph: number | null;
  pitchType: string | null;
  samples: { first: number; now: number };
};

export type LiveDrive = {
  id: string;
  teamId: string | null;
  abbr: string;
  logo: string | null;
  /** "TD", "FG", "PUNT", "INT"… Null while the drive is on. */
  result: string | null;
  resultLong: string | null;
  /** "9 plays, 70 yards, 4:09" */
  description: string;
  isScore: boolean;
  live: boolean;
  startText: string | null;
  playIds: string[];
};

/** Down, distance, and ball spot for the team with the ball. */
export type LiveSituation = {
  down: number | null;
  distance: number | null;
  /** Yards from the offense to the end zone it is attacking. */
  yardsToEndzone: number | null;
  text: string | null;
  short: string | null;
  spot: string | null;
  teamId: string | null;
  redZone: boolean;
  source: "scoreboard" | "play";
};

/** Score bug extras, only what ESPN posts. */
export type LiveBug = {
  balls: number | null;
  strikes: number | null;
  outs: number | null;
  onFirst: boolean;
  onSecond: boolean;
  onThird: boolean;
  half: "top" | "bottom" | null;
  homeTimeouts: number | null;
  awayTimeouts: number | null;
  /** Baseball: ESPN athlete ids at the plate and on base, when the situation names them. */
  batterId?: string | null;
  runnerIds?: string[];
  /** Baseball: runner id on 1st, 2nd, 3rd (null = empty or unnamed). */
  baseIds?: (string | null)[];
};

/** Reads a summary or scoreboard `situation` plus the status detail ("Top 5th"). */
function personId(v: unknown): string | null {
  const d = asDict(v);
  return str(d.playerId) || str(asDict(d.athlete).id) || null;
}

export function readBug(sitRaw: unknown, detail: string | null): LiveBug | null {
  const sit = asDict(sitRaw);
  const on = (v: unknown) => v === true || (!!v && typeof v === "object");
  const half = /\b(top|mid)\b/i.test(detail ?? "") ? "top" : /\b(bot|bottom|end)\b/i.test(detail ?? "") ? "bottom" : null;
  const bug: LiveBug = {
    balls: num(sit.balls),
    strikes: num(sit.strikes),
    outs: num(sit.outs),
    onFirst: on(sit.onFirst),
    onSecond: on(sit.onSecond),
    onThird: on(sit.onThird),
    half,
    homeTimeouts: num(sit.homeTimeouts),
    awayTimeouts: num(sit.awayTimeouts),
    batterId: personId(sit.batter),
    runnerIds: [sit.onFirst, sit.onSecond, sit.onThird].map(personId).filter((x): x is string => !!x),
    baseIds: [sit.onFirst, sit.onSecond, sit.onThird].map((v) => (v && typeof v === "object" ? personId(v) : null)),
  };
  const any = bug.balls !== null || bug.outs !== null || bug.homeTimeouts !== null || bug.onFirst || bug.onSecond || bug.onThird || half;
  return any ? bug : null;
}

export function bugFromScoreboard(data: unknown, eventId: string): LiveBug | null {
  const ev = asList(asDict(data).events).map(asDict).find((e) => str(e.id) === eventId);
  if (!ev) return null;
  const comp = asDict(asList(ev.competitions)[0]);
  return readBug(comp.situation, str(asDict(asDict(comp.status).type).shortDetail) ?? str(asDict(asDict(ev.status).type).shortDetail));
}

export type LiveSnap = {
  state: "pre" | "in" | "post";
  /** Per-quarter / per-half player stats summed from ESPN play-by-play (period props). Football: NFL only. */
  byPeriod?: import("@/lib/periodStats").PeriodStats;
  clock: string | null;
  detail: string;
  awayAbbr: string;
  homeAbbr: string;
  awayName?: string | null;
  homeName?: string | null;
  awayScore: string | null;
  homeScore: string | null;
  awayColor: string;
  homeColor: string;
  /** ESPN alternate colors, for dark primaries on the dark stage. */
  awayAlt?: string | null;
  homeAlt?: string | null;
  awayId: string;
  homeId: string;
  provider: string | null;
  total: number | null;
  totalOpen: number | null;
  spreadDetail: string | null;
  spreadHome: number | null;
  spreadOpen: number | null;
  awayMl: string | null;
  homeMl: string | null;
  homeWin: number | null;
  /** Home win chance, 0–100, in play order. Only points ESPN sent. */
  win: number[];
  period: number | null;
  boxes: LiveBox[];
  plays: LivePlay[];
  /** Opening kickoff / opening tip, from ESPN plays, for the break panel. */
  brk?: import("@/lib/breakNext").BreakFacts;
  /** Non-football: scores and period ends older than the recent play window. Server-side only (slimmed out). */
  keyPlays?: LivePlay[];
  /** Football only. Every drive in order, oldest first. */
  drives: LiveDrive[];
  situation: LiveSituation | null;
  bug?: LiveBug | null;
  /** Basketball: every substitution and ejection play this game, oldest first (the recent-play window is too short to replay lineups). */
  subLog?: { text: string; period: number | null; clock: string; type: string }[];
  /** Substitutions in order, oldest first (soccer from key events, basketball from play-by-play). */
  subs?: LineupSub[];
  /** Basketball: every shot with real coordinates this game. */
  shots?: LiveShot[];
  /** Baseball: the current (or last) at-bat with pitch locations, when ESPN posts them. */
  atBat?: LiveAtBat | null;
  /** Baseball: the latest pitcher for each side, with pitch count and velocity from ESPN pitch rows. */
  arms?: LiveArm[];
  /** Indexes into `win` where a new period starts (quarter, period, inning). */
  winMarks?: { i: number; label: string }[];
  /** Play id for each point in `win`, so a replay can cut the line at the right play. */
  winIds?: string[];
  /** When the server built this response (ISO). Added by the live route. */
  servedAt?: string;
  /** Scheduled start, ISO, from the summary header. */
  start?: string | null;
  /** Tennis: games per set, who is serving, total games so far, tournament and round. */
  tennis?: { away: string[]; home: string[]; serving: "away" | "home" | null; games: number; event: string | null; point?: import("@/lib/sports").TennisPoint | null };
};

function colorOf(raw: unknown): string {
  const s = typeof raw === "string" ? raw.replace("#", "") : "";
  return /^[0-9a-fA-F]{6}$/.test(s) ? `#${s}` : "#7c3aed";
}

function ordinal(n: number | null): string {
  if (n === null || n <= 0) return "";
  const tail = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return `${n}${tail}`;
}

function onCourt(v: unknown): number | null {
  const n = num(v);
  if (n === null || n < -120 || n > 120) return null;
  return n;
}

export function parseLive(data: unknown): LiveSnap | null {
  const d = asDict(data);
  const header = asDict(d.header);
  const comp = asDict(asList(header.competitions)[0]);
  const sides = asList(comp.competitors).map(asDict);
  const home = sides.find((s) => s.homeAway === "home");
  const away = sides.find((s) => s.homeAway === "away");
  if (!home || !away) return null;
  const homeTeam = asDict(home.team);
  const awayTeam = asDict(away.team);
  const status = asDict(asDict(comp.status).type);
  const stateRaw = str(status.state);
  const state: LiveSnap["state"] = stateRaw === "in" || stateRaw === "post" ? stateRaw : "pre";
  const move = parseOddsMove(pickDk(asList(d.pickcenter)) ?? pickDk(asList(d.odds)));

  const boxes: LiveBox[] = [];
  for (const raw of asList(asDict(d.boxscore).players)) {
    const block = asDict(raw);
    const team = asDict(block.team);
    const groups = asList(block.statistics).map(asDict);
    const group = groups[0] ?? {};
    const columns = asList(group.labels).map((x) => str(x) || "").filter(Boolean);
    const names = asList(group.names).map((x) => str(x) || "");
    const headers = columns.length ? columns : names;
    const players: LivePlayer[] = [];
    // Football splits players across passing, rushing, receiving… Read everyone once.
    const listed = new Set<string>();
    const everyone: unknown[] = [];
    for (const g of groups) {
      for (const aRaw of asList(g.athletes)) {
        const aid = str(asDict(asDict(aRaw).athlete).id);
        if (!aid || listed.has(aid)) continue;
        listed.add(aid);
        everyone.push(aRaw);
      }
    }
    const firstRows = new Set(asList(group.athletes).map((x) => str(asDict(asDict(x).athlete).id)));
    for (const aRaw of everyone) {
      const a = asDict(aRaw);
      const athlete = asDict(a.athlete);
      const name = str(athlete.displayName) || str(athlete.shortName);
      const id = str(athlete.id);
      if (!name || !id) continue;
      const stats = firstRows.has(id)
        ? asList(a.stats).map((x) => (typeof x === "string" ? x : x == null ? "" : String(x)))
        : [];
      const statMap: Record<string, string> = {};
      const lines: { group: string; labels: string[]; cells: string[] }[] = [];
      for (const g of groups) {
        const gNames = asList(g.names).map((x) => str(x) || "");
        const gLabels = asList(g.labels).map((x) => str(x) || "");
        const row = asList(g.athletes).map(asDict).find((row) => str(asDict(row.athlete).id) === id);
        const cells = asList(row?.stats).map((x) => (typeof x === "string" ? x : x == null ? "" : String(x)));
        if (row && cells.length) {
          const labels = (gLabels.length ? gLabels : gNames).slice(0, cells.length);
          if (labels.length) lines.push({ group: str(g.name) || str(g.type) || str(g.text) || "", labels, cells: cells.slice(0, labels.length) });
        }
        gNames.forEach((key, i) => {
          if (key && cells[i] != null && cells[i] !== "") statMap[key] = cells[i];
        });
        // ESPN's stable stat keys ("passingYards", "points"). A pair key like
        // "threePointFieldGoalsMade-threePointFieldGoalsAttempted" also maps its first half.
        asList(g.keys).forEach((raw, i) => {
          const key = str(raw);
          const cell = cells[i];
          if (!key || cell == null || cell === "") return;
          if (statMap[key] == null) statMap[key] = cell;
          const first = key.split(/[-/]/)[0];
          if (first && first !== key && statMap[first] == null) statMap[first] = cell;
          // ...and its second half ("threePointFieldGoalsAttempted") from the attempts number.
          const halves = key.split(/[-/]/);
          const att = cell.trim().match(/^\d+\s*[-/]\s*(\d+)$/);
          if (halves.length === 2 && att && halves[1] && statMap[halves[1]] == null) statMap[halves[1]] = att[1];
        });
        gLabels.forEach((key, i) => {
          if (key && cells[i] != null && cells[i] !== "" && statMap[key] == null) statMap[key] = cells[i];
        });
      }
      // ESPN repeats a player per group (batting/pitching): read the flags from every row.
      const rows = groups.map((g) => ({ g: str(g.name) || str(g.type) || "", r: asList(g.athletes).map(asDict).find((row) => str(asDict(row.athlete).id) === id) })).filter((x) => x.r);
      const flagged = rows.filter((x) => typeof x.r!.active === "boolean");
      const pitchRow = rows.find((x) => /pitch/i.test(x.g));
      players.push({
        id,
        name,
        starter: a.starter === true,
        played: a.didNotPlay !== true,
        stats,
        statMap,
        lines,
        active: flagged.length ? flagged.some((x) => x.r!.active === true && !/pitch/i.test(x.g)) || (flagged.length === 1 && flagged[0].r!.active === true) : null,
        pitcher: Boolean(pitchRow),
        pitchingNow: pitchRow ? pitchRow.r!.active === true : false,
        inLineup: rows.some((x) => /bat/i.test(x.g) && x.r!.active === true),
        ejected: a.ejected === true,
        jersey: str(athlete.jersey) || null,
        pos: str(asDict(a.position).abbreviation) || str(asDict(athlete.position).abbreviation) || (rows.some((x) => /goalie/i.test(x.g)) ? "G" : null),
      });
    }
    if (!players.length) continue;
    boxes.push({
      abbr: str(team.abbreviation) || "",
      color: colorOf(team.color),
      columns: headers,
      players,
    });
  }

  const plays: LivePlay[] = [];
  const drives: LiveDrive[] = [];
  // NFL/NCAAF put plays inside drives; NBA/NHL/MLB use top-level plays.
  let rawPlays = asList(d.plays);
  // Soccer posts key moments (goals, bookings, subs, halves) instead of plays.
  if (!rawPlays.length && asList(d.keyEvents).length) rawPlays = asList(d.keyEvents);
  const football = !rawPlays.length && asDict(d.drives).previous !== undefined;
  if (!rawPlays.length) {
    const driveData = asDict(d.drives);
    const list = asList(driveData.previous).map(asDict);
    const cur = asDict(driveData.current);
    const curId = str(cur.id);
    if (curId) {
      const i = list.findIndex((x) => str(x.id) === curId);
      if (i === -1) list.push({ ...cur, _live: true });
      else list[i] = { ...list[i], plays: [...asList(list[i].plays), ...asList(cur.plays)], _live: !list[i].result };
    }
    const seen = new Set<string>();
    const drivePlays: unknown[] = [];
    for (const dr of list) {
      const team = asDict(dr.team);
      const ids: string[] = [];
      const own = asList(dr.plays)
        .map(asDict)
        .filter((pl) => {
          const pid = str(pl.id);
          if (!pid || seen.has(pid)) return false;
          seen.add(pid);
          return true;
        })
        .sort((x, y) => (Number(x.sequenceNumber) || 0) - (Number(y.sequenceNumber) || 0));
      for (const pl of own) {
        ids.push(str(pl.id) as string);
        // Offense for the snap: ESPN's start.team, else the drive's team.
        const startTeam = str(asDict(asDict(pl.start).team).id);
        drivePlays.push({ ...pl, team: pl.team ?? (startTeam ? { id: startTeam } : team), _drive: str(dr.id) });
      }
      const logo = asList(team.logos).map(asDict).find((l) => /^https:\/\/a\.espncdn\.com\//.test(str(l.href) || ""));
      drives.push({
        id: str(dr.id) || String(drives.length),
        teamId: str(team.id),
        abbr: str(team.abbreviation) || "",
        logo: logo ? (str(logo.href) as string) : null,
        result: str(dr.shortDisplayResult) || str(dr.result),
        resultLong: str(dr.displayResult),
        description: str(dr.description) || "",
        isScore: dr.isScore === true,
        live: dr._live === true && state === "in",
        startText: str(asDict(dr.start).text),
        playIds: ids,
      });
    }
    rawPlays = drivePlays;
  }
  const toPlay = (raw: unknown): LivePlay | null => {
    const p = asDict(raw);
    const id = str(p.id);
    const text = str(p.text) || str(p.shortDescription);
    if (!id || !text) return null;
    const start = asDict(p.start);
    const coord = asDict(p.coordinate);
    return {
      id,
      text,
      clock: str(asDict(p.clock).displayValue) || "",
      period: str(asDict(p.period).displayValue) || ordinal(num(asDict(p.period).number)),
      scoring: p.scoringPlay === true,
      points: num(p.scoreValue) ?? (p.scoringPlay === true ? 1 : 0),
      awayScore: num(p.awayScore),
      homeScore: num(p.homeScore),
      teamId: str(asDict(p.team).id),
      x: onCourt(coord.x),
      y: onCourt(coord.y),
      down: num(start.down),
      distance: num(start.distance),
      yardsToEndzone: num(start.yardsToEndzone),
      spot: str(start.shortDownDistanceText) || str(start.possessionText),
      typeText: str(asDict(p.type).text) || "",
      ...(football
        ? {
            downText: (num(start.down) ?? 0) > 0 ? str(start.downDistanceText) : null,
            yards: num(p.statYardage),
            penalty: p.isPenalty === true || /penalty/i.test(str(asDict(p.type).text) || ""),
            turnover: p.isTurnover === true,
            driveId: str(p._drive),
            startTeamId: str(asDict(start.team).id),
            endToGoal: num(asDict(p.end).yardsToEndzone),
            endTeamId: str(asDict(asDict(p.end).team).id),
          }
        : {}),
    };
  };
  const recentRaw = football ? rawPlays : rawPlays.slice(-40);
  for (const raw of recentRaw) {
    const play = toPlay(raw);
    if (play) plays.push(play);
  }
  // Scores and period ends from earlier in the game (outside the recent window), for game threads.
  const keyPlays: LivePlay[] = [];
  if (!football) {
    for (const raw of rawPlays.slice(0, -40)) {
      const r = asDict(raw);
      if (r.scoringPlay !== true && !/end (of )?(period|quarter|half)|end of the/i.test(`${str(asDict(r.type).text) || ""} ${str(r.text) || ""}`)) continue;
      const play = toPlay(raw);
      if (play) keyPlays.push(play);
    }
  }
  const subLog: NonNullable<LiveSnap["subLog"]> = [];
  if (!football) {
    for (const raw of rawPlays) {
      const r = asDict(raw);
      const t = str(r.text) || "";
      const type = str(asDict(r.type).text) || "";
      if (/enters the game for|ejected|ejection|fouls? out|disqualif/i.test(t) || /substitution|ejection/i.test(type)) {
        subLog.push({ text: t, period: num(asDict(r.period).number), clock: str(asDict(r.clock).displayValue) || "", type });
      }
    }
  }
  // Drop drives whose plays were all filtered out (no text).
  const kept = new Set(plays.map((p) => p.id));
  for (const dr of drives) dr.playIds = dr.playIds.filter((pid) => kept.has(pid));

  let situation: LiveSituation | null = null;
  if (football && state === "in") {
    // A timeout or quarter break row carries the next snap in its start. Otherwise read the last play's end.
    // A score or kick clears the down until the next snap is posted.
    const lp = asDict(rawPlays[rawPlays.length - 1]);
    const pause = /timeout|end of|end period|end quarter|two-minute/i.test(`${str(asDict(lp.type).text) || ""} ${str(lp.text) || ""}`);
    const spotOf = pause ? asDict(lp.start) : asDict(lp.end);
    const kicked = !pause && (lp.scoringPlay === true || /kickoff|field goal|extra point|punt/i.test(str(asDict(lp.type).text) || ""));
    if (rawPlays.length && !kicked && (num(spotOf.down) ?? 0) > 0) {
      // On a timeout row ESPN's team is the one that called it; the ball belongs to the drive's team.
      const driveTeam = drives.find((dr) => dr.id === str(lp._drive))?.teamId ?? null;
      const teamId = pause ? driveTeam ?? str(asDict(spotOf.team).id) : str(asDict(spotOf.team).id) ?? driveTeam;
      const abbr = teamId === str(homeTeam.id) ? str(homeTeam.abbreviation) : teamId === str(awayTeam.id) ? str(awayTeam.abbreviation) : null;
      const spot = str(spotOf.possessionText);
      const toGoal = yardsFromSpot(spot, abbr) ?? num(spotOf.yardsToEndzone);
      situation = {
        down: num(spotOf.down),
        distance: num(spotOf.distance),
        yardsToEndzone: toGoal,
        text: str(spotOf.downDistanceText),
        short: str(spotOf.shortDownDistanceText),
        spot,
        teamId,
        redZone: toGoal !== null && toGoal <= 20,
        source: "play",
      };
    }
  }

  const shots = football ? [] : readShots(rawPlays);
  const atBat = football ? null : readAtBat(rawPlays, state);
  const arms = football ? [] : readArms(rawPlays, boxes);

  const winByPlay = new Map<string, number>();
  let homeWin: number | null = null;
  for (const raw of asList(d.winprobability)) {
    const row = asDict(raw);
    const n = num(row.homeWinPercentage);
    if (n === null) continue;
    homeWin = n;
    const pid = str(row.playId);
    if (pid) winByPlay.set(pid, Math.round(n * 1000) / 10);
  }
  // Every play of the game, not only the slice kept for the feed.
  const win: number[] = [];
  const winIds: string[] = [];
  const winMarks: { i: number; label: string }[] = [];
  let lastPeriod = "";
  for (const raw of rawPlays) {
    const p = asDict(raw);
    const w = winByPlay.get(str(p.id) ?? "");
    if (w == null) continue;
    const period = str(asDict(p.period).displayValue) || ordinal(num(asDict(p.period).number));
    if (period && period !== lastPeriod) {
      if (lastPeriod) winMarks.push({ i: win.length, label: period });
      lastPeriod = period;
    }
    win.push(w);
    winIds.push(str(p.id) as string);
  }

  addHitTypes(rawPlays, boxes);
  return {
    state,
    clock: state === "in" ? str(asDict(comp.status).displayClock) : null,
    detail: str(status.shortDetail) || "",
    awayName: str(awayTeam.displayName) ?? str(awayTeam.name),
    homeName: str(homeTeam.displayName) ?? str(homeTeam.name),
    awayAbbr: str(awayTeam.abbreviation) || "AWY",
    homeAbbr: str(homeTeam.abbreviation) || "HME",
    awayScore: str(away.score),
    homeScore: str(home.score),
    awayColor: colorOf(awayTeam.color),
    homeColor: colorOf(homeTeam.color),
    awayAlt: /^[0-9a-f]{6}$/i.test(str(awayTeam.alternateColor) || "") ? `#${str(awayTeam.alternateColor)}` : null,
    homeAlt: /^[0-9a-f]{6}$/i.test(str(homeTeam.alternateColor) || "") ? `#${str(homeTeam.alternateColor)}` : null,
    awayId: str(awayTeam.id) || "",
    homeId: str(homeTeam.id) || "",
    provider: move?.provider ?? null,
    total: move?.total ?? null,
    totalOpen: move?.totalOpen ?? null,
    spreadDetail: move?.spreadDetail ?? null,
    spreadHome: move?.spreadHome ?? null,
    spreadOpen: move?.spreadHomeOpen ?? null,
    awayMl: move?.awayMl ?? null,
    homeMl: move?.homeMl ?? null,
    homeWin: homeWin === null ? null : Math.round(homeWin * 1000) / 10,
    win,
    period: num(asDict(comp.status).period),
    boxes,
    plays,
    brk: breakFacts(rawPlays, football, [str(awayTeam.id) || "", str(homeTeam.id) || ""].filter(Boolean)),
    keyPlays: keyPlays.length ? keyPlays : undefined,
    subLog: subLog.length ? subLog : undefined,
    drives,
    situation,
    bug: state === "in" ? readBug(d.situation, str(asDict(asDict(comp.status).type).shortDetail)) : null,
    ...(shots.length ? { shots } : {}),
    ...(atBat ? { atBat } : {}),
    ...(arms.length ? { arms } : {}),
    ...(winMarks.length ? { winMarks } : {}),
    ...(winIds.length ? { winIds } : {}),
  };
}

const FASTBALLS = new Set(["FF", "SI", "FT", "FA", "FC"]);

/**
 * Latest pitcher for each side with his real pitch count (pitch rows ESPN posted) and the drop in his
 * main fastball's velocity from his first inning. Nothing is estimated: no velocity rows, no velocity.
 */
export function readArms(rawPlays: unknown[], boxes: LiveBox[]): LiveArm[] {
  type Row = { pitcher: string; teamId: string | null; inning: number; mph: number | null; type: string | null };
  const rows: Row[] = [];
  for (const raw of rawPlays) {
    const r = asDict(raw);
    if (r.summaryType !== "P") continue;
    const pitcher = asList(r.participants).map(asDict).find((x) => x.type === "pitcher");
    const pid = str(asDict(pitcher?.athlete).id);
    if (!pid) continue;
    rows.push({ pitcher: pid, teamId: str(asDict(r.team).id), inning: num(asDict(r.period).number) ?? 0, mph: num(r.pitchVelocity), type: str(asDict(r.pitchType).abbreviation) });
  }
  if (!rows.length) return [];
  const nameOf = (id: string) => {
    for (const b of boxes) for (const p of b.players) if (p.id === id) return p.name;
    return null;
  };
  const latest = new Map<string, string>();
  for (const r of rows) if (r.teamId) latest.set(r.teamId, r.pitcher);
  const out: LiveArm[] = [];
  for (const [teamId, pid] of latest) {
    const mine = rows.filter((r) => r.pitcher === pid);
    const name = nameOf(pid);
    if (!name) continue;
    const counts = new Map<string, number>();
    for (const r of mine) if (r.type && FASTBALLS.has(r.type) && r.mph) counts.set(r.type, (counts.get(r.type) ?? 0) + 1);
    const main = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    const timed = mine.filter((r) => r.mph && (!main || r.type === main));
    const firstInning = mine[0].inning;
    const first = timed.filter((r) => r.inning === firstInning).map((r) => r.mph as number);
    // "Now" only counts pitches after his first inning, so the two numbers never share a pitch.
    const now = timed.filter((r) => r.inning !== firstInning).slice(-8).map((r) => r.mph as number);
    const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
    out.push({
      id: pid,
      name,
      teamId,
      pitches: mine.length,
      firstInning,
      firstMph: first.length >= 2 ? avg(first) : null,
      nowMph: now.length >= 3 ? avg(now) : null,
      pitchType: main,
      samples: { first: first.length, now: now.length },
    });
  }
  return out;
}

/** Field-goal attempts with real court coordinates. Free throws and ESPN's sentinel spots are skipped. */
export function readShots(rawPlays: unknown[]): LiveShot[] {
  const out: LiveShot[] = [];
  for (const raw of rawPlays) {
    const p = asDict(raw);
    if (p.shootingPlay !== true) continue;
    const type = str(asDict(p.type).text) || "";
    const text = str(p.text) || "";
    if (/free throw/i.test(type) || /free throw/i.test(text)) continue;
    const c = asDict(p.coordinate);
    const x = num(c.x);
    const y = num(c.y);
    if (x === null || y === null || x < 0 || x > 50 || y < -2 || y > 60) continue;
    const id = str(p.id);
    if (!id) continue;
    const pts = num(p.scoreValue) ?? 0;
    out.push({ id, x, y: Math.max(0, y), made: p.scoringPlay === true, points: pts || (/three point/i.test(text) ? 3 : 2), teamId: str(asDict(p.team).id), text });
  }
  return out;
}

/** The newest at-bat that has pitch coordinates. Nothing is filled in when ESPN sends none. */
export function readAtBat(rawPlays: unknown[], state: LiveSnap["state"]): LiveAtBat | null {
  const rows = rawPlays.map(asDict);
  let lastId: string | null = null;
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    if (r.summaryType === "P" && asDict(r.pitchCoordinate).x != null) {
      lastId = str(r.atBatId);
      break;
    }
  }
  // Live: follow the batter at the plate, even before the first pitch lands.
  const current = [...rows].reverse().find((r) => str(r.atBatId) && (r.summaryType === "A" || r.summaryType === "P"));
  const id = state === "in" && current ? str(current.atBatId) : lastId;
  if (!id) return null;
  const mine = rows.filter((r) => str(r.atBatId) === id);
  const pitches: LivePitch[] = [];
  for (const r of mine) {
    if (r.summaryType !== "P") continue;
    const c = asDict(r.pitchCoordinate);
    const x = num(c.x);
    const y = num(c.y);
    if (x === null || y === null) continue;
    const t = (str(asDict(r.type).type) || "").toLowerCase();
    const label = str(asDict(r.type).text) || "Pitch";
    const call: LivePitch["call"] = /^(ball|pitchout|intent|hit-by-pitch)/.test(t) ? "ball" : t === "foul-ball" || t.startsWith("foul-ball-") ? "foul" : /^(strike|foul-tip)/.test(t) ? "strike" : "play";
    pitches.push({ id: str(r.id) || String(pitches.length), n: pitches.length + 1, x, y, call, label, pitch: str(asDict(r.pitchType).abbreviation) || str(asDict(r.pitchType).text), mph: num(r.pitchVelocity) });
  }
  if (!pitches.length) return null;
  const start = mine.find((r) => r.summaryType === "A");
  const result = [...mine].reverse().find((r) => r.summaryType === "N" || str(asDict(r.type).type) === "play-result");
  return {
    id,
    text: str(start?.text),
    bats: str(asDict(start?.bats ?? mine[0]?.bats).abbreviation),
    pitches,
    result: str(result?.text),
    teamId: str(asDict((start ?? mine[0])?.team).id),
    final: !!result,
  };
}

/** Score and clock for one game, read from a scoreboard event or a summary header. */
export type LiveStatus = {
  state: LiveSnap["state"];
  clock: string | null;
  detail: string;
  period: number | null;
  awayScore: string | null;
  homeScore: string | null;
};

function clockSeconds(v: string | null): number | null {
  if (!v) return null;
  const m = /^(\d+):(\d{1,2})(?:\.\d+)?$/.exec(v.trim());
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  const s = /^(\d+(?:\.\d+)?)$/.exec(v.trim());
  return s ? Number(s[1]) : null;
}

/** Baseball half-inning order inside one inning. */
function halfRank(detail: string): number {
  const d = detail.toLowerCase();
  if (/^(top)\b/.test(d)) return 0;
  if (/^(mid|middle)\b/.test(d)) return 1;
  if (/^(bot|bottom)\b/.test(d)) return 2;
  if (/^end\b/.test(d)) return 3;
  return -1;
}

/**
 * Sortable game progress. Higher is later in the game.
 * Clock sports count down, so less time left ranks higher. Baseball uses the half inning.
 */
export function progressOf(s: LiveStatus): number[] {
  const stateRank = s.state === "post" ? 2 : s.state === "in" ? 1 : 0;
  const period = s.period ?? 0;
  const half = halfRank(s.detail);
  const left = clockSeconds(s.clock);
  const within = half >= 0 ? half : left !== null ? -left : /half|end of/i.test(s.detail) ? 0 : -1e6;
  const pts = (Number(s.awayScore) || 0) + (Number(s.homeScore) || 0);
  return [stateRank, period, within, pts];
}

function compareProgress(a: LiveStatus, b: LiveStatus): number {
  const x = progressOf(a);
  const y = progressOf(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

/** Read status and score for one event out of an ESPN scoreboard payload. */
export function statusFromScoreboard(data: unknown, eventId: string): LiveStatus | null {
  const ev = asList(asDict(data).events).map(asDict).find((e) => str(e.id) === eventId);
  if (!ev) return null;
  const comp = asDict(asList(ev.competitions)[0]);
  const sides = asList(comp.competitors).map(asDict);
  const home = sides.find((s) => s.homeAway === "home");
  const away = sides.find((s) => s.homeAway === "away");
  if (!home || !away) return null;
  const st = asDict(comp.status);
  const type = asDict(st.type);
  const raw = str(type.state);
  const state: LiveSnap["state"] = raw === "in" || raw === "post" ? raw : "pre";
  return {
    state,
    clock: state === "in" ? str(st.displayClock) : null,
    detail: str(type.shortDetail) || str(type.detail) || "",
    period: num(st.period),
    awayScore: str(away.score),
    homeScore: str(home.score),
  };
}

/**
 * ESPN's scoreboard and game summary update on different timers, and either one can be
 * a few plays behind. Keep whichever source is further along in the game.
 */
export function freshestStatus(snap: LiveSnap, board: LiveStatus | null): LiveSnap {
  if (!board) return snap;
  const own: LiveStatus = {
    state: snap.state,
    clock: snap.clock,
    detail: snap.detail,
    period: snap.period,
    awayScore: snap.awayScore,
    homeScore: snap.homeScore,
  };
  if (compareProgress(board, own) < 0) return snap;
  return { ...snap, ...board };
}

/** True when `next` is earlier in the game than `prev` (an older copy came back). */
export function isBehind(next: LiveStatus, prev: LiveStatus | null): boolean {
  if (!prev) return false;
  return compareProgress(next, prev) < 0;
}

/** Yards to the end zone for the offense, from "DAL 34" and the offense's abbreviation. */
export function yardsFromSpot(spot: string | null, offenseAbbr: string | null): number | null {
  if (!spot) return null;
  const t = spot.trim();
  if (/^50$/.test(t)) return 50;
  const m = /^([A-Za-z&.'-]{2,8})\s+(\d{1,2})$/.exec(t);
  if (!m) return null;
  const yl = Number(m[2]);
  if (yl === 50) return 50;
  if (!offenseAbbr) return null;
  return abbrKey(m[1]) === abbrKey(offenseAbbr) ? 100 - yl : yl;
}

/** ESPN mixes some abbreviations between feeds (JAX/JAC, WSH/WAS, LAR/LA). */
const ABBR_ALIAS: Record<string, string> = { JAC: "JAX", WAS: "WSH", LA: "LAR", ARZ: "ARI", HST: "HOU", BLT: "BAL", CLV: "CLE" };
export function abbrKey(a: string): string {
  const u = a.trim().toUpperCase();
  return ABBR_ALIAS[u] ?? u;
}

/** Football down and distance from the scoreboard, when ESPN has a live snap posted. */
export function situationFromScoreboard(data: unknown, eventId: string, snap: Pick<LiveSnap, "awayId" | "homeId" | "awayAbbr" | "homeAbbr">): LiveSituation | null {
  const ev = asList(asDict(data).events).map(asDict).find((e) => str(e.id) === eventId);
  if (!ev) return null;
  const sit = asDict(asDict(asList(ev.competitions)[0]).situation);
  const down = num(sit.down);
  const teamId = str(sit.possession);
  if (down === null || down < 1 || !teamId) return null;
  const abbr = teamId === snap.homeId ? snap.homeAbbr : teamId === snap.awayId ? snap.awayAbbr : null;
  const spot = str(sit.possessionText);
  return {
    down,
    distance: num(sit.distance),
    yardsToEndzone: yardsFromSpot(spot, abbr),
    text: str(sit.downDistanceText),
    short: str(sit.shortDownDistanceText),
    spot,
    teamId,
    redZone: sit.isRedZone === true,
    source: "scoreboard",
  };
}

/**
 * Baseball: singles, doubles, triples and total bases per batter from ESPN's play feed (batter id on each play).
 * Written into the box only when the counts add up to the box score's own hits and home runs, so a gap in the
 * feed never turns into a wrong number.
 */
export function addHitTypes(rawPlays: unknown[], boxes: LiveBox[]): void {
  const counts = new Map<string, { s: number; d: number; t: number; hr: number }>();
  const seen = new Set<string>();
  for (const raw of rawPlays) {
    const r = asDict(raw);
    const text = str(r.text) || "";
    const kind = text.match(/\b(singled|doubled|tripled|homered|grand slam|inside-the-park home run)\b/i)?.[1]?.toLowerCase();
    if (!kind) continue;
    const id = str(r.id) || text;
    if (seen.has(id)) continue;
    seen.add(id);
    const batter = asList(r.participants).map(asDict).find((x) => x.type === "batter");
    const bid = str(asDict(batter?.athlete).id);
    if (!bid) continue;
    const c = counts.get(bid) ?? { s: 0, d: 0, t: 0, hr: 0 };
    if (kind === "singled") c.s++;
    else if (kind === "doubled") c.d++;
    else if (kind === "tripled") c.t++;
    else c.hr++;
    counts.set(bid, c);
  }
  for (const b of boxes)
    for (const p of b.players) {
      if (!("atBats" in p.statMap) || p.statMap.hits == null) continue;
      const lead = (v: string | undefined) => Number((v ?? "").trim().match(/^\d+/)?.[0] ?? NaN);
      const hits = lead(p.statMap.H ?? p.statMap.hits);
      const hr = lead(p.statMap.HR ?? p.statMap.homeRuns ?? "0");
      const c = counts.get(p.id) ?? { s: 0, d: 0, t: 0, hr: 0 };
      if (!Number.isFinite(hits) || c.s + c.d + c.t + c.hr !== hits || c.hr !== hr) continue;
      p.statMap["c:singles"] = String(c.s);
      p.statMap["c:doubles"] = String(c.d);
      p.statMap["c:triples"] = String(c.t);
      p.statMap["c:totalBases"] = String(c.s + 2 * c.d + 3 * c.t + 4 * c.hr);
    }
}
