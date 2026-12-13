/**
 * Live court "never dead" helpers: breaks, lull ticker facts, pace, mini-game picks. Pure, no React, no network.
 * Every number comes from the ESPN play-by-play / box score already in the snapshot. Nothing is made up.
 */
import type { LiveBox, LivePlay, LivePlayer, LiveSnap } from "@/lib/live";

export type BreakKind = "timeout" | "period" | "half";

/** A stoppage ESPN wrote into the play-by-play: a timeout, the end of a quarter/period, or halftime. */
export function breakKind(p: { text: string; typeText?: string } | null | undefined): BreakKind | null {
  if (!p) return null;
  const t = ((p.typeText ?? "") + " " + p.text).toLowerCase();
  if (/halftime|end of (the )?(1st|first) half/.test(t)) return "half";
  if (/\bend of (the )?(\d(st|nd|rd|th)|first|second|third|fourth)?\s*(quarter|period|half|overtime|ot)\b|\bend period\b|\bend of period\b/.test(t)) return "period";
  if (/time ?out/.test(t)) return "timeout";
  return null;
}

/** The game is stopped right now: the newest play is a break. */
export function currentBreak(plays: LivePlay[]): BreakKind | null {
  return breakKind(plays[plays.length - 1]);
}

export type ShotType = "2PT" | "3PT" | "FT";
export function shotType(p: { text: string; points: number }): ShotType {
  if (/free throw/i.test(p.text)) return "FT";
  if (p.points >= 3 || /three point|3-pt|3pt/i.test(p.text)) return "3PT";
  return "2PT";
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\b(jr|sr|ii|iii|iv)\b\.?/g, "").replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();
/** Same player? Full name match, else same last name and same first initial. */
export function sameName(a: string, b: string): boolean {
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const xa = x.split(" "), ya = y.split(" ");
  return xa[xa.length - 1] === ya[ya.length - 1] && xa[0][0] === ya[0][0];
}

/** Who scored a scoring play: the name ESPN's text starts with ("Jayson Tatum makes ..."). */
export function scorerOf(text: string): string | null {
  const m = text.trim().match(/^([A-Z][A-Za-z'’.\-]*(?:\s[A-Z][A-Za-z'’.\-]+){0,3}?)\s+(?:makes|made|dunks|layup|hits|scores|tip|alley|driving|running|turnaround|pullup|step|jump|free throw|\d)/);
  if (!m) return null;
  if (/^(End|Start|Timeout|Official|Jump|Team)\b/.test(m[1])) return null;
  return m[1].trim();
}

export type MiniPick =
  | { kind: "player"; id: string; name: string; teamId: string | null; anchorId: string }
  | { kind: "shot"; shot: ShotType; anchorId: string };
export type MiniResult = { hit: boolean; scorer: string | null; shot: ShotType; playId: string };

/** Resolve a pick on the first real scoring play after the play it was made on. Null while still waiting. */
export function resolvePick(pick: MiniPick, plays: LivePlay[]): MiniResult | null {
  const at = plays.findIndex((p) => p.id === pick.anchorId);
  if (at < 0) return null;
  const next = plays.slice(at + 1).find((p) => p.scoring && p.points > 0);
  if (!next) return null;
  const scorer = scorerOf(next.text);
  const shot = shotType(next);
  if (pick.kind === "player" && !scorer) {
    // ESPN hasn't named the scorer yet. The other team scoring is a clear miss; otherwise wait for the name.
    if (pick.teamId && next.teamId && next.teamId !== pick.teamId) return { hit: false, scorer: null, shot, playId: next.id };
    return null;
  }
  const hit = pick.kind === "player" ? !!scorer && sameName(scorer, pick.name) : pick.shot === shot;
  return { hit, scorer, shot, playId: next.id };
}

