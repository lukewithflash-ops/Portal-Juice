"use client";
/** Portal Juice's overall prop hit rate, from every graded official prop (real finals only). */
import { useEffect, useState } from "react";
import { heatColor } from "@/components/HitChip";

type T = { hits: number; misses: number; graded: number; rate: number | null };
let memo: Promise<T | null> | null = null;
const load = () => (memo ??= fetch("/api/proprecord").then((r) => (r.ok ? (r.json() as Promise<T>) : null)).catch(() => null));

export default function PropRecordPill() {
  const [t, setT] = useState<T | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    load().then((v) => live && setT(v));
    return () => { live = false; };
  }, []);
  if (t === undefined) return null;
  const rate = t && t.graded > 0 && t.rate != null ? t.rate : null;
  return (
    <div className="prop-record" data-testid="prop-record" style={rate != null ? ({ "--heat": heatColor(rate) } as React.CSSProperties) : undefined}>
      <span className="prop-record-k">Overall props</span>
      {rate != null && t ? (
        <>
          <b className="tabular">{Math.round(rate * 100)}%</b>
          <span className="tabular prop-record-n">({t.hits}/{t.graded})</span>
        </>
      ) : (
        <span className="prop-record-n">Tracking overall prop % · 0 graded yet</span>
      )}
    </div>
  );
}
