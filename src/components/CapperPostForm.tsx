"use client";
import { useMemo, useState } from "react";
import type { Game } from "@/lib/slate";
import { dkFor, type CapperMarket } from "@/lib/capper";
import { ptDayTime } from "@/lib/time";

const btn = (on: boolean) => "rounded-xl px-3 py-2 text-[12px] font-bold " + (on ? "bg-[color:var(--gold)] text-black" : "bg-white/5 text-zinc-300");
const sg = (n: number | null) => (n == null ? "" : n > 0 ? `+${n}` : `${n}`);

export default function CapperPostForm({ games, slug }: { games: Game[]; slug: string }) {
  const [gid, setGid] = useState("");
  const [market, setMarket] = useState<CapperMarket>("spread");
  const [side, setSide] = useState("");
  const [line, setLine] = useState("");
  const [odds, setOdds] = useState("");
  const [units, setUnits] = useState("1");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const g = useMemo(() => games.find((x) => `${x.league}:${x.id}` === gid) ?? null, [games, gid]);
  const sides = !g ? [] : market === "total" ? ["Over", "Under"] : [g.away.abbr, g.home.abbr];
  const pickSide = (s: string) => {
    setSide(s);
    if (!g) return;
    const dk = dkFor(g, market, s);
    setLine(dk.line == null ? "" : String(dk.line));
    setOdds(dk.odds == null ? "" : sg(dk.odds));
  };
  const reset = () => { setSide(""); setLine(""); setOdds(""); };
  async function post() {
    if (!g || !side) return setMsg("Pick a game and a side.");
    setBusy(true);
    setMsg("Posting…");
    const r = await fetch("/api/capper", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "post", league: g.league, gameId: g.id, market, side, line: market === "ml" ? null : line, odds, units, note }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) {
      setMsg(`Posted ${j.text} ${j.pick?.odds > 0 ? "+" : ""}${j.pick?.odds} · ${j.pick?.units}u. Locked in. You have 5 minutes to delete it on your page if it was a mistake.`);
      reset();
      setNote("");
    } else setMsg(j.error ?? "Could not post.");
  }
  return (
    <div className="space-y-4" data-testid="capper-form">
      {games.length ? (
        <select aria-label="Game" className="w-full rounded-xl bg-white/5 p-3 text-sm text-white" value={gid} onChange={(e) => { setGid(e.target.value); reset(); }}>
          <option value="">Choose a game…</option>
          {games.map((x) => <option key={`${x.league}:${x.id}`} value={`${x.league}:${x.id}`}>{x.leagueLabel} · {x.away.abbr} @ {x.home.abbr} · {ptDayTime(x.start)}</option>)}
        </select>
      ) : <p className="text-sm text-zinc-400">No games open for picks right now. Today&apos;s and tomorrow&apos;s games show here until they start.</p>}
      {g ? (
        <>
          <div className="flex gap-2">{(["spread", "ml", "total"] as const).map((m) => <button key={m} type="button" className={btn(market === m)} onClick={() => { setMarket(m); reset(); }}>{m === "ml" ? "Moneyline" : m[0].toUpperCase() + m.slice(1)}</button>)}</div>
          <div className="flex flex-wrap gap-2">
            {sides.map((s) => {
              const dk = dkFor(g, market, s);
              const t = market === "ml" ? sg(dk.odds) : dk.line == null ? "" : `${market === "spread" ? sg(dk.line) : dk.line} ${sg(dk.odds)}`;
              return <button key={s} type="button" className={btn(side === s)} onClick={() => pickSide(s)}>{s} {t}</button>;
            })}
          </div>
          {side ? (
            <div className="grid grid-cols-3 gap-2">
              {market !== "ml" ? (
                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Line
                  <input inputMode="decimal" value={line} onChange={(e) => setLine(e.target.value)} placeholder={market === "total" ? "47.5" : "-3.5"} className="mt-1 w-full rounded-xl bg-white/5 p-3 text-sm text-white" />
                </label>
              ) : null}
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Odds
                <input inputMode="numeric" value={odds} onChange={(e) => setOdds(e.target.value)} placeholder="-110" className="mt-1 w-full rounded-xl bg-white/5 p-3 text-sm text-white" />
              </label>
              <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Units
                <input inputMode="decimal" value={units} onChange={(e) => setUnits(e.target.value)} className="mt-1 w-full rounded-xl bg-white/5 p-3 text-sm text-white" />
              </label>
            </div>
          ) : null}
          <p className="text-[11px] text-zinc-500">Line and odds fill in from DraftKings when ESPN has them. Change them if you bet a different number.</p>
          <textarea maxLength={280} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Short write-up (optional)" className="w-full rounded-xl bg-white/5 p-3 text-sm text-white" />
          <button type="button" disabled={busy} onClick={post} className="w-full rounded-xl bg-[color:var(--gold)] py-3 text-sm font-black text-black disabled:opacity-60" data-testid="capper-post">Lock it in</button>
        </>
      ) : null}
      {msg ? <p className="text-[12px] text-zinc-300" role="status">{msg}</p> : null}
      <p className="text-[11px] text-zinc-500">Picks are timestamped by the server and can&apos;t be edited. You can delete one within 5 minutes of posting if its game hasn&apos;t started. Every pick is graded on the ESPN final and stays on <a className="text-[color:var(--gold)]" href={`/cappers/${slug}`}>your public record</a>.</p>
    </div>
  );
}
