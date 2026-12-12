import "server-only";
/**
 * Polymarket (free, no key) for fights and Rocket League: Gamma events by tag, grouped markets, and a
 * money-flow split from the v2 trades feed. Prices are implied probabilities, never invented.
 * Every fetch is cached briefly and fails soft (empty), so a Polymarket hiccup never breaks a page.
 */
export const POLY_TAG = { ufc: 279, boxing: 683, rl: 102756 } as const;

export type PolyTeam = { name: string; abbr: string; logo: string | null; color: string | null; ordering: "home" | "away" | null };
export type PolyMarket = {
  type: string;
  title: string;
  question: string;
  outcomes: string[];
  prices: number[];
  bid: number | null;
  ask: number | null;
  volume: number;
  line: number | null;
  conditionId: string | null;
  closed: boolean;
};
export type PolyEvent = {
  id: string;
  slug: string;
  title: string;
  start: string | null;
  volume: number;
  teams: PolyTeam[];
  markets: PolyMarket[];
  /** Closed RL series: "000-000|4-2|Bo7"; UFC: "0-1|Decision - Unanimous". */
  score: string | null;
  period: string | null;
  closed: boolean;
  league: string | null;
  image: string | null;
};

type Dict = Record<string, unknown>;
const asDict = (v: unknown): Dict => (v && typeof v === "object" ? (v as Dict) : {});
const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};
const jsonList = (v: unknown): unknown[] => {
  if (Array.isArray(v)) return v;
  if (typeof v !== "string") return [];
  try {
    const j = JSON.parse(v);
    return Array.isArray(j) ? j : [];
  } catch {
    return [];
  }
};

const GAMMA = "https://gamma-api.polymarket.com";
const DATA = "https://data-api.polymarket.com";

const memo = new Map<string, { at: number; p: Promise<unknown> }>();
/** One GET per URL per ttl per instance; errors are not cached. */
async function getCached(url: string, ttlMs: number): Promise<unknown> {
  const hit = memo.get(url);
  if (hit && Date.now() - hit.at < ttlMs) return hit.p;
  const p = fetch(url, {
    headers: { accept: "application/json", "accept-encoding": "gzip", "user-agent": "PortalJuice/1.0" },
    signal: AbortSignal.timeout(9_000),
    // Gamma lists can pass Next's 2 MB data-cache limit; the in-memory memo above is the cache.
    cache: "no-store",
  }).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  });
  memo.set(url, { at: Date.now(), p });
  p.catch(() => memo.delete(url));
  if (memo.size > 300) for (const k of [...memo.keys()].slice(0, 100)) memo.delete(k);
  return p;
}

export function parsePolyMarket(raw: unknown): PolyMarket | null {
  const m = asDict(raw);
  const outcomes = jsonList(m.outcomes).map((x) => String(x));
  const prices = jsonList(m.outcomePrices).map((x) => num(x) ?? NaN);
  if (outcomes.length < 2 || prices.length !== outcomes.length || prices.some((p) => !Number.isFinite(p))) return null;
  return {
    type: str(m.sportsMarketType) ?? "other",
    title: str(m.groupItemTitle) ?? str(m.question) ?? "",
    question: str(m.question) ?? "",
    outcomes,
    prices,
    bid: num(m.bestBid),
    ask: num(m.bestAsk),
    volume: num(m.volumeNum) ?? num(m.volume) ?? 0,
    line: num(m.line),
    conditionId: str(m.conditionId),
    closed: m.closed === true,
  };
}

export function parsePolyEvent(raw: unknown): PolyEvent | null {
  const e = asDict(raw);
  const id = str(e.id);
  if (!id) return null;
  const teams: PolyTeam[] = asList(e.teams).map(asDict).map((t): PolyTeam => {
    const ord = str(t.ordering);
    const color = str(t.color);
    return {
      name: str(t.name) ?? "",
      abbr: str(t.abbreviation) ?? "",
      logo: str(t.logo)?.startsWith("https://") ? (str(t.logo) as string).replace(/ /g, "%20") : null,
      color: color && /^#?[0-9a-f]{6}$/i.test(color) ? color.replace(/^#/, "") : null,
      ordering: ord === "home" || ord === "away" ? ord : null,
    };
  }).filter((t) => t.name);
  return {
    id,
    slug: str(e.slug) ?? "",
    title: str(e.title) ?? "",
    start: str(e.startTime) ?? str(asDict(e.eventMetadata).originalStart) ?? str(e.endDate),
    volume: num(e.volume) ?? 0,
    teams,
    markets: asList(e.markets).map(parsePolyMarket).filter((m): m is PolyMarket => !!m),
    score: str(e.score),
    period: str(e.period),
    closed: e.closed === true,
    league: str(asDict(e.eventMetadata).league),
    image: str(e.image),
  };
}

/** Events for one tag. Open ones, or the most recently ended closed ones. */
export async function polyEvents(tag: number, closed = false, limit = 50): Promise<PolyEvent[]> {
  const q = closed ? "&order=endDate&ascending=false" : "";
  const data = await getCached(GAMMA + "/events?tag_id=" + tag + "&closed=" + closed + "&limit=" + limit + q, 30_000).catch(() => []);
  return asList(data).map(parsePolyEvent).filter((e): e is PolyEvent => !!e);
}

