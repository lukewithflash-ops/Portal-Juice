import type { Metadata } from "next";
import MoreClient from "@/components/MoreClient";
import { isNativeRequest } from "@/lib/nativeServer";

export const metadata: Metadata = { title: "More", description: "Your account, favorite team, quests, Wrapped, widget and Ask Portal AI." };

export default async function MorePage() {
  const native = await isNativeRequest();
  return <MoreClient coins={process.env.PJ_COINS === "1" && !native} native={native} />;
}
