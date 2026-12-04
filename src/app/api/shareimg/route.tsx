import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { loadShare } from "@/lib/pickShare";
import { lineSeries } from "@/lib/lineTrackStore";
import { columnOf } from "@/lib/lineTrack";
import { loadMilestones } from "@/lib/milestones";

export const dynamic = "force-dynamic";

/**
 * Share images in the Portal theme. GET ?type=pick&id=<share id> or ?type=move&league&id&day&label=<AWAY @ HOME>,
 * &fmt=story (1080x1920, default) or square (1080x1080). Nothing is stored; it reads live data each time.
 */
let font: Promise<Buffer | null> | undefined;
const PURPLE = "#7c3aed", GREEN = "#22c55e", MAG = "#e879f9";
const RES = { win: GREEN, loss: "#f43f5e", push: "#a1a1aa", open: MAG } as const;
const WORD = { win: "WON", loss: "LOST", push: "PUSH", open: "LIVE" } as const;
const clean = (s: string | null, n: number) => (s ?? "").replace(/[^\w @.&'+\-/]/g, "").slice(0, n).toUpperCase();

function Tile({ k, v, c = "#fff", big, small }: { k: string; v: string; c?: string; big: boolean; small?: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", background: PURPLE, borderRadius: 28, padding: big ? "30px 36px" : "22px 30px", flex: 1, margin: 8 }}>
      <div style={{ display: "flex", fontSize: 28, color: "#ddd6fe", letterSpacing: 4 }}>{k}</div>
      <div style={{ display: "flex", fontSize: small ? (big ? 64 : 50) : big ? 120 : 84, fontWeight: 700, color: c, lineHeight: 1.1 }}>{v}</div>
    </div>
  );
}

export async function GET(req: Request) {
  try {
    return await build(req);
  } catch (e) {
    console.error("shareimg", e);
    return new Response("Image failed: " + String((e as Error)?.message).slice(0, 200), { status: 500 });
  }
}

async function build(req: Request) {
  const q = new URL(req.url).searchParams;
  const story = q.get("fmt") !== "square";
  const W = 1080, H = story ? 1920 : 1080;
  let head = "THE NUMBER MOVED.", sub = "", tag = "", tagColor = MAG;
  const tiles: { k: string; v: string; c?: string; small?: boolean }[] = [];

  if (q.get("type") === "ms") {
    const day = String(q.get("day") || "");
    const it = /^\d{8}$/.test(day) ? (await loadMilestones(day).catch(() => null))?.items.find((x) => x.key === q.get("key")) : null;
    if (!it) return new Response("Not on today's watch", { status: 404 });
    const txt = (s: string) => s.replace(/[^\w @.&'+\-/#(),·]/g, "").toUpperCase();
    head = it.kind === "rank" ? "ALL-TIME WATCH" : it.kind === "milestone" ? "MILESTONE WATCH" : "STREAK WATCH";
    sub = txt(`${it.player ?? it.team} · ${it.player ? `${it.team} vs ${it.opp}` : `vs ${it.opp}`}`).slice(0, 44);
    tag = it.away !== null ? `${it.away} AWAY` : `${it.current} STRAIGHT`;
    tagColor = it.kind === "rank" ? "#f5c542" : it.kind === "streak" ? MAG : GREEN;
    tiles.push({ k: "THE WATCH", v: txt(it.headline).slice(0, 90), small: true });
    if (it.target !== null) tiles.push({ k: "CAREER NOW", v: it.current.toLocaleString("en-US"), c: GREEN });
  } else if (q.get("type") === "move") {
    const league = String(q.get("league") || ""), id = String(q.get("id") || ""), day = String(q.get("day") || "");
    if (!/^[a-z0-9.\-]+$/i.test(league) || !/^\d+$/.test(id) || !/^\d{8}$/.test(day)) return new Response("Bad request", { status: 400 });
    const series = await lineSeries(day, league, id).catch(() => []);
    sub = clean(q.get("label"), 40);
    for (const [col, name] of [["total", "TOTAL"], ["spread", "SPREAD"]] as const) {
      const c = columnOf(series, col);
      if (c.length >= 2) {
        const a = c[0].v, b = c[c.length - 1].v, d = Math.round((b - a) * 10) / 10;
        tiles.push({ k: name, v: `${a} → ${b}`, c: d === 0 ? "#fff" : d > 0 ? GREEN : "#fbcfe8" });
        if (!tag && d !== 0) tag = `${d > 0 ? "UP" : "DOWN"} ${Math.abs(d)} PTS`;
      }
    }
    if (!tiles.length) return new Response("No line history yet", { status: 404 });
    tagColor = MAG;
  } else {
    const v = await loadShare(String(q.get("id") || "")).catch(() => null);
    if (!v) return new Response("Pick not found", { status: 404 });
    head = v.parlay ? `${v.legs.length}-LEG PARLAY` : "MY PICK";
    sub = v.handle ? `@${v.handle.toUpperCase()}` : "PORTAL JUICE";
    tag = WORD[v.result];
    tagColor = RES[v.result];
    for (const l of v.legs.slice(0, story ? 5 : 3)) tiles.push({ k: clean(`${l.subject} ${l.market ?? ""}`, 34), v: `${l.side} ${l.odds > 0 ? "+" : ""}${l.odds}`.slice(0, 22), c: RES[l.status] });
    tiles.push({ k: "LOGGED RECORD", v: `${v.record.w}-${v.record.l}-${v.record.p}`, c: GREEN });
  }

  const f = await (font ??= readFile(join(process.cwd(), "src/lib/fonts/Oswald-700.woff")).catch(() => null));
  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#000", color: "#fff", padding: story ? 72 : 56, fontFamily: "Oswald" }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <div style={{ display: "flex", width: 56, height: 56, borderRadius: 28, border: `10px solid ${MAG}`, borderTopColor: GREEN, marginRight: 20 }} />
            <div style={{ display: "flex", fontSize: 34, letterSpacing: 6, color: "#d4d4d8" }}>PORTAL JUICE</div>
          </div>
          <div style={{ display: "flex", fontSize: story ? 150 : 104, fontWeight: 700, lineHeight: 1, marginTop: story ? 80 : 36 }}>{head}</div>
          {sub ? <div style={{ display: "flex", fontSize: 46, color: "#c4b5fd", marginTop: 16 }}>{sub}</div> : null}
          {tag ? <div style={{ display: "flex", fontSize: story ? 110 : 76, fontWeight: 700, color: tagColor, marginTop: story ? 40 : 20 }}>{tag}</div> : null}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {tiles.map((t, i) => (
            <div key={i} style={{ display: "flex" }}><Tile k={t.k} v={t.v} c={t.c} big={story} small={t.small} /></div>
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 34, color: "#a1a1aa", letterSpacing: 3 }}>
          <div style={{ display: "flex", color: "#fff" }}>@PORTAL_JUICE_</div>
          <div style={{ display: "flex" }}>PORTALJUICE.APP</div>
        </div>
      </div>
    ),
    { width: W, height: H, fonts: f ? [{ name: "Oswald", data: f, weight: 700, style: "normal" }] : [], headers: { "cache-control": "public, max-age=300, s-maxage=300" } }
  );
}
