/**
 * Broadcast layer for the live play drawing. Pure: every word and number comes from the ESPN play
 * (its type, spots, text and score flag). Nothing is invented; a play ESPN gave no place for gets a text callout only.
 */
import type { LivePlay, LiveSnap } from "@/lib/live";
import { vizFor, type VizSpec } from "@/lib/playViz";

export type CalloutTone = "gold" | "red" | "cyan" | "white";
export type Callout = { text: string; sub: string | null; tone: CalloutTone };
export type Cam = { x: number; y: number; s: number };

const who = (s: VizSpec) => s.player;

/** The big banner for a play, or null when it is just a play. */
export function calloutFor(s: VizSpec): Callout | null {
  const cap = s.caption ?? "";
  if (s.sport === "football") {
    if (s.td) return { text: "TOUCHDOWN", sub: who(s), tone: "gold" };
    if (s.turnover) return { text: /intercept/i.test(cap) ? "INTERCEPTION" : /fumble/i.test(cap) ? "FUMBLE" : "TURNOVER", sub: null, tone: "red" };
    if (s.kind === "sack") return { text: "SACK", sub: who(s), tone: "red" };
    if (s.kind === "fg") return s.good === false ? { text: "NO GOOD", sub: null, tone: "red" } : s.good ? { text: "FIELD GOAL", sub: who(s), tone: "gold" } : null;
    if (s.kind === "xp") return s.good ? { text: "EXTRA POINT", sub: null, tone: "gold" } : s.good === false ? { text: "NO GOOD", sub: null, tone: "red" } : null;
    if (s.kind === "penalty") return { text: "FLAG", sub: null, tone: "white" };
    if (s.first && (s.kind === "run" || s.kind === "pass")) return { text: "FIRST DOWN", sub: who(s), tone: "cyan" };
    if (s.big === "gain") return { text: "BIG GAIN", sub: who(s), tone: "cyan" };
    return null;
  }
  if (s.sport === "court") {
    if (s.kind === "shot" && s.made && s.points >= 3) return { text: "FROM DEEP", sub: who(s), tone: "gold" };
    if (s.kind === "shot" && s.made && /dunk/i.test(cap)) return { text: "SLAM", sub: who(s), tone: "gold" };
    if (s.kind === "block") return { text: "BLOCK", sub: who(s), tone: "cyan" };
    if (s.kind === "steal") return { text: "STEAL", sub: who(s), tone: "red" };
    return null;
  }
  if (s.sport === "rink") return s.kind === "goal" ? { text: "GOAL", sub: who(s), tone: "gold" } : s.kind === "save" ? { text: "SAVE", sub: null, tone: "cyan" } : null;
  if (s.sport === "pitch") return s.kind === "goal" ? { text: "GOAL", sub: who(s), tone: "gold" } : s.booking === "red" ? { text: "RED CARD", sub: who(s), tone: "red" } : null;
  if (s.sport === "diamond") return s.kind === "hr" ? { text: "HOME RUN", sub: who(s), tone: "gold" } : null;
  return null;
}

/** Where the camera looks while the play runs. Null = leave the resting view. viewW is how many field units the screen shows across (120 = the whole field; less on a portrait phone). */
export function cameraFor(s: VizSpec, viewW = 120): Cam | null {
  if (s.sport === "football") {
    if (s.kind === "penalty") return null;
    const span = Math.abs(s.x2 - s.x1);
    const kick = s.kind === "kickoff" || s.kind === "punt";
    if (viewW < 120) {
      // Portrait: frame the whole run of the ball, as tight as the screen allows.
      return { x: (s.x1 + s.x2) / 2, y: 27, s: Math.max(0.55, Math.min(1.5, viewW / (span + (kick ? 14 : 10)))) };
    }
    const sc = kick ? 1.12 : s.kind === "fg" || s.kind === "xp" ? 1.3 : span <= 18 ? 1.9 : span <= 40 ? 1.5 : 1.22;
    return { x: (s.x1 + s.x2) / 2, y: 27, s: sc };
  }
  if (s.sport === "court" && s.kind === "shot" && s.x !== null && s.y !== null) return { x: (s.x + 25) / 2, y: (s.y + 5) / 2, s: 1.45 };
  return null;
}

