import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import OddsCalcClient from "@/components/OddsCalcClient";
import { isNativeRequest } from "@/lib/nativeServer";

export const metadata: Metadata = {
  title: "Odds calculator",
  description: "Implied probability, profit if it hits, and parlay math for American odds. No-vig on a two-way price.",
};

export default async function Page() {
  const native = await isNativeRequest();
  return (
    <>
      <PageHeader title={native ? "Odds converter" : "Odds calculator"} sub={native ? "Odds to implied chance, and no-vig on a two-way price." : "Implied chance, profit if it hits, no-vig and parlays."} />
      <OddsCalcClient />
    </>
  );
}
