/** Per-leg game resolution: a prop belongs to its own player's game, never to a neighbouring leg's game. Pure. */
export type TeamGame = { league: string; id: string; state: "pre" | "in" | "post"; start: string; home: { id: string }; away: { id: string } };

/** True when the player's team is one of the two sides of this game. Unknown team ids pass (nothing to contradict). */
export function playsIn(g: { home: { id: string }; away: { id: string } }, teamId: string | null | undefined): boolean {
  return !teamId || g.home.id === teamId || g.away.id === teamId;
}

/**
 * The game to break a player's leg down against: live first, then the next one to start, then the most recent
 * final. Same league only (team ids repeat across leagues). Null when the team has no game in the window.
 */
export function pickTeamGame<T extends TeamGame>(games: T[], league: string, teamId: string, now = Date.now()): T | null {
  const mine = games.filter((g) => g.league === league && (g.home.id === teamId || g.away.id === teamId));
  if (!mine.length) return null;
  const t = (g: T) => Date.parse(g.start) || 0;
  const live = mine.filter((g) => g.state === "in").sort((a, b) => t(a) - t(b));
  if (live.length) return live[0];
  const next = mine.filter((g) => g.state === "pre").sort((a, b) => t(a) - t(b));
  if (next.length) return next[0];
  return mine.sort((a, b) => Math.abs(t(a) - now) - Math.abs(t(b) - now))[0];
}
