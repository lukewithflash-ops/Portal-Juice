"use client";
/**
 * Floating live chat over the game: the newest messages slide up bottom-left and fade after a few seconds,
 * with a slim type bar and one-tap reaction bursts, so you never leave the play. Squad members glow.
 * Mode (All / Squad / Off) is saved on this device as "pj-chat-hud". Tap a message for the full chat.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { openGameChat } from "@/components/GameChatDock";
import { haptic } from "@/lib/native";
import { court } from "@/components/courtStore";

type HudMsg = { id: string; handle: string; text: string; ts: number; kind: "msg" | "sys"; mine?: boolean; squad?: boolean };
export type HudMode = "all" | "squad" | "off";
const KEY = "pj-chat-hud";
const FOLLOWS = "pj-follows";
const FADE_MS = 6000;
const REACTIONS = ["🔥", "💀", "🧱", "💰"] as const;

function readMode(): HudMode {
  try {
    const v = localStorage.getItem(KEY);
    return v === "squad" || v === "off" ? v : "all";
  } catch {
    return "all";
  }
}
function readFollows(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(FOLLOWS) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 500) : [];
  } catch {
    return [];
  }
}

export default function GameChatHud({ league, id, variant = "stage" }: { league: string; id: string; variant?: "stage" | "page" }) {
  const base = `/api/gamechat/${encodeURIComponent(league)}/${encodeURIComponent(id)}`;
  const [mode, setModeState] = useState<HudMode>("all");
  const [msgs, setMsgs] = useState<HudMsg[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [text, setText] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [bursts, setBursts] = useState<{ k: number; e: string; x: number }[]>([]);
  const [follows, setFollows] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const arrived = useRef<Map<string, number>>(new Map());
  const burstN = useRef(0);

  useEffect(() => {
    setModeState(readMode());
    setFollows(readFollows());
  }, []);
  const setMode = (m: HudMode) => {
    setModeState(m);
    try {
      localStorage.setItem(KEY, m);
    } catch {}
    haptic("light");
  };

  const load = useCallback(async () => {
    const j = await fetch(base, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!j) return;
    if (!j.enabled) {
      setEnabled(false);
      return;
    }
    setEnabled(true);
    setSignedIn(!!j.signedIn);
    const list = ((j.msgs ?? []) as HudMsg[]).filter((m) => m && m.kind === "msg" && typeof m.text === "string" && m.text.trim());
    const t = Date.now();
    for (const m of list) if (!arrived.current.has(m.id)) arrived.current.set(m.id, t);
    setMsgs(list.slice(-30));
  }, [base]);

  useEffect(() => {
    if (mode === "off") return;
    let stop = false;
    let t: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (!document.hidden) await load();
      if (!stop) t = setTimeout(tick, 4000);
    };
    t = setTimeout(tick, 0);
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [load, mode]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const pool = msgs.filter((m) => mode === "all" || m.squad || m.mine);
  const max = variant === "page" ? 2 : 4;
  const visible = mode === "off" ? [] : pool.filter((m) => now - (arrived.current.get(m.id) ?? 0) < FADE_MS).slice(-max);

  function burst(e: (typeof REACTIONS)[number]) {
    haptic("light");
    court.fx(e);
    const k = ++burstN.current;
    setBursts((b) => [...b.slice(-10), { k, e, x: Math.round(Math.random() * 28) }]);
    setTimeout(() => setBursts((b) => b.filter((x) => x.k !== k)), 1700);
  }

  async function send(ev?: React.FormEvent) {
    ev?.preventDefault();
    const t = text.trim();
    if (!t) return;
    setErr(null);
    setText("");
    const r = await fetch(base, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: t }) }).catch(() => null);
    if (!r || !r.ok) {
      const j = r ? await r.json().catch(() => ({})) : {};
      setErr((j as { error?: string }).error ?? (r?.status === 401 ? "Open chat to join first." : "Didn't send."));
      setText(t);
      return;
    }
    haptic("light");
    load();
  }

  async function follow(handle: string) {
    if (follows.includes(handle)) return;
    const next = [...follows, handle];
    setFollows(next);
    try {
      localStorage.setItem(FOLLOWS, JSON.stringify(next));
    } catch {}
    haptic("success");
    if (signedIn) fetch("/api/friends", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "add", handle }) }).catch(() => {});
  }

  if (!enabled) return null;
  return (
    <div className={"gch gch-" + variant} data-testid="chat-hud" data-mode={mode}>
      <div className="gch-bursts" aria-hidden>
        {bursts.map((b) => (
          <span key={b.k} className="gch-burst" style={{ left: b.x + "px" }}>{b.e}</span>
        ))}
      </div>
      <ul className="gch-feed" aria-live="polite" aria-label="Live chat">
        {visible.map((m) => {
          const age = now - (arrived.current.get(m.id) ?? now);
          const fading = age > FADE_MS - 1500;
          const followed = follows.includes(m.handle);
          return (
            <li key={m.id} className={"gch-msg" + (m.squad ? " gch-squad" : "") + (m.mine ? " gch-mine" : "") + (fading ? " gch-fade" : "")}>
              <button type="button" className="gch-name" onClick={() => (m.mine ? null : follow(m.handle))} aria-label={m.mine ? "You" : followed ? `Following @${m.handle}` : `Follow @${m.handle}`}>
                {m.squad ? <span className="gch-pip" aria-hidden /> : null}@{m.handle}
                {!m.mine ? <span className={"gch-follow" + (followed ? " on" : "")}>{followed ? "✓" : "+"}</span> : null}
              </button>
              <button type="button" className="gch-text" onClick={() => openGameChat()}>{m.text.length > 90 ? m.text.slice(0, 89) + "…" : m.text}</button>
            </li>
          );
        })}
      </ul>
      <div className="gch-bar">
        <div className="gch-modes" role="radiogroup" aria-label="Chat overlay">
          {(["all", "squad", "off"] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={mode === k} onClick={() => setMode(k)} className={"gch-mode" + (mode === k ? " on" : "")} data-testid={"chat-hud-" + k}>
              {k === "all" ? "All" : k === "squad" ? "Squad" : "Off"}
            </button>
          ))}
        </div>
        {variant === "stage" && mode !== "off" ? (
          <>
            <form onSubmit={send} className="gch-type">
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder={signedIn ? "Say something…" : "Tap Chat to join"} aria-label="Type a chat message" enterKeyHint="send" />
            </form>
            <div className="gch-rx">
              {REACTIONS.map((e) => (
                <button key={e} type="button" onClick={() => burst(e)} aria-label={"React " + e} data-testid={"react-" + e}>{e}</button>
              ))}
            </div>
          </>
        ) : null}
      </div>
      {err ? <p className="gch-err">{err}</p> : null}
    </div>
  );
}
