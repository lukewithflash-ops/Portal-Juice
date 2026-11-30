import { ImageResponse } from "next/og";
import { capperBySlug, capperTally } from "@/lib/capper";
import { capperPicks } from "@/lib/capperStore";
import { formatUnits } from "@/lib/officialRecord";

export const alt = "Capper record on Portal Juice";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 300;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const c = capperBySlug((await params).slug);
  const picks = c ? await capperPicks(c.slug).catch(() => []) : [];
  const t = capperTally(picks);
  const pending = picks.filter((p) => !p.result).length;
  const rec = `${t.w}-${t.l}-${t.p}`;
  const units = t.n ? `${formatUnits(t.units)} units${t.roi != null ? ` · ${t.roi > 0 ? "+" : ""}${t.roi}% ROI` : ""}` : "Just getting started";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "linear-gradient(135deg,#07020f,#1a0b2e)", color: "#f2eee6", padding: 64 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: 36, fontWeight: 800, color: "#e879f9" }}>Portal Juice</div>
          <div style={{ display: "flex", fontSize: 28, fontWeight: 800, color: "#39ff14" }}>{c?.title ?? "Capper"}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 32, fontWeight: 700, color: "#c4b5fd" }}>{c?.name ?? ""}</div>
          <div style={{ display: "flex", fontSize: 110, fontWeight: 900, color: "#f5c542", letterSpacing: -3 }}>{rec}</div>
          <div style={{ display: "flex", fontSize: 38, fontWeight: 800, color: t.units >= 0 ? "#39ff14" : "#ff3b5c", marginTop: 8 }}>{units}</div>
          <div style={{ display: "flex", fontSize: 26, color: "#a1a1aa", marginTop: 16 }}>
            {t.clvBeatPct != null ? `Beat the close ${t.clvBeatPct}% · ` : ""}{pending ? `${pending} pick${pending === 1 ? "" : "s"} pending · ` : ""}timestamped before the game
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 24, color: "#c4b5fd" }}>portaljuice.app{c?.short ?? ""} · Not a guarantee. 21+</div>
      </div>
    ),
    size
  );
}
