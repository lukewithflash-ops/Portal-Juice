import "server-only";
/**
 * Prices and money for a fight or RLCS series: Polymarket implied %, a dollar-flow split from recent trades,
 * fight/series props, and (UFC) DraftKings prices from ESPN. Web only: the whole panel is wrapped in
 * .web-only so the iOS app never shows prices or betting copy.
 */
import { fightProps, findEvent, moneyline, polyEvents, polyFlow, sameSide, tradable, type PolyEvent } from "@/lib/polyCombat";
import type { FightOdds } from "@/lib/fightCore";

const usd = (n: number) => (n >= 1e6 ? "$" + (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? "$" + Math.round(n / 1e3) + "K" : "$" + Math.round(n));
const pct = (p: number) => Math.round(p * 100) + "%";

function Split({ label, left, right, a, b, note }: { label: string; left: string; right: string; a: number; b: number; note?: string }) {
  const tot = a + b || 1;
  const l = Math.round((a / tot) * 100);
  return (
    <div className="mt-2">
      <div className="flex justify-between text-[11px] font-bold">
        <span className="text-[#ff3b5c]">{left} {l}%</span>
        <span className="uppercase tracking-wider text-zinc-500">{label}</span>
        <span className="text-[#38bdf8]">{100 - l}% {right}</span>
      </div>
      <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-white/10">
        <span style={{ width: l + "%", background: "linear-gradient(90deg,#ff3b5c,#c026ff)" }} />
        <span style={{ width: 100 - l + "%", background: "linear-gradient(90deg,#22d3ee,#38bdf8)" }} />
      </div>
      {note ? <p className="mt-0.5 text-[10px] text-zinc-500">{note}</p> : null}
    </div>
  );
}

export async function findPoly(tags: number[], a: string, b: string, start: string | null): Promise<PolyEvent | null> {
  // Closed events only matter once the start has passed.
  const past = !!start && Date.parse(start) < Date.now();
  const lists = await Promise.all(tags.flatMap((t) => (past ? [polyEvents(t, false), polyEvents(t, true, 30)] : [polyEvents(t, false)])));
  return findEvent(lists.flat(), a, b, start);
}

export default async function MarketPanel({ ev, a, b, kind, dk, lock }: { ev: PolyEvent | null; a: string; b: string; kind: "fight" | "rl"; dk?: FightOdds | null; lock?: "live" | "final" | null }) {
  const ml = ev ? moneyline(ev) : null;
  const flow = ml ? await polyFlow(ml.conditionId).catch(() => null) : null;
  // Outcome index for side a ("away"/red/left).
  const ia = ml ? Math.max(0, ml.outcomes.findIndex((o) => sameSide(o, a))) : 0;
  const ib = 1 - ia;
  const props = !ev
    ? []
    : kind === "fight"
      ? fightProps(ev)
      : ev.markets
          .filter((m) => (m.type === "child_moneyline" || m.type === "totals" || m.type === "map_handicap") && tradable(m) && m.volume > 0 && !m.closed)
          .sort((x, y) => y.volume - x.volume)
          .slice(0, 6)
          .map((m) => ({ label: m.type === "child_moneyline" ? m.title + ": " + m.outcomes[0] : m.title, yes: m.prices[0], volume: m.volume }));
  if (!ml && !dk) return null;
  return (
    <section className="web-only foil-tile mt-4 p-4" data-testid="market-panel">
      <div className="flex items-center justify-between">
        <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-purple-200/80">Market &amp; money splits</h2>
        <span className="flex items-center gap-2">
          {lock ? (
            <span data-testid="market-lock" className="rounded-full border border-red-400/50 bg-red-500/10 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-red-300" title="Picks lock at kickoff">
              🔒 LOCKED · {lock === "live" ? "LIVE" : "FINAL"}
            </span>
          ) : null}
          {ev ? <span className="text-[10px] font-bold text-zinc-400">Polymarket · {usd(ev.volume)} traded</span> : null}
        </span>
      </div>
      {ml ? <Split label={lock ? "Implied · LOCKED" : "Implied"} left={a.split(" ").slice(-1)[0]} right={b.split(" ").slice(-1)[0]} a={ml.prices[ia]} b={ml.prices[ib]} note={"Moneyline " + pct(ml.prices[ia]) + " / " + pct(ml.prices[ib]) + (ml.bid != null && ml.ask != null ? " · bid " + ml.bid + " / ask " + ml.ask : "")} /> : null}
      {flow ? (
        <Split label={lock ? "Money flow · LOCKED" : "Money flow"} left={a.split(" ").slice(-1)[0]} right={b.split(" ").slice(-1)[0]} a={flow.sides[ia]} b={flow.sides[ib]} note={"Polymarket flow: " + usd(flow.dollars) + " across the last " + flow.trades + " trades (not public betting %)."} />
      ) : ml ? (
        <p className="mt-2 text-[10px] text-zinc-500">Money flow shows once there are 20+ trades on the moneyline.</p>
      ) : null}
      {props.length ? (
        <div className="mt-3">
          <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">{kind === "fight" ? "Fight props" : "Series props"} · Yes price</h3>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {props.map((p) => (
              <span key={p.label} className="rounded-full border border-white/10 bg-black/30 px-2 py-0.5 text-[11px] font-bold text-zinc-200">
                {p.label} <span className={p.yes >= 0.5 ? "text-[color:var(--plus)]" : "text-zinc-400"}>{pct(p.yes)}</span>
              </span>
            ))}
          </div>
        </div>
      ) : null}
      {dk ? (
        <div className="mt-3 rounded-xl border border-white/10 bg-black/20 p-2.5 text-[11px]">
          <div className="flex justify-between font-black uppercase tracking-wider text-zinc-400"><span>{dk.provider}</span><span>via ESPN</span></div>
          <table className="mt-1 w-full tabular">
            <thead><tr className="text-[10px] uppercase text-zinc-500"><th className="text-left">Side</th><th>ML</th><th>KO/TKO</th><th>Sub</th><th>Dec</th></tr></thead>
            <tbody>
              {([[a, dk.away, "#ff3b5c"], [b, dk.home, "#38bdf8"]] as const).map(([n, s, c]) => (
                <tr key={n} className="border-t border-white/5 text-center text-zinc-200">
                  <td className="py-1 text-left font-black" style={{ color: c }}>{n.split(" ").slice(-1)[0]}</td><td>{s.ml ?? "–"}</td><td>{s.ko ?? "–"}</td><td>{s.sub ?? "–"}</td><td>{s.dec ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {dk.total != null ? <p className="mt-1 text-zinc-400">Rounds O/U {dk.total}: Over {dk.over ?? "–"} · Under {dk.under ?? "–"}</p> : null}
        </div>
      ) : null}
    </section>
  );
}