/** Players on the floor for a team: ESPN's on-court flag, else starters. */
export function floorPlayers(box: LiveBox | undefined): LivePlayer[] {
  if (!box) return [];
  const on = box.players.filter((p) => p.active === true);
  return (on.length >= 5 ? on : box.players.filter((p) => p.starter)).slice(0, 5);
}
const statNum = (p: LivePlayer, ...keys: string[]): number => {
  for (const k of keys) {
    const v = p.statMap?.[k];
    if (v != null && v !== "") {
      const n = Number(String(v).split(/[-/]/)[0]);
      if (Number.isFinite(n)) return n;
    }
  }
  return 0;
};

/** Mini-game choices: the top two scorers on the floor for each side (real box points). */
export function pickChoices(snap: LiveSnap): { id: string; name: string; jersey: string | null; teamId: string; abbr: string }[] {
  const out: { id: string; name: string; jersey: string | null; teamId: string; abbr: string }[] = [];
  for (const [abbr, teamId] of [[snap.awayAbbr, snap.awayId], [snap.homeAbbr, snap.homeId]] as const) {
    const five = floorPlayers(snap.boxes.find((b) => b.abbr === abbr));
    five
      .map((p) => ({ p, pts: statNum(p, "points", "PTS") }))
      .sort((a, b) => b.pts - a.pts)
      .slice(0, 2)
      .forEach(({ p }) => out.push({ id: p.id, name: p.name, jersey: p.jersey ?? null, teamId, abbr }));
  }
  return out;
}

/** Scoring run from posted scores: points one side scored since the other last scored. */
export function scoringRun(plays: LivePlay[], homeId: string): { side: "home" | "away"; pts: number } | null {
  const scored = plays.filter((p) => p.scoring && p.awayScore !== null && p.homeScore !== null);
  if (scored.length < 2) return null;
  const sideOf = (i: number): "home" | "away" => {
    const p = scored[i];
    const prev = i > 0 ? scored[i - 1] : null;
    if (!prev) return p.teamId === homeId ? "home" : "away";
    return (p.homeScore ?? 0) > (prev.homeScore ?? 0) ? "home" : "away";
  };
  const side = sideOf(scored.length - 1);
  let start = scored.length - 1;
  while (start > 0 && sideOf(start - 1) === side) start--;
  if (start === 0) return null;
  const base = scored[start - 1];
  const end = scored[scored.length - 1];
  const pts = side === "home" ? (end.homeScore ?? 0) - (base.homeScore ?? 0) : (end.awayScore ?? 0) - (base.awayScore ?? 0);
  return pts > 0 ? { side, pts } : null;
}

/** Team field goals from the box score ("4-11" cells summed). Null when ESPN hasn't posted them. */
export function teamShooting(box: LiveBox | undefined): { made: number; att: number } | null {
  if (!box) return null;
  let made = 0, att = 0, seen = false;
  for (const p of box.players) {
    const cell = p.statMap?.["fieldGoalsMade-fieldGoalsAttempted"] ?? p.statMap?.["FG"];
    const m = cell ? String(cell).match(/^(\d+)\s*-\s*(\d+)$/) : null;
    if (!m) continue;
    seen = true;
    made += Number(m[1]);
    att += Number(m[2]);
  }
  return seen && att > 0 ? { made, att } : null;
}

const FOUL_OUT: Record<string, number> = { nba: 6, wnba: 6, ncaam: 5, ncaaw: 5 };
/** Foul trouble: 2+ fouls in the first half, (foul-out − 2)+ in the second half. Worst first. */
export function foulTrouble(snap: LiveSnap, league: string): { name: string; abbr: string; fouls: number }[] {
  const half = halfOf(league, snap.period);
  const limit = half === 1 ? 2 : (FOUL_OUT[league] ?? 6) - 2;
  const out: { name: string; abbr: string; fouls: number }[] = [];
  for (const b of snap.boxes) for (const p of b.players) {
    const f = statNum(p, "fouls", "PF");
    if (f >= limit && !p.ejected) out.push({ name: p.name, abbr: b.abbr, fouls: f });
  }
  return out.sort((a, b) => b.fouls - a.fouls);
}

