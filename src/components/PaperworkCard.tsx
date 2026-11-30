"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { Paperwork, PwEdge } from "@/lib/paperworkCore";
import { heatHue } from "@/lib/hitRates";
import { paperworkHref, type PaperworkRef } from "@/lib/paperworkOpen";
import { haptic } from "@/lib/native";
import type { PropRef } from "@/components/HitRatePanel";

const PropSheet = dynamic(() => import("@/components/HitRatePanel"), { ssr: false });

type Got = { k: string; d: Paperwork | null; err?: string };
const memo = new Map<string, Promise<Got>>();

export function paperworkKey(r: PaperworkRef) {
  return `${r.league}|${r.id ?? ""}|${r.id ? "" : r.name.toLowerCase()}|${r.gameId ?? ""}`;
}

function load(r: PaperworkRef): Promise<Got> {
  const k = paperworkKey(r);
  let p = memo.get(k);
  if (!p) {
    const q = new URLSearchParams({ league: r.league });
    if (r.id) q.set("id", r.id);
    else q.set("name", r.name);
    if (r.gameId) q.set("gameId", r.gameId);
    p = fetch(`/api/player?${q}`)
      .then(async (res) => {
        const j = (await res.json().catch(() => ({}))) as { paperwork?: Paperwork | null; error?: string };
        return { k, d: j.paperwork ?? null, err: j.error };
      })
      .catch(() => ({ k, d: null, err: "Couldn’t reach ESPN. Try again in a moment." }));
    memo.set(k, p);
    p.then((g) => !g.d && setTimeout(() => memo.delete(k), 30_000));
  }
  return p;
}

const dash = (v: string | number | null | undefined) => (v == null || v === "" ? "—" : String(v));
const md = (d: string) => {
  const m = /^\d{4}-(\d{2})-(\d{2})/.exec(d);
  return m ? `${Number(m[1])}/${Number(m[2])}` : "—";
};
const injTone = (s: string) => (/out|injured reserve|\bir\b|suspend/i.test(s) ? "var(--minus)" : /question|doubt|day-to-day|gtd|probable/i.test(s) ? "var(--gold)" : "var(--plus)");

function Pct({ v, label }: { v: number | null; label: string }) {
  return (
    <span className="pw-pct" style={{ color: heatHue(v), borderColor: v == null ? "rgba(255,255,255,.12)" : heatHue(v) }}>
      <span className="text-[9px] font-black uppercase tracking-wider text-zinc-400">{label}</span>
      <span className="text-[13px] font-black tabular-nums">{v == null ? "—" : `${v}%`}</span>
    </span>
  );
}

