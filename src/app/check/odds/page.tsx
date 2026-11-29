import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import OddsCalcClient from "@/components/OddsCalcClient";

export const metadata: Metadata = {
  title: "Odds calculator",
  description: "Implied probability, profit if it hits, and parlay math for American odds. No-vig on a two-way price.",
};

export default function Page() {
  return (
    <>
      <PageHeader title="Odds calculator" sub="Implied chance, profit if it hits, no-vig and parlays." />
      <OddsCalcClient />
    </>
  );
}
