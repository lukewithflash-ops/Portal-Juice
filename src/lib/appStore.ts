/** Portal Juice on the App Store. The site only links to it once PJ_APP_STORE_LIVE=1 (set at launch, then redeploy). */
export const APP_STORE_ID = "6824839989";
export const APP_STORE_URL = `https://apps.apple.com/app/id${APP_STORE_ID}`;
export function appStoreLive(): boolean {
  return process.env.PJ_APP_STORE_LIVE === "1";
}
