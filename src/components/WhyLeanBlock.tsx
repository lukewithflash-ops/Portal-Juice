import type { WhyLeanView } from "@/lib/whyLean";

const TONE: Record<WhyLeanView["confidence"], string> = {
  Max: "bg-[color:var(--gold)] text-black",
  High: "bg-fuchsia-500/30 text-fuchsia-100",
  Solid: "bg-white/15 text-white",
  Lean: "bg-white/10 text-zinc-200",
  None: "bg-white/10 text-zinc-400",
};

/** Top edge factors, confidence, and what would flip the lean. Real numbers only. */
export default function WhyLeanBlock({ why }: { why: WhyLeanView }) {
  if (!why.factors.length && why.confidence === "None") return null;
  const edge =
    why.edgePct != null
      ? `${why.edgePct > 0 ? "+" : ""}${why.edgePct} pts after vig`
      : null;
  return (
    <div className="mt-3 border-t border-white/10 pt-3" data-testid="why-the-lean">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-purple-200/80">Why the lean</h3>
        <span className={"rounded px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider " + TONE[why.confidence]}>
          {why.confidence}
          {edge ? <span className="ml-1 font-bold normal-case tracking-normal opacity-80">{edge}</span> : null}
        </span>
      </div>
      {why.marketPct != null && why.modelPct != null ? (
        <p className="mt-1 text-[12px] text-zinc-400 tabular">
          No-vig market {why.marketPct}% · model {why.modelPct}%
          {why.wouldPublish ? "" : " · below the publish bar"}
        </p>
      ) : null}
      <ul className="mt-2 space-y-1.5 text-[13px]">
        {why.factors.map((f, i) => (
          <li key={i} className="flex gap-2">
            <span className={"font-black " + (f.direction === "for" ? "text-[color:var(--plus)]" : "text-[color:var(--minus)]")}>
              {f.direction === "for" ? "+" : "−"}
            </span>
            <span className="text-zinc-200">
              {f.text}
              {f.pts != null && !f.text.includes("No-vig") ? (
                <span className="ml-1 tabular text-[11px] text-zinc-500">{f.pts > 0 ? "+" : ""}{f.pts}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
      {why.flip.length ? (
        <div className="mt-2">
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-purple-200/70">What would flip it</p>
          <ul className="mt-1 space-y-0.5 text-[12px] text-zinc-400">
            {why.flip.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <p className="mt-2 text-[10px] text-zinc-500">{why.note}</p>
    </div>
  );
}
