"use client";
/**
 * Portal Crew: our own neon chibi figures for the live stage. Original Portal style: glowing outline,
 * a portal ring under the feet, big head, tiny body. Placed only where ESPN data says (shot spots,
 * occupied bases, the batter's posted side). Fielders are a fixed formation, drawn dim as a backdrop.
 * Transform/opacity CSS only; reduced motion freezes everything.
 */
import type { LivePlay, LivePlayer, LiveSnap } from "@/lib/live";
import { useEffect, useState } from "react";
import { BEAT_MS, crewPhase, currentBreak, floorPlayers, possessionAfter, sameName, winSwing, type BreakKind } from "@/lib/courtAlive";
import { useCourt } from "@/components/courtStore";
import { namedPlayer } from "@/lib/playViz";
import { useGameLegList } from "@/components/YourPlayers";
import { mentions } from "@/lib/yourPlayers";

/** Last name only ("Jr." and similar dropped). */
export function lastName(n: string | null | undefined): string | null {
  if (!n) return null;
  const parts = n.replace(/\s+(jr\.?|sr\.?|ii|iii|iv)$/i, "").trim().split(/\s+/);
  const l = parts[parts.length - 1];
  return l && l.length > 1 ? l.replace(/^[A-Z]\./, "") || l : null;
}
const nameById = (snap: LiveSnap, id: string | null | undefined) => {
  if (!id) return null;
  for (const b of snap.boxes) for (const p of b.players) if (p.id === id) return p.name;
  return null;
};

/** Tiny neon name tag above a figure. fs = font size in the surface's own units. A player in one of your open
 * logged legs (matched by ESPN's full name against the leg, the same match the bets dock uses) gets the gold glow and ⭐. */
export function Tag({ x, y, fs, name, text, color, icon, hot }: { x: number; y: number; fs: number; name?: string | null; text?: string | null; color: string; icon?: string; hot?: boolean }) {
  const legs = useGameLegList();
  const shown = text ?? lastName(name);
  if (!shown) return null;
  const mine = !!name && legs.some((l) => mentions(name, l.name));
  const c = mine ? "#f5c542" : color;
  const label = (mine ? "⭐ " : "") + (icon ? icon + " " : "") + shown;
  const w = label.length * fs * 0.62 + fs * 1.1;
  return (
    <g className={"pc-tag" + (mine ? " pc-mine" : "") + (mine && hot ? " pc-mine-hot" : "")} transform={`translate(${x} ${y})`} pointerEvents="none" data-testid="name-tag" data-mine={mine ? "1" : undefined}>
      {mine ? <circle className="pc-mine-ring" cy={fs * 2.6} r={fs * 2.2} fill="none" stroke={c} strokeWidth={fs * 0.22} style={{ filter: `drop-shadow(0 0 ${fs * 0.8}px ${c})` }} /> : null}
      <rect x={-w / 2} y={-fs * 1.15} width={w} height={fs * 1.45} rx={fs * 0.7} fill="rgba(11,6,24,0.88)" stroke={c} strokeWidth={fs * (mine ? 0.2 : 0.12)} style={{ filter: `drop-shadow(0 0 ${fs * (mine ? 0.7 : 0.35)}px ${c})` }} />
      <text y={0} fontSize={fs} fontWeight="900" textAnchor="middle" fill={mine ? "#fde68a" : "#fff"} letterSpacing={fs * 0.03}>{label}</text>
      {mine && hot ? <text className="pc-burst" y={-fs * 2.2} fontSize={fs * 1.3} fontWeight="900" textAnchor="middle" fill="#f5c542" style={{ paintOrder: "stroke", stroke: "rgba(0,0,0,0.85)", strokeWidth: fs * 0.3 }}>⭐ Your player!</text> : null}
    </g>
  );
}

export function Chibi({ x, y, s, color, mood = "idle", num, flip, dim, delay = 0 }: { x: number; y: number; s: number; color: string; mood?: "idle" | "jump" | "sad" | "hype" | "swing" | "throw" | "run"; num?: string | null; flip?: boolean; dim?: boolean; delay?: number }) {
  return (
    <g transform={`translate(${x} ${y})${flip ? " scale(-1 1)" : ""}`} opacity={dim ? 0.55 : 1}>
      <ellipse className="pc-ring" rx={s * 1.1} ry={s * 0.35} fill="none" stroke={color} strokeWidth={s * 0.18} style={{ filter: `drop-shadow(0 0 ${s * 0.5}px ${color})`, animationDelay: `${delay}ms` }} />
      <g className={`pc-body pc-${mood}`} style={{ animationDelay: `${delay}ms` }}>
        <rect x={-s * 0.55} y={-s * 1.5} width={s * 1.1} height={s * 1.2} rx={s * 0.35} fill="#0b0618" stroke={color} strokeWidth={s * 0.16} style={{ filter: `drop-shadow(0 0 ${s * 0.4}px ${color})` }} />
        {num ? (
          <text y={-s * 0.62} fontSize={s * 0.62} fontWeight="900" textAnchor="middle" fill="#fff">{num}</text>
        ) : null}
        <line x1={-s * 0.25} y1={-s * 0.3} x2={-s * 0.3} y2={0} stroke={color} strokeWidth={s * 0.2} strokeLinecap="round" />
        <line x1={s * 0.25} y1={-s * 0.3} x2={s * 0.3} y2={0} stroke={color} strokeWidth={s * 0.2} strokeLinecap="round" />
        <g className="pc-arms">
          <line x1={-s * 0.55} y1={-s * 1.2} x2={-s * 0.95} y2={mood === "jump" || mood === "hype" ? -s * 2.1 : -s * 0.7} stroke={color} strokeWidth={s * 0.18} strokeLinecap="round" />
          <line x1={s * 0.55} y1={-s * 1.2} x2={s * 0.95} y2={mood === "jump" || mood === "hype" || mood === "throw" ? -s * 2.1 : mood === "swing" ? -s * 1.6 : -s * 0.7} stroke={color} strokeWidth={s * 0.18} strokeLinecap="round" />
          {mood === "swing" ? <line x1={s * 0.95} y1={-s * 1.6} x2={s * 2.0} y2={-s * 2.4} stroke="#f5c542" strokeWidth={s * 0.2} strokeLinecap="round" /> : null}
        </g>
        <circle cy={-s * 2.25} r={s * 0.82} fill="#0b0618" stroke={color} strokeWidth={s * 0.18} style={{ filter: `drop-shadow(0 0 ${s * 0.5}px ${color})` }} />
        <circle cy={-s * 2.25} r={s * 0.5} fill="none" stroke="#c026ff" strokeWidth={s * 0.06} opacity="0.7" />
        {mood === "sad" ? (
          <path d={`M${-s * 0.32} ${-s * 2.25} h${s * 0.18} M${s * 0.14} ${-s * 2.25} h${s * 0.18} M${-s * 0.2} ${-s * 1.9} q${s * 0.2} ${-s * 0.15} ${s * 0.4} 0`} stroke="#fff" strokeWidth={s * 0.1} fill="none" strokeLinecap="round" />
        ) : (
          <>
            <circle cx={-s * 0.25} cy={-s * 2.3} r={s * 0.13} fill="#fff" />
            <circle cx={s * 0.25} cy={-s * 2.3} r={s * 0.13} fill="#fff" />
          </>
        )}
      </g>
    </g>
  );
}