function halfOf(league: string, period: number | null): 1 | 2 {
  if (period == null) return 1;
  if (league === "ncaam") return period <= 1 ? 1 : 2;
  return period <= 2 ? 1 : 2;
}

const PERIOD_MIN: Record<string, { n: number; min: number }> = { nba: { n: 4, min: 12 }, wnba: { n: 4, min: 10 }, ncaaw: { n: 4, min: 10 }, ncaam: { n: 2, min: 20 } };
export function gameMinutes(league: string): number {
  const g = PERIOD_MIN[league] ?? PERIOD_MIN.nba;
  return g.n * g.min;
}
/** Minutes played so far from period + clock left in it ("5:32"). Overtime periods are 5 minutes. */
export function elapsedMinutes(league: string, period: number | null, clock: string | null): number | null {
  if (period == null || period < 1) return null;
  const g = PERIOD_MIN[league] ?? PERIOD_MIN.nba;
  const m = (clock ?? "").match(/^(\d{1,2}):(\d{2})(?:\.\d+)?$/) ?? (clock ?? "").match(/^()(\d{1,2})\.\d+$/);
  const left = m ? Number(m[1] || 0) + Number(m[2]) / 60 : null;
  if (left === null) return null;
  const len = period <= g.n ? g.min : 5;
  const before = period <= g.n ? (period - 1) * g.min : g.n * g.min + (period - g.n - 1) * 5;
  return Math.max(0, before + Math.max(0, len - left));
}
/** Straight-line full-game pace. Hidden until enough of the game has run (no "pace 400" off a first-minute bucket). */
export function livePace(value: number | null, elapsed: number | null, league: string): number | null {
  if (value == null || elapsed == null) return null;
  const total = gameMinutes(league);
  if (elapsed < Math.max(6, total * 0.12) || elapsed >= total) return null;
  return Math.round((value / elapsed) * total * 10) / 10;
}

/** Win-chance swing over the last few ESPN points (home %). */
export function winSwing(win: number[], back = 8): { side: "home" | "away"; delta: number; now: number } | null {
  if (win.length < 2) return null;
  const now = win[win.length - 1];
  const then = win[Math.max(0, win.length - 1 - back)];
  const d = now - then;
  if (Math.abs(d) < 3) return null;
  return { side: d > 0 ? "home" : "away", delta: Math.round(Math.abs(d)), now };
}

export type TickerItem = { key: string; icon: string; text: string; webOnly?: boolean };
/** Lull ticker: real facts only. Items with no data are left out. */
export function tickerItems(snap: LiveSnap, league: string): TickerItem[] {
  const out: TickerItem[] = [];
  const run = scoringRun(snap.plays, snap.homeId);
  if (run && run.pts >= 4) out.push({ key: "run", icon: "🔥", text: (run.side === "home" ? snap.homeAbbr : snap.awayAbbr) + " on a " + run.pts + "–0 run" });
  const a = teamShooting(snap.boxes.find((b) => b.abbr === snap.awayAbbr));
  const h = teamShooting(snap.boxes.find((b) => b.abbr === snap.homeAbbr));
  if (a && h) out.push({ key: "fg", icon: "🎯", text: snap.awayAbbr + " " + a.made + "/" + a.att + " FG · " + snap.homeAbbr + " " + h.made + "/" + h.att + " FG" });
  const fouls = foulTrouble(snap, league).slice(0, 2);
  if (fouls.length) out.push({ key: "fouls", icon: "⚠️", text: "Foul trouble: " + fouls.map((f) => lastOf(f.name) + " (" + f.abbr + ") " + f.fouls + " PF").join(" · ") });
  const sw = winSwing(snap.win);
  if (sw) out.push({ key: "win", icon: "📈", text: (sw.side === "home" ? snap.homeAbbr : snap.awayAbbr) + " win chance +" + sw.delta + " lately · " + Math.round(sw.side === "home" ? sw.now : 100 - sw.now) + "%" });
  if (snap.spreadHome != null && snap.spreadOpen != null && Math.abs(snap.spreadHome - snap.spreadOpen) >= 0.5) {
    const f = (n: number) => (n > 0 ? "+" : "") + n;
    out.push({ key: "line", icon: "📊", text: snap.homeAbbr + " line " + f(snap.spreadOpen) + " → " + f(snap.spreadHome), webOnly: true });
  }
  return out;
}
const lastOf = (n: string) => n.trim().split(/\s+/).slice(-1)[0];


