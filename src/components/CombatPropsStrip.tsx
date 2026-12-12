import "server-only";
import Link from "next/link";
import { getSportSlate } from "@/lib/sportsFetch";
import { sportIcon } from "@/lib/sportIcon";

/** Props tab: jump straight to UFC, Boxing and RLCS fight/series props (method, distance, rounds, games). Web only. */
export default async function CombatPropsStrip() {
  const ids = ["ufc", "boxing", "rlcs"];
  const slates = await Promise.all(ids.map((id) => getSportSlate(id).catch(() => null)));
  const rows = slates.flatMap((s) => (s ? s.matches.filter((m) => m.state !== "post").slice(0, 3).map((m) => ({ lg: s.league, m })) : []));
  if (!rows.length) return null;
  return (
    <section className="web-only mb-4" data-testid="combat-props">
      <h2 className="mb-2 text-[11px] font-black uppercase tracking-[0.2em] text-purple-200/80">UFC · Boxing · RLCS props</h2>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {rows.map(({ lg, m }) => (
          <Link key={lg.id + m.id} href={"/sports/" + lg.id + "/" + m.id} className="press shrink-0 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
            <span className="block text-[10px] font-black uppercase tracking-wider text-zinc-400">{sportIcon(lg.id)} {lg.label}{m.state === "in" ? " · Live" : ""}</span>
            <span className="block whitespace-nowrap text-[13px] font-bold text-white">{m.away.short} vs {m.home.short}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
