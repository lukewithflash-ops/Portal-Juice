"use client";
/**
 * Full-screen play-by-play. Every play ESPN sent for this game is one step on a timeline you can play, pause,
 * scrub, step and jump to live. The picture is the portal broadcast field drawn from that play's real ESPN
 * spot and text. Chat, box score / team stats and your slip open as slide-up sheets without leaving.
 */
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { LivePlay, LiveSnap } from "@/lib/live";
import { replaySnap } from "@/lib/emotes";
import { dwellFor, groupPlays, markStarts } from "@/lib/broadcast";
import BoxScore from "@/components/BoxScore";
import { BetsDock } from "@/components/YourPlayers";
import { openGameChat, useGameChatUnread } from "@/components/GameChatDock";

const noSub = () => () => {};
const subPortrait = (cb: () => void) => {
  const m = window.matchMedia("(max-aspect-ratio: 1/1)");
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
const isPortrait = () => window.matchMedia("(max-aspect-ratio: 1/1)").matches;
type SheetKey = "plays" | "stats" | "slip";

export default function BroadcastMode({
  league,
  id,
  live,
  awayColor,
  homeColor,
  onExit,
  renderSurface,
}: {
  league: string;
  id: string;
  live: LiveSnap;
  awayColor: string;
  homeColor: string;
  onExit: () => void;
  renderSurface: (snap: LiveSnap, play: LivePlay, portrait: boolean) => React.ReactNode;
}) {
  const football = league === "nfl" || league === "ncaaf";
  const N = live.plays.length;
  const [idx, setIdx] = useState(Math.max(1, N));
  const [playing, setPlaying] = useState(true);
  const [fast, setFast] = useState(false);
  const [sheet, setSheet] = useState<SheetKey | null>(null);
  const mounted = useSyncExternalStore(noSub, () => true, () => false);
  const unread = useGameChatUnread();
  const portrait = useSyncExternalStore(subPortrait, isPortrait, () => true);
  const cur = Math.min(Math.max(1, idx), Math.max(1, N));
  const shown = useDeferredValue(cur);
  const play = live.plays[shown - 1] ?? null;
  const snap = useMemo(() => (N ? replaySnap(live, shown, league) : live), [live, shown, league, N]);
  const atLive = cur >= N;
  const byId = useMemo(() => new Map(live.plays.map((p, n) => [p.id, n + 1])), [live.plays]);
  const drive = football && play?.driveId ? live.drives.find((d) => d.id === play.driveId) ?? null : null;
  const drivePos = drive && play ? Math.max(1, drive.playIds.indexOf(play.id) + 1) : 0;
  const sit = snap.situation;
  const ddParts = (sit?.text ?? play?.downText ?? "").split(" at ");
  const dd = football && ddParts[0] ? { head: ddParts[0], spot: ddParts[1] ? "at " + ddParts[1] : "" } : null;
  const starts = useMemo(() => markStarts(live.plays, football), [live.plays, football]);

  useEffect(() => {
    document.documentElement.classList.add("pj-fs");
    return () => document.documentElement.classList.remove("pj-fs");
  }, []);

  // Play: step forward when the play's animation has had its time. New plays from the feed simply extend the timeline.
  useEffect(() => {
    if (!playing || cur >= N || !play) return;
    const t = setTimeout(() => setIdx((i) => Math.min(i + 1, N)), dwellFor(play, snap, league) / (fast ? 2 : 1));
    return () => clearTimeout(t);
  }, [playing, cur, N, play, snap, league, fast]);

  const pause = useCallback(() => setPlaying(false), []);
  const step = useCallback((d: number) => { setPlaying(false); setIdx((i) => Math.min(Math.max(1, i + d), Math.max(1, N))); }, [N]);
  const goLive = useCallback(() => { setIdx(Math.max(1, N)); setPlaying(true); }, [N]);
  const skip = useCallback((dir: 1 | -1) => {
    setPlaying(false);
    setIdx((i) => {
      const c = Math.min(i, N);
      if (dir < 0) return [...starts].reverse().find((s) => s < c) ?? 1;
      return starts.find((s) => s > c) ?? N;
    });
  }, [starts, N]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.("input,textarea")) return;
      if (e.key === "Escape") {
        if (sheet) setSheet(null);
        else onExit();
      }
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === " ") { e.preventDefault(); setPlaying((v) => !v); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [step, onExit, sheet]);

  const ticks = useMemo(() => live.plays.map((p, n) => ({ n, p })).filter(({ p }) => p.scoring || p.turnover), [live.plays]);
  const state = atLive ? (live.state === "in" ? "LIVE" : live.state === "post" ? "FINAL" : "LIVE") : "REPLAY";
  const poss = snap.situation?.teamId ?? play?.teamId ?? null;
  const vars = { ["--away" as string]: awayColor, ["--home" as string]: homeColor } as React.CSSProperties;
  const clockText = play ? `${/^\d+$/.test(play.period) ? "P" + play.period : play.period} ${play.clock}`.trim() : "";

  if (!mounted) return null;
  return createPortal(
    <div className="bc-full fixed inset-0 z-[60] flex h-dvh max-h-full flex-col text-white" style={vars} role="dialog" aria-modal="true" aria-label="Full-screen play-by-play" data-testid="bc-full">
      <div className="bc-top flex flex-none items-center gap-2 px-3 pb-1.5">
        <button type="button" onClick={onExit} className="bc-exit press flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-black" aria-label="Exit full screen" data-testid="bc-exit">
          ✕ <span>Exit</span>
        </button>
        <span className={"bc-state rounded-full px-2.5 py-1 text-[11px] font-black tracking-[0.16em] " + (state === "REPLAY" ? "bc-replay" : "bc-live")} data-testid="bc-state">
          {state === "LIVE" ? "● " : ""}{state}
        </span>
        <span className="tabular min-w-0 flex-1 truncate text-center text-[12px] font-bold text-zinc-300">{clockText}</span>
        <button type="button" onClick={() => setFast((v) => !v)} className="bc-chip press rounded-full px-2.5 py-1 text-[12px] font-black" aria-pressed={fast} aria-label="Playback speed">{fast ? "2×" : "1×"}</button>
      </div>

      <div className="bc-score mx-3 mt-1 grid flex-none grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-2xl px-3 py-1.5" data-testid="bc-score">
        <Side abbr={live.awayAbbr} score={snap.awayScore} color={awayColor} ball={poss === live.awayId} align="left" />
        <span className="text-[11px] font-black uppercase tracking-widest text-zinc-500">{football ? "" : clockText}</span>
        <Side abbr={live.homeAbbr} score={snap.homeScore} color={homeColor} ball={poss === live.homeId} align="right" />
      </div>

      <div className="bc-stage flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="bc-surface relative min-h-0 min-w-0" data-testid="bc-surface">
          {play ? renderSurface(snap, play, portrait) : <p className="pt-10 text-center text-sm text-zinc-400">Waiting on the first play from ESPN.</p>}
        </div>
      </div>
      {play ? (
        <div className="bc-info mx-3 mt-1.5 flex-none">
          <div className="bc-playtext rounded-2xl px-3 py-2" data-testid="bc-playtext">
            {dd ? (
              <div className="flex items-baseline justify-between gap-2" data-testid="bc-dd">
                <span className="font-display text-xl font-black uppercase leading-none tone-gold">{dd.head}</span>
                <span className="text-[12px] font-bold text-zinc-300">{dd.spot}</span>
              </div>
            ) : null}
            <p className="mt-1 line-clamp-3 text-[14px] font-bold leading-snug">{play.text}</p>
            {drive ? (
              <div className="mt-1.5" data-testid="bc-drive">
                <p className="truncate text-[11px] font-bold text-zinc-300">
                  <span style={{ color: drive.teamId === live.homeId ? homeColor : awayColor }}>{drive.abbr}</span> drive · play {drivePos} of {drive.playIds.length}
                  {drivePos === drive.playIds.length && drive.result ? <span className="ml-1 text-[color:var(--gold)]">· {drive.resultLong || drive.result} · {drive.description}</span> : null}
                </p>
                <div className="mt-1 flex gap-1" aria-label="Plays in this drive">
                  {drive.playIds.map((pid, k) => {
                    const at = byId.get(pid) ?? 0;
                    const pl = live.plays[at - 1];
                    return (
                      <button key={pid} type="button" onClick={() => { setPlaying(false); setIdx(at); }} aria-label={`Play ${k + 1} of the drive`} className={"bc-pip press h-2.5 min-w-0 flex-1 rounded-full " + (at === cur ? "bc-pip-on" : at < cur ? "bc-pip-done" : "")} style={pl?.scoring ? { background: "var(--gold)" } : pl?.turnover ? { background: "#ff3b5c" } : undefined} />
                    );
                  })}
                </div>
              </div>
            ) : null}
            <p className="mt-1 text-[10px] text-zinc-500"><span className="bc-honest">Play {cur} of {N} · illustration from ESPN&apos;s play-by-play, not player tracking</span></p>
          </div>
        </div>
      ) : null}

      <div className="bc-scrubwrap mx-3 mt-1 flex-none">
        <div className="relative h-7">
          <div className="pointer-events-none absolute inset-x-[10px] top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute inset-x-[10px] top-0 h-full" aria-hidden>
            {N > 1 ? ticks.map(({ n, p }) => (
              <span key={p.id} className={"bc-tick " + (p.scoring ? "bc-tick-score" : "bc-tick-turn")} style={{ left: (n / (N - 1)) * 100 + "%" }} />
            )) : null}
          </div>
          <input type="range" min={1} max={Math.max(1, N)} value={cur} onChange={(e) => { pause(); setIdx(Number(e.target.value)); }} className="bc-range absolute inset-0 h-full w-full" aria-label="Scrub the game, play by play" data-testid="bc-scrub" />
        </div>
      </div>

      <div className="bc-bar mx-3 flex flex-none items-center justify-between gap-1.5 pb-1">
        <Btn label="Previous drive" onClick={() => skip(-1)} disabled={cur <= 1}>⏮</Btn>
        <Btn label="Back one play" onClick={() => step(-1)} disabled={cur <= 1}>◀</Btn>
        <Btn label={playing ? "Pause" : "Play"} big onClick={() => setPlaying((v) => !v)} testid="bc-play">{playing && !atLive ? "⏸" : atLive && playing ? "●" : "▶"}</Btn>
        <Btn label="Forward one play" onClick={() => step(1)} disabled={atLive}>▶</Btn>
        <Btn label="Next drive" onClick={() => skip(1)} disabled={atLive}>⏭</Btn>
        <button type="button" onClick={goLive} disabled={atLive && playing} className="bc-live-btn press rounded-full px-3 py-2 text-[12px] font-black tracking-wider disabled:opacity-40" data-testid="bc-golive">
          {atLive ? "AT LIVE" : `LIVE ▸ ${N - cur}`}
        </button>
      </div>

      <div className="bc-tabs grid flex-none grid-cols-4 gap-1.5 px-3 pt-1" style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}>
        <Tab onClick={() => setSheet("plays")} on={sheet === "plays"}>☰ Plays</Tab>
        <Tab onClick={() => setSheet("stats")} on={sheet === "stats"}>📊 Stats</Tab>
        <Tab onClick={() => setSheet("slip")} on={sheet === "slip"}>⭐ Slip</Tab>
        <Tab onClick={() => openGameChat()}>
          💬 Chat{unread > 0 ? <span className="ml-1 rounded-full bg-[color:var(--minus)] px-1.5 text-[10px] font-black text-white">{unread > 9 ? "9+" : unread}</span> : null}
        </Tab>
      </div>

      {sheet ? (
        <Sheet title={sheet === "plays" ? "Every play" : sheet === "stats" ? "Box score & team stats" : "Your slip"} onClose={() => setSheet(null)}>
          {sheet === "plays" ? (
            <PlayList live={live} football={football} cur={cur} onPick={(i) => { setPlaying(false); setIdx(i); setSheet(null); }} />
          ) : sheet === "stats" ? (
            <BoxScore league={league} id={id} live={live.state === "in"} />
          ) : (
            <BetsDock variant="side" />
          )}
        </Sheet>
      ) : null}
    </div>,
    document.body
  );
}