/* ---------------- Live-court play choreography ----------------
 * Between ESPN plays the floor runs real half-court sets (illustrative, not tracking): high pick-and-roll,
 * drive-and-kick, pin-down, horns split-cut, and a transition push when possession flips. Pure + deterministic:
 * the same seed (newest ESPN play id) and beat always give the same frame. Court units are ESPN feet, rim at (25, 5.25).
 * Offense roles: 0 PG, 1 left wing, 2 right wing, 3 PF, 4 C. Defender i guards offense role i. */
export type Pt = [number, number];
export type SetKind = "transition" | "pnr" | "drive" | "pindown" | "horns";
export type PassKind = "entry" | "kick" | "roller" | "swing" | "handoff" | "backdoor" | "catch" | "reset";
export const BEAT_MS = 1100;
export const RIM: Pt = [25, 5.25];
export const COURT_X: [number, number] = [2, 48];
export const COURT_Y: [number, number] = [2, 45];

type Beat = { o: Pt[]; h: number; cue: string; pass?: PassKind; drib?: boolean; screen?: { by: number; on: number }; drive?: number; help?: number[]; closeout?: number; trail?: number; hedge?: number };

export const SET_NAMES: Record<SetKind, string> = { transition: "Fast break", pnr: "High pick-and-roll", drive: "Drive-and-kick", pindown: "Pin-down screen", horns: "Horns split-cut" };
const HALF_ORDER: SetKind[] = ["pnr", "drive", "pindown", "horns"];

const TRANSITION: Beat[] = [
  { o: [[25, 44], [10, 41], [40, 41], [31, 45], [19, 45]], h: 0, drib: true, cue: "Push it up the floor" },
  { o: [[25, 37], [6, 31], [44, 31], [30, 41], [21, 40]], h: 0, drib: true, cue: "Wings fill the lanes" },
  { o: [[25, 32], [6, 21], [44, 21], [30, 34], [24, 31]], h: 0, drib: true, cue: "Big trails the play" },
  { o: [[25, 30], [8, 20], [42, 20], [5, 8], [31, 9]], h: 0, drib: true, cue: "Into the half-court set" },
];

