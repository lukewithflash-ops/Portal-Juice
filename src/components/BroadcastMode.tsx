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
import GameChatHud from "@/components/GameChatHud";
import { SoundToggle } from "@/components/Emotes";
import { MineChip } from "@/components/MineChip";
import { useGameLegList } from "@/components/YourPlayers";
import { sportIcon } from "@/lib/sportIcon";
import { vizFor } from "@/lib/playViz";
import { calloutFor, periodShort } from "@/lib/broadcast";
import { pickEmote, playSound } from "@/lib/emotes";
import { playKind } from "@/lib/tracker";
import { CourtFx, LullTicker, MiniGame, PropWatch, useIdleSecs } from "@/components/CourtAlive";
import { elapsedMinutes, livePace } from "@/lib/courtAlive";

const noSub = () => () => {};
/** Live dwell per play while following the game (replay and scrubbing keep the full 2.3s+). */
const LIVE_DWELL = 1600;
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
  // Following live: new plays snap straight to the newest one instead of queueing behind at replay speed.
  const [follow, setFollow] = useState(true);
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
    if (follow && N - cur > 1) {
      setIdx(N);
      return;
    }
    const base = dwellFor(play, snap, league);
    const ms = follow ? Math.min(LIVE_DWELL, base) : base;
    const t = setTimeout(() => setIdx((i) => Math.min(i + 1, N)), ms / (fast ? 2 : 1));
    return () => clearTimeout(t);
  }, [playing, cur, N, play, snap, league, fast, follow]);

  // Big plays: neon edge flash, a cinema callout (when the drawing has none of its own) and the arcade sound.
  const [fx, setFx] = useState<{ n: number; color: string; text: string | null; sub: string | null } | null>(null);
  const prevShown = useRef<{ i: number; away: string | null; home: string | null } | null>(null);
  useEffect(() => {
    const prev = prevShown.current;
    prevShown.current = { i: shown, away: snap.awayScore, home: snap.homeScore };
    if (!prev || !play || shown !== prev.i + 1) return;
    const d0 = Number(prev.home ?? 0) - Number(prev.away ?? 0);
    const d1 = Number(snap.homeScore ?? 0) - Number(snap.awayScore ?? 0);
    const flip = d0 !== 0 && d1 !== 0 && Math.sign(d0) !== Math.sign(d1);
    const kind = playKind(play);
    const big = flip || ["td", "three", "dunk", "sack", "pick", "turnover", "goal", "block", "steal"].includes(kind) || (league === "mlb" && /homered|home run/i.test(play.text));
    if (!big) return;
    const spec = vizFor(play, snap, league);
    const drawn = spec ? calloutFor(spec) : null;
    const side = play.teamId === live.homeId ? "home" : "away";
    const color = side === "home" ? homeColor : awayColor;
    const words: Record<string, string> = { td: "TOUCHDOWN", three: "FROM DEEP", dunk: "SLAM", sack: "SACK", pick: "PICKED OFF", turnover: "TURNOVER", goal: "GOAL", block: "REJECTED", steal: "STEAL" };
    const text = flip ? "LEAD CHANGE" : drawn ? null : words[kind] ?? "BIG PLAY";
    const sub = flip ? (d1 > 0 ? live.homeAbbr : live.awayAbbr) + " in front" : null;
    setFx((f) => ({ n: (f?.n ?? 0) + 1, color: flip ? (d1 > 0 ? homeColor : awayColor) : color, text, sub }));
    const e = pickEmote(league, [play], null, snap);
    if (e) playSound(e.kind);
    const t = setTimeout(() => setFx((f) => (f && f.text === text ? null : f)), 1800);
    return () => clearTimeout(t);
  }, [shown, play, snap, league, live.homeId, live.homeAbbr, live.awayAbbr, homeColor, awayColor]);

  const pause = useCallback(() => { setPlaying(false); setFollow(false); }, []);
  const step = useCallback((d: number) => { setPlaying(false); setFollow(false); setIdx((i) => Math.min(Math.max(1, i + d), Math.max(1, N))); }, [N]);
  const goLive = useCallback(() => { setIdx(Math.max(1, N)); setPlaying(true); setFollow(true); }, [N]);
  const skip = useCallback((dir: 1 | -1) => {
    setPlaying(false);
    setFollow(false);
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
      else if (e.key === " ") { e.preventDefault(); setPlaying((v) => !v); setFollow(false); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [step, onExit, sheet]);

  const ticks = useMemo(() => live.plays.map((p, n) => ({ n, p })).filter(({ p }) => p.scoring || p.turnover), [live.plays]);
  const state = atLive ? (live.state === "in" ? "LIVE" : live.state === "post" ? "FINAL" : "LIVE") : "REPLAY";
  const poss = snap.situation?.teamId ?? play?.teamId ?? null;
  const vars = { ["--away" as string]: awayColor, ["--home" as string]: homeColor } as React.CSSProperties;
  const ballIcon = sportIcon(league);
  const hoops = league === "nba" || league === "wnba" || league === "ncaam" || league === "ncaaw";
  const idle = useIdleSecs(play?.id);
  const elapsed = hoops ? elapsedMinutes(league, snap.period, snap.clock) : null;
  const [mgSlot, setMgSlot] = useState<HTMLElement | null>(null);
  const [pickSlot, setPickSlot] = useState<HTMLElement | null>(null);
  const hudClock = play ? `${periodShort(play.period, league)} ${play.clock}`.trim() : "";

  if (!mounted) return null;
  return createPortal(
    <div className="bc-full fixed inset-0 z-[60] flex h-dvh max-h-full flex-col text-white" style={vars} role="dialog" aria-modal="true" aria-label="Full-screen play-by-play" data-testid="bc-full">
      <div className="bc-hud flex-none" data-testid="bc-hud">
        <div className="bc-top flex items-center gap-1.5 px-2">
          <button type="button" onClick={onExit} className="bc-exit press flex items-center justify-center rounded-full text-[13px] font-black" aria-label="Exit full screen" data-testid="bc-exit">
            ✕<span className="sr-only">Exit</span>
          </button>
          <span className={"bc-state rounded-full px-1.5 py-0.5 text-[9px] font-black tracking-[0.08em] " + (state === "REPLAY" ? "bc-replay" : "bc-live")} data-testid="bc-state">
            {state === "LIVE" ? "● " : ""}{state}
          </span>
          <div className="bc-score tabular grid min-w-0 flex-1 grid-cols-[1fr_auto_1fr] items-center gap-1 rounded-full px-2" data-testid="bc-score">
            <Side abbr={live.awayAbbr} score={snap.awayScore} color={awayColor} ball={poss === live.awayId} icon={ballIcon} align="left" />
            <span className="bc-clock truncate text-center text-[10px] font-black uppercase tracking-normal text-zinc-300">{hudClock}</span>
            <Side abbr={live.homeAbbr} score={snap.homeScore} color={homeColor} ball={poss === live.homeId} icon={ballIcon} align="right" />
          </div>
          <span className="bc-sound" data-testid="bc-sound"><SoundToggle /></span>
          <button type="button" onClick={() => setFast((v) => !v)} className="bc-chip press rounded-full px-2 text-[12px] font-black" aria-pressed={fast} aria-label="Playback speed">{fast ? "2×" : "1×"}</button>
        </div>
        <div className="bc-pulse mx-2 mt-1" data-testid="bc-pulse">
          <WinPulse win={snap.win} awayAbbr={live.awayAbbr} homeAbbr={live.homeAbbr} awayColor={awayColor} homeColor={homeColor} />
        </div>
        <div className="bc-propsrow mx-2 mt-1 flex items-center gap-1.5">
          <div className="min-w-0 flex-1"><SquadSweat league={league} elapsed={elapsed} /></div>
          {hoops ? <span ref={setMgSlot} className="bc-mgslot flex-none" data-testid="bc-mgslot" /> : null}
        </div>
      </div>

      <div className="bc-stage flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="bc-surface relative min-h-0 min-w-0" data-testid="bc-surface">
          {play ? renderSurface(snap, play, portrait) : <p className="pt-10 text-center text-sm text-zinc-400">Waiting on the first play from ESPN.</p>}
        </div>
        {fx ? <div key={"edge" + fx.n} className="bc-edge" style={{ ["--edge" as string]: fx.color } as React.CSSProperties} aria-hidden /> : null}
        {fx?.text ? (
          <div key={"co" + fx.n} className="bc-callout" style={{ ["--team" as string]: fx.color } as React.CSSProperties} role="status" data-testid="bc-callout">
            <b>{fx.text}</b>
            {fx.sub ? <span>{fx.sub}</span> : null}
          </div>
        ) : null}
        <div className="bc-mine"><MineChip league={league} play={play} /></div>
        <GameChatHud league={league} id={id} variant="stage" />
        {hoops ? <MiniGame snap={snap} awayColor={awayColor} homeColor={homeColor} idle={idle} btnSlot={mgSlot} waitSlot={pickSlot} /> : null}
        <CourtFx />
        <PropWatch live={live} />
      </div>
      {play ? (
        <div className="bc-info mx-2 mt-1 flex-none">
          <div className={"bc-playtext rounded-xl px-2.5 py-1.5" + (hoops ? " bc-pt-hoops" : "")} data-testid="bc-playtext">
            {hoops ? (
              <div className="bc-strip" data-testid="bc-strip">
                <span ref={setPickSlot} className="bc-pickslot" />
                <LullTicker snap={snap} league={league} idle={idle} />
              </div>
            ) : null}
            {dd ? (
              <div className="flex items-baseline justify-between gap-2" data-testid="bc-dd">
                <span className="font-display text-xl font-black uppercase leading-none tone-gold">{dd.head}</span>
                <span className="text-[12px] font-bold text-zinc-300">{dd.spot}</span>
              </div>
            ) : null}
            <p className={"bc-ptext font-bold leading-snug " + (hoops ? "line-clamp-2 text-[13px]" : "mt-1 line-clamp-3 text-[14px]")}>{play.text}</p>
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
            <p className="bc-honestrow mt-0.5 text-[9.5px] leading-tight text-zinc-500"><span className="bc-honest">Play {cur} of {N} · illustration from ESPN&apos;s play-by-play, not player tracking</span></p>
          </div>
        </div>
      ) : null}

      <div className="bc-scrubwrap mx-3 flex-none">
        <div className="relative h-6">
          <div className="pointer-events-none absolute inset-x-[10px] top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute inset-x-[10px] top-0 h-full" aria-hidden>
            {N > 1 ? ticks.map(({ n, p }) => (
              <span key={p.id} className={"bc-tick " + (p.scoring ? "bc-tick-score" : "bc-tick-turn")} style={{ left: (n / (N - 1)) * 100 + "%" }} />
            )) : null}
          </div>
          <input type="range" min={1} max={Math.max(1, N)} value={cur} onChange={(e) => { pause(); setIdx(Number(e.target.value)); }} className="bc-range absolute inset-0 h-full w-full" aria-label="Scrub the game, play by play" data-testid="bc-scrub" />
        </div>
      </div>

      <div className="bc-bar mx-2 flex flex-none items-center justify-between gap-1 pb-0.5">
        <Btn label={football ? "Previous drive" : "Previous period"} onClick={() => skip(-1)} disabled={cur <= 1}><SkipIcon dir={-1} /></Btn>
        <Btn label="Back one play" onClick={() => step(-1)} disabled={cur <= 1}><StepIcon dir={-1} /></Btn>
        <Btn label={playing ? "Pause" : "Play"} big onClick={() => { setPlaying((v) => !v); if (playing) setFollow(false); }} testid="bc-play">{playing ? <PauseIcon /> : <PlayIcon />}</Btn>
        <Btn label="Forward one play" onClick={() => step(1)} disabled={atLive}><StepIcon dir={1} /></Btn>
        <Btn label={football ? "Next drive" : "Next period"} onClick={() => skip(1)} disabled={atLive}><SkipIcon dir={1} /></Btn>
        <button type="button" onClick={goLive} disabled={atLive && playing} className="bc-live-btn press rounded-full px-3 text-[12px] font-black tracking-wider disabled:opacity-40" data-testid="bc-golive">
          {atLive ? "AT LIVE" : `LIVE ▸ ${N - cur}`}
        </button>
      </div>

      <div className="bc-tabs grid flex-none grid-cols-4 gap-1.5 px-2 pt-0.5" style={{ paddingBottom: "max(0.25rem, env(safe-area-inset-bottom))" }}>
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
            <PlayList live={live} league={league} football={football} cur={cur} onPick={(i) => { setPlaying(false); setFollow(i >= N); setIdx(i); setSheet(null); }} />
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

function Side({ abbr, score, color, ball, icon, align }: { abbr: string; score: string | null; color: string; ball: boolean; icon: string; align: "left" | "right" }) {
  return (
    <div className={"flex min-w-0 items-center gap-1 " + (align === "right" ? "flex-row-reverse text-right" : "")}>
      <span className="text-[10.5px] font-black tracking-wider" style={{ color }}>{abbr}{ball ? <span className="bc-ball" data-testid="bc-ball" aria-label="Has the ball">{icon}</span> : null}</span>
      <span className="tabular text-[19px] font-black leading-none" style={{ textShadow: `0 0 10px ${color}` }}>{score ?? "–"}</span>
    </div>
  );
}

function Btn({ children, label, onClick, disabled, big, testid }: { children: React.ReactNode; label: string; onClick: () => void; disabled?: boolean; big?: boolean; testid?: string }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} disabled={disabled} data-testid={testid} className={"bc-btn press flex items-center justify-center rounded-full font-black disabled:opacity-30 " + (big ? "h-11 w-11 text-lg bc-btn-big" : "h-9 w-9 text-sm")}>
      {children}
    </button>
  );
}

function Tab({ children, onClick, on }: { children: React.ReactNode; onClick: () => void; on?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={"bc-tab press rounded-xl py-1 text-[12px] font-black " + (on ? "bc-tab-on" : "")}>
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

function PlayList({ live, league, football, cur, onPick }: { live: LiveSnap; league: string; football: boolean; cur: number; onPick: (i: number) => void }) {
  const [only, setOnly] = useState<"all" | "key">("all");
  const [per, setPer] = useState<string>("all");
  const N = live.plays.length;
  const periods = useMemo(() => [...new Set(live.plays.map((p) => p.period).filter(Boolean))], [live.plays]);
  // Newest first: the latest play sits at the top, so nobody scrolls to find it.
  const groups = useMemo(() => groupPlays(live, football).map((g) => ({ ...g, items: [...g.items].reverse() })).reverse(), [live, football]);
  const now = useRef<HTMLButtonElement | null>(null);
  const top = useRef<HTMLDivElement | null>(null);
  const pickPer = (p: string) => {
    setPer(p);
    top.current?.scrollIntoView({ block: "start" });
  };
  return (
    <div data-testid="bc-plays">
      <div ref={top} className="sticky top-0 z-[1] bg-[#0b0618] pb-2">
        <div className="flex gap-1.5">
          {(["all", "key"] as const).map((k) => (
            <button key={k} type="button" onClick={() => setOnly(k)} className={"bc-chip press rounded-full px-3 py-1 text-[12px] font-black " + (only === k ? "bc-tab-on" : "")}>{k === "all" ? "All plays" : "Scores & turnovers"}</button>
          ))}
        </div>
        {periods.length > 0 ? (
          <div className="bc-perbar mt-2 flex gap-1.5 overflow-x-auto" role="tablist" aria-label="Jump to a period" data-testid="bc-perbar">
            {["all", ...periods].map((p) => (
              <button key={p} type="button" role="tab" aria-selected={per === p} onClick={() => pickPer(p)} className={"bc-per press shrink-0 rounded-full px-3 py-1 text-[12px] font-black " + (per === p ? "bc-per-on" : "")}>
                {p === "all" ? "All" : periodShort(p, league)}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {groups.map((g) => {
        const items = g.items.filter(({ play }) => (only === "all" || play.scoring || play.turnover) && (per === "all" || play.period === per));
        if (!items.length) return null;
        return (
          <div key={g.key} className="mb-3">
            <p className="mb-1 text-[11px] font-black uppercase tracking-[0.14em]" style={{ color: g.score ? "var(--gold)" : "#c4b5fd" }}>{g.title}{g.sub ? <span className="ml-1 font-semibold normal-case tracking-normal text-zinc-500">{g.sub}</span> : null}</p>
            <ul className="space-y-1">
              {items.map(({ i, play }) => (
                <li key={play.id} style={{ contentVisibility: "auto", containIntrinsicSize: "auto 52px" }}>
                  <button type="button" ref={i === cur ? now : undefined} onClick={() => onPick(i)} className={"bc-row press w-full rounded-xl px-3 py-2 text-left " + (i === N ? "bc-row-latest " : "") + (i === cur ? "bc-row-on" : i > cur ? "opacity-55" : "")} data-current={i === cur ? "1" : undefined} data-latest={i === N ? "1" : undefined}>
                    {i === N ? <span className="bc-latest mr-1.5">LATEST</span> : null}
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

/** Slim momentum bar: ESPN win chance as one glowing split bar under the score. Nothing shown without ESPN data. */
function WinPulse({ win, awayAbbr, homeAbbr, awayColor, homeColor }: { win: number[]; awayAbbr: string; homeAbbr: string; awayColor: string; homeColor: string }) {
  if (!win.length) return null;
  const home = Math.max(0, Math.min(100, win[win.length - 1]));
  const prev = win.length > 1 ? win[win.length - 2] : home;
  const swing = Math.abs(home - prev) >= 4;
  return (
    <div className={"bc-winpulse" + (swing ? " bc-swing" : "")} data-testid="bc-winpulse" aria-label={`Win chance ${awayAbbr} ${(100 - home).toFixed(0)}%, ${homeAbbr} ${home.toFixed(0)}%`}>
      <span className="tabular" style={{ color: awayColor }}>{awayAbbr} {(100 - home).toFixed(0)}%</span>
      <div className="bc-winbar">
        <i style={{ width: 100 - home + "%", background: awayColor, boxShadow: `0 0 10px ${awayColor}` }} />
        <i style={{ width: home + "%", background: homeColor, boxShadow: `0 0 10px ${homeColor}` }} />
        <b style={{ left: 100 - home + "%" }} />
      </div>
      <span className="tabular" style={{ color: homeColor }}>{home.toFixed(0)}% {homeAbbr}</span>
    </div>
  );
}

/** Your players on this game, one compact chip each. Flashes green when one clears. */
function SquadSweat({ league, elapsed }: { league: string; elapsed: number | null }) {
  const legs = useGameLegList();
  if (!legs.length) return null;
  return (
    <div className="bc-sweat mt-1 flex gap-1.5 overflow-x-auto" data-testid="bc-sweat" aria-label="Your players">
      {legs.slice(0, 6).map((l) => {
        const last = l.name.split(/\s+/).slice(-1)[0];
        const cash = l.status === "cleared";
        const out = l.status === "missed";
        const pace = livePace(l.value, elapsed, league);
        const fill = l.value != null && l.line > 0 ? (l.value / (l.plus ? l.line + 0.5 : l.line)) * 100 : l.fill;
        return (
          <span key={l.pickId} className={"bc-sweat-chip tabular" + (cash ? " cash" : out ? " out" : "")} data-testid="prop-pill">
            ⭐ {last} <b>{l.value ?? "–"}</b>/{l.lineText ?? l.line} {l.market}
            {pace !== null && !l.final ? <span className="bc-pace" data-testid="prop-pace"> · pace {pace}</span> : null}
            <span className="bc-fill" aria-hidden><i style={{ width: Math.max(0, Math.min(100, fill)) + "%" }} /></span>
          </span>
        );
      })}
    </div>
  );
}

const ico = { width: 18, height: 18, viewBox: "0 0 24 24", "aria-hidden": true } as const;
function PlayIcon() {
  return <svg {...ico} width={22} height={22}><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" fill="currentColor" /></svg>;
}
function PauseIcon() {
  return <svg {...ico} width={22} height={22}><rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" /><rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" /></svg>;
}
function StepIcon({ dir }: { dir: 1 | -1 }) {
  return <svg {...ico} style={dir < 0 ? { transform: "scaleX(-1)" } : undefined}><path d="M7 6v12l9-6z" fill="currentColor" /></svg>;
}
function SkipIcon({ dir }: { dir: 1 | -1 }) {
  return <svg {...ico} style={dir < 0 ? { transform: "scaleX(-1)" } : undefined}><path d="M5 6v12l8-6zM13 6v12l6-6z" fill="currentColor" /><rect x="19" y="6" width="2" height="12" rx="1" fill="currentColor" /></svg>;
}