function Trend({ pw }: { pw: Paperwork }) {
  const m = pw.main;
  if (!m || !m.values.length) return null;
  const vals = m.values.slice(0, 10).reverse();
  const max = Math.max(...vals.map((v) => v.value), pw.trend?.szn ?? 0, 1);
  const szn = pw.trend?.szn ?? null;
  const dir = pw.trend?.dir;
  return (
    <section className="pw-sec" aria-label={`${m.label} trend`}>
      <div className="pw-h">
        <span>Trend · {m.label}</span>
        <span className={dir === "up" ? "text-[color:var(--plus)]" : dir === "down" ? "text-[color:var(--minus)]" : "text-zinc-400"}>
          {dir === "up" ? "▲ heating up" : dir === "down" ? "▼ cooling off" : dir === "flat" ? "● steady" : ""}
        </span>
      </div>
      <div className="relative mt-3 flex h-24 items-end gap-1" role="img" aria-label={`Last ${vals.length} games: ${vals.map((v) => v.value).join(", ")}`}>
        {szn != null ? <div className="pw-avg" style={{ bottom: `${(szn / max) * 72}%` }}><span>{szn} avg</span></div> : null}
        {vals.map((v, i) => (
          <div key={i} className="flex min-w-0 flex-1 flex-col items-center justify-end" style={{ height: "100%" }}>
            <span className="mb-0.5 text-[9px] font-black tabular-nums text-zinc-300">{v.value}</span>
            <div className={`hr-bar w-full rounded-t ${szn != null && v.value >= szn ? "is-hit" : "is-miss"}`} style={{ height: `${Math.max(4, (v.value / max) * 72)}%`, animationDelay: `${i * 30}ms` }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1">
        {vals.map((v, i) => (
          <span key={i} className="min-w-0 flex-1 truncate text-center text-[8px] font-bold text-zinc-500">{v.home ? "" : "@"}{v.opp}</span>
        ))}
      </div>
    </section>
  );
}

function Edges({ pw, onProp }: { pw: Paperwork; onProp: (e: PwEdge) => void }) {
  const opp = pw.edges.find((e) => e.opp)?.opp ?? null;
  const sameOpp = pw.edges.every((e) => !e.opp || (opp && e.opp.what === opp.what));
  return (
    <section className="pw-sec" aria-label="Key edges">
      <div className="pw-h">
        <span>Key edges · today’s lines</span>
        <span className="text-zinc-500">Over hit rate</span>
      </div>
      {!pw.edges.length ? (
        <p className="mt-2 text-[12px] text-zinc-400">{pw.edgesGame ? "No player lines posted for him in this game yet." : "No game in the next two days, so no lines to check."}</p>
      ) : (
        <>
          {opp && sameOpp ? (
            <p className="mt-2 text-[12px] text-zinc-300">
              Matchup: <b className="text-white">{opp.abbr}</b> rank <b style={{ color: opp.tier === "soft" ? "var(--plus)" : opp.tier === "tough" ? "var(--minus)" : "var(--gold)" }}>{opp.rank}/{opp.of}</b> in {opp.what} <span className="text-zinc-500">({opp.tier === "soft" ? "soft" : opp.tier === "tough" ? "tough" : "middle"})</span>
            </p>
          ) : null}
          <ul className="mt-2 space-y-1.5">
            {pw.edges.map((e) => (
              <li key={e.stat}>
                <button type="button" onClick={() => onProp(e)} className="pw-edge press w-full text-left" aria-label={`${e.statLabel} over ${e.line}: open hit rates`}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-black text-white">{e.statLabel} <span className="text-[color:var(--gold)]">o{e.line}</span></span>
                    <span className="block text-[10px] font-bold text-zinc-500">
                      L10 avg {dash(e.avg)}{e.opp && !sameOpp ? ` · ${e.opp.abbr} ${e.opp.rank}/${e.opp.of} ${e.opp.what}` : ""}
                    </span>
                  </span>
                  <Pct v={e.l5} label="L5" />
                  <Pct v={e.l10} label="L10" />
                  <Pct v={e.szn} label="Szn" />
                  <span aria-hidden className="text-zinc-500">›</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

export function PaperworkSkeleton() {
  return (
    <div className="pw-doc" aria-busy="true" aria-label="Loading player file" data-testid="paperwork-skeleton">
      <div className="pw-stamp">Portal Paperwork</div>
      <div className="mt-3 flex items-center gap-3">
        <div className="skel h-16 w-16 flex-none" style={{ borderRadius: 999 }} />
        <div className="flex-1 space-y-2">
          <div className="skel h-5 w-2/3 rounded" />
          <div className="skel h-3 w-1/2 rounded" />
        </div>
      </div>
      <div className="skel mt-4 h-24 rounded-xl" />
      <div className="skel mt-3 h-28 rounded-xl" />
      <div className="skel mt-3 h-20 rounded-xl" />
    </div>
  );
}

export function PaperworkBody({ pw, inSheet }: { pw: Paperwork; inSheet?: boolean }) {
  const [prop, setProp] = useState<PropRef | null>(null);
  const accent = pw.teamColor ?? "#c026ff";
  const href = paperworkHref({ league: pw.league, id: pw.id, name: pw.name, gameId: pw.edgesGame });
  return (
    <div className="pw-doc" style={{ ["--team" as string]: accent } as React.CSSProperties} data-testid="paperwork">
      <div className={`flex items-center justify-between ${inSheet ? "pr-11" : ""}`}>
        <div className="pw-stamp">Portal Paperwork</div>
        <span className="font-mono text-[9px] font-bold tracking-widest text-zinc-500">FILE {pw.league.toUpperCase()}-{pw.id}</span>
      </div>
      <header className="mt-3 flex items-center gap-3">
        <div className="pw-face">
          {pw.headshot ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={pw.headshot} alt="" width={72} height={72} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
          ) : (
            <span className="text-xl font-black text-white/70">{pw.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("")}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-xl font-black leading-tight text-white">{pw.name}</h2>
          <p className="truncate text-[12px] font-bold text-zinc-300">
            {[pw.teamName ?? pw.team, pw.position, pw.jersey ? `#${pw.jersey}` : null].filter(Boolean).join(" · ") || "—"}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span className="pw-pill" style={{ color: pw.injury ? injTone(pw.injury.status) : "var(--plus)", borderColor: "currentColor" }}>
              {pw.injury ? pw.injury.status : "Active · no injury listed"}
            </span>
            {pw.next ? (
              <span className="pw-pill text-zinc-300">
                Next: {pw.next.opp ? `${pw.next.home ? "vs" : "@"} ${pw.next.opp}` : pw.next.short} {pw.next.date ? new Date(pw.next.date).toLocaleDateString([], { weekday: "short", month: "numeric", day: "numeric" }) : ""}
              </span>
            ) : null}
          </div>
        </div>
      </header>
      {pw.injury?.note ? <p className="pw-note mt-3">{pw.injury.note}</p> : null}
      {pw.bio.length ? (
        <dl className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {pw.bio.map((b) => (
            <div key={b.label} className="pw-cell">
              <dt>{b.label}</dt>
              <dd className="truncate">{b.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      <Edges pw={pw} onProp={(e) => { haptic("light"); setProp({ league: pw.league, athleteId: pw.id, stat: e.stat, statLabel: e.statLabel, line: e.line, gameId: pw.edgesGame, name: pw.name, team: pw.team ?? undefined }); }} />

      <section className="pw-sec" aria-label="Last 5 games">
        <div className="pw-h"><span>Last 5 games</span><span className="text-zinc-500">ESPN game log</span></div>
        {pw.last5.length ? (
          <div className="mt-2 overflow-x-auto">
            <table className="pw-table w-full">
              <thead>
                <tr>
                  <th className="text-left">Date</th>
                  <th className="text-left">Opp</th>
                  {pw.cols.map((c) => <th key={c.k}>{c.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {pw.last5.map((r) => (
                  <tr key={r.id}>
                    <td className="text-left text-zinc-400">{md(r.date)}</td>
                    <td className="text-left">
                      <span className="text-zinc-300">{r.home ? "vs" : "@"} {r.opp || "—"}</span>
                      {r.result ? <span className={`ml-1 text-[9px] font-black ${r.result.startsWith("W") ? "text-[color:var(--plus)]" : r.result.startsWith("L") ? "text-[color:var(--minus)]" : "text-zinc-400"}`}>{r.result.split(" ")[0]}</span> : null}
                    </td>
                    {r.vals.map((v, i) => <td key={i}>{dash(v)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-2 text-[12px] text-zinc-400">ESPN has no games logged for him this season. —</p>
        )}
      </section>

      <section className="pw-sec" aria-label="Season averages">
        <div className="pw-h"><span>Season</span><span className="truncate text-zinc-500">{pw.season.label}</span></div>
        {pw.season.cells.length ? (
          <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            {pw.season.cells.map((c) => (
              <div key={c.label} className="pw-cell text-center">
                <dt>{c.label}</dt>
                <dd className="text-[16px] tabular-nums">{c.value}</dd>
                {c.rank ? <span className="block text-[9px] font-bold text-[color:var(--gold)]">{c.rank}</span> : null}
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-[12px] text-zinc-400">—</p>
        )}
      </section>

      <Trend pw={pw} />

      {pw.split && pw.main ? (
        <section className="pw-sec" aria-label="Home and road split">
          <div className="pw-h"><span>Home / road · {pw.main.short}</span></div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <div className="pw-cell text-center"><dt>Home · {pw.split.nHome} g</dt><dd className="text-[18px] tabular-nums">{dash(pw.split.home)}</dd></div>
            <div className="pw-cell text-center"><dt>Road · {pw.split.nRoad} g</dt><dd className="text-[18px] tabular-nums">{dash(pw.split.road)}</dd></div>
          </div>
        </section>
      ) : null}

      {pw.facts.length ? (
        <section className="pw-sec" aria-label="Key facts">
          <div className="pw-h"><span>Key facts</span></div>
          <ul className="mt-2 space-y-1.5">
            {pw.facts.map((f, i) => (
              <li key={i} className="flex gap-2 text-[13px] leading-snug text-zinc-200"><span className="pw-bullet" aria-hidden>◆</span>{f}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <footer className="mt-4 flex items-center justify-between gap-2 border-t border-dashed border-white/10 pt-3 text-[10px] font-bold text-zinc-500">
        <span>Source: ESPN · DraftKings lines · 21+ · info only</span>
        {inSheet && href ? <Link href={href} className="text-[color:var(--neon-magenta)]">Full file ›</Link> : null}
      </footer>
      {prop ? <PropSheet prop={prop} onClose={() => setProp(null)} /> : null}
    </div>
  );
}

/** Loads and shows one player's paperwork. */
export default function PaperworkCard({ r, initial, inSheet }: { r: PaperworkRef; initial?: Paperwork | null; inSheet?: boolean }) {
  const k = paperworkKey(r);
  const [got, setGot] = useState<Got | null>(initial ? { k, d: initial } : null);
  const cur = got && got.k === k ? got : null;
  useEffect(() => {
    if (initial) return;
    let dead = false;
    load(r).then((g) => !dead && setGot(g));
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k, initial]);
  if (!cur) return <PaperworkSkeleton />;
  if (!cur.d)
    return (
      <div className="pw-doc text-center" data-testid="paperwork-missing">
        <div className="pw-stamp mx-auto">Portal Paperwork</div>
        <p className="mt-4 text-lg font-black text-white">{r.name}</p>
        <p className="mt-1 text-[13px] text-zinc-400">{cur.err ?? "ESPN doesn’t have a file on this player."}</p>
      </div>
    );
  return <PaperworkBody pw={cur.d} inSheet={inSheet} />;
}
