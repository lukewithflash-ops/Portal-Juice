/** Pure ESPN parsers for Breakdown. No fetches, so tests can run them. */
import type { PlayerGame, Ranked } from "@/lib/breakdown";

type Dict = Record<string, unknown>;
const asDict = (v: unknown): Dict => (v && typeof v === "object" ? (v as Dict) : {});
const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v: unknown): number | null => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() && Number.isFinite(Number(v.replace(/,/g, "")))) return Number(v.replace(/,/g, ""));
  return null;
};
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Rank helper: rank 1 = highest when `desc`, else lowest. */
export function rankAll(rows: { id: string; value: number }[], desc: boolean): Map<string, Ranked> {
  const sorted = [...rows].sort((a, b) => (desc ? b.value - a.value : a.value - b.value));
  const out = new Map<string, Ranked>();
  sorted.forEach((r, i) => {
    // Ties share the better rank.
    const first = sorted.findIndex((x) => x.value === r.value);
    out.set(r.id, { value: r1(r.value), rank: (first >= 0 ? first : i) + 1, of: sorted.length });
  });
  return out;
}

export type StandRow = { id: string; ppg: number; papg: number; record: string | null };

function walkEntries(node: unknown, out: Dict[]) {
  const d = asDict(node);
  for (const e of asList(asDict(d.standings).entries)) out.push(asDict(e));
  for (const c of asList(d.children)) walkEntries(c, out);
}

/** Points for and against per game for every team, from ESPN standings. */
export function parseStandings(data: unknown): StandRow[] {
  const entries: Dict[] = [];
  walkEntries(data, entries);
  const rows: StandRow[] = [];
  for (const e of entries) {
    const id = str(asDict(e.team).id);
    if (!id) continue;
    const stat = (name: string) => {
      const s = asList(e.stats).map(asDict).find((x) => x.name === name || x.type === name);
      return s ? num(s.value) ?? num(s.displayValue) : null;
    };
    const statText = (name: string) => {
      const s = asList(e.stats).map(asDict).find((x) => x.name === name || x.type === name);
      return s ? str(s.displayValue) : null;
    };
    // Some tables (college) post wins but no losses: count games from the overall record.
    const overall = statText("overall")?.match(/^(\d+)-(\d+)(?:-(\d+))?$/);
    const overallGames = overall ? Number(overall[1]) + Number(overall[2]) + Number(overall[3] ?? 0) : null;
    const games = stat("gamesPlayed") ?? overallGames ?? ((stat("wins") ?? 0) + (stat("losses") ?? 0) + (stat("ties") ?? 0) + (stat("otLosses") ?? 0));
    const ppg = stat("avgPointsFor") ?? (games ? (stat("pointsFor") ?? NaN) / games : null);
    const papg = stat("avgPointsAgainst") ?? (games ? (stat("pointsAgainst") ?? NaN) / games : null);
    if (ppg === null || papg === null || !Number.isFinite(ppg) || !Number.isFinite(papg) || !games) continue;
    rows.push({ id, ppg, papg, record: statText("overall") });
  }
  return rows;
}

/** ESPN names the attempts half of a "made-attempted" column differently by sport. */
const ATTEMPT_ALIAS: Record<string, string[]> = {
  fieldGoalsAttempted: ["fieldGoalAttempts"],
  fieldGoalAttempts: ["fieldGoalsAttempted"],
  extraPointsAttempted: ["extraPointAttempts"],
  extraPointAttempts: ["extraPointsAttempted"],
};

/**
 * Cell for one stat name from a game-log row. ESPN packs pairs into one column ("freeThrowsMade-freeThrowsAttempted" = "3-4"):
 * the first half of the name is the made number, the second half is the attempts. Exact column names win.
 */
export function logCell(names: string[], stats: unknown[], k: string): number | null {
  let i = names.indexOf(k);
  let part = 0;
  if (i < 0) {
    for (const key of [k, ...(ATTEMPT_ALIAS[k] ?? [])]) {
      i = names.findIndex((n) => n.includes("-") && n.split("-")[0] === key);
      if (i >= 0) {
        part = 0;
        break;
      }
      i = names.findIndex((n) => n.includes("-") && n.split("-")[1] === key);
      if (i >= 0) {
        part = 1;
        break;
      }
    }
  }
  if (i < 0) return null;
  const raw = stats[i];
  if (typeof raw === "string" && /^\d+-\d+$/.test(raw)) return Number(raw.split("-")[part]);
  // A pair column that never filled in (DNP, "--") has no half to read.
  if (part === 1) return null;
  return num(raw);
}

