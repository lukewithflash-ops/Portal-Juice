import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import { BestStrip, BEST_NOTE } from "@/components/BestLists";
import GamesBoard from "@/components/GamesBoard";
import Link from "next/link";
import { biggestMoves, hotTrends, marketFavorites } from "@/lib/best";
import LineBoard from "@/components/LineBoard";
import { getSlate, getTrends } from "@/lib/espn";
import { nextSlate } from "@/lib/nextSlateServer";
import { PortalPickPanel } from "@/components/PortalPickPanel";
import VipStrip from "@/components/VipStrip";
import { portalPickToday } from "@/lib/portalPickStore";
import { OwnerPickPanel } from "@/components/OwnerPickPanel";
import WatchTonight from "@/components/WatchTonight";
import { ownerSlot } from "@/lib/ownerPickStore";
import { currentUser } from "@/lib/auth";
import { vipState } from "@/lib/vipAccess";
import { sportsDate } from "@/lib/slate";
import { getSnapshot } from "@/lib/feed";
import { isStale } from "@/lib/move";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Lines",
  description: "Today's games, totals, and live prop lines. Juice first. Read-only.",
};

export default async function LinesPage() {
  const [snap, slate, trends] = await Promise.all([getSnapshot(), getSlate(), getTrends()]);
  // eslint-disable-next-line react-hooks/purity -- request-time staleness check
  const now = Date.now();
  const staleIds = snap.rows.filter((r) => isStale(r, now)).map((r) => r.id);
  const portal = await portalPickToday(slate.games, sportsDate());
  const [opFree, opVip, me] = await Promise.all([ownerSlot("free", sportsDate()), ownerSlot("vip", sportsDate()), currentUser().catch(() => null)]);
  const isVip = (await vipState(me).catch(() => null))?.vip ?? false;
  // Slate over: put the next slate that has a real number on top of the finals.
  const next = await nextSlate(slate).catch(() => null);
  return (
    <>
<PageHeader title="Lines" sub="Where the number moved. Tap one for its history." />
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <OwnerPickPanel slot="free" view={opFree} />
        <OwnerPickPanel slot="vip" view={opVip} locked={!isVip} />
      </div>
      <section className="mb-4 grid grid-cols-2 gap-3" data-testid="breakdown-entry" aria-label="Breakdown tools">
        <Link href="/breakdown#parlay" data-testid="parlay-entry" className="block rounded-2xl border border-[color:var(--gold)]/30 bg-[color:var(--gold)]/[0.06] px-4 py-3 active:opacity-80">
          <p className="text-[14px] font-bold text-white"><span className="web-only">Parlay</span><span className="native-only">Slip</span> Breakdown</p>
          <p className="text-[12px] leading-4 text-zinc-400">Real hit chance, fair multiplier, weakest leg.</p>
          <span className="mt-1 block text-[12px] font-semibold text-[color:var(--gold)]">Open →</span>
        </Link>
        <Link href="/breakdown#slate" data-testid="slate-entry" className="block rounded-2xl border border-[color:var(--gold)]/30 bg-[color:var(--gold)]/[0.06] px-4 py-3 active:opacity-80">
          <p className="text-[14px] font-bold text-white">Slate Breakdown</p>
          <p className="text-[12px] leading-4 text-zinc-400">Sharp leans, line moves, weather, injuries.</p>
          <span className="mt-1 block text-[12px] font-semibold text-[color:var(--gold)]">Open →</span>
        </Link>
      </section>
      <p className="mb-4 flex justify-end gap-4 text-[12px]"><Link href="/rich" className="font-semibold text-[color:var(--portal-green)]" data-testid="rich-entry">Rich&apos;s Picks →</Link><Link href="/record" className="font-semibold text-[color:var(--gold)]">Official record →</Link></p>
      <div className="mb-4">
        <PortalPickPanel pick={portal.pick} record={portal.record} tracked={portal.tracked} compact />
      </div>
      <div className="mb-4">
        <VipStrip />
      </div>
      <WatchTonight />
      <section className="mb-6">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-xs font-bold uppercase tracking-[0.22em] text-purple-200/80">Best</h2>
          <Link href="/best" className="text-[11px] font-semibold text-[color:var(--gold)]">All lists</Link>
        </div>
        <p className="mb-2 text-[11px] text-zinc-500">{BEST_NOTE}</p>
        <BestStrip
          fav={marketFavorites(slate.games)[0] ?? null}
          move={biggestMoves(slate.games)[0] ?? null}
          hot={hotTrends(trends.trends)[0] ?? null}
        />
      </section>
      <GamesBoard next={next} games={slate.games} fetchedAt={slate.fetchedAt} dayLabel={slate.dayLabel} missing={slate.missing} />
      <div className="mt-10 border-t border-purple-500/15 pt-2">
        <h2 className="text-xs font-bold uppercase tracking-[0.22em] text-purple-200/80">Props and sides</h2>
        <LineBoard initial={snap} initialStaleIds={staleIds} />
      </div>
    </>
  );
}
