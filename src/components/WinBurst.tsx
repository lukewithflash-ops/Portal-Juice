"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getPicks, subscribe } from "@/lib/pickStore";
import { haptic } from "@/lib/native";

/** A pick flips to W while the app is open: neon portal burst, a success tap, and a short toast. */
export default function WinBurst() {
  const seen = useRef<Map<string, string> | null>(null);
  const [win, setWin] = useState<{ key: number; text: string } | null>(null);
  useEffect(() => {
    const snap = () => new Map(getPicks().map((p) => [p.id, p.status]));
    seen.current = snap();
    const off = subscribe(() => {
      const prev = seen.current ?? new Map();
      const now = getPicks();
      const fresh = now.filter((p) => p.status === "win" && prev.has(p.id) && prev.get(p.id) !== "win");
      seen.current = new Map(now.map((p) => [p.id, p.status]));
      if (!fresh.length) return;
      haptic("success", [30, 40, 60]);
      setWin({ key: Date.now(), text: fresh.length === 1 ? `${fresh[0].subject}${fresh[0].market ? ` · ${fresh[0].market}` : ""}` : `${fresh.length} picks cashed` });
    });
    return off;
  }, []);
  useEffect(() => {
    if (!win) return;
    const t = setTimeout(() => setWin(null), 2600);
    return () => clearTimeout(t);
  }, [win]);
  if (!win) return null;
  return createPortal(
    <div key={win.key} className="win-burst pointer-events-none fixed inset-0 z-[300] grid place-items-center" role="status" aria-live="polite" data-testid="win-burst">
      <div className="win-ring" aria-hidden />
      <div className="win-sparks" aria-hidden>{Array.from({ length: 14 }, (_, k) => <span key={k} style={{ ["--a" as string]: `${k * (360 / 14)}deg` } as React.CSSProperties} />)}</div>
      <div className="win-tile rounded-3xl px-6 py-4 text-center">
        <div className="text-[44px] font-black leading-none text-[color:var(--plus)]">W</div>
        <div className="mt-1 text-[11px] font-black uppercase tracking-[0.25em] text-zinc-300">Pick graded · win</div>
        <div className="mt-1 max-w-[16rem] truncate text-[14px] font-bold text-white">{win.text}</div>
      </div>
    </div>,
    document.body
  );
}
