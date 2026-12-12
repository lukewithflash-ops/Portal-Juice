/** Shared bits for the arcade fight and arena views. Pure. */
export type Fighter = { name: string; short: string; img: string | null; flag: string | null; record: string | null; color: string; winner: boolean };

export const hex = (c: string | null | undefined, d: string) => (c && /^#?[0-9a-f]{6}$/i.test(c) ? (c.startsWith("#") ? c : "#" + c) : d);

/** Points of a flat-topped regular octagon. */
export function octagon(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 8) * (2 * i + 1);
    pts.push((cx + r * Math.cos(a)).toFixed(1) + "," + (cy + r * Math.sin(a)).toFixed(1));
  }
  return pts.join(" ");
}

export const initials = (n: string) => n.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
