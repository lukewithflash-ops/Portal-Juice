"use client";
import { dnbHeadsUp } from "@/lib/dnbStore";
import { isPickem } from "@/lib/plusLegs";
import SlipCheck, { checkLegOf } from "@/components/SlipCheck";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { checkHref, type LegInput } from "@/lib/breakdown";
import { pickFromLeg, sportOf } from "@/lib/legPick";
import { saveMessageClass, savePicksToLog } from "@/lib/savePicks";
import { StatTipLine } from "@/components/StatsExtras";
import { STAT_CHOICES, pickOf, sportGroupOf, type GameRef, type ImportLeg, type SlipKind, type SlipRow } from "@/lib/slipImport";
import { trackableMarket, FANTASY_NOTE } from "@/lib/tracker";
import { CANON_LABELS, friendlyStat, shortStat } from "@/lib/statAlias";
import { PERIOD_LABEL, periodOf, stripPeriod, withPeriod, type PeriodCode } from "@/lib/periodStats";
import { statFromMarket } from "@/lib/breakdown";
import { ptTime } from "@/lib/time";

type Item = ImportLeg & { keep: boolean; dirty: boolean };

/** Leagues you can put a leg in, one tap from the leg. */
const LEAGUE_CHOICES: [string, string][] = [
  ["nfl", "NFL"], ["ncaaf", "NCAAF"], ["nba", "NBA"], ["wnba", "WNBA"], ["ncaam", "NCAAM"], ["ncaaw", "NCAAW"], ["mlb", "MLB"], ["nhl", "NHL"],
  ["mls", "MLS"], ["epl", "EPL"], ["ucl", "UCL"], ["laliga", "La Liga"], ["seriea", "Serie A"], ["bundesliga", "Bundesliga"], ["atp", "ATP"], ["wta", "WTA"], ["ufc", "UFC"],
];

const KIND_LABEL: Record<SlipKind, string> = { prop: "Prop", spread: "Spread", total: "Total", moneyline: "Moneyline" };

/** Max upload the reader takes (base64 chars); keep under it so a big screenshot never fails. */
const MAX_DATA_URL = 3_900_000;
/** Shrinks a photo to a sharp JPEG data URL (max 2400px, quality 0.9) so tiny arrows and highlighted pills stay readable. Steps down only if it would be too big to send. */
async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const tries: [number, number][] = [[2400, 0.9], [2400, 0.82], [2000, 0.85], [1600, 0.85]];
  let out = "";
  for (const [cap, q] of tries) {
    const scale = Math.min(1, cap / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height);
    out = c.toDataURL("image/jpeg", q);
    if (out.length <= MAX_DATA_URL) return out;
  }
  return out;
}

async function ocr(file: File): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng");
  try {
    const { data } = await worker.recognize(file);
    return data.text || "";
  } finally {
    await worker.terminate();
  }
}

/** Local calendar date of a game start (YYYY-MM-DD), so a future game logs on its own day. */
function localDay(iso: string | undefined): string {
  const d = iso ? new Date(iso) : new Date();
  const t = Number.isNaN(d.getTime()) ? new Date() : d;
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}

const RESULT_LABEL = { win: "W", loss: "L", push: "P" } as const;

/** Tie a row to a game you picked. Props keep the printed name; sides pick the team the row names (or home). */
function legFor(row: SlipRow, g: GameRef, side: "home" | "away", athleteId?: string): LegInput {
  const pick = pickOf(row.selection);
  if (row.kind === "prop") return { league: g.league, gameId: g.id, kind: "prop", ...(athleteId ? { athleteId } : {}), athleteName: row.subject, market: row.market, stat: statFromMarket(g.league, row.market) ?? undefined, line: row.line, pick, odds: row.odds };
  if (row.kind === "total") return { league: g.league, gameId: g.id, kind: "total", line: row.line, pick, odds: row.odds };
  const team = side === "home" ? g.homeName ?? g.home : g.awayName ?? g.away;
  return row.kind === "spread"
    ? { league: g.league, gameId: g.id, kind: "spread", side, team: side === "home" ? g.home : g.away, line: row.line, odds: row.odds }
    : { league: g.league, gameId: g.id, kind: "moneyline", side, team: team && team.length <= 4 ? team : side === "home" ? g.home : g.away, odds: row.odds };
}

