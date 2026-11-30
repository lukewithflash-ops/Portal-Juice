import "server-only";
import { chatEnabled, redis } from "@/lib/chat";
import { appendPoint, type LinePoint, type LineSeries } from "@/lib/lineTrack";
import type { Game } from "@/lib/slate";

/** One Redis hash per game day: field "league/id" → JSON series. Two commands per cron run, one per read. */
const KEY = (day: string) => `pj:lt:${day}`;
const TTL = 4 * 86400;

const num = (s: string | number | null | undefined): number | null => {
  if (s == null) return null;
  const n = Number(String(s).replace(/^\+/, "").replace(/^EVEN$/i, "100"));
  return Number.isFinite(n) ? n : null;
};

export function pointOf(g: Game, nowMs = Date.now()): LinePoint | null {
  const p = g.price;
  if (!p) return null;
  const pt: LinePoint = [Math.floor(nowMs / 60000), p.spreadHome, p.total, num(p.homeMl), num(p.awayMl), num(p.overJuice), num(p.underJuice)];
  return pt.slice(1).some((v) => v != null) ? pt : null;
}

/** Snapshot every pregame line on the slate (DraftKings via ESPN). Called by the 15-minute VIP cron. */
export async function snapLines(day: string, games: Game[]): Promise<number> {
  if (!chatEnabled()) return 0;
  const pre = games.filter((g) => g.state === "pre" && g.price);
  if (!pre.length) return 0;
  const flat = ((await redis(["HGETALL", KEY(day)])) as string[] | null) ?? [];
  const cur = new Map<string, LineSeries>();
  for (let i = 0; i + 1 < flat.length; i += 2) {
    try {
      cur.set(flat[i], JSON.parse(flat[i + 1]) as LineSeries);
    } catch {
      /* skip */
    }
  }
  const args: string[] = [];
  for (const g of pre) {
    const pt = pointOf(g);
    if (!pt) continue;
    const f = `${g.league}/${g.id}`;
    const before = cur.get(f);
    const next = appendPoint(before, pt);
    if (before && next.length === before.length && next[next.length - 1] === before[before.length - 1]) continue;
    args.push(f, JSON.stringify(next));
  }
  if (!args.length) return 0;
  await redis(["HSET", KEY(day), ...args]);
  await redis(["EXPIRE", KEY(day), TTL]);
  return args.length / 2;
}

export async function lineSeries(day: string, league: string, id: string): Promise<LineSeries> {
  if (!chatEnabled()) return [];
  try {
    const raw = (await redis(["HGET", KEY(day), `${league}/${id}`])) as string | null;
    return raw ? (JSON.parse(raw) as LineSeries) : [];
  } catch {
    return [];
  }
}
