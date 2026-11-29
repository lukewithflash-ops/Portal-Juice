"use client";
import { useEffect, useState } from "react";
import MatchupCompare, { MatchupTeaser } from "@/components/MatchupCompare";
import { isSheetTeaser, type SheetPayload, type SheetTeaser } from "@/lib/cheatSheetShared";
import { useVip } from "@/lib/vipClient";

export default function MatchupOnGame({ league, id }: { league: string; id: string }) {
  const me = useVip();
  const [data, setData] = useState<SheetPayload | SheetTeaser | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let gone = false;
    fetch(`/api/cheatsheet?lg=${encodeURIComponent(league)}&id=${encodeURIComponent(id)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j: SheetPayload | SheetTeaser) => { if (!gone) setData(j); })
      .catch(() => { if (!gone) setErr(true); });
    return () => { gone = true; };
  }, [league, id, me.vip, me.signedIn]);

  if (err && !data) return null;
  if (!data) return <div className="skel h-28 rounded-2xl" />;
  if (isSheetTeaser(data)) return <MatchupTeaser />;
  const row = data.games[0];
  if (!row) return null;
  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-3" data-testid="game-matchup">
      <h2 className="mb-1 text-[12px] font-semibold uppercase tracking-[0.12em] text-zinc-500">Matchup compare</h2>
      <MatchupCompare row={row} />
    </section>
  );
}
