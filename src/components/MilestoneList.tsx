import Link from "next/link";
import ShareImageButton from "@/components/ShareImageButton";
import { gameRoute } from "@/lib/gameRoute";
import { ptDayTime } from "@/lib/time";
import type { MsItem } from "@/lib/milestonesCore";

const TAG: Record<MsItem["kind"], string> = { rank: "All-time", milestone: "Milestone", streak: "Streak", team: "Team" };
const TONE: Record<MsItem["kind"], string> = { rank: "text-[color:var(--gold)]", milestone: "text-[color:var(--portal-green)]", streak: "text-fuchsia-300", team: "text-purple-200" };

export function MilestoneRow({ it, day }: { it: MsItem; day: string }) {
  return (
    <li className="foil-tile rounded-2xl p-3" data-testid="ms-item">
      <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase tracking-[0.18em]">
        <span className={TONE[it.kind]}>{TAG[it.kind]} · {it.league.toUpperCase()}</span>
        <span className="text-zinc-500">{it.state === "in" ? "Live now" : ptDayTime(it.start)}</span>
      </div>
      <div className="mt-1 text-[15px] font-bold text-white">{it.player ?? it.team} <span className="text-[12px] font-semibold text-zinc-400">{it.player ? `${it.team} vs ${it.opp}` : `vs ${it.opp}`}</span></div>
      <div className="big-num mt-0.5 text-[17px] font-black leading-snug text-[color:var(--flat)]">{it.headline}</div>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-zinc-500">
        <span>
          {it.target !== null ? `Now ${it.current.toLocaleString("en-US")} ${it.unit}${it.perGame ? ` · ${it.perGame.toFixed(1)}/game` : ""}` : "Through the last game played"} ·{" "}
          <a href={it.source.split(" · ")[0]} target="_blank" rel="noreferrer" className="underline decoration-dotted">Source</a> · <Link href={gameRoute(it.league, it.gameId)} className="underline decoration-dotted">Game</Link>
        </span>
        <ShareImageButton img={`type=ms&day=${day}&key=${encodeURIComponent(it.key)}`} path="/milestones" label="Share" title="Watch tonight" />
      </div>
    </li>
  );
}

export default function MilestoneList({ items, day }: { items: MsItem[]; day: string }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {items.map((it) => (
        <MilestoneRow key={it.key} it={it} day={day} />
      ))}
    </ul>
  );
}
