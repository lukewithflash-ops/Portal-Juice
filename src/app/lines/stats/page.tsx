import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import MyStatsClient from "@/components/MyStatsClient";
import { DoNotBetPanel } from "@/components/DoNotBet";

export const metadata: Metadata = { title: "My stats", description: "Your record from the Log: wins, losses, pushes, units and ROI from the odds and stake you logged." };

export default function MyStatsPage() {
  return (
    <>
      <PageHeader title="Stats" sub="Wins, losses, pushes, units and ROI. Yours only." />
      <MyStatsClient />
      <DoNotBetPanel />
    </>
  );
}
