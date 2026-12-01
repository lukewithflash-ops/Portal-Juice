import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import InviteClient from "@/components/InviteClient";
import { referralsOn } from "@/lib/referralCore";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Invite a friend", description: "Invite a friend to Portal Juice and get a free week of VIP.", robots: { index: false, follow: false } };

export default function InvitePage() {
  if (!referralsOn()) notFound();
  return (
    <>
      <PageHeader title="Invite a friend" sub="Get a free week of VIP for each friend who signs up." />
      <div className="web-only"><InviteClient /></div>
      <p className="native-only text-[13px] text-zinc-400">Invites aren&apos;t available in the app.</p>
    </>
  );
}
