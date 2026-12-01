import { ImageResponse } from "next/og";
import { loadDailyCard, pickText, tallyLine } from "@/lib/dailyCard";
import { sportLabel } from "@/lib/officialRecord";

export const alt = "Portal Juice free daily pick";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
// Built per request (not at build time, when there is no store), then cached at the edge for 5 minutes.
export const dynamic = "force-dynamic";

export default async function Image() {
  const c = await loadDailyCard().catch(() => null);
  const p = c?.pick ?? null;
  const rows = c?.market?.rows ?? [];
  const recent = c?.recent.slice(0, 10) ?? [];
  const col = (r: string) => (r === "win" ? "#f5c542" : r === "loss" ? "#f43f5e" : "#71717a");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "linear-gradient(135deg,#07020f,#1a0b2e)", color: "#f2eee6", padding: 56 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: 34, fontWeight: 800, color: "#e879f9" }}>Portal Juice</div>
          <div style={{ display: "flex", fontSize: 24, fontWeight: 700, color: "#c4b5fd" }}>Free daily pick{p ? ` · ${sportLabel(p.league)}` : ""}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 28, color: "#a1a1aa" }}>{p ? p.label : "No pick today"}</div>
          <div style={{ display: "flex", fontSize: 92, fontWeight: 900, color: "#f5c542", letterSpacing: -2 }}>{p ? pickText(p) : "—"}</div>
          {rows.length ? (
            <div style={{ display: "flex", flexDirection: "column", marginTop: 10 }}>
              <div style={{ display: "flex", fontSize: 20, color: "#a1a1aa", marginBottom: 6 }}>Public split (DraftKings): Bets vs Money</div>
              {rows.map((r) => (
                <div key={r.side} style={{ display: "flex", fontSize: 28, fontWeight: 700, color: "#e4e4e7" }}>{`${r.side}: ${r.bets}% bets · ${r.handle}% money`}</div>
              ))}
            </div>
          ) : null}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ display: "flex", fontSize: 22, color: "#a1a1aa", marginRight: 8 }}>{`Last 30 days: ${c ? tallyLine(c.last30) : "—"}`}</div>
            {recent.map((r) => (
              <div key={r.id} style={{ display: "flex", width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", background: col(r.result), color: "#000", fontSize: 18, fontWeight: 900 }}>{r.result === "win" ? "W" : r.result === "loss" ? "L" : "P"}</div>
            ))}
          </div>
          <div style={{ display: "flex", fontSize: 22, color: "#c4b5fd", marginTop: 14 }}>portaljuice.app/daily · Losses included. Not a guarantee. 21+</div>
        </div>
      </div>
    ),
    { ...size, headers: { "cache-control": "public, s-maxage=300, stale-while-revalidate=600" } }
  );
}
