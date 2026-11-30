"use client";
import { useState } from "react";

/** Shares the public page; its link preview is the record image. */
export default function CapperShare({ url, title }: { url: string; title: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const go = async () => {
    try {
      if (typeof navigator.share === "function") await navigator.share({ url, title }).catch(() => {});
      else {
        await navigator.clipboard?.writeText(url);
        setMsg("Link copied");
      }
    } catch {
      setMsg("Couldn’t share.");
    }
  };
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={go} className="rounded-xl bg-white/10 px-3 py-2 text-[12px] font-black text-white" data-testid="capper-share">Share</button>
      {msg ? <span className="text-[11px] text-zinc-400">{msg}</span> : null}
    </span>
  );
}
