"use client";
import { useIsNative } from "@/lib/useNative";
import { useMemo, useState } from "react";
import { PARLAY_NOTE, analyzeParlay, fmtPct, fmtX, oneIn, type LegInput, type LegMode } from "@/lib/parlayBreakdown";

const MAX_LEGS = 30;
let seq = 0;
const blank = (mode: LegMode = "pct"): LegInput => ({ id: `l${++seq}`, label: "", mode, value: "", game: "" });

const inputCls = "w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[15px] text-white outline-none focus:border-[color:var(--gold)]";
const money = (n: number) => `${n < 0 ? "-" : "+"}$${Math.abs(n).toFixed(2)}`;

export default function ParlayBreakdownClient() {
  const native = useIsNative();
  const [legs, setLegs] = useState<LegInput[]>(() => [blank(), blank(), blank()]);
  const [quote, setQuote] = useState("");
  const [stake, setStake] = useState("");

  const r = useMemo(() => analyzeParlay(legs, quote, stake), [legs, quote, stake]);
  const set = (id: string, patch: Partial<LegInput>) => setLegs((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  const probMap = new Map(r.legs.map((l) => [l.id, l]));
  const corrIds = new Set(r.correlated.flatMap((c) => c.legs.map((l) => l.id)));
  const ready = r.p != null;
  const evGood = r.ev != null && r.ev >= 0.03;
  const evBad = r.ev != null && r.ev <= -0.03;

  return (
    <div className="mx-auto max-w-xl space-y-4" data-testid="parlay-breakdown">
      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <h2 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-zinc-500">Legs</h2>
        <p className="mt-1 text-[12px] leading-4 text-zinc-500"><span className="web-only">Each leg is American odds or a win % (a Polymarket price works). Add the game if two legs share one.</span><span className="native-only">Each leg is a win %. Add the game if two legs share one.</span></p>
        <ul className="mt-3 space-y-3">
          {legs.map((l, i) => {
            const read = probMap.get(l.id);
            const weakest = ready && r.legs.length > 1 && r.weakest?.id === l.id;
            const bad = r.problems.find((p) => p.index === i);
            return (
              <li
                key={l.id}
                data-testid="parlay-leg"
                data-weakest={weakest ? "1" : undefined}
                className={"rounded-xl border p-3 " + (weakest ? "border-[color:var(--minus)]/70 bg-[color:var(--minus)]/[0.08]" : "border-white/10 bg-white/[0.02]")}
              >
                <div className="flex items-center gap-2">
                  <span className="w-5 shrink-0 text-center text-[12px] font-bold text-zinc-500">{i + 1}</span>
                  <input value={l.label} onChange={(e) => set(l.id, { label: e.target.value })} placeholder="Label (e.g. Chiefs ML)" aria-label={`Leg ${i + 1} label`} className={inputCls} />
                  <button
                    type="button"
                    onClick={() => setLegs((ls) => (ls.length > 1 ? ls.filter((x) => x.id !== l.id) : [blank()]))}
                    aria-label={`Remove leg ${i + 1}`}
                    className="h-9 w-9 shrink-0 rounded-full text-[18px] leading-none text-zinc-400 active:bg-white/10"
                  >
                    ×
                  </button>
                </div>
                <div className="mt-2 flex items-center gap-2 pl-7">
                  <div role="group" aria-label={`Leg ${i + 1} input type`} className="flex shrink-0 overflow-hidden rounded-xl border border-white/10 text-[12px] font-semibold">
                    {(["pct", "odds"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={l.mode === m}
                        onClick={() => set(l.id, { mode: m, value: "" })}
                        className={(m === "odds" ? "web-only " : "") + "px-3 py-2 " + (l.mode === m ? "bg-[color:var(--gold)] text-black" : "text-zinc-300")}
                      >
                        {m === "pct" ? "Win %" : "Odds"}
                      </button>
                    ))}
                  </div>
                  <input
                    value={l.value}
                    onChange={(e) => set(l.id, { value: e.target.value })}
                    placeholder={l.mode === "pct" ? "e.g. 62" : "e.g. -110"}
                    inputMode={l.mode === "pct" ? "decimal" : "text"}
                    autoCapitalize="off"
                    autoCorrect="off"
                    aria-label={`Leg ${i + 1} ${l.mode === "pct" ? "win percent" : "American odds"}`}
                    className={inputCls + " tabular"}
                  />
                </div>
                <div className="mt-2 pl-7">
                  <input value={l.game} onChange={(e) => set(l.id, { game: e.target.value })} placeholder="Game (optional, e.g. CIN @ CLE)" aria-label={`Leg ${i + 1} game`} className={inputCls + " !py-1.5 !text-[13px]"} />
                </div>
                {bad ? <p className="mt-1.5 pl-7 text-[12px] text-[color:var(--minus)]">{bad.why}</p> : null}
                {read ? (
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-2 pl-7 text-[12px] text-zinc-400">
                    <span className="tabular">{fmtPct(read.p)} · {oneIn(read.p)}</span>
                    {!native && l.mode === "odds" ? <span className="text-zinc-500">from the price, hold included</span> : null}
                    {weakest ? <span data-testid="parlay-weakest" className="rounded-full bg-[color:var(--minus)] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">Weakest leg</span> : null}
                    {corrIds.has(l.id) ? <span className="rounded-full border border-[color:var(--gold)]/60 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[color:var(--gold)]">Same game</span> : null}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          disabled={legs.length >= MAX_LEGS}
          onClick={() => setLegs((ls) => [...ls, blank(ls[ls.length - 1]?.mode)])}
          className="mt-3 w-full rounded-xl border border-[color:var(--gold)]/50 py-2.5 text-[14px] font-bold text-[color:var(--gold)] active:bg-white/5 disabled:opacity-40"
        >
          + Add leg
        </button>
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <h2 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-zinc-500">Ticket</h2>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500"><span className="web-only">Stake ($)</span><span className="native-only">Amount ($)</span></span>
            <input value={stake} onChange={(e) => setStake(e.target.value)} placeholder="optional" inputMode="decimal" className={inputCls + " mt-1 tabular"} />
          </label>
          <label className="web-only block">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Quoted multiplier (x)</span>
            <input value={quote} onChange={(e) => setQuote(e.target.value)} placeholder="e.g. 12.73" inputMode="decimal" className={inputCls + " mt-1 tabular"} />
          </label>
        </div>
        <p className="web-only mt-2 text-[11px] leading-4 text-zinc-500">The quote is the total back per $1, stake included (12.73x means $12.73 back on $1).</p>
        {r.quoteBad ? <p className="web-only mt-1 text-[12px] text-[color:var(--minus)]">Use a multiplier above 1, like 12.73.</p> : null}
      </section>

      {ready ? (
        <section className="rounded-2xl border border-[color:var(--gold)]/30 bg-[color:var(--gold)]/[0.05] p-4" data-testid="parlay-result">
          <h2 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-zinc-400">Breakdown</h2>
          <dl className="mt-3 grid grid-cols-2 gap-3 tabular">
            <div>
              <dt className="text-[10px] uppercase text-zinc-500">Hits about</dt>
              <dd className="text-2xl font-black text-white" data-testid="parlay-prob">{fmtPct(r.p!)}</dd>
              <dd className="text-[12px] text-zinc-400" data-testid="parlay-oneIn">{r.oneIn}</dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase text-zinc-500">Fair multiplier</dt>
              <dd className="text-2xl font-black text-white" data-testid="parlay-fair">{fmtX(r.fair!)}</dd>
              <dd className="text-[12px] text-zinc-400">{r.quote != null ? `Quoted ${fmtX(r.quote)}` : "No quote entered"}</dd>
            </div>
            {r.quote != null && r.under != null && r.ev != null ? (
              <>
                <div>
                  <dt className="text-[10px] uppercase text-zinc-500">{r.under >= 0 ? "Pays under fair" : "Pays over fair"}</dt>
                  <dd className={"text-xl font-black " + (r.under > 0.03 ? "text-[color:var(--minus)]" : r.under < -0.03 ? "text-[color:var(--plus)]" : "text-white")} data-testid="parlay-under">{fmtPct(Math.abs(r.under))}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase text-zinc-500">Expected value per $1</dt>
                  <dd className={"text-xl font-black " + (evBad ? "text-[color:var(--minus)]" : evGood ? "text-[color:var(--plus)]" : "text-white")} data-testid="parlay-ev">{money(r.ev)}</dd>
                  {r.stake ? <dd className="text-[12px] text-zinc-400">{money(r.stake * r.ev)} on ${r.stake}</dd> : null}
                </div>
              </>
            ) : null}
          </dl>
          {r.weakest && r.legs.length > 1 && r.without != null ? (
            <p className="mt-3 rounded-xl bg-white/5 px-3 py-2 text-[13px] text-zinc-200" data-testid="parlay-weak-note">
              Weakest leg: <b className="text-white">{r.weakest.label}</b> at {fmtPct(r.weakest.p)}. Without it: {fmtPct(r.without)} ({oneIn(r.without)}).
            </p>
          ) : null}
          {r.correlated.length ? (
            <p className="mt-2 rounded-xl border border-[color:var(--gold)]/50 bg-[color:var(--gold)]/10 px-3 py-2 text-[13px] text-[color:var(--gold)]" role="alert" data-testid="parlay-corr">
              Correlated: {r.correlated.map((c) => `${c.legs.length} legs share ${c.game}`).join("; ")}. Same-game legs move together, so multiplying them is not reliable.
            </p>
          ) : null}
          <div className="mt-3 border-t border-white/10 pt-3" data-testid="parlay-verdict">
            <h3 className="text-[11px] font-black uppercase tracking-[0.18em] text-zinc-500">What the numbers say</h3>
            <ul className="mt-1 space-y-1 text-[13px] leading-5 text-zinc-100">
              {r.verdict.map((v, i) => (
                <li key={i}>{v}</li>
              ))}
            </ul>
          </div>
        </section>
      ) : (
        <p className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-[13px] text-zinc-400" data-testid="parlay-empty">
          {r.problems.length ? "Fix the highlighted leg to see the breakdown." : "Fill in at least one leg to see the breakdown."}
        </p>
      )}

      <p className="text-[10px] leading-4 text-zinc-500"><span className="web-only">{PARLAY_NOTE} 21+. If betting stops being fun, call or text 1-800-GAMBLER.</span><span className="native-only">Legs are treated as independent, so this is a plain read of the numbers typed in. An estimate, not a guarantee. 21+.</span></p>
    </div>
  );
}
