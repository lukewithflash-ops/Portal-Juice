"use client";
/**
 * Neon Portal 3v3 Rocket League arena: cyan (blue) vs orange goals, boost pads, three cars a side with player tags,
 * game-lock badge, quick-chat emote bar, goal/series explosions, BO pips, per-game tiles and an Arcade Player
 * Scoreboard. BLAST sends game results and rosters, not a goal timeline or (today) player stats, so nothing
 * in-game is invented: the ball only replays finished games and stat cells stay blank until BLAST has numbers.
 * Polls /api/rlcs/[id] while the match is live (or about to start).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { RlPlayer, RlPlayerStat, RlPlayerStats } from "@/lib/blastRl";

export type ArenaTeam = { name: string; short: string; logo: string | null; color: string | null; score: number };
export type ArenaGame = { n: number; arena: string; a: number; b: number; done: boolean; live: boolean; start: string | null; end: string | null; players: RlPlayerStats | null };
type State = "pre" | "in" | "post";
type Roster = { A: RlPlayer[]; B: RlPlayer[] };
type Snap = { state: State; scoreA: number; scoreB: number; games: ArenaGame[]; roster: Roster; stats: RlPlayerStats | null };
type Fx = { k: number; text: string; color: string; x: number };
type Bubble = { k: number; text: string; x: number; y: number; color: string };

const BLUE = "#22d3ee";
const ORANGE = "#fb923c";
const EMOTES: { text: string; color: string; chat: string }[] = [
  { text: "What a save!", color: "#22d3ee", chat: "What a save!" },
  { text: "Nice shot!", color: "#a3e635", chat: "Nice shot!" },
  { text: "Calculated.", color: "#c084fc", chat: "Calculated." },
  { text: "Siiiick!", color: "#f472b6", chat: "Siiiick!" },
  { text: "🔥", color: "#fb923c", chat: "🔥" },
  { text: "🚀", color: "#facc15", chat: "🚀" },
];
const SPARKS = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2;
  return { dx: Math.round(Math.cos(a) * (70 + (i % 3) * 25)), dy: Math.round(Math.sin(a) * (50 + (i % 3) * 18)), d: (i % 4) * 40 };
});

const flag = (cc: string | null) => (cc && /^[A-Za-z]{2}$/.test(cc) ? String.fromCodePoint(...cc.toUpperCase().split("").map((c) => 127397 + c.charCodeAt(0))) : "");
const eta = (ms: number) => {
  const t = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(t / 86400);
  const h = Math.floor((t % 86400) / 3600);
  const m = Math.floor((t % 3600) / 60);
  if (d) return d + "d " + h + "h";
  if (h) return h + "h " + m + "m";
  return m + "m " + String(t % 60).padStart(2, "0") + "s";
};

/** Game lock: web copy talks about the lock, the iOS app (.native-only) gets neutral live/final wording. */
function lockOf(state: State, games: ArenaGame[], start: string, now: number | null): { tone: "live" | "between" | "final" | "open"; web: string; native: string } {
  const liveG = games.find((g) => g.live);
  if (state === "post") return { tone: "final", web: "🔒 LOCKED · FINAL", native: "FINAL" };
  if (state === "in") {
    if (liveG) return { tone: "live", web: "🔒 GAME " + liveG.n + " LOCKED · LIVE", native: "LIVE · GAME " + liveG.n };
    const next = games.filter((g) => g.done).length + 1;
    return games.length ? { tone: "between", web: "🔒 SERIES LOCKED · GAME " + next + " NEXT", native: "LIVE · GAME " + next + " NEXT" } : { tone: "live", web: "🔒 SERIES LOCKED · LIVE", native: "LIVE" };
  }
  const left = now == null ? null : Date.parse(start) - now;
  const t = left == null ? "SOON" : left <= 0 ? "SOON" : eta(left);
  return { tone: "open", web: "🔓 OPEN · STARTS IN " + t, native: "STARTS IN " + t };
}

