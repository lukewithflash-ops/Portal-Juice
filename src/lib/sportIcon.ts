/**
 * The ball / puck for a league, so a possession or at-bat mark never shows a football on a basketball,
 * hockey, baseball or soccer game. Pure.
 */
import { isSoccerLeague } from "@/lib/liveClock";

const ICONS: Record<string, string> = {
  nfl: "🏈",
  ncaaf: "🏈",
  nba: "🏀",
  wnba: "🏀",
  ncaam: "🏀",
  ncaaw: "🏀",
  nhl: "🏒",
  mlb: "⚾",
  atp: "🎾",
  wta: "🎾",
  ufc: "🥊",
  pfl: "🥊",
  "mma.pfl": "🥊",
  boxing: "🥊",
  rlcs: "🚀",
};

/** Possession / at-bat icon for the league. Soccer leagues get ⚽; unknown leagues a neutral dot. */
export function sportIcon(league: string | null | undefined): string {
  const lg = (league ?? "").toLowerCase();
  if (ICONS[lg]) return ICONS[lg];
  if (lg.startsWith("mma.")) return "🥊";
  if (lg && isSoccerLeague(lg)) return "⚽";
  return "●";
}

export const isFootballLeague = (league: string | null | undefined) => league === "nfl" || league === "ncaaf";
export const isHoopsLeague = (league: string | null | undefined) => league === "nba" || league === "wnba" || league === "ncaam" || league === "ncaaw";
