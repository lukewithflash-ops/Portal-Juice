import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { loadOfficialBoard } from "@/lib/officialRecordStore";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Portal Juice's overall player-prop hit rate: every official prop, graded from the real final box score. Nothing invented. */
const tally = unstable_cache(
  async () => {
    const b = await loadOfficialBoard();
    const t = b.props;
    return { hits: t.w, misses: t.l, pushes: t.p, graded: t.w + t.l, rate: t.w + t.l > 0 ? t.w / (t.w + t.l) : null };
  },
  ["pj-proprecord"],
  { revalidate: 900 }
);

export async function GET() {
  const t = await tally().catch(() => null);
  return NextResponse.json(t ?? { hits: 0, misses: 0, pushes: 0, graded: 0, rate: null, error: true }, { headers: { "cache-control": "public, max-age=300, s-maxage=900, stale-while-revalidate=3600" } });
}