function guessSide(row: SlipRow, g: GameRef): "home" | "away" {
  const t = (row.subject + " " + (row.team ?? "")).toLowerCase();
  const hit = (abbr: string, name?: string) => t.includes(abbr.toLowerCase()) || (!!name && name.toLowerCase().split(" ").some((w) => w.length > 3 && t.includes(w)));
  return hit(g.away, g.awayName) && !hit(g.home, g.homeName) ? "away" : "home";
}

const optLabel = (g: GameRef) => `${g.league.toUpperCase()} · ${g.away} @ ${g.home} · ${g.state === "post" ? "Final, " : g.state === "in" ? "Live, " : ""}${ptTime(g.start)}`;

type ReadReply = { legs?: ImportLeg[]; options?: GameRef[]; stake?: number | null; book?: string | null; error?: string; vision?: boolean; failed?: boolean; reason?: string };

async function post(body: unknown, timeoutMs = 95_000): Promise<ReadReply> {
  const res = await fetch("/api/slip/read", { method: "POST", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
  // A timeout or a gateway page is not JSON: report it as a hiccup, never as "reader off".
  const ct = res.headers.get("content-type") ?? "";
  if (!ct.includes("json")) return { failed: true, vision: true, reason: `http-${res.status}` };
  return res.json();
}

/**
 * Photo, link, or pasted text → rows you confirm → Break it down or Track it.
 * Rows only come from what the slip shows. Anything we cannot tie to a game is flagged.
 */
/** An item shared in from another app (iOS Share Extension or PWA share target). */
export type SharedSlip = { image?: string; text?: string; url?: string };

export default function SlipImport({ onBreakDown, compact = false, shared = null }: { onBreakDown?: (legs: LegInput[]) => void; compact?: boolean; shared?: SharedSlip | null }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [items, setItems] = useState<Item[] | null>(null);
  const [stake, setStake] = useState("");
  const [book, setBook] = useState("");
  const [link, setLink] = useState("");
  const [pasted, setPasted] = useState("");
  const [tracked, setTracked] = useState(false);
  const [trackNote, setTrackNote] = useState<{ text: string; kind: "ok" | "warn" | "err" } | null>(null);
  const [tracking, setTracking] = useState(false);

  function load(r: { legs?: ImportLeg[]; stake?: number | null; book?: string | null; error?: string }, how: string) {
    setTracked(false);
    setTrackNote(null);
    if (r.error) return setError(r.error);
    const legs = r.legs ?? [];
    if (!legs.length) {
      setItems(null);
      return setError("No legs found. A row needs a name and a line, side, or price. Paste the slip text to try again.");
    }
    setError("");
    setNote(how);
    if (r.book) setBook(r.book);
    setItems(legs.map((l) => ({ ...l, keep: true, dirty: false })));
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setError("");
    setBusy("Reading the photo…");
    try {
      const image = await shrink(file);
      let r: ReadReply = await post({ image }).catch(() => ({ failed: true, vision: true, reason: "network" }));
      if (r.failed && r.vision !== false) {
        setBusy("Reading the photo again…");
        r = await post({ image }).catch(() => ({ failed: true, vision: true, reason: "network" }));
      }
      if (r.vision === false || r.failed || (!r.legs && !r.error)) {
        setBusy(r.vision === false ? "Photo reading isn’t set up here. Reading on this device…" : "The photo reader didn’t answer. Reading on this device…");
        const text = await ocr(file);
        load(await post({ text }), r.vision === false ? "Read on this device. Check each row." : "The photo reader was busy, so this was read on this device. Check each row.");
      } else load(r, "Read from the photo. Check each row.");
    } catch {
      setError("The photo could not be read. Paste the slip text instead.");
    } finally {
      setBusy("");
    }
  }

  async function onLink(e: React.FormEvent, given?: string) {
    e.preventDefault();
    const link0 = given ?? link;
    if (!link0.trim()) return;
    setError("");
    setBusy("Opening the link…");
    try {
      const res = await fetch("/api/slip", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: link0 }) });
      const d = await res.json();
      if (!res.ok || !String(d.text ?? "").trim()) {
        setError(`${d.error ?? "That book doesn’t share the slip with us."} Open the slip, copy its text (or screenshot it), and use the box below.`);
        return;
      }
      const r = await post({ text: d.text });
      if (!r.legs?.length) {
        setError("The link opened, but the legs load in the book’s app. Copy the slip text or upload a screenshot instead.");
        return;
      }
      load(r, "Read from the link. Check each row.");
    } catch {
      setError("The link did not load. Paste the slip text or upload a screenshot.");
    } finally {
      setBusy("");
    }
  }

  async function onPaste() {
    if (!pasted.trim()) return;
    setBusy("Reading…");
    try {
      load(await post({ text: pasted }), "Read from your text. Check each row.");
    } catch {
      setError("Could not read that.");
    } finally {
      setBusy("");
    }
  }

  // Shared from another app: run the same reader as a picked photo, a link, or pasted text.
  const sharedDone = useRef<SharedSlip | null>(null);
  useEffect(() => {
    if (!shared || sharedDone.current === shared) return;
    sharedDone.current = shared;
    (async () => {
      if (shared.image) {
        const blob = await (await fetch(shared.image)).blob();
        await onPhoto(new File([blob], "shared.jpg", { type: blob.type || "image/jpeg" }));
      } else if (shared.url && !shared.text?.replace(shared.url, "").trim()) {
        setLink(shared.url);
        await onLink({ preventDefault() {} } as React.FormEvent, shared.url);
      } else if (shared.text) {
        setPasted(shared.text);
        setBusy("Reading…");
        try {
          load(await post({ text: shared.text }), "Read from the shared text. Check each row.");
        } catch {
          setError("Could not read that.");
        } finally {
          setBusy("");
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shared]);

  async function rematch() {
    if (!items) return;
    setBusy("Matching to games…");
    try {
      const r = await post({ rows: items.map((x) => x.row) });
      const legs = r.legs ?? [];
      setItems(items.map((x, i) => ({ ...(legs[i] ?? x), keep: x.keep, dirty: false })));
    } finally {
      setBusy("");
    }
  }

  /** One tap on the league: match this leg again inside that league only ("" = let the reader decide). */
  async function setLeague(i: number, league: string) {
    if (!items) return;
    const x = items[i];
    const row: SlipRow = { ...x.row, league: league || null, leagueLocked: !!league, slipLeagues: undefined };
    setBusy("Matching to games…");
    try {
      const r = await post({ rows: [row] });
      const m = r.legs?.[0];
      setItems((xs) => (xs ? xs.map((y, j) => (j === i ? { ...(m ?? { ...y, row }), keep: y.keep, dirty: false } : y)) : xs));
    } finally {
      setBusy("");
    }
  }

  async function loadOptions(i: number) {
    if (!items) return;
    const x = items[i];
    if (x.options?.length) return;
    try {
      const r = await post({ options: x.row });
      setItems((xs) => (xs ? xs.map((y, j) => (j === i ? { ...y, options: r.options ?? [] } : y)) : xs));
    } catch {
      /* keep the row as a manual leg */
    }
  }

  function matchTo(i: number, key: string, side?: "home" | "away") {
    setItems((xs) =>
      xs
        ? xs.map((x, j) => {
            if (j !== i) return x;
            const g = x.options?.find((o) => `${o.league}/${o.id}` === key) ?? (x.game && `${x.game.league}/${x.game.id}` === key ? x.game : null);
            if (!g) return { ...x, leg: null, game: null, result: null, issue: "Not tied to a game. Saves as a manual leg you grade.", manual: true };
            const s2 = side ?? guessSide(x.row, g);
            return { ...x, game: g, leg: legFor(x.row, g, s2, x.leg?.league === g.league && x.leg?.athleteId ? x.leg.athleteId : undefined), result: null, dirty: false, manual: x.row.kind === "prop" && !trackableMarket(x.row.market, g.league), issue: g.state === "post" ? "Matched by you. A finished game grades in your Log within a couple of minutes." : null };
          })
        : xs
    );
  }

  /** Name or type changes need a new match. Stat, line, side, and price edits apply right here. */
  const edit = (i: number, patch: Partial<SlipRow>) =>
    setItems((xs) =>
      xs
        ? xs.map((x, j) => {
            if (j !== i) return x;
            const row = { ...x.row, ...patch };
            // A stat you picked beats the printed one, so the saved leg keeps your choice.
            if ("market" in patch && patch.market !== x.row.market) delete row.marketRaw;
            const needsMatch = "subject" in patch || "kind" in patch || !x.leg;
            if (needsMatch) return { ...x, row, dirty: true };
            const leg: LegInput = {
              ...(x.leg as LegInput),
              market: row.kind === "prop" ? row.market : (x.leg as LegInput).market,
              stat: row.kind === "prop" ? statFromMarket(x.game?.league ?? "", row.market) ?? undefined : (x.leg as LegInput).stat,
              line: row.line,
              pick: pickOf(row.selection),
              odds: row.odds,
            };
            const live = row.kind !== "prop" || trackableMarket(row.market, x.game?.league);
            const issue =
              row.kind === "prop" && !row.market
                ? "Pick the stat. Until then it saves as a manual leg."
                : row.line == null && row.kind !== "moneyline"
                  ? "Add the line."
                  : (row.kind === "prop" || row.kind === "total") && !row.selection
                    ? "Pick Over or Under."
                    : !live
                      ? periodOf(row.market)
                        ? "We can’t follow this stat for one period in this sport yet, so you’ll grade this leg yourself."
                        : "We can’t follow this stat live yet, so you’ll grade this leg yourself."
                      : null;
            return { ...x, row: { ...row, period: periodOf(row.market) }, leg, issue, manual: !live };
          })
        : xs
    );

  const kept = items?.filter((x) => x.keep) ?? [];
  // Break it down takes every kept row. Rows without a game go as manual legs; the server reads what it can.
  const asLeg = (x: Item): LegInput =>
    x.leg && !x.dirty
      ? { ...x.leg, market: x.row.kind === "prop" ? x.row.market : x.leg.market }
      : {
          league: x.game?.league ?? "",
          gameId: x.game?.id ?? "",
          kind: x.row.kind,
          athleteName: x.row.kind === "prop" ? x.row.subject : undefined,
          team: x.row.kind === "prop" ? undefined : x.row.subject,
          market: x.row.kind === "prop" ? x.row.market : undefined,
          line: x.row.line,
          pick: pickOf(x.row.selection),
          odds: x.row.odds,
        };
  const needsSide = (x: Item) => (x.row.kind === "prop" || x.row.kind === "total") && !x.row.selection;
  // Nothing is saved or broken down on a guessed side: every kept prop/total needs Over or Under picked.
  const sideMissing = kept.filter(needsSide).length;
  const ready = kept;
  const dirty = items?.some((x) => x.dirty) ?? false;

  function breakDown() {
    if (sideMissing) return;
    const legs = ready.map(asLeg).slice(0, 6);
    if (!legs.length) return;
    if (onBreakDown) onBreakDown(legs);
    else window.location.assign(checkHref(legs));
  }

  async function track() {
    if (!kept.length || tracking || sideMissing) return;
    if (!(await dnbHeadsUp(kept.map((x) => ({ subject: x.row.subject, market: x.row.market, selection: x.row.selection ?? null }))))) return;
    const slipId = crypto.randomUUID();
    const amount = Number(stake);
    const picks = kept.map((x0, i) => {
      // Pick'em slips have no whole-number pushes: a whole-number over saves as at least (N+) unless you picked plain Over.
      const pe = x0.row.kind === "prop" && x0.row.selection === "Over" && x0.row.plus === undefined && x0.row.line != null && x0.row.line > 0 && Number.isInteger(x0.row.line) && isPickem(book);
      const x = pe ? { ...x0, result: x0.result === "push" ? null : x0.result, row: { ...x0.row, plus: true, line: x0.row.line! - 0.5 }, leg: x0.leg ? { ...x0.leg, line: x0.row.line! - 0.5 } : x0.leg } : x0;
      const plus = x.row.plus ? { plus: true as const } : x.row.plus === false ? { plus: false as const } : {};
      const extra = { slipId, book: book || "Slip", stake: i === 0 && amount > 0 ? amount : 0, odds: x.row.odds };
      if (x.leg && x.game && !x.dirty) {
        const p = pickFromLeg(x.row.kind === "prop" ? { ...x.leg, market: x.row.market } : x.leg, { home: x.game.home, away: x.game.away }, { ...extra, date: localDay(x.game.start) });
        return { ...p, ...plus, ...(x.row.kind === "prop" && x.row.marketRaw ? { marketRaw: x.row.marketRaw } : {}), status: x.result ?? "open" as const, link: link.trim() || undefined };
      }
      return {
        id: crypto.randomUUID(),
        slipId,
        sport: sportOf(x.game?.league ?? x.row.league ?? (x.row.sport === "tennis" ? "atp" : x.row.sport === "mma" ? "ufc" : "")),
        subject: x.row.subject,
        line: x.row.line ?? 0,
        odds: x.row.odds ?? 0,
        stake: extra.stake,
        book: extra.book,
        date: new Date().toISOString().slice(0, 10),
        status: "open" as const,
        createdAt: new Date().toISOString(),
        market: x.row.kind === "prop" ? x.row.market : `${KIND_LABEL[x.row.kind]}${x.row.opponent ? ` vs ${x.row.opponent.replace(/^(vs\.?|@)\s*/i, "")}` : ""}`,
        selection: x.row.selection,
        ...(x.row.kind === "prop" && x.row.marketRaw ? { marketRaw: x.row.marketRaw } : {}),
        ...plus,
        link: link.trim() || undefined,
      };
    });
    setTracking(true);
    setTrackNote(null);
    try {
      const r = await savePicksToLog(picks);
      setTrackNote({ text: r.message, kind: saveMessageClass(r) });
      if (r.saved || r.skipped) setTracked(true);
    } catch {
      setTrackNote({ text: "Couldn't save. Retry.", kind: "err" });
    } finally {
      setTracking(false);
    }
  }

  return (
    <div className={compact ? "space-y-3" : "panel space-y-3 rounded-2xl p-4"}>
      <p className="text-sm text-zinc-400">Upload a slip photo, paste a share link, or paste the slip text. You check every row. Nothing is placed.</p>
      <div className="flex flex-wrap gap-2">
        <label className="cursor-pointer rounded-lg border border-[color:var(--gold)]/50 bg-[color:var(--gold)]/10 px-3 py-2 text-xs font-bold text-white">
          📷 Slip photo
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => onPhoto(e.target.files?.[0])} />
        </label>
        <form onSubmit={onLink} className="flex min-w-0 flex-1 gap-2">
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Share link (https://…)" className="field min-w-0 flex-1" aria-label="Share link" />
          <button type="submit" className="rounded-lg bg-white/10 px-3 text-xs font-bold text-white">
            Read
          </button>
        </form>
      </div>
      <div className="flex gap-2">
        <textarea className="field min-h-14 flex-1" placeholder="Or paste the slip text" value={pasted} onChange={(e) => setPasted(e.target.value)} aria-label="Slip text" />
        <button type="button" onClick={onPaste} className="self-end rounded-lg bg-white/10 px-3 py-2 text-xs font-bold text-white">
          Read text
        </button>
      </div>
      {busy ? <p className="text-sm text-zinc-300" role="status">{busy}</p> : null}
      {error ? <p className="text-sm text-[color:var(--minus)]">{error}</p> : null}
      {items ? (
        <div className="space-y-2">
          {note ? <p className="text-xs text-zinc-500">{note}</p> : null}
          <ul className="space-y-2">
            {items.map((x, i) => (
              <li key={i} data-side-missing={x.keep && needsSide(x) ? "1" : undefined} className={"rounded-xl border p-2 " + (x.keep && needsSide(x) ? "border-[color:var(--minus)] bg-[color:var(--minus)]/10 ring-1 ring-[color:var(--minus)]" : x.issue || !x.leg ? "border-[color:var(--gold)]/40 bg-[color:var(--gold)]/5" : "border-white/10")}>
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <label className="flex items-center gap-1.5 text-zinc-400">
                    <input type="checkbox" checked={x.keep} onChange={(e) => setItems(items.map((y, j) => (j === i ? { ...y, keep: e.target.checked } : y)))} />
                    Keep
                  </label>
                  <select
                    className="field ml-auto shrink-0 font-bold text-[color:var(--plus)]"
                    style={{ width: "6.5rem", minWidth: "fit-content", padding: "0.2rem 1.6rem 0.2rem 0.5rem", fontSize: "11px" }}
                    aria-label="League"
                    data-testid="leg-league"
                    value={x.row.leagueLocked ? (x.row.league ?? "") : (x.game?.league ?? x.row.league ?? "")}
                    onChange={(e) => setLeague(i, e.target.value)}
                  >
                    {x.game || x.row.league ? null : <option value="">League?</option>}
                    {LEAGUE_CHOICES.map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <span className={"flex items-center gap-1.5 " + (x.game ? "font-bold text-[color:var(--plus)]" : "font-bold tone-gold")} data-testid="slip-match">
                    {x.game ? `${x.game.away} @ ${x.game.home} · ${x.game.state === "post" ? "Final" : x.game.state === "in" ? "Live" : ptTime(x.game.start)}` : "Manual leg"}
                    {x.result ? (
                      <span className="rounded px-1 text-[10px] font-black text-black" style={{ background: x.result === "win" ? "var(--gold)" : x.result === "loss" ? "var(--minus)" : "#a1a1aa" }} title="Graded from the final ESPN score or box">
                        {RESULT_LABEL[x.result]}
                      </span>
                    ) : x.game?.state === "pre" ? (
                      <span className="text-[10px] text-zinc-400">open</span>
                    ) : null}
                  </span>
                </div>
                <div className="mt-1.5 grid grid-cols-6 gap-1.5">
                  <input className="field col-span-4" value={x.row.subject} aria-label="Player or team" onChange={(e) => edit(i, { subject: e.target.value })} />
                  <select className="field col-span-2" value={x.row.kind} aria-label="Type" onChange={(e) => edit(i, { kind: e.target.value as SlipKind, market: e.target.value === "prop" ? x.row.market : e.target.value })}>
                    {(Object.keys(KIND_LABEL) as SlipKind[]).map((k) => (
                      <option key={k} value={k}>
                        {KIND_LABEL[k]}
                      </option>
                    ))}
                  </select>
                  {x.row.kind === "prop" ? (
                    <>
                    <select className="field col-span-6 min-w-0" value={stripPeriod(x.row.market)} aria-label="Stat" data-testid="import-stat" onChange={(e) => edit(i, { market: e.target.value ? withPeriod(e.target.value, periodOf(x.row.market)) : "" })}>
                      {(() => {
                        const choices = STAT_CHOICES[sportGroupOf(x.game?.league ?? x.leg?.league ?? "")] ?? STAT_CHOICES.football;
                        const base = stripPeriod(x.row.market);
                        const all = [...new Set([...(base && !choices.includes(base) ? [base] : []), ...choices])];
                        return (
                          <>
                            <option value="">Pick the stat…</option>
                            {all.map((c) => (
                              <option key={c} value={c}>
                                {c === base && !choices.includes(c) ? (CANON_LABELS.includes(c) ? shortStat(c) : friendlyStat(c)) : shortStat(c)}
                                {c === "fantasy score" ? ` · ${FANTASY_NOTE}` : ""}
                              </option>
                            ))}
                          </>
                        );
                      })()}
                    </select>
                    <select
                      className="field col-span-3 min-w-0"
                      value={periodOf(x.row.market) ?? ""}
                      aria-label="Period"
                      data-testid="import-period"
                      onChange={(e) => edit(i, { market: withPeriod(x.row.market || "", (e.target.value || null) as PeriodCode | null) })}
                    >
                      <option value="">Full game</option>
                      {periodChoices(x.game?.league ?? x.leg?.league ?? "").map((p) => (
                        <option key={p} value={p}>
                          {PERIOD_LABEL[p].charAt(0).toUpperCase() + PERIOD_LABEL[p].slice(1)}
                        </option>
                      ))}
                    </select>
                    </>
                  ) : null}
                  {x.row.kind === "prop" && x.row.market ? <StatTipLine market={x.row.market} /> : null}
                  {x.row.kind === "prop" || x.row.kind === "total" ? (
                    <div className="col-span-3 flex min-w-0 gap-1">
                      <button
                        type="button"
                        aria-label={x.row.selection ? `Side: ${x.row.plus ? "at least" : x.row.selection}. Tap to flip` : "Pick Over or Under"}
                        data-testid="import-side"
                        data-side={x.row.selection ?? ""}
                        onClick={() => {
                          // One tap flips Over ⇄ Under; an empty side starts at Over. X+ legs flip to a plain Under.
                          const next = x.row.selection === "Over" ? "Under" : "Over";
                          edit(i, { selection: next, plus: false, line: x.row.plus && x.row.line != null ? x.row.line + 0.5 : x.row.line });
                        }}
                        className={"side-flip press min-w-0 flex-1 rounded-lg px-2 py-1.5 text-[12px] font-black " + (x.row.selection === "Over" ? "side-over" : x.row.selection === "Under" ? "side-under" : "side-none")}
                      >
                        {x.row.selection ? (x.row.plus ? "At least" : x.row.selection) + " ⇄" : "Over / Under?"}
                      </button>
                      {x.row.kind === "prop" && x.row.selection === "Over" && !x.row.plus && x.row.line != null ? (
                        <button type="button" aria-label="Make it at least (+)" onClick={() => edit(i, { selection: "Over", plus: true, line: Number.isInteger(x.row.line!) ? x.row.line! - 0.5 : x.row.line })} className="side-flip side-none press rounded-lg px-1.5 text-[11px] font-black">+</button>
                      ) : null}
                    </div>
                  ) : null}
                  {x.row.kind !== "moneyline" ? (
                    <input
                      className={"field min-w-0 " + (x.row.kind === "prop" ? "col-span-3" : x.row.kind === "total" ? "col-span-2" : "col-span-3") + (!x.dirty && x.issue?.startsWith("Check this line") ? " ring-2 ring-[color:var(--minus)]" : "")}
                      value={x.row.plus && x.row.line != null ? x.row.line + 0.5 : x.row.line ?? ""}
                      placeholder={x.row.plus ? "At least" : "Line"}
                      inputMode="decimal"
                      aria-label="Line"
                      onChange={(e) => {
                        const n = e.target.value === "" || !Number.isFinite(Number(e.target.value)) ? null : Number(e.target.value);
                        edit(i, { line: n == null ? null : x.row.plus ? Math.ceil(n) - 0.5 : n });
                      }}
                    />
                  ) : null}
                  <input
                    className={"web-only field min-w-0 " + (x.row.kind === "spread" ? "col-span-3" : x.row.kind === "moneyline" ? "col-span-6" : x.row.kind === "prop" ? "col-span-3" : "col-span-2")}
                    value={x.row.odds ?? ""}
                    placeholder="Price"
                    aria-label="Price"
                    onChange={(e) => edit(i, { odds: e.target.value === "" || !Number.isFinite(Number(e.target.value)) ? null : Number(e.target.value) })}
                  />
                  {(x.row.kind === "moneyline" || x.row.kind === "spread") && (x.row.opponent != null || x.row.sport === "tennis" || x.row.sport === "mma") ? (
                    <input
                      className="field col-span-6 min-w-0 text-[13px]"
                      value={x.row.opponent ?? ""}
                      placeholder="Opponent"
                      aria-label="Opponent"
                      data-testid="import-opponent"
                      onChange={(e) => edit(i, { opponent: e.target.value || null })}
                    />
                  ) : null}
                </div>
                {!x.game || x.options?.length ? (
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <select
                      className="field min-w-0 flex-1 text-[12px]"
                      aria-label="Match it to a game"
                      value={x.game ? `${x.game.league}/${x.game.id}` : ""}
                      onFocus={() => loadOptions(i)}
                      onPointerDown={() => loadOptions(i)}
                      onChange={(e) => matchTo(i, e.target.value)}
                      data-testid="match-it"
                    >
                      <option value="">{x.game ? "Not tied to a game" : "Match it: pick the game…"}</option>
                      {(x.options ?? []).map((o) => (
                        <option key={o.league + o.id} value={`${o.league}/${o.id}`}>
                          {optLabel(o)}
                        </option>
                      ))}
                    </select>
                    {x.game && x.leg && (x.row.kind === "spread" || x.row.kind === "moneyline") ? (
                      <select className="field w-20 text-[12px]" aria-label="Side" value={x.leg.side ?? "home"} onChange={(e) => matchTo(i, `${x.game!.league}/${x.game!.id}`, e.target.value as "home" | "away")}>
                        <option value="away">{x.game.away}</option>
                        <option value="home">{x.game.home}</option>
                      </select>
                    ) : null}
                  </div>
                ) : null}
                {x.dirty ? (
                  <p className="mt-1 text-[11px] text-zinc-400">Edited. Tap Match again.</p>
                ) : x.issue ? (
                  <p className="mt-1 text-[11px] text-amber-200/90">ⓘ {x.issue}</p>
                ) : null}
              </li>
            ))}
          </ul>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              Stake (stays on this device)
              <input className="field mt-1 w-full" inputMode="decimal" value={stake} onChange={(e) => setStake(e.target.value)} placeholder="0" />
            </label>
            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              <span className="web-only">Book</span><span className="native-only">Source</span>
              <input className="field mt-1 w-full" value={book} onChange={(e) => setBook(e.target.value)} placeholder="Where you logged it" />
            </label>
          </div>
          {dirty ? (
            <button type="button" onClick={rematch} className="w-full rounded-xl border border-white/20 py-2 text-sm font-bold text-white">
              Match again
            </button>
          ) : null}
          <SlipCheck legs={kept.map(checkLegOf)} />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={!ready.length || sideMissing > 0} onClick={breakDown} className="rounded-xl bg-[color:var(--gold)] py-2.5 text-sm font-black text-black disabled:opacity-40">
              Break it down{ready.length ? ` (${Math.min(6, ready.length)})` : ""}
            </button>
            <button type="button" disabled={!kept.length || tracking || sideMissing > 0} onClick={() => void track()} className="rounded-xl bg-[color:var(--plus)] py-2.5 text-sm font-black text-black disabled:opacity-40">
              {tracking ? "Saving…" : tracked && trackNote?.kind !== "err" ? "Tracked ✓" : "Track it"}
            </button>
          </div>
          {sideMissing ? <p className="text-[12px] font-bold text-[color:var(--minus)]" role="alert" data-testid="side-missing">Pick Over or Under on {sideMissing === 1 ? "the red row" : `the ${sideMissing} red rows`} first.</p> : null}
          <p className="text-[11px] text-zinc-500">Break it down checks the numbers. Track it saves the slip to your Log and Live.</p>
          {trackNote ? (
            <p className={"text-xs " + (trackNote.kind === "err" ? "text-[color:var(--minus)]" : trackNote.kind === "ok" ? "text-[color:var(--plus)]" : "text-amber-200")} role="status">
              {trackNote.text}{" "}
              {tracked && trackNote.kind !== "err" ? <Link href="/lines/portfolio" className="underline">Open Log</Link> : null}
              {trackNote.kind === "err" ? (
                <button type="button" className="font-black underline" onClick={() => void track()}>Retry</button>
              ) : null}
            </p>
          ) : tracked ? (
            <p className="text-xs text-zinc-300">
              Saved to your <Link href="/lines/portfolio" className="underline">Log</Link>.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Periods a prop can count in for this league. Unknown league: quarters and halves. */
function periodChoices(league: string): PeriodCode[] {
  if (league === "nhl") return ["1P", "2P", "3P"];
  if (league === "ncaam") return ["1H", "2H"];
  if (["mlb", "atp", "wta", "ufc"].includes(league)) return [];
  return ["1Q", "2Q", "3Q", "4Q", "1H", "2H"];
}
