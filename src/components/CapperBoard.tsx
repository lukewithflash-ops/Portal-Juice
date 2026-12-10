import { ptDayTime } from "@/lib/time";
import { formatUnits } from "@/lib/officialRecord";
import { am, capperCurve, capperPickText, capperTally, pickUnits, type CapperPick } from "@/lib/capper";
import CapperDelete from "@/components/CapperDelete";

const tone = (r: CapperPick["result"]) => (r === "win" ? "bg-[color:var(--gold)] text-black" : r === "loss" ? "bg-[color:var(--minus)] text-white" : "bg-white/15 text-white");
const letter = (r: CapperPick["result"]) => (r === "win" ? "W" : r === "loss" ? "L" : "P");

function Stat({ label, value, sub, hideNative }: { label: string; value: string; sub?: string; hideNative?: boolean }) {
  return (
    <div className={"foil-tile rounded-2xl p-3" + (hideNative ? " web-only" : "")}>
      <div className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">{label}</div>
      <div className="mt-1 text-xl font-black tabular text-[color:var(--flat)]">{value}</div>
      {sub ? <div className="mt-0.5 text-[11px] font-bold text-zinc-400">{sub}</div> : null}
    </div>
  );
}

/** Units over time, plain SVG (no chart library). */
function Curve({ picks }: { picks: CapperPick[] }) {
  const pts = capperCurve(picks);
  if (pts.length < 2) return <div className="foil-tile rounded-2xl p-4 text-center text-[12px] text-zinc-500">The units chart starts after the first graded pick.</div>;
  const W = 320, H = 110, pad = 8;
  const vals = pts.map((p) => p.cum);
  const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals), span = hi - lo || 1;
  const x = (i: number) => pad + (i * (W - pad * 2)) / (pts.length - 1);
  const y = (v: number) => H - pad - ((v - lo) / span) * (H - pad * 2);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.cum).toFixed(1)}`).join(" ");
  const up = vals[vals.length - 1] >= 0;
  const color = up ? "var(--portal-green)" : "var(--minus)";
  return (
    <section className="web-only foil-tile rounded-2xl p-3" data-testid="capper-curve">
      <div className="mb-1 flex items-baseline justify-between">
        <h2 className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">Units over time</h2>
        <span className="text-[12px] font-black tabular" style={{ color }}>{formatUnits(vals[vals.length - 1])}u</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-28 w-full" role="img" aria-label={`Units over ${pts.length - 1} graded picks`}>
        <line x1={pad} x2={W - pad} y1={y(0)} y2={y(0)} stroke="rgba(255,255,255,0.15)" strokeDasharray="3 3" />
        <path d={`${d} L${x(pts.length - 1).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z`} fill={color} opacity={0.12} />
        <path d={d} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    </section>
  );
}

function Row({ p, canDel, masked }: { p: CapperPick; canDel?: boolean; masked?: boolean }) {
  const u = pickUnits(p);
  return (
    <li className="border-t border-white/10 py-3 first:border-t-0" data-testid="capper-row">
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[12px] font-black ${p.result ? tone(p.result) : "bg-purple-500/20 text-purple-200"}`}>{p.result ? letter(p.result) : "•"}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <div className="truncate text-[14px] font-black text-white">{masked ? "VIP pick" : `${capperPickText(p)} ${am(p.odds)}`}</div>
            <div className="web-only shrink-0 text-[12px] font-bold tabular text-zinc-300">{u == null ? `${p.units}u` : `${formatUnits(u)}u`}</div>
          </div>
          <div className="text-[11px] text-zinc-400">{p.leagueLabel} · {p.label}{p.final ? ` · Final ${p.final}` : ` · ${ptDayTime(p.start)}`}</div>
          {p.clv && (p.clv.pts != null || p.clv.pct != null) ? (
            <div className={`web-only text-[11px] font-bold ${p.clv.beat ? "text-[color:var(--portal-green)]" : p.clv.beat === false ? "text-[color:var(--minus)]" : "text-zinc-400"}`}>
              CLV {p.clv.pts != null && p.clv.pts !== 0 ? `${p.clv.pts > 0 ? "+" : ""}${p.clv.pts} pts` : p.clv.pct != null ? `${p.clv.pct > 0 ? "+" : ""}${p.clv.pct}%` : "even"} vs close {p.close?.line != null && p.market !== "ml" ? p.close.line : ""} {am(p.close?.odds)}
            </div>
          ) : null}
          {p.note && !masked ? <p className="mt-1 text-[12px] text-zinc-300">{p.note}</p> : null}
          <div className="mt-0.5 flex items-center gap-2 text-[10px] text-zinc-500">
            <span>Posted {ptDayTime(p.postedAt)}<span className="web-only"> · {p.units}u{p.provider === "DraftKings" ? " · DK price" : ""}</span></span>
            {canDel ? <CapperDelete id={p.id} /> : null}
          </div>
        </div>
      </div>
    </li>
  );
}

export function CapperSummary({ picks }: { picks: CapperPick[] }) {
  const t = capperTally(picks);
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="capper-summary">
      <Stat label="Record" value={`${t.w}-${t.l}-${t.p}`} sub={t.rate != null ? `${t.rate}% wins${t.streak ? ` · ${t.streak}` : ""}` : "No graded picks yet"} />
      <Stat hideNative label="Units" value={t.n ? `${formatUnits(t.units)}u` : "0.00u"} sub={`${t.risked}u risked`} />
      <Stat hideNative label="ROI" value={t.roi != null ? `${t.roi > 0 ? "+" : ""}${t.roi}%` : "—"} sub="Profit ÷ risked" />
      <Stat hideNative label="CLV" value={t.clvBeatPct != null ? `${t.clvBeatPct}%` : "—"} sub={t.clvN ? `Beat the close ${t.clvBeat}/${t.clvN}${t.clvAvgPct != null ? ` · avg ${t.clvAvgPct > 0 ? "+" : ""}${t.clvAvgPct}%` : ""}` : "Needs closing lines"} />
    </div>
  );
}

export function CapperBoard({ picks, deletable = [], maskVip = false }: { picks: CapperPick[]; deletable?: string[]; maskVip?: boolean }) {
  const pending = picks.filter((p) => !p.result).sort((a, b) => a.start.localeCompare(b.start));
  const graded = picks.filter((p) => p.result);
  return (
    <div className="space-y-4">
      <CapperSummary picks={picks} />
      <Curve picks={picks} />
      <section className="foil-tile rounded-2xl p-4" data-testid="capper-pending">
        <h2 className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">Pending · {pending.length}</h2>
        {pending.length ? <ul className="mt-1">{pending.map((p) => <Row key={p.id} p={p} canDel={deletable.includes(p.id)} masked={maskVip && p.vipOnly} />)}</ul> : <p className="mt-2 text-[12px] text-zinc-500">No open picks right now.</p>}
      </section>
      <section className="foil-tile rounded-2xl p-4" data-testid="capper-history">
        <h2 className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">Graded · {graded.length}</h2>
        {graded.length ? <ul className="mt-1">{graded.map((p) => <Row key={p.id} p={p} />)}</ul> : <p className="mt-2 text-[12px] text-zinc-500">Nothing graded yet. Every pick, win or loss, lands here on the final score.</p>}
      </section>
    </div>
  );
}