/** Where the big banner sits, in the surface's own units, with its text size. It stays inside what the camera shows. */
export function bannerSpot(s: VizSpec, cam: Cam | null, chars = 8, viewW = 120): { x: number; y: number; size: number } {
  if (s.sport === "football") {
    const sc = cam?.s ?? 1;
    const vis = viewW / sc;
    const fit = (vis * 0.86) / (chars * 0.78 + 1.8);
    const size = Math.max(2.2, Math.min(5.2, fit));
    const w = Math.max(size * 4, chars * size * 0.78 + size * 1.8) + 2;
    const hw = vis / 2;
    const mid = Math.max(hw, Math.min(120 - hw, cam?.x ?? (s.x1 + s.x2) / 2));
    const lo = mid - hw + w / 2 + 1;
    const hi = mid + hw - w / 2 - 1;
    const x = lo > hi ? mid : Math.max(lo, Math.min(hi, mid));
    // Sit in the top of the visible window, above the formation at the hash (y=27), so the name and jersey stay readable.
    const top = 27 - 54 / (2 * sc);
    const y = Math.max(size * 1.35, top + size * 1.25);
    return { x, y, size };
  }
  if (s.sport === "court") return { x: 25, y: 13, size: 2.9 };
  if (s.sport === "rink") return { x: 0, y: -20, size: 10 };
  return { x: 60, y: 18, size: 7 };
}

const norm = (v: string) => v.toLowerCase().replace(/[^a-z]/g, "");

/** Jersey number for the player ESPN named ("K.Williams", "Caleb Williams") on the acting team. Null unless exactly one box player matches. */
export function jerseyFor(snap: Pick<LiveSnap, "boxes" | "homeAbbr" | "awayAbbr">, name: string | null, side: "home" | "away" | null): string | null {
  if (!name) return null;
  const parts = name.replace(/\./g, ". ").trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return null;
  const last = norm(parts[parts.length - 1]);
  const first = norm(parts[0]);
  if (!last) return null;
  const abbr = side === "home" ? snap.homeAbbr : side === "away" ? snap.awayAbbr : null;
  const boxes = abbr ? snap.boxes.filter((b) => b.abbr === abbr) : snap.boxes;
  const hits = boxes.flatMap((b) => b.players).filter((p) => {
    const bits = p.name.trim().split(/\s+/);
    return norm(bits[bits.length - 1]) === last && norm(bits[0])[0] === first[0] && !!p.jersey;
  });
  return hits.length === 1 ? (hits[0].jersey as string) : null;
}

/** The stage's camera transform: zoom on (x, y) inside a view, never showing past the edges of the content (the whole field). */
export function camTransform(cam: Cam | null, vb: { x: number; y: number; w: number; h: number }, content: { x: number; y: number; w: number; h: number } = vb): string {
  if (!cam) return "translate(0px, 0px) scale(1) translate(0px, 0px)";
  const clampTo = (v: number, lo: number, hi: number, mid: number) => (lo > hi ? mid : Math.max(lo, Math.min(hi, v)));
  const hw = vb.w / (2 * cam.s);
  const hh = vb.h / (2 * cam.s);
  const cx = clampTo(cam.x, content.x + hw, content.x + content.w - hw, content.x + content.w / 2);
  const cy = clampTo(cam.y, content.y + hh, content.y + content.h - hh, content.y + content.h / 2);
  const mx = vb.x + vb.w / 2;
  const my = vb.y + vb.h / 2;
  return `translate(${mx}px, ${my}px) scale(${cam.s}) translate(${-cx}px, ${-cy}px)`;
}

