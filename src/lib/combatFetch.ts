import "server-only";
/**
 * Leagues ESPN does not carry, shaped like every other head-to-head match so the Games, Live and match
 * pages treat them the same: Boxing (Polymarket tag 683) and RLCS (BLAST + Polymarket tag 102756).
 */
import type { Entrant, Match, SportLeague, SportSlate } from "@/lib/sports";
import { winPct } from "@/lib/winPct";
import { isHeadToHead, moneyline, polyEvent, polyEvents, POLY_TAG, probToAmerican, settledWinner, type PolyEvent, type PolyTeam } from "@/lib/polyCombat";
import { rlMatch, rlMatches, type RlMatch, type RlTeam } from "@/lib/blastRl";

const HOUR = 3600_000;

function entrant(t: PolyTeam, winner: boolean): Entrant {
  const last = t.name.split(/\s+/).slice(-1)[0] ?? t.name;
  return { id: t.abbr || t.name, name: t.name, short: last, logo: t.logo, color: t.color, alt: null, score: null, winner, record: null, sets: [] };
}

/** "Zuffa Boxing Special Event: Fury vs. Joshua (Heavyweight, Main)" to card + weight class. */
export function boxingCard(title: string): { event: string; round: string | null } {
  const m = title.match(/^(.*?):\s*(.*?)\s*(?:\((.*)\))?$/);
  const card = m?.[1]?.replace(/^Boxing$/i, "").trim();
  return { event: card || "Boxing", round: m?.[3] ?? null };
}

/** One Polymarket boxing event as a match. State from the clock and settled prices; no round data exists. */
export function boxingMatch(e: PolyEvent, now = Date.now()): Match | null {
  if (!isHeadToHead(e) || !e.start) return null;
  const ml = moneyline(e);
  const order = (o: "home" | "away") => e.teams.find((t) => t.ordering === o);
  const homeT = order("home") ?? e.teams[0];
  const awayT = order("away") ?? e.teams[1];
  if (!homeT || !awayT || homeT === awayT) return null;
  // Moneyline outcomes are fighter last names in team order; find each side's price index.
  const idx = (t: PolyTeam) => {
    const i = ml?.outcomes.findIndex((o) => t.name.toLowerCase().includes(o.toLowerCase()) || o.toLowerCase().includes(t.abbr.toLowerCase())) ?? -1;
    return i >= 0 ? i : e.teams.indexOf(t);
  };
  const hi = idx(homeT);
  const ai = idx(awayT);
  const start = Date.parse(e.start);
  const won = settledWinner(ml);
  const post = won !== null && now > start;
  const state: Match["state"] = post || e.closed || now > start + 8 * HOUR ? "post" : now >= start ? "in" : "pre";
  const { event, round } = boxingCard(e.title);
  const home = entrant(homeT, post && won === hi);
  const away = entrant(awayT, post && won === ai);
  const homeMl = ml && state !== "post" ? probToAmerican(ml.prices[hi]) : null;
  const awayMl = ml && state !== "post" ? probToAmerican(ml.prices[ai]) : null;
  return {
    point: null,
    id: e.id,
    league: "boxing",
    event,
    round,
    start: e.start,
    state,
    detail: state === "post" ? (won !== null ? "Final" : "Result pending") : state === "in" ? "Fight night" : "",
    clock: null,
    away,
    home,
    price: homeMl || awayMl ? { provider: "Polymarket", homeMl, awayMl, drawMl: null, total: null, spread: null } : null,
    win: winPct({ state, homeMl, awayMl }),
  };
}

const RANK = { in: 0, pre: 1, post: 2 } as const;
const sortRows = (rows: Match[]) =>
  rows.sort((a, b) => RANK[a.state] - RANK[b.state] || (a.state === "post" ? Date.parse(b.start) - Date.parse(a.start) : Date.parse(a.start) - Date.parse(b.start)));

export async function boxingMatches(now = Date.now()): Promise<Match[]> {
  const [open, done] = await Promise.all([polyEvents(POLY_TAG.boxing, false), polyEvents(POLY_TAG.boxing, true, 30)]);
  const seen = new Set<string>();
  const rows = [...open, ...done]
    .filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)))
    .map((e) => boxingMatch(e, now))
    .filter((m): m is Match => !!m)
    .filter((m) => Date.parse(m.start) > now - 3 * 24 * HOUR && Date.parse(m.start) < now + 45 * 24 * HOUR);
  return sortRows(rows).slice(0, 40);
}

const rlEntrant = (t: RlTeam, score: number, winner: boolean): Entrant => ({ id: t.id, name: t.name, short: t.short, logo: t.logo, color: t.color, alt: null, score: String(score), winner, record: t.nation, sets: [] });

export function rlAsMatch(r: RlMatch): Match {
  const need = Math.floor(r.bestOf / 2) + 1;
  const last = r.games[r.games.length - 1];
  return {
    point: null,
    id: r.id,
    league: "rlcs",
    event: r.tournament,
    round: [r.stage, r.name, "BO" + r.bestOf].filter(Boolean).join(" · "),
    start: r.start,
    state: r.state,
    detail: r.state === "in" ? "Game " + Math.min(r.bestOf, r.scoreA + r.scoreB + 1) + (last && !last.end ? " · " + last.a + "-" + last.b : "") : r.state === "post" ? "Final" : "",
    clock: null,
    away: rlEntrant(r.teamA, r.scoreA, r.state === "post" && r.scoreA >= need),
    home: rlEntrant(r.teamB, r.scoreB, r.state === "post" && r.scoreB >= need),
    price: null,
    win: null,
  };
}

export async function rlcsSlateMatches(now = Date.now()): Promise<Match[]> {
  const rows = (await rlMatches(now)).filter((r) => Date.parse(r.start) > now - 36 * HOUR && Date.parse(r.start) < now + 10 * 24 * HOUR && r.teamA.name !== "TBD");
  return sortRows(rows.map(rlAsMatch)).slice(0, 40);
}

export async function customSlate(league: SportLeague): Promise<SportSlate> {
  const matches = league.id === "boxing" ? await boxingMatches() : league.id === "rlcs" ? await rlcsSlateMatches() : [];
  return { league, matches, golf: [], fetchedAt: new Date().toISOString() };
}

export async function customMatch(league: string, id: string): Promise<{ match: Match; poly: PolyEvent | null; rl: RlMatch | null } | null> {
  if (league === "boxing") {
    const e = await polyEvent(id);
    const m = e ? boxingMatch(e) : null;
    return m && e ? { match: m, poly: e, rl: null } : null;
  }
  if (league === "rlcs") {
    const r = await rlMatch(id);
    return r ? { match: rlAsMatch(r), poly: null, rl: r } : null;
  }
  return null;
}
