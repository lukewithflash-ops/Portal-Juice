"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import PaperworkCard from "@/components/PaperworkCard";
import type { PaperworkRef } from "@/lib/paperworkOpen";

/** One global Portal Paperwork sheet. Any PlayerName tap opens it. */
export default function PaperworkHost() {
  const path = usePathname();
  const [st, setSt] = useState<{ r: PaperworkRef; path: string } | null>(null);
  const r = st && st.path === path ? st.r : null;
  const setR = (x: PaperworkRef | null) => setSt(x ? { r: x, path: location.pathname } : null);
  useEffect(() => {
    const on = (e: Event) => setSt({ r: (e as CustomEvent<PaperworkRef>).detail, path: location.pathname });
    window.addEventListener("pj:paperwork", on);
    window.__pjPaperwork = true;
    return () => {
      window.removeEventListener("pj:paperwork", on);
      window.__pjPaperwork = false;
    };
  }, []);
  useEffect(() => {
    if (!r) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setSt(null);
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = prev;
    };
  }, [r]);
  if (!r) return null;
  return createPortal(
    <>
      <div className="sheet-scrim" onClick={() => setR(null)} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label={`${r.name}: Portal Paperwork`} className="sheet pw-sheet mx-auto max-w-lg" data-testid="paperwork-sheet">
        <button type="button" onClick={() => setR(null)} aria-label="Close" className="press absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-white/10 text-lg text-white">×</button>
        <PaperworkCard r={r} inSheet />
      </div>
    </>,
    document.body
  );
}
