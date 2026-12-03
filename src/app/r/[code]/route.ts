import { NextResponse } from "next/server";
import { normalizeCode, referralsOn } from "@/lib/referralCore";

export const dynamic = "force-dynamic";

/** Invite link. Remembers the code for 30 days, then sends them to the invite page. Off: just the home page. */
export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const code = normalizeCode((await ctx.params).code);
  const origin = new URL(req.url).origin;
  if (!referralsOn() || !code) return NextResponse.redirect(`${origin}/`, 307);
  // Optional ?next=<path> sends the visitor to the shared page (a pick, a game or the daily pick) instead of the invite page. Same-site paths only.
  const next = new URL(req.url).searchParams.get("next") ?? "";
  const dest = /^\/(p\/[A-Za-z0-9_-]{6,16}|daily|games\/[a-z0-9.\-]+\/\d+)$/i.test(next) ? next : `/invite?ref=${code}`;
  const res = NextResponse.redirect(`${origin}${dest}`, 307);
  res.cookies.set("pj_ref", code, { path: "/", maxAge: 30 * 86400, sameSite: "lax", secure: true, httpOnly: false });
  return res;
}
