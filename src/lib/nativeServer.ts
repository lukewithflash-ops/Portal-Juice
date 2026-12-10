import { cookies, headers } from "next/headers";

/**
 * Server-side twin of lib/native.ts: true when the request comes from the iOS app shell
 * (user agent ends with PortalJuiceApp, or the pj_native=1 cookie the shell sets). The web is false.
 */
export async function isNativeRequest(): Promise<boolean> {
  try {
    const ua = (await headers()).get("user-agent") ?? "";
    if (/PortalJuiceApp/.test(ua)) return true;
    return (await cookies()).get("pj_native")?.value === "1";
  } catch {
    return false;
  }
}
