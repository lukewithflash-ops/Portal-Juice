/**
 * Personal tracker math on top of the Log: units / ROI / streaks by group, the bankroll curve, and
 * closing-line value. Pure. Uses only what the user logged plus real closing prices passed in.
 */
import { pickKind } from "@/lib/ledger";
import { pickProfit, unitsRoi } from "@/lib/oddsCalc";
import { clvPct, clvPoints } from "@/lib/lineTrack";
import type { Pick } from "@/lib/types";

const when = (p: Pick) => p.date || p.createdAt.slice(0, 10);
const byTime = (a: Pick, b: Pick) => (when(a) + a.createdAt).localeCompare(when(b) + b.createdAt);
const settled = (p: Pick) => p.status === "win" || p.status === "loss" || p.status === "push";

export type MoneyRow = { key: string; w: number; l: number; p: number; units: number; roi: number | null; streak: number };

/** Signed current streak (pushes skip): +3 = three wins in a row. */
export function currentStreak(ps: Pick[]): number {
  let run = 0;
  for (const p of ps.filter((x) => x.status === "win" || x.status === "loss").sort(byTime)) {
    const win = p.status === "win";
    run = win ? (run > 0 ? run + 1 : 1) : run < 0 ? run - 1 : -1;
  }
  return run;
}

export function marketOf(p: Pick): string {
  if (pickKind(p) === "team") {
    const m = (p.market ?? "").toLowerCase();
    if (/money|^ml$|winner/.test(m)) return "Moneyline";
    if (/total/.test(m)) return "Total";
    if (/spread|run line|puck line/.test(m)) return "Spread";
    return "Team";
  }
  const m = (p.market ?? "").trim();
  return m ? m.replace(/\b\w/g, (c) => c.toUpperCase()) : "Prop";
}

/** Units, ROI, record and current streak per group, busiest first. Groups with no settled pick are dropped. */
export function moneyBy(ps: Pick[], key: (p: Pick) => string | null): MoneyRow[] {
  const m = new Map<string, Pick[]>();
  for (const p of ps) {
    if (!settled(p)) continue;
    const k = key(p);
    if (!k) continue;
    m.set(k, [...(m.get(k) ?? []), p]);
  }
  return [...m.entries()]
    .map(([k, list]) => {
      const u = unitsRoi(list);
      return {
        key: k,
        w: list.filter((p) => p.status === "win").length,
        l: list.filter((p) => p.status === "loss").length,
        p: list.filter((p) => p.status === "push").length,
        units: u.units,
        roi: u.roi,
        streak: currentStreak(list),
      };
    })
    .sort((a, b) => b.w + b.l + b.p - (a.w + a.l + a.p));
}

export type BankPoint = { i: number; date: string; cum: number };

/** Cumulative profit after each settled pick (in the same units the Log uses: your stake, or 1 unit when blank). */
export function bankroll(ps: Pick[]): { points: BankPoint[]; peak: number; low: number; now: number; maxDrawdown: number } {
  let cum = 0;
  let peak = 0;
  let low = 0;
  let dd = 0;
  const points: BankPoint[] = [{ i: 0, date: "", cum: 0 }];
  ps.filter(settled).sort(byTime).forEach((p, idx) => {
    const v = pickProfit(p.status, p.odds, p.stake);
    if (v == null) return;
    cum = Math.round((cum + v) * 100) / 100;
    peak = Math.max(peak, cum);
    low = Math.min(low, cum);
    dd = Math.max(dd, peak - cum);
    points.push({ i: idx + 1, date: when(p), cum });
  });
  return { points, peak, low, now: cum, maxDrawdown: Math.round(dd * 100) / 100 };
}

export type Close = {
  home: { abbr: string; name: string };
  away: { abbr: string; name: string };
  spreadHome: number | null;
  total: number | null;
  homeMl: number | null;
  awayMl: number | null;
  homeSpreadJuice: number | null;
  awaySpreadJuice: number | null;
  over: number | null;
  under: number | null;
};

