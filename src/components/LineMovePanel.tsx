"use client";

import { useEffect, useState } from "react";
import ShareImageButton from "@/components/ShareImageButton";
import { bestOf, columnOf, sparkPath, type Col, type LineSeries } from "@/lib/lineTrack";

export type LineMoveInput = {
  league: string;
  id: string;
  day: string;
  state: "pre" | "in" | "post";
  provider: string | null;
  home: string;
  away: string;
  spreadHome: number | null;
  spreadHomeOpen: number | null;
  total: number | null;
  totalOpen: number | null;
  homeMl: number | null;
  awayMl: number | null;
  homeMlOpen: number | null;
  awayMlOpen: number | null;
  homeSpreadJuice: number | null;
  awaySpreadJuice: number | null;
  over: number | null;
  under: number | null;
};

const sgn = (n: number | null, signed = true) => (n == null ? "—" : signed && n > 0 ? `+${n}` : n === 0 && signed ? "PK" : `${n}`);
const price = (n: number | null) => (n == null ? "—" : n > 0 ? `+${n}` : `${n}`);

function Spark({ vals, up }: { vals: number[]; up: boolean | null }) {
  const d = sparkPath(vals, 84, 26);
  if (!d) return <span className="block h-[26px] w-[84px] text-center text-[10px] leading-[26px] text-zinc-600">—</span>;
  const c = up == null ? "var(--flat)" : up ? "var(--plus)" : "var(--minus)";
  return (
    <svg width="84" height="26" viewBox="0 0 84 26" aria-hidden className="lm-spark overflow-visible">
      <path d={d} fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 4px ${c})` }} />
    </svg>
  );
}

/** Values for the sparkline: ESPN's open (when sent and earlier than our first read), then our stored reads, then the live value. */
function line(series: LineSeries, col: Col, open: number | null, now: number | null): number[] {
  const vals = columnOf(series, col).map((x) => x.v);
  if (open != null && vals[0] !== open) vals.unshift(open);
  if (now != null && vals[vals.length - 1] !== now) vals.push(now);
  return vals;
}

function Row({ label, open, now, vals, fmt, goodUp, note }: { label: string; open: number | null; now: number | null; vals: number[]; fmt: (n: number | null) => string; goodUp: boolean | null; note?: string }) {
  const d = open != null && now != null ? Math.round((now - open) * 10) / 10 : null;
  const up = d == null || d === 0 ? null : goodUp == null ? null : (d > 0) === goodUp;
  return (
    <div className="flex items-center gap-2 py-2">
      <div className="w-[5.5rem] min-w-0">
        <div className="truncate text-[11px] font-black uppercase tracking-wider text-zinc-400">{label}</div>
        {note ? <div className="truncate text-[10px] text-zinc-500">{note}</div> : null}
      </div>
      <div className="tabular flex-1 text-[13px] text-zinc-300">
        <span className="text-zinc-500">{fmt(open)}</span> <span aria-hidden>→</span> <span className="font-black text-white">{fmt(now)}</span>
        {d != null && d !== 0 ? <span className={"ml-1.5 text-[11px] font-black " + (up == null ? "text-zinc-300" : up ? "text-[color:var(--plus)]" : "text-[color:var(--minus)]")}>{d > 0 ? "▲" : "▼"} {Math.abs(d)}</span> : d === 0 ? <span className="ml-1.5 text-[11px] text-zinc-500">no move</span> : null}
      </div>
      <Spark vals={vals} up={d == null || d === 0 ? null : d > 0} />
    </div>
  );
}

/** Open → now with a sparkline of every stored read, plus the best price per side across the books in our feed. */
export default function LineMovePanel({ g }: { g: LineMoveInput }) {
  const [series, setSeries] = useState<LineSeries | null>(null);
  useEffect(() => {
    let live = true;
    fetch(`/api/linemove?league=${encodeURIComponent(g.league)}&id=${g.id}&day=${g.day}`)
      .then((r) => (r.ok ? r.json() : { series: [] }))
      .then((j: { series: LineSeries }) => live && setSeries(j.series ?? []))
      .catch(() => live && setSeries([]));
    return () => { live = false; };
  }, [g.league, g.id, g.day]);
  if (g.spreadHome == null && g.total == null && g.homeMl == null) return null;
  const s = series ?? [];
  const book = g.provider ?? "DraftKings";
  const sides: { label: string; books: { book: string; price: number | null }[] }[] = [
    { label: `${g.away} ML`, books: [{ book, price: g.awayMl }] },
    { label: `${g.home} ML`, books: [{ book, price: g.homeMl }] },
    { label: `${g.away} ${sgn(g.spreadHome == null ? null : -g.spreadHome)}`, books: [{ book, price: g.awaySpreadJuice }] },
    { label: `${g.home} ${sgn(g.spreadHome)}`, books: [{ book, price: g.homeSpreadJuice }] },
    { label: `Over ${g.total ?? "—"}`, books: [{ book, price: g.over }] },
    { label: `Under ${g.total ?? "—"}`, books: [{ book, price: g.under }] },
  ];
  const reads = s.length;
  return (
    <section className="foil-tile mt-3 p-4" data-testid="line-move" aria-label="Line movement and best price">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-purple-200">Line movement</h2>
        {reads > 1 ? <ShareImageButton img={`type=move&league=${encodeURIComponent(g.league)}&id=${g.id}&day=${g.day}&label=${encodeURIComponent(`${g.away} @ ${g.home}`)}`} path={`/games/${g.league}/${g.id}`} label="Share move" title="The number moved" /> : null}
        <span className="text-[10px] font-bold text-zinc-500">{series == null ? "Loading history…" : reads ? `${reads} read${reads === 1 ? "" : "s"} · ${book}` : `Open vs now · ${book}`}</span>
      </div>
      <div className="mt-1 divide-y divide-white/5">
        {g.spreadHome != null ? <Row label="Spread" note={g.home} open={g.spreadHomeOpen} now={g.spreadHome} vals={line(s, "spread", g.spreadHomeOpen, g.spreadHome)} fmt={(n) => sgn(n)} goodUp={null} /> : null}
        {g.total != null ? <Row label="Total" open={g.totalOpen} now={g.total} vals={line(s, "total", g.totalOpen, g.total)} fmt={(n) => sgn(n, false)} goodUp={null} /> : null}
        {g.homeMl != null ? <Row label="Moneyline" note={g.home} open={g.homeMlOpen} now={g.homeMl} vals={line(s, "homeMl", g.homeMlOpen, g.homeMl)} fmt={price} goodUp={null} /> : null}
        {g.awayMl != null ? <Row label="Moneyline" note={g.away} open={g.awayMlOpen} now={g.awayMl} vals={line(s, "awayMl", g.awayMlOpen, g.awayMl)} fmt={price} goodUp={null} /> : null}
      </div>

      <h3 className="mt-3 text-[11px] font-black uppercase tracking-[0.2em] text-purple-200"><span className="web-only">Best price</span><span className="native-only">Posted price</span></h3>
      <div className="mt-1.5 grid grid-cols-2 gap-1.5">
        {sides.map((x) => {
          const b = bestOf(x.books);
          return (
            <div key={x.label} className="rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-1.5">
              <div className="truncate text-[11px] font-bold text-zinc-400">{x.label}</div>
              <div className="flex items-baseline justify-between">
                <span className="tabular text-[15px] font-black text-white">{price(b?.price ?? null)}</span>
                <span className="text-[10px] font-bold text-zinc-500">{b ? b.book : "—"}</span>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-[10px] leading-snug text-zinc-500">
        {book} is the only book in our live feed today, so it’s the best price we can verify. <span className="web-only">Check your own book before you bet.</span><span className="native-only">Prices are for reference only.</span> Moves above are real feed reads every 15 minutes, never filled in.
      </p>
    </section>
  );
}
