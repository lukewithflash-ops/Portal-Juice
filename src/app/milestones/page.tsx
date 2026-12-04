import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import MilestoneList from "@/components/MilestoneList";
import { loadMilestones } from "@/lib/milestones";
import { sportsDate } from "@/lib/slate";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Streaks & milestones",
  description: "Players close to career and all-time milestones, active streaks and team runs for today's games. Real totals from ESPN and Sports-Reference.",
};

const LG: [string, string][] = [["nba", "NBA"], ["nhl", "NHL"], ["nfl", "NFL"], ["mlb", "MLB"]];

export default async function MilestonesPage() {
  const day = sportsDate();
  const d = await loadMilestones(day).catch(() => null);
  const items = (d?.items ?? []).filter((x) => x.state !== "post");
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Streaks & milestones"
        sub="Who is one game from a number tonight, and who is on a run."
        note={<>Career totals and game logs from ESPN, all-time lists from Sports-Reference (snapshot {d?.listsAt ?? "—"}, active players use today&apos;s totals). &quot;Close&quot; means within about one typical game. Not a pick.{d ? ` Updated ${new Date(d.builtAt).toLocaleTimeString("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", minute: "2-digit" })} PT.` : ""}</>}
      />
      {!items.length ? (
        <p className="panel rounded-xl px-4 py-4 text-sm text-zinc-400">{d ? "Nothing close today." : "Today's watch list builds before the first game."}</p>
      ) : (
        LG.map(([id, label]) => {
          const xs = items.filter((x) => x.league === id);
          return xs.length ? (
            <section key={id} className="mb-5" aria-label={label}>
              <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.22em] text-purple-200/80">{label}</h2>
              <MilestoneList items={xs} day={day} />
            </section>
          ) : null;
        })
      )}
    </div>
  );
}
