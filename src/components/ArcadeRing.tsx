"use client";
/**
 * Arcade Boxing Ring: a roped neon ring, red and blue corners, the card badge and a 12-round strip.
 * There is no free round-by-round boxing feed, so this is a fight-card view: no round clock is shown,
 * only the scheduled start, then the result once it is settled.
 */
import { initials, type Fighter } from "@/lib/arcade";

function Corner({ f, x, id }: { f: Fighter; x: number; id: string }) {
  return (
    <g transform={"translate(" + x + ",150)"}>
      <circle r={36} fill="none" stroke={f.color} strokeWidth={3} opacity={0.35} className={f.winner ? "oct-pulse" : undefined} />
      <circle r={30} fill="#0b0b14" stroke={f.color} strokeWidth={3} />
      <clipPath id={id}><circle r={27} /></clipPath>
      {f.img ? <image href={f.img} x={-30} y={-30} width={60} height={60} clipPath={"url(#" + id + ")"} preserveAspectRatio="xMidYMid slice" /> : <text textAnchor="middle" dy={7} fontSize={20} fontWeight={900} fill={f.color}>{initials(f.name)}</text>}
      <rect x={-46} y={38} width={92} height={18} rx={9} fill={f.color} />
      <text y={51} textAnchor="middle" fontSize={11} fontWeight={900} fill="#0b0b14">{f.short.slice(0, 13).toUpperCase()}</text>
      {f.winner ? <text y={-42} textAnchor="middle" fontSize={20}>👑</text> : null}
    </g>
  );
}

export default function ArcadeRing({ red, blue, state, card, weight, start, rounds = 12 }: { red: Fighter; blue: Fighter; state: "pre" | "in" | "post"; card: string; weight: string | null; start: string; rounds?: number }) {
  const when = new Date(start).toLocaleString("en-US", { timeZone: "America/Los_Angeles", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " PT";
  const winner = red.winner ? red : blue.winner ? blue : null;
  const status = state === "pre" ? when : state === "in" ? "Fight night · live" : winner ? winner.short + " wins" : "Result pending";
  return (
    <section className="foil-tile overflow-hidden p-0" data-testid="arcade-ring">
      <div className="flex items-center justify-between px-4 pt-3 text-[10px] font-black uppercase tracking-[0.2em]">
        <span className="shrink-0 text-[#ff3b5c]">Red</span>
        <span className="mx-2 min-w-0 truncate rounded-full border border-white/15 bg-black/40 px-2 py-0.5 text-white">{card}</span>
        <span className="shrink-0 text-[#38bdf8]">Blue</span>
      </div>
      <svg viewBox="0 0 400 300" className="block w-full" role="img" aria-label={red.name + " vs " + blue.name + " boxing ring"}>
        <defs>
          <linearGradient id="ringCanvas" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#1b1636" /><stop offset="100%" stopColor="#0b0b16" /></linearGradient>
          <filter id="ringGlow"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        <rect width="400" height="300" fill="#07070d" />
        <polygon points="40,40 360,40 380,270 20,270" fill="url(#ringCanvas)" stroke="#27272a" />
        {[0, 1, 2].map((i) => {
          const t = 52 + i * 14;
          return <polygon key={i} points={(40 + i * 4) + "," + t + " " + (360 - i * 4) + "," + t + " " + (372 - i * 6) + "," + (258 - i * 14) + " " + (28 + i * 6) + "," + (258 - i * 14)} fill="none" stroke={["#c026ff", "#22d3ee", "#f5f5f5"][i]} strokeOpacity={0.75} strokeWidth={3} filter="url(#ringGlow)" />;
        })}
        <rect x={30} y={34} width={14} height={30} rx={3} fill="#ff3b5c" />
        <rect x={356} y={34} width={14} height={30} rx={3} fill="#38bdf8" />
        <rect x={12} y={244} width={16} height={34} rx={3} fill="#f5f5f5" opacity={0.8} />
        <rect x={372} y={244} width={16} height={34} rx={3} fill="#f5f5f5" opacity={0.8} />
        <text x={200} y={160} textAnchor="middle" fontSize={26} fontWeight={900} fill="#c026ff" opacity={0.25} letterSpacing={4}>PORTAL</text>
        <text x={200} y={110} textAnchor="middle" fontSize={22} fontWeight={900} fill="#ffffff" opacity={0.9}>VS</text>
        <Corner f={red} x={110} id="ringRed" />
        <Corner f={blue} x={290} id="ringBlue" />
        <g>
          {Array.from({ length: rounds }, (_, i) => (
            <rect key={i} x={200 - rounds * 7 + i * 14} y={232} width={10} height={6} rx={2} fill={state === "post" && winner ? "#c026ff" : "#27272a"} stroke="#3f3f46" />
          ))}
        </g>
        <rect x={110} y={248} width={180} height={24} rx={12} fill={winner ? winner.color : "#0b0b14"} stroke="#c026ff" />
        <text x={200} y={264} textAnchor="middle" fontSize={11} fontWeight={900} fill={winner ? "#0b0b14" : "#e4e4e7"}>{status.toUpperCase().slice(0, 32)}</text>
      </svg>
      <p className="px-4 pb-3 text-[11px] text-zinc-500">{weight ? weight + " · " : ""}Fight card view. No free round-by-round boxing feed exists, so rounds are not tracked live.</p>
    </section>
  );
}
