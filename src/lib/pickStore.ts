"use client";

import { type Pick, type PickStatus } from "./types";
import { haptic } from "./native";
import { resolveMarketForLeague } from "./slipImport";
import { copyDupes } from "./copyGuard";
import { coercePick } from "./pickParse";

/** Device-only log. Nothing leaves the browser. */
export const STORAGE_KEY = "portal-juice:log:v1";
const EMPTY: Pick[] = [];
const STATUSES: PickStatus[] = ["open", "win", "loss", "push"];

let cacheRaw: string | null = null;
let cache: Pick[] = EMPTY;
const listeners = new Set<() => void>();

/** Open legs re-read the printed stat in the game's league, so a "TB" team tag is not kept as MLB total bases. */
export function reResolve(p: Pick): Pick {
  if (!p || p.status !== "open") return p;
  const now = resolveMarketForLeague(p.market ?? "", p.league, p.marketRaw);
  if (!now || now === (p.market ?? "")) return p;
  return { ...p, market: now };
}

function parse(raw: string | null): Pick[] {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw);
    if (!Array.isArray(v)) return EMPTY;
    return v.map((row) => {
      const p = coercePick(row);
      return p ? reResolve(p) : null;
    }).filter((p): p is Pick => !!p);
  } catch {
    return EMPTY;
  }
}

export function getPicks(): Pick[] {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw !== cacheRaw) {
    cacheRaw = raw;
    cache = parse(raw);
  }
  return cache;
}

export const getServerPicks = () => EMPTY;

export function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function write(next: Pick[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  cacheRaw = window.localStorage.getItem(STORAGE_KEY);
  cache = next;
  listeners.forEach((l) => l());
}

/** Persist in-memory repairs (league-aware market, plus-line fixes) so the next sync gets them. */
export function flushRepairs(next: Pick[]): boolean {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return false;
  let stored: unknown;
  try { stored = JSON.parse(raw); } catch { return false; }
  if (!Array.isArray(stored)) return false;
  const prev = new Map((stored as { id?: string; market?: string; plus?: boolean; line?: number }[]).map((r) => [r.id, r]));
  const dirty = next.some((p) => {
    const s0 = prev.get(p.id);
    return !s0 || s0.market !== p.market || s0.plus !== p.plus || s0.line !== p.line;
  });
  if (!dirty) return false;
  write(next);
  return true;
}

/** Save one or more picks to the device Log (Live reads the same list). */
export function addPicks(ps: Pick[]): { saved: Pick[]; failed: number } {
  const saved: Pick[] = [];
  for (const p of ps) {
    const c = coercePick(p);
    if (c) saved.push(reResolve(c));
  }
  if (saved.length) {
    write([...saved, ...getPicks()]);
    haptic("success");
  }
  return { saved, failed: ps.length - saved.length };
}
export function addPick(p: Pick) {
  addPicks([p]);
}
export function setStatus(id: string, status: PickStatus) {
  write(getPicks().map((p) => (p.id === id ? { ...p, status } : p)));
}
export function removePick(id: string) {
  write(getPicks().filter((p) => p.id !== id));
}
/** Apply server grades to still-open picks only. */
export function applyGrades(grades: Record<string, PickStatus>) {
  const ids = Object.keys(grades);
  if (!ids.length) return;
  const before = getPicks();
  if (before.some((p) => p.status === "open" && grades[p.id] === "win")) haptic("success");
  write(getPicks().map((p) => (p.status === "open" && grades[p.id] && STATUSES.includes(grades[p.id]) ? { ...p, status: grades[p.id] } : p)));
}

/** Reset: empties the log (every derived tally, streak and summary reads from it, so they clear too). */
export function clearPicks() {
  write([]);
}

/** Edit: replace the given picks (same ids), add new legs, drop removed ones, in one write. */
export function replacePicks(next: Pick[], removeIds: string[] = []) {
  const byId = new Map(next.map((p) => [p.id, p]));
  const drop = new Set(removeIds);
  const kept = getPicks().filter((p) => !drop.has(p.id)).map((p) => byId.get(p.id) ?? p);
  const added = next.filter((p) => !getPicks().some((x) => x.id === p.id));
  write([...added, ...kept]);
}
export function removePicks(ids: string[]) {
  const drop = new Set(ids);
  write(getPicks().filter((p) => !drop.has(p.id)));
}
/** Undo a delete: put the same picks back (same ids). */
export function restorePicks(ps: Pick[]) {
  const have = new Set(getPicks().map((p) => p.id));
  write([...ps.filter((p) => !have.has(p.id)), ...getPicks()].sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1)));
}

/** One-time cleanup: drop exact duplicate copies made by a double "Tail" within 2 min. Returns how many legs were removed. */
export function dedupeCopies(): number {
  const ids = copyDupes(getPicks());
  if (ids.length) removePicks(ids);
  return ids.length;
}
