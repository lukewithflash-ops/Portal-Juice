/**
 * Per-game breakdown. Pure rules over numbers that were really read (DraftKings Network money/bets split,
 * ESPN/DraftKings lines with their opens, ESPN forecast, ESPN injury statuses). Nothing is estimated or filled in:
 * a part with no data says so in `gaps` and is left out of the verdict.
 */
import type { PublicSplitMarket } from "@/lib/splitView";

export type BdInput = {
  league: string;
  away: { abbr: string; name: string };
  home: { abbr: string; name: string };
  gameId: string;
  start: string;
  state: "pre" | "in" | "post";
  splits: PublicSplitMarket[] | null;
  splitsAt: string | null;
  move: { provider: string; spreadHome: number | null; spreadHomeOpen: number | null; total: number | null; totalOpen: number | null; homeMl: number | null; awayMl: number | null; homeMlOpen: number | null; awayMlOpen: number | null } | null;
  venue: string | null;
  wx: { temp: number | null; precip: number | null; gust: number | null } | null;
  injuries: { team: string; name: string; status: string; pos?: string | null }[];
  asOf: string;
};

export type BdSharp = { kind: "spread" | "moneyline" | "total"; side: string; money: number; bets: number; gap: number; againstPublic: boolean; team: "home" | "away" | null };
export type BdMove = { kind: "spread" | "total" | "moneyline"; label: string; open: number; now: number; delta: number; notable: boolean; text: string; toward: "home" | "away" | "over" | "under" | null };
export type BdWeather = { applies: boolean; roof: boolean; text: string; flags: string[] };
export type BdInjury = { team: string; name: string; pos: string | null; status: string; key: boolean };
export type Breakdown = {
  league: string;
  gameId: string;
  label: string;
  start: string;
  state: BdInput["state"];
  sharps: BdSharp[];
  splits: PublicSplitMarket[];
  moves: BdMove[];
  weather: BdWeather | null;
  injuries: BdInjury[];
  verdict: string[];
  gaps: string[];
  asOf: string;
  splitsAt: string | null;
  /** Biggest money-minus-bets gap, biggest move size ratio: used to rank games on the slate. */
  rank: { sharp: number; move: number; weather: boolean; keyInj: number };
};

/** Roofed or retractable-roof stadiums (ESPN sends a forecast for them too, but it does not decide the game). */
const ROOFED = /mercedes-benz stadium|lucas oil|at&t stadium|nrg stadium|ford field|u\.?s\.? bank stadium|caesars superdome|allegiant stadium|state farm stadium/i;
export const isRoofed = (venue: string | null) => !!venue && ROOFED.test(venue);

const isFootball = (lg: string) => lg === "nfl" || lg === "ncaaf";
const OUTDOOR_LEAGUES = new Set(["nfl", "ncaaf", "mlb"]);
const MOVE_AT: Record<string, { spread: number; total: number }> = { nfl: { spread: 1, total: 1.5 }, ncaaf: { spread: 1.5, total: 2 }, nba: { spread: 1.5, total: 2 }, ncaab: { spread: 1.5, total: 2 }, nhl: { spread: 99, total: 0.5 }, mlb: { spread: 99, total: 0.5 } };
const KEY_POS_NFL = new Set(["QB", "RB", "WR", "TE"]);
const SEVERITY = (s: string) => (/^out|injured reserve|^ir\b/i.test(s) ? 0 : /doubtful/i.test(s) ? 1 : /questionable/i.test(s) ? 2 : /day|probable/i.test(s) ? 3 : 4);

const compact = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const nick = (s: string) => s.trim().split(/\s+/).pop()?.toLowerCase() ?? "";
const num = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10));
const sgn = (n: number) => (n > 0 ? `+${num(n)}` : n === 0 ? "PK" : num(n));
const impl = (a: number) => (a < 0 ? -a / (-a + 100) : 100 / (a + 100));

/** Which team a DK row names ("DET Lions -6.5", "ATL Falcons"), or null for Over/Under. */
export function teamOfSide(side: string, away: BdInput["away"], home: BdInput["home"]): "home" | "away" | null {
  if (/^(over|under)\b/i.test(side)) return null;
  const s = side.replace(/[+-]?\d+(\.\d+)?$/, "").trim();
  const c = compact(s);
  const hit = (t: BdInput["home"]) => c === compact(t.abbr) || c === compact(t.name) || compact(t.name).endsWith(c) || c.startsWith(compact(t.abbr)) || nick(s) === nick(t.name);
  const h = hit(home), a = hit(away);
  return h && !a ? "home" : a && !h ? "away" : null;
}

