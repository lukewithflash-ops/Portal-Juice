/**
 * Public official record: graded Portal Juice picks only (Bettor's Choice, VIP
 * Bettor's Choice, VIP model picks, Portal Pick). Real results, including losses.
 * Units assume 1 unit at the posted American price. Missing odds are shown as "—"
 * and are not counted in units/ROI. VIP legs stay hidden until kickoff.
 */
import { sportLeague } from "@/lib/sports";
import { toAmerican, pickProfit, unitsRoi } from "@/lib/oddsCalc";
import { ownerPickText, type OwnerPick } from "@/lib/ownerPick";
import type { VipPick } from "@/lib/vipCore";
import type { PortalPick } from "@/lib/portalPick";

export type OfficialKind = "choice-free" | "choice-vip" | "vip" | "portal";
export type OfficialResult = "win" | "loss" | "push";

export const OFFICIAL_KIND_LABEL: Record<OfficialKind, string> = {
  "choice-free": "Bettor's Choice",
  "choice-vip": "VIP Bettor's Choice",
  vip: "VIP pick",
  portal: "Portal Pick",
};

export const OFFICIAL_NOTE =
  "Every official pick is listed, including losses. 1 unit at the posted price. VIP picks appear after kickoff. Not a guarantee.";

export type OfficialRow = {
  id: string;
  date: string;
  sport: string;
  league: string;
  gameId: string;
  matchup: string;
  pick: string;
  odds: number | null;
  oddsText: string;
  result: OfficialResult;
  final: string | null;
  units: number | null;
  postedAt: string | null;
  start: string;
  kind: OfficialKind;
  kindLabel: string;
  /** A player prop (graded from the final box score). */
  prop?: boolean;
};

export type OfficialTally = {
  w: number;
  l: number;
  p: number;
  n: number;
  rate: number | null;
  units: number;
  roi: number | null;
  counted: number;
};

export type OfficialBreakdown = { key: string; label: string; tally: OfficialTally };

export type OfficialBoard = {
  rows: OfficialRow[];
  overall: OfficialTally;
  last7: OfficialTally;
  last30: OfficialTally;
  byKind: OfficialBreakdown[];
  bySport: OfficialBreakdown[];
  /** Player props only: Portal Juice's overall prop hit rate, graded from real finals. */
  props: OfficialTally;
};

const RESULT: Record<string, OfficialResult> = { win: "win", loss: "loss", push: "push", hit: "win", miss: "loss" };

export function sportLabel(league: string): string {
  return sportLeague(league)?.label ?? league.toUpperCase();
}

export function oddsText(odds: number | null): string {
  if (odds == null || !Number.isFinite(odds)) return "—";
  return odds > 0 ? `+${Math.round(odds)}` : String(Math.round(odds));
}

export function formatUnits(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return "—";
  const v = Math.round(n * 100) / 100;
  const s = v.toFixed(2);
  return v > 0 ? `+${s}` : s;
}

export function formatRecord(t: OfficialTally): string {
  const rec = `${t.w}-${t.l}-${t.p}`;
  return t.rate == null ? rec : `${rec} · ${t.rate}%`;
}

function normalizeResult(raw: string | null | undefined): OfficialResult | null {
  return raw ? (RESULT[raw] ?? null) : null;
}

function rowUnits(result: OfficialResult, odds: number | null): number | null {
  if (odds == null || !Number.isFinite(odds)) return null;
  return pickProfit(result, odds, 1);
}

export function officialTally(rows: OfficialRow[]): OfficialTally {
  const w = rows.filter((r) => r.result === "win").length;
  const l = rows.filter((r) => r.result === "loss").length;
  const p = rows.filter((r) => r.result === "push").length;
  const u = unitsRoi(rows.filter((r) => r.odds != null && Number.isFinite(r.odds)).map((r) => ({ status: r.result, odds: r.odds, stake: 1 })));
  const decided = w + l;
  return {
    w,
    l,
    p,
    n: rows.length,
    rate: decided ? Math.round((w / decided) * 1000) / 10 : null,
    units: u.units,
    roi: u.roi,
    counted: u.counted,
  };
}

function isVipKind(kind: OfficialKind): boolean {
  return kind === "choice-vip" || kind === "vip";
}

/** Graded official picks only. VIP stays hidden until the posted kickoff. */
export function isPublicOfficial(row: { result: OfficialResult | null; kind: OfficialKind; start: string }, now = Date.now()): boolean {
  if (!row.result) return false;
  if (isVipKind(row.kind)) {
    const t = Date.parse(row.start);
    if (!Number.isFinite(t) || t > now) return false;
  }
  return true;
}