function Side({ abbr, score, color, ball, align }: { abbr: string; score: string | null; color: string; ball: boolean; align: "left" | "right" }) {
  return (
    <div className={"flex items-center gap-2 " + (align === "right" ? "flex-row-reverse text-right" : "")}>
      <span className="h-8 w-1 rounded-full" style={{ background: color, boxShadow: `0 0 10px ${color}` }} />
      <div>
        <span className="block text-[11px] font-black tracking-widest" style={{ color }}>{abbr}{ball ? " 🏈" : ""}</span>
        <span className="tabular block text-2xl font-black leading-none">{score ?? "–"}</span>
      </div>
    </div>
  );
}

function Btn({ children, label, onClick, disabled, big, testid }: { children: React.ReactNode; label: string; onClick: () => void; disabled?: boolean; big?: boolean; testid?: string }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} disabled={disabled} data-testid={testid} className={"bc-btn press flex items-center justify-center rounded-full font-black disabled:opacity-30 " + (big ? "h-12 w-12 text-lg bc-btn-big" : "h-10 w-10 text-sm")}>
      {children}
    </button>
  );
}

function Tab({ children, onClick, on }: { children: React.ReactNode; onClick: () => void; on?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={"bc-tab press rounded-xl py-2 text-[12px] font-black " + (on ? "bc-tab-on" : "")}>
      {children}
    </button>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-end" data-testid="bc-sheet">
      <button type="button" className="absolute inset-0 bg-black/60" aria-label="Close" onClick={onClose} />
      <section className="bc-sheet relative flex max-h-[80dvh] min-h-[40dvh] flex-col rounded-t-3xl" aria-label={title}>
        <div className="flex items-center justify-between px-4 pb-2 pt-3">
          <span className="mx-auto h-1 w-10 rounded-full bg-white/25 absolute left-1/2 top-1.5 -translate-x-1/2" aria-hidden />
          <h2 className="font-display text-[15px] font-black">{title}</h2>
          <button type="button" onClick={onClose} className="bc-chip press rounded-full px-3 py-1 text-[12px] font-black" data-testid="bc-sheet-close">Done</button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-[max(1rem,env(safe-area-inset-bottom))]" style={{ overscrollBehavior: "contain" }}>{children}</div>
      </section>
    </div>
  );
}