function Car({ x, y, color, flip, tag }: { x: number; y: number; color: string; flip?: boolean; tag?: string }) {
  return (
    <g>
      <g transform={"translate(" + x + "," + y + ")" + (flip ? " scale(-1,1)" : "")}>
        <path d="M-14 -7 L8 -7 L15 -2 L15 3 L8 7 L-14 7 Z" fill={color} stroke="#0b0b14" strokeWidth={1.5} />
        <rect x={-6} y={-5} width={9} height={10} rx={2} fill="#0b0b14" opacity={0.7} />
        <path d="M-15 -4 L-24 0 L-15 4 Z" fill={color} opacity={0.5} className="rl-boost" />
      </g>
      {tag ? (
        <text x={x} y={y + 21} textAnchor="middle" fontSize={10} fontWeight={900} fill="#f4f4f5" stroke="#06060c" strokeWidth={3} paintOrder="stroke" letterSpacing={0.3}>{tag.slice(0, 10)}</text>
      ) : null}
    </g>
  );
}

const NUM = (v: number | null | undefined) => (v == null ? "–" : String(v));
const COLS = "grid-cols-[minmax(0,1fr)_repeat(7,1.7rem)]";
const clock = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : null);
const span = (a: string | null, b: string | null) => {
  if (!a || !b) return null;
  const t = Math.round((Date.parse(b) - Date.parse(a)) / 1000);
  return t > 0 ? Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0") : null;
};

function Scoreboard({ side, color, name, roster, stats, mvp }: { side: string; color: string; name: string; roster: RlPlayer[]; stats: RlPlayerStat[]; mvp: string | null }) {
  const rows: { name: string; nation: string | null; st: RlPlayerStat | null }[] = roster.length
    ? roster.map((p) => ({ name: p.name, nation: p.nation, st: stats.find((x) => x.name.toLowerCase() === p.name.toLowerCase()) ?? null }))
    : stats.map((st) => ({ name: st.name, nation: null, st }));
  return (
    <div className="rounded-xl border border-white/10 bg-black/30 p-2" data-side={side}>
      <div className={"grid " + COLS + " items-center gap-x-0.5 text-[8px] font-black uppercase tracking-wider text-zinc-500"}>
        <span className="truncate text-[11px]" style={{ color }}>{name}</span>
        <span className="text-center">Score</span><span className="text-center">G</span><span className="text-center">A</span><span className="text-center">SV</span><span className="text-center">SH</span><span className="text-center">Dem</span><span className="text-center">MVP</span>
      </div>
      {rows.length ? (
        rows.map((r) => (
          <div key={r.name} className={"mt-1 grid " + COLS + " items-center gap-x-0.5 border-t border-white/5 pt-1 text-[12px]"}>
            <span className="flex min-w-0 items-center gap-1 font-black text-zinc-100">
              <span className="w-3.5 shrink-0 text-center text-[11px] leading-none">{mvp && mvp === r.name ? "👑" : flag(r.nation)}</span>
              <span className="truncate" style={{ textShadow: "0 0 8px " + color }}>{r.name}</span>
            </span>
            {[r.st?.score, r.st?.goals, r.st?.assists, r.st?.saves, r.st?.shots, r.st?.demos, r.st?.mvp].map((v, i) => (
              <span key={i} className={"text-center tabular font-black " + (v == null ? "text-zinc-600" : "text-white")}>{NUM(v)}</span>
            ))}
          </div>
        ))
      ) : (
        <p className="mt-1 text-[11px] text-zinc-500">Roster not posted yet.</p>
      )}
    </div>
  );
}

