import "server-only";
import { unstable_cache } from "next/cache";
import { chatEnabled, redis } from "@/lib/chat";
import { getLive, getSlate } from "@/lib/espn";
import { statLabel } from "@/lib/breakdown";
import { bestPropsRecord, gradeBestProp, rankBestProps, type BestProp, type BestPropsDay, type BestPropsRecord, type Candidate } from "@/lib/bestProps";
import { legStat, playerByName } from "@/lib/tracker";
import { gameLegRows } from "@/lib/topPicks";

const KEY = "pj:bestprops";
const MAX_GAMES = 16;

/** Every pre-game prop we can check across today's slate, ranked. Games already started are never considered. */
async function build(day: string): Promise<BestProp[]> {
  const slate = await getSlate();
  const games = slate.games.filter((g) => g.state === "pre" && Date.parse(g.start) > Date.now()).slice(0, MAX_GAMES);
  const rows: Candidate[] = [];
  let next = 0;
  const worker = async () => {
    while (next < games.length) {
      const g = games[next++];
      const { rows: legs } = await gameLegRows(g.league, g.id, 10).catch(() => ({ rows: [] as Awaited<ReturnType<typeof gameLegRows>>["rows"] }));
      for (const r of legs) {
        if (r.leg.kind !== "prop") continue;
        rows.push({
          leg: r.leg,
          report: r.report,
          recent: r.recent ? { hits: r.recent.hits, games: r.recent.games } : null,
          matchup: `${g.away.abbr} @ ${g.home.abbr}`,
          start: g.start,
          team: r.report.mark?.abbr ?? null,
          statLabel: statLabel(g.league, r.leg.stat),
        });
      }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return rankBestProps(rows, day);
}

const ranked = (day: string) => unstable_cache(() => build(day), ["pj-bestprops-v1", day], { revalidate: 900 })();

async function days(): Promise<BestPropsDay[]> {
  const raw = (await redis(["HGETALL", KEY])) as string[] | null;
  const out: BestPropsDay[] = [];
  for (let i = 1; raw && i < raw.length; i += 2) {
    try {
      out.push(JSON.parse(raw[i]) as BestPropsDay);
    } catch {
      /* skip */
    }
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

/** Grade every stored pick whose game is final, from the real box score. Returns how many were settled. */
export async function settleBestProps(): Promise<number> {
  if (!chatEnabled()) return 0;
  let n = 0;
  const snaps = new Map<string, Awaited<ReturnType<typeof getLive>>>();
  for (const d of await days()) {
    let changed = false;
    for (const p of d.picks) {
      if (p.result) continue;
      const k = `${p.league}/${p.gameId}`;
      if (!snaps.has(k)) snaps.set(k, await getLive(p.league, p.gameId).catch(() => null));
      const snap = snaps.get(k);
      if (!snap || snap.state !== "post") continue;
      const who = playerByName(snap.boxes, p.name, p.athleteId);
      if (!who) continue;
      const v = legStat(snap, who, p.statLabel, p.league);
      if (v === null) {
        // He never played: the pick is void, not a loss.
        if (who.played === false) {
          p.result = "P";
          p.actual = null;
          p.dnp = true;
          changed = true;
          n++;
        }
        continue;
      }
      p.actual = v;
      p.result = gradeBestProp(p, v);
      if (p.result) {
        changed = true;
        n++;
      }
    }
    if (changed) await redis(["HSET", KEY, d.date, JSON.stringify(d)]);
  }
  return n;
}

export type BestPropsView = {
  day: string;
  picks: BestProp[];
  /** True once the day's list is stored. It never changes after that. */
  locked: boolean;
  lockedAt: string | null;
  /** False when there is no store: picks are live and not graded. */
  tracked: boolean;
  record: BestPropsRecord;
  past: BestPropsDay[];
  note: string | null;
};

/** Lock the day's list on first call (HSETNX), grade what is final, return today's list and the real record. */
export async function bestPropsToday(day: string): Promise<BestPropsView> {
  const empty = bestPropsRecord([]);
  const picks = await ranked(day).catch(() => [] as BestProp[]);
  if (!chatEnabled()) {
    return { day, picks, locked: false, lockedAt: null, tracked: false, record: empty, past: [], note: picks.length ? null : "No props clear the bar yet today." };
  }
  try {
    await settleBestProps().catch(() => 0);
    let stored = (await redis(["HGET", KEY, day])) as string | null;
    if (!stored) {
      // Lock only picks whose game has not started, so the list can never be chosen after the fact.
      const open = picks.filter((p) => Date.parse(p.start) > Date.now());
      if (open.length) {
        const fresh: BestPropsDay = { date: day, lockedAt: new Date().toISOString(), picks: open };
        await redis(["HSETNX", KEY, day, JSON.stringify(fresh)]);
        stored = (await redis(["HGET", KEY, day])) as string | null;
      }
    }
    const today = stored ? (JSON.parse(stored) as BestPropsDay) : null;
    const all = await days();
    const record = bestPropsRecord(all);
    const past = all.filter((d) => d.date !== day).slice(0, 5);
    return {
      day,
      picks: today?.picks ?? [],
      locked: !!today,
      lockedAt: today?.lockedAt ?? null,
      tracked: true,
      record,
      past,
      note: today ? null : "No props clear the bar yet today.",
    };
  } catch {
    return { day, picks, locked: false, lockedAt: null, tracked: false, record: empty, past: [], note: picks.length ? null : "No props clear the bar yet today." };
  }
}