export async function polyEvent(id: string): Promise<PolyEvent | null> {
  if (!/^\d+$/.test(id)) return null;
  const data = await getCached(GAMMA + "/events/" + id, 15_000).catch(() => null);
  return data ? parsePolyEvent(data) : null;
}

export const moneyline = (e: PolyEvent): PolyMarket | null => e.markets.find((m) => m.type === "moneyline") ?? null;
/** A head-to-head event (two named sides plus a moneyline), not a futures or novelty market. */
export const isHeadToHead = (e: PolyEvent) => e.teams.length >= 2 && !!moneyline(e);

/** Probability to an American price, e.g. 0.6 to "-150". Null at the extremes. */
export function probToAmerican(p: number | null | undefined): string | null {
  if (p == null || !(p > 0.01 && p < 0.99)) return null;
  return p >= 0.5 ? "-" + Math.round((100 * p) / (1 - p)) : "+" + Math.round((100 * (1 - p)) / p);
}

/** A price worth showing: a tight book or a settled-looking price. Wide, empty books are placeholders. */
export function tradable(m: PolyMarket): boolean {
  if (m.bid != null && m.ask != null && m.ask - m.bid > 0.2) return false;
  if (m.bid == null && m.ask == null && m.volume <= 0) return false;
  return true;
}

export type FlowSplit = { sides: [number, number]; pct: [number, number]; trades: number; dollars: number };

/**
 * Recent traded dollars per side for a two-outcome market (last up to 1000 trades). A SELL of side i counts
 * toward side 1 - i. Null under 20 trades, where a split says nothing.
 */
export async function polyFlow(conditionId: string | null): Promise<FlowSplit | null> {
  if (!conditionId || !/^0x[0-9a-f]+$/i.test(conditionId)) return null;
  const sides: [number, number] = [0, 0];
  let trades = 0;
  let cursor: string | null = null;
  for (let page = 0; page < 2; page++) {
    const url: string = DATA + "/v2/trades?condition=" + conditionId + "&limit=500" + (cursor ? "&cursor=" + encodeURIComponent(cursor) : "");
    const d = asDict(await getCached(url, 45_000).catch(() => null));
    const rows = asList(d.data).map(asDict);
    for (const t of rows) {
      const i = num(t.outcome_index ?? t.outcomeIndex);
      const size = num(t.size) ?? 0;
      const price = num(t.price) ?? 0;
      if (i !== 0 && i !== 1) continue;
      const usd = size * price;
      const side = String(t.side).toUpperCase() === "SELL" ? 1 - i : i;
      sides[side] += usd;
      trades++;
    }
    const pg = asDict(d.pagination);
    cursor = pg.has_more === true ? str(pg.next_cursor) : null;
    if (!cursor) break;
  }
  const dollars = sides[0] + sides[1];
  if (trades < 20 || dollars <= 0) return null;
  const a = Math.round((sides[0] / dollars) * 100);
  return { sides, pct: [a, 100 - a], trades, dollars };
}

/** Lowercase letters only, for loose name matching across feeds. */
export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
const tokens = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter((t) => t.length >= 3);

/** Same side, loosely: "Gen.G Mobil1 Racing" vs "Gen.G", "R. Conceição" vs "Roque Conceicao". */
export function sameSide(a: string, b: string): boolean {
  const x = norm(a);
  const y = norm(b);
  if (!x || !y) return false;
  if (x === y || x.includes(y) || y.includes(x)) return true;
  const ta = tokens(a);
  const tb = tokens(b);
  const lastA = ta[ta.length - 1];
  const lastB = tb[tb.length - 1];
  return !!lastA && !!lastB && lastA === lastB && lastA.length >= 4;
}

/** The Polymarket event for two named sides near a start time (within 30 hours). */
export function findEvent(events: PolyEvent[], a: string, b: string, start: string | null): PolyEvent | null {
  const t = start ? Date.parse(start) : NaN;
  let best: PolyEvent | null = null;
  for (const e of events) {
    if (!isHeadToHead(e)) continue;
    const names = e.teams.map((x) => x.name);
    const hit = names.some((n) => sameSide(n, a)) && names.some((n) => sameSide(n, b));
    if (!hit) continue;
    if (Number.isFinite(t) && e.start && Math.abs(Date.parse(e.start) - t) > 30 * 3600_000) continue;
    if (!best || e.volume > best.volume) best = e;
  }
  return best;
}

export type PropChip = { label: string; yes: number; volume: number };

/** Fight props worth a chip: distance, method, round, round total. Tight books only, Yes side shown. */
export function fightProps(e: PolyEvent): PropChip[] {
  const keep = /^(ufc_go_the_distance|ufc_method_of_victory|ufc_method_of_finish|ufc_round_of_finish|ufc_round_of_victory|totals)$/;
  return e.markets
    .filter((m) => keep.test(m.type) && tradable(m) && m.volume > 0 && !m.closed)
    .map((m) => ({ label: m.type === "totals" && m.line != null ? "Over " + m.line + " rounds" : m.title, yes: m.prices[0], volume: m.volume }))
    .sort((a, b) => b.volume - a.volume)
    .slice(0, 8);
}

/** Who a settled two-way price says won: index 0 or 1, or null while it is still open. */
export function settledWinner(m: PolyMarket | null): 0 | 1 | null {
  if (!m) return null;
  if (m.prices[0] >= 0.985) return 0;
  if (m.prices[1] >= 0.985) return 1;
  return null;
}
