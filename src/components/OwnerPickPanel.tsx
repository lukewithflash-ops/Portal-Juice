import Link from "next/link";
import { gameRoute } from "@/lib/gameRoute";
import { DAILY_PICK_NAME, ownerPickText, type OwnerPick } from "@/lib/ownerPick";
import type { OwnerSlotView } from "@/lib/ownerPickStore";
import { ptDayTime } from "@/lib/time";
import HitChip from "@/components/HitChip";

function ResultChip({ result }: { result: NonNullable<OwnerPick["result"]> }) {
  const label = result === "hit" ? "W" : result === "miss" ? "L" : "P";
  const cls = result === "hit" ? "bg-[color:var(--gold)] text-black" : result === "miss" ? "bg-[color:var(--minus)] text-white" : "bg-white/15 text-white";
  return <span className={"inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[10px] font-black uppercase " + cls}>{label}</span>;
}

function PickRow({ pick }: { pick: OwnerPick }) {
  return (
    <Link href={gameRoute(pick.league, pick.gameId)} className="mt-2 block">
      <div className="text-[13px] text-zinc-400">{pick.label} · {pick.start ? ptDayTime(pick.start) : ""}</div>
      <div className="flex items-baseline gap-3">
        <span className="big-num text-3xl font-black text-[color:var(--flat)] sm:text-4xl">{ownerPickText(pick)}</span>
        {pick.odds ? <span className="web-only tabular text-lg font-bold text-zinc-300">{pick.odds}</span> : null}
        {pick.result ? <ResultChip result={pick.result} /> : null}
      </div>
      {pick.market === "prop" && pick.athleteId && pick.stat && pick.line != null ? (
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-zinc-400" data-testid="ownerpick-prop-stats">
          <span className="font-bold uppercase tracking-wider text-zinc-500">Player prop{pick.team ? ` · ${pick.team}` : ""}</span>
          <span>Last 10 vs {pick.line}:</span>
          <HitChip req={{ league: pick.league, athleteId: pick.athleteId, stat: pick.stat, line: pick.line }} />
        </div>
      ) : (
        <div className="web-only text-[11px] text-zinc-500">DraftKings · at post</div>
      )}
      {pick.note ? <p className="mt-1 text-[13px] leading-snug text-zinc-300">“{pick.note}”</p> : null}
      {pick.final ? <p className="mt-1 text-[12px] text-zinc-400">Final {pick.final}</p> : null}
    </Link>
  );
}

export function OwnerPickPanel({ slot, view, locked = false }: { slot: "vip" | "free"; view: OwnerSlotView; locked?: boolean }) {
  const picks = view.picks.length ? view.picks : view.pick ? [view.pick] : [];
  const rec = view.record.w + view.record.l + view.record.p
    ? `${view.record.w}-${view.record.l}-${view.record.p}${view.record.rate !== null ? ` · ${view.record.rate}%` : ""}${view.record.streak ? ` · ${view.record.streak}` : ""}`
    : "No graded picks yet";
  const recent = view.history.filter((p) => p.result);
  const pr = view.propRecord;
  const propRec = pr && pr.w + pr.l + pr.p ? `${pr.w}-${pr.l}-${pr.p}${pr.rate !== null ? ` · ${pr.rate}%` : ""}` : null;
  return (
    <section aria-label={`${DAILY_PICK_NAME} ${slot}`} data-testid={`ownerpick-${slot}`} className="gold-edge rounded-2xl">
      <div className="foil-tile p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-black uppercase tracking-[0.24em] tone-gold"><span className="web-only">{DAILY_PICK_NAME}</span><span className="native-only">Portal Picks</span> · {slot === "vip" ? "VIP" : "Free"}</span>
          <span className="rounded-full border border-[color:var(--gold)]/60 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-[color:var(--gold)]">✓ Signed · Owner</span>
        </div>
        {locked ? (
          <p className="mt-2 text-sm text-zinc-300">{picks.length ? `Today's VIP ${picks.length === 1 ? "pick is" : "picks are"} posted.` : <><span className="web-only">{DAILY_PICK_NAME}</span><span className="native-only">Portal Picks</span> drops soon.</>} <Link href="/vip" className="font-bold text-[color:var(--gold)]">VIP only</Link></p>
        ) : picks.length ? (
          <div className="divide-y divide-white/10">
            {picks.map((p) => (
              <PickRow key={`${p.gameId}:${p.market}:${p.side}:${p.postedAt}`} pick={p} />
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm text-zinc-400"><span className="web-only">{DAILY_PICK_NAME}</span><span className="native-only">Portal Picks</span> drops soon.</p>
        )}
        {recent.length ? (
          <div className="mt-3" data-testid={`ownerpick-recent-${slot}`}>
            <div className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">Recent results</div>
            <ol className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Recent results">
              {recent.slice(0, 16).map((p, i) => (
                <li key={`${p.date}:${p.gameId}:${p.market}:${p.side}:${i}`}>
                  <Link href={gameRoute(p.league, p.gameId)} title={`${p.date} · ${p.label} · ${ownerPickText(p)}${p.final ? ` · ${p.final}` : ""}`} className="block">
                    <ResultChip result={p.result!} />
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
        <div className="mt-3 rounded-xl bg-white/5 px-3 py-2 text-[12px] font-bold text-[color:var(--flat)]">Record {rec}.{propRec ? <span data-testid={`ownerpick-proprec-${slot}`}> Props {propRec}.</span> : null} Not a guarantee. <Link href="/record" className="text-[color:var(--gold)]">Full record</Link></div>
      </div>
    </section>
  );
}
