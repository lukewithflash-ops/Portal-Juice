"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { cleared, heatHue, hitStreak, hitWindows, type LogGame, type OppRank, type Side } from "@/lib/hitRates";

export type PropRef = { league: string; athleteId: string; stat: string; statLabel: string; line: number; side?: Side; gameId?: string | null; name?: string; team?: string };
type Payload = {
  player: { name: string; team: string; position: string | null; headshot: string | null; games: LogGame[] } | null;
  opp: { abbr: string; rank: OppRank | null } | null;
  start: string | null;
};

const memo = new Map<string, Promise<Payload | null>>();
export function loadPropRate(p: Pick<PropRef, "league" | "athleteId" | "stat" | "gameId">): Promise<Payload | null> {
  const k = `${p.league}|${p.athleteId}|${p.stat}|${p.gameId ?? ""}`;
  let hit = memo.get(k);
  if (!hit) {
    const q = new URLSearchParams({ league: p.league, athleteId: p.athleteId, stat: p.stat });
    if (p.gameId) q.set("gameId", p.gameId);
    hit = fetch(`/api/proprate?${q}`).then((r) => (r.ok ? (r.json() as Promise<Payload>) : null)).catch(() => null);
    memo.set(k, hit);
    hit.then((v) => { if (!v) memo.delete(k); });
  }
  return hit;
}

