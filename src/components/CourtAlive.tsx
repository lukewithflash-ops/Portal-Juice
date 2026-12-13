"use client";
/**
 * Never-dead live court overlays for the full-screen view: the ⚡ mini-game (free fun, Portal coins + streak only),
 * the lull ticker (real ESPN facts), court reaction FX, and prop sub-in/out + cash alerts. Pointer-events stay off
 * everywhere except the buttons you tap. No real money anywhere.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { LivePlay, LiveSnap } from "@/lib/live";
import { currentBreak, pickChoices, resolvePick, tickerItems, type ShotType } from "@/lib/courtAlive";
import { court, useCourt, type FxKind } from "@/components/courtStore";
import { useGameLegList } from "@/components/YourPlayers";
import { mentions, shortName } from "@/lib/yourPlayers";
import { haptic } from "@/lib/native";

/** Seconds since key last changed (ticks once a second). */
export function useIdleSecs(key: string | null | undefined): number {
  const [since, setSince] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t0 = Date.now();
    setSince(t0);
    setNow(t0);
  }, [key]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return Math.max(0, Math.floor((now - since) / 1000));
}

export function MiniGame({ snap, awayColor, homeColor, idle, btnSlot = null, waitSlot = null }: { snap: LiveSnap; awayColor: string; homeColor: string; idle: number; /** Docked homes for the pill (top HUD) and the "your pick" chip (bottom dock), so neither sits on the court. */ btnSlot?: HTMLElement | null; waitSlot?: HTMLElement | null }) {
  const { pick, coins, streak } = useCourt();
  const last: LivePlay | undefined = snap.plays[snap.plays.length - 1];
  const brk = currentBreak(snap.plays);
  const choices = useMemo(() => pickChoices(snap), [snap]);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"player" | "shot">("player");
  const dismissed = useRef<string | null>(null);
  const lastId = last?.id ?? null;
  // Auto-prompt on a timeout / break, or after a 12s+ lull. Once per stoppage.
  useEffect(() => {
    if (!lastId || pick || open) return;
    if ((brk || idle >= 12) && dismissed.current !== lastId) {
      setOpen(true);
      dismissed.current = lastId;
    }
  }, [brk, idle, lastId, pick, open]);
  // Resolve against the play-by-play being shown (live or scrubbing).
  useEffect(() => {
    if (!pick) return;
    const r = resolvePick(pick, snap.plays);
    if (r) court.resolve(r);
  }, [pick, snap.plays]);
  const usePlayers = mode === "player" && choices.length >= 2;
  const choose = (p: Parameters<typeof court.pick>[0]) => {
    haptic("light");
    court.pick(p);
    setOpen(false);
  };
  const q = brk ? (usePlayers ? "Who scores first out of the " + (brk === "timeout" ? "timeout" : "break") + "?" : "First bucket out of the break?") : usePlayers ? "Who scores next?" : "Next bucket: 2PT, 3PT or free throws?";
  return (
    <>
      {btnSlot ? createPortal(<button type="button" className={"ca-mg-btn press" + (btnSlot ? " ca-docked" : "")} onClick={() => setOpen((v) => !v)} data-testid="minigame-btn" aria-expanded={open}>
        ⚡ Mini-Game{streak > 0 ? <span> 🔥{streak}</span> : null}<span className="ca-mg-coins"> 🪙{coins}</span>
      </button>, btnSlot) : <button type="button" className={"ca-mg-btn press" + (btnSlot ? " ca-docked" : "")} onClick={() => setOpen((v) => !v)} data-testid="minigame-btn" aria-expanded={open}>
        ⚡ Mini-Game{streak > 0 ? <span> 🔥{streak}</span> : null}<span className="ca-mg-coins"> 🪙{coins}</span>
      </button>}
      {pick && !open ? (waitSlot ? createPortal(<div className={"ca-mg-wait" + (waitSlot ? " ca-docked" : "")} data-testid="minigame-waiting" role="status">
          ★ Your pick: <b>{pick.kind === "player" ? shortName(pick.name) : pick.shot}</b><span className="ca-mg-wait-sub"> · next bucket</span>
          <button type="button" onClick={() => court.pick(null)} aria-label="Clear pick">✕</button>
        </div>, waitSlot) : <div className={"ca-mg-wait" + (waitSlot ? " ca-docked" : "")} data-testid="minigame-waiting" role="status">
          ★ Your pick: <b>{pick.kind === "player" ? shortName(pick.name) : pick.shot}</b><span className="ca-mg-wait-sub"> · waiting on the next bucket</span>
          <button type="button" onClick={() => court.pick(null)} aria-label="Clear pick">✕</button>
        </div>) : null}
      {open && lastId ? (
        <div className="ca-mg" role="dialog" aria-label="Mini-game" data-testid="minigame">
          <div className="ca-mg-head">
            <b>{q}</b>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close mini-game" className="ca-mg-x">✕</button>
          </div>
          {usePlayers ? (
            <div className="ca-mg-grid">
              {choices.map((c) => {
                const col = c.teamId === snap.homeId ? homeColor : awayColor;
                return (
                  <button key={c.id} type="button" className="ca-mg-pick press" style={{ ["--team" as string]: col } as React.CSSProperties} onClick={() => choose({ kind: "player", id: c.id, name: c.name, teamId: c.teamId, anchorId: lastId })} data-testid="minigame-player">
                    <i>{c.jersey ?? "–"}</i>
                    <span>{shortName(c.name)}</span>
                    <em>{c.abbr}</em>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="ca-mg-grid ca-mg-shots">
              {(["2PT", "3PT", "FT"] as ShotType[]).map((s) => (
                <button key={s} type="button" className="ca-mg-pick press" onClick={() => choose({ kind: "shot", shot: s, anchorId: lastId })} data-testid="minigame-shot">
                  <span>{s === "FT" ? "Free throws" : s}</span>
                </button>
              ))}
            </div>
          )}
          <div className="ca-mg-foot">
            {choices.length >= 2 ? (
              <button type="button" onClick={() => setMode(mode === "player" ? "shot" : "player")} className="ca-mg-toggle">{mode === "player" ? "Shot type instead" : "Pick a player"}</button>
            ) : <span />}
            <span>Free play · +25 🪙 per hit</span>
          </div>
        </div>
      ) : null}
    </>
  );
}

/** Rotates real facts while the game is stopped or quiet. Always reserves its row, so nothing jumps. */
export function LullTicker({ snap, league, idle }: { snap: LiveSnap; league: string; idle: number }) {
  const items = useMemo(() => tickerItems(snap, league), [snap, league]);
  const brk = currentBreak(snap.plays);
  const on = (!!brk || idle >= 10) && items.length > 0;
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => setI((v) => v + 1), 3200);
    return () => clearInterval(t);
  }, [on]);
  const it = items.length ? items[i % items.length] : null;
  return (
    <div className="ca-ticker" data-testid="lull-ticker" data-on={on ? "1" : undefined} aria-live="polite">
      {on && it ? (
        <span key={it.key + (i % items.length)} className={"ca-tick" + (it.webOnly ? " web-only" : "")} data-testid="lull-item">
          <span aria-hidden>{it.icon}</span> {it.text}
        </span>
      ) : null}
    </div>
  );
}

/** Court FX + toasts. Lives over the court; finds the rim on screen so 🔥/🧱 hit the hoop. */
export function CourtFx() {
  const { fx, toasts } = useCourt();
  const ref = useRef<HTMLDivElement | null>(null);
  const [rim, setRim] = useState<{ x: number; y: number }>({ x: 50, y: 18 });
  const latest = fx[fx.length - 1]?.n;
  useEffect(() => {
    const host = ref.current;
    const svg = host?.parentElement?.querySelector<SVGSVGElement>('svg[aria-label="Court"]');
    if (!host || !svg || !svg.getScreenCTM) return;
    const m = svg.getScreenCTM();
    if (!m) return;
    const pt = svg.createSVGPoint();
    pt.x = 25;
    pt.y = 5.25;
    const s = pt.matrixTransform(m);
    const r = host.getBoundingClientRect();
    if (r.width && r.height) setRim({ x: ((s.x - r.left) / r.width) * 100, y: ((s.y - r.top) / r.height) * 100 });
  }, [latest]);
  return (
    <div ref={ref} className="ca-fx" aria-hidden data-testid="court-fx">
      {fx.map((f) => <Effect key={f.n} kind={f.kind} rim={rim} />)}
      <div className="ca-toasts">
        {toasts.map((t) => <div key={t.n} className={"ca-toast ca-" + t.tone + (t.big ? " ca-big" : "")} data-testid="court-toast">{t.text}</div>)}
      </div>
    </div>
  );
}

function Effect({ kind, rim }: { kind: FxKind; rim: { x: number; y: number } }) {
  const at = { left: rim.x + "%", top: rim.y + "%" };
  if (kind === "🔥")
    return (
      <div className="ca-fire" style={at} data-testid="fx-fire">
        <i className="ca-fire-ring" />
        {Array.from({ length: 9 }, (_, i) => <b key={i} style={{ ["--a" as string]: i * 40 + "deg", animationDelay: i * 30 + "ms" } as React.CSSProperties}>🔥</b>)}
      </div>
    );
  if (kind === "🧱")
    return (
      <div className="ca-brick-wrap" style={at} data-testid="fx-brick">
        <b className="ca-brick">🧱</b>
        <i className="ca-clank">CLANK</i>
        {Array.from({ length: 6 }, (_, i) => <s key={i} className="ca-spark" style={{ ["--a" as string]: i * 60 + 15 + "deg" } as React.CSSProperties} />)}
      </div>
    );
  if (kind === "💀")
    return (
      <div className="ca-skull" data-testid="fx-skull">
        <i /><i style={{ animationDelay: "180ms" }} /><i style={{ animationDelay: "360ms" }} />
        <b>💀</b>
      </div>
    );
  return (
    <div className="ca-coins" data-testid="fx-coins">
      {Array.from({ length: 18 }, (_, i) => <b key={i} style={{ left: ((i * 37) % 100) + "%", animationDelay: (i % 6) * 90 + "ms", animationDuration: 1100 + (i % 4) * 160 + "ms" }}>{i % 3 === 0 ? "💰" : "🪙"}</b>)}
    </div>
  );
}

/** Your prop players: check-in / sub-out toasts from ESPN's on-court flag, and a gold cash flash + coin rain when a leg clears. */
export function PropWatch({ live }: { live: LiveSnap }) {
  const legs = useGameLegList();
  const prev = useRef<Map<string, { on: boolean | null; status: string }>>(new Map());
  useEffect(() => {
    const seen = prev.current;
    for (const l of legs) {
      const p = live.boxes.flatMap((b) => b.players).find((x) => (l.athleteId && x.id === l.athleteId) || mentions(x.name, l.name));
      const on = p?.active ?? null;
      const was = seen.get(l.pickId);
      if (was) {
        if (was.on !== null && on !== null && was.on !== on && live.state === "in") court.toast(on ? "⭐ " + shortName(l.name) + " checks in" : "⭐ " + shortName(l.name) + " subbed out", "cyan");
        if (was.status !== "cleared" && l.status === "cleared") {
          court.toast("💰 " + shortName(l.name) + " cleared! ✅", "gold", true);
          court.fx("💰");
        }
      }
      seen.set(l.pickId, { on, status: l.status });
    }
  }, [legs, live]);
  return null;
}