/** Emote burst text, floats up and fades. */
export function Burst({ x, y, s, text, color }: { x: number; y: number; s: number; text: string; color: string }) {
  return (
    <g transform={`translate(${x} ${y})`} pointerEvents="none">
      <circle className="pc-flash" r={s * 2.2} fill="none" stroke={color} strokeWidth={s * 0.25} />
      <text className="pc-burst" y={-s * 3.4} fontSize={s * 1.3} fontWeight="900" textAnchor="middle" fill="#fff" style={{ paintOrder: "stroke", stroke: "rgba(0,0,0,0.8)", strokeWidth: s * 0.3 }}>{text}</text>
    </g>
  );
}

const isShot = (p: LivePlay) => p.x !== null && p.y !== null && !/free throw/i.test(p.typeText + p.text) && /shot|layup|dunk|jumper|hook|tip|three point|makes|misses/i.test(p.typeText + " " + p.text);

function shotEmote(p: LivePlay): string {
  const t = p.text.toLowerCase();
  if (!p.scoring) return /block/.test(t) ? "🚫 Rejected" : "😬 Clank";
  if (/dunk/.test(t)) return "💥 Slam";
  if (p.points >= 3) return "💦 Splash";
  if (/and one|and-1/.test(t)) return "💪 And-1";
  if (/layup/.test(t)) return "🎯 Bucket";
  return "🔥 Bucket";
}

// Half-court formation spots (ESPN feet, rim at 25,5.25). Illustrative, not tracking.
const OFF: [number, number][] = [[25, 26], [8, 18], [42, 18], [6, 4], [44, 4]];
const DEF: [number, number][] = [[25, 21], [12, 15], [38, 15], [14, 6], [36, 6]];

