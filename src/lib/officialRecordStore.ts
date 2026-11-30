import "server-only";
import { ownerAll } from "@/lib/ownerPickStore";
import { settleVip, vipHistory } from "@/lib/vipStore";
import { portalPickHistory, settlePortalPicks } from "@/lib/portalPickStore";
import { buildOfficialBoard, rowFromOwner, rowFromPortal, rowFromVip, type OfficialBoard, type OfficialRow } from "@/lib/officialRecord";

/** Load every official source, grade what's final, and build the public board. Real data only. */
export async function loadOfficialBoard(now = Date.now()): Promise<OfficialBoard> {
  await Promise.all([settlePortalPicks().catch(() => 0), settleVip().catch(() => 0)]);
  const [free, vipChoice, vip, portal] = await Promise.all([
    ownerAll("free"),
    ownerAll("vip"),
    vipHistory(730),
    portalPickHistory(),
  ]);
  const rows: OfficialRow[] = [];
  for (const p of free) {
    const r = rowFromOwner(p, "choice-free");
    if (r) rows.push(r);
  }
  for (const p of vipChoice) {
    const r = rowFromOwner(p, "choice-vip");
    if (r) rows.push(r);
  }
  for (const p of vip) {
    const r = rowFromVip(p);
    if (r) rows.push(r);
  }
  for (const p of portal) {
    const r = rowFromPortal(p);
    if (r) rows.push(r);
  }
  return buildOfficialBoard(rows, now);
}
