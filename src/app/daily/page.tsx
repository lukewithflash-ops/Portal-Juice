import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import SplitBars from "@/components/SplitBars";
import { gameRoute } from "@/lib/gameRoute";
import { loadDailyCard, n1, pickText, signed, tallyLine } from "@/lib/dailyCard";
import { PORTAL_PICK_RULE } from "@/lib/portalPick";
import { sportLabel, formatUnits } from "@/lib/officialRecord";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function generateMetadata(): Promise<Metadata> {
  const c = await loadDailyCard().catch(() => null);
  const pick = c?.pick ? `${c.pick.label}: ${pickText(c.pick)}` : "No pick today";
  const description = `Portal Juice free daily pick: ${pick}. Public money split and every recent result, losses included. Not a guarantee.`;
  return {
    title: "Free daily pick",
    description,
    alternates: { canonical: `${SITE_URL}/daily` },
    openGraph: { title: "Free daily pick · Portal Juice", description, url: `${SITE_URL}/daily`, siteName: "Portal Juice", type: "website" },
    twitter: { title: "Free daily pick · Portal Juice", description },
  };
}

const tone = (r: string) => (r === "win" ? "bg-[color:var(--gold)] text-black" : r === "loss" ? "bg-[color:var(--minus)] text-white" : "bg-white/15 text-white");
const letter = (r: string) => (r === "win" ? "W" : r === "loss" ? "L" : "P");

export default async function DailyPage() {
  const c = await loadDailyCard();
  const p = c.pick;
  return (
    <>
      <PageHeader title="Free daily pick" sub="One free pick a day from a public rule, with the public money split. Wins and losses both go in the recap." />
      <section className="gold-edge mb-4 rounded-2xl" aria-label="Free daily pick" data-testid="daily-pick">
        <div className="foil-tile p-4">
          {p ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-[0.24em] tone-gold">{sportLabel(p.league)} · free pick</span>
                {p.result ? <span className={"rounded-full px-2 py-0.5 text-[10px] font-black uppercase " + tone(p.result === "hit" ? "win" : p.result === "miss" ? "loss" : "push")}>{p.result === "hit" ? "Hit" : p.result === "miss" ? "Miss" : "Push"}</span> : null}
              </div>
              <div className="mt-1 text-[13px] text-zinc-400">{p.label}</div>
              <div className="mt-1 text-4xl font-black text-white">{pickText(p)}</div>
              <div className="mt-1 text-[12px] text-zinc-400">{p.kind === "total" ? `Total moved ${n1(p.open)} → ${n1(p.line)}` : `Line moved ${signed(p.open)} → ${signed(p.line)}`} · {p.provider}</div>
              {p.final ? <div className="mt-1 text-[12px] text-zinc-300">Final: {p.final}</div> : null}
              <p className="mt-2 text-[12px] text-zinc-400">{p.homework}</p>
              {c.market ? <div data-testid="daily-split"><SplitBars split={{ markets: [c.market] }} /></div> : <p className="mt-3 text-[11px] text-zinc-500">Public money split isn&apos;t posted for this game yet.</p>}
              <div className="mt-3 flex flex-wrap gap-3 text-[12px]">
                <Link href={gameRoute(p.league, p.gameId)} className="font-semibold text-[color:var(--gold)]">Open the game →</Link>
              </div>
            </>
          ) : (
            <p className="text-[14px] text-zinc-300">No free pick today: no game on the board has had a posted line move yet. That&apos;s the rule, so we don&apos;t force one.</p>
          )}
          <p className="mt-3 text-[11px] text-zinc-500">{PORTAL_PICK_RULE} Not a guarantee. 21+.</p>
        </div>
      </section>
      <section aria-label="Recent results" data-testid="daily-recap">
        <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.22em] text-purple-200/80">Results recap</h2>
        <div className="mb-3 grid grid-cols-2 gap-3">
          <div className="foil-tile rounded-2xl p-3"><div className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">Last 7 days</div><div className="mt-1 text-lg font-black text-white">{tallyLine(c.last7)}</div></div>
          <div className="foil-tile rounded-2xl p-3"><div className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">Last 30 days</div><div className="mt-1 text-lg font-black text-white">{tallyLine(c.last30)}</div></div>
        </div>
        {c.recent.length ? (
          <ul className="foil-tile rounded-2xl px-4">
            {c.recent.map((r) => (
              <li key={r.id} className="flex items-center gap-3 border-t border-white/10 py-2.5 first:border-t-0">
                <span className={"grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] font-black " + tone(r.result)}>{letter(r.result)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-bold text-white">{r.pick}</span>
                  <span className="block truncate text-[11px] text-zinc-500">{r.matchup} · <span className="web-only">{r.kindLabel}</span><span className="native-only">{r.kindLabel.replace("Bettor's Choice", "Portal Picks").replace("Bettor’s Choice", "Portal Picks")}</span>{r.final ? ` · ${r.final}` : ""}</span>
                </span>
                <span className="web-only shrink-0 text-[12px] font-bold tabular text-zinc-300">{r.units != null ? `${formatUnits(r.units)}u` : "—"}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-zinc-400">No graded picks yet. The first results will show here, whatever they are.</p>
        )}
        <p className="mt-3 text-center text-[12px] text-zinc-500">
          Every official pick is on <Link href="/record" className="font-semibold text-[color:var(--gold)]">the full record</Link>.
        </p>
      </section>
    </>
  );
}
