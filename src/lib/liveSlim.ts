/**
 * A lighter live snapshot for the hub and My Live: score, clock, situation, box scores and recent plays.
 * Drops shot maps, the full win-chance line, subs and pitch maps. Pure.
 */
import type { LiveSnap } from "@/lib/live";

const FOOTBALL = new Set(["nfl", "ncaaf"]);
/** Plays kept for non-football games. Enough for alerts and the feed between 2.5s pulls. */
export const SLIM_PLAYS = 40;
export const BATCH_MAX = 16;

export function slimSnap(league: string, snap: LiveSnap): LiveSnap {
  const live = snap.drives.find((d) => d.live);
  const last = snap.drives[snap.drives.length - 1];
  return {
    ...snap,
    // Football keeps every play: the longest-pass prop reads them.
    plays: FOOTBALL.has(league) ? snap.plays : snap.plays.slice(-SLIM_PLAYS),
    drives: live ? [live] : last ? [last] : [],
    win: snap.win.length ? [snap.win[snap.win.length - 1]] : [],
    winIds: undefined,
    winMarks: undefined,
    shots: undefined,
    keyPlays: undefined,
    subLog: undefined,
    subs: snap.subs ? snap.subs.slice(-8) : undefined,
    atBat: snap.atBat ? { ...snap.atBat, pitches: [] } : snap.atBat,
  };
}

/** "nfl:401,nba:402" → [{league, id}], deduped, valid ids only, capped. */
export function parseBatch(raw: string | null): { league: string; id: string }[] {
  const out: { league: string; id: string }[] = [];
  for (const part of (raw ?? "").split(",")) {
    const m = /^([a-z0-9.-]{2,24}):(\d{1,14})$/i.exec(part.trim());
    if (!m) continue;
    const league = m[1].toLowerCase();
    if (out.some((t) => t.league === league && t.id === m[2])) continue;
    out.push({ league, id: m[2] });
    if (out.length >= BATCH_MAX) break;
  }
  return out;
}

/**
 * Fold a slim poll into the full snapshot the client already holds: newer plays append by id, everything
 * the slim copy dropped (older plays, drives, the win line, shot maps) is kept from before. Pure.
 */
export function mergeSlim(prev: LiveSnap, slim: LiveSnap): LiveSnap {
  const have = new Set(prev.plays.map((p) => p.id));
  const add = slim.plays.filter((p) => !have.has(p.id));
  const plays = add.length ? [...prev.plays, ...add] : prev.plays;
  const drives = slim.drives.length ? [...prev.drives.filter((d) => !slim.drives.some((s) => s.id === d.id)), ...slim.drives] : prev.drives;
  const lastWin = slim.win[slim.win.length - 1];
  const win = lastWin !== undefined && prev.win[prev.win.length - 1] !== lastWin ? [...prev.win, lastWin] : prev.win;
  return { ...prev, ...slim, plays, drives, win, winIds: prev.winIds, winMarks: prev.winMarks, shots: prev.shots, keyPlays: prev.keyPlays, subLog: prev.subLog, atBat: slim.atBat ?? prev.atBat };
}
