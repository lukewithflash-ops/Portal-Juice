/** Daily open streak. Pure. A "day" is a calendar day in Pacific time (YYYY-MM-DD). */
export type DayStreak = { last: string; count: number; best: number };

export const dayKey = (ms = Date.now()) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

export function prevDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

/** Today's check-in: same day keeps it, the next day extends it, any gap restarts at 1. */
export function checkIn(s: DayStreak | null, today: string): DayStreak {
  if (!s) return { last: today, count: 1, best: 1 };
  if (s.last === today) return s;
  const count = s.last === prevDay(today) ? s.count + 1 : 1;
  return { last: today, count, best: Math.max(s.best, count) };
}

/** What to show now: a streak ended once a full day was missed. */
export const liveCount = (s: DayStreak | null, today: string) => (s && (s.last === today || s.last === prevDay(today)) ? s.count : 0);
