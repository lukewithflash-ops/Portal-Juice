import Link from "next/link";
import { FOOTER_LINE } from "@/lib/site";
import { APP_STORE_URL, appStoreLive } from "@/lib/appStore";
import { ByPortal } from "@/components/PortalSplash";

export default function SiteFooter() {
  return (
    <footer className="border-t border-purple-500/15 px-4 py-8 text-center text-xs text-zinc-500">
      <p className="mb-2"><ByPortal /></p>
      <p>
        <span className="web-only">{FOOTER_LINE}</span>
        <span className="native-only">For entertainment and info. Portal Juice is not a book and does not take the other side.</span>
      </p>
      <p className="mt-1">No real-money wagering in this app. 21+ (18+ where legal). Gambling problem? Call or text 1-800-GAMBLER.</p>
      <p className="mt-2 space-x-3">
        <Link href="/record">Official record</Link>
        <Link href="/daily">Free pick</Link>
        {appStoreLive() ? <a href={APP_STORE_URL} className="web-only">iPhone app</a> : null}
        <Link href="/support">Support</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
      </p>
    </footer>
  );
}
