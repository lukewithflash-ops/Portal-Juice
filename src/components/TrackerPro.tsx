"use client";

import { useEffect, useMemo, useState } from "react";
import { useIsNative } from "@/lib/useNative";
import { pickKind } from "@/lib/ledger";
import { shareImageNative } from "@/lib/native";
import { bankroll, clvOf, clvSummary, currentStreak, marketOf, moneyBy, type Close, type ClvRow, type MoneyRow } from "@/lib/trackerPro";
import { unitsRoi } from "@/lib/oddsCalc";
import { SPORT_LABEL, type Pick, type Sport } from "@/lib/types";

const u = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(2)}u`;
const tone = (n: number | null) => (n == null || n === 0 ? "text-zinc-300" : n > 0 ? "text-[color:var(--plus)]" : "text-[color:var(--minus)]");

function Bankroll({ picks }: { picks: Pick[] }) {
  const b = useMemo(() => bankroll(picks), [picks]);
  if (b.points.length < 3) return null;
  const W = 320, H = 120, P = 6;
  const vals = b.points.map((p) => p.cum);
  const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
  const span = hi - lo || 1;
  const x = (i: number) => P + (i / (b.points.length - 1)) * (W - P * 2);
  const y = (v: number) => H - P - ((v - lo) / span) * (H - P * 2);
  const d = b.points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.cum).toFixed(1)}`).join(" ");
  const area = `${d} L${x(b.points.length - 1).toFixed(1)},${y(lo).toFixed(1)} L${x(0).toFixed(1)},${y(lo).toFixed(1)} Z`;
  const up = b.now >= 0;
  const c = up ? "#39ff14" : "#ff3b5c";
  return (
    <section className="foil-tile p-4 sm:col-span-2" data-testid="bankroll">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-purple-200/80">Bankroll</h2>
        <span className={"tabular text-xl font-black " + tone(b.now)}>{u(b.now)}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 h-32 w-full" preserveAspectRatio="none" role="img" aria-label={`Bankroll ${u(b.now)} after ${b.points.length - 1} settled picks`}>
        <defs>
          <linearGradient id="bk-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={c} stopOpacity="0.35" />
            <stop offset="100%" stopColor="#7c3aed" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1={P} x2={W - P} y1={y(0)} y2={y(0)} stroke="rgba(255,255,255,.18)" strokeDasharray="3 4" />
        <path d={area} fill="url(#bk-fill)" />
        <path d={d} fill="none" stroke={c} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" pathLength={1} className="bk-line" style={{ filter: `drop-shadow(0 0 5px ${c})` }} />
      </svg>
      <div className="mt-1 grid grid-cols-3 gap-2 text-center text-[11px]">
        <div><div className="text-zinc-500">Peak</div><div className="tabular font-black text-white">{u(b.peak)}</div></div>
        <div><div className="text-zinc-500">Low</div><div className="tabular font-black text-white">{u(b.low)}</div></div>
        <div><div className="text-zinc-500">Max drawdown</div><div className="tabular font-black text-white">{b.maxDrawdown.toFixed(2)}u</div></div>
      </div>
      <p className="mt-2 text-[10px] text-zinc-500">Running profit after each settled pick, from your logged odds and stake (1 unit when blank).</p>
    </section>
  );
}

