/** Shared cheat-sheet types and league tabs. Safe for client and server. */
import type { SideId } from "@/lib/cheatSheetFormat";

export const SHEET_LEAGUES = [
  { id: "nfl", label: "NFL" },
  { id: "nba", label: "NBA" },
  { id: "nhl", label: "NHL" },
  { id: "ncaaf", label: "NCAAF" },
  { id: "ncaam", label: "NCAAB" },
  { id: "mlb", label: "MLB" },
  { id: "wnba", label: "WNBA" },
] as const;

import type { WhyLeanView } from "@/lib/whyLean";

export type SheetLeagueId = (typeof SHEET_LEAGUES)[number]["id"];

export function sheetLeague(id: string): (typeof SHEET_LEAGUES)[number] | null {
  return SHEET_LEAGUES.find((l) => l.id === id.toLowerCase()) ?? null;
}

export type SheetStat = {
  key: string;
  label: string;
  home: string;
  away: string;
  edge: SideId | null;
};

export type SheetPlayer = {
  name: string;
  team: SideId;
  teamAbbr: string;
  category: string;
  season: string;
  last5: string;
  injury: string;
  angle: string;
};

export type SheetStarter = {
  name: string;
  hand: string;
  era: string;
  whip: string;
  record: string;
  recent: string;
};

export type SheetSide = {
  id: string;
  abbr: string;
  name: string;
  logo: string | null;
  record: string;
  form: string;
  homeSplit: string;
  roadSplit: string;
  rest: string;
  ats: string;
  ou: string;
  injuries: { name: string; status: string }[];
};

export type SheetRow = {
  league: string;
  id: string;
  start: string;
  state: "pre" | "in" | "post";
  label: string;
  href: string;
  series: string;
  spread: string;
  spreadMove: string;
  total: string;
  totalMove: string;
  homeMl: string;
  awayMl: string;
  noVigHome: string;
  noVigAway: string;
  edge: string;
  edgeFlag: boolean;
  home: SheetSide;
  away: SheetSide;
  defense: SheetStat[];
  players: SheetPlayer[];
  starters: { home: SheetStarter | null; away: SheetStarter | null } | null;
  whyLean: WhyLeanView | null;
};

export type SheetPayload = {
  league: string;
  label: string;
  updated: string;
  games: SheetRow[];
};

export type SheetTeaser = {
  league: string;
  label: string;
  updated: string;
  locked: true;
  games: { id: string; start: string; label: string; href: string; state: string }[];
};

export function isSheetTeaser(v: SheetPayload | SheetTeaser): v is SheetTeaser {
  return "locked" in v && v.locked === true;
}
