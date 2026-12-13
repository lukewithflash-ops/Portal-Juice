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
