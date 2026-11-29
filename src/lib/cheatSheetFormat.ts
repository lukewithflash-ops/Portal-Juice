/** Pure formatters for the Bettor's Cheat Sheet. No fetches. Missing values are "—". */

export const DASH = "—";

export type SideId = "home" | "away";

export type RankedLike = { value: number; rank: number; of: number };

export type DefBetter = "low" | "high";

export function dash(v: string | number | null | undefined): string {
  if (v == null) return DASH;
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : DASH;
  const s = v.trim();
  return s ? s : DASH;
}

export function pct(n: number | null | undefined, digits = 0): string {
  if (n == null || !Number.isFinite(n)) return DASH;
  return `${n.toFixed(digits)}%`;
}

export function rankLabel(r: RankedLike | null | undefined, digits = 1): string {
  if (!r || !Number.isFinite(r.value) || !r.rank || !r.of) return DASH;
  const v = Number.isInteger(r.value) ? String(r.value) : r.value.toFixed(digits);
  return `${v} (${r.rank} of ${r.of})`;
}

export function formStr(form: { result: string }[] | null | undefined): string {
  if (!form?.length) return DASH;
  return form.map((g) => g.result).join("");
}

export function splitStr(form: { result: string; home?: boolean }[] | null | undefined, home: boolean): string {
  if (!form?.length) return DASH;
  const rows = form.filter((g) => g.home === home);
  if (!rows.length) return DASH;
  const w = rows.filter((g) => g.result === "W").length;
  const l = rows.filter((g) => g.result === "L").length;
  const t = rows.filter((g) => g.result === "T").length;
  return t ? `${w}-${l}-${t}` : `${w}-${l}`;
}

/** Days (and a B2B flag) between the last completed game and this one's start. */
export function restStr(lastGameIso: string | null | undefined, startIso: string | null | undefined): string {
  if (!lastGameIso || !startIso) return DASH;
  const a = Date.parse(lastGameIso);
  const b = Date.parse(startIso);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return DASH;
  const hours = (b - a) / 3_600_000;
  if (hours < 30) return "B2B";
  const days = Math.floor(hours / 24);
  if (days <= 0) return DASH;
  return `${days}d rest`;
}

export function americanStr(n: number | string | null | undefined): string {
  if (n == null || n === "") return DASH;
  const v = typeof n === "number" ? n : Number(String(n).replace(/^\+/, ""));
  if (!Number.isFinite(v)) return typeof n === "string" && n.trim() ? n.trim() : DASH;
  if (v === 100 || v === -100) return "EVEN";
  return v > 0 ? `+${Math.round(v)}` : String(Math.round(v));
}

export function lineMove(now: number | null | undefined, open: number | null | undefined, prefix = ""): string {
  if (now == null || !Number.isFinite(now)) return DASH;
  const cur = `${prefix}${now > 0 ? `+${now}` : String(now)}`.replace(/^\+$/, "+0");
  if (open == null || !Number.isFinite(open) || open === now) return cur;
  const was = `${prefix}${open > 0 ? `+${open}` : String(open)}`;
  return `${cur} (open ${was})`;
}

export function spreadFor(homeAbbr: string, awayAbbr: string, spreadHome: number | null | undefined): string {
  if (spreadHome == null || !Number.isFinite(spreadHome)) return DASH;
  if (spreadHome === 0) return `PK ${homeAbbr}`;
  if (spreadHome < 0) return `${homeAbbr} ${spreadHome}`;
  return `${awayAbbr} ${-spreadHome}`;
}

/** Which side is better on this stat. Ties and missing values have no edge. */
export function statEdge(home: number | null | undefined, away: number | null | undefined, better: DefBetter): SideId | null {
  if (home == null || away == null || !Number.isFinite(home) || !Number.isFinite(away) || home === away) return null;
  if (better === "low") return home < away ? "home" : "away";
  return home > away ? "home" : "away";
}

export type AngleDef = {
  key: string;
  label: string;
  homeRank: number | null;
  awayRank: number | null;
  of: number | null;
  better: DefBetter;
};

export type AnglePlayer = {
  name: string;
  team: SideId;
  category: string | null;
};

/** Map a leader category to a defense-stat key we may have on the sheet. */
export function defenseKeyForCategory(category: string | null | undefined): string | null {
  const c = (category ?? "").toLowerCase();
  if (!c) return null;
  if (/receiv|catch|targets|yards from scrimmage/.test(c)) return "passYds";
  if (/pass(ing)?/.test(c) && !/pass protect|sacks allowed/.test(c)) return "passYds";
  if (/rush|carries|yards per carry/.test(c)) return "rushYds";
  if (/points|scoring|ppg/.test(c)) return "ptsAllowed";
  if (/three|3-?p|3pt/.test(c)) return "opp3p";
  if (/field goal|fg%|field-goal/.test(c)) return "oppFg";
  if (/goal/.test(c) && !/field goal|against/.test(c)) return "gaa";
  if (/hit|batting|avg|ops|rbi|home run/.test(c)) return "era";
  return null;
}

/** Bottom/top band: bottom 10 of 20+ teams, else bottom 3 of 10+, else first/last. */
export function notableRank(rank: number, of: number): "tough" | "soft" | null {
  if (!rank || !of || of < 4) return null;
  const topN = of >= 20 ? 10 : of >= 10 ? 3 : 1;
  if (rank <= topN) return "tough";
  if (rank > of - topN) return "soft";
  return null;
}

export function playerAngle(player: AnglePlayer, defense: AngleDef[], oppAbbr: string): string | null {
  const key = defenseKeyForCategory(player.category);
  if (!key) return null;
  const row = defense.find((d) => d.key === key);
  if (!row) return null;
  const rank = player.team === "home" ? row.awayRank : row.homeRank;
  const of = row.of;
  if (rank == null || of == null) return null;
  const kind = notableRank(rank, of);
  if (!kind) return null;
  const cat = player.category ? ` (${player.category})` : "";
  const tone = kind === "soft" ? "a softer" : "a tough";
  return `${player.name}${cat} vs ${oppAbbr} ${row.label}, ${rank} of ${of} — ${tone} matchup`;
}

export function starterLine(p: { name: string; hand: string | null; era: number | null; eraRank: string | null; whip: number | null; record: string | null; recent: { date: string; ip: number; er: number; k: number; opp: string }[] } | null): {
  name: string;
  hand: string;
  era: string;
  whip: string;
  record: string;
  recent: string;
} | null {
  if (!p) return null;
  const recent = p.recent.length
    ? p.recent
        .slice(0, 3)
        .map((g) => {
          const day = g.date ? g.date.slice(5, 10) : "";
          return `${day ? day + " " : ""}vs ${g.opp || DASH}: ${g.ip} IP, ${g.er} ER, ${g.k} K`;
        })
        .join(" · ")
    : DASH;
  return {
    name: p.name,
    hand: dash(p.hand),
    era: p.era == null ? DASH : p.eraRank ? `${p.era} (${p.eraRank})` : String(p.era),
    whip: p.whip == null ? DASH : String(p.whip),
    record: dash(p.record),
    recent,
  };
}
