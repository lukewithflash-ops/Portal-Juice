import { NextResponse } from "next/server";
import { clientIp, currentUser, rateOk, sameOrigin } from "@/lib/auth";
import { claimReferral } from "@/lib/referral";
import { referralsOn } from "@/lib/referralCore";

export const dynamic = "force-dynamic";

/** The signed-in new account used an invite code. Credits the inviter; gives this account nothing. */
export async function POST(req: Request) {
  if (!referralsOn()) return NextResponse.json({ error: "Not open yet." }, { status: 404 });
  if (!(await sameOrigin(req))) return NextResponse.json({ error: "Bad origin." }, { status: 403 });
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (!(await rateOk(`pj:ref:claim:${await clientIp()}`, 10, 86400)) || !(await rateOk(`pj:ref:claimu:${u.id}`, 10, 3600))) return NextResponse.json({ error: "Try again later." }, { status: 429 });
  const body = (await req.json().catch(() => ({}))) as { code?: unknown };
  const r = await claimReferral(u, body.code);
  return NextResponse.json(r, { status: r.ok ? 200 : 400, headers: { "cache-control": "private, no-store" } });
}
