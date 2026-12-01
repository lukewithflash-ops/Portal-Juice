/**
 * Invite a friend, get a free week of VIP.
 * App Store 3.1.1: this is a promo credit for the person who invites. It never unlocks anything for the new
 * user, never replaces an in-app purchase, and the invite UI is hidden inside the iOS app (.web-only).
 */
export const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
export const REF_LEN = 8;
export const REF_DAYS = 7;
/** Most invites that can ever pay out per account. */
export const REF_MAX_CREDITS = 12;
/** A referred account must be this new to count as a sign-up. */
export const REF_NEW_DAYS = 14;

export function referralsOn(): boolean {
  return process.env.PJ_REFERRALS === "1";
}

export function normalizeCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const c = raw.trim().toUpperCase().replace(/[\s-]/g, "");
  if (c.length !== REF_LEN) return null;
  for (const ch of c) if (!REF_ALPHABET.includes(ch)) return null;
  return c;
}

export function makeCode(rand: (n: number) => number): string {
  let s = "";
  for (let i = 0; i < REF_LEN; i++) s += REF_ALPHABET[rand(REF_ALPHABET.length)];
  return s;
}

export type ClaimUser = { id: string; providers: string[]; createdAt: string };

/** A real sign-up: a verified email / Google / Apple login (not an anonymous device account), made recently. */
export function claimProblem(u: ClaimUser, referrerId: string | null, now = Date.now()): string | null {
  if (!referrerId) return "That invite code isn't valid.";
  if (referrerId === u.id) return "You can't use your own invite.";
  if (!u.providers.some((p) => p !== "device")) return "Sign in with email, Google or Apple first.";
  const age = now - Date.parse(u.createdAt);
  if (!Number.isFinite(age) || age > REF_NEW_DAYS * 86400000) return "Invites only count for new accounts.";
  return null;
}

export function inviteLink(site: string, code: string): string {
  return `${site.replace(/\/$/, "")}/r/${code}`;
}
