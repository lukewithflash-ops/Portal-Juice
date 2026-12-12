"use client";
/** One quick Portal swirl splash per session (< 0.75s), so every Portal app opens with the same mark. */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export default function PortalSplash({ name = "PORTAL JUICE" }: { name?: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    try {
      if (sessionStorage.getItem("pj-splash") === "1") return;
      sessionStorage.setItem("pj-splash", "1");
    } catch {
      return;
    }
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    setShow(true);
    const t = setTimeout(() => setShow(false), 720);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  return createPortal(
    <div className="pj-splash" aria-hidden data-testid="portal-splash" onClick={() => setShow(false)}>
      <div className="pj-splash-in">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/swirl-mark.png" alt="" width={96} height={96} />
        <b>{name}</b>
        <span>by PORTAL</span>
      </div>
    </div>,
    document.body
  );
}

/** Small "by PORTAL" mark for headers and footers. */
export function ByPortal({ className = "" }: { className?: string }) {
  return (
    <span className={"by-portal " + className} data-testid="by-portal">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/swirl-mark.png" alt="" width={14} height={14} />
      by PORTAL
    </span>
  );
}