export function buildBreakdown(i: BdInput): Breakdown {
  const gaps: string[] = [];
  const label = `${i.away.abbr} @ ${i.home.abbr}`;
  const nm = (t: "home" | "away") => (t === "home" ? i.home.abbr : i.away.abbr);

  // 1. Money vs bets. Sharp lean = money beats bets by the site's existing 10 points (flag comes from splitView).
  const sharps: BdSharp[] = [];
  for (const m of i.splits ?? []) for (const r of m.rows) if (r.sharp) sharps.push({ kind: m.kind, side: r.side, money: r.handle, bets: r.bets, gap: r.handle - r.bets, againstPublic: r.bets < 50 && r.handle >= 50, team: teamOfSide(r.side, i.away, i.home) });
  sharps.sort((a, b) => b.gap - a.gap);
  if (!i.splits?.length) gaps.push(i.state === "pre" ? "DraftKings money/bets split is not posted for this game yet." : "Money/bets split is only shown before the game starts.");

  // 2. Line movement, open to current.
  const th = MOVE_AT[i.league] ?? { spread: 1.5, total: 2 };
  const moves: BdMove[] = [];
  const mv = i.move;
  if (mv) {
    if (mv.spreadHome !== null && mv.spreadHomeOpen !== null && th.spread < 99) {
      const d = Math.round((mv.spreadHome - mv.spreadHomeOpen) * 10) / 10;
      const toward = d === 0 ? null : d < 0 ? "home" : "away";
      moves.push({ kind: "spread", label: "Spread", open: mv.spreadHomeOpen, now: mv.spreadHome, delta: d, notable: Math.abs(d) >= th.spread, toward, text: `${i.home.abbr} ${sgn(mv.spreadHomeOpen)} → ${sgn(mv.spreadHome)}${toward ? ` (toward ${nm(toward)})` : ""}` });
    }
    if (mv.total !== null && mv.totalOpen !== null) {
      const d = Math.round((mv.total - mv.totalOpen) * 10) / 10;
      moves.push({ kind: "total", label: "Total", open: mv.totalOpen, now: mv.total, delta: d, notable: Math.abs(d) >= th.total, toward: d === 0 ? null : d < 0 ? "under" : "over", text: `${num(mv.totalOpen)} → ${num(mv.total)}${d ? ` (${d < 0 ? "down" : "up"} ${num(Math.abs(d))})` : ""}` });
    }
    for (const [t, now, open] of [["home", mv.homeMl, mv.homeMlOpen], ["away", mv.awayMl, mv.awayMlOpen]] as const) {
      if (now === null || open === null) continue;
      const d = Math.round((impl(now) - impl(open)) * 1000) / 10;
      moves.push({ kind: "moneyline", label: `${nm(t)} ML`, open, now, delta: d, notable: Math.abs(d) >= 3, toward: d > 0 ? t : d < 0 ? (t === "home" ? "away" : "home") : null, text: `${open > 0 ? `+${open}` : open} → ${now > 0 ? `+${now}` : now}${d ? ` (${d > 0 ? "+" : ""}${d} pts implied)` : ""}` });
    }
  }
  if (!moves.length) gaps.push("No opening line is posted to compare against.");

  // 3. Weather (outdoor sports only; roofed stadiums are labeled, not scored).
  let weather: BdWeather | null = null;
  if (OUTDOOR_LEAGUES.has(i.league)) {
    const roof = isRoofed(i.venue);
    if (i.wx) {
      const flags: string[] = [];
      if (!roof) {
        if (i.wx.precip !== null && i.wx.precip >= 50) flags.push(`${i.wx.precip}% precip`);
        if (i.wx.gust !== null && i.wx.gust >= 20) flags.push(`${i.wx.gust} mph gusts`);
        if (i.wx.temp !== null && i.wx.temp <= 32) flags.push(`${i.wx.temp}° freezing`);
        if (i.wx.temp !== null && i.wx.temp >= 90) flags.push(`${i.wx.temp}° heat`);
      }
      const parts = [i.wx.temp !== null ? `${i.wx.temp}°` : null, i.wx.precip !== null ? `${i.wx.precip}% precip` : null, i.wx.gust !== null ? `${i.wx.gust} mph gusts` : null].filter(Boolean);
      weather = { applies: !roof, roof, text: roof ? `Roofed stadium${i.venue ? ` (${i.venue.split(" · ")[0]})` : ""}: forecast ${parts.join(" · ")} does not apply.` : parts.join(" · "), flags };
    } else gaps.push(roof ? "Roofed stadium: weather does not apply." : "No forecast posted by ESPN yet.");
  }

  // 4. Injuries: listed Out/Doubtful/Questionable. Football "key" = QB/RB/WR/TE; other sports: Out/Doubtful.
  const injuries: BdInjury[] = i.injuries
    .filter((x) => SEVERITY(x.status) <= 2)
    .map((x) => {
      const pos = x.pos ?? null;
      const sev = SEVERITY(x.status);
      const key = i.league === "nfl" || i.league === "ncaaf" ? !!pos && KEY_POS_NFL.has(pos) : sev <= 1;
      return { team: x.team, name: x.name, pos, status: x.status, key };
    })
    .sort((a, b) => SEVERITY(a.status) - SEVERITY(b.status) || Number(b.key) - Number(a.key));
  if (!i.injuries.length) gaps.push("ESPN has no injury list for this game yet.");
  const keyInj = injuries.filter((x) => x.key);

  // 5. Verdict. Short, rules-based, every clause quotes a number that was read.
  const verdict: string[] = [];
  const totalMove = moves.find((m) => m.kind === "total");
  const spreadMove = moves.find((m) => m.kind === "spread");
  for (const s of sharps.slice(0, 3)) {
    let t = `Money backing ${s.side}${s.againstPublic ? " against the public" : ""}: ${s.money}% of money on ${s.bets}% of bets.`;
    if (s.kind === "spread" && s.team && spreadMove?.notable && spreadMove.toward) t += spreadMove.toward === s.team ? " The line moved the same way." : ` The line moved toward ${nm(spreadMove.toward as "home" | "away")} instead.`;
    if (s.kind === "total" && totalMove?.notable && totalMove.toward) t += totalMove.toward === (/^over/i.test(s.side) ? "over" : "under") ? " The total moved the same way." : ` The total moved ${totalMove.toward === "under" ? "down" : "up"} instead.`;
    verdict.push(t);
  }
  const wx = weather?.applies && weather.flags.length ? weather.flags.join(", ") : null;
  if (totalMove?.notable) verdict.push(`Total ${totalMove.delta < 0 ? "down" : "up"} ${num(Math.abs(totalMove.delta))} (${num(totalMove.open)} → ${num(totalMove.now)})${wx ? ` with ${wx} forecast` : ""}.`);
  else if (wx) verdict.push(`Forecast: ${wx}. Total ${totalMove ? `${num(totalMove.now)} (open ${num(totalMove.open)})` : "not compared"}.`);
  if (spreadMove?.notable && !sharps.some((s) => s.kind === "spread")) verdict.push(`Spread moved ${num(Math.abs(spreadMove.delta))} toward ${nm(spreadMove.toward as "home" | "away")} (${spreadMove.text.split(" (")[0]}).`);
  const ml = moves.filter((m) => m.kind === "moneyline" && m.notable && m.delta > 0);
  if (ml[0]) verdict.push(`${ml[0].label} shortened: ${ml[0].text}.`);
  if (keyInj.length) {
    const first = keyInj.slice(0, 3).map((x) => `${x.name}${x.pos ? ` (${x.pos})` : ""} ${x.status.toLowerCase()}`).join(", ");
    verdict.push(`Injuries: ${first}${keyInj.length > 3 ? ` +${keyInj.length - 3} more` : ""}.`);
  }
  if (!verdict.length) verdict.push(i.splits?.length || moves.length ? "Nothing stands out: no sharp lean, no notable move, no weather flag and no key injury on the lists." : "Not enough data posted yet to say anything.");

  return {
    league: i.league, gameId: i.gameId, label, start: i.start, state: i.state, sharps, splits: i.splits ?? [], moves, weather,
    injuries, verdict: verdict.slice(0, 5), gaps, asOf: i.asOf, splitsAt: i.splitsAt,
    rank: { sharp: sharps[0]?.gap ?? 0, move: Math.max(0, ...moves.filter((m) => m.kind !== "moneyline").map((m) => Math.abs(m.delta) / (m.kind === "total" ? th.total : th.spread))), weather: !!(weather?.applies && weather.flags.length), keyInj: keyInj.length },
  };
}

