import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import CheatSheetClient from "@/components/CheatSheetClient";

export const metadata: Metadata = {
  title: "Bettor's Cheat Sheet",
  description: "Every game on the slate in one scannable VIP look: lines, no-vig, form, rest, injuries, defense ranks and key-player matchups. Real ESPN numbers only.",
};

export default function Page() {
  return (
    <>
      <PageHeader title="Cheat sheet" sub="Every game, the facts that matter. VIP." />
      <CheatSheetClient />
    </>
  );
}
