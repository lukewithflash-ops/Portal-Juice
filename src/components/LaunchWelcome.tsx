"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useIsNative } from "@/lib/useNative";

const KEY = "pj-welcome-v3";
const SLIDES = [
  { icon: "🌀", title: "Research every game in seconds", body: "Hit rates for every prop (L5, L10, L20, vs this opponent), line moves with sparklines, and a Why-the-lean on each game. Real ESPN and DraftKings numbers. Nothing made up." },
  { icon: "📈", title: "Track it like a pro", body: "Log picks and sweat them live. See units, ROI, streaks, and whether you beat the closing line. Get a ping when your pick goes live and when it grades." },
  { icon: "🔞", title: "21+ · info and fun only", body: "No real-money wagering: Portal Juice never takes a bet or holds money. For adults 21+ (18+ where legal). If betting stops being fun, call or text 1-800-GAMBLER." },
];

/** iOS app wording: ESPN numbers only, record and hit rate instead of units and ROI (App Review 2.3.6). */
const NATIVE_BODY: Record<number, string> = {
  0: "Hit rates for every prop (L5, L10, L20, vs this opponent), line moves with sparklines, and a Why-the-lean on each game. Real ESPN numbers. Nothing made up.",
  1: "Log picks and follow them live. See your record, streaks and hit rate. Get a ping when your pick goes live and when it grades.",
};

/** First open only: short onboarding with a portal burst. Portaled to body so no transformed parent traps it. */
export default function LaunchWelcome() {
  const [i, setI] = useState<number | null>(null);
  const native = useIsNative();
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        if (!localStorage.getItem(KEY) && !navigator.webdriver) setI(0);
      } catch {}
    }, 600);
    return () => clearTimeout(t);
  }, []);
  if (i === null) return null;
  const done = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
    setI(null);
  };
  const s = native && NATIVE_BODY[i] ? { ...SLIDES[i], body: NATIVE_BODY[i] } : SLIDES[i];
  const last = i === SLIDES.length - 1;
  return createPortal(
    <div className="welcome fixed inset-0 z-[200] flex items-end justify-center bg-black/70 p-4 pb-[calc(env(safe-area-inset-bottom)+20px)] backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Welcome" data-testid="welcome">
      <div className="welcome-panel relative w-full max-w-md overflow-hidden rounded-3xl p-6 text-center">
        <div className="welcome-burst" aria-hidden>{Array.from({ length: 16 }, (_, k) => <span key={k} style={{ ["--a" as string]: `${k * 22.5}deg`, animationDelay: `${(k % 4) * 60}ms` } as React.CSSProperties} />)}</div>
        <div key={i} className="welcome-icon mx-auto mb-3 grid h-20 w-20 place-items-center text-[38px]">{s.icon}</div>
        <h2 className="wordmark text-[24px] font-black">{s.title}</h2>
        <p className="mt-2 text-[15px] leading-snug text-zinc-300">{s.body}</p>
        <div className="mt-4 flex justify-center gap-1.5" aria-hidden>{SLIDES.map((_, k) => <span key={k} className="h-1.5 w-5 rounded-full" style={{ background: k === i ? "var(--portal-green)" : "rgba(255,255,255,.2)" }} />)}</div>
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={done} className="press flex-1 rounded-2xl border border-white/15 py-3 text-[14px] font-bold text-zinc-300">Skip</button>
          {last ? (
            <button type="button" onClick={done} className="press flex-[2] rounded-2xl py-3 text-[15px] font-black text-black" style={{ background: "linear-gradient(135deg,#39ff14,#c026ff)" }}>I&apos;m 21+ · Let&apos;s go</button>
          ) : (
            <button type="button" onClick={() => setI(i + 1)} className="press flex-[2] rounded-2xl py-3 text-[15px] font-black text-black" style={{ background: "linear-gradient(135deg,#39ff14,#22d3ee)" }}>Next</button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