const ord = (n: number) => {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

/** Outlier-style hit rates: L5 / L10 / L20 / season / vs opponent / home / road, a game-log bar chart vs the line, and the opponent's rank. */
export function HitRatePanel({ prop }: { prop: PropRef }) {
  const key = `${prop.league}|${prop.athleteId}|${prop.stat}|${prop.gameId ?? ""}`;
  const [got, setGot] = useState<{ k: string; d: Payload | null } | null>(null);
  const data: Payload | null | undefined = got && got.k === key ? got.d : undefined;
  const [side, setSide] = useState<Side>(prop.side ?? "over");
  const [lineSt, setLineSt] = useState<{ base: number; v: number }>({ base: prop.line, v: prop.line });
  const line = lineSt.base === prop.line ? lineSt.v : prop.line;
  const setLine = (f: (l: number) => number) => setLineSt({ base: prop.line, v: f(line) });
  const [span, setSpan] = useState<5 | 10 | 20>(10);
  useEffect(() => {
    let live = true;
    loadPropRate(prop).then((d) => live && setGot({ k: key, d }));
    return () => { live = false; };
    // key carries prop
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const games = useMemo(() => {
    const all = data?.player?.games ?? [];
    const day = data?.start?.slice(0, 10);
    return day ? all.filter((g) => !g.date || g.date < day) : all; // never count the game being checked
  }, [data]);
  const wins = useMemo(() => hitWindows(games, line, side, data?.opp?.abbr), [games, line, side, data?.opp?.abbr]);
  const streak = useMemo(() => hitStreak(games, line, side), [games, line, side]);
  const bars = games.slice(0, span).reverse();
  const top = Math.max(line * 1.6, ...bars.map((b) => b.value), 1);

  if (data === undefined) {
    return (
      <div className="space-y-2" aria-busy="true" aria-label="Loading hit rates">
        <div className="grid grid-cols-4 gap-1.5">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skel h-14 rounded-xl" />)}</div>
        <div className="skel h-32 rounded-xl" />
      </div>
    );
  }
  if (!data?.player || !games.length) {
    return <p className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[13px] text-zinc-400" data-testid="hr-empty">ESPN has no game log for this stat yet. Hit rates show here once he has played a game this season.</p>;
  }

  const r = data.opp?.rank ?? null;
  return (
    <div className="space-y-3" data-testid="hit-rate-panel">
      <div className="flex flex-wrap items-center gap-2">
        <div className="seg-group flex rounded-full bg-white/[0.06] p-0.5" role="group" aria-label="Side">
          {(["over", "under"] as const).map((s) => (
            <button key={s} type="button" onClick={() => setSide(s)} aria-pressed={side === s} className={"press rounded-full px-3 py-1 text-[12px] font-black " + (side === s ? (s === "over" ? "bg-[color:var(--plus)] text-black" : "bg-sky-400 text-black") : "text-zinc-300")}>
              {s === "over" ? "Over" : "Under"}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1" role="group" aria-label="Line">
          <button type="button" className="press grid h-8 w-8 place-items-center rounded-full bg-white/[0.08] text-lg font-black text-white" onClick={() => setLine((l) => Math.max(0, Math.round((l - 0.5) * 10) / 10))} aria-label="Lower the line">−</button>
          <span className="tabular min-w-[3.5rem] text-center text-lg font-black text-white" data-testid="hr-line">{line}</span>
          <button type="button" className="press grid h-8 w-8 place-items-center rounded-full bg-white/[0.08] text-lg font-black text-white" onClick={() => setLine((l) => Math.round((l + 0.5) * 10) / 10)} aria-label="Raise the line">+</button>
        </div>
        {line !== prop.line ? <button type="button" className="text-[11px] font-bold text-purple-200 underline" onClick={() => setLine(() => prop.line)}>Reset to {prop.line}</button> : null}
        {streak.len >= 3 ? (
          <span className={"ml-auto rounded-full px-2 py-0.5 text-[11px] font-black " + (streak.kind === "hit" ? "streak-hot" : "bg-white/10 text-zinc-300")} data-testid="hr-streak">
            {streak.kind === "hit" ? `🔥 ${streak.len} straight` : `❄️ Missed ${streak.len} straight`}
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-4 gap-1.5" data-testid="hr-windows">
        {wins.map((w) => (
          <div key={w.key} className="hr-tile rounded-xl px-1.5 py-2 text-center" style={{ ["--heat" as string]: heatHue(w.pct) } as React.CSSProperties}>
            <div className="truncate text-[9px] font-black uppercase tracking-wider text-zinc-400">{w.label}</div>
            <div className="tabular text-[17px] font-black leading-tight" style={{ color: heatHue(w.pct) }}>{w.pct == null ? "—" : `${w.pct}%`}</div>
            <div className="tabular text-[10px] font-bold text-zinc-500">{w.n ? `${w.hit}/${w.n}` : "—"}{w.avg != null ? ` · ${w.avg}` : ""}</div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">Game log vs {line}</span>
          <div className="flex gap-1" role="group" aria-label="Games shown">
            {([5, 10, 20] as const).map((n) => (
              <button key={n} type="button" onClick={() => setSpan(n)} aria-pressed={span === n} className={"chip " + (span === n ? "chip-on" : "")}>L{n}</button>
            ))}
          </div>
        </div>
        <div className="hr-chart relative flex h-32 items-end gap-[3px]" role="img" aria-label={`Last ${bars.length} games against a line of ${line}`}>
          <div className="hr-line pointer-events-none absolute inset-x-0" style={{ bottom: `${(line / top) * 100}%` }} aria-hidden><span>{line}</span></div>
          {bars.map((g, i) => {
            const c = cleared(g.value, line, side);
            return (
              <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end" title={`${g.date} ${g.home ? "vs" : "@"} ${g.opp}: ${g.value}`}>
                <span className="tabular mb-0.5 text-[9px] font-black text-zinc-300">{g.value}</span>
                <div className={"hr-bar w-full rounded-t-[4px] " + (c === true ? "is-hit" : c === false ? "is-miss" : "is-push")} style={{ height: `${Math.max(3, (g.value / top) * 100)}%`, animationDelay: `${i * 18}ms` }} />
                <span className="mt-0.5 w-full truncate text-center text-[8px] font-bold text-zinc-500">{span <= 10 ? `${g.home ? "" : "@"}${g.opp}` : ""}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5 text-[12px]" data-testid="hr-opp">
        <div className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">Opponent{data.opp ? ` · ${data.opp.abbr}` : ""}</div>
        {r ? (
          <p className="mt-1 leading-snug text-zinc-200">
            <span className={"font-black " + (r.tier === "soft" ? "text-[color:var(--plus)]" : r.tier === "tough" ? "text-[color:var(--minus)]" : "text-white")}>
              {r.tier === "soft" ? "Soft matchup" : r.tier === "tough" ? "Tough matchup" : "Middle of the league"}
            </span>{" "}
            · {r.value} {r.what} per game, {ord(r.rank)} fewest of {r.of}.
          </p>
        ) : (
          <p className="mt-1 text-zinc-500">—{data.opp ? " ESPN has no matching defense stat for this prop." : " Open from a game to see the opponent."}</p>
        )}
        <p className="mt-1 text-[10px] text-zinc-600">ESPN doesn’t publish allowed-by-position numbers, so this is the team’s allowed rank for the same stat.</p>
      </div>
      <p className="text-center text-[10px] text-zinc-600">ESPN game logs · {games.length} games this season · past games, not a promise.</p>
    </div>
  );
}

/** Bottom sheet wrapper so any prop row can open the full hit-rate view. */
export default function PropSheet({ prop, onClose }: { prop: PropRef; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <>
      <div className="sheet-scrim" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label={`${prop.name ?? "Player"} ${prop.statLabel} hit rates`} className="sheet mx-auto max-w-lg" data-testid="prop-sheet">
        <div className="mb-3 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-purple-200">Hit rates</p>
            <h2 className="truncate text-lg font-black text-white">{prop.name ?? "Player"}</h2>
            <p className="text-[12px] font-bold text-zinc-400">{prop.statLabel}{prop.team ? ` · ${prop.team}` : ""}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="press grid h-9 w-9 flex-none place-items-center rounded-full bg-white/10 text-lg text-white">×</button>
        </div>
        <HitRatePanel prop={prop} />
      </div>
    </>,
    document.body
  );
}
