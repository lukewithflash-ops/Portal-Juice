"use client";
/**
 * Settings / More: "Install Portal Juice". Web only (.web-only, and never rendered for native requests).
 * Installed (standalone) shows a badge; Chrome/Android with a captured beforeinstallprompt gets a 1-tap
 * button; iOS Safari and everything else gets the two Share steps.
 */
import { useEffect, useState } from "react";
import type { InstallPromptEvent } from "@/components/InstallCapture";

type Mode = "unknown" | "installed" | "prompt" | "ios" | "other";

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className="inline-block align-[-3px]">
      <path d="M12 3v12M7 8l5-5 5 5" />
      <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className="inline-block align-[-3px]">
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}

export default function InstallCard() {
  const [mode, setMode] = useState<Mode>("unknown");
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  useEffect(() => {
    const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const sync = () => {
      const p = window.__pjPrompt ?? null;
      setPrompt(p);
      setMode(standalone ? "installed" : p ? "prompt" : ios ? "ios" : "other");
    };
    sync();
    const done = () => setMode("installed");
    window.addEventListener("pj-install-ready", sync);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("pj-install-ready", sync);
      window.removeEventListener("appinstalled", done);
    };
  }, []);

  return (
    <section className="web-only" data-testid="install-card">
      <h2 className="mb-2 px-1 text-[12px] font-semibold uppercase tracking-[0.12em] text-zinc-500">Install Portal Juice</h2>
      <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-purple-500/15 to-cyan-400/10 p-4">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon-192.png" alt="" width={44} height={44} className="h-11 w-11 rounded-xl border border-white/10" onError={(e) => ((e.currentTarget.style.display = "none"))} />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold text-white">Portal Juice on your home screen</p>
            <p className="text-[13px] text-zinc-400">Full screen, fast launch, live alerts.</p>
          </div>
          {mode === "installed" ? (
            <span className="shrink-0 rounded-full bg-[color:var(--plus)]/15 px-2.5 py-1 text-[11px] font-black text-[color:var(--plus)]" data-testid="install-installed">✓ Installed</span>
          ) : null}
        </div>
        {mode === "installed" ? (
          <p className="mt-3 text-[13px] font-bold text-[color:var(--plus)]">Installed on your home screen. You are running the app.</p>
        ) : mode === "prompt" && prompt ? (
          <button
            type="button"
            data-testid="install-button"
            className="press mt-3 w-full rounded-xl bg-[color:var(--plus)] px-4 py-3 text-[15px] font-black text-black"
            onClick={async () => {
              await prompt.prompt();
              const choice = await prompt.userChoice;
              window.__pjPrompt = undefined;
              setPrompt(null);
              setMode(choice.outcome === "accepted" ? "installed" : "other");
            }}
          >
            Install App
          </button>
        ) : (
          <ol className="mt-3 space-y-2" data-testid="install-steps">
            <li className="flex items-center gap-3 rounded-xl bg-black/30 px-3 py-2.5 text-[14px] text-white">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-400/20 text-[12px] font-black text-cyan-300">1</span>
              <span>Tap the <b>Share</b> button <span className="text-cyan-300"><ShareIcon /></span> in Safari</span>
            </li>
            <li className="flex items-center gap-3 rounded-xl bg-black/30 px-3 py-2.5 text-[14px] text-white">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-purple-400/20 text-[12px] font-black text-purple-300">2</span>
              <span>Tap <b>Add to Home Screen</b> <span className="text-purple-300"><PlusIcon /></span></span>
            </li>
            {mode === "other" ? <li className="px-1 text-[12px] text-zinc-500">On Chrome or Android, use the browser menu → Install app.</li> : null}
          </ol>
        )}
      </div>
    </section>
  );
}
