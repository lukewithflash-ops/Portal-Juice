"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import PlayerName from "@/components/PlayerName";
import { espnImg } from "@/lib/espnImg";
import { DASH } from "@/lib/cheatSheetFormat";
import type { SheetPlayer, SheetRow, SheetStarter } from "@/lib/cheatSheetShared";

function Tone({ edge, side, children }: { edge: "home" | "away" | null; side: "home" | "away"; children: ReactNode }) {
  const win = edge === side;
  return <span className={win ? "font-bold text-[color:var(--plus)]" : "text-zinc-200"}>{children}</span>;
}

function Starter({ title, s, league, gameId, team }: { title: string; s: SheetStarter | null; league: string; gameId: string; team: string }) {
  if (!s) return <p className="text-[12px] text-zinc-500">{title}: {DASH}</p>;
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{title}</p>
      <p className="text-[13px] font-bold text-white">{s.name && s.name !== DASH ? <PlayerName league={league} name={s.name} team={team} gameId={gameId} /> : s.name}{s.hand !== DASH ? ` (${s.hand})` : ""}</p>
      <p className="tabular text-[12px] text-zinc-300">ERA {s.era} · WHIP {s.whip} · {s.record}</p>
      <p className="mt-0.5 text-[11px] leading-snug text-zinc-500">Last starts: {s.recent}</p>
    </div>
  );
}

function Players({ rows, league, gameId }: { rows: SheetPlayer[]; league: string; gameId: string }) {
  if (!rows.length) return <p className="text-[12px] text-zinc-500">No key-player lines posted. {DASH}</p>;
  return (
    <ul className="space-y-2">
      {rows.map((p) => (
        <li key={`${p.team}-${p.name}-${p.category}`} className="rounded-lg bg-white/[0.03] px-2.5 py-2">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-[13px] font-bold text-white"><PlayerName league={league} name={p.name} team={p.teamAbbr} gameId={gameId} /> <span className="font-semibold text-zinc-500">{p.teamAbbr}</span></p>
            <p className="text-[11px] text-zinc-500">{p.injury !== DASH ? p.injury : "Active"}</p>
          </div>
          <p className="tabular text-[12px] text-zinc-300">{p.category !== DASH ? p.category : "Leader"} · season {p.season} · last 5 {p.last5}</p>
          {p.angle !== DASH ? <p className="mt-0.5 text-[12px] leading-snug text-[color:var(--gold)]">{p.angle}</p> : null}
        </li>
      ))}
    </ul>
  );
}

/** Side-by-side defense and key-player compare for one game. Real ESPN numbers only. */
export default function MatchupCompare({ row, compact = false }: { row: SheetRow; compact?: boolean }) {
  return (
    <div className={compact ? "mt-3 space-y-3" : "space-y-3"} data-testid="matchup-compare">
      <div className="flex items-center gap-2 text-[12px] text-zinc-400">
        {row.away.logo ? <img src={espnImg(row.away.logo, 40)} alt="" width={20} height={20} className="h-5 w-5" /> : null}
        <span className="font-bold text-white">{row.away.abbr}</span>
        <span className="text-zinc-600">@</span>
        {row.home.logo ? <img src={espnImg(row.home.logo, 40)} alt="" width={20} height={20} className="h-5 w-5" /> : null}
        <span className="font-bold text-white">{row.home.abbr}</span>
        <span className="ml-auto text-[11px] uppercase tracking-wider text-zinc-500">Matchup</span>
      </div>

      <div className="overflow-hidden rounded-xl border border-white/10">
        <table className="w-full text-left text-[12px]">
          <thead className="bg-white/[0.04] text-[10px] uppercase tracking-wider text-zinc-500">
            <tr>
              <th className="px-2 py-1.5 font-semibold">Defense</th>
              <th className="px-2 py-1.5 font-semibold">{row.away.abbr}</th>
              <th className="px-2 py-1.5 font-semibold">{row.home.abbr}</th>
            </tr>
          </thead>
          <tbody className="tabular">
            {row.defense.length ? row.defense.map((s) => (
              <tr key={s.key} className="border-t border-white/5">
                <td className="px-2 py-1.5 text-zinc-400">{s.label}</td>
                <td className="px-2 py-1.5"><Tone edge={s.edge} side="away">{s.away}</Tone></td>
                <td className="px-2 py-1.5"><Tone edge={s.edge} side="home">{s.home}</Tone></td>
              </tr>
            )) : (
              <tr><td className="px-2 py-2 text-zinc-500" colSpan={3}>No defensive table posted. {DASH}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {row.defense.some((s) => s.edge) ? <p className="text-[11px] text-zinc-500">Highlighted number is the better side of that stat (real ESPN rank).</p> : null}

      {row.starters ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Starter title={`${row.away.abbr} starter`} s={row.starters.away} league={row.league} gameId={row.id} team={row.away.abbr} />
          <Starter title={`${row.home.abbr} starter`} s={row.starters.home} league={row.league} gameId={row.id} team={row.home.abbr} />
        </div>
      ) : null}

      <div>
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Key players</p>
        <Players rows={row.players} league={row.league} gameId={row.id} />
      </div>
    </div>
  );
}

export function MatchupTeaser() {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4" data-testid="matchup-teaser">
      <p className="text-[13px] font-bold text-white">Matchup compare is a VIP tool.</p>
      <p className="mt-1 text-[12px] leading-snug text-zinc-400">Side-by-side points allowed, pass and rush defense, opponent shooting, save percentage, team ERA, key players and player-vs-defense angles — only from ESPN, never invented.</p>
      <Link href="/vip" className="mt-3 inline-block rounded-xl bg-[color:var(--gold)] px-4 py-2 text-[13px] font-black text-black">See VIP</Link>
    </div>
  );
}
