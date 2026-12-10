"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { espnImg } from "@/lib/espnImg";
import { ptTime } from "@/components/VipClient";
import { DASH } from "@/lib/cheatSheetFormat";
import { SHEET_LEAGUES, isSheetTeaser, type SheetLeagueId, type SheetPayload, type SheetRow, type SheetTeaser } from "@/lib/cheatSheetShared";
import WhyLeanBlock from "@/components/WhyLeanBlock";
import MatchupCompare from "@/components/MatchupCompare";
import { useVip } from "@/lib/vipClient";
import GamePropsHit from "@/components/GamePropsHit";

function injLine(row: SheetRow, side: "home" | "away"): string {
  const list = row[side].injuries;
  if (!list.length) return DASH;
  return list.slice(0, 3).map((i) => `${i.name} (${i.status})`).join(", ") + (list.length > 3 ? ` +${list.length - 3}` : "");
}

function GameCard({ row, league }: { row: SheetRow; league: string }) {
  const [open, setOpen] = useState(false);
  const [props, setProps] = useState(false);
  return (
    <li className="rounded-2xl border border-white/10 bg-white/[0.03] p-3" data-testid="sheet-row">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[15px] font-black text-white">
            {row.away.logo ? <img src={espnImg(row.away.logo, 48)} alt="" width={18} height={18} className="h-[18px] w-[18px]" /> : null}
            {row.away.abbr}
            <span className="font-semibold text-zinc-500">@</span>
            {row.home.logo ? <img src={espnImg(row.home.logo, 48)} alt="" width={18} height={18} className="h-[18px] w-[18px]" /> : null}
            {row.home.abbr}
            <span className="ml-auto text-[11px] font-semibold text-zinc-400">{row.start ? ptTime(row.start) : DASH}</span>
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">{row.away.record} @ {row.home.record}{row.series !== DASH ? ` · ${row.series}` : ""}</p>
        </div>
        <Link href={row.href} className="shrink-0 text-[12px] font-bold text-[color:var(--gold)]">Game →</Link>
      </div>

      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[12px] tabular sm:grid-cols-3">
        <div className="web-only"><dt className="text-[10px] uppercase tracking-wider text-zinc-500">Spread</dt><dd className="font-bold text-white">{row.spread}</dd><dd className="text-[11px] text-zinc-500">{row.spreadMove}</dd></div>
        <div className="web-only"><dt className="text-[10px] uppercase tracking-wider text-zinc-500">Total</dt><dd className="font-bold text-white">{row.total}</dd><dd className="text-[11px] text-zinc-500">{row.totalMove}</dd></div>
        <div><dt className="text-[10px] uppercase tracking-wider text-zinc-500"><span className="web-only">Moneyline</span><span className="native-only">Win chance</span></dt><dd className="web-only font-bold text-white">{row.away.abbr} {row.awayMl} / {row.home.abbr} {row.homeMl}</dd><dd className="text-[11px] text-zinc-500"><span className="web-only">No-vig </span>{row.noVigAway} / {row.noVigHome}</dd></div>
        <div><dt className="text-[10px] uppercase tracking-wider text-zinc-500">Last 5</dt><dd className="font-bold text-white">{row.away.form} / {row.home.form}</dd></div>
        <div><dt className="text-[10px] uppercase tracking-wider text-zinc-500">Home / road</dt><dd className="text-zinc-200">{row.away.abbr} {row.away.roadSplit} away · {row.home.abbr} {row.home.homeSplit} home</dd></div>
        <div><dt className="text-[10px] uppercase tracking-wider text-zinc-500">Rest</dt><dd className="text-zinc-200">{row.away.rest} / {row.home.rest}</dd></div>
        <div><dt className="text-[10px] uppercase tracking-wider text-zinc-500">ATS</dt><dd className="text-zinc-200">{row.away.ats} / {row.home.ats}</dd></div>
        <div><dt className="text-[10px] uppercase tracking-wider text-zinc-500">O/U</dt><dd className="text-zinc-200">{row.away.ou} / {row.home.ou}</dd></div>
        <div className="col-span-2 sm:col-span-1"><dt className="text-[10px] uppercase tracking-wider text-zinc-500">Injuries</dt><dd className="text-[11px] leading-snug text-zinc-300">{row.away.abbr}: {injLine(row, "away")}<br />{row.home.abbr}: {injLine(row, "home")}</dd></div>
      </dl>
      {row.edgeFlag ? <p className="mt-2 rounded-lg bg-[color:var(--gold)]/10 px-2 py-1.5 text-[12px] leading-snug text-[color:var(--gold)]">{row.edge}</p> : null}
      {row.whyLean ? <WhyLeanBlock why={row.whyLean} /> : null}

      <button type="button" onClick={() => setOpen((v) => !v)} className="press mt-2 text-[12px] font-bold text-zinc-300" data-testid="sheet-matchup-toggle" aria-expanded={open}>
        {open ? "Hide matchup" : "Defense & players"}
      </button>
      {open ? <MatchupCompare row={row} compact /> : null}
      <button type="button" onClick={() => setProps((v) => !v)} className="press mt-2 ml-4 text-[12px] font-bold text-purple-200" data-testid="sheet-props-toggle" aria-expanded={props}>
        {props ? "Hide props" : "📊 Props & hit rates"}
      </button>
      {props ? <GamePropsHit league={league} gameId={row.id} /> : null}
    </li>
  );
}

