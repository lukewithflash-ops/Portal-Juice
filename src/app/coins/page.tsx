import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import CoinsClient from "@/components/CoinsClient";
import { isNativeRequest } from "@/lib/nativeServer";

export const metadata: Metadata = { title: "Coins & Style", description: "Earn coins from challenges and style your profile, home and chat." };
export const dynamic = "force-dynamic";

export default async function Page() {
  // iOS app: no coins, boxes or shop (App Review 2.3.6). The web keeps them.
  if (process.env.PJ_COINS !== "1" || (await isNativeRequest())) notFound();
  return (
    <>
      <PageHeader title="Coins & Style" sub="Earn coins in the app. Style your home, avatar and chat." />
      <CoinsClient />
    </>
  );
}