/** Arcade player: team-colored jersey with the number ESPN lists, a glowing floor ring, an idle bounce. */
export function JerseySprite({ x, y, s, color, num, active, dim, delay = 0, mood = "idle" }: { x: number; y: number; s: number; color: string; num?: string | null; active?: boolean; dim?: boolean; delay?: number; mood?: "idle" | "jump" | "sad" }) {
  const w = s * 1.25;
  return (
    <g className="js-wrap" style={{ transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)` }} opacity={dim ? 0.7 : 1}>
      <ellipse rx={s * 0.95} ry={s * 0.32} fill="rgba(0,0,0,0.45)" />
      {active ? <ellipse className="js-active" rx={s * 1.35} ry={s * 0.48} fill="none" stroke="#f5c542" strokeWidth={s * 0.16} style={{ filter: `drop-shadow(0 0 ${s * 0.6}px #f5c542)` }} /> : <ellipse rx={s * 1.05} ry={s * 0.36} fill="none" stroke={color} strokeWidth={s * 0.1} opacity="0.8" />}
      <g className={"js-body js-" + mood} style={{ animationDelay: `${delay}ms` }}>
        {/* legs */}
        <rect x={-w * 0.38} y={-s * 0.95} width={w * 0.28} height={s * 0.95} rx={s * 0.1} fill="#0b0618" stroke={color} strokeWidth={s * 0.06} />
        <rect x={w * 0.1} y={-s * 0.95} width={w * 0.28} height={s * 0.95} rx={s * 0.1} fill="#0b0618" stroke={color} strokeWidth={s * 0.06} />
        {/* shorts */}
        <path d={`M${-w * 0.48} ${-s * 1.45} H${w * 0.48} L${w * 0.42} ${-s * 0.85} H${-w * 0.42} Z`} fill={color} stroke="rgba(0,0,0,0.5)" strokeWidth={s * 0.05} />
        {/* tank-top jersey */}
        <path d={`M${-w * 0.5} ${-s * 1.45} L${-w * 0.5} ${-s * 2.35} L${-w * 0.28} ${-s * 2.6} Q0 ${-s * 2.3} ${w * 0.28} ${-s * 2.6} L${w * 0.5} ${-s * 2.35} L${w * 0.5} ${-s * 1.45} Z`} fill={color} stroke="#fff" strokeWidth={s * 0.08} style={{ filter: `drop-shadow(0 0 ${s * 0.35}px ${color})` }} />
        <path d={`M${-w * 0.5} ${-s * 1.62} H${w * 0.5}`} stroke="rgba(255,255,255,0.55)" strokeWidth={s * 0.07} />
        {num ? <text y={-s * 1.72} fontSize={s * (num.length > 1 ? 0.62 : 0.72)} fontWeight="900" textAnchor="middle" fill="#fff" style={{ paintOrder: "stroke", stroke: "rgba(0,0,0,0.6)", strokeWidth: s * 0.08 }}>{num}</text> : null}
        {/* arms */}
        <line x1={-w * 0.55} y1={-s * 2.3} x2={-w * 0.7} y2={mood === "jump" ? -s * 3.3 : -s * 1.55} stroke={color} strokeWidth={s * 0.2} strokeLinecap="round" />
        <line x1={w * 0.55} y1={-s * 2.3} x2={w * 0.7} y2={mood === "jump" ? -s * 3.3 : -s * 1.55} stroke={color} strokeWidth={s * 0.2} strokeLinecap="round" />
        {/* head */}
        <circle cy={-s * 3.0} r={s * 0.42} fill="#1a1030" stroke={color} strokeWidth={s * 0.1} />
        <path d={`M${-s * 0.4} ${-s * 3.08} Q0 ${-s * 3.6} ${s * 0.4} ${-s * 3.08}`} fill={color} opacity="0.9" />
      </g>
    </g>
  );
}

/** Basketball: 10 on the floor, 5 per side. Offense = team of the newest play; the newest shooter stands at ESPN's real spot. Older shots are faint markers.
 * Never frozen: after each real play is held for a few beats the floor runs real half-court sets (pick-and-roll, drive-and-kick,
 * pin-down, horns, a fast-break push when possession flips) with a purposeful ball and a reactive defense; huddles + chalkboard
 * on timeouts/breaks, a momentum glow, heat rings on your prop players, and the ★ YOUR PICK spotlight until the next bucket. */
export function CourtCrew({ snap, awayColor, homeColor, freshIds, scale = 1, maxY = 45 }: { snap: LiveSnap; awayColor: string; homeColor: string; freshIds: string[]; /** Sprite size multiplier: the tall portrait court draws players bigger. */ scale?: number; /** Deepest floor y the players may use. */ maxY?: number }) {
  const legs = useGameLegList();
  const { pick, result } = useCourt();
  const shots = snap.plays.filter(isShot).slice(-24);
  const last = shots[shots.length - 1];
  const newest = snap.plays[snap.plays.length - 1];
  const brk = currentBreak(snap.plays);
  const lastPlay = [...snap.plays].reverse().find((p) => p.teamId);
  const offHome = (lastPlay?.teamId ?? last?.teamId) === snap.homeId;
  const offC = offHome ? homeColor : awayColor;
  const offAbbr = offHome ? snap.homeAbbr : snap.awayAbbr;
  const homePl = floorPlayers(snap.boxes.find((b) => b.abbr === snap.homeAbbr));
  const awayPl = floorPlayers(snap.boxes.find((b) => b.abbr === snap.awayAbbr));
  const other = [...snap.plays].reverse().slice(0, 3).find((p) => /steal|block/i.test(p.text) && freshIds.includes(p.id));
  const shooterNow = !brk && !!last && lastPlay === last;
  const sx = last ? Math.max(1.5, Math.min(48.5, last.x as number)) : 0;
  const sy = last ? Math.max(3.5, Math.min(31.5, last.y as number)) : 0;
  let si = -1;
  if (shooterNow) {
    let best = Infinity;
    OFF.forEach(([x, y], i) => { const d = (x - sx) ** 2 + (y - sy) ** 2; if (d < best) { best = d; si = i; } });
  }
  const handler = si >= 0 ? si : 0;
  const shooterName = shooterNow && last ? namedPlayer(last.text) : null;
  const shooterNum = shooterName ? jerseyOf(snap, shooterName, offAbbr) : null;

  // Beat clock: restarts on every new ESPN play, frozen on a break or with reduced motion.
  const seed = newest?.id ?? "0";
  const [beat, setBeat] = useState<{ seed: string; tick: number }>({ seed, tick: 0 });
  useEffect(() => {
    if (brk) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setBeat((b) => (b.seed === seed ? { seed, tick: b.tick + 1 } : { seed, tick: 1 })), BEAT_MS);
    return () => window.clearInterval(id);
  }, [seed, brk]);
  const tick = beat.seed === seed ? beat.tick : 0;
  const possId = lastPlay ? possessionAfter(lastPlay, snap.homeId, snap.awayId) : null;
  const flip = !!possId && !!lastPlay?.teamId && possId !== lastPlay.teamId;
  const plan = crewPhase({ brk, tick, hold: shooterNow ? 3 : 1, seed, flip, maxY });
  const fr = plan.phase === "play" ? plan.frame : null;
  const homeOff = fr ? (possId ?? lastPlay?.teamId) === snap.homeId : offHome;
  const offColor = homeOff ? homeColor : awayColor;

  // Huddles: each side jogs to its own sideline during a timeout / break.
  const hud = (cx: number, i: number): [number, number] => { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; return [cx + Math.cos(a) * 2.6, 23 + Math.sin(a) * 2.6]; };
  const offAt = (i: number): [number, number] => brk ? hud(offHome ? 45 : 5, i) : fr ? fr.off[i] : i === si && shooterNow ? [sx, sy] : OFF[i];
  const defAt = (i: number): [number, number] => brk ? hud(offHome ? 5 : 45, i) : fr ? fr.def[i] : DEF[i];
  const isLeg = (p?: LivePlayer) => !!p && legs.some((l) => (l.athleteId && l.athleteId === p.id) || mentions(p.name, l.name));
  const isPick = (p?: LivePlayer) => !!p && pick?.kind === "player" && (pick.id === p.id || sameName(p.name, pick.name));
  const sw = winSwing(snap.win);
  const glowC = sw ? (sw.side === "home" ? homeColor : awayColor) : null;
  const pickOnFloor = pick?.kind === "player" && [...homePl, ...awayPl].some((p) => isPick(p));
  const hitNow = result?.hit && pick?.kind === "player";
  const spots: React.ReactNode[] = [];
  const sprite = (key: string, at: [number, number], p: LivePlayer | undefined, el: React.ReactNode) => {
    const spot = isPick(p);
    const heat = isLeg(p);
    if (spot) {
      spots.push(
          <g key={"spot" + key} className="js-wrap" style={{ transform: "translate(" + at[0].toFixed(2) + "px, " + at[1].toFixed(2) + "px)" }} data-testid="pick-spotlight" pointerEvents="none">
            <ellipse className={"ca-spot" + (hitNow ? " ca-spot-hit" : "")} rx={2.6} ry={1} fill="rgba(56,232,255,0.12)" stroke="#38e8ff" strokeWidth={0.28} />
            <ellipse className="ca-spot ca-spot2" rx={3.2} ry={1.25} fill="none" stroke="#f5c542" strokeWidth={0.22} />
            <path className="ca-beam" d="M-1.6 -4.6 L1.6 -4.6 L2.6 0 L-2.6 0 Z" fill="url(#ca-beam)" />
          </g>,
          // The tag is drawn in the top layer (after every sprite, shooter tag and burst) so no player can ever sit on it; it rides with the player.
          <g key={"stag" + key} className="js-wrap" style={{ transform: "translate(" + Math.max(4.6, Math.min(45.4, at[0])).toFixed(2) + "px, " + (at[1] - 5.6 >= 1.4 ? at[1] - 5.6 : at[1] + 2.5).toFixed(2) + "px)" }} data-testid="pick-tag" pointerEvents="none">
            <g className="ca-picktag" transform="translate(0 0)">
              <rect x={-4.3} y={-1.05} width={8.6} height={1.6} rx={0.8} fill="rgba(11,6,24,0.94)" stroke="#f5c542" strokeWidth={0.16} />
              <text y={0.12} fontSize={0.95} fontWeight={900} textAnchor="middle" fill="#fde68a">★ YOUR PICK</text>
            </g>
          </g>
      );
    }
    return (
      <g key={key}>
        {heat ? <g className="js-wrap" style={{ transform: "translate(" + at[0].toFixed(2) + "px, " + at[1].toFixed(2) + "px)" }}><ellipse className="ca-heat" rx={2.1} ry={0.8} fill="none" stroke="#ff5a1f" strokeWidth={0.22} data-testid="prop-heat-ring" /></g> : null}
        {el}
      </g>
    );
  };
  // One sprite per real player, keyed by team, so when possession flips they run from offense spots to defense spots.
  const team = (home: boolean) => {
    const pl = home ? homePl : awayPl;
    const color = home ? homeColor : awayColor;
    const onO = home === homeOff;
    return [0, 1, 2, 3, 4].map((i) => {
      const at = onO ? offAt(i) : defAt(i);
      const shooter = !fr && onO && i === si && shooterNow;
      const mood = shooter ? (last!.scoring ? "jump" : "sad") : !onO && fr?.closeout === i ? "jump" : "idle";
      const active = !brk && onO && (fr ? fr.holder === i : i === handler);
      return sprite((home ? "h" : "a") + i, at, pl[i], <JerseySprite x={at[0]} y={at[1]} s={(shooter ? 1.4 : onO ? 1.1 : 1.05) * scale} color={color} num={shooter && shooterNum ? shooterNum : pl[i]?.jersey ?? null} active={active} dim={!brk && !onO} mood={mood} delay={i * 190 + (onO ? 90 : 0)} />);
    });
  };
  return (
    <g className={"pc-crew" + (brk ? " ca-huddle" : "") + (fr ? " ca-play" : "")} data-testid="court-crew" data-break={brk ?? undefined} data-phase={plan.phase}>
      <defs>
        <linearGradient id="ca-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#38e8ff" stopOpacity="0" /><stop offset="1" stopColor="#38e8ff" stopOpacity="0.35" /></linearGradient>
        {glowC ? <radialGradient id="ca-mo" cx="50%" cy="30%" r="70%"><stop offset="0" stopColor={glowC} stopOpacity={Math.min(0.32, 0.08 + sw!.delta / 100)} /><stop offset="1" stopColor={glowC} stopOpacity="0" /></radialGradient> : null}
      </defs>
      {glowC ? <rect className="ca-glow" x="0" y="0" width="50" height="47" fill="url(#ca-mo)" pointerEvents="none" data-testid="court-momentum-glow" /> : null}
      {shots.filter((p) => p !== last || !shooterNow).map((p) => {
        const color = p.teamId === snap.homeId ? homeColor : awayColor;
        const x = Math.max(0.5, Math.min(49.5, p.x as number));
        const y = Math.max(0.5, Math.min(31.5, p.y as number));
        return p.scoring ? <circle key={p.id} cx={x} cy={y} r="0.45" fill={color} opacity="0.5" /> : <path key={p.id} d={"M" + (x - 0.35) + " " + (y - 0.35) + " l0.7 0.7 m0 -0.7 l-0.7 0.7"} stroke={color} strokeWidth="0.18" opacity="0.45" />;
      })}
      {fr?.screen ? (
        <g key={"scr" + tick} className="ca-screen" transform={"translate(" + fr.screen.at[0].toFixed(2) + " " + (fr.screen.at[1] + 0.5).toFixed(2) + ")"} pointerEvents="none" data-testid="screen-cue">
          <line x1={-1.3} y1={0} x2={1.3} y2={0} stroke="#e8f6ff" strokeWidth={0.32} strokeLinecap="round" />
          <text y={1.25} fontSize={0.72} fontWeight={900} textAnchor="middle" fill="#e8f6ff" letterSpacing={0.05}>SCREEN</text>
        </g>
      ) : null}
      {team(!homeOff)}
      {team(homeOff)}
      {pick?.kind === "player" && !pickOnFloor ? (
        <g transform={"translate(" + (pick.teamId === snap.homeId ? 47 : 3) + " 29)"} data-testid="pick-spotlight" data-bench="1" pointerEvents="none">
          <ellipse className="ca-spot" rx={2.4} ry={0.9} fill="rgba(56,232,255,0.12)" stroke="#38e8ff" strokeWidth={0.26} />
          <text y={-1.6} fontSize={0.95} fontWeight={900} textAnchor="middle" fill="#fde68a" style={{ paintOrder: "stroke", stroke: "rgba(0,0,0,.8)", strokeWidth: 0.25 }}>★ {lastName(pick.name)} (bench)</text>
        </g>
      ) : null}
      {fr?.pass ? <line key={"zip" + tick} className="ca-zip" x1={fr.pass.fromAt[0] + 0.7} y1={fr.pass.fromAt[1] - 0.6} x2={fr.ball[0]} y2={fr.ball[1]} stroke="#fdba74" strokeWidth={0.22} strokeLinecap="round" pointerEvents="none" data-testid="pass-zip" /> : null}
      {fr ? (
        <g className="js-wrap ca-ball" style={{ transform: "translate(" + fr.ball[0].toFixed(2) + "px, " + fr.ball[1].toFixed(2) + "px)", transitionDuration: fr.pass ? "420ms" : "1000ms", transitionTimingFunction: fr.pass ? "cubic-bezier(.2,.8,.3,1)" : "cubic-bezier(.45,.05,.35,1)" }} pointerEvents="none" data-testid="ambient-ball" data-holder={fr.holder} data-pass={fr.pass?.kind}>
          <circle className={fr.dribble ? "ca-dribble" : undefined} r="0.5" fill="#f97316" stroke="#000" strokeWidth="0.1" />
        </g>
      ) : null}
      {fr ? (
        <g className="ca-setlabel" pointerEvents="none" data-testid="play-set" data-set={fr.set} data-beat={fr.beat}>
          <text key={fr.set + fr.beat} className="ca-cue" x={1.2} y={1.7} fontSize={0.95} fontWeight={900} fill="#bdf4ff" style={{ paintOrder: "stroke", stroke: "rgba(0,0,0,.75)", strokeWidth: 0.22 }}>
            <tspan fill={offColor}>▶ </tspan>{fr.name} · <tspan fill="#fff" fontWeight={700}>{fr.cue}</tspan>
          </text>
        </g>
      ) : null}
      {brk ? <Chalkboard kind={brk} text={newest?.text ?? ""} /> : null}
      {shooterNow && last && !fr ? (
        <g className="pc-newest" key={last.id}>
          <Tag x={sx} y={Math.max(2, sy - 6.2)} fs={1.6} name={shooterName} hot={freshIds.includes(last.id)} color={offC} />
          <circle className={"pc-ball " + (last.scoring ? "pc-in" : "pc-out")} r="0.55" fill="#f97316" stroke="#000" strokeWidth="0.1" style={{ ["--fx" as string]: sx + "px", ["--fy" as string]: sy - 3 + "px", ["--tx" as string]: "25px", ["--ty" as string]: "5.25px" } as React.CSSProperties} />
          {last.scoring ? <circle className="pc-swish" cx="25" cy="5.25" r="1.2" fill="none" stroke="#f5c542" strokeWidth="0.25" /> : null}
          {freshIds.includes(last.id) ? <Burst x={sx} y={sy - 0.5} s={1} text={shotEmote(last)} color={offC} /> : null}
        </g>
      ) : null}
      {other ? <Burst x={25} y={20} s={1} text={/steal/i.test(other.text) ? "🫳 Picked" : "🚫 Rejected"} color={other.teamId === snap.homeId ? homeColor : awayColor} /> : null}
      {spots}
    </g>
  );
}

/** Coach's chalkboard on center court during a stoppage: X's and O's drawn in, with an animated play arrow. */
function Chalkboard({ kind, text }: { kind: BreakKind; text: string }) {
  const label = kind === "half" ? "HALFTIME" : kind === "period" ? (/overtime|\bot\b/i.test(text) ? "END OF OT" : "END OF PERIOD") : "TIMEOUT";
  const team = kind === "timeout" ? (text.match(/^([A-Za-z0-9 .'’-]+?)\s+(?:full |short |20 sec\.? |official )?time ?out/i)?.[1] ?? null) : null;
  return (
    <g transform="translate(25 15)" className="ca-board" data-testid="huddle-board" pointerEvents="none">
      <rect x={-9} y={-5.6} width={18} height={11.2} rx={0.8} fill="rgba(9,36,26,0.92)" stroke="#e8f6ff" strokeWidth={0.25} style={{ filter: "drop-shadow(0 0 0.8px #38e8ff)" }} />
      <text y={-4} fontSize={1.15} fontWeight={900} textAnchor="middle" fill="#f5c542" letterSpacing={0.1}>{label}</text>
      {team ? <text y={-2.75} fontSize={0.75} fontWeight={800} textAnchor="middle" fill="#bdf4ff">{team.length > 22 ? team.slice(0, 21) + "…" : team}</text> : null}
      {([[-5, -1], [-2, 2.5], [3, 2.6], [5.6, -0.6], [0, -1.2]] as [number, number][]).map(([x, y], i) => (
        <text key={"o" + i} x={x} y={y} fontSize={1.3} fontWeight={900} textAnchor="middle" fill="#fff" className="ca-chalk" style={{ animationDelay: i * 0.18 + "s" }}>O</text>
      ))}
      {([[-4, 1.1], [-0.6, 3.7], [4, 0.6], [1.6, -0.3]] as [number, number][]).map(([x, y], i) => (
        <text key={"x" + i} x={x} y={y} fontSize={1.2} fontWeight={900} textAnchor="middle" fill="#ff8fa3" className="ca-chalk" style={{ animationDelay: 0.9 + i * 0.18 + "s" }}>X</text>
      ))}
      <path className="ca-arrow" d="M-5 -1.4 C -3 -3.6, 1 -3.6, 5.2 -1.2" fill="none" stroke="#38e8ff" strokeWidth={0.22} pathLength={1} />
      <path className="ca-arrow ca-arrow2" d="M-2 2.1 Q 0.5 0.5 2.6 2.2" fill="none" stroke="#f5c542" strokeWidth={0.2} strokeDasharray="0.4 0.3" pathLength={1} />
    </g>
  );
}

function jerseyOf(snap: LiveSnap, name: string, abbr: string): string | null {
  const parts = name.replace(/\./g, ". ").trim().split(/\s+/);
  const last = parts[parts.length - 1]?.toLowerCase().replace(/[^a-z]/g, "");
  if (!last) return null;
  const hits = (snap.boxes.find((b) => b.abbr === abbr)?.players ?? []).filter((p) => p.name.toLowerCase().replace(/[^a-z ]/g, "").split(" ").pop() === last && p.jersey);
  return hits.length === 1 ? (hits[0].jersey as string) : null;
}

/** Scoring run from ESPN's posted scores: points by one side since the other last scored. */
export function scoringRun(snap: LiveSnap): { side: "home" | "away"; pts: number; opp: number } | null {
  const scored = snap.plays.filter((p) => p.scoring && p.awayScore !== null && p.homeScore !== null);
  if (scored.length < 2) return null;
  const sideOf = (i: number) => {
    const p = scored[i];
    const prev = i > 0 ? scored[i - 1] : null;
    if (!prev) return p.teamId === snap.homeId ? "home" : "away";
    return (p.homeScore ?? 0) > (prev.homeScore ?? 0) ? "home" : "away";
  };
  const side = sideOf(scored.length - 1);
  let start = scored.length - 1;
  while (start > 0 && sideOf(start - 1) === side) start--;
  if (start === 0) return null; // window starts mid-run; can't see where it began
  const base = scored[start - 1];
  const end = scored[scored.length - 1];
  const pts = side === "home" ? (end.homeScore ?? 0) - (base.homeScore ?? 0) : (end.awayScore ?? 0) - (base.awayScore ?? 0);
  return pts > 0 ? { side, pts, opp: 0 } : null;
}

/** Combo meter: glows bigger the longer the run. Real scores only. */
export function RunMeter({ snap, awayColor, homeColor }: { snap: LiveSnap; awayColor: string; homeColor: string }) {
  const r = scoringRun(snap);
  if (!r || r.pts < 5) return null;
  const color = r.side === "home" ? homeColor : awayColor;
  const abbr = r.side === "home" ? snap.homeAbbr : snap.awayAbbr;
  const lvl = Math.min(5, Math.floor(r.pts / 3));
  return (
    <div className="pc-runmeter" style={{ ["--team" as string]: color } as React.CSSProperties} data-testid="run-meter">
      <b>{abbr} {r.pts}-0 RUN</b>
      <span className="pc-run-bar">{Array.from({ length: 5 }, (_, i) => <i key={i} className={i < lvl ? "on" : ""} />)}</span>
    </div>
  );
}

const PITCH_EMOTE = { ball: "Ball", strike: "Strike! 🔥", foul: "Foul", play: "In play 💥" } as const;

function playEmote(t: string): string | null {
  const s = t.toLowerCase();
  if (/homered|home run/.test(s)) return "🎆 GONE!";
  if (/struck out/.test(s)) return "K! 🔥";
  if (/tripled/.test(s)) return "Triple! 💨";
  if (/doubled/.test(s) && !/double play/.test(s)) return "Double! 💪";
  if (/singled/.test(s)) return "Hit!";
  if (/walked/.test(s)) return "Walk";
  if (/double play/.test(s)) return "DP! 😬";
  if (/grounded|flied|lined|popped|out/.test(s)) return "Out 😬";
  return null;
}

/** Baseball: pitcher, batter on ESPN's posted side, runners on ESPN's occupied bases, a dim fielding formation. */
export function DiamondCrew({ snap, awayColor, homeColor, freshIds }: { snap: LiveSnap; awayColor: string; homeColor: string; freshIds: string[] }) {
  const bug = snap.bug;
  if (!bug) return null;
  const bat = bug.half === "bottom" ? homeColor : awayColor;
  const fld = bug.half === "bottom" ? awayColor : homeColor;
  const ab = snap.atBat;
  const lefty = /^l/i.test(ab?.bats ?? "");
  const pitches = ab && !ab.final ? ab.pitches : [];
  const lp = pitches[pitches.length - 1];
  const lastPlay = [...snap.plays].reverse().find((p) => p.text && playEmote(p.text));
  const fresh = lastPlay && freshIds.includes(lastPlay.id) ? lastPlay : null;
  const em = fresh ? playEmote(fresh.text) : null;
  const hr = !!fresh && /homered|home run/i.test(fresh.text);
  const outs = bug.outs ?? 0;
  // Names only from ESPN: the situation's batter id, else ESPN's "X pitches to Y" at-bat line; pitcher from that line or the posted arm.
  const vs = !ab?.final ? ab?.text?.match(/^(.+?) pitches to (.+?)\.?$/) : null;
  const batterName = nameById(snap, bug.batterId) ?? vs?.[2] ?? null;
  const fieldId = bug.half === "bottom" ? snap.awayId : snap.homeId;
  const arm = (snap.arms ?? []).filter((a) => a.teamId === fieldId).slice(-1)[0];
  const pitcherName = vs?.[1] ?? arm?.name ?? null;
  // 1B, 2B, SS, 3B, LF, CF, RF (+ pitcher and catcher below) = 9 fielders.
  const fielders: [number, number][] = [[80, 36], [70, 27], [50, 27], [40, 36], [30, 14], [60, 9], [90, 14]];
  return (
    <g className="pc-crew" data-testid="diamond-crew">
      {fielders.map(([x, y], i) => <Chibi key={"f" + i} x={x} y={y} s={1.6} color={fld} delay={i * 230} />)}
      <Chibi x={60} y={43} s={1.9} color={fld} mood={lp ? "throw" : "idle"} />
      <Chibi x={60} y={70} s={1.5} color={fld} />
      {bug.onFirst ? <Chibi x={84} y={45} s={1.7} color={bat} mood="run" delay={100} /> : null}
      {bug.onSecond ? <Chibi x={63} y={22} s={1.7} color={bat} mood="run" delay={300} /> : null}
      {bug.onThird ? <Chibi x={36} y={45} s={1.7} color={bat} mood="run" delay={500} /> : null}
      <Chibi x={lefty ? 66 : 54} y={65} s={1.9} color={bat} mood="swing" flip={lefty} />
      <Tag x={lefty ? 66 : 54} y={55.5} fs={3.2} name={batterName} color={bat} icon="🏏" />
      <Tag x={60} y={34} fs={3.2} name={pitcherName} color={fld} icon="⚾" />
      {bug.onFirst ? <Tag x={84} y={36} fs={2.9} name={nameById(snap, bug.baseIds?.[0])} color={bat} /> : null}
      {bug.onSecond ? <Tag x={63} y={13} fs={2.9} name={nameById(snap, bug.baseIds?.[1])} color={bat} /> : null}
      {bug.onThird ? <Tag x={36} y={36} fs={2.9} name={nameById(snap, bug.baseIds?.[2])} color={bat} /> : null}
      {lp ? (
        <g key={lp.id}>
          <circle className="pc-pitch" r="0.9" fill="#fff" stroke="#000" strokeWidth="0.15" />
          <Burst x={60} y={58} s={1.3} text={PITCH_EMOTE[lp.call] + (lp.mph ? ` ${Math.round(lp.mph)}` : "")} color={lp.call === "strike" ? "#ff3b5c" : lp.call === "ball" ? "#38bdf8" : "#f5c542"} />
        </g>
      ) : null}
      {em && fresh ? <Burst key={fresh.id} x={60} y={30} s={2} text={em} color={hr ? "#f5c542" : bat} /> : null}
      {hr ? (
        <g className="pc-fireworks" key={"fw" + fresh!.id}>
          {[[25, 10], [95, 8], [60, 4]].map(([x, y], k) => (
            <g key={k} transform={`translate(${x} ${y})`}>
              {Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return <line key={i} x1="0" y1="0" x2={Math.cos(a) * 6} y2={Math.sin(a) * 6} stroke={["#f5c542", "#c026ff", "#22d3ee"][k]} strokeWidth="0.6" strokeLinecap="round" />; })}
            </g>
          ))}
        </g>
      ) : null}
      <g transform="translate(6 62)">
        <text fontSize="3.4" fontWeight="900" fill="#fff">OUTS</text>
        {[0, 1, 2].map((i) => <circle key={i} cx={15 + i * 4.2} cy={-1.2} r="1.5" fill={i < outs ? "#ff3b5c" : "rgba(255,255,255,0.15)"} style={i < outs ? { filter: "drop-shadow(0 0 2px #ff3b5c)" } : undefined} />)}
      </g>
      {bug.balls !== null || bug.strikes !== null ? (
        <text x="114" y="62" fontSize="4" fontWeight="900" textAnchor="end" fill="#fff">{bug.balls ?? 0}-{bug.strikes ?? 0}</text>
      ) : null}
    </g>
  );
}

/* ---------- Football: 11 v 11 at ESPN's posted line of scrimmage (fixed formation) ---------- */
export function FieldCrew({ snap, ball, dir, offense, defense, freshIds, bare = false }: { snap: LiveSnap; ball: number | null; dir: 1 | -1; offense: string; defense: string; freshIds: string[]; bare?: boolean }) {
  if (ball === null) return null;
  // Offense: 5 OL on the line, QB, RB, 2 WR wide, TE, slot. Defense: 4 DL, 3 LB, 2 CB, 2 S. Offsets in yards behind (-) / past (+) the line.
  const off: [number, number][] = [[-1.5, 21], [-1.5, 24], [-1.5, 27], [-1.5, 30], [-1.5, 33], [-5, 27], [-9, 27], [-1.5, 6], [-1.5, 48], [-1.5, 37], [-3, 15]];
  const def: [number, number][] = [[1.5, 22], [1.5, 25.5], [1.5, 29], [1.5, 32.5], [5, 18], [5, 27], [5, 36], [2.5, 7], [2.5, 47], [12, 18], [12, 36]];
  const at = (dx: number) => Math.max(2, Math.min(118, ball + dx * dir));
  const fresh = [...snap.plays].reverse().find((p) => freshIds.includes(p.id));
  const t = fresh ? `${fresh.typeText} ${fresh.text}`.toLowerCase() : "";
  // Who ESPN's latest play names first: the passer on a pass (QB spot), the carrier on a run (RB spot).
  const lp = [...snap.plays].reverse().find((p) => namedPlayer(p.text));
  const lpT = lp ? lp.text.toLowerCase() : "";
  const lead = lp && /pass|sacked|scramble/.test(lpT) ? { i: 5, name: namedPlayer(lp.text) } : lp && /(left|right) (end|tackle|guard)|up the middle|rush|run/.test(lpT) ? { i: 6, name: namedPlayer(lp.text) } : null;
  const em = !fresh ? null : /touchdown/.test(t) ? "TD! 🔥" : /intercept/.test(t) ? "Picked! 😱" : /fumble/.test(t) && fresh.turnover ? "Fumble! 😬" : /sack/.test(t) ? "Sacked 💥" : /field goal/.test(t) && /good/.test(t) ? "It's good! 🎯" : (fresh.yards ?? 0) >= 20 ? "Big gain! 💨" : (fresh.yards ?? 0) >= (fresh.distance ?? 99) && !fresh.penalty ? "1st down 💪" : null;
  return (
    <g className="pc-crew" data-testid="field-crew">
      {def.map(([dx, y], i) => <Chibi key={"d" + i} x={at(dx)} y={y + 3} s={1.15} color={defense} delay={i * 130} flip={dir > 0} />)}
      {off.map(([dx, y], i) => <Chibi key={"o" + i} x={at(dx)} y={y + 3} s={1.15} color={offense} mood={i === 5 && fresh ? "throw" : "idle"} delay={i * 120 + 60} flip={dir < 0} />)}
      {lead && !bare ? <Tag x={at(off[lead.i][0])} y={off[lead.i][1] - 2} fs={3.2} name={lead.name} hot={freshIds.includes(lp!.id)} color={offense} icon={lead.i === 5 ? "🏈" : undefined} /> : null}
      {em && fresh ? <Burst key={fresh.id} x={60} y={20} s={2.2} text={em} color={/picked|fumble|sack/i.test(em) ? "#ff3b5c" : offense} /> : null}
    </g>
  );
}

/* ---------- Hockey: 5 skaters + goalie per side (fixed formation) ---------- */
export function RinkCrew({ snap, awayColor, homeColor, freshIds }: { snap: LiveSnap; awayColor: string; homeColor: string; freshIds: string[] }) {
  // Rink x -100..100. Away defends the left net here, home the right (matches ESPN coordinates as drawn).
  const left: [number, number][] = [[-84, 0], [-55, -18], [-55, 18], [-20, -24], [-12, 0], [-20, 24]];
  const right = left.map(([x, y]) => [-x, y] as [number, number]);
  const fresh = [...snap.plays].reverse().find((p) => freshIds.includes(p.id));
  const t = fresh ? `${fresh.typeText} ${fresh.text}`.toLowerCase() : "";
  const hp = [...snap.plays].reverse().find((p) => p.x !== null && p.y !== null && namedPlayer(p.text));
  const keeper = hp ? (hp.text.match(/saved by ([A-Z][\w'’.-]+(?: [A-Z][\w'’.-]+)*)/)?.[1] ?? null) : null;
  const em = !fresh ? null : fresh.scoring && /goal/.test(t) ? "GOAL! 🚨" : /save/.test(t) ? "Save 🧤" : /penalty/.test(t) ? "Penalty ⏱️" : /\bhit\b/.test(t) ? "Hit! 💥" : /blocked/.test(t) ? "Blocked 🛡️" : /shot/.test(t) ? "Shot 🎯" : null;
  const col = fresh?.teamId === snap.homeId ? homeColor : awayColor;
  return (
    <g className="pc-crew" data-testid="rink-crew">
      {left.map(([x, y], i) => <Chibi key={"a" + i} x={x} y={y + 6} s={3.4} color={awayColor} delay={i * 150} />)}
      {right.map(([x, y], i) => <Chibi key={"h" + i} x={x} y={y + 6} s={3.4} color={homeColor} flip delay={i * 150 + 80} />)}
      {hp && hp.x !== null && hp.y !== null ? <Tag x={hp.x} y={Math.max(-36, -hp.y - 10)} fs={6.8} name={namedPlayer(hp.text)} hot={freshIds.includes(hp.id)} color={hp.teamId === snap.homeId ? homeColor : awayColor} /> : null}
      {hp && hp.x !== null && keeper ? <Tag x={hp.x >= 0 ? 84 : -84} y={-6} fs={6.8} name={keeper} hot={freshIds.includes(hp.id)} color={hp.teamId === snap.homeId ? awayColor : homeColor} icon="🧤" /> : null}
      {em && fresh ? <Burst key={fresh.id} x={fresh.x ?? 0} y={-(fresh.y ?? 0)} s={4} text={em} color={col} /> : null}
    </g>
  );
}

/* ---------- Soccer: 11 v 11 incl. keepers, 4-4-2 (fixed formation) ---------- */
export function PitchCrew({ snap, awayColor, homeColor, freshIds }: { snap: LiveSnap; awayColor: string; homeColor: string; freshIds: string[] }) {
  // Away defends the left goal, home the right (as the pitch is drawn).
  const left: [number, number][] = [[8, 36], [22, 18], [22, 30], [22, 42], [22, 54], [38, 16], [38, 30], [38, 42], [38, 56], [52, 28], [52, 44]];
  const right = left.map(([x, y]) => [120 - x, y] as [number, number]);
  const fresh = [...snap.plays].reverse().find((p) => freshIds.includes(p.id));
  const t = fresh ? `${fresh.typeText} ${fresh.text}`.toLowerCase() : "";
  const Y = "c" + "ard";
  // Latest shot or goal: ESPN writes "Attempt saved. Mohamed Salah (Liverpool) right footed shot…". Tag sits on that side's striker.
  const sp = [...snap.plays].reverse().find((p) => p.teamId && (p.scoring || /goal|shot|attempt|saved/i.test(p.typeText + " " + p.text)));
  const spName = sp ? (sp.text.match(/(?:^|[.!]\s+)([A-Z][\p{L}'’.-]+(?:\s[A-Z\p{Lu}][\p{L}'’.-]+)*)\s\(/u)?.[1] ?? namedPlayer(sp.text)) : null;
  const em = !fresh ? null : fresh.scoring || /^goal/.test(t) ? "GOAL! ⚽🔥" : /saved|save/.test(t) ? "Save 🧤" : new RegExp(`red ${Y}|sent off`).test(t) ? "Sent off 🟥" : new RegExp(`yellow ${Y}|booked`).test(t) ? "Booked 🟨" : /corner/.test(t) ? "Corner 🚩" : /shot|attempt/.test(t) ? "Shot 🎯" : /offside/.test(t) ? "Offside 🚫" : null;
  const col = fresh?.teamId === snap.homeId ? homeColor : awayColor;
  return (
    <g className="pc-crew" data-testid="pitch-crew">
      {left.map(([x, y], i) => <Chibi key={"a" + i} x={x} y={y + 2} s={1.6} color={awayColor} delay={i * 110} />)}
      {right.map(([x, y], i) => <Chibi key={"h" + i} x={x} y={y + 2} s={1.6} color={homeColor} flip delay={i * 110 + 50} />)}
      {sp && spName ? <Tag x={sp.teamId === snap.homeId ? 68 : 52} y={sp.teamId === snap.homeId ? 37 : 23} fs={3.2} name={spName} hot={freshIds.includes(sp.id)} color={sp.teamId === snap.homeId ? homeColor : awayColor} icon={/goal/i.test(sp.typeText) || sp.scoring ? "⚽" : undefined} /> : null}
      {em && fresh ? <Burst key={fresh.id} x={60} y={30} s={2.2} text={em} color={col} /> : null}
    </g>
  );
}
