/** Open Portal Paperwork for a player from anywhere. The host sheet listens; with no host yet, go to the page. */
export type PaperworkRef = { league: string; id?: string | null; name: string; team?: string | null; gameId?: string | null };

declare global {
  interface Window {
    __pjPaperwork?: boolean;
  }
}

export function paperworkHref(r: PaperworkRef): string | null {
  if (r.id && /^\d+$/.test(r.id)) return `/player/${encodeURIComponent(r.league)}/${r.id}${r.gameId ? `?game=${r.gameId}` : ""}`;
  return null;
}

export function openPaperwork(r: PaperworkRef) {
  if (typeof window === "undefined") return;
  if (window.__pjPaperwork) {
    window.dispatchEvent(new CustomEvent<PaperworkRef>("pj:paperwork", { detail: r }));
    return;
  }
  const href = paperworkHref(r);
  if (href) window.location.assign(href);
}

/** ESPN headshot URLs carry the athlete id (…/players/full/1966.png). */
export function idFromHeadshot(url: string | null | undefined): string | null {
  const m = /\/players\/full\/(\d+)\.png/.exec(url ?? "");
  return m ? m[1] : null;
}
