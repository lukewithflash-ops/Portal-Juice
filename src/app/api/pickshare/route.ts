import { NextResponse } from "next/server";
import { currentUser, sameOrigin } from "@/lib/auth";
import { createShare, removeShare } from "@/lib/pickShare";
import { SITE } from "@/lib/auth";
import { ensureCode } from "@/lib/referral";
import { referralsOn } from "@/lib/referralCore";

export const dynamic = "force-dynamic";

/** POST {pickId} -> {url}. Owner-only: the pick must be in this account's synced log. DELETE {id} turns a link off. */
export async function POST(req: Request) {
  if (!(await sameOrigin(req))) return NextResponse.json({ error: "Bad origin." }, { status: 403 });
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Sign in to share a pick link." }, { status: 401 });
  const { pickId } = (await req.json().catch(() => ({}))) as { pickId?: string };
  if (typeof pickId !== "string") return NextResponse.json({ error: "Bad pick." }, { status: 400 });
  const id = await createShare(u.id, pickId).catch(() => null);
  if (!id) return NextResponse.json({ error: "That pick hasn’t synced yet. Try again in a few seconds." }, { status: 404 });
  // With referrals on, the link carries this account's invite code (/r/<code>?next=/p/<id> remembers it, then lands on the pick).
  let url = `${SITE}/p/${id}`;
  if (referralsOn()) {
    const code = await ensureCode(u.id).catch(() => null);
    if (code) url = `${SITE}/r/${code}?next=${encodeURIComponent(`/p/${id}`)}`;
  }
  return NextResponse.json({ id, url, page: `${SITE}/p/${id}` });
}

export async function DELETE(req: Request) {
  if (!(await sameOrigin(req))) return NextResponse.json({ error: "Bad origin." }, { status: 403 });
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  const ok = typeof id === "string" && (await removeShare(u.id, id).catch(() => false));
  return NextResponse.json({ ok });
}
