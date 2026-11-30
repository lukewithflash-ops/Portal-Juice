import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import { CapperBoard } from "@/components/CapperBoard";
import CapperShare from "@/components/CapperShare";
import { canDelete, capperBySlug, capperTally } from "@/lib/capper";
import { capperPicks } from "@/lib/capperStore";
import { currentUser } from "@/lib/auth";
import { vipState } from "@/lib/vipAccess";
import { formatUnits } from "@/lib/officialRecord";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const c = capperBySlug((await params).slug);
  if (!c) return { title: "Not found" };
  const t = capperTally(await capperPicks(c.slug).catch(() => []));
  const rec = `${t.w}-${t.l}-${t.p}${t.n ? ` · ${formatUnits(t.units)}u` : ""}`;
  const url = `${SITE_URL}/cappers/${c.slug}`;
  const description = `${c.title} by ${c.name}: ${rec}. Every pick timestamped before the game and graded on the final. Not the official Portal Juice record. Not a guarantee.`;
  return {
    title: c.title,
    description,
    alternates: { canonical: url },
    openGraph: { title: `${c.title} · Portal Juice`, description, url, siteName: "Portal Juice", type: "website" },
    twitter: { title: `${c.title} · Portal Juice`, description },
  };
}

export default async function CapperPage({ params }: P) {
  const c = capperBySlug((await params).slug);
  if (!c) notFound();
  const [picks, me] = await Promise.all([capperPicks(c.slug), currentUser().catch(() => null)]);
  const mine = me?.id === c.uid;
  const vip = mine || ((await vipState(me).catch(() => null))?.vip ?? false);
  // eslint-disable-next-line react-hooks/purity -- request-time delete window
  const now = Date.now();
  const deletable = mine ? picks.filter((p) => canDelete(p, now)).map((p) => p.id) : [];
  return (
    <>
      <PageHeader
        title={c.title}
        sub={`${c.name}'s personal picks. Posted before the game, graded on the final, never edited.`}
        note="Separate from the official Portal Juice record. Not a guarantee. 21+. 1-800-GAMBLER."
        right={<CapperShare url={`${SITE_URL}${c.short}`} title={`${c.title} on Portal Juice`} />}
      />
      {mine ? (
        <Link href={`/cappers/${c.slug}/post`} className="mb-4 block w-full rounded-xl bg-[color:var(--gold)] py-3 text-center text-sm font-black text-black" data-testid="capper-post-link">+ Post a pick</Link>
      ) : null}
      <CapperBoard picks={picks} deletable={deletable} maskVip={!vip} />
      <p className="mt-6 text-center text-[12px] text-zinc-500">
        Looking for the house picks? <Link href="/record" className="font-semibold text-[color:var(--gold)]">Official record →</Link>
      </p>
    </>
  );
}
