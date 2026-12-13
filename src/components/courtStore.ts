"use client";
/** Shared live-court state: your mini-game pick (drives the on-court spotlight), session coins/streak, FX and toasts. */
import { useSyncExternalStore } from "react";
import type { MiniPick, MiniResult } from "@/lib/courtAlive";

export type FxKind = "🔥" | "💀" | "🧱" | "💰";
export type CourtToast = { n: number; text: string; tone: "gold" | "red" | "cyan" | "green"; big?: boolean };
type State = { pick: MiniPick | null; result: (MiniResult & { n: number }) | null; coins: number; streak: number; fx: { n: number; kind: FxKind }[]; toasts: CourtToast[] };

const KEY = "pj-minigame";
let n = 0;
let state: State = { pick: null, result: null, coins: 0, streak: 0, fx: [], toasts: [] };
let loaded = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "{}");
    state = { ...state, coins: Number(v.coins) || 0, streak: Number(v.streak) || 0 };
  } catch {}
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ coins: state.coins, streak: state.streak }));
  } catch {}
}
function set(p: Partial<State>) {
  state = { ...state, ...p };
  emit();
}
export const court = {
  get: () => (load(), state),
  sub: (f: () => void) => (subs.add(f), () => subs.delete(f)),
  pick(p: MiniPick | null) {
    set({ pick: p, result: null });
  },
  fx(kind: FxKind) {
    const k = ++n;
    set({ fx: [...state.fx.slice(-6), { n: k, kind }] });
    setTimeout(() => set({ fx: state.fx.filter((x) => x.n !== k) }), 1900);
  },
  toast(text: string, tone: CourtToast["tone"], big = false, ms = 2400) {
    const k = ++n;
    set({ toasts: [...state.toasts.slice(-2), { n: k, text, tone, big }] });
    setTimeout(() => set({ toasts: state.toasts.filter((x) => x.n !== k) }), ms);
  },
  resolve(r: MiniResult) {
    const k = ++n;
    const p = state.pick;
    if (r.hit) {
      set({ result: { ...r, n: k }, coins: state.coins + 25, streak: state.streak + 1 });
      save();
      court.toast("HIT! +25 🪙", "gold", true, 2600);
      court.fx("💰");
      setTimeout(() => { if (state.pick === p) set({ pick: null }); }, 1800);
    } else {
      set({ result: { ...r, n: k }, pick: null, streak: 0 });
      save();
      court.toast("MISSED — " + (r.scorer ? r.scorer : r.shot) + " scored", "red", true, 2400);
    }
  },
};
const server: State = { pick: null, result: null, coins: 0, streak: 0, fx: [], toasts: [] };
export function useCourt(): State {
  return useSyncExternalStore(court.sub, court.get, () => server);
}
