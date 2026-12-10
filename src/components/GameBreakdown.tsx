import type { Breakdown } from "@/lib/gameBreakdownCore";
import { ptTime } from "@/lib/time";
import { isNativeRequest } from "@/lib/nativeServer";

const KIND: Record<string, string> = { moneyline: "Moneyline", spread: "Spread", total: "Total" };
const when = (iso: string) => ptTime(iso);

function Bar({ v, tone, label }: { v: number; tone: string; label: string }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-1">
      <span className="w-9 shrink-0 text-[10px] font-bold uppercase tracking-wider text-zinc-500">{label}</span>
      <span className="h-1.5 min-w-[2rem] flex-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
        <span className={"block h-full rounded-full " + tone} style={{ width: `${Math.max(0, Math.min(100, v))}%` }} />
      </span>
      <span className="w-8 shrink-0 text-right text-[12px] font-bold tabular text-white">{v}%</span>
    </span>
  );
}

function H({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2">
      <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-purple-200/80">{children}</h3>
      {right ? <span className="text-[10px] text-zinc-500">{right}</span> : null}
    </div>
  );
}

/** Per-game breakdown: what the data says, money vs bets, line moves, weather, injuries. Server-rendered from real feeds only. */
export default async function GameBreakdown({ b }: { b: Breakdown }) {
  const native = await isNativeRequest();
  // iOS app: drop the money-vs-bets and moneyline-price reads from the summary. Web unchanged.
  const verdict = native ? b.verdict.filter((v) => !/^Money backing|shortened:|lengthened:|drifted:/i.test(v)) : b.verdict;
  const [away, home] = b.label.split(" @ ");
  return (
    <section className="foil-tile mt-4 p-4" aria-label="Game breakdown" data-testid="game-breakdown">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-[13px] font-black uppercase tracking-[0.2em] text-[color:var(--gold)]">Breakdown</h2>
        <span className="text-[10px] text-zinc-500">As of {when(b.asOf)}</span>
      </div>

      <div className="mt-2 rounded-xl bg-white/5 p-3" data-testid="bd-verdict">
        <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">What the data says</p>
        <ul className="mt-1 space-y-1.5 text-[14px] leading-snug text-zinc-100">
          {(verdict.length ? verdict : ["Weather, injuries and recent form for this game are below."]).map((v, i) => (
            <li key={i} className="flex gap-2"><span className="font-black text-[color:var(--gold)]" aria-hidden>›</span><span>{v}</span></li>
          ))}
        </ul>
      </div>

      {b.splits.length ? (
        <div className="web-only mt-4" data-testid="bd-splits">
          <H right={b.splitsAt ? `DraftKings Network · ${when(b.splitsAt)}` : "DraftKings Network"}>Money vs bets</H>
          <div className="space-y-2.5">
            {b.splits.map((m) => (
              <div key={m.kind}>
                <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">{KIND[m.kind] ?? m.name}</p>
                {m.rows.map((r) => (
                  <div key={r.side} className="mt-0.5">
                    <div className="flex items-center gap-1.5 text-[12px] leading-tight">
                      <span className="min-w-0 flex-1 truncate text-zinc-200">{r.side} <span className="text-zinc-500">{r.odds}</span></span>
                      {r.sharp ? <span className="shrink-0 rounded-full bg-[color:var(--gold)]/20 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-[color:var(--gold)]" data-testid="bd-sharp">Sharp lean</span> : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <Bar v={r.bets} tone="bg-[color:var(--neon-violet)]" label="Bets" />
                      <Bar v={r.handle} tone="bg-[color:var(--plus)]" label="Money" />
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <p className="mt-1.5 text-[10px] text-zinc-500">Sharp lean = money % beats bets % by 10+ points. A read of where the money sits, not a pick.</p>
        </div>
      ) : null}

      {b.moves.length ? (
        <div className="web-only mt-4" data-testid="bd-moves">
          <H right="Open → now · ESPN / DraftKings">Line movement</H>
          <ul className="divide-y divide-white/5 text-[13px]">
            {b.moves.map((m) => (
              <li key={m.label} className="flex items-baseline justify-between gap-3 py-1.5">
                <span className="text-zinc-400">{m.label}</span>
                <span className={"text-right tabular " + (m.notable ? "font-black text-[color:var(--flat)]" : "text-zinc-300")}>{m.text}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {b.weather ? (
        <div className="mt-4" data-testid="bd-weather">
          <H right="ESPN forecast">Weather</H>
          <p className={"text-[13px] " + (b.weather.flags.length ? "font-bold text-[color:var(--flat)]" : "text-zinc-300")}>{b.weather.text}{b.weather.flags.length ? ` · ${b.weather.flags.join(", ")}` : ""}</p>
        </div>
      ) : null}

      {b.injuries.length ? (
        <div className="mt-4" data-testid="bd-injuries">
          <H right="ESPN injury report">Injuries</H>
          {[away, home].map((t) => {
            const xs = b.injuries.filter((x) => x.team === t).slice(0, 8);
            return xs.length ? (
              <p key={t} className="mt-0.5 text-[12px] leading-snug text-zinc-300">
                <span className="font-black text-white">{t}</span>{" "}
                {xs.map((x, i) => (
                  <span key={x.name}>{i ? " · " : ""}<span className={x.key ? "font-bold text-white" : ""}>{x.name}{x.pos ? ` (${x.pos})` : ""}</span> <span className="text-zinc-500">{x.status}</span></span>
                ))}
              </p>
            ) : null;
          })}
        </div>
      ) : null}

      {b.gaps.length ? <p className="mt-3 text-[10px] leading-4 text-zinc-500" data-testid="bd-gaps">Not available: {b.gaps.join(" ")}</p> : null}
      <p className="mt-2 text-[10px] leading-4 text-zinc-500">Rules over posted numbers; nothing estimated. Not a guarantee. 21+. If betting stops being fun, call or text 1-800-GAMBLER.</p>
    </section>
  );
}
