/**
 * Homework and edge math for a game page. Pure: every number comes from what ESPN sent
 * (moneylines, ESPN's matchup projection, last-five results, injuries). Nothing is made up.
 */
import { impliedFromAmerican } from "@/lib/chance";

/** "-150", "+130", "EVEN", "PK" → American odds, or null. */
export function parseAmerican(s: string | null | undefined): number | null {
  if (!s) return null;
  const t = s.trim().toUpperCase();
  if (t === "EVEN" || t === "EV" || t === "PK") return 100;
  const n = Number(t.replace(/[^\d+\-.]/g, ""));
  return Number.isFinite(n) && Math.abs(n) >= 100 ? n : null;
}

/** Both moneylines to no-vig chances (0–100, one decimal). Null unless both sides are posted. */
export function noVig(homeMl: string | null | undefined, awayMl: string | null | undefined): { home: number; away: number; hold: number } | null {
  const h = impliedFromAmerican(parseAmerican(homeMl));
  const a = impliedFromAmerican(parseAmerican(awayMl));
  if (h == null || a == null) return null;
  const sum = h + a;
  if (sum <= 0) return null;
  const r = (x: number) => Math.round(x * 1000) / 10;
  return { home: r(h / sum), away: r(a / sum), hold: r(sum - 1) };
}

export type EdgeRow = { side: "home" | "away"; team: string; market: number; model: number; gap: number };
export type Edge = { rows: EdgeRow[]; lean: EdgeRow | null; hold: number; text: string };

/** Gap (in points) where ESPN's projection and the price disagree enough to call out. */
export const EDGE_MIN_GAP = 3;

/**
 * ESPN's matchup projection vs the no-vig moneyline. "model" is ESPN's number, not Portal's.
 * A gap is a reason to look closer, never a guarantee.
 */
export function edgeCheck(
  projection: { home: number; away: number } | null | undefined,
  ml: { homeMl: string | null; awayMl: string | null } | null | undefined,
  teams: { home: string; away: string }
): Edge | null {
  if (!projection || !ml) return null;
  const nv = noVig(ml.homeMl, ml.awayMl);
  if (!nv) return null;
  const r1 = (x: number) => Math.round(x * 10) / 10;
  const rows: EdgeRow[] = [
    { side: "away", team: teams.away, market: nv.away, model: r1(projection.away), gap: r1(projection.away - nv.away) },
    { side: "home", team: teams.home, market: nv.home, model: r1(projection.home), gap: r1(projection.home - nv.home) },
  ];
  const best = rows.reduce((a, b) => (b.gap > a.gap ? b : a));
  const lean = best.gap >= EDGE_MIN_GAP ? best : null;
  const text = lean
    ? `ESPN's model gives ${lean.team} ${lean.model}% to win; the moneyline (vig removed) implies ${lean.market}%. That's a ${lean.gap}-point gap toward ${lean.team}.`
    : `ESPN's model and the moneyline agree within ${EDGE_MIN_GAP} points. No clear moneyline edge.`;
  return { rows, lean, hold: nv.hold, text };
}

export type FormLine = { team: string; w: number; l: number; t: number; home: string | null; away: string | null; streak: string | null; avgFor: number | null; avgAgainst: number | null };

/** Last-five summary per team from ESPN's form rows ("W"/"L"/"T", "@ BUF"/"vs BUF", "27-20"). */
export function formLines(form: { team: string; label: string; result: string; score: string }[], teams: string[]): FormLine[] {
  const out: FormLine[] = [];
  for (const team of teams) {
    const rows = form.filter((f) => f.team === team);
    if (!rows.length) continue;
    let w = 0, l = 0, t = 0, hw = 0, hl = 0, aw = 0, al = 0, fsum = 0, asum = 0, nScore = 0;
    for (const f of rows) {
      const r = f.result.trim().toUpperCase()[0];
      const away = f.label.trim().startsWith("@");
      if (r === "W") { w++; if (away) aw++; else hw++; }
      else if (r === "L") { l++; if (away) al++; else hl++; }
      else if (r === "T" || r === "D") t++;
      const m = f.score.match(/(\d+)\s*-\s*(\d+)/);
      if (m) {
        // ESPN lists the winner's score first; flip it for losses so it's always "for-against".
        const a = Number(m[1]), b = Number(m[2]);
        const hi = Math.max(a, b), lo = Math.min(a, b);
        if (r === "W") { fsum += hi; asum += lo; } else if (r === "L") { fsum += lo; asum += hi; } else { fsum += a; asum += b; }
        nScore++;
      }
    }
    let streak: string | null = null;
    const first = rows[0]?.result.trim().toUpperCase()[0];
    if (first === "W" || first === "L") {
      let n = 0;
      for (const f of rows) { if (f.result.trim().toUpperCase()[0] === first) n++; else break; }
      if (n >= 2) streak = `${first}${n}`;
    }
    const r1 = (x: number) => Math.round(x * 10) / 10;
    out.push({
      team, w, l, t,
      home: hw + hl ? `${hw}-${hl}` : null,
      away: aw + al ? `${aw}-${al}` : null,
      streak,
      avgFor: nScore ? r1(fsum / nScore) : null,
      avgAgainst: nScore ? r1(asum / nScore) : null,
    });
  }
  return out;
}
