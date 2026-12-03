import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import LeadersList from "@/components/LeadersList";
import { LEADER_MIN, LEADER_NOTE } from "@/lib/leaderRank";
import { streakBoard } from "@/lib/dayStreak";
import { leaderAccounts, leadersEnabled, listLeaders } from "@/lib/leaders";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Leaders",
  description: "Opt-in logs ranked by hit rate and sample size. Past hits are not a pick.",
};

export default async function LeadersPage() {
  const enabled = leadersEnabled();
  let rows: Awaited<ReturnType<typeof listLeaders>> = [];
  let acct: string[] = [];
  const streaks = await streakBoard().catch(() => []);
  try {
    [rows, acct] = await Promise.all([listLeaders(), leaderAccounts()]);
  } catch {
    rows = [];
  }
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Leaders" sub={LEADER_NOTE} note={<>Hit rate, then sample size. {LEADER_MIN}+ graded lines, self-reported. Copy adds open lines to your Log. Nothing is placed.</>} />
      {streaks.length ? (
        <section className="panel mb-3 rounded-xl px-4 py-3" data-testid="streak-board" aria-label="Daily streaks">
          <h2 className="text-[11px] font-black uppercase tracking-[0.2em] text-purple-200">Daily streaks</h2>
          <ol className="mt-1.5 space-y-1 text-sm">
            {streaks.map((r, i) => (
              <li key={r.handle} className="flex justify-between"><span className="text-zinc-300">{i + 1}. @{r.handle}</span><span className="tabular font-black text-white">📅 {r.count}</span></li>
            ))}
          </ol>
          <p className="mt-1.5 text-[10px] text-zinc-500">Days in a row opening Portal Juice signed in. Shows accounts with a public handle.</p>
        </section>
      ) : null}
      {!enabled ? (
        <p className="panel rounded-xl px-4 py-4 text-sm text-zinc-400">Leaders open when the store is connected.</p>
      ) : rows.length === 0 ? (
        <p className="panel rounded-xl px-4 py-4 text-sm text-zinc-400">
          No one has published {LEADER_MIN}+ graded lines yet. Publish yours from the Log.
        </p>
      ) : (
        <LeadersList rows={rows} accounts={acct} />
      )}
    </div>
  );
}
