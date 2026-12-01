import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { referralStatus } from "@/lib/referral";
import { referralsOn } from "@/lib/referralCore";

export const dynamic = "force-dynamic";

/** Your invite link and how many invites have paid out. Off (404) until PJ_REFERRALS=1. */
export async function GET() {
  if (!referralsOn()) return NextResponse.json({ error: "Not open yet." }, { status: 404 });
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  return NextResponse.json(await referralStatus(u), { headers: { "cache-control": "private, no-store" } });
}
