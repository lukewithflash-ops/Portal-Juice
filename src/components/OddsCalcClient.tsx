"use client";
import { useMemo, useState } from "react";
import { noVig } from "@/lib/edge";
import { parlayPayout, payoutOnWin, toAmerican } from "@/lib/oddsCalc";

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="block">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        inputMode="decimal"
        className="mt-1 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[15px] tabular text-white outline-none focus:border-[color:var(--gold)]"
      />
    </label>
  );
}

export default function OddsCalcClient() {
  const [odds, setOdds] = useState("-110");
  const [stake, setStake] = useState("100");
  const [other, setOther] = useState("+110");
  const [legs, setLegs] = useState("-110\n-110");
  const [parlayStake, setParlayStake] = useState("100");

  const single = useMemo(() => {
    const a = toAmerican(odds);
    const s = Number(stake);
    return a != null && Number.isFinite(s) ? payoutOnWin(s, a) : null;
  }, [odds, stake]);
  const vig = useMemo(() => noVig(odds, other), [odds, other]);
  const parlay = useMemo(() => {
    const list = legs.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean);
    const s = Number(parlayStake);
    return parlayPayout(list, s);
  }, [legs, parlayStake]);

  return (
    <div className="mx-auto max-w-xl space-y-5" data-testid="odds-calc">
      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <h2 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-zinc-500"><span className="web-only">Single bet</span><span className="native-only">Odds to chance</span></h2>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Field label="American odds" value={odds} onChange={setOdds} placeholder="-110" />
          <div className="web-only"><Field label="Stake" value={stake} onChange={setStake} placeholder="100" /></div>
        </div>
        {single ? (
          <dl className="mt-3 grid grid-cols-3 gap-2 text-[13px] tabular">
            <div><dt className="text-[10px] uppercase text-zinc-500">Implied</dt><dd className="font-bold text-white">{(single.implied * 100).toFixed(1)}%</dd></div>
            <div className="web-only"><dt className="text-[10px] uppercase text-zinc-500">Profit</dt><dd className="font-bold text-[color:var(--plus)]">+{single.profit.toFixed(2)}</dd></div>
            <div className="web-only"><dt className="text-[10px] uppercase text-zinc-500">If it hits</dt><dd className="font-bold text-white">{single.payout.toFixed(2)}</dd></div>
          </dl>
        ) : (
          <p className="mt-3 text-[13px] text-zinc-500">Enter valid American odds (−100 or longer, or +100 or longer) and a stake.</p>
        )}
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <h2 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-zinc-500">No-vig two-way</h2>
        <p className="mt-1 text-[12px] text-zinc-500">Remove the hold from both sides of a moneyline or spread price.</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Field label="Side A" value={odds} onChange={setOdds} placeholder="-110" />
          <Field label="Side B" value={other} onChange={setOther} placeholder="+110" />
        </div>
        {vig ? (
          <p className="mt-3 text-[13px] tabular text-zinc-200">A {vig.home.toFixed(1)}% · B {vig.away.toFixed(1)}% · hold {vig.hold.toFixed(1)}%</p>
        ) : (
          <p className="mt-3 text-[13px] text-zinc-500">Need two valid American prices.</p>
        )}
      </section>

      <section className="web-only rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <h2 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-zinc-500">Parlay</h2>
        <p className="mt-1 text-[12px] text-zinc-500">One American price per line, comma or new line. This is just the combined price math, not a recommendation.</p>
        <label className="mt-3 block">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Legs</span>
          <textarea value={legs} onChange={(e) => setLegs(e.target.value)} rows={4} className="mt-1 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[15px] tabular text-white outline-none focus:border-[color:var(--gold)]" />
        </label>
        <div className="mt-3 max-w-[50%]">
          <Field label="Stake" value={parlayStake} onChange={setParlayStake} />
        </div>
        {parlay ? (
          <dl className="mt-3 grid grid-cols-2 gap-2 text-[13px] tabular sm:grid-cols-4">
            <div><dt className="text-[10px] uppercase text-zinc-500">Combined</dt><dd className="font-bold text-white">{parlay.american > 0 ? `+${parlay.american}` : parlay.american}</dd></div>
            <div><dt className="text-[10px] uppercase text-zinc-500">Implied</dt><dd className="font-bold text-white">{(parlay.implied * 100).toFixed(1)}%</dd></div>
            <div><dt className="text-[10px] uppercase text-zinc-500">Profit</dt><dd className="font-bold text-[color:var(--plus)]">+{parlay.profit.toFixed(2)}</dd></div>
            <div><dt className="text-[10px] uppercase text-zinc-500">If it hits</dt><dd className="font-bold text-white">{parlay.payout.toFixed(2)}</dd></div>
          </dl>
        ) : (
          <p className="mt-3 text-[13px] text-zinc-500">Add at least one valid leg and a stake.</p>
        )}
      </section>
    </div>
  );
}
