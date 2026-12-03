import { NextResponse } from "next/server";
import { currentUser, sameOrigin } from "@/lib/auth";
import { myStreak, touchStreak } from "@/lib/dayStreak";

export const dynamic = "force-dynamic";

/** GET: your streak. POST: check in for today (the app calls it once per open when signed in). */
export async function GET() {
  const u = await currentUser();
  if (!u) return NextResponse.json({ count: 0, best: 0, signedIn: false });
  return NextResponse.json({ ...(await myStreak(u.id)), signedIn: true }, { headers: { "cache-control": "private, no-store" } });
}
export async function POST(req: Request) {
  if (!(await sameOrigin(req))) return NextResponse.json({ error: "Bad origin." }, { status: 403 });
  const u = await currentUser();
  if (!u) return NextResponse.json({ count: 0, best: 0, signedIn: false });
  return NextResponse.json({ ...(await touchStreak(u.id)), signedIn: true }, { headers: { "cache-control": "private, no-store" } });
}
