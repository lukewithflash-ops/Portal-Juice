"use client";

import PlayerName from "@/components/PlayerName";
import { NoteTag, PastNotes } from "@/components/Notes";
import HitChip from "@/components/HitChip";
import dynamic from "next/dynamic";

const HitRatePanel = dynamic(() => import("@/components/HitRatePanel").then((m) => m.HitRatePanel), { ssr: false, loading: () => <div className="skel h-40 rounded-xl" /> });
import { matchupKey } from "@/lib/notesCore";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  LEAN_NOTE,
  pendingMessage,
  STAT_OPTIONS,
  breakdownView,
  statLabel,
  leanFill,
  legLabel,
  legsFromParam,
  statFromMarket,
  type LegInput,
  type LegKind,
  type LegReport,
  injuryNote,
  type ParlayReport,
} from "@/lib/breakdown";
import { americanNumber } from "@/lib/detail";
import { ptTime } from "@/lib/time";
import Mark from "@/components/Mark";
import { StatTipLine } from "@/components/StatsExtras";
import SlipImport from "@/components/SlipImport";
import AskChat from "@/components/AskChat";
import { pickFromLeg } from "@/lib/legPick";
import { saveMessageClass, savePicksToLog } from "@/lib/savePicks";

type GameOpt = {
  id: string;
  league: string;
  leagueLabel: string;
  start: string;
  state: "pre" | "in" | "post";
  detail: string;
  day: string;
  away: { abbr: string; name: string; logo: string | null };
  home: { abbr: string; name: string; logo: string | null };
  price: {
    total: number | null;
    spreadHome: number | null;
    homeMl: string | null;
    awayMl: string | null;
    overJuice: string | null;
    underJuice: string | null;
    homeSpreadJuice: string | null;
    awaySpreadJuice: string | null;
  } | null;
};

type Roster = {
  players: { id: string; name: string; team: string; pos: string | null }[];
  props: { athleteId: string; name: string; team: string; market: string; line: string; openLine: string | null }[];
};

type Result = { reports: (LegReport | { error: string })[]; parlay: ParlayReport | null; fetchedAt: string };

const KINDS: { id: LegKind; label: string }[] = [
  { id: "spread", label: "Spread" },
  { id: "total", label: "Total" },
  { id: "moneyline", label: "Moneyline" },
  { id: "prop", label: "Player prop" },
];
const STORE = "pj-check-v1";
const PROP_LEAGUES = new Set(Object.keys(STAT_OPTIONS));

const firstNum = (s: string | null | undefined) => {
  const m = /-?\d+(?:\.\d+)?/.exec(s ?? "");
  return m ? Number(m[0]) : null;
};

