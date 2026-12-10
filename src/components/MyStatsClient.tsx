"use client";
import { QuestStrip } from "@/components/Quests";

import SaveDataButton from "@/components/SaveDataButton";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import ResetStats from "@/components/ResetStats";
import MascotSlot from "@/components/MascotSlot";
import { StyleSection, TipDeck } from "@/components/StatsExtras";
import { parlayStats } from "@/lib/parlayRecord";
import { myStats, type Group, type Tally } from "@/lib/myStats";
import { unitsRoi } from "@/lib/oddsCalc";
import { getPicks, getServerPicks, subscribe } from "@/lib/pickStore";
import { SPORT_LABEL, type Sport } from "@/lib/types";
import TrackerPro from "@/components/TrackerPro";

const rec = (t: Tally) => `${t.w}-${t.l}${t.p ? `-${t.p}` : ""}`;
const pctColor = (pct: number | null) => (pct == null ? "#a1a1aa" : pct >= 55 ? "var(--gold)" : pct >= 50 ? "var(--plus)" : "var(--minus)");

function Rows({ title, groups, label = (k: string) => k }: { title: string; groups: Group[]; label?: (k: string) => string }) {
  if (!groups.length) return null;
  return (
    <section className="foil-tile p-4">
      <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-purple-200/80">{title}</h2>
      <ul className="mt-2 space-y-1.5">
        {groups.slice(0, 8).map((g) => {
          const pct = g.t.pct;
          return (
            <li key={g.key} className="text-[13px]">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-bold capitalize text-zinc-100">{label(g.key)}</span>
                <span className="tabular shrink-0 text-zinc-400">
                  {rec(g.t)} <b style={{ color: pctColor(pct) }}>{pct == null ? "—" : pct + "%"}</b>
                </span>
              </div>
              <div className="xp-bar mt-1 h-1.5 overflow-hidden rounded-full">
                <div className="xp-fill h-full rounded-full" style={{ width: (pct ?? 0) + "%", background: pctColor(pct), color: pctColor(pct) }} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Heatmap({ days }: { days: Map<string, Tally> }) {
  const today = new Date();
  const cells = Array.from({ length: 70 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (69 - i));
    const key = d.toLocaleDateString("en-CA");
    return { key, t: days.get(key) ?? null };
  });
  return (
    <section className="foil-tile p-4">
      <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-purple-200/80">Last 10 weeks</h2>
      <div className="mt-2 grid grid-flow-col grid-rows-7 gap-1" style={{ gridTemplateColumns: "repeat(10, 1fr)" }}>
        {cells.map(({ key, t }) => {
          const net = t ? t.w - t.l : 0;
          const bg = !t ? "rgba(255,255,255,0.05)" : net > 0 ? "#39ff14" : net < 0 ? "#ff3b5c" : "#a855f7";
          return <span key={key} title={t ? `${key}: ${rec(t)}` : key} className="aspect-square rounded-[3px]" style={{ background: bg, opacity: t ? Math.min(1, 0.45 + 0.15 * (t.w + t.l + t.p)) : 1, boxShadow: t ? `0 0 6px ${bg}` : undefined }} />;
        })}
      </div>
      <p className="mt-2 text-[10px] text-zinc-500">Green: more wins that day. Red: more losses. Purple: even.</p>
    </section>
  );
}

export default function MyStatsClient() {
  const picks = useSyncExternalStore(subscribe, getPicks, getServerPicks);
  const s = useMemo(() => myStats(picks), [picks]);
  const money = useMemo(() => unitsRoi(picks), [picks]);
  const pr = useMemo(() => parlayStats(picks), [picks]);
  const [toast, setToast] = useState(0);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(0), 2700);
    return () => clearTimeout(t);
  }, [toast]);
  const toastEl = toast ? (
    <p role="status" className="stats-toast portal-toast fixed bottom-[calc(var(--tabbar)+1.5rem)] left-1/2 z-[90] -translate-x-1/2 rounded-full px-4 py-2 text-sm font-black text-white" data-testid="stats-toast">
      Stats reset
    </p>
  ) : null;
  if (!picks.length) {
    return (
      <>
        <p className="panel flex items-center gap-3 rounded-xl px-4 py-5 text-sm text-zinc-400">
          <MascotSlot size={44} pose="empty" />
          No picks logged yet. <Link href="/lines/portfolio" className="font-bold text-white">Log a pick</Link>
        </p>
        {toastEl}
      </>
    );
  }
  const { current, longestWin, longestLoss } = s.streak;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <QuestStrip />
        <Link href="/wrapped" className="sweat-btn flex items-center justify-between rounded-xl px-3 py-2 text-sm font-black text-white" data-testid="wrapped-link">
          🎞 Portal Wrapped · your week <span aria-hidden>→</span>
        </Link>
      </div>
      <TipDeck picks={picks} />
      <section className="foil-tile p-4 sm:col-span-2">
        <div className="flex items-center gap-4">
          <div className="portal-ring-stat flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-full" style={{ boxShadow: `0 0 0 4px #7c3aed, 0 0 26px #a855f7, inset 0 0 20px #7c3aed` }}>
            <span className="tabular text-2xl font-black" style={{ color: pctColor(s.all.pct) }}>{s.all.pct == null ? "—" : s.all.pct + "%"}</span>
            <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-400">Win %</span>
          </div>
          <div className="min-w-0">
            <div className="tabular text-3xl font-black text-[color:var(--flat)]">{rec(s.all)}</div>
            <div className="text-[11px] text-zinc-400">Every leg/pick W-L{s.all.p ? "-P" : ""} · {s.all.open} open · Win % = W ÷ (W + L)</div>
            <div className="mt-1 text-sm font-black" style={{ color: current > 0 ? "var(--plus)" : current < 0 ? "var(--minus)" : "#a1a1aa" }}>
              {current > 0 ? current === 1 ? "Won the last one" : `🔥 ${current} straight wins` : current < 0 ? current === -1 ? "Lost the last one" : `${-current} straight losses` : "No streak"}
            </div>
            <div className="text-[11px] text-zinc-500">Longest: {longestWin} W · {longestLoss} L</div>
            {money.counted ? (
              <div className="web-only mt-1 text-[13px] tabular text-zinc-300" data-testid="stats-units">
                {money.profit >= 0 ? "+" : ""}{money.units.toFixed(2)} u · {money.roi == null ? "—" : `${money.roi}%`} ROI
                <span className="block text-[11px] font-normal text-zinc-500">From your logged odds and stake (1 unit if you didn’t enter a stake). Pushes don’t add to risked.</span>
              </div>
            ) : null}
          </div>
        </div>
        {s.last20.length ? (
          <div className="mt-3">
            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-purple-200/80">Last {s.last20.length}</div>
            <div className="mt-1 flex gap-1">
              {s.last20.map((r, i) => (
                <span key={i} className="flex h-6 flex-1 items-center justify-center rounded text-[10px] font-black text-black" style={{ background: r === "win" ? "#39ff14" : r === "loss" ? "#ff3b5c" : "#a855f7", boxShadow: `0 0 6px ${r === "win" ? "#39ff14" : r === "loss" ? "#ff3b5c" : "#a855f7"}` }}>
                  {r === "win" ? "W" : r === "loss" ? "L" : "P"}
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </section>
      <TrackerPro picks={picks} />
      <section className="foil-tile p-4 sm:col-span-2" data-testid="parlay-record">
        <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-purple-200/80">Parlay record</h2>
        {pr.all.w + pr.all.l + pr.all.p + pr.all.open === 0 ? (
          <p className="mt-2 text-sm text-zinc-400">No parlays yet. Log 2+ legs from one slip and they grade together here.</p>
        ) : (
          <>
            <div className="mt-2 flex items-center gap-4">
              <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full" style={{ boxShadow: "0 0 0 3px #22d3ee, 0 0 22px #22d3ee, inset 0 0 16px #0891b2" }}>
                <span className="tabular text-xl font-black" style={{ color: pctColor(pr.all.pct) }}>{pr.all.pct == null ? "—" : pr.all.pct + "%"}</span>
                <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-400">Hit %</span>
              </div>
              <div className="min-w-0">
                <div className="tabular text-2xl font-black text-[color:var(--flat)]">{pr.all.w}-{pr.all.l}{pr.all.p ? "-" + pr.all.p : ""}</div>
                <div className="text-[11px] text-zinc-400">Tickets W-L{pr.all.p ? "-P" : ""} · {pr.all.open} open · every leg must hit (pushed legs drop off)</div>
                <div className="mt-1 text-sm font-black" style={{ color: pr.streak.current > 0 ? "var(--plus)" : pr.streak.current < 0 ? "var(--minus)" : "#a1a1aa" }}>
                  {pr.streak.current === 1 ? "Hit the last parlay" : pr.streak.current === -1 ? "Missed the last parlay" : pr.streak.current > 0 ? `🔥 ${pr.streak.current} straight parlays hit` : pr.streak.current < 0 ? `${-pr.streak.current} straight parlays missed` : "No streak"}
                </div>
                <div className="text-[11px] text-zinc-500">Longest: {pr.streak.longestWin} W · {pr.streak.longestLoss} L{pr.oneOff ? ` · ${pr.oneOff} lost by one leg` : ""}</div>
              </div>
            </div>
            {pr.last10.length ? (
              <div className="mt-3 flex gap-1">
                {pr.last10.map((r, i) => (
                  <span key={i} className="flex h-6 flex-1 items-center justify-center rounded text-[10px] font-black text-black" style={{ background: r === "win" ? "#39ff14" : r === "loss" ? "#ff3b5c" : "#a855f7" }}>{r === "win" ? "W" : r === "loss" ? "L" : "P"}</span>
                ))}
              </div>
            ) : null}
            <div className="mt-3 grid grid-cols-2 gap-1 text-[12px] sm:grid-cols-4">
              {pr.byLegs.map((g) => (
                <div key={g.key} className="panel rounded-lg px-2 py-1">
                  <div className="text-[10px] font-bold uppercase text-zinc-400">{g.key} legs</div>
                  <div className="tabular font-black">{g.t.w}-{g.t.l}{g.t.p ? "-" + g.t.p : ""} <span style={{ color: pctColor(g.t.pct) }}>{g.t.pct == null ? "" : g.t.pct + "%"}</span></div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
      {s.best.length || s.worst.length ? (
        <section className="foil-tile p-4 sm:col-span-2">
          <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-purple-200/80">Best and worst stats</h2>
          <div className="mt-2 flex flex-wrap gap-2 text-[12px]">
            {s.best.map((g) => (
              <span key={"b" + g.key} className="rounded-full border border-[color:var(--gold)] px-2 py-0.5 font-bold capitalize text-[color:var(--gold)]">▲ {g.key} {rec(g.t)}</span>
            ))}
            {s.worst.map((g) => (
              <span key={"w" + g.key} className="rounded-full border border-[color:var(--minus)] px-2 py-0.5 font-bold capitalize text-[color:var(--minus)]">▼ {g.key} {rec(g.t)}</span>
            ))}
          </div>
        </section>
      ) : null}
      <StyleSection picks={picks} />
      <Rows title="By sport" groups={s.bySport} label={(k) => SPORT_LABEL[k as Sport] ?? k} />
      <Rows title="Props vs team picks" groups={s.byKind} />
      <Rows title="Over vs under" groups={s.bySide} />
      <Rows title="By stat" groups={s.byStat} />
      <Rows title="By book" groups={s.byBook} />
      <Heatmap days={s.days} />
      <div className="flex justify-end sm:col-span-2">
        <div className="mt-6 flex justify-center"><SaveDataButton back="/lines/stats" /></div>
      <ResetStats onDone={() => setToast(Date.now())} />
      </div>
      {toastEl}
    </div>
  );
}
