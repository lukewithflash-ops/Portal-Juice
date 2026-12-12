"use client";

import PlayerName from "@/components/PlayerName";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import HitChip from "@/components/HitChip";
import PropRecordPill from "@/components/PropRecordPill";
import type { PropRef } from "@/components/HitRatePanel";

const PropSheet = dynamic(() => import("@/components/HitRatePanel"), { ssr: false });

export type PropHitRow = { athleteId: string; name: string; team: string; market: string; stat: string; statLabel: string; line: number; openLine: number | null };

/** A game's posted props with last-10 hit chips; tap any for the full hit-rate sheet. */
export default function GamePropsHit({ league, gameId, initial, initialProvider }: { league: string; gameId: string; initial?: PropHitRow[]; initialProvider?: string | null }) {
  const [rows, setRows] = useState<PropHitRow[] | null | undefined>(initial);
  const [provider, setProvider] = useState<string | null>(initialProvider ?? null);
  const [sheet, setSheet] = useState<PropRef | null>(null);
  const close = useCallback(() => setSheet(null), []);
  useEffect(() => {
    if (initial) return;
    let live = true;
    fetch(`/api/gameprops?league=${encodeURIComponent(league)}&id=${gameId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { props: PropHitRow[]; provider: string | null } | null) => {
        if (!live) return;
        setRows(j?.props ?? null);
        setProvider(j?.provider ?? null);
      })
      .catch(() => live && setRows(null));
    return () => { live = false; };
  }, [league, gameId, initial]);

  if (rows === undefined) return <div className="mt-2 space-y-1.5" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="skel h-10 rounded-xl" />)}</div>;
  if (!rows?.length) return <p className="mt-2 text-[12px] text-zinc-500">No player props posted for this game yet. They usually appear a day or two before kickoff.</p>;
  return (
    <div className="mt-2" data-testid="game-props-hit">
      {sheet ? <PropSheet prop={sheet} onClose={close} /> : null}
      <PropRecordPill />
      <ul className="space-y-1.5">
        {rows.map((p) => (
          <li key={`${p.athleteId}-${p.stat}`}>
            <button
              type="button"
              onClick={() => setSheet({ league, athleteId: p.athleteId, stat: p.stat, statLabel: p.statLabel, line: p.line, gameId, name: p.name, team: p.team })}
              className="press flex w-full items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-bold text-white"><PlayerName league={league} id={p.athleteId} name={p.name} team={p.team} gameId={gameId} /> <span className="text-[10px] font-bold text-zinc-500">{p.team}</span></span>
                <span className="block truncate text-[11px] text-zinc-500">{p.statLabel} {p.line}{p.openLine != null && p.openLine !== p.line ? ` · opened ${p.openLine}` : ""}</span>
              </span>
              <HitChip req={{ league, athleteId: p.athleteId, stat: p.stat, line: p.line }} />
              <span className="text-zinc-500" aria-hidden>›</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-[10px] text-zinc-600">Chips: % over in the last 10 (ESPN game logs). <span className="web-only">Lines: {provider ?? "ESPN"}.</span><span className="native-only">Lines: ESPN.</span></p>
    </div>
  );
}
