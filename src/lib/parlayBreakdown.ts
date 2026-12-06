/**
 * Parlay Breakdown math. Pure, client-safe, no data fetched.
 * - A leg is a price (American odds, which includes the book's hold) or a win % (e.g. a Polymarket price).
 * - Combined chance is the plain product of the legs, i.e. legs treated as independent.
 * - Fair multiplier = 1 / combined chance. The quote is read as total return per $1 staked (stake included).
 * - EV per $1 = chance x quote - 1.
 * An estimate from the numbers typed in. Never a guarantee.
 */
import { impliedFromAmerican } from "@/lib/chance";
import { parseAmerican } from "@/lib/edge";

export type LegMode = "odds" | "pct";
export type LegInput = { id: string; label: string; mode: LegMode; value: string; game: string };
export type LegRead = { id: string; label: string; p: number; game: string; index: number };

/** One leg's value to a 0-1 chance. Null when blank or invalid. */
export function legChance(mode: LegMode, raw: string): number | null {
  const t = raw.trim();
  if (!t) return null;
  if (mode === "odds") return impliedFromAmerican(parseAmerican(t));
  const n = Number(t.replace(/%/g, "").trim());
  return Number.isFinite(n) && n > 0 && n < 100 ? n / 100 : null;
}

/** Quote like "12.73x" or "12.73" to a multiplier above 1. Null when blank or invalid. */
export function parseQuote(raw: string): number | null {
  const t = raw.trim().toLowerCase().replace(/x$/, "").trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n > 1 ? n : null;
}

export const gameKey = (g: string) => g.toLowerCase().replace(/[^a-z0-9]+/g, "");

export function fmtPct(p: number): string {
  const v = p * 100;
  if (v < 0.1) return "<0.1%";
  return `${v < 10 ? v.toFixed(1) : v.toFixed(1).replace(/\.0$/, "")}%`;
}

/** "1 in N": one decimal under 10, whole numbers above. */
export function oneIn(p: number): string {
  const n = 1 / p;
  return `1 in ${n < 10 ? n.toFixed(1).replace(/\.0$/, "") : Math.round(n).toLocaleString("en-US")}`;
}

export const fmtX = (x: number) => `${x >= 100 ? x.toFixed(0) : x.toFixed(2)}x`;
const usd = (n: number) => `${n < 0 ? "-" : ""}$${Math.abs(n).toFixed(2)}`;

export type LegProblem = { index: number; label: string; why: string };
export type ParlayResult = {
  legs: LegRead[];
  problems: LegProblem[];
  p: number | null;
  oneIn: string | null;
  fair: number | null;
  quote: number | null;
  quoteBad: boolean;
  /** Share the quote is under fair (0.325 = 32.5% under). Negative when the quote is above fair. */
  under: number | null;
  ev: number | null;
  weakest: LegRead | null;
  /** Chance with the weakest leg dropped, when 2+ legs. */
  without: number | null;
  correlated: { game: string; legs: LegRead[] }[];
  stake: number | null;
  verdict: string[];
};

export const PARLAY_NOTE = "Legs are treated as independent and odds legs include the book's hold, so this is a plain read of the numbers typed in. An estimate, not a guarantee.";

export function analyzeParlay(inputs: LegInput[], quoteRaw: string, stakeRaw: string): ParlayResult {
  const legs: LegRead[] = [];
  const problems: LegProblem[] = [];
  inputs.forEach((l, i) => {
    const blank = !l.label.trim() && !l.value.trim() && !l.game.trim();
    if (blank) return;
    const name = l.label.trim() || `Leg ${i + 1}`;
    const p = legChance(l.mode, l.value);
    if (p == null) {
      problems.push({ index: i, label: name, why: l.mode === "odds" ? "Enter American odds like -110 or +150." : "Enter a win % between 0 and 100." });
      return;
    }
    legs.push({ id: l.id, label: name, p, game: l.game.trim(), index: i });
  });

  const quote = parseQuote(quoteRaw);
  const quoteBad = !!quoteRaw.trim() && quote == null;
  const stakeN = Number(stakeRaw.replace(/[$,\s]/g, ""));
  const stake = stakeRaw.trim() && Number.isFinite(stakeN) && stakeN > 0 ? stakeN : null;

  const base: ParlayResult = { legs, problems, p: null, oneIn: null, fair: null, quote, quoteBad, under: null, ev: null, weakest: null, without: null, correlated: [], stake, verdict: [] };
  if (!legs.length || problems.length) return base;

  const p = legs.reduce((a, l) => a * l.p, 1);
  const fair = 1 / p;
  const weakest = legs.reduce((w, l) => (l.p < w.p ? l : w), legs[0]);
  const without = legs.length > 1 ? p / weakest.p : null;
  const byGame = new Map<string, LegRead[]>();
  for (const l of legs) {
    const k = gameKey(l.game);
    if (k) byGame.set(k, [...(byGame.get(k) ?? []), l]);
  }
  const correlated = [...byGame.values()].filter((g) => g.length > 1).map((g) => ({ game: g[0].game, legs: g }));
  const under = quote != null ? 1 - quote / fair : null;
  const ev = quote != null ? p * quote - 1 : null;

  const v: string[] = [];
  v.push(`${legs.length === 1 ? "This leg hits" : `All ${legs.length} legs hit`} about ${fmtPct(p)} of the time (${oneIn(p)}). Fair multiplier is ${fmtX(fair)}.`);
  if (quote != null && under != null && ev != null) {
    const money = stake ? ` On ${usd(stake)} that is about ${usd(stake * ev)} expected per ticket.` : "";
    if (Math.abs(ev) < 0.03) v.push(`The ${fmtX(quote)} quote is close to fair (${fmtPct(Math.abs(under))} ${under >= 0 ? "under" : "over"}).${money}`);
    else if (ev < 0) v.push(`The ${fmtX(quote)} quote pays ${fmtPct(under)} under fair. Expected value is ${usd(ev)} per $1 staked.${money}`);
    else v.push(`The ${fmtX(quote)} quote pays ${fmtPct(-under)} over fair on these numbers, ${usd(ev)} per $1 staked. That only holds if each leg's chance is right.${money}`);
  } else if (quoteBad) v.push("The quote needs to be a multiplier above 1, like 12.73x.");
  else v.push("Add the quoted multiplier to see whether it pays under fair.");
  if (legs.length > 1 && without != null) v.push(`Weakest leg: ${weakest.label} at ${fmtPct(weakest.p)}. Without it the ticket is ${fmtPct(without)} (${oneIn(without)}).`);
  if (correlated.length) v.push(`${correlated.map((c) => `${c.legs.length} legs share ${c.game}`).join("; ")}. Same-game legs move together, so the combined chance above is not reliable for them.`);

  return { ...base, p, oneIn: oneIn(p), fair, under, ev, weakest, without, correlated, verdict: v };
}
