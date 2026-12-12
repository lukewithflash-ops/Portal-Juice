/**
 * Owner daily pick (display name below is the ONE place to rename it).
 * Two slots a day: "vip" (VIP-only) and "free" (everyone). Posted only by owner accounts,
 * built from the real DraftKings number ESPN carries for the game. Graded on the ESPN final.
 */
import type { Game } from "@/lib/slate";

/** Rename the feature here. */
export const DAILY_PICK_NAME = "Bettor's Choice";

export type OwnerSlot = "vip" | "free";
export type OwnerMarket = "spread" | "total" | "ml" | "prop";
export type OwnerPick = {
  slot: OwnerSlot;
  date: string;
  league: string;
  gameId: string;
  label: string;
  awayAbbr: string;
  homeAbbr: string;
  start: string;
  market: OwnerMarket;
  /** Team abbr for spread/ml, "Over"/"Under" for totals and player props. */
  side: string;
  /** Player props only: the posted ESPN prop this pick was built from. */
  athleteId?: string;
  athleteName?: string;
  team?: string;
  /** Stat key (STAT_OPTIONS) and its label, e.g. "pts" / "Points". */
  stat?: string;
  statLabel?: string;
  line: number | null;
  odds: string | null;
  provider: string;
  note: string;
  postedAt: string;
  /** "assistant for owner" when posted via the owner-agent secret path. */
  postedBy?: string;
  result: "hit" | "miss" | "push" | null;
  final: string | null;
};

const num = (s: string | null | undefined) => {
  const n = s == null ? NaN : Number(String(s).replace(/^\+/, ""));
  return Number.isFinite(n) ? n : null;
};

export function isDraftKings(provider: string | null | undefined) {
  return /draft\s*kings/i.test(provider ?? "");
}

/** Build a pick from the game's real DraftKings price. Returns an error string if the number is not there. */
export function buildOwnerPick(g: Game, slot: OwnerSlot, market: OwnerMarket, side: string, note: string, date: string, now = new Date()): OwnerPick | string {
  const p = g.price;
  if (g.state !== "pre") return "That game has started.";
  const st = Date.parse(g.start);
  if (!Number.isFinite(st) || now.getTime() >= st) return "That game has started.";
  if (!p || !isDraftKings(p.provider)) return "No DraftKings number for this game yet.";
  const home = side === g.home.abbr, away = side === g.away.abbr;
  let line: number | null = null, odds: string | null = null;
  if (market === "total") {
    if (side !== "Over" && side !== "Under") return "Pick Over or Under.";
    line = p.total; odds = side === "Over" ? p.overJuice : p.underJuice;
    if (line === null) return "No DraftKings total posted.";
  } else {
    if (!home && !away) return "Pick a team in this game.";
    if (market === "spread") {
      line = num(home ? p.homeSpread : p.awaySpread) ?? (p.spreadHome === null ? null : home ? p.spreadHome : -p.spreadHome);
      odds = home ? p.homeSpreadJuice : p.awaySpreadJuice;
      if (line === null) return "No DraftKings spread posted.";
    } else {
      odds = home ? p.homeMl : p.awayMl;
      if (!odds) return "No DraftKings moneyline posted.";
    }
  }
  return {
    slot, date, league: g.league, gameId: g.id, label: `${g.away.abbr} @ ${g.home.abbr}`, awayAbbr: g.away.abbr, homeAbbr: g.home.abbr,
    start: g.start, market, side, line, odds: odds ?? null, provider: "DraftKings", note: note.trim().slice(0, 200), postedAt: now.toISOString(), result: null, final: null,
  };
}

export type OwnerPropInput = { athleteId: string; name: string; team: string; stat: string; statLabel: string; line: number; provider: string | null };

/** Build a player-prop pick from a prop the game actually has posted (ESPN prop feed). No price is invented: odds stay null. */
export function buildOwnerPropPick(g: Game, slot: OwnerSlot, prop: OwnerPropInput, side: string, note: string, date: string, now = new Date()): OwnerPick | string {
  if (g.state !== "pre") return "That game has started.";
  const st = Date.parse(g.start);
  if (!Number.isFinite(st) || now.getTime() >= st) return "That game has started.";
  if (side !== "Over" && side !== "Under") return "Pick Over or Under.";
  if (!(prop.line > 0)) return "No posted line for that prop.";
  return {
    slot, date, league: g.league, gameId: g.id, label: `${g.away.abbr} @ ${g.home.abbr}`, awayAbbr: g.away.abbr, homeAbbr: g.home.abbr,
    start: g.start, market: "prop", side, line: prop.line, odds: null, provider: prop.provider || "ESPN", note: note.trim().slice(0, 200), postedAt: now.toISOString(), result: null, final: null,
    athleteId: prop.athleteId, athleteName: prop.name, team: prop.team, stat: prop.stat, statLabel: prop.statLabel,
  };
}

