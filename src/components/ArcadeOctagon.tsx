"use client";
/**
 * Arcade Octagon: a neon cage with red- and blue-corner fighters, round/clock HUD, round dots and ESPN's
 * event timeline (round bells, takedowns, knockdowns, sub attempts). ESPN names no fighter on these events,
 * so effects play at the center of the cage instead of crediting a side. No strikes are invented.
 */
import { useEffect, useRef, useState } from "react";
import { octagon, initials, type Fighter } from "@/lib/arcade";

export type OctPlay = { id: string; type: string; round: number; clock: string | null };
export type OctStats = { sig: number; sigAtt: number; td: number; tdAtt: number; kd: number; subs: number; ctrl: string | null };

const FX: { re: RegExp; tag: string; tone: string }[] = [
  { re: /knockdown/i, tag: "KNOCKDOWN 💥", tone: "#f5c542" },
  { re: /^takedown$/i, tag: "TAKEDOWN", tone: "#22d3ee" },
  { re: /takedown attempt/i, tag: "TD ATTEMPT", tone: "#a78bfa" },
  { re: /submission attempt/i, tag: "SUB ATTEMPT 🔒", tone: "#c026ff" },
  { re: /reversal/i, tag: "REVERSAL", tone: "#38bdf8" },
  { re: /round start/i, tag: "🔔 ROUND START", tone: "#22c55e" },
  { re: /round end/i, tag: "🔔 END OF ROUND", tone: "#a1a1aa" },
  { re: /fight over|unofficial winner/i, tag: "FIGHT OVER 🏆", tone: "#f5c542" },
  { re: /pause/i, tag: "PAUSED", tone: "#fb7185" },
];
const fxOf = (t: string) => FX.find((f) => f.re.test(t)) ?? { re: /./, tag: t.toUpperCase(), tone: "#e4e4e7" };

function Token({ f, x, y, id }: { f: Fighter; x: number; y: number; id: string }) {
  return (
    <g style={{ transform: "translate(" + x + "px," + y + "px)", transition: "transform 900ms cubic-bezier(.2,.8,.2,1)" }}>
      <circle r={30} fill="none" stroke={f.color} strokeWidth={3} opacity={0.35} className={f.winner ? "oct-pulse" : undefined} />
      <circle r={24} fill="#0b0b14" stroke={f.color} strokeWidth={3} />
      <clipPath id={id}><circle r={22} /></clipPath>
      {f.img ? (
        <image href={f.img} x={-26} y={-24} width={52} height={52} clipPath={"url(#" + id + ")"} preserveAspectRatio="xMidYMin slice" />
      ) : (
        <text textAnchor="middle" dy={6} fontSize={16} fontWeight={900} fill={f.color}>{initials(f.name)}</text>
      )}
      <rect x={-34} y={30} width={68} height={16} rx={8} fill={f.color} />
      <text y={42} textAnchor="middle" fontSize={10} fontWeight={900} fill="#0b0b14">{f.short.slice(0, 11).toUpperCase()}</text>
      {f.winner ? <text y={-34} textAnchor="middle" fontSize={18}>👑</text> : null}
    </g>
  );
}

