"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { shareLink } from "@/lib/native";

type Status = { code: string; link: string; credits: number; max: number; days: number; promoUntil: string | null };

const LS = "pj-ref";

function untilText(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) : null;
}

/** Your invite link, the count of invites that paid out, and a box for a friend's code. */
export default function InviteClient() {
  const [st, setSt] = useState<Status | null>(null);
  const [state, setState] = useState<"loading" | "out" | "in">("loading");
  const [msg, setMsg] = useState("");
  const [code, setCode] = useState("");
  const [friend, setFriend] = useState(false);

  useEffect(() => {
    let hasRef = false;
    try {
      const ref = new URLSearchParams(location.search).get("ref");
      if (ref) {
        localStorage.setItem(LS, ref);
        hasRef = true;
      }
    } catch {}
    fetch("/api/referral/me", { cache: "no-store" })
      .then(async (r) => {
        if (hasRef) setFriend(true);
        if (r.status === 401) return setState("out");
        if (!r.ok) return setState("out");
        setSt((await r.json()) as Status);
        setState("in");
      })
      .catch(() => setState("out"));
  }, []);

  async function share() {
    if (!st) return;
    const r = await shareLink({ title: "Portal Juice", text: "Free picks, public money splits and a pick tracker on Portal Juice:", url: st.link });
    setMsg(r === "copied" ? "Link copied." : "");
  }
  async function useCode(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/referral/claim", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    setMsg(r.ok ? "Thanks! Your friend's free week is on its way." : j.error ?? "Couldn't use that code.");
  }

  if (state === "loading") return <div className="h-40 animate-pulse rounded-2xl border border-white/10 bg-white/[0.03]" aria-hidden />;
  if (state === "out")
    return (
      <div className="foil-tile rounded-2xl p-4" data-testid="invite-out">
        {friend ? <p className="mb-2 text-[14px] text-zinc-200">A friend invited you to Portal Juice. Sign in with email, Google or Apple and they get a free week of VIP.</p> : null}
        <p className="text-[14px] text-zinc-300">Sign in to get your own invite link.</p>
        <Link href="/account?next=/invite" className="press mt-3 inline-block rounded-xl px-4 py-2.5 text-[14px] font-black text-black" style={{ background: "linear-gradient(135deg,#39ff14,#c026ff)" }}>Sign in</Link>
      </div>
    );
  const until = untilText(st?.promoUntil ?? null);
  return (
    <div className="space-y-3" data-testid="invite-in">
      <div className="foil-tile rounded-2xl p-4">
        <div className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">Your invite link</div>
        <div className="mt-1 break-all text-[15px] font-bold text-white">{st?.link}</div>
        <button type="button" onClick={share} className="press mt-3 rounded-xl px-4 py-2.5 text-[14px] font-black text-black" style={{ background: "linear-gradient(135deg,#39ff14,#22d3ee)" }}>Share link</button>
        <p className="mt-3 text-[12px] text-zinc-400">
          When a friend signs up with your link, you get {st?.days} free days of VIP as a promo credit. {st?.credits ?? 0} of {st?.max} counted so far{until ? ` · VIP credit runs to ${until}` : ""}.
          Your friend signs up as usual; it doesn&apos;t change what they pay or get. Credits can&apos;t be bought, sold or cashed out.
        </p>
      </div>
      <form onSubmit={useCode} className="foil-tile rounded-2xl p-4">
        <label htmlFor="ref-code" className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">Got a friend&apos;s invite code?</label>
        <div className="mt-1 flex gap-2">
          <input id="ref-code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={12} autoCapitalize="characters" className="min-w-0 flex-1 rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-[14px] uppercase text-white" placeholder="ABCD2345" />
          <button type="submit" className="press rounded-xl border border-white/15 px-4 py-2 text-[14px] font-bold text-zinc-200">Send</button>
        </div>
      </form>
      {msg ? <p className="text-[13px] text-zinc-300" role="status">{msg}</p> : null}
    </div>
  );
}
