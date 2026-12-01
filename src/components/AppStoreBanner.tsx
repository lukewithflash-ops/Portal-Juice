"use client";

import { useEffect, useState } from "react";
import { APP_STORE_URL } from "@/lib/appStore";
import { isNativeApp } from "@/lib/native";

const KEY = "pj-appbanner-hide";
const DAYS = 30;

function onIos(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/**
 * "Get the iPhone app" bar for iPhone and iPad browsers. Rendered only when the layout says the app is live;
 * never inside the iOS app (also hidden by the .web-only CSS before hydration). Dismiss hides it for 30 days.
 */
export default function AppStoreBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        if (isNativeApp() || !onIos() || navigator.webdriver) return;
        const at = Number(localStorage.getItem(KEY)) || 0;
        if (Date.now() - at < DAYS * 86400000) return;
        setShow(true);
      } catch {}
    }, 0);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  return (
    <div className="web-only mb-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2.5" data-testid="app-store-banner">
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-bold text-white">Get the iPhone app</div>
        <div className="text-[12px] text-zinc-400">Live picks, money splits and your slip tracker.</div>
      </div>
      <a href={APP_STORE_URL} className="press shrink-0 rounded-full px-4 py-2 text-[13px] font-black text-black" style={{ background: "linear-gradient(135deg,#39ff14,#22d3ee)" }}>Get</a>
      <button
        type="button"
        aria-label="Dismiss"
        className="press shrink-0 px-1 text-[18px] leading-none text-zinc-500"
        onClick={() => {
          try {
            localStorage.setItem(KEY, String(Date.now()));
          } catch {}
          setShow(false);
        }}
      >
        ×
      </button>
    </div>
  );
}
