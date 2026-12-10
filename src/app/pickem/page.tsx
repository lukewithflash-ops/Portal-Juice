import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import { isNativeRequest } from "@/lib/nativeServer";
import PickemClient from "@/components/PickemClient";

export const metadata: Metadata = { title: "Game Day Pick-em", description: "Pick today's winners with friends. Bragging rights and coins. No money." };

export default async function PickemPage() {
  // iOS app: no Pick-em (App Review 2.3.6). The web keeps it.
  if (await isNativeRequest()) notFound();
  return (
    <>
      <PageHeader title="Game Day Pick-em" sub="Pick winners before tip-off. Leaderboard resets daily, weekly totals roll up." note="Free to play. Bragging rights and cosmetic coins only. No money, no wagering." />
      <PickemClient />
    </>
  );
}
