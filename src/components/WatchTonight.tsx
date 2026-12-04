import Link from "next/link";
import { MilestoneRow } from "@/components/MilestoneList";
import { loadMilestones } from "@/lib/milestones";
import { sportsDate } from "@/lib/slate";

/** Compact "Watch tonight" strip for /lines: the top few milestone and streak items for games not yet final. */
export default async function WatchTonight() {
  const day = sportsDate();
  const d = await loadMilestones(day).catch(() => null);
  const items = (d?.items ?? []).filter((x) => x.state !== "post").slice(0, 6);
  if (!items.length) return null;
  return (
    <section className="mb-6" data-testid="watch-tonight" aria-label="Watch tonight">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-xs font-bold uppercase tracking-[0.22em] text-purple-200/80">Watch tonight</h2>
        <Link href="/milestones" className="text-[11px] font-semibold text-[color:var(--gold)]">All streaks & milestones</Link>
      </div>
      <ul className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 [&>li]:w-[17rem] [&>li]:shrink-0 [&>li]:snap-start">
        {items.map((it) => (
          <MilestoneRow key={it.key} it={it} day={day} />
        ))}
      </ul>
    </section>
  );
}