/** Value for one game-log row. Pair columns split into made and attempted. PRA sums three columns. */
export function logValue(names: string[], stats: unknown[], key: string): number | null {
  const cell = (k: string): number | null => logCell(names, stats, k);
  const sum = (...ks: string[][]) => {
    let t = 0;
    for (const alts of ks) {
      const v = alts.map(cell).find((x) => x !== null) ?? null;
      if (v === null) return null;
      t += v;
    }
    return t;
  };
  const opt = (k: string) => cell(k) ?? 0;
  if (key === "pr") return sum(["points"], ["totalRebounds", "rebounds"]);
  if (key === "pa") return sum(["points"], ["assists"]);
  if (key === "ra") return sum(["totalRebounds", "rebounds"], ["assists"]);
  if (key === "stocks") return sum(["steals"], ["blocks"]);
  if (key === "rushRecYds") {
    if (cell("rushingYards") === null && cell("receivingYards") === null) return null;
    return opt("rushingYards") + opt("receivingYards");
  }
  if (key === "passRushYds") {
    if (cell("passingYards") === null && cell("rushingYards") === null) return null;
    return opt("passingYards") + opt("rushingYards");
  }
  if (key === "fantasy") {
    // PrizePicks-style scoring, computed per game from the game log.
    if (names.includes("points")) {
      if (cell("points") === null) return null;
      return Math.round((opt("points") + 1.2 * (cell("totalRebounds") ?? opt("rebounds")) + 1.5 * opt("assists") + 3 * opt("steals") + 3 * opt("blocks") - opt("turnovers")) * 10) / 10;
    }
    const keys = ["passingYards", "rushingYards", "receivingYards", "receptions"];
    if (keys.every((k) => cell(k) === null)) return null;
    return (
      Math.round(
        (0.04 * opt("passingYards") + 4 * opt("passingTouchdowns") - opt("interceptions") + 0.1 * opt("rushingYards") + 0.1 * opt("receivingYards") + opt("receptions") + 6 * opt("rushingTouchdowns") + 6 * opt("receivingTouchdowns") - opt("fumblesLost")) * 100
      ) / 100
    );
  }
  if (key === "pra") {
    const p = cell("points");
    const r = cell("totalRebounds") ?? cell("rebounds");
    const a = cell("assists");
    return p === null || r === null || a === null ? null : p + r + a;
  }
  if (key === "rushRecTd") {
    if (cell("rushingTouchdowns") === null && cell("receivingTouchdowns") === null) return null;
    return opt("rushingTouchdowns") + opt("receivingTouchdowns");
  }
  if (key === "anytimeTd") {
    const parts = ["rushingTouchdowns", "receivingTouchdowns", "kickReturnTouchdowns", "puntReturnTouchdowns", "interceptionTouchdowns", "defensiveTouchdowns", "returnTouchdowns"];
    if (parts.every((k) => cell(k) === null)) return null;
    return parts.reduce((s, k) => s + opt(k), 0);
  }
  return cell(key);
}

/** Player game log for one stat. Newest first. Preseason dropped. */
export function parseGameLog(data: unknown, key: string): PlayerGame[] {
  const d = asDict(data);
  const names = asList(d.names).map((x) => str(x) ?? "");
  const meta = asDict(d.events);
  const seen = new Set<string>();
  const rows: PlayerGame[] = [];
  for (const st of asList(d.seasonTypes).map(asDict)) {
    if (/preseason|spring/i.test(str(st.displayName) ?? "")) continue;
    for (const cat of asList(st.categories)) {
      for (const evRaw of asList(asDict(cat).events)) {
        const ev = asDict(evRaw);
        const eid = str(ev.eventId);
        if (!eid || seen.has(eid)) continue;
        const stats = asList(ev.stats);
        const v = logValue(names, stats, key);
        if (v === null) continue;
        seen.add(eid);
        const m = asDict(meta[eid]);
        const col = (n: string) => logValue(names, stats, n);
        rows.push({
          date: str(m.gameDate) ?? "",
          value: v,
          home: str(m.atVs) === "vs",
          opp: str(asDict(m.opponent).abbreviation) ?? "",
          carries: col("rushingAttempts"),
          targets: col("receivingTargets"),
        });
      }
    }
  }
  rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return rows;
}

