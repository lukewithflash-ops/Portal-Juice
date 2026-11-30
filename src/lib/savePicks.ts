"use client";

import { addPicks, getPicks } from "./pickStore";
import { legKey } from "./copyGuard";
import { coercePick } from "./pickParse";
import { getAccount, syncNow } from "./syncClient";
import type { Pick } from "./types";

export type SavePicksResult = {
  ok: boolean;
  saved: number;
  skipped: number;
  failed: number;
  synced: boolean;
  error: string | null;
  message: string;
};

function messageOf(r: Omit<SavePicksResult, "message" | "ok"> & { ok?: boolean }): string {
  if (r.failed && !r.saved && !r.skipped) return "Those picks couldn't be saved. Check the player, stat, and line, then retry.";
  if (r.saved && r.error) return `Saved ${r.saved} ${r.saved === 1 ? "pick" : "picks"} on this device, but they didn't reach your account. ${r.error} Retry to sync.`;
  if (r.saved && r.synced) return `Saved ${r.saved} ${r.saved === 1 ? "pick" : "picks"} to your Log and Live.`;
  if (r.saved) return `Saved ${r.saved} ${r.saved === 1 ? "pick" : "picks"} to your Log and Live on this device.`;
  if (r.skipped && !r.saved) return r.skipped === 1 ? "Already in your Log." : "Those picks are already in your Log.";
  return "Nothing to save.";
}

/** Write picks to the Log (and Live), then sync the signed-in account. Safe to retry. */
export async function savePicksToLog(incoming: Pick[]): Promise<SavePicksResult> {
  const cleaned = incoming.map((p) => coercePick(p)).filter((p): p is Pick => !!p);
  const failed = incoming.length - cleaned.length;
  const have = new Set(getPicks().map(legKey));
  const toAdd = cleaned.filter((p) => !have.has(legKey(p)));
  const skipped = cleaned.length - toAdd.length;
  if (toAdd.length) addPicks(toAdd);
  let synced = !getAccount().user;
  let error: string | null = null;
  if (getAccount().user && (toAdd.length || skipped)) {
    try {
      await syncNow();
      const st = getAccount();
      if (st.status === "offline") {
        synced = false;
        error = "You're offline.";
      } else if (st.status === "error") {
        synced = false;
        error = st.error ?? "Sync failed.";
      } else {
        synced = true;
      }
    } catch (e) {
      synced = false;
      error = e instanceof Error ? e.message : "Sync failed.";
    }
  }
  const body = { saved: toAdd.length, skipped, failed, synced, error };
  const ok = failed === 0 && !error && (toAdd.length > 0 || skipped > 0);
  return { ...body, ok, message: messageOf({ ...body, ok }) };
}

export function saveMessageClass(r: SavePicksResult): "ok" | "warn" | "err" {
  if (r.error || (r.failed && !r.saved)) return "err";
  if (r.saved && r.synced) return "ok";
  if (r.skipped && !r.saved) return "ok";
  return "warn";
}
