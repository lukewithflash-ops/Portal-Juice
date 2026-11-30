import "server-only";
import { chatEnabled, redis } from "@/lib/chat";
import { getGame, getLive } from "@/lib/espn";
import { canDelete, closeFor, clvFor, gradeCapper, isCapperPick, type CapperPick } from "@/lib/capper";

/** One hash per capper: field = pick id, value = the pick JSON. Picks are written once (HSETNX) and only grading fills in result/close. */
const KEY = (slug: string) => `pj:capper:picks:${slug}`;

async function all(slug: string): Promise<CapperPick[]> {
  const raw = (await redis(["HGETALL", KEY(slug)])) as string[] | null;
  const out: CapperPick[] = [];
  for (let i = 1; raw && i < raw.length; i += 2) {
    try {
      const v = JSON.parse(raw[i]) as unknown;
      if (isCapperPick(v)) out.push(v);
    } catch {
      /* skip */
    }
  }
  return out.sort((a, b) => b.postedAt.localeCompare(a.postedAt));
}

/** Grade any started picks whose game is final, and freeze the closing line for CLV. */
async function settle(slug: string, picks: CapperPick[]) {
  const now = Date.now();
  await Promise.all(
    picks.map(async (p, i) => {
      if (p.result || Date.parse(p.start) > now) return;
      const snap = await getLive(p.league, p.gameId).catch(() => null);
      if (!snap || snap.state !== "post") return;
      const a = snap.awayScore === null ? null : Number(snap.awayScore), h = snap.homeScore === null ? null : Number(snap.homeScore);
      const result = gradeCapper(p, a, h);
      if (!result) return;
      const g = await getGame(p.league, p.gameId).catch(() => null);
      const close = g ? closeFor(p, g) : null;
      const next: CapperPick = { ...p, result, final: `${p.awayAbbr} ${a} – ${p.homeAbbr} ${h}`, gradedAt: new Date().toISOString(), close, clv: clvFor(p, close) };
      // Only write back if the pick is still there.
      if ((await redis(["HEXISTS", KEY(slug), p.id])) === 1) {
        await redis(["HSET", KEY(slug), p.id, JSON.stringify(next)]);
        picks[i] = next;
      }
    })
  );
}

export async function capperPicks(slug: string): Promise<CapperPick[]> {
  if (!chatEnabled()) return [];
  try {
    const picks = await all(slug);
    await settle(slug, picks);
    return picks;
  } catch {
    return [];
  }
}

const MAX_PENDING = 40;

export async function addCapperPick(p: CapperPick): Promise<string | null> {
  if (!chatEnabled()) return "Store not connected.";
  const cur = await all(p.capper);
  if (cur.filter((x) => !x.result).length >= MAX_PENDING) return "Too many pending picks.";
  const dupe = cur.find((x) => !x.result && x.gameId === p.gameId && x.market === p.market && x.side === p.side);
  if (dupe) return "You already have that side on this game.";
  const ok = await redis(["HSETNX", KEY(p.capper), p.id, JSON.stringify(p)]);
  return ok === 1 ? null : "Could not save. Try again.";
}

/** Delete only within 5 minutes of posting, before the game starts. */
export async function deleteCapperPick(slug: string, id: string): Promise<string | null> {
  if (!chatEnabled()) return "Store not connected.";
  const raw = (await redis(["HGET", KEY(slug), id])) as string | null;
  if (!raw) return "Pick not found.";
  let p: unknown;
  try {
    p = JSON.parse(raw);
  } catch {
    return "Pick not found.";
  }
  if (!isCapperPick(p)) return "Pick not found.";
  if (!canDelete(p)) return "Locked. Picks can only be deleted within 5 minutes of posting and before the game starts.";
  await redis(["HDEL", KEY(slug), id]);
  return null;
}
