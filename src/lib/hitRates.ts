/**
 * Prop hit rates from a real game log (newest first). Pure, no network.
 * A window with no games returns n = 0 and pct = null: the UI prints "—", never a guess.
 */
export type LogGame = { date: string; value: number; home: boolean; opp: string };
export type Side = "over" | "under";
export type Window = { key: string; label: string; hit: number; n: number; pct: number | null; avg: number | null };

const r1 = (n: number) => Math.round(n * 10) / 10;

export function cleared(value: number, line: number, side: Side): boolean | null {
  if (value === line) return null; // push on a whole number
  return side === "over" ? value > line : value < line;
}

export function windowOf(key: string, label: string, games: LogGame[], line: number, side: Side): Window {
  const graded = games.map((g) => cleared(g.value, line, side));
  const hit = graded.filter((x) => x === true).length;
  const decided = graded.filter((x) => x !== null).length;
  const n = games.length;
  return {
    key,
    label,
    hit,
    n,
    pct: decided ? Math.round((hit / decided) * 100) : null,
    avg: n ? r1(games.reduce((s, g) => s + g.value, 0) / n) : null,
  };
}

/** L5, L10, L20, season, vs this opponent, home, road. */
export function hitWindows(games: LogGame[], line: number, side: Side, opp?: string | null): Window[] {
  const o = (opp ?? "").toUpperCase();
  const out = [
    windowOf("l5", "L5", games.slice(0, 5), line, side),
    windowOf("l10", "L10", games.slice(0, 10), line, side),
    windowOf("l20", "L20", games.slice(0, 20), line, side),
    windowOf("szn", "Season", games, line, side),
  ];
  if (o) out.push(windowOf("opp", `vs ${o}`, games.filter((g) => g.opp.toUpperCase() === o), line, side));
  out.push(windowOf("home", "Home", games.filter((g) => g.home), line, side));
  out.push(windowOf("road", "Road", games.filter((g) => !g.home), line, side));
  return out;
}

/** Current streak over/under the line, newest first. 0 when the latest game pushed or there is no log. */
export function hitStreak(games: LogGame[], line: number, side: Side): { kind: "hit" | "miss" | null; len: number } {
  let kind: "hit" | "miss" | null = null;
  let len = 0;
  for (const g of games) {
    const c = cleared(g.value, line, side);
    if (c === null) break;
    const k = c ? "hit" : "miss";
    if (kind === null) kind = k;
    if (k !== kind) break;
    len++;
  }
  return { kind, len };
}

/** 0 red … 125 green by hit share; grey when unknown. */
export function heatHue(pct: number | null): string {
  if (pct == null) return "rgba(255,255,255,.35)";
  return `hsl(${Math.round((pct / 100) * 125)} 95% 55%)`;
}

export type Ranked = { value: number; rank: number; of: number };
export type OppDefense = {
  passAllowed?: Ranked | null;
  rushAllowed?: Ranked | null;
  passTdAllowed?: Ranked | null;
  rushTdAllowed?: Ranked | null;
  papg?: Ranked | null;
};
export type OppRank = Ranked & { what: string; tier: "tough" | "soft" | "mid" };

/**
 * The opponent's real allowed-per-game rank for the stat this prop measures (rank 1 = fewest allowed).
 * ESPN does not publish allowed-by-position splits, so this is the closest real number; null when none fits.
 */
export function oppRankFor(league: string, stat: string, position: string | null, d: OppDefense | null): OppRank | null {
  if (!d) return null;
  const football = league === "nfl" || league === "ncaaf";
  const pos = (position ?? "").toUpperCase();
  const rb = /^(RB|HB|FB)$/.test(pos);
  const pick = (r: Ranked | null | undefined, what: string): OppRank | null => {
    if (!r || !Number.isFinite(r.rank) || !r.of) return null;
    const third = Math.ceil(r.of / 3);
    return { ...r, what, tier: r.rank <= third ? "tough" : r.rank > r.of - third ? "soft" : "mid" };
  };
  if (football) {
    if (stat === "rushingTouchdowns" || ((stat === "anytimeTd" || stat === "rushRecTd") && rb)) return pick(d.rushTdAllowed, "rush TDs allowed") ?? pick(d.papg, "points allowed");
    if (/Touchdowns|anytimeTd|rushRecTd/.test(stat)) return pick(d.passTdAllowed, "pass TDs allowed") ?? pick(d.papg, "points allowed");
    if (/passing|completion|passAtt|interception/i.test(stat)) return pick(d.passAllowed, "pass yds allowed");
    if (/rushing|rushAtt|longRush/i.test(stat)) return pick(d.rushAllowed, "rush yds allowed");
    if (/receiv|reception|longRec|target/i.test(stat)) return pick(d.passAllowed, "pass yds allowed");
    if (/rushRec|fantasy|passRush/i.test(stat)) return rb ? pick(d.rushAllowed, "rush yds allowed") : pick(d.passAllowed, "pass yds allowed");
    return pick(d.papg, "points allowed");
  }
  if (stat === "strikeouts" || stat === "earnedRuns") return null; // pitcher props: opponent offense, not defense
  const word = league === "mlb" ? "runs allowed" : league === "nhl" || /soccer|eng|esp|ger|ita|fra|usa\.1|uefa/.test(league) ? "goals allowed" : "points allowed";
  return pick(d.papg, word);
}