function setBeats(kind: SetKind, v: 0 | 1): Beat[] {
  switch (kind) {
    case "transition": return TRANSITION;
    case "pnr": return [
      { o: [[25, 32], [7, 19], [43, 19], [4, 6], [31, 9]], h: 0, drib: true, cue: "Handler brings it to the top" },
      { o: [[24, 30], [7, 19], [44, 14], [4, 6], [28, 25]], h: 0, drib: true, cue: "Big sprints up to screen" },
      { o: [[23.5, 29], [7, 19], [46, 7], [4, 6], [26.2, 27.2]], h: 0, drib: true, screen: { by: 4, on: 0 }, hedge: 4, cue: "Hard screen at the top" },
      { o: [[29, 23], [8, 22], [46, 7], [4, 6], [27, 19]], h: 0, drib: true, trail: 0, hedge: 4, cue: "Curls downhill, big rolls" },
      { o: [[31, 16], [8, 22], [46, 7], [5, 9], [25.5, 10]], h: 0, drib: true, drive: 0, help: [2], cue: "Turns the corner, help tags the roll" },
      v === 0
        ? { o: [[31, 16], [8, 22], [46, 8], [5, 9], [25, 8]], h: 4, pass: "roller", cue: "Hits the roller in the paint" }
        : { o: [[31, 16], [8, 22], [45, 8], [5, 9], [25, 9]], h: 2, pass: "kick", closeout: 2, cue: "Kick to the open corner" },
      v === 0
        ? { o: [[27, 27], [8, 21], [44, 12], [5, 12], [27, 9]], h: 0, pass: "reset", cue: "Big kicks it back out" }
        : { o: [[34, 25], [8, 21], [45, 8], [5, 12], [28, 10]], h: 0, pass: "swing", cue: "Swing off the closeout" },
      { o: [[25, 30], [8, 20], [42, 20], [4, 6], [31, 8]], h: 0, drib: true, cue: "Reset at the top" },
    ];
    case "drive": return [
      { o: [[25, 30], [8, 20], [42, 20], [4, 6], [31, 7]], h: 0, drib: true, cue: "Probing at the top" },
      { o: [[25, 29], [8, 20], [41, 21], [4, 6], [31, 7]], h: 2, pass: "swing", cue: "Swing to the wing" },
      { o: [[24, 28], [8, 20], [40, 20], [4, 6], [33, 6]], h: 2, drib: true, cue: "Wing sizes up the closeout" },
      { o: [[18, 27], [7, 17], [33, 13], [4, 6], [37, 6]], h: 2, drib: true, drive: 2, help: [1], cue: "Attacks the lane, help collapses" },
      { o: [[16, 27], [5, 15], [29, 10], [4, 6], [38, 6]], h: 1, pass: "kick", closeout: 1, cue: "Kick-out to the open shooter" },
      { o: [[22, 29], [5, 15], [30, 14], [4, 6], [35, 7]], h: 0, pass: "swing", cue: "Swing off the hard closeout" },
      { o: [[25, 30], [8, 20], [42, 20], [4, 6], [31, 7]], h: 0, drib: true, cue: "Reset at the top" },
    ];
    case "pindown": return [
      { o: [[33, 27], [21, 6], [46, 7], [15, 11], [31, 15]], h: 0, drib: true, cue: "Guard waits on the wing" },
      { o: [[33, 26], [20, 6.5], [46, 7], [17, 9], [31, 15]], h: 0, drib: true, screen: { by: 3, on: 1 }, hedge: 3, cue: "Big sets the pin-down" },
      { o: [[33, 26], [15, 15], [46, 7], [17, 10], [31, 15]], h: 0, drib: true, trail: 1, hedge: 3, cue: "Shooter curls off the screen" },
      { o: [[33, 26], [12, 24], [46, 7], [18, 12], [31, 15]], h: 1, pass: "catch", closeout: 1, cue: "Catch-and-shoot window" },
      { o: [[31, 23], [12, 24], [46, 7], [20, 7], [31, 14]], h: 1, closeout: 1, cue: "Defense closes out, screener slips" },
      { o: [[26, 29], [9, 20], [44, 12], [20, 7], [31, 10]], h: 0, pass: "reset", cue: "Ball back to the top" },
      { o: [[25, 30], [8, 20], [42, 20], [5, 8], [31, 8]], h: 0, drib: true, cue: "Reset at the top" },
    ];
    case "horns": return [
      { o: [[25, 31], [4, 6], [46, 6], [19, 19], [31, 19]], h: 0, drib: true, cue: "Horns: bigs at both elbows" },
      { o: [[25, 30], [4, 6], [46, 6], [19, 19], [31, 20]], h: 4, pass: "entry", cue: "Entry pass to the elbow" },
      { o: [[30, 23], [4, 6], [38, 15], [19, 19], [31, 20]], h: 4, cue: "Guards split off the post" },
      v === 0
        ? { o: [[33, 21], [4, 6], [28, 8], [19, 19], [31, 20]], h: 0, pass: "handoff", cue: "Handoff, wing cuts backdoor" }
        : { o: [[37, 25], [4, 6], [27, 8], [19, 19], [31, 20]], h: 2, pass: "backdoor", help: [1], drive: 2, cue: "Backdoor bounce pass" },
      v === 0
        ? { o: [[35, 16], [4, 7], [44, 9], [18, 14], [31, 21]], h: 0, drib: true, drive: 0, help: [2], cue: "Turns the corner off the handoff" }
        : { o: [[37, 25], [5, 9], [27, 8], [19, 19], [31, 20]], h: 1, pass: "kick", closeout: 1, cue: "Help comes, kick to the corner" },
      v === 0
        ? { o: [[35, 16], [4, 7], [44, 9], [18, 14], [31, 21]], h: 2, pass: "kick", closeout: 2, cue: "Kick-out to the corner" }
        : { o: [[30, 28], [8, 13], [30, 12], [19, 19], [31, 20]], h: 1, drib: true, cue: "Shooter rips past the closeout" },
      { o: [[26, 29], [7, 15], [42, 16], [19, 19], [31, 17]], h: 0, pass: "reset", cue: "Kick it back out, reset up top" },
    ];
  }
}