function MoneyTable({ picks }: { picks: Pick[] }) {
  const [by, setBy] = useState<"sport" | "market" | "book">("sport");
  const rows: MoneyRow[] = useMemo(
    () => moneyBy(picks, by === "sport" ? (p) => SPORT_LABEL[p.sport as Sport] ?? p.sport : by === "market" ? marketOf : (p) => (p.book && p.book !== "Not set" ? p.book : null)),
    [picks, by]
  );
  return (
    <section className="foil-tile p-4 sm:col-span-2" data-testid="money-by">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-purple-200/80">Units & ROI</h2>
        <div className="flex gap-1" role="tablist" aria-label="Group by">
          {(["sport", "market", "book"] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={by === k} onClick={() => setBy(k)} className={"chip capitalize " + (by === k ? "chip-on" : "")}>{k}</button>
          ))}
        </div>
      </div>
      {rows.length ? (
        <table className="mt-2 w-full text-[13px]">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-wider text-zinc-500">
              <th className="py-1 font-bold">{by}</th>
              <th className="py-1 text-right font-bold">W-L-P</th>
              <th className="py-1 text-right font-bold">Units</th>
              <th className="py-1 text-right font-bold">ROI</th>
              <th className="py-1 text-right font-bold">Streak</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 10).map((r) => (
              <tr key={r.key} className="border-t border-white/5">
                <td className="max-w-[8rem] truncate py-1.5 font-bold text-zinc-100">{r.key}</td>
                <td className="tabular py-1.5 text-right text-zinc-300">{r.w}-{r.l}-{r.p}</td>
                <td className={"tabular py-1.5 text-right font-black " + tone(r.units)}>{u(r.units)}</td>
                <td className={"tabular py-1.5 text-right " + tone(r.roi)}>{r.roi == null ? "—" : `${r.roi}%`}</td>
                <td className="tabular py-1.5 text-right">{r.streak >= 3 ? <span className="streak-hot rounded-full px-1.5 py-0.5 text-[11px] font-black">🔥{r.streak}</span> : r.streak > 0 ? <span className="text-[color:var(--plus)]">W{r.streak}</span> : r.streak < 0 ? <span className="text-[color:var(--minus)]">L{-r.streak}</span> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="mt-2 text-[13px] text-zinc-500">{by === "book" ? "Add the book when you log a pick to split by book." : "Settle a pick to see this."}</p>
      )}
    </section>
  );
}

function Clv({ picks }: { picks: Pick[] }) {
  const cands = useMemo(() => picks.filter((p) => pickKind(p) === "team" && p.league && p.gameId && p.status !== "open").slice(-40), [picks]);
  const sig = cands.map((p) => `${p.league}/${p.gameId}`).join(",");
  const [closes, setCloses] = useState<{ sig: string; c: Record<string, Close | null> } | null>(null);
  useEffect(() => {
    if (!sig) return;
    let live = true;
    const games = [...new Set(sig.split(","))].map((k) => ({ league: k.split("/")[0], id: k.split("/")[1] }));
    fetch("/api/close", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ games }) })
      .then((r) => (r.ok ? r.json() : { closes: {} }))
      .then((j: { closes: Record<string, Close | null> }) => live && setCloses({ sig, c: j.closes ?? {} }))
      .catch(() => live && setCloses({ sig, c: {} }));
    return () => { live = false; };
  }, [sig]);
  const loading = !!sig && (!closes || closes.sig !== sig);
  const rows: ClvRow[] = useMemo(() => {
    if (!closes || closes.sig !== sig) return [];
    return cands.flatMap((p) => {
      const c = closes.c[`${p.league}/${p.gameId}`];
      const r = c ? clvOf(p, c) : null;
      return r ? [r] : [];
    });
  }, [closes, cands, sig]);
  const s = clvSummary(rows);
  return (
    <section className="foil-tile p-4 sm:col-span-2" data-testid="clv">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-purple-200/80">Closing line value</h2>
        {s.beatPct != null ? <span className={"tabular whitespace-nowrap text-sm font-black " + (s.beatPct >= 50 ? "text-[color:var(--plus)]" : "text-[color:var(--minus)]")}>{s.beatPct}% beat the close</span> : null}
      </div>
      <p className="mt-1 text-[11px] leading-snug text-zinc-400">Did you get a better number than the final line? Beating the close over time is the best sign you’re betting smart, win or lose.</p>
      {loading ? <div className="skel mt-2 h-16 rounded-xl" /> : rows.length ? (
        <>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center text-[11px]">
            <div className="rounded-xl bg-white/[0.04] py-2"><div className="text-zinc-500">Picks checked</div><div className="tabular text-lg font-black text-white">{s.n}</div></div>
            <div className="rounded-xl bg-white/[0.04] py-2"><div className="text-zinc-500">Beat close</div><div className="tabular text-lg font-black text-white">{s.beat}</div></div>
            <div className="rounded-xl bg-white/[0.04] py-2"><div className="text-zinc-500">Avg price CLV</div><div className={"tabular text-lg font-black " + tone(s.avgPct)}>{s.avgPct == null ? "—" : `${s.avgPct > 0 ? "+" : ""}${s.avgPct}%`}</div></div>
          </div>
          <ul className="mt-2 space-y-1">
            {rows.slice(-8).reverse().map((r) => (
              <li key={r.id} className="flex items-center gap-2 rounded-lg bg-white/[0.03] px-2.5 py-1.5 text-[12px]">
                <span className="min-w-0 flex-1 truncate font-bold text-zinc-100">{r.subject} <span className="font-normal text-zinc-500">{r.market}</span></span>
                <span className="tabular text-zinc-400">{r.posted} → {r.close}</span>
                <span className={"tabular w-14 text-right font-black " + (r.beat == null ? "text-zinc-400" : r.beat ? "text-[color:var(--plus)]" : "text-[color:var(--minus)]")}>
                  {r.pts != null && r.pts !== 0 ? `${r.pts > 0 ? "+" : ""}${r.pts} pt` : r.pct != null ? `${r.pct > 0 ? "+" : ""}${r.pct}%` : "—"}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-2 text-[12px] text-zinc-500">Shows up for settled spread, total and moneyline picks tied to a game. Props show — because there’s no closing prop line in our feed.</p>
      )}
      <p className="mt-2 text-[10px] text-zinc-600">Closing line: DraftKings via ESPN at the final.</p>
    </section>
  );
}

async function recordPng(o: { rec: string; units: number; roi: number | null; pct: number | null; streak: number; last: ("win" | "loss" | "push")[] }): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1350;
  const g = c.getContext("2d")!;
  const bg = g.createLinearGradient(0, 0, 1080, 1350);
  bg.addColorStop(0, "#12051f");
  bg.addColorStop(0.55, "#06030e");
  bg.addColorStop(1, "#1a0533");
  g.fillStyle = bg;
  g.fillRect(0, 0, 1080, 1350);
  const ring = g.createRadialGradient(540, 470, 60, 540, 470, 420);
  ring.addColorStop(0, "rgba(192,38,255,.35)");
  ring.addColorStop(1, "rgba(192,38,255,0)");
  g.fillStyle = ring;
  g.fillRect(0, 0, 1080, 1000);
  g.textAlign = "center";
  g.fillStyle = "#c4b5fd";
  g.font = "800 40px system-ui, -apple-system, sans-serif";
  g.fillText("MY RECORD", 540, 170);
  g.shadowColor = "#a855f7";
  g.shadowBlur = 40;
  g.fillStyle = "#f2eee6";
  g.font = "900 190px system-ui, -apple-system, sans-serif";
  g.fillText(o.rec, 540, 440);
  g.shadowBlur = 0;
  const col = o.units >= 0 ? "#39ff14" : "#ff3b5c";
  g.fillStyle = col;
  g.shadowColor = col;
  g.shadowBlur = 28;
  g.font = "900 96px system-ui, -apple-system, sans-serif";
  g.fillText(`${o.units > 0 ? "+" : ""}${o.units.toFixed(2)}u`, 540, 600);
  g.shadowBlur = 0;
  g.fillStyle = "#d4d4d8";
  g.font = "700 44px system-ui, -apple-system, sans-serif";
  g.fillText(`${o.roi == null ? "—" : `${o.roi}%`} ROI  ·  ${o.pct == null ? "—" : `${o.pct}%`} win`, 540, 690);
  if (o.streak >= 2) {
    g.fillStyle = "#ffb703";
    g.font = "900 54px system-ui, -apple-system, sans-serif";
    g.fillText(`🔥 ${o.streak} straight wins`, 540, 790);
  }
  const n = o.last.length;
  const w = 64, gap = 14, x0 = 540 - (n * w + (n - 1) * gap) / 2;
  o.last.forEach((r, i) => {
    const cc = r === "win" ? "#39ff14" : r === "loss" ? "#ff3b5c" : "#a855f7";
    g.fillStyle = cc;
    g.shadowColor = cc;
    g.shadowBlur = 14;
    g.beginPath();
    g.roundRect(x0 + i * (w + gap), 880, w, w, 14);
    g.fill();
    g.shadowBlur = 0;
    g.fillStyle = "#000";
    g.font = "900 34px system-ui, -apple-system, sans-serif";
    g.fillText(r === "win" ? "W" : r === "loss" ? "L" : "P", x0 + i * (w + gap) + w / 2, 925);
  });
  g.fillStyle = "#a1a1aa";
  g.font = "600 30px system-ui, -apple-system, sans-serif";
  g.fillText("Tracked on Portal Juice · 21+ · entertainment only", 540, 1180);
  g.fillStyle = "#39ff14";
  g.shadowColor = "#39ff14";
  g.shadowBlur = 20;
  g.font = "900 46px system-ui, -apple-system, sans-serif";
  g.fillText("portaljuice.app", 540, 1260);
  return await new Promise((res) => c.toBlob((b) => res(b!), "image/png"));
}

function ShareRecord({ picks }: { picks: Pick[] }) {
  const [msg, setMsg] = useState<string | null>(null);
  const done = picks.filter((p) => p.status === "win" || p.status === "loss" || p.status === "push");
  if (!done.length) return null;
  async function go() {
    setMsg(null);
    try {
      const w = done.filter((p) => p.status === "win").length;
      const l = done.filter((p) => p.status === "loss").length;
      const pu = done.filter((p) => p.status === "push").length;
      const m = unitsRoi(done);
      const when = (p: Pick) => (p.date || p.createdAt.slice(0, 10)) + p.createdAt;
      const last = [...done].sort((a, b) => when(a).localeCompare(when(b))).slice(-10).map((p) => p.status as "win" | "loss" | "push");
      const blob = await recordPng({ rec: `${w}-${l}${pu ? `-${pu}` : ""}`, units: m.units, roi: m.roi, pct: w + l ? Math.round((w / (w + l)) * 100) : null, streak: Math.max(0, currentStreak(done)), last });
      const file = new File([blob], "portal-juice-record.png", { type: "image/png" });
      if (await shareImageNative(blob, file.name, "My Portal Juice record")) return;
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "My Portal Juice record" });
        return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      setMsg("Saved the image.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") setMsg("Couldn’t make the image. Try again.");
    }
  }
  return (
    <div className="sm:col-span-2">
      <button type="button" onClick={go} className="press sweat-btn flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-black text-white" data-testid="share-record">
        📸 Share my record <span aria-hidden>→</span>
      </button>
      {msg ? <p role="status" className="mt-1 text-[12px] text-zinc-400">{msg}</p> : null}
    </div>
  );
}

/** Bankroll curve, units/ROI/streaks by sport, market and book, CLV, and a shareable record image. */
export default function TrackerPro({ picks }: { picks: Pick[] }) {
  // iOS app: no bankroll, units, ROI or closing-line sections (App Review 2.3.6).
  if (useIsNative()) return null;
  return (
    <>
      <ShareRecord picks={picks} />
      <Bankroll picks={picks} />
      <MoneyTable picks={picks} />
      <Clv picks={picks} />
    </>
  );
}
