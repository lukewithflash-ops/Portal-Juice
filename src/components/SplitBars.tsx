"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { lookupSplit, type PublicSplit, type PublicSplitMarket, type SplitTarget, type SplitsBoard } from "@/lib/splitView";

const KIND: Record<string, string> = { moneyline: "ML", spread: "Spread", total: "Total" };

const empty: SplitsBoard = { at: null, leagues: {} };
const SplitsCtx = createContext<SplitsBoard>(empty);

/** Loads public splits once for a page tree (lines board, game tiles). Failures leave an empty payload. */
export function SplitsProvider({ children }: { children: ReactNode }) {
  const [board, setBoard] = useState<SplitsBoard>(empty);
  useEffect(() => {
    let on = true;
    const load = () =>
      fetch("/api/splits", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (!on || !j || typeof j !== "object" || !j.leagues || typeof j.leagues !== "object") return;
          setBoard({ at: typeof j.at === "string" ? j.at : null, leagues: j.leagues });
        })
        .catch(() => {});
    load();
    const t = setInterval(load, 120_000);
    return () => {
      on = false;
      clearInterval(t);
    };
  }, []);
  return <SplitsCtx.Provider value={board}>{children}</SplitsCtx.Provider>;
}

export function useGameSplit(lg: string, g: SplitTarget): PublicSplit | null {
  return lookupSplit(useContext(SplitsCtx), lg, g);
}

function MiniBar({ v, tone, label }: { v: number; tone: string; label: string }) {
  const n = Math.max(0, Math.min(100, v));
  return (
    <span className="flex min-w-0 flex-1 items-center gap-1">
      <span className="w-8 shrink-0 text-[10px] font-bold uppercase tracking-wider text-zinc-500">{label}</span>
      <span className="h-1.5 min-w-[2.5rem] flex-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
        <span className={"block h-full rounded-full " + tone} style={{ width: `${n}%` }} />
      </span>
      <span className="w-7 shrink-0 text-right font-bold tabular text-white">{n}%</span>
    </span>
  );
}

function Market({ m }: { m: PublicSplitMarket }) {
  return (
    <div className="space-y-1">
      {m.rows.map((r, i) => (
        <div key={r.side} className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] leading-tight">
            <span className="w-10 shrink-0 text-[10px] font-bold uppercase tracking-wider text-zinc-500">{i === 0 ? KIND[m.kind] ?? m.name : ""}</span>
            <span className="min-w-0 flex-1 truncate text-zinc-200">{r.side}</span>
            {r.sharp ? (
              <span className="shrink-0 rounded-full bg-[color:var(--gold)]/20 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-[color:var(--gold)]" data-testid="sharp-lean">
                Sharp lean
              </span>
            ) : null}
          </div>
          <div className="ml-10 flex items-center gap-2">
            <MiniBar v={r.bets} tone="bg-[color:var(--neon-violet)]" label="Bets" />
            <MiniBar v={r.handle} tone="bg-[color:var(--plus)]" label="Money" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Compact Bets % vs Money % bars. Renders nothing when there is no usable split data. */
export default function SplitBars({ split }: { split: PublicSplit | null | undefined }) {
  if (!split?.markets.length) return null;
  return (
    <div className="web-only relative z-10 mt-2.5 space-y-1.5" data-testid="split-bars" aria-label="Public money versus bets">
      <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Money vs bets · DraftKings</p>
      {split.markets.map((m) => (
        <Market key={m.kind} m={m} />
      ))}
    </div>
  );
}

/** One-game fetch for the game page (no board provider). Hidden when there is no match. */
export function GamePageSplits({ league, home, away }: { league: string; home: { abbr: string; name: string }; away: { abbr: string; name: string } }) {
  const [board, setBoard] = useState<SplitsBoard>(empty);
  useEffect(() => {
    let on = true;
    fetch("/api/splits", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!on || !j || typeof j !== "object" || !j.leagues || typeof j.leagues !== "object") return;
        setBoard({ at: typeof j.at === "string" ? j.at : null, leagues: j.leagues });
      })
      .catch(() => {});
    return () => {
      on = false;
    };
  }, []);
  return <SplitBars split={lookupSplit(board, league, { homeAbbr: home.abbr, awayAbbr: away.abbr, homeName: home.name, awayName: away.name })} />;
}
