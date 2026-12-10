import Link from "next/link";
import { gameRoute } from "@/lib/gameRoute";
import { slateBreakdowns } from "@/lib/gameBreakdown";
import { rollup, type Breakdown } from "@/lib/gameBreakdownCore";
import { ptTime } from "@/lib/time";

const LG = (b: Breakdown) => b.league.toUpperCase();

function Row({ b, children }: { b: Breakdown; children: React.ReactNode }) {
  return (
    <li className="py-1.5">
      <Link href={`${gameRoute(b.league, b.gameId)}#bd`} className="block">
        <span className="text-[10px] font-black uppercase tracking-wider text-zinc-500">{LG(b)} · {b.label} · {ptTime(b.start)}</span>
        <span className="block text-[13px] leading-snug text-zinc-100">{children}</span>
      </Link>
    </li>
  );
}

function Col({ title, empty, children, n, className = "" }: { title: string; empty: string; children: React.ReactNode; n: number; className?: string }) {
  return (
    <div className={"rounded-xl bg-white/5 p-3 " + className}>
      <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-purple-200/80">{title}</h3>
      {n ? <ul className="mt-0.5 divide-y divide-white/5">{children}</ul> : <p className="mt-1 text-[12px] text-zinc-500">{empty}</p>}
    </div>
  );
}

/** On /breakdown: today's sharp leans, biggest line moves, weather games and key injuries. Same numbers as each game's Breakdown. */
export default async function SlateBreakdown({ standalone = false }: { standalone?: boolean } = {}) {
  const none = standalone ? (
    <section className="foil-tile mb-4 p-4" aria-label="Slate breakdown" data-testid="slate-breakdown">
      <h2 className="text-[13px] font-black uppercase tracking-[0.2em] text-[color:var(--gold)]">Slate Breakdown</h2>
      <p className="mt-1 text-[12px] text-zinc-400">No games before tip with posted splits, moves, weather or injuries right now. Check back closer to the slate.</p>
    </section>
  ) : null;
  const d = await slateBreakdowns().catch(() => null);
  if (!d || !d.items.length) return none;
  const r = rollup(d.items);
  if (!r.sharp.length && !r.moves.length && !r.weather.length && !r.injuries.length) return none;
  const games = d.items.filter((b) => b.state === "pre").length;
  return (
    <section className="foil-tile mb-4 p-4" aria-label="Slate breakdown" data-testid="slate-breakdown">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[13px] font-black uppercase tracking-[0.2em] text-[color:var(--gold)]">Slate Breakdown</h2>
        <span className="text-[10px] text-zinc-500">{games} games before tip · as of {ptTime(d.at)}</span>
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <Col className="web-only" title="Top sharp leans" n={r.sharp.length} empty="No money-vs-bets gap of 10+ points yet.">
          {r.sharp.map(({ b, s }) => (
            <Row key={b.gameId + s.side + s.kind} b={b}><span className="font-black text-[color:var(--gold)]">{s.side}</span> <span className="text-zinc-400">{s.kind === "moneyline" ? "ML" : s.kind} · {s.money}% money / {s.bets}% bets</span></Row>
          ))}
        </Col>
        <Col className="web-only" title="Biggest line moves" n={r.moves.length} empty="No line has moved past the notable mark.">
          {r.moves.map(({ b, m }) => (
            <Row key={b.gameId + m.kind} b={b}><span className="font-black text-[color:var(--flat)]">{m.label}</span> <span className="tabular text-zinc-300">{m.text}</span></Row>
          ))}
        </Col>
        <Col title="Weather games" n={r.weather.length} empty="No outdoor game has a rain, wind or temperature flag.">
          {r.weather.map(({ b, w }) => (
            <Row key={b.gameId} b={b}><span className="font-black text-[color:var(--flat)]">{w.flags.join(", ")}</span> <span className="text-zinc-400">· {w.text}</span></Row>
          ))}
        </Col>
        <Col title="Notable injuries" n={r.injuries.length} empty="No key players listed out, doubtful or questionable.">
          {r.injuries.map(({ b, x }) => (
            <Row key={b.gameId} b={b}>{x.slice(0, 3).map((i) => `${i.name}${i.pos ? ` (${i.pos})` : ""} ${i.status.toLowerCase()}`).join(", ")}{x.length > 3 ? ` +${x.length - 3}` : ""} <span className="text-zinc-500">· {x[0].team}</span></Row>
          ))}
        </Col>
      </div>
      <p className="mt-2 text-[10px] leading-4 text-zinc-500"><span className="web-only">DraftKings Network money/bets, ESPN lines, forecast and injury list.</span><span className="native-only">ESPN forecast and injury list.</span> Tap a game for its full Breakdown. Not a guarantee. 21+. 1-800-GAMBLER.</p>
    </section>
  );
}