function PlayList({ live, football, cur, onPick }: { live: LiveSnap; football: boolean; cur: number; onPick: (i: number) => void }) {
  const [only, setOnly] = useState<"all" | "key">("all");
  const groups = useMemo(() => groupPlays(live, football), [live, football]);
  const now = useRef<HTMLButtonElement | null>(null);
  useEffect(() => { now.current?.scrollIntoView({ block: "center" }); }, []);
  return (
    <div data-testid="bc-plays">
      <div className="sticky top-0 z-[1] flex gap-1.5 bg-[#0b0618] pb-2">
        {(["all", "key"] as const).map((k) => (
          <button key={k} type="button" onClick={() => setOnly(k)} className={"bc-chip press rounded-full px-3 py-1 text-[12px] font-black " + (only === k ? "bc-tab-on" : "")}>{k === "all" ? "All plays" : "Scores & turnovers"}</button>
        ))}
      </div>
      {groups.map((g) => {
        const items = only === "key" ? g.items.filter(({ play }) => play.scoring || play.turnover) : g.items;
        if (!items.length) return null;
        return (
          <div key={g.key} className="mb-3">
            <p className="mb-1 text-[11px] font-black uppercase tracking-[0.14em]" style={{ color: g.score ? "var(--gold)" : "#c4b5fd" }}>{g.title}{g.sub ? <span className="ml-1 font-semibold normal-case tracking-normal text-zinc-500">{g.sub}</span> : null}</p>
            <ul className="space-y-1">
              {items.map(({ i, play }) => (
                <li key={play.id} style={{ contentVisibility: "auto", containIntrinsicSize: "auto 52px" }}>
                  <button type="button" ref={i === cur ? now : undefined} onClick={() => onPick(i)} className={"bc-row press w-full rounded-xl px-3 py-2 text-left " + (i === cur ? "bc-row-on" : i > cur ? "opacity-55" : "")} data-current={i === cur ? "1" : undefined}>
                    <span className="tabular mr-2 text-[11px] font-black text-zinc-400">{play.clock || "·"}</span>
                    {play.scoring ? <span className="mr-1 text-[10px] font-black text-[color:var(--gold)]">SCORE</span> : play.turnover ? <span className="mr-1 text-[10px] font-black text-[color:var(--minus)]">TURNOVER</span> : null}
                    <span className="text-[13px] leading-snug">{play.text}</span>
                    {play.scoring && play.awayScore !== null ? <span className="tabular ml-2 text-[11px] font-black text-zinc-300">{live.awayAbbr} {play.awayScore} – {live.homeAbbr} {play.homeScore}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