export type ClvRow = { id: string; subject: string; market: string; posted: string; close: string; pct: number | null; pts: number | null; beat: boolean | null };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
function sideOf(p: Pick, c: Close): "home" | "away" | null {
  const s = norm(p.subject);
  const hit = (t: { abbr: string; name: string }) => s === norm(t.abbr) || s === norm(t.name) || (norm(t.name).length > 3 && (s.includes(norm(t.name)) || norm(t.name).endsWith(s)));
  if (hit(c.home) && !hit(c.away)) return "home";
  if (hit(c.away) && !hit(c.home)) return "away";
  return null;
}
const am = (n: number | null) => (n == null ? "—" : n > 0 ? `+${n}` : `${n}`);
const ln = (n: number | null, signed: boolean) => (n == null ? "—" : signed && n > 0 ? `+${n}` : `${n}`);

/**
 * CLV for one team pick against the real closing DraftKings line. Props return null (no closing prop feed).
 * pct = implied-probability points gained vs the closing price; pts = points gained vs the closing number.
 */
export function clvOf(p: Pick, c: Close): ClvRow | null {
  if (pickKind(p) !== "team") return null;
  const mk = marketOf(p);
  const odds = p.odds && Math.abs(p.odds) >= 100 ? p.odds : null;
  const base = { id: p.id, subject: p.subject, market: mk };
  if (mk === "Moneyline") {
    const side = sideOf(p, c);
    if (!side) return null;
    const close = side === "home" ? c.homeMl : c.awayMl;
    const pct = clvPct(odds, close);
    return { ...base, posted: am(odds), close: am(close), pct, pts: null, beat: pct == null ? null : pct > 0 ? true : pct < 0 ? false : null };
  }
  if (mk === "Spread") {
    const side = sideOf(p, c);
    if (!side || c.spreadHome == null) return null;
    const closeLine = side === "home" ? c.spreadHome : -c.spreadHome;
    const closePrice = side === "home" ? c.homeSpreadJuice : c.awaySpreadJuice;
    const pts = clvPoints("spread", p.line, closeLine);
    const pct = pts === 0 ? clvPct(odds, closePrice) : null;
    const beat = pts != null && pts !== 0 ? pts > 0 : pct != null && pct !== 0 ? pct > 0 : null;
    return { ...base, posted: `${ln(p.line, true)}${odds ? ` (${am(odds)})` : ""}`, close: `${ln(closeLine, true)}${closePrice != null ? ` (${am(closePrice)})` : ""}`, pct, pts, beat };
  }
  if (mk === "Total") {
    if (c.total == null || (p.selection !== "Over" && p.selection !== "Under")) return null;
    const over = p.selection === "Over";
    const pts = clvPoints(over ? "over" : "under", p.line, c.total);
    const closePrice = over ? c.over : c.under;
    const pct = pts === 0 ? clvPct(odds, closePrice) : null;
    const beat = pts != null && pts !== 0 ? pts > 0 : pct != null && pct !== 0 ? pct > 0 : null;
    return { ...base, posted: `${p.selection[0]} ${p.line}${odds ? ` (${am(odds)})` : ""}`, close: `${p.selection[0]} ${c.total}${closePrice != null ? ` (${am(closePrice)})` : ""}`, pct, pts, beat };
  }
  return null;
}

export function clvSummary(rows: ClvRow[]): { n: number; beat: number; beatPct: number | null; avgPct: number | null } {
  const graded = rows.filter((r) => r.beat !== null);
  const beat = graded.filter((r) => r.beat).length;
  const pcts = rows.map((r) => r.pct).filter((x): x is number => x != null);
  return {
    n: rows.length,
    beat,
    beatPct: graded.length ? Math.round((beat / graded.length) * 100) : null,
    avgPct: pcts.length ? Math.round((pcts.reduce((s, x) => s + x, 0) / pcts.length) * 10) / 10 : null,
  };
}
