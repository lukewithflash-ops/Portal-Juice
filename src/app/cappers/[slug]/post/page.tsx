import { notFound } from "next/navigation";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import CapperPostForm from "@/components/CapperPostForm";
import { currentUser } from "@/lib/auth";
import { capperBySlug } from "@/lib/capper";
import { capperGames } from "@/lib/capperGames";
import { getSlate, getSlateFor } from "@/lib/espn";

export const dynamic = "force-dynamic";
export const metadata = { title: "Post a pick", robots: { index: false } };

export default async function CapperPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const c = capperBySlug((await params).slug);
  const u = await currentUser().catch(() => null);
  if (!c || u?.id !== c.uid) notFound();
  const games = await capperGames(getSlate, getSlateFor);
  return (
    <>
      <PageHeader title="Post a pick" sub={`${c.title}. Locks at game start.`} right={<Link href={`/cappers/${c.slug}`} className="text-[12px] font-bold text-[color:var(--gold)]">Record →</Link>} />
      <CapperPostForm games={games} slug={c.slug} />
    </>
  );
}
