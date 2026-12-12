import "server-only";
import { chatEnabled, redis } from "@/lib/chat";
import { getLive } from "@/lib/espn";
import { gradePick } from "@/lib/grade";
import { pickFromLeg } from "@/lib/legPick";
import { gradeOwnerPick, mergeOwnerDay, ownerRecord, parseOwnerDay, type OwnerPick, type OwnerRecord, type OwnerSlot } from "@/lib/ownerPick";

const KEY = (s: OwnerSlot) => `pj:ownerpick:${s}`;

async function all(slot: OwnerSlot): Promise<OwnerPick[]> {
  const raw = (await redis(["HGETALL", KEY(slot)])) as string[] | null;
  const out: OwnerPick[] = [];
  for (let i = 1; raw && i < raw.length; i += 2) {
    out.push(...parseOwnerDay(raw[i]));
  }
  return out.sort((a, b) => {
    const d = b.date.localeCompare(a.date);
    if (d) return d;
    return String(b.postedAt ?? "").localeCompare(String(a.postedAt ?? ""));
  });
}

function gradeOwnerProp(p: OwnerPick, snap: NonNullable<Awaited<ReturnType<typeof getLive>>>): OwnerPick["result"] {
  if (!p.athleteId || !p.stat || p.line == null) return null;
  const leg = { league: p.league, gameId: p.gameId, kind: "prop" as const, athleteId: p.athleteId, athleteName: p.athleteName, stat: p.stat, line: p.line, pick: p.side === "Under" ? ("under" as const) : ("over" as const) };
  const r = gradePick(pickFromLeg(leg, { home: p.homeAbbr, away: p.awayAbbr }), snap);
  return r === "win" ? "hit" : r === "loss" ? "miss" : r === "push" ? "push" : null;
}

async function writeDay(slot: OwnerSlot, date: string, picks: OwnerPick[]) {
  if (!picks.length) {
    await redis(["HDEL", KEY(slot), date]);
    return;
  }
  await redis(["HSET", KEY(slot), date, JSON.stringify(picks)]);
}

async function settle(slot: OwnerSlot, picks: OwnerPick[]) {
  const dirty = new Set<string>();
  for (const [i, p] of picks.entries()) {
    if (p.result) continue;
    const snap = await getLive(p.league, p.gameId).catch(() => null);
    if (!snap || snap.state !== "post") continue;
    const a = snap.awayScore === null ? null : Number(snap.awayScore), h = snap.homeScore === null ? null : Number(snap.homeScore);
    // Player props grade from the real final box score (same grader as VIP props); game markets from the final score.
    const result = p.market === "prop" ? gradeOwnerProp(p, snap) : gradeOwnerPick(p, a, h);
    if (!result) continue;
    picks[i] = { ...p, result, final: `${p.awayAbbr} ${a} – ${p.homeAbbr} ${h}` };
    dirty.add(p.date);
  }
  for (const date of dirty) {
    await writeDay(slot, date, picks.filter((x) => x.date === date));
  }
}

export type OwnerSlotView = { pick: OwnerPick | null; picks: OwnerPick[]; record: OwnerRecord; history: OwnerPick[]; /** Player props only, graded from real box scores. */ propRecord?: OwnerRecord };

export async function ownerSlot(slot: OwnerSlot, date: string): Promise<OwnerSlotView> {
  const empty = { pick: null, picks: [], record: ownerRecord([]), history: [], propRecord: ownerRecord([]) };
  if (!chatEnabled()) return empty;
  try {
    const allPicks = await all(slot);
    await settle(slot, allPicks);
    const today = allPicks.filter((p) => p.date === date);
    return { pick: today[0] ?? null, picks: today, record: ownerRecord(allPicks), history: allPicks.slice(0, 30), propRecord: ownerRecord(allPicks.filter((p) => p.market === "prop")) };
  } catch {
    return empty;
  }
}

/** Add a pick to today's slate. Replaces the same game/side until that game starts; never wipes the day's other picks. */
export async function saveOwnerPick(p: OwnerPick): Promise<string | null> {
  if (!chatEnabled()) return "Store not connected.";
  const cur = (await redis(["HGET", KEY(p.slot), p.date])) as string | null;
  const merged = mergeOwnerDay(parseOwnerDay(cur), p);
  if (merged.locked) return "That pick is locked: its game already started.";
  await writeDay(p.slot, p.date, merged.picks);
  return null;
}

/** Every pick in a slot, settled against ESPN finals. */
export async function ownerAll(slot: OwnerSlot): Promise<OwnerPick[]> {
  const empty: OwnerPick[] = [];
  if (!chatEnabled()) return empty;
  try {
    const picks = await all(slot);
    await settle(slot, picks);
    return picks;
  } catch {
    return empty;
  }
}