export default function RlArena({ id, start, a, b, blue, bestOf, games, state, arena, stage, roster, playerStats }: { id: string; start: string; a: ArenaTeam; b: ArenaTeam; blue: "A" | "B"; bestOf: number; games: ArenaGame[]; state: State; arena: string | null; stage: string | null; roster: Roster; playerStats: RlPlayerStats | null }) {
  const initial: Snap = { state, scoreA: a.score, scoreB: b.score, games, roster, stats: playerStats };
  const sig = [id, state, a.score, b.score, games.map((g) => [g.a, g.b, g.done, g.live, g.players ? 1 : 0].join(":")).join(","), roster.A.length + roster.B.length, playerStats ? 1 : 0].join("|");
  const [snap, setSnap] = useState<Snap>(initial);
  const [syncedSig, setSyncedSig] = useState(sig);
  if (syncedSig !== sig) {
    setSyncedSig(sig);
    setSnap(initial);
  }
  const [now, setNow] = useState<number | null>(null);
  const [fx, setFx] = useState<Fx | null>(null);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [toChat, setToChat] = useState(false);
  const [chatNote, setChatNote] = useState<string | null>(null);
  const kRef = useRef(0);
  const lastChat = useRef(0);
  const prev = useRef<Snap>(snap);

  const left = blue === "A" ? { ...a, score: snap.scoreA } : { ...b, score: snap.scoreB };
  const right = blue === "A" ? { ...b, score: snap.scoreB } : { ...a, score: snap.scoreA };
  const lk = blue;
  const rk = blue === "A" ? "B" : "A";
  const need = Math.floor(bestOf / 2) + 1;
  const done = snap.games.filter((g) => g.done);
  const liveGame = snap.games.find((g) => g.live) ?? null;
  const [step, setStep] = useState(-1);
  const [sel, setSel] = useState<number | null>(null);

  const boom = useCallback((text: string, color: string, x: number) => {
    const k = ++kRef.current;
    setFx({ k, text, color, x });
    setTimeout(() => setFx((f) => (f && f.k === k ? null : f)), 2300);
  }, []);

  // Countdown / lock clock (only needed before kickoff).
  useEffect(() => {
    const t0 = setTimeout(() => setNow(Date.now()), 0);
    if (snap.state !== "pre") return () => clearTimeout(t0);
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearTimeout(t0);
      clearInterval(t);
    };
  }, [snap.state]);

  // Live polling: 12s while live, 25s in the last 30 minutes before kickoff, nothing otherwise.
  const soon = snap.state === "pre" && now != null && Date.parse(start) - now < 30 * 60_000;
  const polling = snap.state === "in" || soon;
  useEffect(() => {
    if (!polling) return;
    let stop = false;
    const tick = async () => {
      if (stop || (typeof document !== "undefined" && document.hidden)) return;
      const j = await fetch("/api/rlcs/" + encodeURIComponent(id), { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (!j || stop || !Array.isArray(j.games)) return;
      setSnap({
        state: j.state,
        scoreA: j.scoreA,
        scoreB: j.scoreB,
        games: (j.games as { n: number; arena: string; a: number; b: number; start: string | null; end: string | null; live: boolean; players: RlPlayerStats | null }[]).map((g) => ({ n: g.n, arena: g.arena, a: g.a, b: g.b, done: !!g.end, live: !!g.live, start: g.start ?? null, end: g.end ?? null, players: g.players ?? null })),
        roster: j.roster ?? { A: [], B: [] },
        stats: j.playerStats ?? null,
      });
    };
    const t = setInterval(tick, snap.state === "in" ? 12_000 : 25_000);
    const vis = () => tick();
    document.addEventListener("visibilitychange", vis);
    return () => {
      stop = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [polling, id, snap.state]);

  // Goal / game / series detection between snapshots: real data changes only.
  useEffect(() => {
    const p = prev.current;
    prev.current = snap;
    if (p === snap || p.state === "pre" && snap.state === "pre") return;
    const goals = (s: Snap, side: "a" | "b") => s.games.reduce((n, g) => n + g[side], 0);
    const lg = (s: Snap) => (lk === "A" ? goals(s, "a") : goals(s, "b"));
    const rg = (s: Snap) => (lk === "A" ? goals(s, "b") : goals(s, "a"));
    const seriesNow = snap.scoreA + snap.scoreB;
    const seriesWas = p.scoreA + p.scoreB;
    const clinched = snap.scoreA >= need || snap.scoreB >= need;
    if (seriesNow > seriesWas) {
      const leftWon = (lk === "A" ? snap.scoreA > p.scoreA : snap.scoreB > p.scoreB);
      boom(clinched ? "SERIES CLINCHED" : "GAME WIN", leftWon ? BLUE : ORANGE, leftWon ? 92 : 8);
    } else if (lg(snap) > lg(p)) boom("GOAL!", BLUE, 92);
    else if (rg(snap) > rg(p)) boom("GOAL!", ORANGE, 8);
  }, [snap, lk, need, boom]);

  // Replay series: a goal burst per finished game, SERIES CLINCHED on the last one when it ended the series.
  useEffect(() => {
    if (step < 0 || step >= done.length) return;
    const gm = done[step];
    const lw = lk === "A" ? gm.a > gm.b : gm.b > gm.a;
    const last = step === done.length - 1 && (snap.scoreA >= need || snap.scoreB >= need);
    boom(last ? "SERIES CLINCHED" : "GOAL!", lw ? BLUE : ORANGE, lw ? 92 : 8);
    const t = setTimeout(() => setStep(step + 1 < done.length ? step + 1 : -1), 1500);
    return () => clearTimeout(t);
  }, [step, done.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const g = step >= 0 ? done[step] : done[done.length - 1];
  // Left goal sits at x=30, right at x=570. The ball rests in the goal of the side that lost the shown game.
  const leftWon = g ? (lk === "A" ? g.a > g.b : g.b > g.a) : null;
  const ballX = !g || snap.state === "pre" ? 300 : leftWon ? 548 : 52;
  const pips = (sc: number, c: string) => Array.from({ length: need }, (_, i) => <span key={i} className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: i < sc ? c : "rgba(255,255,255,.12)", boxShadow: i < sc ? "0 0 8px " + c : "none" }} />);
  const shownArena = (liveGame?.arena ?? g?.arena ?? arena ?? "RLCS Arena").toUpperCase();
  const lock = lockOf(snap.state, snap.games, start, now);
  const lockColor = lock.tone === "live" ? "#f87171" : lock.tone === "between" ? "#fbbf24" : lock.tone === "final" ? "#a1a1aa" : "#4ade80";

  function emote(e: (typeof EMOTES)[number], ts: number) {
    const k = ++kRef.current;
    setBubbles((bs) => [...bs.slice(-5), { k, text: e.text, x: 14 + Math.round(Math.random() * 60), y: 30 + Math.round(Math.random() * 40), color: e.color }]);
    setTimeout(() => setBubbles((bs) => bs.filter((x) => x.k !== k)), 1900);
    try {
      navigator.vibrate?.(10);
    } catch {}
    if (toChat && ts - lastChat.current > 2500) {
      lastChat.current = ts;
      fetch("/api/gamechat/rlcs/" + encodeURIComponent(id), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: e.chat }) })
        .then((r) => {
          if (r.status === 401) setChatNote("Join chat to send emotes to the room.");
          else if (!r.ok) setChatNote("Chat didn't take it.");
          else setChatNote(null);
        })
        .catch(() => {});
    }
  }

  const selGame = sel != null ? snap.games.find((x) => x.n === sel) ?? null : null;
  const stats = selGame ? selGame.players : snap.stats;
  const hasStats = !!stats && (stats.A.length > 0 || stats.B.length > 0);
  const mvpOf = (rows: RlPlayerStat[]) => {
    if (!rows.length) return null;
    const best = [...rows].sort((x, y) => (y.mvp ?? -1) - (x.mvp ?? -1) || (y.score ?? -1) - (x.score ?? -1))[0];
    return (best.mvp ?? best.score ?? 0) > 0 ? best.name : null;
  };
  // Series MVP: the best single player across both teams.
  const all = hasStats ? [...stats!.A, ...stats!.B] : [];
  const seriesMvp = mvpOf(all);
  const leftRoster = snap.roster[lk];
  const rightRoster = snap.roster[rk];
  const leftStats = stats ? stats[lk] : [];
  const rightStats = stats ? stats[rk] : [];
  const carTags = (r: RlPlayer[]) => r.map((p) => p.name);
  const lt = carTags(leftRoster);
  const rt = carTags(rightRoster);

  return (
    <section className="foil-tile overflow-hidden p-0" data-testid="rl-arena">
      <div className="flex justify-center px-4 pt-3">
        <span
          data-testid="rl-lock"
          data-lock={lock.tone}
          className={"inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[10px] font-black uppercase tracking-[0.14em] " + (lock.tone === "live" ? "rl-lock-live" : "")}
          style={{ color: lockColor, borderColor: lockColor + "66", background: lockColor + "14" }}
        >
          <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: lockColor, boxShadow: "0 0 8px " + lockColor }} />
          <span className="web-only">{lock.web}</span>
          <span className="native-only">{lock.native}</span>
        </span>
      </div>
      <div className="flex items-center justify-between gap-2 px-4 pt-2">
        <div className="flex min-w-0 items-center gap-2">
          {left.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={left.logo} alt="" width={22} height={22} className="h-[22px] w-[22px] object-contain" />
          ) : null}
          <span className="truncate text-[13px] font-black" style={{ color: BLUE }}>{left.short}</span>
          <span className="flex gap-1">{pips(left.score, BLUE)}</span>
        </div>
        <span className="big-num text-2xl font-black tabular text-white">{left.score}<span className="mx-1 text-zinc-500">-</span>{right.score}</span>
        <div className="flex min-w-0 items-center justify-end gap-2">
          <span className="flex gap-1">{pips(right.score, ORANGE)}</span>
          <span className="truncate text-[13px] font-black" style={{ color: ORANGE }}>{right.short}</span>
          {right.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={right.logo} alt="" width={22} height={22} className="h-[22px] w-[22px] object-contain" />
          ) : null}
        </div>
      </div>
      <div className="relative mt-1">
        <svg viewBox="0 0 600 340" className="block w-full" role="img" aria-label={left.name + " vs " + right.name + " Rocket League arena"}>
          <defs>
            <linearGradient id="rlFloor" x1="0" x2="1"><stop offset="0%" stopColor="#062a33" /><stop offset="50%" stopColor="#120b2a" /><stop offset="100%" stopColor="#33170a" /></linearGradient>
            <filter id="rlGlow"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          </defs>
          <rect width="600" height="340" fill="#06060c" />
          <rect x={20} y={20} width={560} height={300} rx={60} fill="url(#rlFloor)" stroke="#c026ff" strokeWidth={3} filter="url(#rlGlow)" />
          <line x1={300} y1={22} x2={300} y2={318} stroke="#e4e4e7" strokeOpacity={0.25} strokeWidth={2} />
          <circle cx={300} cy={170} r={52} fill="none" stroke="#c026ff" strokeWidth={3} strokeOpacity={0.8} filter="url(#rlGlow)" className="rl-portal" />
          <circle cx={300} cy={170} r={38} fill="none" stroke="#22d3ee" strokeWidth={1.5} strokeOpacity={0.5} strokeDasharray="6 6" className="rl-portal" />
          <rect x={6} y={128} width={26} height={84} rx={6} fill={BLUE} fillOpacity={0.18} stroke={BLUE} strokeWidth={3} filter="url(#rlGlow)" />
          <rect x={568} y={128} width={26} height={84} rx={6} fill={ORANGE} fillOpacity={0.18} stroke={ORANGE} strokeWidth={3} filter="url(#rlGlow)" />
          {[[80, 50], [80, 290], [520, 50], [520, 290], [300, 40], [300, 300], [190, 170], [410, 170]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i < 4 ? 9 : 5} fill="#facc15" opacity={0.85} filter="url(#rlGlow)" className="rl-pad" />
          ))}
          <Car x={110} y={170} color={BLUE} tag={lt[0]} />
          <Car x={70} y={110} color={BLUE} tag={lt[1]} />
          <Car x={70} y={230} color={BLUE} tag={lt[2]} />
          <Car x={490} y={170} color={ORANGE} flip tag={rt[0]} />
          <Car x={530} y={110} color={ORANGE} flip tag={rt[1]} />
          <Car x={530} y={230} color={ORANGE} flip tag={rt[2]} />
          <g style={{ transform: "translate(" + ballX + "px,170px)", transition: "transform 1100ms cubic-bezier(.3,1.3,.5,1)" }}>
            <circle r={11} fill="#f4f4f5" stroke="#a1a1aa" strokeWidth={2} />
            <circle r={16} fill="none" stroke="#ffffff" strokeOpacity={0.25} />
          </g>
          <rect x={210} y={290} width={180} height={22} rx={11} fill="#0b0b14" stroke="#c026ff" />
          <text x={300} y={305} textAnchor="middle" fontSize={11} fontWeight={900} fill="#e4e4e7" letterSpacing={1}>{shownArena.slice(0, 26)}</text>
          {g && step >= 0 ? (
            <text x={300} y={44} textAnchor="middle" fontSize={14} fontWeight={900} fill={leftWon ? BLUE : ORANGE} className="oct-pop">GAME {g.n} · {(lk === "A" ? g.a + "-" + g.b : g.b + "-" + g.a)}</text>
          ) : null}
        </svg>
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-live="polite">
          {fx ? (
            <div key={fx.k} className="rl-fx" style={{ left: fx.x + "%", ["--fx" as string]: fx.color } as React.CSSProperties} data-testid="rl-fx">
              {SPARKS.map((p, i) => (
                <span key={i} className="rl-spark" style={{ ["--dx" as string]: p.dx + "px", ["--dy" as string]: p.dy + "px", animationDelay: p.d + "ms", background: i % 2 ? "#fde047" : fx.color } as React.CSSProperties} />
              ))}
            </div>
          ) : null}
          {fx ? (
            <div key={"c" + fx.k} className="rl-callout" style={{ color: fx.color, textShadow: "0 0 14px " + fx.color + ", 0 0 30px " + fx.color }}>{fx.text}</div>
          ) : null}
          {bubbles.map((bb) => (
            <div key={bb.k} className="rl-bubble" style={{ left: bb.x + "%", top: bb.y + "%", color: bb.color, borderColor: bb.color, boxShadow: "0 0 14px " + bb.color + "99, inset 0 0 10px " + bb.color + "33" }}>{bb.text}</div>
          ))}
        </div>
      </div>
      <div className="px-4 pt-2" data-testid="rl-emotes">
        <div className="flex gap-1.5 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
          {EMOTES.map((e) => (
            <button key={e.text} type="button" onClick={(ev) => emote(e, ev.timeStamp)} className="shrink-0 rounded-full border bg-black/40 px-2.5 py-1 text-[11px] font-black active:scale-95" style={{ color: e.color, borderColor: e.color + "55", textShadow: "0 0 8px " + e.color + "88" }}>
              {e.text}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between text-[10px] text-zinc-500">
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={toChat}
              onChange={(ev) => setToChat(ev.target.checked)}
            />
            Also send to match chat
          </label>
          {chatNote ? <span className="text-amber-300">{chatNote}</span> : null}
        </div>
      </div>
      <div className="px-4 pb-3">
        <div className="mt-2 flex items-center justify-between">
          <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-purple-200/80">{[stage, "BO" + bestOf].filter(Boolean).join(" · ")}</h3>
          {done.length ? <button type="button" onClick={() => setStep(0)} className="rounded-full border border-white/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">▶ Replay series</button> : null}
        </div>
        {snap.games.length ? (
          <div className="mt-2" role="tablist" aria-label="Game and round stats">
            <button type="button" role="tab" aria-selected={!selGame} data-testid="rl-tab-series" onClick={() => setSel(null)} className={"mb-1.5 rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-wider " + (!selGame ? "border-purple-300/80 bg-purple-500/25 text-white" : "border-white/15 text-zinc-300")}>
              Series total
            </button>
            <div className="grid grid-cols-4 gap-1.5">
              {snap.games.map((x) => {
                const lw = lk === "A" ? x.a > x.b : x.b > x.a;
                const l = lk === "A" ? x.a : x.b;
                const r = lk === "A" ? x.b : x.a;
                const on = selGame?.n === x.n;
                return (
                  <button key={x.n} type="button" role="tab" aria-selected={on} onClick={() => setSel(on ? null : x.n)} data-testid="rl-game" data-live={x.live ? "1" : "0"} className={"rounded-lg border px-1.5 py-1 text-center " + (x.live ? "rl-tile-live " : "") + (on ? "border-purple-300/90 bg-purple-500/20" : x.live ? "border-red-400/60 bg-black/30" : "border-white/10 bg-black/30")} style={{ boxShadow: x.done ? "inset 0 -2px 0 " + (lw ? BLUE : ORANGE) : undefined }}>
                    <div className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                      G{x.n}
                      {x.live ? <span className="text-red-300"> · <span className="web-only">🔒 </span>live</span> : x.done ? <span><span className="web-only"> · 🔒</span></span> : ""}
                    </div>
                    <div className="tabular text-[13px] font-black text-white"><span style={{ color: BLUE }}>{l}</span>-<span style={{ color: ORANGE }}>{r}</span></div>
                    <div className="truncate text-[9px] text-zinc-500">{x.arena}</div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="mt-1 text-[11px] text-zinc-500">{snap.state === "pre" ? "Game tiles fill in as each game ends. Tap one for its stats and scoreboard." : "No game scores posted yet."}</p>
        )}
        <section className="mt-3 rounded-xl border border-white/10 bg-black/30 p-2.5" data-testid="rl-game-stats">
          <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-purple-200/80">{selGame ? "Game " + selGame.n + " stats" : "Series stats"}</h3>
          {selGame ? (
            (() => {
              const l = lk === "A" ? selGame.a : selGame.b;
              const r = lk === "A" ? selGame.b : selGame.a;
              const win = !selGame.done ? null : l > r ? left.short : r > l ? right.short : null;
              const len = span(selGame.start, selGame.end);
              const sum = (rows: RlPlayerStat[] | undefined, k: "shots" | "saves" | "demos" | "assists") => (rows && rows.length && rows.some((x) => x[k] != null) ? rows.reduce((n, x) => n + (x[k] ?? 0), 0) : null);
              const lr = selGame.players?.[lk];
              const rr = selGame.players?.[rk];
              const cell = (label: string, v: string | null) => (
                <div className="rounded-lg bg-black/30 px-2 py-1 text-center">
                  <div className="text-[8px] font-bold uppercase tracking-wider text-zinc-500">{label}</div>
                  <div className={"tabular text-[12px] font-black " + (v ? "text-white" : "text-zinc-600")}>{v ?? "–"}</div>
                </div>
              );
              return (
                <div className="mt-1.5 grid grid-cols-3 gap-1.5" data-testid="rl-game-facts">
                  {cell("Arena", selGame.arena)}
                  {cell("Score", l + " - " + r)}
                  {cell(selGame.live ? "Status" : "Winner", selGame.live ? "LIVE" : win ?? (selGame.done ? "Draw" : null))}
                  {cell("Length", len)}
                  {cell("Start - end", selGame.start ? (clock(selGame.start) ?? "") + (selGame.end ? " - " + clock(selGame.end) : " - live") : null)}
                  {cell("Total goals", String(l + r))}
                  {cell(left.short + " shots", sum(lr, "shots") != null ? String(sum(lr, "shots")) : null)}
                  {cell(right.short + " shots", sum(rr, "shots") != null ? String(sum(rr, "shots")) : null)}
                  {cell("Saves L / R", sum(lr, "saves") != null || sum(rr, "saves") != null ? (sum(lr, "saves") ?? "–") + " / " + (sum(rr, "saves") ?? "–") : null)}
                  {cell("Demos L / R", sum(lr, "demos") != null || sum(rr, "demos") != null ? (sum(lr, "demos") ?? "–") + " / " + (sum(rr, "demos") ?? "–") : null)}
                </div>
              );
            })()
          ) : (
            (() => {
              const gl = snap.games.reduce((n, x) => n + (lk === "A" ? x.a : x.b), 0);
              const gr = snap.games.reduce((n, x) => n + (lk === "A" ? x.b : x.a), 0);
              const cell = (label: string, v: string) => (
                <div className="rounded-lg bg-black/30 px-2 py-1 text-center">
                  <div className="text-[8px] font-bold uppercase tracking-wider text-zinc-500">{label}</div>
                  <div className="tabular text-[12px] font-black text-white">{v}</div>
                </div>
              );
              return (
                <div className="mt-1.5 grid grid-cols-3 gap-1.5" data-testid="rl-series-facts">
                  {cell("Series", left.score + " - " + right.score)}
                  {cell("Games", String(snap.games.filter((x) => x.done).length) + " played")}
                  {cell("Total goals", String(gl + gr))}
                  {cell(left.short + " goals", String(gl))}
                  {cell(right.short + " goals", String(gr))}
                  {cell("Goals / game", snap.games.length ? ((gl + gr) / snap.games.length).toFixed(1) : "–")}
                </div>
              );
            })()
          )}
        </section>
        <h3 className="mt-3 text-[10px] font-black uppercase tracking-[0.2em] text-purple-200/80">{selGame ? "Game " + selGame.n + " player scoreboard" : "Series player scoreboard"}</h3>
        <div className="mt-1.5 grid gap-2" data-testid="rl-scoreboard">
          <Scoreboard side="left" color={BLUE} name={left.short} roster={leftRoster} stats={leftStats} mvp={seriesMvp && leftStats.some((x) => x.name === seriesMvp) ? seriesMvp : null} />
          <Scoreboard side="right" color={ORANGE} name={right.short} roster={rightRoster} stats={rightStats} mvp={seriesMvp && rightStats.some((x) => x.name === seriesMvp) ? seriesMvp : null} />
        </div>
        <p className="mt-1.5 text-[10px] text-zinc-500" data-testid="rl-stats-note">
          {hasStats
            ? "Player stats from BLAST.tv" + (selGame ? " for this game" : " (series totals)") + ". 👑 = MVP."
            : snap.state === "pre"
              ? "Player stats appear once Game 1 kicks off."
              : "BLAST.tv's public feed has no per-player or per-team game stats for this match, only rosters plus each game's score, arena and times. Stat cells show – instead of guessed numbers."}
        </p>
        <p className="mt-1 text-[10px] text-zinc-500">Series and game scores from BLAST.tv{polling ? ", refreshing every few seconds" : ""}. No goal-by-goal feed exists, so the ball replays game results only.</p>
      </div>
    </section>
  );
}