export function gradeOwnerPick(p: Pick<OwnerPick, "market" | "side" | "line" | "homeAbbr">, away: number | null, home: number | null): OwnerPick["result"] {
  if (away === null || home === null || !Number.isFinite(away) || !Number.isFinite(home)) return null;
  if (p.market === "total") {
    const t = away + home;
    if (t === p.line) return "push";
    return (p.side === "Over") === t > (p.line ?? 0) ? "hit" : "miss";
  }
  const margin = p.side === p.homeAbbr ? home - away : away - home;
  const c = margin + (p.market === "spread" ? (p.line ?? 0) : 0);
  if (c === 0) return "push";
  return c > 0 ? "hit" : "miss";
}

export type OwnerRecord = { w: number; l: number; p: number; rate: number | null; streak: string | null };

/** Picks in any order; streak counts from the most recent graded W/L (pushes skipped). */
export function ownerRecord(picks: (Pick<OwnerPick, "date" | "result"> & { postedAt?: string })[]): OwnerRecord {
  const g = picks.filter((x) => x.result).sort((a, b) => {
    const d = b.date.localeCompare(a.date);
    if (d) return d;
    return String(b.postedAt ?? "").localeCompare(String(a.postedAt ?? ""));
  });
  const w = g.filter((x) => x.result === "hit").length, l = g.filter((x) => x.result === "miss").length, p = g.length - w - l;
  const wl = g.filter((x) => x.result !== "push");
  let n = 0;
  while (n < wl.length && wl[n].result === wl[0].result) n++;
  return { w, l, p, rate: w + l ? Math.round((w / (w + l)) * 1000) / 10 : null, streak: n ? `${wl[0].result === "hit" ? "W" : "L"}${n}` : null };
}

export function ownerPickText(p: Pick<OwnerPick, "market" | "side" | "line"> & { athleteName?: string; statLabel?: string }): string {
  if (p.market === "prop") return `${p.athleteName ?? "Player"} ${p.side} ${p.line ?? 0} ${p.statLabel ?? ""}`.trim();
  if (p.market === "ml") return `${p.side} ML`;
  const l = p.line ?? 0;
  return p.market === "total" ? `${p.side} ${l}` : `${p.side} ${l > 0 ? "+" : ""}${l}`;
}


/** Stable identity so a second post of the same side replaces that pick, not the whole day. */
export function ownerPickKey(p: Pick<OwnerPick, "gameId" | "market" | "side"> & { athleteId?: string; stat?: string }): string {
  if (p.market === "prop") return `${p.gameId}:prop:${p.athleteId ?? ""}:${p.stat ?? ""}`;
  return `${p.gameId}:${p.market}:${p.side}`;
}

/** Read a day's Redis value: a single pick (legacy) or an array of picks. */
export function parseOwnerDay(raw: string | null | undefined): OwnerPick[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw) as unknown;
    if (Array.isArray(v)) return v.filter(isOwnerPickShape);
    if (isOwnerPickShape(v)) return [v];
  } catch {
    /* skip */
  }
  return [];
}

function isOwnerPickShape(v: unknown): v is OwnerPick {
  if (!v || typeof v !== "object") return false;
  const p = v as Partial<OwnerPick>;
  return typeof p.gameId === "string" && typeof p.date === "string" && typeof p.market === "string" && typeof p.side === "string";
}

export function mergeOwnerDay(existing: OwnerPick[], next: OwnerPick): { picks: OwnerPick[]; replaced: boolean; locked: boolean } {
  const key = ownerPickKey(next);
  const i = existing.findIndex((p) => ownerPickKey(p) === key);
  if (i >= 0) {
    const cur = existing[i];
    if (Date.parse(cur.start) <= Date.now()) return { picks: existing, replaced: false, locked: true };
    const picks = existing.slice();
    picks[i] = next;
    return { picks, replaced: true, locked: false };
  }
  return { picks: [...existing, next], replaced: false, locked: false };
}