export type ChoreoFrame = {
  set: SetKind; name: string; beat: number; beats: number; cue: string; variant: 0 | 1;
  off: Pt[]; def: Pt[]; holder: number; ball: Pt; dribble: boolean;
  pass: { from: number; to: number; kind: PassKind; fromAt: Pt } | null;
  screen: { by: number; on: number; at: Pt } | null;
  drive: number | null; help: number[]; closeout: number | null; trail: number | null; hedge: number | null;
};

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
const len = (a: Pt) => Math.hypot(a[0], a[1]) || 1;
/** Step from a toward b by d feet (never past b). */
const toward = (a: Pt, b: Pt, d: number): Pt => { const v = sub(b, a); const l = len(v); const k = Math.min(d, l * 0.9) / l; return [a[0] + v[0] * k, a[1] + v[1] * k]; };
const mix = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Keep a spot on the floor. A short (wide) court squeezes the deep half-court into its height. */
export function clampSpot(p: Pt, maxY = COURT_Y[1]): Pt {
  let y = p[1];
  if (maxY < COURT_Y[1] && y > 26) y = 26 + ((y - 26) * (maxY - 26)) / (COURT_Y[1] - 26);
  return [Math.max(COURT_X[0], Math.min(COURT_X[1], p[0])), Math.max(COURT_Y[0], Math.min(maxY, y))];
}

/** Reactive defense: on-ball stays between the ball and the rim, fights over screens (contact / trail), the screener's man
 * hedges, weak-side help sags into the paint on a drive, and the shooter's man closes out hard on the catch. */
export function guardSpots(o: Pt[], b: Pick<Beat, "h" | "screen" | "drive" | "help" | "closeout" | "trail" | "hedge">): Pt[] {
  const ball = o[b.h];
  return o.map((m, i): Pt => {
    if (b.closeout === i) return toward(m, RIM, 1.2);
    if (b.help?.includes(i)) {
      const d = o[b.drive ?? b.h];
      const side = m[0] < d[0] ? -1 : 1;
      return [ (d[0] + RIM[0]) / 2 + side * 1.4, d[1] * 0.55 + RIM[1] * 0.45 + 1 ];
    }
    if (b.hedge === i) { const out = sub(ball, RIM); const l = len(out); return [ (m[0] + ball[0]) / 2 + (out[0] / l) * 0.9, (m[1] + ball[1]) / 2 + (out[1] / l) * 0.9 ]; }
    if (b.trail === i) { const away = sub(m, RIM); const l = len(away); return [m[0] + (away[0] / l) * 1.4, m[1] + (away[1] / l) * 1.4]; }
    if (b.screen && b.screen.on === i) return mix(toward(m, RIM, 2), o[b.screen.by], 0.35);
    if (i === b.h) return toward(m, RIM, 2.0);
    return mix(toward(m, RIM, 2.8), ball, 0.12);
  });
}

