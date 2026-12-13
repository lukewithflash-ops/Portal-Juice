"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { actualText, pctText, propTitle, recordText, type BestProp } from "@/lib/bestProps";
import type { BestPropsView } from "@/lib/bestPropsStore";
import { ptTime } from "@/lib/time";

const rateColor = (r: number) => (r >= 0.8 ? "var(--plus)" : r >= 0.7 ? "var(--gold)" : "var(--flat)");
const chip = (c: string) => ({ color: c, border: "1px solid color-mix(in srgb, " + c + " 55%, transparent)", background: "color-mix(in srgb, " + c + " 12%, transparent)" });

function Badge({ p }: { p: BestProp }) {
  if (!p.result) return null;
  const c = p.result === "W" ? "var(--plus)" : p.result === "L" ? "var(--minus)" : "var(--flat)";
  return (
    <span className="tabular flex-none whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-black" style={chip(c)} data-testid="bp-result" data-result={p.result}>
      {p.result}
      {actualText(p) ? <span className="ml-1 font-bold">{actualText(p)}</span> : null}
    </span>
  );
}

function Row({ p, i }: { p: BestProp; i: number }) {
  const c = rateColor(p.rate);
  return (
    <li className={"rounded-xl border bg-black/25 px-3 py-2.5 " + (i === 0 ? "gold-edge" : "")} style={{ borderColor: "color-mix(in srgb, " + c + " 40%, transparent)" }} data-testid="bp-row">
      <div className="flex items-start gap-2">
        <span className="tabular mt-0.5 w-4 flex-none text-center text-sm font-black" style={{ color: c }}>{i + 1}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <Link href={"/games/" + p.league + "/" + p.gameId} className="min-w-0 break-words text-sm font-bold leading-snug text-[color:var(--flat)]">{propTitle(p)}</Link>
            <span className="tabular flex-none whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-black" style={chip(c)} data-testid="bp-rate">
              {pctText(p.rate)} L{p.games}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            {p.matchup} · {ptTime(p.start)} · {p.hits} of last {p.games}
          </p>
          {p.reason ? <p className="mt-0.5 text-[12px] leading-snug" style={{ color: c }}>+ {p.reason}</p> : null}
          <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-zinc-500">{p.pros} pro{p.pros === 1 ? "" : "s"} · {p.cons} con{p.cons === 1 ? "" : "s"}</span>
            <Badge p={p} />
          </div>
        </div>
      </div>
    </li>
  );
}

/** The day's highest-conviction props from Breakdown: hit rate on the pick, locked once, graded from the final box score. */
export default function BestPropsOfDay({ compact = false }: { compact?: boolean }) {
  const [data, setData] = useState<BestPropsView | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let dead = false;
    fetch("/api/bestprops")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: BestPropsView) => !dead && setData(d))
      .catch(() => !dead && setFailed(true));
    return () => {
      dead = true;
    };
  }, []);

  const rec = data?.record;
  return (
    <section aria-label="Best props of the day" className="foil-tile mb-4 p-4" data-testid="best-props">
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-[10px] font-black uppercase tracking-[0.2em] tone-gold">Best props of the day</h2>
        {rec && rec.graded > 0 ? (
          <span className="tabular text-[12px] font-black text-[color:var(--plus)]" data-testid="bp-record">
            {recordText(rec)} · {pctText(rec.rate ?? 0)} <span className="font-semibold text-zinc-500">graded</span>
          </span>
        ) : (
          <span className="text-[10px] text-zinc-500">From Breakdown</span>
        )}
      </div>
      <p className="mb-2 text-[11px] leading-snug text-zinc-500">
        Highest last-10 hit rates that Breakdown also leans toward. {data?.locked ? "Locked before kickoff, graded from the final box score." : "Locks before kickoff, then graded from the final box score."}
      </p>
      {!data ? (
        <p className="text-[12px] text-zinc-500">{failed ? "Could not load props." : "Running the numbers…"}</p>
      ) : (
        <>
          {data.picks.length ? (
            <ol className="space-y-2">
              {data.picks.map((p, i) => (
                <Row key={p.id} p={p} i={i} />
              ))}
            </ol>
          ) : (
            <p className="text-[12px] text-zinc-400">{data.note ?? "No props clear the bar yet today."}</p>
          )}
          {data.tracked && rec && rec.graded === 0 ? (
            <p className="mt-2 text-[11px] text-zinc-500" data-testid="bp-note">
              The graded W-L and hit % start filling in automatically as tonight’s games go final. Nothing from earlier days is made up.
              {rec.open ? " " + rec.open + " pick" + (rec.open === 1 ? "" : "s") + " waiting on a final." : ""}
            </p>
          ) : null}
          {!data.tracked && data.picks.length ? <p className="mt-2 text-[11px] text-zinc-500">Live list. Not stored or graded here.</p> : null}
          {!compact && data.past.length ? (
            <details className="mt-3">
              <summary className="cursor-pointer text-[12px] font-semibold text-purple-200/80">Past days ({data.past.length})</summary>
              <div className="mt-2 space-y-3">
                {data.past.map((d) => {
                  const w = d.picks.filter((x) => x.result === "W").length;
                  const l = d.picks.filter((x) => x.result === "L").length;
                  return (
                    <div key={d.date}>
                      <p className="text-[11px] font-black uppercase tracking-wider text-zinc-400">{d.date} · {w}-{l}</p>
                      <ul className="mt-1 space-y-1">
                        {d.picks.map((p) => (
                          <li key={p.id} className="flex items-start justify-between gap-2 text-[12px]">
                            <span className="min-w-0 break-words text-zinc-300">{propTitle(p)} <span className="text-zinc-500">{pctText(p.rate)} L{p.games}</span></span>
                            <Badge p={p} />
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </details>
          ) : null}
          {compact ? (
            <p className="mt-2 text-[11px]">
              <Link href="/props" className="font-bold text-purple-200/90">All props</Link>
              {" · "}
              <Link href="/record" className="font-bold text-purple-200/90">Record</Link>
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
