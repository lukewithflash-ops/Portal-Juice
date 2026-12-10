import type { Metadata } from "next";
import { Suspense } from "react";
import PageHeader from "@/components/PageHeader";
import SlateBreakdown from "@/components/SlateBreakdown";
import ParlayBreakdownClient from "@/components/ParlayBreakdownClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Slate Breakdown",
  description: "Today's sharp leans, biggest line moves, weather games and key injuries, plus a parlay tool for the real hit chance and the fair multiplier.",
};

export default function Page() {
  return (
    <>
      <PageHeader title="Breakdown" sub="Today's slate by the numbers, and your slip." />
      <nav aria-label="On this page" className="mb-4 flex gap-2 text-[13px] font-semibold" data-testid="breakdown-jump">
        <a href="#slate" className="rounded-full border border-[color:var(--gold)]/50 px-3 py-1.5 text-[color:var(--gold)]">Slate Breakdown</a>
        <a href="#parlay" className="rounded-full border border-[color:var(--gold)]/50 px-3 py-1.5 text-[color:var(--gold)]"><span className="web-only">Parlay</span><span className="native-only">Slip</span> Breakdown</a>
      </nav>
      <div id="slate" className="scroll-mt-28">
        <Suspense fallback={<div className="skel mb-4 h-48 rounded-2xl" />}>
          <SlateBreakdown standalone />
        </Suspense>
      </div>
      <div id="parlay" className="scroll-mt-28" data-testid="parlay-section">
        <h2 className="mb-2 text-[13px] font-black uppercase tracking-[0.2em] text-[color:var(--gold)]"><span className="web-only">Parlay</span><span className="native-only">Slip</span> Breakdown</h2>
        <ParlayBreakdownClient />
      </div>
    </>
  );
}
