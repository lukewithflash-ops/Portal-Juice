import "server-only";
import { chatEnabled, redis } from "@/lib/chat";
import { readDoc } from "@/lib/cloud";
import { checkIn, dayKey, liveCount, type DayStreak } from "@/lib/dayStreakCore";

const K = { u: (uid: string) => `pj:ds:${uid}`, board: "pj:ds:board" };

async function load(uid: string): Promise<DayStreak | null> {
  const raw = (await redis(["GET", K.u(uid)])) as string | null;
  try {
    return raw ? (JSON.parse(raw) as DayStreak) : null;
  } catch {
    return null;
  }
}

/** Records today's open for a signed-in account. Idempotent within a day. */
export async function touchStreak(uid: string): Promise<{ count: number; best: number }> {
  if (!chatEnabled()) return { count: 0, best: 0 };
  const today = dayKey();
  const cur = await load(uid);
  const next = checkIn(cur, today);
  if (!cur || next !== cur) {
    await redis(["SET", K.u(uid), JSON.stringify(next), "EX", 60 * 86400]);
    await redis(["ZADD", K.board, next.count, uid]);
  }
  return { count: next.count, best: next.best };
}

export async function myStreak(uid: string) {
  const s = chatEnabled() ? await load(uid) : null;
  return { count: liveCount(s, dayKey()), best: s?.best ?? 0 };
}

export async function dropStreak(uid: string) {
  if (!chatEnabled()) return;
  await redis(["DEL", K.u(uid)]);
  await redis(["ZREM", K.board, uid]);
}

/** Top streaks among accounts that set a public handle (the same handle their shared picks show). Still-live streaks only. */
export async function streakBoard(limit = 10): Promise<{ handle: string; count: number }[]> {
  if (!chatEnabled()) return [];
  const flat = ((await redis(["ZREVRANGE", K.board, 0, 60, "WITHSCORES"])) as string[] | null) ?? [];
  const today = dayKey();
  const out: { handle: string; count: number }[] = [];
  for (let i = 0; i + 1 < flat.length && out.length < limit; i += 2) {
    const uid = flat[i];
    const s = await load(uid);
    const count = liveCount(s, today);
    if (count < 2) continue;
    const doc = await readDoc(uid).catch(() => null);
    const h = (doc?.singles["pj-handle"]?.v ?? doc?.singles["pj-leader-handle"]?.v ?? null) as string | null;
    if (!h) continue;
    out.push({ handle: h.replace(/^@/, "").slice(0, 24), count });
  }
  return out;
}
