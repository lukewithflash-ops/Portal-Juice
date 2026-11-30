import { ImageResponse } from "next/og";
import { loadOfficialBoard } from "@/lib/officialRecordStore";
import { formatRecord, formatUnits } from "@/lib/officialRecord";

export const alt = "Portal Juice official record";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 300;

export default async function Image() {
  const board = await loadOfficialBoard().catch(() => null);
  const t = board?.overall;
  const rec = t && t.n ? formatRecord(t) : "No graded picks yet";
  const units = t && t.counted ? `${formatUnits(t.units)} units${t.roi != null ? ` · ${t.roi}% ROI` : ""}` : "Units pending posted prices";
  const n = t?.n ?? 0;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "linear-gradient(135deg,#07020f,#1a0b2e)", color: "#f2eee6", padding: 64 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: 36, fontWeight: 800, color: "#e879f9" }}>Portal Juice</div>
          <div style={{ display: "flex", fontSize: 24, fontWeight: 700, color: "#c4b5fd" }}>Official record</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 84, fontWeight: 900, color: "#f5c542", letterSpacing: -2 }}>{rec}</div>
          <div style={{ display: "flex", fontSize: 36, fontWeight: 800, color: "#34d399", marginTop: 12 }}>{units}</div>
          <div style={{ display: "flex", fontSize: 26, color: "#a1a1aa", marginTop: 16 }}>{n ? `${n} graded official pick${n === 1 ? "" : "s"}, including every loss` : "Graded official picks will land here"}</div>
        </div>
        <div style={{ display: "flex", fontSize: 24, color: "#c4b5fd" }}>portaljuice.app/record · Not a guarantee.</div>
      </div>
    ),
    size
  );
}