function finish(
  base: Omit<OfficialRow, "oddsText" | "units" | "kindLabel" | "sport"> & { result: OfficialResult }
): OfficialRow {
  return {
    ...base,
    sport: sportLabel(base.league),
    oddsText: oddsText(base.odds),
    units: rowUnits(base.result, base.odds),
    kindLabel: OFFICIAL_KIND_LABEL[base.kind],
  };
}

export function rowFromOwner(p: OwnerPick, kind: "choice-free" | "choice-vip"): OfficialRow | null {
  const result = normalizeResult(p.result);
  if (!result) return null;
  const odds = toAmerican(p.odds);
  const row = finish({
    id: `${kind}:${p.date}:${p.gameId}:${p.market}:${p.side}${p.market === "prop" ? `:${p.athleteId ?? ""}:${p.stat ?? ""}` : ""}`,
    date: p.date,
    league: p.league,
    gameId: p.gameId,
    matchup: p.label,
    pick: ownerPickText(p),
    odds,
    result,
    final: p.final,
    postedAt: p.postedAt || null,
    start: p.start,
    kind,
  });
  return p.market === "prop" ? { ...row, prop: true } : row;
}

export function rowFromVip(p: VipPick): OfficialRow | null {
  const result = normalizeResult(p.result);
  if (!result) return null;
  const odds = p.odds == null ? null : toAmerican(p.odds);
  const row = finishVip(p, odds, result);
  return row ? { ...row, prop: p.kind === "prop" } : row;
}

function finishVip(p: VipPick, odds: number | null, result: OfficialResult) {
  return finish({
    id: `vip:${p.id}`,
    date: p.date,
    league: p.league,
    gameId: p.gameId,
    matchup: p.game,
    pick: p.title,
    odds,
    result,
    final: p.final,
    postedAt: p.createdAt || null,
    start: p.start,
    kind: "vip",
  });
}

function signedLine(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

export function rowFromPortal(p: PortalPick): OfficialRow | null {
  const result = normalizeResult(p.result);
  if (!result) return null;
  const pick = p.kind === "total" ? `${p.side} ${p.line}` : `${p.side} ${signedLine(p.line)}`;
  return finish({
    id: `portal:${p.date}:${p.gameId}`,
    date: p.date,
    league: p.league,
    gameId: p.gameId,
    matchup: p.label,
    pick,
    // Stored American price at lock time. Legacy picks have none: odds stay null and they stay out of units/ROI.
    odds: toAmerican(p.odds),
    result,
    final: p.final,
    postedAt: p.lockedAt || null,
    start: p.start,
    kind: "portal",
  });
}

export function inLastDays(row: OfficialRow, days: number, now = Date.now()): boolean {
  const t = Date.parse(row.start);
  if (!Number.isFinite(t)) return false;
  return t <= now && now - t <= days * 24 * 60 * 60 * 1000;
}

function group(rows: OfficialRow[], keyOf: (r: OfficialRow) => string, labelOf: (r: OfficialRow) => string): OfficialBreakdown[] {
  const map = new Map<string, OfficialRow[]>();
  for (const r of rows) {
    const k = keyOf(r);
    map.set(k, [...(map.get(k) ?? []), r]);
  }
  return [...map.entries()]
    .map(([key, list]) => ({ key, label: labelOf(list[0]), tally: officialTally(list) }))
    .sort((a, b) => b.tally.n - a.tally.n || a.label.localeCompare(b.label));
}

export function buildOfficialBoard(rows: OfficialRow[], now = Date.now()): OfficialBoard {
  const visible = rows.filter((r) => isPublicOfficial(r, now)).sort((a, b) => {
    const s = b.start.localeCompare(a.start);
    if (s) return s;
    return String(b.postedAt ?? "").localeCompare(String(a.postedAt ?? ""));
  });
  return {
    rows: visible,
    overall: officialTally(visible),
    last7: officialTally(visible.filter((r) => inLastDays(r, 7, now))),
    last30: officialTally(visible.filter((r) => inLastDays(r, 30, now))),
    byKind: group(visible, (r) => r.kind, (r) => r.kindLabel),
    bySport: group(visible, (r) => r.sport, (r) => r.sport),
    props: officialTally(visible.filter((r) => r.prop)),
  };
}
