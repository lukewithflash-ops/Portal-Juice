"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

/* Non-critical app chrome: loaded after first paint so pages show and respond sooner. */
const GiftNotePopup = dynamic(() => import("@/components/GiftNotePopup"), { ssr: false });
const LaunchWelcome = dynamic(() => import("@/components/LaunchWelcome"), { ssr: false });
const AutoGrade = dynamic(() => import("@/components/AutoGrade").then((m) => m.AutoGrade), { ssr: false });
const QuestAgent = dynamic(() => import("@/components/Quests").then((m) => m.QuestAgent), { ssr: false });
const SweatWatch = dynamic(() => import("@/components/SweatMode"), { ssr: false });
const InstallCapture = dynamic(() => import("@/components/InstallCapture"), { ssr: false });
const DeployWatch = dynamic(() => import("@/components/DeployWatch"), { ssr: false });
const OpenBeacon = dynamic(() => import("@/components/OpenBeacon"), { ssr: false });
const PaperworkHost = dynamic(() => import("@/components/PaperworkHost"), { ssr: false });
const WinBurst = dynamic(() => import("@/components/WinBurst"), { ssr: false });
const ReferralClaim = dynamic(() => import("@/components/ReferralClaim"), { ssr: false });
const ReviewPrompt = dynamic(() => import("@/components/ReviewPrompt"), { ssr: false });
const NativeOffline = dynamic(() => import("@/components/NativeOffline"), { ssr: false });

export default function LazyChrome() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => setOn(true), { timeout: 1500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = setTimeout(() => setOn(true), 700);
    return () => clearTimeout(t);
  }, []);
  if (!on) return null;
  return (
    <>
      <InstallCapture />
      <DeployWatch />
      <OpenBeacon />
      <GiftNotePopup />
      <LaunchWelcome />
      <AutoGrade />
      <SweatWatch />
      <QuestAgent />
      <NativeOffline />
      <WinBurst />
      <ReferralClaim />
      <ReviewPrompt />
      <PaperworkHost />
    </>
  );
}
