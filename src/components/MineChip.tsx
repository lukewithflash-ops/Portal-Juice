"use client";
import { useEffect, useRef, useState } from "react";
import type { LivePlay } from "@/lib/live";
import { useGameLegList } from "@/components/YourPlayers";
import { mentions, shortName } from "@/lib/yourPlayers";
import { headshotFor } from "@/lib/faces";

/**
 * Your player was in the play just drawn: their leg, ticking. "Kupp 64/70.5 rec yds +12".
 * Gold level-up and HIT when the leg clears; a red glitch when the play hurt it (an Under moving up, a miss).
 */
export function MineChip({ league, play }: { league: string; play: LivePlay | null }) {
  const legs = useGameLegList();
  const last = useRef<Map<string, number>>(new Map());
  const shown = useRef<string | null>(null);
  const leg = play ? legs.find((l) => mentions(play.text, l.name)) ?? null : null;
  const [chip, setChip] = useState<{ id: string; text: string; gain: number | null; hit: boolean; hurt: boolean; face: string | null } | null>(null);
  useEffect(() => {
    // Remember every leg's value so the next play can show what it added.
    for (const l of legs) if (l.value !== null && !last.current.has(l.pickId)) last.current.set(l.pickId, l.value);
  }, [legs]);
  useEffect(() => {
    if (!play || !leg || shown.current === play.id) return;
    shown.current = play.id;
    const before = last.current.get(leg.pickId);
    const gain = leg.value !== null && before !== undefined ? leg.value - before : null;
    if (leg.value !== null) last.current.set(leg.pickId, leg.value);
    const short = shortName(leg.name);
    const lineText = leg.lineText ?? String(leg.line);
    const stat = leg.market.replace(/receiving/i, "rec").replace(/rushing/i, "rush").replace(/passing/i, "pass").replace(/yards/i, "yds").toLowerCase();
    const hit = leg.status === "cleared";
    const hurt = leg.status === "missed" || (leg.side === "Under" && (gain ?? 0) > 0) || (!!play.turnover && leg.side === "Over");
    setChip({ id: play.id, text: `${short} ${leg.value ?? "–"}/${lineText} ${stat}`, gain: gain && gain !== 0 ? gain : null, hit, hurt, face: headshotFor(league, leg.athleteId) });
    const t = setTimeout(() => setChip((c) => (c?.id === play.id ? null : c)), 4200);
    return () => clearTimeout(t);
  }, [play, leg, league]);
  if (!chip) return null;
  return (
    <div className="mt-2 flex justify-center" aria-live="polite">
      <span key={chip.id} className={"mine-chip" + (chip.hit ? " hit" : chip.hurt ? " hurt" : "")} data-testid="mine-chip">
        {chip.face ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={chip.face} alt="" referrerPolicy="no-referrer" />
        ) : (
          <span className="mine-dot" />
        )}
        <span className="tabular">{chip.text}</span>
        {chip.gain !== null ? <span className={"tabular " + (chip.hurt ? "text-[color:var(--minus)]" : "gain")}>{chip.gain > 0 ? "+" : ""}{chip.gain}</span> : null}
        {chip.hit ? <span className="hit-tag">HIT</span> : null}
      </span>
    </div>
  );
}

