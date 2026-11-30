"use client";

import { openPaperwork, type PaperworkRef } from "@/lib/paperworkOpen";
import { haptic } from "@/lib/native";

/**
 * A tappable player name that opens Portal Paperwork. A span with button semantics, so it is safe
 * inside rows that are already links or buttons (the tap never reaches the row).
 */
export default function PlayerName({ league, id, name, team, gameId, className, children }: PaperworkRef & { className?: string; children?: React.ReactNode }) {
  const open = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
    haptic("light");
    openPaperwork({ league, id, name, team, gameId });
  };
  return (
    <span
      role="button"
      tabIndex={0}
      data-testid="player-name"
      aria-label={`${name}: open Portal Paperwork`}
      onClick={open}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && open(e)}
      className={`pw-name cursor-pointer ${className ?? ""}`}
    >
      {children ?? name}
    </span>
  );
}
