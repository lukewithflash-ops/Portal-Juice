import type { Metadata } from "next";
import { Suspense } from "react";
import ShopEntry from "@/components/ShopEntry";
import AccountClient from "@/components/AccountClient";
import { DoNotBetSummary } from "@/components/DoNotBet";
import Link from "next/link";
import { referralsOn } from "@/lib/referralCore";

export const metadata: Metadata = { title: "Account", description: "Sign in to save your picks, notes and stats and sync them across devices. Your picks stay private." };

export default function AccountPage() {
  return (
    <>
    <DoNotBetSummary />
    <Suspense>
      <div className="mb-4"><ShopEntry /></div>
      {referralsOn() ? <p className="web-only mx-auto mb-4 max-w-md text-center text-[13px]"><Link href="/invite" className="font-semibold text-[color:var(--portal-green)]">Invite a friend, get a free week of VIP →</Link></p> : null}
      <AccountClient />
    </Suspense>
    </>
  );
}
