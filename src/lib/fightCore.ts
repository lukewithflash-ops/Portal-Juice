import "server-only";
/**
 * ESPN core API for one UFC fight: round/clock/result, the event-level timeline (rounds, takedowns,
 * knockdowns, sub attempts; ESPN names no fighter on these), DraftKings prices, per-fighter stats and headshots.
 * /summary does not work for MMA, so this is the only fight-detail source. Every piece fails soft.
 */
import { getJson } from "@/lib/espn";

const C = "https://sports.core.api.espn.com/v2/sports/mma/leagues/ufc";

export type FightPlay = { id: string; type: string; round: number; clock: string | null };
export type FightSide = { ml: string | null; ko: string | null; sub: string | null; dec: string | null };
export type FightOdds = { provider: string; away: FightSide; home: FightSide; total: number | null; over: string | null; under: string | null };
export type FightStats = { sig: number; sigAtt: number; td: number; tdAtt: number; kd: number; subs: number; ctrl: string | null };
export type FightCore = {
  round: number;
  clock: string | null;
  rounds: number;
  result: string | null;
  plays: FightPlay[];
  odds: FightOdds | null;
  stats: { away: FightStats | null; home: FightStats | null };
  headshot: { away: string | null; home: string | null };
};

type Dict = Record<string, unknown>;
const asDict = (v: unknown): Dict => (v && typeof v === "object" ? (v as Dict) : {});
const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);
const amer = (v: unknown): string | null => {
  const d = asDict(v);
  const s = str(d.american) ?? str(d.alternateDisplayValue);
  if (s) return s;
  const n = typeof v === "number" ? v : null;
  return n != null && Math.abs(n) >= 100 ? (n > 0 ? "+" + n : String(n)) : null;
};
const athleteOf = (ref: unknown) => String(asDict(ref).$ref ?? "").match(/athletes\/(\d+)/)?.[1] ?? null;

function side(o: Dict): FightSide {
  const cur = asDict(o.current);
  const vm = asDict(cur.victoryMethod);
  const open = asDict(asDict(o.open).victoryMethod);
  return {
    ml: amer(asDict(cur.moneyLine)) ?? amer(o.moneyLine),
    ko: amer(vm.koTkoDq) ?? amer(open.koTkoDq),
    sub: amer(vm.submission) ?? amer(open.submission),
    dec: amer(vm.points) ?? amer(open.points),
  };
}

/** DraftKings prices. Core "home"/"away" do not follow scoreboard order, so sides are mapped by athlete id. Pure. */
export function parseFightOdds(data: unknown, awayId: string, homeId: string): FightOdds | null {
  const it = asDict(asList(asDict(data).items)[0]);
  if (!Object.keys(it).length) return null;
  const a = asDict(it.awayAthleteOdds);
  const h = asDict(it.homeAthleteOdds);
  const aId = athleteOf(a.athlete);
  const swap = (aId && aId === homeId) || (athleteOf(h.athlete) === awayId && aId !== awayId);
  const sa = side(swap ? h : a);
  const sh = side(swap ? a : h);
  if (!sa.ml && !sh.ml) return null;
  const ou = typeof it.overUnder === "number" ? it.overUnder : null;
  return { provider: str(asDict(it.provider).name) ?? "DraftKings", away: sa, home: sh, total: ou, over: amer(it.overOdds), under: amer(it.underOdds) };
}

export function parseFightStats(data: unknown): FightStats | null {
  const all = new Map<string, Dict>();
  for (const c of asList(asDict(asDict(data).splits).categories)) for (const s of asList(asDict(c).stats).map(asDict)) all.set(String(s.name), s);
  if (!all.size) return null;
  const v = (k: string) => num(all.get(k)?.value);
  const out = { sig: v("sigStrikesLanded"), sigAtt: v("sigStrikesAttempted"), td: v("takedownsLanded"), tdAtt: v("takedownsAttempted"), kd: v("knockDowns"), subs: v("submissions"), ctrl: str(all.get("timeInControl")?.displayValue) };
  return out.sigAtt + out.tdAtt + out.kd + out.subs > 0 ? out : null;
}

const SKIP = /^(Walkout|Tale of the tape|Staredown|Fight Open|Results)$/i;
export function parseFightPlays(data: unknown): FightPlay[] {
  return asList(asDict(data).items)
    .map(asDict)
    .map((p) => ({ id: str(p.id) ?? "", type: str(asDict(p.type).text) ?? "", round: num(asDict(p.period).number), clock: str(asDict(p.clock).displayValue) }))
    .filter((p) => p.type && !SKIP.test(p.type))
    .map((p) => ({ ...p, clock: p.clock === "-" ? null : p.clock }));
}

export async function getFightCore(cardId: string, fightId: string, awayId: string, homeId: string, roundsHint = 3): Promise<FightCore> {
  const base = C + "/events/" + cardId + "/competitions/" + fightId;
  const soft = (u: string) => getJson(u, 1).catch(() => null);
  const ok = /^\d+$/.test(cardId) && /^\d+$/.test(fightId);
  const [status, plays, odds, sa, sh, comp] = ok
    ? await Promise.all([soft(base + "/status"), soft(base + "/plays?limit=300"), soft(base + "/odds"), /^\d+$/.test(awayId) ? soft(base + "/competitors/" + awayId + "/statistics") : null, /^\d+$/.test(homeId) ? soft(base + "/competitors/" + homeId + "/statistics") : null, soft(base)])
    : [null, null, null, null, null, null];
  const st = asDict(status);
  const desc = str(asDict(comp).description);
  const rounds = Number(desc?.match(/^(\d)\s*Rnd/i)?.[1]) || roundsHint;
  const head = (id: string) => (/^\d+$/.test(id) ? "https://a.espncdn.com/i/headshots/mma/players/full/" + id + ".png" : null);
  return {
    round: num(st.period),
    clock: str(st.displayClock),
    rounds,
    result: str(asDict(st.result).displayName),
    plays: parseFightPlays(plays),
    odds: odds ? parseFightOdds(odds, awayId, homeId) : null,
    stats: { away: sa ? parseFightStats(sa) : null, home: sh ? parseFightStats(sh) : null },
    headshot: { away: head(awayId), home: head(homeId) },
  };
}