export default function CheckClient() {
  const params = useSearchParams();
  const [games, setGames] = useState<GameOpt[] | null>(null);
  // Legs: link first, then this device. This component renders in the browser only (search params).
  const [legs, setLegs] = useState<LegInput[]>(() => {
    const fromLink = legsFromParam(params.get("l"));
    if (fromLink.length || typeof window === "undefined") return fromLink;
    try {
      return legsFromParam(localStorage.getItem(STORE));
    } catch {
      return [];
    }
  });
  const [gameKey, setGameKey] = useState("");
  const [kind, setKind] = useState<LegKind>("spread");
  const [side, setSide] = useState<"home" | "away">("home");
  const [pick, setPick] = useState<"over" | "under">("over");
  const [line, setLine] = useState("");
  const [odds, setOdds] = useState("");
  const [rosters, setRosters] = useState<Record<string, Roster>>({});
  const [athlete, setAthlete] = useState("");
  const [stat, setStat] = useState("");
  const [openLine, setOpenLine] = useState<number | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoRan = useRef(false);
  const [importOpen, setImportOpen] = useState(() => params.get("import") === "1");
  const [saving, setSaving] = useState(false);
  const [saveNote, setSaveNote] = useState<{ text: string; kind: "ok" | "warn" | "err" } | null>(null);

  useEffect(() => {
    fetch("/api/check/games")
      .then((r) => r.json())
      .then((d: { games: GameOpt[] }) => {
        setGames(d.games ?? []);
        const want = new URLSearchParams(window.location.search).get("g");
        if (want && (d.games ?? []).some((g) => `${g.league}/${g.id}` === want)) setGameKey(want);
      })
      .catch(() => setGames([]));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify(legs));
    } catch {
      /* ignore */
    }
  }, [legs]);

  const game = useMemo(() => games?.find((g) => `${g.league}/${g.id}` === gameKey) ?? null, [games, gameKey]);
  const gameOf = useCallback((l: LegInput) => games?.find((g) => g.league === l.league && g.id === l.gameId) ?? null, [games]);

  // Prefill line and price from the posted numbers when the leg type changes.
  function prefill(g: GameOpt | null, kind: LegKind, side: "home" | "away", pick: "over" | "under") {
    if (!g) return;
    const p = g.price;
    setOdds("");
    if (kind === "spread") {
      const s = p?.spreadHome;
      setLine(s != null ? String(side === "home" ? s : -s) : "");
      const j = side === "home" ? p?.homeSpreadJuice : p?.awaySpreadJuice;
      const n = americanNumber(j ?? null);
      setOdds(n != null ? String(n) : "");
    } else if (kind === "total") {
      setLine(p?.total != null ? String(p.total) : "");
      const n = americanNumber((pick === "over" ? p?.overJuice : p?.underJuice) ?? null);
      setOdds(n != null ? String(n) : "");
    } else if (kind === "moneyline") {
      setLine("");
      const n = americanNumber((side === "home" ? p?.homeMl : p?.awayMl) ?? null);
      setOdds(n != null ? String(n) : "");
    }
  }

  const rosterKey = game && kind === "prop" ? `${game.league}/${game.id}` : null;
  useEffect(() => {
    if (!rosterKey || rosters[rosterKey]) return;
    let dead = false;
    const [lg, id] = rosterKey.split("/");
    fetch(`/api/check/players?league=${lg}&id=${id}`)
      .then((r) => r.json())
      .then((d: Roster) => !dead && setRosters((m) => ({ ...m, [rosterKey]: { players: d.players ?? [], props: d.props ?? [] } })))
      .catch(() => !dead && setRosters((m) => ({ ...m, [rosterKey]: { players: [], props: [] } })));
    return () => {
      dead = true;
    };
  }, [rosterKey, rosters]);
  const roster = rosterKey ? rosters[rosterKey] ?? null : null;

  function chooseGame(key: string) {
    setGameKey(key);
    setAthlete("");
    const g = games?.find((x) => `${x.league}/${x.id}` === key) ?? null;
    const k = g && kind === "prop" && !PROP_LEAGUES.has(g.league) ? "spread" : kind;
    setKind(k);
    prefill(g, k, side, pick);
  }
  function chooseKind(k: LegKind) {
    setKind(k);
    prefill(game, k, side, pick);
  }
  function chooseSide(v: "home" | "away") {
    setSide(v);
    prefill(game, kind, v, pick);
  }
  function choosePick(v: "over" | "under") {
    setPick(v);
    if (kind !== "prop") prefill(game, kind, side, v);
  }

  const postedProps = useMemo(
    () => (roster && game ? roster.props.filter((p) => statFromMarket(game.league, p.market)) : []),
    [roster, game]
  );

  function choosePosted(i: string) {
    if (!game) return;
    const p = postedProps[Number(i)];
    if (!p) return;
    setAthlete(p.athleteId);
    setStat(statFromMarket(game.league, p.market) ?? "");
    const n = firstNum(p.line);
    setLine(n != null ? String(n) : "");
    setPick(/^u/i.test(p.line) ? "under" : "over");
    setOpenLine(firstNum(p.openLine));
  }

  function addLeg() {
    setError(null);
    if (!game) return setError("Pick a game first.");
    const n = line.trim() === "" ? null : Number(line);
    const o = odds.trim() === "" ? null : Number(odds);
    if (n !== null && !Number.isFinite(n)) return setError("Line must be a number.");
    if (o !== null && (!Number.isFinite(o) || (o > -100 && o < 100))) return setError("Odds are American: -110, +150…");
    const leg: LegInput = { league: game.league, gameId: game.id, kind, odds: o };
    if (kind === "spread" || kind === "moneyline") leg.side = side;
    if (kind === "spread") leg.line = n;
    if (kind === "total") {
      leg.pick = pick;
      leg.line = n;
    }
    if (kind === "prop") {
      const who = roster?.players.find((p) => p.id === athlete) ?? roster?.props.find((p) => p.athleteId === athlete);
      if (!athlete || !who) return setError("Pick a player.");
      if (!stat) return setError("Pick a stat.");
      if (n === null) return setError("Add the line.");
      Object.assign(leg, { athleteId: athlete, athleteName: who.name, stat, line: n, pick, openLine });
    }
    if (legs.length >= 6) return setError("Six legs max.");
    setLegs((ls) => [...ls, leg]);
    setResult(null);
  }

  const analyze = useCallback(
    async (list: LegInput[]) => {
      if (!list.length) return;
      setBusy(true);
      setError(null);
      try {
        const r = await fetch("/api/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ legs: list }) });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error ?? "Could not check that.");
        setResult(d as Result);
        requestAnimationFrame(() => document.getElementById("check-results")?.scrollIntoView({ behavior: "smooth", block: "start" }));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not check that.");
      } finally {
        setBusy(false);
      }
    },
    []
  );

  // A link with legs runs right away.
  useEffect(() => {
    if (autoRan.current || !params.get("l") || !legs.length) return;
    autoRan.current = true;
    void analyze(legs);
  }, [legs, params, analyze]);

  const byDay = useMemo(() => {
    const m = new Map<string, GameOpt[]>();
    for (const g of games ?? []) {
      if (g.state === "post") continue;
      m.set(g.day, [...(m.get(g.day) ?? []), g]);
    }
    return [...m.entries()];
  }, [games]);

  const teamsOf = (l: LegInput) => {
    const g = gameOf(l);
    return g ? { home: g.home.abbr, away: g.away.abbr } : undefined;
  };

  async function saveToLog() {
    if (!legs.length || saving) return;
    setSaving(true);
    setSaveNote(null);
    try {
      const picks = legs.map((l) => pickFromLeg(l, teamsOf(l) ?? { home: "", away: "" }));
      const r = await savePicksToLog(picks);
      setSaveNote({ text: r.message, kind: saveMessageClass(r) });
    } catch {
      setSaveNote({ text: "Couldn't save. Retry.", kind: "err" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <section className="foil-tile p-4" aria-label="Import a slip">
        <button type="button" className="flex w-full items-center justify-between text-left" aria-expanded={importOpen} onClick={() => setImportOpen((v) => !v)}>
          <span className="text-sm font-black text-white">📷 Import your slip</span>
          <span className="text-xs text-zinc-400">{importOpen ? "Hide" : "Photo, link, or text"}</span>
        </button>
        {importOpen ? (
          <div className="mt-3">
            <SlipImport
              compact
              onBreakDown={(ls) => {
                setLegs(ls);
                setResult(null);
                void analyze(ls);
              }}
            />
          </div>
        ) : null}
      </section>
      <section className="foil-tile space-y-3 p-4" aria-label="Build a leg">
        <label className="block">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">Game</span>
          <select className="field w-full" value={gameKey} onChange={(e) => chooseGame(e.target.value)} aria-label="Game">
            <option value="">{games === null ? "Loading the slate…" : byDay.length ? "Pick a game" : "No games on the slate"}</option>
            {byDay.map(([day, gs]) => (
              <optgroup key={day} label={day}>
                {gs.map((g) => (
                  <option key={`${g.league}/${g.id}`} value={`${g.league}/${g.id}`}>
                    {g.leagueLabel} · {g.away.abbr} @ {g.home.abbr} · {g.state === "in" ? "Live" : ptTime(g.start)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-4 gap-1" role="group" aria-label="Leg type">
          {KINDS.map((k) => {
            const off = k.id === "prop" && game !== null && !PROP_LEAGUES.has(game.league);
            return (
              <button
                key={k.id}
                type="button"
                disabled={off}
                onClick={() => chooseKind(k.id)}
                aria-pressed={kind === k.id}
                className={`rounded-lg border px-1 py-2 text-[11px] font-bold ${
                  kind === k.id ? "border-[color:var(--plus)] bg-[color:var(--plus)]/15 text-white" : "border-zinc-700/70 text-zinc-400"
                } disabled:opacity-30`}
              >
                {k.label}
              </button>
            );
          })}
        </div>

        {game && (kind === "spread" || kind === "moneyline") ? (
          <Seg
            value={side}
            onChange={(v) => chooseSide(v as "home" | "away")}
            options={[
              { id: "away", label: game.away.abbr },
              { id: "home", label: game.home.abbr },
            ]}
          />
        ) : null}

        {kind === "prop" && game ? (
          <div className="space-y-2">
            {postedProps.length ? (
              <select className="field w-full" defaultValue="" onChange={(e) => choosePosted(e.target.value)} aria-label="Posted prop">
                <option value="">Posted props ({postedProps.length})</option>
                {postedProps.map((p, i) => (
                  <option key={`${p.athleteId}-${p.market}`} value={i}>
                    {p.name} · {p.market} {p.line}
                  </option>
                ))}
              </select>
            ) : null}
            <div className="grid grid-cols-2 gap-2">
              <select className="field" value={athlete} onChange={(e) => setAthlete(e.target.value)} aria-label="Player">
                <option value="">{roster ? "Player" : "Loading players…"}</option>
                {[game.away.abbr, game.home.abbr].map((t) => (
                  <optgroup key={t} label={t}>
                    {(roster?.players ?? [])
                      .filter((p) => p.team === t)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                          {p.pos ? ` · ${p.pos}` : ""}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
              <select className="field" value={stat} onChange={(e) => setStat(e.target.value)} aria-label="Stat">
                <option value="">Stat</option>
                {(STAT_OPTIONS[game.league] ?? []).map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
              {stat ? <StatTipLine market={(STAT_OPTIONS[game.league] ?? []).find((o) => o.key === stat)?.label ?? stat} /> : null}
            </div>
          </div>
        ) : null}

        {kind === "total" || kind === "prop" ? (
          <Seg
            value={pick}
            onChange={(v) => choosePick(v as "over" | "under")}
            options={[
              { id: "over", label: "Over" },
              { id: "under", label: "Under" },
            ]}
          />
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          {kind !== "moneyline" ? (
            <label className="block">
              <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">Line</span>
              <input className="field w-full" inputMode="decimal" value={line} onChange={(e) => setLine(e.target.value)} placeholder={kind === "spread" ? "-3.5" : "24.5"} />
            </label>
          ) : (
            <span />
          )}
          <label className="block">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500"><span className="web-only">Odds (optional)</span><span className="native-only">Price (optional)</span></span>
            <input className="field w-full" inputMode="numeric" value={odds} onChange={(e) => setOdds(e.target.value)} placeholder="-110" />
          </label>
        </div>

        <button
          type="button"
          onClick={addLeg}
          className="w-full rounded-xl border border-purple-400/60 bg-purple-500/20 px-4 py-2.5 text-sm font-bold text-white hover:bg-purple-500/30"
        >
          Add leg
        </button>
      </section>

      {legs.length ? (
        <section aria-label="Legs" className="space-y-2">
          <div className="flex items-baseline justify-between">
            <h2 className="text-xs font-bold uppercase tracking-[0.22em] text-purple-200/80">{legs.length > 1 ? `Parlay · ${legs.length} legs` : "Leg"}</h2>
            <button type="button" className="text-[11px] text-zinc-500 hover:text-zinc-300" onClick={() => (setLegs([]), setResult(null))}>
              Clear
            </button>
          </div>
          <ul className="space-y-1.5">
            {legs.map((l, i) => {
              const g = gameOf(l);
              return (
                <li key={i} className="panel flex items-center gap-2 rounded-xl px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-[color:var(--flat)]">{legLabel(l, teamsOf(l))}</div>
                    <div className="truncate text-[11px] text-zinc-500">
                      {g ? `${g.leagueLabel} · ${g.away.abbr} @ ${g.home.abbr}` : l.league.toUpperCase()}
                      {l.odds != null ? ` · ${l.odds > 0 ? "+" : ""}${l.odds}` : ""}
                    </div>
                  </div>
                  {l.kind !== "moneyline" ? (
                    <input
                      key={`${i}-${l.line ?? ""}`}
                      className="field flex-none text-center"
                      style={{ width: 76 }}
                      inputMode="decimal"
                      placeholder="Line"
                      aria-label="Line"
                      defaultValue={l.line ?? ""}
                      onBlur={(e) => {
                        const t = e.target.value.trim();
                        const v = t === "" ? null : Number(t);
                        if (v !== l.line && (v === null || Number.isFinite(v))) {
                          setLegs((ls) => ls.map((x, j) => (j === i ? { ...x, line: v } : x)));
                          setResult(null);
                        }
                      }}
                    />
                  ) : null}
                  <button
                    type="button"
                    aria-label="Remove leg"
                    className="px-2 text-zinc-500 hover:text-white"
                    onClick={() => (setLegs((ls) => ls.filter((_, j) => j !== i)), setResult(null))}
                  >
                    ✕
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => analyze(legs)}
              disabled={busy}
              className="rounded-xl bg-[color:var(--plus)] px-4 py-3 text-sm font-black text-black disabled:opacity-60"
            >
              {busy ? "Pulling the numbers…" : legs.length > 1 ? <>Break down the <span className="web-only">parlay</span><span className="native-only">slip</span></> : "Break it down"}
            </button>
            <button
              type="button"
              onClick={() => void saveToLog()}
              disabled={saving}
              className="rounded-xl border border-[color:var(--gold)]/70 bg-[color:var(--gold)]/15 px-4 py-3 text-sm font-black text-[color:var(--flat)] disabled:opacity-60"
              data-testid="check-save-log"
            >
              {saving ? "Saving…" : "Add to Log & Live"}
            </button>
          </div>
          {saveNote ? (
            <p className={"text-sm " + (saveNote.kind === "err" ? "text-[color:var(--minus)]" : saveNote.kind === "ok" ? "text-[color:var(--plus)]" : "text-amber-200")} role="status">
              {saveNote.text}
              {saveNote.kind === "err" ? (
                <>
                  {" "}
                  <button type="button" className="font-black underline" onClick={() => void saveToLog()}>
                    Retry
                  </button>
                </>
              ) : null}
            </p>
          ) : (
            <p className="text-[11px] text-zinc-500">Break it down checks the numbers. Add to Log &amp; Live saves every leg so it shows on Live and in your Log.</p>
          )}
        </section>
      ) : null}

      {error ? <p className="text-sm text-[color:var(--minus)]">{error}</p> : null}

      {result ? (
        <section id="check-results" className="scroll-mt-28 space-y-3" aria-label="Breakdown">
          {result.parlay && result.parlay.legs > 1 ? <ParlayPanel p={result.parlay} reports={result.reports} /> : null}
          {result.reports.map((r, i) =>
            "error" in r ? (
              <p key={i} className="panel rounded-xl px-4 py-3 text-sm text-zinc-400">
                Leg {i + 1}: {r.error}
              </p>
            ) : (
              <LegPanel
                key={i}
                r={r}
                flag={result.parlay?.weakest === i ? "weakest" : result.parlay?.strongest === i ? "strongest" : null}
              />
            )
          )}
          <p className="text-[11px] text-zinc-500">Numbers pulled {ptTime(result.fetchedAt)} from ESPN.</p>
          <AskAboutParlay result={result} />
        </section>
      ) : null}
    </div>
  );
}

function Seg({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { id: string; label: string }[] }) {
  return (
    <div className="grid grid-cols-2 gap-1" role="group">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          aria-pressed={value === o.id}
          className={`rounded-lg border px-2 py-2 text-sm font-bold ${
            value === o.id ? "border-purple-400 bg-purple-500/25 text-white" : "border-zinc-700/70 text-zinc-400"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const LEAN_WORD: Record<LegReport["lean"], string> = {
  strong: "Strongest lean",
  good: "Leans good",
  neutral: "Even",
  bad: "Leans bad",
  none: "Not enough data",
};

function leanColor(lean: LegReport["lean"]) {
  return lean === "strong" ? "var(--gold)" : lean === "good" ? "var(--plus)" : lean === "bad" ? "var(--minus)" : "var(--push)";
}

export function LeanMeter({ r }: { r: LegReport }) {
  const c = leanColor(r.lean);
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-[11px] font-black uppercase tracking-wider" style={{ color: c }}>
          {r.verdict ?? LEAN_WORD[r.lean]}
        </span>
        {r.lean !== "none" ? (
          <span className="tabular text-[11px] text-zinc-500">
            {r.pros.length + (r.hidden?.pros ?? 0)} pro{r.pros.length + (r.hidden?.pros ?? 0) === 1 ? "" : "s"} · {r.cons.length + (r.hidden?.cons ?? 0)} con{r.cons.length + (r.hidden?.cons ?? 0) === 1 ? "" : "s"}
          </span>
        ) : null}
      </div>
      <div className="relative mt-1 h-2 overflow-hidden rounded-full bg-zinc-800" role="meter" aria-valuemin={-5} aria-valuemax={5} aria-valuenow={r.score} aria-label="Lean">
        <div className="absolute inset-y-0 left-1/2 w-px bg-zinc-600" />
        {r.lean !== "none" ? (
          <div className="h-full rounded-full transition-all" style={{ width: `${leanFill(r.score)}%`, background: c, boxShadow: `0 0 10px ${c}` }} />
        ) : null}
      </div>
      <p className="mt-1 text-[10px] text-zinc-500">{LEAN_NOTE}</p>
    </div>
  );
}

function pairOf(r: LegReport) {
  const m = /\b([A-Z0-9]{2,5}) (?:@|vs\.?) ([A-Z0-9]{2,5})\b/.exec(r.sub);
  return m ? <NoteTag matchup={matchupKey(r.league, m[1], m[2])} label={`${m[1]} vs ${m[2]}`} /> : null;
}

/** Injury-risk flag: real ESPN injury-report status, plus how Polymarket US settles a leg if he does not play. */
export function InjuryRisk({ r }: { r: LegReport }) {
  const inj = r.injury;
  if (!inj) return null;
  const out = inj.level === "out" || inj.level === "doubtful";
  return (
    <div className="rounded-xl border px-3 py-2" style={{ borderColor: out ? "var(--minus)" : "var(--gold)", background: out ? "rgba(255,59,92,0.08)" : "rgba(245,197,66,0.07)" }} data-testid="injury-risk" data-level={inj.level}>
      <p className={`text-[11px] font-black uppercase tracking-[0.16em] ${out ? "text-[color:var(--minus)]" : "tone-gold"}`}>⚠ Injury risk · {inj.status}</p>
      <p className="mt-0.5 text-[12px] leading-snug text-zinc-300">On the ESPN injury report. {injuryNote(r.league)}</p>
    </div>
  );
}

function LegPanel({ r, flag }: { r: LegReport; flag: "weakest" | "strongest" | null }) {
  const [open, setOpen] = useState(false);
  const edge = flag === "strongest" ? "gold-edge" : "";
  return (
    <article className={`rounded-2xl ${edge}`} style={flag === "weakest" ? { boxShadow: "0 0 0 1.5px var(--minus)" } : undefined}>
      <div className="foil-tile space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          {r.mark ? <Mark team={r.mark.abbr} headshotUrl={r.mark.img} label={r.title} size={40} contain={r.mark.logo} /> : null}
          <div className="min-w-0 flex-1">
            {flag ? (
              <span className={`block text-[10px] font-black uppercase tracking-[0.2em] ${flag === "strongest" ? "tone-gold" : "text-[color:var(--minus)]"}`}>
                {flag === "strongest" ? "Strongest leg" : "Weakest leg"}
              </span>
            ) : null}
            <h3 className="text-[15px] font-bold text-[color:var(--flat)]">
              {r.player && r.league ? <PlayerName league={r.league} id={r.player.id ?? null} name={r.player.name} gameId={r.gameId || null}>{r.title}</PlayerName> : r.title} {r.player ? <NoteTag player={r.player} /> : null}{" "}
              {r.heat ? <HitChip req={{ league: r.league, athleteId: r.heat.athleteId, stat: r.heat.stat, line: r.heat.line }} /> : null}
            </h3>
            <p className="text-[11px] text-zinc-500">
              {r.sub} {pairOf(r)}
            </p>
          </div>
          {r.implied != null ? (
            <div className="text-right">
              <span className="tabular block text-lg font-black text-[color:var(--flat)]">{Math.round(r.implied * 100)}%</span>
              <span className="block text-[10px] uppercase tracking-wider text-zinc-500">
                implied {r.odds != null ? `(${r.odds > 0 ? "+" : ""}${r.odds})` : ""}
              </span>
            </div>
          ) : null}
        </div>
        {r.injury ? <InjuryRisk r={r} /> : null}
        {r.player ? <PastNotes name={r.player.name} id={r.player.id} /> : null}
        {r.rates ? <PlayerStrip r={r} /> : null}
        {r.heat ? <HitRateToggle r={r} /> : null}
        {breakdownView(r) === "pending" ? (
          <p className="text-[13px] text-zinc-400" data-testid="breakdown-pending">{pendingMessage(r)}</p>
        ) : (
          <>
            {breakdownView(r) === "full" ? <LeanMeter r={r} /> : <p className="text-[12px] font-semibold text-zinc-300">What ESPN has so far</p>}
            {r.pros.length || r.cons.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {r.pros.length ? <PointList title="Pros" tone="plus" start={1} items={r.pros.map((p) => p.text)} /> : null}
                {r.cons.length ? <PointList title="Cons" tone="minus" start={r.pros.length + 1} items={r.cons.map((p) => p.text)} /> : null}
              </div>
            ) : null}
            {r.hidden && r.hidden.pros + r.hidden.cons > 0 ? (
              <a href="/vip" className="web-only block rounded-xl border border-[color:var(--gold)]/40 px-3 py-2 text-[12px] font-bold text-[color:var(--gold)]" data-testid="breakdown-more">
                🔒 {r.hidden.pros + r.hidden.cons} more reason{r.hidden.pros + r.hidden.cons === 1 ? "" : "s"} ({r.hidden.pros} for, {r.hidden.cons} against). VIP sees every one →
              </a>
            ) : null}
            {r.facts.length ? (
              breakdownView(r) === "facts" ? (
                <dl className="space-y-1.5 border-t border-zinc-800 pt-2">
                  {r.facts.map((f, i) => (
                    <div key={i} className="text-[12px] leading-snug">
                      <dt className="font-bold text-zinc-300">{f.label}</dt>
                      <dd className="tabular text-zinc-400">{f.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <>
                  <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="text-[12px] font-semibold text-purple-200/80">
                    {open ? "Hide the numbers" : `The numbers (${r.facts.length})`}
                  </button>
                  {open ? (
                    <dl className="space-y-1.5 border-t border-zinc-800 pt-2">
                      {r.facts.map((f, i) => (
                        <div key={i} className="text-[12px] leading-snug">
                          <dt className="font-bold text-zinc-300">{f.label}</dt>
                          <dd className="tabular text-zinc-400">{f.value}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </>
              )
            ) : null}
          </>
        )}
      </div>
    </article>
  );
}

function RateChip({ label, hit, n }: { label: string; hit: number; n: number }) {
  const rate = hit / n;
  const color = rate >= 0.6 ? "var(--plus)" : rate <= 0.4 ? "var(--minus)" : "var(--flat)";
  return (
    <div className="rounded-lg bg-white/5 px-2 py-1.5 text-center">
      <div className="text-[9px] font-black uppercase tracking-wider text-zinc-500">{label}</div>
      <div className="tabular text-[14px] font-black" style={{ color }}>{hit}/{n}</div>
    </div>
  );
}

/** The player's own numbers for this exact stat: line, hit rates, season average, opponent rank, one-line read. */
function PlayerStrip({ r }: { r: LegReport }) {
  const x = r.rates!;
  const live = r.gameState === "in";
  return (
    <div className="rounded-xl border border-white/10 bg-black/20 p-2.5" data-testid="breakdown-player">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[12px] font-black text-white">
          {x.pick === "over" ? "Over" : "Under"} {x.line} {(r.statName ?? "").toLowerCase()}
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">{live ? "Live" : r.gameState === "post" ? "Final" : "Hit rate for this stat"}</span>
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1.5">
        {x.l5 ? <RateChip label="L5" hit={x.l5.hit} n={x.l5.n} /> : null}
        {x.l10 ? <RateChip label="L10" hit={x.l10.hit} n={x.l10.n} /> : null}
        {x.l20 ? <RateChip label={`L${x.l20.n}`} hit={x.l20.hit} n={x.l20.n} /> : null}
        {x.vsOpp ? <RateChip label={`vs ${x.vsOpp.opp}`} hit={x.vsOpp.hit} n={x.vsOpp.n} /> : null}
      </div>
      <p className="mt-2 text-[12px] leading-snug text-zinc-300">
        {x.season ? <>Season avg <b className="tabular text-white">{x.season.avg}</b> over {x.season.n} games. </> : null}
        {x.oppRank ? x.oppRank.text + "." : "Opponent rank for this stat: not on ESPN."}
      </p>
      {r.read ? <p className="mt-1 text-[12px] font-semibold leading-snug text-[color:var(--gold)]" data-testid="breakdown-read">{r.read}</p> : null}
    </div>
  );
}

function HitRateToggle({ r }: { r: LegReport }) {
  const [open, setOpen] = useState(false);
  if (!r.heat) return null;
  const h = r.heat;
  return (
    <div data-testid="breakdown-hitrates">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="press rounded-full border border-purple-400/50 px-3 py-1 text-[12px] font-bold text-purple-100">
        {open ? "Hide hit rates" : "📊 Hit rates · L5 / L10 / L20 / vs opp"}
      </button>
      {open ? (
        <div className="mt-2">
          <HitRatePanel prop={{ league: r.league, athleteId: h.athleteId, stat: h.stat, statLabel: statLabel(r.league, h.stat), line: h.line, side: h.under ? "under" : "over", gameId: r.gameId || null, name: r.player?.name }} />
        </div>
      ) : null}
    </div>
  );
}

function PointList({ title, tone, items, start = 1 }: { title: string; tone: "plus" | "minus"; items: string[]; start?: number }) {
  const color = tone === "plus" ? "var(--plus)" : "var(--minus)";
  return (
    <div>
      <h4 className="text-[10px] font-black uppercase tracking-[0.2em]" style={{ color }}>
        {title}
      </h4>
      <ul className="mt-1 space-y-1">
        {items.map((t, i) => (
          <li key={i} className="flex gap-1.5 text-[13px] leading-snug text-zinc-200">
            <span className="font-black" style={{ color }}>
              {start + i}.{tone === "plus" ? "+" : "−"}
            </span>
            <span>{t}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ParlayPanel({ p, reports }: { p: ParlayReport; reports: Result["reports"] }) {
  const name = (i: number | null) => {
    if (i === null) return null;
    const r = reports.filter((x): x is LegReport => !("error" in x))[i];
    return r?.title ?? null;
  };
  return (
    <article className="foil-tile space-y-2 p-4">
      <span className="block text-[10px] font-black uppercase tracking-[0.2em] text-purple-200/80"><span className="web-only">Parlay</span><span className="native-only">Slip</span></span>
      <div className="flex items-end justify-between gap-3">
        <div>
          <span className="tabular block text-4xl font-black text-[color:var(--flat)]">{p.combined != null ? `${(p.combined * 100).toFixed(1)}%` : "—"}</span>
          <span className="block text-[10px] uppercase tracking-wider text-zinc-500">combined implied</span>
        </div>
        <span className="text-right text-[11px] text-zinc-500">
          {p.priced} of {p.legs} legs priced
        </span>
      </div>
      <p className="text-[13px] leading-snug text-zinc-300">{p.summary}</p>
      {name(p.strongest) ? (
        <p className="text-[12px]">
          <span className="font-black tone-gold">Strongest:</span> <span className="text-zinc-200">{name(p.strongest)}</span>
        </p>
      ) : null}
      {name(p.weakest) ? (
        <p className="text-[12px]">
          <span className="font-black text-[color:var(--minus)]">Weakest:</span> <span className="text-zinc-200">{name(p.weakest)}</span>
        </p>
      ) : null}
      {p.sameGame ? <p className="text-[11px] text-zinc-500">Same-game legs move together; the product is a rough guide only.</p> : null}
    </article>
  );
}

/** "Ask Portal AI about this parlay": the breakdown on screen goes along as context. */
function AskAboutParlay({ result }: { result: Result }) {
  const [open, setOpen] = useState(false);
  const context = useMemo(() => {
    const lines = result.reports.map((r, i) =>
      "error" in r
        ? `Leg ${i + 1}: ${r.error}`
        : `Leg ${i + 1}: ${r.title} (${r.sub}). Lean ${r.lean}, score ${r.score}${r.implied != null ? `, ${Math.round(r.implied * 100)}% implied` : ""}. Pros: ${r.pros.map((p) => p.text).join("; ") || "none"}. Cons: ${r.cons.map((p) => p.text).join("; ") || "none"}. Facts: ${r.facts.map((f) => `${f.label}: ${f.value}`).join("; ")}`
    );
    if (result.parlay) lines.push(`Parlay: ${result.parlay.summary}`);
    return `Breakdown on screen (numbers pulled ${result.fetchedAt}):\n${lines.join("\n")}`;
  }, [result]);
  return open ? (
    <AskChat storeKey="pj-ask:parlay" context={context} compact suggestions={["Which leg is the weakest and why?", "Summarize this parlay in 3 bullets", "What would make the weakest leg better?"]} />
  ) : (
    <button type="button" onClick={() => setOpen(true)} className="ask-panel flex w-full items-center gap-2 rounded-2xl px-3 py-2.5 text-left text-sm font-black text-white">
      <span className="portal-ring" aria-hidden style={{ ["--glow" as string]: "#a855f7" }} />
      <span className="web-only">Ask Portal AI about this parlay</span><span className="native-only">Ask Portal AI about this slip</span>
    </button>
  );
}