export default function ArcadeOctagon({
  red, blue, state, round, rounds, clock, result, plays, stats, weight,
}: {
  red: Fighter; blue: Fighter; state: "pre" | "in" | "post"; round: number; rounds: number; clock: string | null; result: string | null;
  plays: OctPlay[]; stats: { red: OctStats | null; blue: OctStats | null }; weight: string | null;
}) {
  const latest = plays[plays.length - 1] ?? null;
  const prev = useRef<string | null>(latest?.id ?? null);
  const [flash, setFlash] = useState<{ n: number; tag: string; tone: string } | null>(null);
  const [replay, setReplay] = useState<number | null>(null);
  useEffect(() => {
    if (!latest || latest.id === prev.current) return;
    prev.current = latest.id;
    const f = fxOf(latest.type);
    const t = setTimeout(() => setFlash((x) => ({ n: (x?.n ?? 0) + 1, tag: f.tag, tone: f.tone })), 0);
    const off = setTimeout(() => setFlash(null), 2200);
    return () => (clearTimeout(t), clearTimeout(off));
  }, [latest]);
  // Replay: walk the real timeline, one event every 700 ms.
  useEffect(() => {
    if (replay === null) return;
    if (replay >= plays.length) {
      const done = setTimeout(() => setReplay(null), 900);
      return () => clearTimeout(done);
    }
    const t = setTimeout(() => setReplay(replay + 1), 700);
    return () => clearTimeout(t);
  }, [replay, plays.length]);
  const shown = replay !== null ? plays[Math.min(replay, plays.length - 1)] : null;
  const tag = shown ? fxOf(shown.type) : flash;
  const engaged = state === "in" || (shown && /round start|takedown|knockdown|submission|reversal/i.test(shown.type));
  const tdDown = (shown ?? latest) && /^takedown$/i.test((shown ?? latest)!.type) && (state === "in" || shown);
  const rx = engaged ? 160 : 118;
  const bx = engaged ? 240 : 282;
  const hudRound = shown ? shown.round : round;
  const finished = state === "post";
  const winner = red.winner ? red : blue.winner ? blue : null;
  const bars: { label: string; r: number; b: number; fmt?: (n: number) => string }[] = stats.red && stats.blue
    ? [
        { label: "Sig. strikes", r: stats.red.sig, b: stats.blue.sig },
        { label: "Takedowns", r: stats.red.td, b: stats.blue.td },
        { label: "Knockdowns", r: stats.red.kd, b: stats.blue.kd },
        { label: "Sub attempts", r: stats.red.subs, b: stats.blue.subs },
      ]
    : [];
  return (
    <section className="foil-tile overflow-hidden p-0" data-testid="arcade-octagon">
      <div className="flex items-center justify-between px-4 pt-3 text-[10px] font-black uppercase tracking-[0.2em]">
        <span className="text-[#ff3b5c]">Red corner</span>
        <span className="rounded-full border border-white/15 bg-black/40 px-2 py-0.5 tabular text-white">
          {state === "pre" ? (weight ?? "Tale of the tape") : finished ? "Final" : "R" + Math.max(1, hudRound) + " / " + rounds + (clock && !shown ? " · " + clock : "")}
        </span>
        <span className="text-[#38bdf8]">Blue corner</span>
      </div>
      <svg viewBox="0 0 400 300" className="block w-full" role="img" aria-label={red.name + " vs " + blue.name + " octagon"}>
        <defs>
          <radialGradient id="octFloor" cx="50%" cy="50%" r="60%">
            <stop offset="0%" stopColor="#1f1b3a" />
            <stop offset="100%" stopColor="#0a0a14" />
          </radialGradient>
          <pattern id="octFence" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M0 0H8M0 0V8" stroke="#c026ff" strokeOpacity="0.18" strokeWidth="1" />
          </pattern>
          <filter id="octGlow"><feGaussianBlur stdDeviation="3.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        <rect width="400" height="300" fill="#07070d" />
        <polygon points={octagon(200, 150, 140)} fill="url(#octFence)" stroke="#c026ff" strokeWidth={4} filter="url(#octGlow)" />
        <polygon points={octagon(200, 150, 124)} fill="url(#octFloor)" stroke="#22d3ee" strokeOpacity={0.55} strokeWidth={2} />
        <circle cx={200} cy={150} r={44} fill="none" stroke="#c026ff" strokeOpacity={0.35} strokeWidth={2} />
        <text x={200} y={155} textAnchor="middle" fontSize={13} fontWeight={900} fill="#c026ff" opacity={0.4} letterSpacing={3}>PORTAL</text>
        <circle cx={92} cy={150} r={7} fill="#ff3b5c" opacity={0.7} />
        <circle cx={308} cy={150} r={7} fill="#38bdf8" opacity={0.7} />
        <g style={{ opacity: tdDown ? 0.9 : 1 }}>
          <Token f={red} x={rx} y={tdDown ? 156 : 138} id="octRed" />
          <Token f={blue} x={bx} y={tdDown ? 156 : 138} id="octBlue" />
        </g>
        {tag ? (
          <g key={(shown?.id ?? "") + (flash?.n ?? 0)} className="oct-pop">
            <rect x={110} y={22} width={180} height={28} rx={14} fill="#0b0b14" stroke={tag.tone} strokeWidth={2} />
            <text x={200} y={41} textAnchor="middle" fontSize={13} fontWeight={900} fill={tag.tone}>{tag.tag}</text>
          </g>
        ) : null}
        {finished && winner && !shown ? (
          <g className="oct-pop">
            <rect x={90} y={250} width={220} height={30} rx={15} fill={winner.color} />
            <text x={200} y={270} textAnchor="middle" fontSize={13} fontWeight={900} fill="#0b0b14">{(winner.short + " wins" + (result ? " · " + result : "")).toUpperCase().slice(0, 34)}</text>
          </g>
        ) : null}
        <g>
          {Array.from({ length: rounds }, (_, i) => (
            <circle key={i} cx={200 - (rounds - 1) * 9 + i * 18} cy={finished && winner ? 232 : 270} r={5} fill={i + 1 < hudRound || finished ? "#c026ff" : i + 1 === hudRound && state === "in" ? "#22c55e" : "#27272a"} stroke="#3f3f46" />
          ))}
        </g>
      </svg>
      {bars.length ? (
        <div className="space-y-1.5 px-4 pb-2">
          {bars.map((b) => {
            const tot = b.r + b.b || 1;
            return (
              <div key={b.label} className="text-[11px]">
                <div className="flex justify-between font-bold tabular text-zinc-200"><span>{b.r}</span><span className="uppercase tracking-wider text-zinc-500">{b.label}</span><span>{b.b}</span></div>
                <div className="mt-0.5 flex h-1.5 overflow-hidden rounded-full bg-white/10">
                  <span style={{ width: (b.r / tot) * 100 + "%", background: "#ff3b5c" }} />
                  <span style={{ width: (b.b / tot) * 100 + "%", background: "#38bdf8" }} />
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
      {plays.length ? (
        <div className="border-t border-white/5 px-4 py-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-purple-200/80">Fight timeline · newest first</h3>
            <button type="button" onClick={() => setReplay(0)} className="rounded-full border border-white/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">▶ Replay</button>
          </div>
          <ol className="mt-2 max-h-48 space-y-1 overflow-y-auto text-[12px]">
            {[...plays].reverse().slice(0, 30).map((p) => {
              const f = fxOf(p.type);
              return (
                <li key={p.id} className="flex gap-2">
                  <span className="w-14 shrink-0 tabular text-zinc-500">{p.round ? "R" + p.round : ""}{p.clock ? " " + p.clock : ""}</span>
                  <span className="font-bold" style={{ color: f.tone }}>{p.type}</span>
                </li>
              );
            })}
          </ol>
          <p className="mt-1 text-[10px] text-zinc-500">ESPN logs fight events without naming the fighter, so the cage shows them at center.</p>
        </div>
      ) : (
        <p className="px-4 pb-3 text-[11px] text-zinc-500">{state === "pre" ? "Timeline starts at the walkouts." : "No event timeline from ESPN for this fight."}</p>
      )}
    </section>
  );
}
