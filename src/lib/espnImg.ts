/**
 * ESPN serves team logos at 500px (60–90 KB each). Their own resizer ("combiner") returns the same
 * image at the size we draw it (~5 KB). Only rewrites a.espncdn.com /i/ paths; anything else is untouched.
 */
export function espnImg<T extends string | null | undefined>(url: T, px: number): T | string {
  if (!url || typeof url !== "string") return url;
  const m = url.match(/^https:\/\/a\.espncdn\.com(\/i\/[^?#]+\.png)$/i);
  if (!m) return url;
  // 2x for retina, rounded up to a few sizes so the CDN cache stays warm.
  // Headshots are ~4:3, so ask for extra width to fill a round crop. Width only keeps the aspect ratio.
  const need = px * 2 * (m[1].includes("/headshots/") ? 1.4 : 1);
  const want = Math.min(500, [40, 64, 96, 128, 192, 256].find((s) => s >= need) ?? 320);
  return `https://a.espncdn.com/combiner/i?img=${m[1]}&w=${want}`;
}
