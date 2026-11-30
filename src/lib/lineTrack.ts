/**
 * Line movement, best price and closing-line value. Pure, no network.
 * Points are real feed reads only. Nothing is interpolated or filled in.
 */
import { implied } from "@/lib/odds";

/** [minute since epoch, home spread, total, home ML, away ML, over juice, under juice] */
export type LinePoint = [number, number | null, number | null, number | null, number | null, number | null, number | null];
export type LineSeries = LinePoint[];

const MAX_POINTS = 120;
const SAME = (a: LinePoint, b: LinePoint) => a.slice(1).every((v, i) => v === b[i + 1]);

/** Adds a read when anything changed, or hourly as a heartbeat. Keeps the first read (the open we saw) and the newest MAX_POINTS. */
export function appendPoint(series: LineSeries | undefined, p: LinePoint): LineSeries {
  const s = series ? [...series] : [];
  const last = s[s.length - 1];
  if (last && SAME(last, p) && p[0] - last[0] < 60) return s;
  if (last && p[0] <= last[0]) return s;
  s.push(p);
  if (s.length > MAX_POINTS) return [s[0], ...s.slice(s.length - MAX_POINTS + 1)];
  return s;
}

export const COL = { spread: 1, total: 2, homeMl: 3, awayMl: 4, over: 5, under: 6 } as const;
export type Col = keyof typeof COL;

/** Values for one column, oldest first, skipping gaps. */
export function columnOf(series: LineSeries, col: Col): { t: number; v: number }[] {
  const i = COL[col];
  return series.filter((p) => p[i] != null).map((p) => ({ t: p[0], v: p[i] as number }));
}

/** SVG path for a sparkline in a w×h box. Null with fewer than 2 reads. */
export function sparkPath(vals: number[], w = 80, h = 24, pad = 2): string | null {
  if (vals.length < 2) return null;
  const lo = Math.min(...vals), hi = Math.max(...vals);
  const span = hi - lo || 1;
  const step = (w - pad * 2) / (vals.length - 1);
  return vals.map((v, i) => `${i ? "L" : "M"}${(pad + i * step).toFixed(1)},${(h - pad - ((v - lo) / span) * (h - pad * 2)).toFixed(1)}`).join(" ");
}

export type BookPrice = { book: string; price: number | null; line?: number | null };

/** Best price for a side across books: the highest American price (the one that pays most). Ties keep the first. */
export function bestOf(books: BookPrice[]): BookPrice | null {
  let best: BookPrice | null = null;
  for (const b of books) if (b.price != null && Number.isFinite(b.price) && (!best || (b.price as number) > (best.price as number))) best = b;
  return best;
}

/**
 * Closing-line value for a price bet: how much better your price was than the close, in implied-probability points.
 * Positive = you beat the close. Null without both prices.
 */
export function clvPct(posted: number | null | undefined, close: number | null | undefined): number | null {
  if (posted == null || close == null || !Number.isFinite(posted) || !Number.isFinite(close)) return null;
  if (Math.abs(posted) < 100 || Math.abs(close) < 100) return null;
  return Math.round((implied(close) - implied(posted)) * 1000) / 10;
}

/**
 * Line CLV for spreads and totals: points you gained vs the closing number.
 * Spread: your number minus the close (getting +7 when it closed +6 = +1). Over: close minus your number. Under: your number minus the close.
 */
export function clvPoints(kind: "spread" | "over" | "under", posted: number | null | undefined, close: number | null | undefined): number | null {
  if (posted == null || close == null || !Number.isFinite(posted) || !Number.isFinite(close)) return null;
  const d = kind === "spread" ? posted - close : kind === "over" ? close - posted : posted - close;
  return Math.round(d * 10) / 10;
}