/** Frame of the choreography at a given beat after the hold on the newest ESPN play. flip = possession changed hands. */
export function choreoFrame(seed: string, tick: number, flip: boolean, maxY = COURT_Y[1]): ChoreoFrame {
  const h = hashStr(seed || "0");
  let t = Math.max(0, Math.floor(tick));
  let kind: SetKind, v: 0 | 1, beats: Beat[];
  if (flip && t < TRANSITION.length) { kind = "transition"; v = 0; beats = TRANSITION; }
  else {
    if (flip) t -= TRANSITION.length;
    let k = h % HALF_ORDER.length;
    v = ((h >>> 4) & 1) as 0 | 1;
    for (;;) {
      kind = HALF_ORDER[k % HALF_ORDER.length];
      beats = setBeats(kind, v);
      if (t < beats.length) break;
      t -= beats.length; k++; v = (v ^ 1) as 0 | 1;
    }
  }
  const b = beats[t];
  const prev = t > 0 ? beats[t - 1] : null;
  const off = b.o.map((p) => clampSpot(p, maxY));
  const def = guardSpots(off, b).map((p) => clampSpot(p, maxY));
  const handAt = off[b.h];
  const from = prev ? prev.h : 0;
  return {
    set: kind, name: SET_NAMES[kind], beat: t, beats: beats.length, cue: b.cue, variant: v,
    off, def, holder: b.h, ball: clampSpot([handAt[0] + 0.7, handAt[1] - 0.6], maxY), dribble: !!b.drib,
    pass: b.pass ? { from, to: b.h, kind: b.pass, fromAt: clampSpot(prev ? prev.o[from] : off[from], maxY) } : null,
    screen: b.screen ? { ...b.screen, at: off[b.screen.by] } : null,
    drive: b.drive ?? null, help: b.help ?? [], closeout: b.closeout ?? null, trail: b.trail ?? null, hedge: b.hedge ?? null,
  };
}

/** Which team has the ball after an ESPN play (team id), from the play's own text. */
export function possessionAfter(p: { text: string; typeText?: string; teamId: string | null; scoring: boolean; points: number }, homeId: string, awayId: string): string | null {
  if (!p.teamId) return null;
  const other = p.teamId === homeId ? awayId : homeId;
  const t = ((p.typeText ?? "") + " " + p.text).toLowerCase();
  if (/free throw/.test(t)) {
    const m = t.match(/(\d) of (\d)/);
    const last = !m || m[1] === m[2];
    return last && p.scoring ? other : p.teamId;
  }
  if (p.scoring && p.points > 0) return other;
  if (/defensive rebound/.test(t)) return p.teamId;
  if (/offensive rebound/.test(t)) return p.teamId;
  if (/turnover|bad pass|lost ball|traveling|offensive foul|out of bounds|shot clock|3 second|steals?\b/.test(t)) return other;
  if (/foul/.test(t)) return other;
  return p.teamId;
}

export type CrewPhase = { phase: "huddle" } | { phase: "hold" } | { phase: "play"; frame: ChoreoFrame };
/** What the floor shows: huddles on a break (always wins), the real play held for a few beats, then the choreography. */
export function crewPhase(i: { brk: BreakKind | null; tick: number; hold: number; seed: string; flip: boolean; maxY?: number }): CrewPhase {
  if (i.brk) return { phase: "huddle" };
  if (i.tick < i.hold) return { phase: "hold" };
  return { phase: "play", frame: choreoFrame(i.seed, i.tick - i.hold, i.flip, i.maxY) };
}

