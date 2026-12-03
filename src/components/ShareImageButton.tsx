"use client";
import { useState } from "react";

/**
 * Shares a Portal-theme image plus a link that carries the signed-in user's invite code.
 * `img` is the /api/shareimg query (e.g. "type=move&league=nba&id=1&day=20261203&label=LAL @ BOS"), `path` the page it links to.
 */
export default function ShareImageButton({ img, path, label = "Share image", title = "Portal Juice" }: { img: string; path: string; label?: string; title?: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const go = async () => {
    setMsg("…");
    try {
      let url = `${location.origin}${path}`;
      try {
        const r = await fetch("/api/referral/me");
        if (r.ok) {
          const j = (await r.json()) as { code?: string };
          if (j.code) url = `${location.origin}/r/${j.code}?next=${encodeURIComponent(path)}`;
        }
      } catch {}
      const res = await fetch(`/api/shareimg?${img}&fmt=story`);
      if (!res.ok) return setMsg("No image yet.");
      const file = new File([await res.blob()], "portal-juice.png", { type: "image/png" });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (typeof nav.share === "function" && nav.canShare?.({ files: [file] })) await nav.share({ files: [file], url, title }).catch(() => {});
      else if (typeof nav.share === "function") await nav.share({ url, title }).catch(() => {});
      else await navigator.clipboard?.writeText(url);
      setMsg(typeof nav.share === "function" ? null : "Link copied");
    } catch {
      setMsg("Couldn’t share.");
    }
  };
  return (
    <span className="inline-flex items-center gap-1">
      <button type="button" onClick={go} data-testid="share-image-btn" className="text-[11px] font-bold text-[color:var(--portal-green)] hover:text-white">{label}</button>
      {msg ? <span className="text-[10px] text-zinc-400">{msg}</span> : null}
    </span>
  );
}
