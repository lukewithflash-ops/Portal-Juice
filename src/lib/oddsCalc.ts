/** Implied probability, payout, and parlay math. Pure. American odds only. */
import { impliedFromAmerican } from "@/lib/chance";
import { parseAmerican } from "@/lib/edge";

export function toAmerican(raw: string | number | null | undefined): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) && Math.abs(raw) >= 100 ? raw : null;
  return parseAmerican(raw);
}

export function americanToDecimal(odds: number): number | null {
  if (!Number.isFinite(odds) || Math.abs(odds) < 100) return null;
  return odds > 0 ? 1 + odds / 100 : 1 + 100 / Math.abs(odds);
}

export function decimalToAmerican(dec: number): number | null {
  if (!Number.isFinite(dec) || dec <= 1) return null;
  const n = dec >= 2 ? (dec - 1) * 100 : -100 / (dec - 1);
  return Math.round(n);
}

export function profitOnWin(stake: number, odds: number): number | null {
  if (!Number.isFinite(stake) || stake <= 0) return null;
  const dec = americanToDecimal(odds);
  if (dec == null) return null;
  return Math.round((stake * (dec - 1)) * 100) / 100;
}

export function payoutOnWin(stake: number, odds: number): { profit: number; payout: number; implied: number } | null {
  const profit = profitOnWin(stake, odds);
  const implied = impliedFromAmerican(odds);
  if (profit == null || implied == null) return null;
  return { profit, payout: Math.round((stake + profit) * 100) / 100, implied };
}

export function parlayPayout(legs: (string | number)[], stake: number): { american: number; profit: number; payout: number; implied: number; decimal: number } | null {
  if (!Number.isFinite(stake) || stake <= 0 || !legs.length) return null;
  let dec = 1;
  for (const leg of legs) {
    const a = toAmerican(leg);
    const d = a == null ? null : americanToDecimal(a);
    if (d == null) return null;
    dec *= d;
  }
  const american = decimalToAmerican(dec);
  if (american == null) return null;
  const profit = Math.round(stake * (dec - 1) * 100) / 100;
  const implied = 1 / dec;
  return { american, profit, payout: Math.round((stake + profit) * 100) / 100, implied, decimal: Math.round(dec * 1000) / 1000 };
}

/** Stake profit for a graded pick. Push is 0; missing stake counts as 1 unit. */
export function pickProfit(status: string, odds: number | null | undefined, stake: number | null | undefined): number | null {
  if (status === "push") return 0;
  if (status !== "win" && status !== "loss") return null;
  const risk = stake && stake > 0 ? stake : 1;
  if (status === "loss") return -risk;
  if (odds == null || !Number.isFinite(odds)) return null;
  const p = profitOnWin(risk, odds);
  return p;
}

export type UnitsRoi = { risked: number; profit: number; units: number; roi: number | null; counted: number };

export function unitsRoi(picks: { status: string; odds: number | null | undefined; stake: number | null | undefined }[]): UnitsRoi {
  let risked = 0;
  let profit = 0;
  let counted = 0;
  for (const p of picks) {
    const v = pickProfit(p.status, p.odds, p.stake);
    if (v == null) continue;
    const risk = p.stake && p.stake > 0 ? p.stake : 1;
    // Pushes are settled with 0 profit and do not add to risked money.
    if (p.status === "push") {
      counted += 1;
      continue;
    }
    risked += risk;
    profit += v;
    counted += 1;
  }
  profit = Math.round(profit * 100) / 100;
  risked = Math.round(risked * 100) / 100;
  return { risked, profit, units: profit, roi: risked ? Math.round((profit / risked) * 1000) / 10 : null, counted };
}
