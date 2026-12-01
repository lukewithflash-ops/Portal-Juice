import "server-only";
import { randomInt } from "node:crypto";
import { redis } from "@/lib/chat";
import { getUser, SITE, type User } from "@/lib/auth";
import { getPromoUntil, grantPromoDays } from "@/lib/vipAccess";
import { claimProblem, inviteLink, makeCode, normalizeCode, REF_DAYS, REF_MAX_CREDITS } from "@/lib/referralCore";

const K = {
  code: (c: string) => `pj:ref:code:${c}`,
  of: (u: string) => `pj:ref:of:${u}`,
  claimed: (u: string) => `pj:ref:claimed:${u}`,
  credits: (u: string) => `pj:ref:credits:${u}`,
  invited: (u: string) => `pj:ref:invited:${u}`,
};

/** The account's invite code, made on first ask. */
export async function ensureCode(uid: string): Promise<string> {
  const have = (await redis(["GET", K.of(uid)])) as string | null;
  if (have) return have;
  for (let i = 0; i < 6; i++) {
    const c = makeCode((n) => randomInt(0, n));
    if ((await redis(["SET", K.code(c), uid, "NX"])) === "OK") {
      if ((await redis(["SET", K.of(uid), c, "NX"])) === "OK") return c;
      await redis(["DEL", K.code(c)]);
      return ((await redis(["GET", K.of(uid)])) as string | null) ?? c;
    }
  }
  throw new Error("code");
}

export type ReferralStatus = { code: string; link: string; credits: number; max: number; days: number; promoUntil: string | null };

export async function referralStatus(u: User): Promise<ReferralStatus> {
  const code = await ensureCode(u.id);
  const [credits, promoUntil] = await Promise.all([redis(["GET", K.credits(u.id)]), getPromoUntil(u.id)]);
  return { code, link: inviteLink(SITE, code), credits: Number(credits) || 0, max: REF_MAX_CREDITS, days: REF_DAYS, promoUntil };
}

export type ClaimResult = { ok: true; credited: boolean } | { ok: false; error: string };

/**
 * The new account used someone's invite. Pays the inviter one promo week, once per new account (SET NX),
 * up to REF_MAX_CREDITS per inviter. The new account gets nothing.
 */
export async function claimReferral(u: User, rawCode: unknown): Promise<ClaimResult> {
  const code = normalizeCode(rawCode);
  if (!code) return { ok: false, error: "That invite code isn't valid." };
  const referrerId = ((await redis(["GET", K.code(code)])) as string | null) ?? null;
  const bad = claimProblem(u, referrerId, Date.now());
  if (bad) return { ok: false, error: bad };
  if (!(await getUser(referrerId!))) return { ok: false, error: "That invite code isn't valid." };
  if ((await redis(["SET", K.claimed(u.id), referrerId!, "NX"])) !== "OK") return { ok: false, error: "You already used an invite." };
  const n = Number(await redis(["INCR", K.credits(referrerId!)]));
  if (n > REF_MAX_CREDITS) {
    await redis(["DECR", K.credits(referrerId!)]);
    return { ok: true, credited: false };
  }
  await redis(["SADD", K.invited(referrerId!), u.id]);
  await grantPromoDays(referrerId!, REF_DAYS, `referral:${u.id}`);
  return { ok: true, credited: true };
}

/** Account deleted: remove its invite code, invite counters and claim record. Promo credit goes with dropVip. */
export async function dropReferral(uid: string): Promise<void> {
  const code = (await redis(["GET", K.of(uid)])) as string | null;
  if (code) await redis(["DEL", K.code(code)]);
  await redis(["DEL", K.of(uid), K.credits(uid), K.invited(uid), K.claimed(uid)]);
}
