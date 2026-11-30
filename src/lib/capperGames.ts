import type { Game, Slate } from "@/lib/slate";
import { sportsDate } from "@/lib/slate";

/** YYYYMMDD + n days. */
export function addDays(day: string, n: number): string {
  const d = new Date(Date.UTC(+day.slice(0, 4), +day.slice(4, 6) - 1, +day.slice(6, 8) + n, 12));
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
}

/** Games open for a capper pick: today's and tomorrow's slates, not started yet, soonest first. */
export async function capperGames(today: () => Promise<Slate>, forDay: (d: string) => Promise<Slate>, now = Date.now()): Promise<Game[]> {
  const [a, b] = await Promise.all([today().catch(() => null), forDay(addDays(sportsDate(), 1)).catch(() => null)]);
  const seen = new Set<string>();
  const out: Game[] = [];
  for (const g of [...(a?.games ?? []), ...(b?.games ?? [])]) {
    const k = `${g.league}:${g.id}`;
    if (seen.has(k) || g.state !== "pre" || !(Date.parse(g.start) > now)) continue;
    seen.add(k);
    out.push(g);
  }
  return out.sort((x, y) => x.start.localeCompare(y.start));
}