export type SlateRoll = {
  sharp: { b: Breakdown; s: BdSharp }[];
  moves: { b: Breakdown; m: BdMove }[];
  weather: { b: Breakdown; w: BdWeather }[];
  injuries: { b: Breakdown; x: BdInjury[] }[];
};

const LG_ORDER = ["nfl", "ncaaf", "nba", "nhl"];
const lgRank = (lg: string) => (LG_ORDER.includes(lg) ? LG_ORDER.indexOf(lg) : 9);

/** Top items across today's games: football first, then basketball, then hockey; biggest number first within a sport. Same numbers as each game's breakdown. */
export function rollup(all: Breakdown[], n = 4): SlateRoll {
  const live = all.filter((b) => b.state === "pre").sort((a, b) => lgRank(a.league) - lgRank(b.league));
  return {
    sharp: live.flatMap((b) => b.sharps.map((s) => ({ b, s }))).sort((a, b) => lgRank(a.b.league) - lgRank(b.b.league) || b.s.gap - a.s.gap).slice(0, n),
    moves: live.flatMap((b) => b.moves.filter((m) => m.notable && m.kind !== "moneyline").map((m) => ({ b, m }))).sort((a, b) => lgRank(a.b.league) - lgRank(b.b.league) || Math.abs(b.m.delta) / (b.m.kind === "total" ? 2 : 1) - Math.abs(a.m.delta) / (a.m.kind === "total" ? 2 : 1)).slice(0, n),
    weather: live.filter((b) => b.weather?.applies && b.weather.flags.length).map((b) => ({ b, w: b.weather! })).slice(0, n),
    injuries: live.map((b) => ({ b, x: b.injuries.filter((x) => x.key && (isFootball(b.league) ? x.pos === "QB" : true)) })).filter((r) => r.x.length).sort((a, b) => lgRank(a.b.league) - lgRank(b.b.league) || b.x.length - a.x.length).slice(0, n),
  };
}
