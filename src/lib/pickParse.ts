import { SPORT_ORDER, type Pick, type PickStatus } from "./types";

const STATUSES: PickStatus[] = ["open", "win", "loss", "push"];

function num(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Turn a stored or incoming pick into a Log row.
 * Missing or non-numeric odds/stake become 0 so a real pick is never dropped
 * from the Log or Live for a blank price.
 */
export function coercePick(raw: unknown): Pick | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  if (typeof p.id !== "string" || !p.id.trim()) return null;
  if (typeof p.subject !== "string" || !p.subject.trim()) return null;
  if (!SPORT_ORDER.includes(p.sport as Pick["sport"])) return null;
  const status = STATUSES.includes(p.status as PickStatus) ? (p.status as PickStatus) : "open";
  const book = typeof p.book === "string" && p.book.trim() ? p.book : "Not set";
  const date = typeof p.date === "string" && p.date ? p.date : new Date().toISOString().slice(0, 10);
  const createdAt = typeof p.createdAt === "string" && p.createdAt ? p.createdAt : new Date().toISOString();
  return {
    ...(p as unknown as Pick),
    id: p.id,
    sport: p.sport as Pick["sport"],
    subject: p.subject,
    line: num(p.line, 0),
    odds: num(p.odds, 0),
    stake: num(p.stake, 0),
    book,
    date,
    status,
    createdAt,
  };
}

export function pickReadyForLog(p: Pick): boolean {
  return !!p.id && !!p.subject.trim() && SPORT_ORDER.includes(p.sport) && Number.isFinite(p.line) && Number.isFinite(p.odds) && Number.isFinite(p.stake);
}