export default function CheatSheetClient() {
  const me = useVip();
  const [lg, setLg] = useState<SheetLeagueId>(SHEET_LEAGUES[0].id);
  const [data, setData] = useState<SheetPayload | SheetTeaser | null>(null);
  const [err, setErr] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let gone = false;
    setLoading(true);
    setErr(false);
    fetch(`/api/cheatsheet?lg=${lg}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j: SheetPayload | SheetTeaser) => { if (!gone) setData(j); })
      .catch(() => { if (!gone) { setErr(true); setData(null); } })
      .finally(() => { if (!gone) setLoading(false); });
    return () => { gone = true; };
  }, [lg, me.vip, me.signedIn]);

  return (
    <div className="mx-auto max-w-xl space-y-4" data-testid="cheat-sheet">
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [overscroll-behavior-x:contain] [-webkit-overflow-scrolling:touch]" style={{ touchAction: "pan-x pan-y" }}>
        {SHEET_LEAGUES.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => setLg(l.id)}
            aria-pressed={lg === l.id}
            className={"press shrink-0 rounded-full px-3 py-1.5 text-[13px] font-bold " + (lg === l.id ? "bg-[color:var(--gold)] text-black" : "bg-white/10 text-zinc-300")}
          >
            {l.label}
          </button>
        ))}
      </div>

      {loading ? <div className="skel h-40 rounded-2xl" /> : null}
      {err ? <p className="text-sm text-zinc-400">The sheet didn’t load. Pull to refresh.</p> : null}

      {data && isSheetTeaser(data) ? (
        <div className="space-y-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <p className="text-[15px] font-black text-white">Every game on the slate, one scannable look.</p>
            <p className="mt-1 text-[13px] leading-snug text-zinc-400">VIP unlocks the spread, total, no-vig win chance, line moves, form, rest, injuries, defense ranks, key players and the matchup edge. Missing ESPN numbers show as — — we never invent a stat.</p>
            <Link href="/vip" className="mt-3 inline-block rounded-xl bg-[color:var(--gold)] px-4 py-2 text-[13px] font-black text-black">Unlock with VIP</Link>
          </div>
          <ul className="space-y-2">
            {data.games.length ? data.games.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
                <div>
                  <p className="font-bold text-white">{g.label}</p>
                  <p className="text-[12px] text-zinc-500">{g.start ? ptTime(g.start) : DASH}</p>
                </div>
                <span className="text-[11px] font-black uppercase tracking-wider text-[color:var(--gold)]">VIP</span>
              </li>
            )) : <p className="text-[13px] text-zinc-500">No {data.label} games on the current slate.</p>}
          </ul>
        </div>
      ) : null}

      {data && !isSheetTeaser(data) ? (
        data.games.length ? (
          <ul className="space-y-3">{data.games.map((g) => <GameCard key={g.id} row={g} league={lg} />)}</ul>
        ) : (
          <p className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-[13px] text-zinc-400">No {data.label} games on the current slate.</p>
        )
      ) : null}
    </div>
  );
}
