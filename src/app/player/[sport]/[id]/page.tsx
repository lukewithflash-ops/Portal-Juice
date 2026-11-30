import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PaperworkCard from "@/components/PaperworkCard";
import { loadPaperwork } from "@/lib/paperwork";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

type P = { params: Promise<{ sport: string; id: string }>; searchParams: Promise<{ game?: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { sport, id } = await params;
  const pw = /^\d+$/.test(id) ? await loadPaperwork(sport, id).catch(() => null) : null;
  const title = pw ? `${pw.name} · Portal Paperwork` : "Portal Paperwork";
  const description = pw ? `${pw.name}${pw.team ? ` (${pw.team})` : ""}: last 5 games, season averages, prop hit rates and matchup. Real ESPN data.` : "Player file: real ESPN data.";
  return { title, description, alternates: { canonical: `${SITE_URL}/player/${sport}/${id}` }, openGraph: { title, description, url: `${SITE_URL}/player/${sport}/${id}`, siteName: "Portal Juice", type: "profile" } };
}

export default async function PlayerPage({ params, searchParams }: P) {
  const [{ sport, id }, sp] = await Promise.all([params, searchParams]);
  const league = sport.toLowerCase();
  if (!/^\d+$/.test(id) || !/^[a-z0-9._-]{2,24}$/.test(league)) notFound();
  const game = sp.game && /^\d+$/.test(sp.game) ? sp.game : null;
  const pw = await loadPaperwork(league, id, game).catch(() => null);
  if (!pw) notFound();
  return (
    <div className="mx-auto max-w-lg px-1 pb-10 pt-2">
      <div className="pw-page rounded-3xl border border-purple-500/30 bg-[#0b0614]/80 p-4 shadow-[0_0_40px_rgba(192,38,255,.15)]">
        <PaperworkCard r={{ league, id, name: pw.name, gameId: game }} initial={pw} />
      </div>
    </div>
  );
}