/** The emote for a slip player's stat, chosen from the real market name on the slip. */
export function emoteFor(market: string | null | undefined): { icon: string; word: string } {
  const m = (market ?? "").toLowerCase();
  if (/touchdown|\btd\b/.test(m)) return { icon: "🏈", word: "SCORE" };
  if (/reception|receiving|catch/.test(m)) return { icon: "🙌", word: "CATCH" };
  if (/rush/.test(m)) return { icon: "💨", word: "RUN" };
  if (/pass|completion/.test(m)) return { icon: "🎯", word: "THROW" };
  if (/strikeout|\bk\b/.test(m)) return { icon: "🔥", word: "STRIKEOUT" };
  if (/home run|hits|bases|rbi/.test(m)) return { icon: "💥", word: "HIT" };
  if (/rebound/.test(m)) return { icon: "💪", word: "BOARD" };
  if (/assist/.test(m)) return { icon: "🪄", word: "DIME" };
  if (/three|3pt|3-pt/.test(m)) return { icon: "🎯", word: "FROM DEEP" };
  if (/point|pts/.test(m)) return { icon: "🏀", word: "BUCKET" };
  if (/block|steal/.test(m)) return { icon: "🛡️", word: "DEFENSE" };
  if (/goal|shot|save/.test(m)) return { icon: "🥅", word: "SHOT" };
  return { icon: "⭐", word: "MOMENT" };
}

/** How long a play stays on screen while playing, so its animation and callout finish. */
export function dwellFor(play: LivePlay, snap: LiveSnap, league: string): number {
  const spec = vizFor(play, snap, league);
  if (!spec) return 900;
  return calloutFor(spec) ? 3300 : 2300;
}

/** Plays grouped for the list: football by drive, everything else by period. Indexes are 1-based timeline positions. */
export function groupPlays(live: Pick<LiveSnap, "plays" | "drives">, football: boolean): { key: string; title: string; sub: string; score: boolean; items: { i: number; play: LivePlay }[] }[] {
  const out: { key: string; title: string; sub: string; score: boolean; items: { i: number; play: LivePlay }[] }[] = [];
  live.plays.forEach((play, n) => {
    const drive = football && play.driveId ? live.drives.find((d) => d.id === play.driveId) : null;
    const key = football && play.driveId ? "d" + play.driveId : "p" + play.period;
    let g = out[out.length - 1];
    if (!g || g.key !== key) {
      g = {
        key,
        title: drive ? `${drive.abbr}${drive.result ? " · " + (drive.resultLong || drive.result) : ""}` : periodWord(play.period),
        sub: drive ? drive.description : "",
        score: !!drive?.isScore,
        items: [],
      };
      out.push(g);
    }
    g.items.push({ i: n + 1, play });
  });
  return out;
}

export const periodWord = (p: string) => (/^\d+$/.test(p) ? `Period ${p}` : p);

/** Timeline positions where a new drive (football) or period starts: what the skip buttons jump to. */
export function markStarts(plays: Pick<LivePlay, "driveId" | "period">[], football: boolean): number[] {
  const out: number[] = [];
  plays.forEach((p, n) => {
    const prev = plays[n - 1];
    if (!prev || (football && p.driveId ? p.driveId !== prev.driveId : p.period !== prev.period)) out.push(n + 1);
  });
  return out;
}


/** Short label for a period pill: Q1–Q4 / OT (basketball, football), H1/H2 (college hoops halves), P1–P3 (hockey), 1st/2nd (soccer halves), innings. */
export function periodShort(period: string, league: string): string {
  const p = period.trim();
  const n = (p.match(/(\d+)/) ?? [])[1];
  if (/overtime|\bot\b/i.test(p)) return n && n !== "1" ? n + "OT" : "OT";
  if (/shoot/i.test(p)) return "SO";
  const soccer = !["nfl", "ncaaf", "nba", "wnba", "ncaam", "ncaaw", "nhl", "mlb"].includes(league);
  if (league === "nhl") return n ? (Number(n) > 3 ? "OT" : "P" + n) : p;
  if (league === "mlb") return n ? (/top/i.test(p) ? "▲" : /bot/i.test(p) ? "▼" : "") + n : p;
  if (soccer) return n ? (n === "1" ? "1st" : n === "2" ? "2nd" : p) : p;
  if (/half/i.test(p)) return n ? "H" + n : p;
  if (n) return Number(n) > 4 ? "OT" : "Q" + n;
  return p.length > 6 ? p.slice(0, 6) : p;
}
