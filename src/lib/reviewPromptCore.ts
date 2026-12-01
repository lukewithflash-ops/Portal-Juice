/**
 * When to ask for an App Store rating. Apple rule 5.6.1: only the system prompt (SKStoreReviewController),
 * no custom "do you like us?" gate. iOS also caps it at 3 asks a year, so we ask rarely and only at a good moment.
 */
export const REVIEW_KEY = "pj-review-v1";
export const REVIEW_GAP_DAYS = 120;
export const REVIEW_VISITS = 3;

export type ReviewState = { visits: number; lastAsked: number; wins: number };
export type ReviewMoment = "visit" | "win";

export const emptyReview = (): ReviewState => ({ visits: 0, lastAsked: 0, wins: 0 });

export function parseReview(raw: string | null): ReviewState {
  try {
    const j = raw ? (JSON.parse(raw) as Partial<ReviewState>) : {};
    return { visits: Number(j.visits) || 0, lastAsked: Number(j.lastAsked) || 0, wins: Number(j.wins) || 0 };
  } catch {
    return emptyReview();
  }
}

export function shouldAskReview(s: ReviewState, moment: ReviewMoment, now: number): boolean {
  if (s.lastAsked && now - s.lastAsked < REVIEW_GAP_DAYS * 86400000) return false;
  // A win counts from the 2nd visit on (never someone's first session); otherwise wait for the 3rd visit.
  return moment === "win" ? s.visits >= 2 : s.visits >= REVIEW_VISITS;
}
