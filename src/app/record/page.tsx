import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import { isNativeRequest } from "@/lib/nativeServer";
import { OfficialRecordBoard } from "@/components/OfficialRecordBoard";
import BestPropsOfDay from "@/components/BestPropsOfDay";
import { loadOfficialBoard } from "@/lib/officialRecordStore";
import { formatRecord, formatUnits, OFFICIAL_NOTE } from "@/lib/officialRecord";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function generateMetadata(): Promise<Metadata> {
  const board = await loadOfficialBoard().catch(() => null);
  const t = board?.overall;
  const rec = t && t.n ? formatRecord(t) : "No graded picks yet";
  const units = t && t.n ? ` · ${formatUnits(t.units)} units` : "";
  const title = "Official record";
  const description = `Portal Juice official record: ${rec}${units}. Every official pick, including losses. Not a guarantee.`;
  return {
    title,
    description,
    alternates: { canonical: `${SITE_URL}/record` },
    openGraph: { title: `${title} · Portal Juice`, description, url: `${SITE_URL}/record`, siteName: "Portal Juice", type: "website" },
    twitter: { title: `${title} · Portal Juice`, description },
  };
}

export default async function RecordPage({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const [board, sp, native] = await Promise.all([loadOfficialBoard(), searchParams, isNativeRequest()]);
  return (
    <>
      <PageHeader title="Official record" sub={native ? "Every official pick is listed, including losses. VIP picks appear after kickoff. Not a guarantee." : OFFICIAL_NOTE} />
      <BestPropsOfDay />
      <OfficialRecordBoard board={board} limit={sp.all ? undefined : 40} />
      <p className="mt-6 text-center text-[12px] text-zinc-500">
        Also on <Link href="/lines" className="font-semibold text-[color:var(--gold)]">Lines</Link> and <Link href="/vip" className="font-semibold text-[color:var(--gold)]">VIP</Link>.
      </p>
    </>
  );
}
