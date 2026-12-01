"use client";

import { useEffect } from "react";

const LS = "pj-ref";

/**
 * After an invite link, the new account claims the code once it is signed in. Only runs when an invite code was
 * saved (cookie from /r/CODE or the invite page), so it costs nothing for everyone else.
 */
export default function ReferralClaim() {
  useEffect(() => {
    let code: string | null = null;
    try {
      code = localStorage.getItem(LS) || decodeURIComponent(document.cookie.match(/(?:^|; )pj_ref=([^;]*)/)?.[1] ?? "") || null;
      if (!code || sessionStorage.getItem("pj-ref-tried")) return;
      sessionStorage.setItem("pj-ref-tried", "1");
    } catch {
      return;
    }
    const done = () => {
      try {
        localStorage.removeItem(LS);
      } catch {}
      document.cookie = "pj_ref=; path=/; max-age=0; samesite=lax; secure";
    };
    fetch("/api/referral/claim", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) })
      .then(async (r) => {
        const j = (await r.json().catch(() => ({}))) as { error?: string };
        if (!r.ok && r.status !== 401 && /^Sign in/.test(j.error ?? "")) return; // device-only account: keep the code, retry next session
        if (r.status === 401) {
          try {
            sessionStorage.removeItem("pj-ref-tried");
          } catch {}
          return; // not signed in yet: keep the code for later
        }
        done();
      })
      .catch(() => {});
  }, []);
  return null;
}
