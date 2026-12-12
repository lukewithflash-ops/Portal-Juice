"use client";
/**
 * Neon Portal 3v3 Rocket League arena: cyan (blue) vs orange goals, boost pads, three cars a side in kickoff
 * formation, arena badge, BO pips and per-game goal tiles. BLAST sends game results, not a goal timeline,
 * so the ball only replays each finished game into the winning goal. Nothing in-game is invented.
 */
import { useEffect, useState } from "react";

export type ArenaTeam = { name: string; short: string; logo: string | null; color: string | null; score: number };
export type ArenaGame = { n: number; arena: string; a: number; b: number; done: boolean };

const BLUE = "#22d3ee";
const ORANGE = "#fb923c";

function Car({ x, y, color, flip }: { x: number; y: number; color: string; flip?: boolean }) {
  return (
    <g transform={"translate(" + x + "," + y + ")" + (flip ? " scale(-1,1)" : "")}>
      <path d="M-14 -7 L8 -7 L15 -2 L15 3 L8 7 L-14 7 Z" fill={color} stroke="#0b0b14" strokeWidth={1.5} />
      <rect x={-6} y={-5} width={9} height={10} rx={2} fill="#0b0b14" opacity={0.7} />
      <path d="M-15 -4 L-24 0 L-15 4 Z" fill={color} opacity={0.5} className="rl-boost" />
    </g>
  );
}

export default function RlArena({ a, b, blue, bestOf, games, state, arena, stage }: { a: ArenaTeam; b: ArenaTeam; blue: "A" | "B"; bestOf: number; games: ArenaGame[]; state: "pre" | "in" | "post"; arena: string | null; stage: string | null }) {
  const left = blue === "A" ? a : b;
  const right = blue === "A" ? b : a;
  const need = Math.floor(bestOf / 2) + 1;
  const done = games.filter((g) => g.done);
  const [step, setStep] = useState(-1);
  useEffect(() => {
    if (step < 0 || step >= done.length) return;
    const t = setTimeout(() => setStep(step + 1 < done.length ? step + 1 : -1), 1400);
    return () => clearTimeout(t);
  }, [step, done.length]);
  const g = step >= 0 ? done[step] : done[done.length - 1];
  // Left goal sits at x=30, right at x=570. The ball rests in the goal of the side that lost the shown game.
  const leftWon = g ? (blue === "A" ? g.a > g.b : g.b > g.a) : null;
  const ballX = !g || state === "pre" ? 300 : leftWon ? 548 : 52;
  const pips = (t: ArenaTeam, c: string) => Array.from({ length: need }, (_, i) => <span key={i} className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: i < t.score ? c : "rgba(255,255,255,.12)", boxShadow: i < t.score ? "0 0 8px " + c : "none" }} />);
  const shownArena = (g?.arena ?? arena ?? "RLCS Arena").toUpperCase();
  return (
    <section className="foil-tile overflow-hidden p-0" data-testid="rl-arena">
      <div className="flex items-center justify-between gap-2 px-4 pt-3">
        <div className="flex min-w-0 items-center gap-2">
          {left.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={left.logo} alt="" width={22} height={22} className="h-[22px] w-[22px] object-contain" />
          ) : null}
          <span className="truncate text-[13px] font-black" style={{ color: BLUE }}>{left.short}</span>
          <span className="flex gap-1">{pips(left, BLUE)}</span>
        </div>
        <span className="big-num text-2xl font-black tabular text-white">{left.score}<span className="mx-1 text-zinc-500">-</span>{right.score}</span>
        <div className="flex min-w-0 items-center justify-end gap-2">
          <span className="flex gap-1">{pips(right, ORANGE)}</span>
          <span className="truncate text-[13px] font-black" style={{ color: ORANGE }}>{right.short}</span>
          {right.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={right.logo} alt="" width={22} height={22} className="h-[22px] w-[22px] object-contain" />
          ) : null}
        </div>
      </div>
      <svg viewBox="0 0 600 340" className="mt-1 block w-full" role="img" aria-label={left.name + " vs " + right.name + " Rocket League arena"}>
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
        <Car x={110} y={170} color={BLUE} />
        <Car x={70} y={110} color={BLUE} />
        <Car x={70} y={230} color={BLUE} />
        <Car x={490} y={170} color={ORANGE} flip />
        <Car x={530} y={110} color={ORANGE} flip />
        <Car x={530} y={230} color={ORANGE} flip />
        <g style={{ transform: "translate(" + ballX + "px,170px)", transition: "transform 1100ms cubic-bezier(.3,1.3,.5,1)" }}>
          <circle r={11} fill="#f4f4f5" stroke="#a1a1aa" strokeWidth={2} />
          <circle r={16} fill="none" stroke="#ffffff" strokeOpacity={0.25} />
        </g>
        <rect x={210} y={290} width={180} height={22} rx={11} fill="#0b0b14" stroke="#c026ff" />
        <text x={300} y={305} textAnchor="middle" fontSize={11} fontWeight={900} fill="#e4e4e7" letterSpacing={1}>{shownArena.slice(0, 26)}</text>
        {g && step >= 0 ? (
          <text x={300} y={44} textAnchor="middle" fontSize={14} fontWeight={900} fill={leftWon ? BLUE : ORANGE} className="oct-pop">GAME {g.n} · {(blue === "A" ? g.a + "-" + g.b : g.b + "-" + g.a)}</text>
        ) : null}
      </svg>
      <div className="px-4 pb-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-purple-200/80">{[stage, "BO" + bestOf].filter(Boolean).join(" · ")}</h3>
          {done.length ? <button type="button" onClick={() => setStep(0)} className="rounded-full border border-white/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">▶ Replay series</button> : null}
        </div>
        {games.length ? (
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {games.map((x) => {
              const lw = blue === "A" ? x.a > x.b : x.b > x.a;
              const l = blue === "A" ? x.a : x.b;
              const r = blue === "A" ? x.b : x.a;
              return (
                <div key={x.n} className="rounded-lg border border-white/10 bg-black/30 px-1.5 py-1 text-center" style={{ boxShadow: x.done ? "inset 0 -2px 0 " + (lw ? BLUE : ORANGE) : undefined }}>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">G{x.n}{x.done ? "" : " · live"}</div>
                  <div className="tabular text-[13px] font-black text-white"><span style={{ color: BLUE }}>{l}</span>-<span style={{ color: ORANGE }}>{r}</span></div>
                  <div className="truncate text-[9px] text-zinc-500">{x.arena}</div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="mt-1 text-[11px] text-zinc-500">{state === "pre" ? "Game tiles fill in as each game ends." : "No game scores posted yet."}</p>
        )}
        <p className="mt-2 text-[10px] text-zinc-500">Series and game scores from BLAST.tv. No goal-by-goal feed exists, so the ball replays game results only.</p>
      </div>
    </section>
  );
}
