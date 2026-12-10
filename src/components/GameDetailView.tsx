import PlayerName from "@/components/PlayerName";
import { idFromHeadshot } from "@/lib/paperworkOpen";
import { gameRoute } from "@/lib/gameRoute";
import Link from "next/link";
import { OddsText } from "@/components/Prefs";
import Mark from "@/components/Mark";
import Milestones from "@/components/Milestones";
import type { DetailBundle, HydratedProp } from "@/lib/espn";
import { ptDayTime } from "@/lib/time";
import { edgeCheck, formLines } from "@/lib/edge";
import MatchupOnGame from "@/components/MatchupOnGame";
import GamePropsHit, { type PropHitRow } from "@/components/GamePropsHit";
import { statFromMarket, statLabel } from "@/lib/breakdown";

function Fold({
  title,
  open = false,
  className = "",
  children,
}: {
  title: string;
  open?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <details className={"fold foil-tile mt-3 " + className} open={open}>
      <summary className="cursor-pointer px-4 py-3 text-xs font-bold uppercase tracking-[0.18em] text-purple-200/80">
        {title}
      </summary>
      <div className="border-t border-purple-500/15 px-4 py-3">{children}</div>
    </details>
  );
}

const lineNum = (s: string | null) => {
  const m = /-?\d+(?:\.\d+)?/.exec(s ?? "");
  return m ? Number(m[0]) : null;
};

function PropGroups({ props, provider, total, league, gameId }: { props: HydratedProp[]; provider: string | null; total: number; league: string; gameId: string }) {
  if (!props.length) {
    return <p className="text-sm text-zinc-400">No main player over/under lines posted for this game.</p>;
  }
  const rows: PropHitRow[] = [];
  const plain: HydratedProp[] = [];
  for (const p of props) {
    const stat = statFromMarket(league, p.market);
    const line = lineNum(p.line);
    if (stat && line != null && /^\d+$/.test(p.athleteId)) rows.push({ athleteId: p.athleteId, name: p.name, team: p.team, market: p.market, stat, statLabel: statLabel(league, stat), line, openLine: lineNum(p.openLine) });
    else plain.push(p);
  }
  return (
    <div className="space-y-3">
      <p className="text-[11px] text-zinc-500">
        {provider ? <span className="web-only">{`${provider}. `}</span> : ""}
        Showing {props.length}
        {total > props.length ? ` of ${total}` : ""} main lines ESPN returned. Tap a name for the player file, a row for hit rates.
      </p>
      {rows.length ? <GamePropsHit league={league} gameId={gameId} initial={rows} initialProvider={provider} /> : null}
      {plain.length ? (
        <ul className="mt-1 space-y-1.5">
          {plain.map((p) => (
            <li key={`${p.athleteId}-${p.market}`} className="flex items-center gap-2 text-sm">
              <Mark team={p.team} headshotUrl={p.headshot} label={p.name} size={32} />
              <span className="min-w-0 flex-1 truncate text-[color:var(--flat)]">
                <PlayerName league={league} id={/^\d+$/.test(p.athleteId) ? p.athleteId : null} name={p.name} team={p.team} gameId={gameId} />
                <span className="text-zinc-500"> · {p.market}</span>
              </span>
              <span className="tabular text-right font-black text-[color:var(--flat)]">{p.line}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export default function GameDetailView({ bundle }: { bundle: DetailBundle }) {
  const { game, detail, props, propTotal, propProvider } = bundle;
  const move = detail.move;
  const homeAbbr = game.home.abbr;
  const awayAbbr = game.away.abbr;
  return (
    <div>
      <Fold title="Price" open className="web-only">
        {move ? (
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">{move.provider}</p>
            {move.total !== null ? (
              <div className="mt-2 flex items-end justify-between gap-3">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500">Total</div>
                  <div className="big-num text-3xl font-black text-[color:var(--flat)]">{move.total}</div>
                  {move.totalOpen !== null && move.totalOpen !== move.total ? (
                    <div className="text-[11px] text-zinc-400">
                      Opened <span className="tabular">{move.totalOpen}</span>
                    </div>
                  ) : null}
                </div>
                <div className="text-right text-xs text-zinc-300">
                  {move.overJuice ? (
                    <div>
                      Over <span className="tabular font-bold"><OddsText value={move.overJuice} /></span>
                    </div>
                  ) : null}
                  {move.underJuice ? (
                    <div>
                      Under <span className="tabular font-bold"><OddsText value={move.underJuice} /></span>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : (
              <p className="mt-2 text-sm text-zinc-400">No total posted.</p>
            )}
            <div className="mt-3 space-y-1 text-sm text-zinc-300">
              {(move.spreadDetail || move.homeSpread) && (
                <p>
                  Spread{" "}
                  <span className="tabular text-[color:var(--flat)]">
                    {move.spreadDetail || `${homeAbbr} ${move.homeSpread ?? ""}`}
                  </span>
                  {move.spreadHomeOpen !== null && move.spreadHomeOpen !== move.spreadHome ? (
                    <span className="text-zinc-500"> · opened {move.spreadHomeOpen}</span>
                  ) : null}
                </p>
              )}
              {(move.homeMl || move.awayMl) && (
                <p>
                  Moneyline{" "}
                  <span className="tabular text-[color:var(--flat)]">
                    {awayAbbr} <OddsText value={move.awayMl} /> · {homeAbbr} <OddsText value={move.homeMl} />
                  </span>
                  {move.homeMlOpen || move.awayMlOpen ? (
                    <span className="text-zinc-500">
                      {" "}
                      · opened {awayAbbr} <OddsText value={move.awayMlOpen} /> / {homeAbbr} <OddsText value={move.homeMlOpen} />
                    </span>
                  ) : null}
                </p>
              )}
            </div>
          </div>
        ) : (
          <p className="text-sm text-zinc-400">No total, spread, or moneyline from ESPN for this game.</p>
        )}
        {detail.projection ? (
          <p className="mt-3 text-[11px] text-zinc-500">
            ESPN matchup projection: {awayAbbr} {detail.projection.away}% · {homeAbbr} {detail.projection.home}%.
            Their number, not ours.
          </p>
        ) : null}
      </Fold>

      {detail.projection ? (
        <p className="native-only foil-tile mt-3 p-4 text-[12px] text-zinc-400">
          ESPN matchup projection: {awayAbbr} {detail.projection.away}% · {homeAbbr} {detail.projection.home}%. Their number, not ours.
        </p>
      ) : null}

      <Homework bundle={bundle} />

      <MatchupOnGame league={game.league} id={game.id} />

      <Fold title="Show all lines">
        <PropGroups props={props} provider={propProvider} total={propTotal} league={game.league} gameId={game.id} />
        <Milestones league={game.league} gameId={game.id} rows={bundle.milestones ?? []} />
      </Fold>

      <Fold title="Place and broadcast" open>
        <ul className="space-y-1 text-sm text-zinc-300">
          <li>{detail.venue || "No venue posted."}</li>
          <li>{detail.weather || "No weather posted."}</li>
          <li>{game.broadcasts.length ? game.broadcasts.join(" · ") : "No broadcast posted."}</li>
          {detail.officials ? <li>Officials {detail.officials}</li> : null}
        </ul>
      </Fold>

      {detail.periods.length > 0 && (
        <Fold title="By period">
          <ul className="space-y-1 text-sm tabular text-zinc-200">
            {detail.periods.map((p) => (
              <li key={p.label} className="flex justify-between">
                <span className="text-zinc-500">{p.label}</span>
                <span>
                  {awayAbbr} {p.away} · {homeAbbr} {p.home}
                </span>
              </li>
            ))}
          </ul>
        </Fold>
      )}

      <Fold title="Leaders">
        {detail.leaders.length === 0 ? (
          <p className="text-sm text-zinc-400">No leaders posted.</p>
        ) : (
          <ul className="space-y-2">
            {detail.leaders.map((l) => (
              <li key={`${l.team}-${l.category}-${l.name}`} className="flex items-center gap-2">
                <Mark team={l.team} headshotUrl={l.headshot} label={l.name} size={36} />
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-[color:var(--flat)]"><PlayerName league={game.league} id={idFromHeadshot(l.headshot)} name={l.name} team={l.team} gameId={game.id} /></div>
                  <div className="text-[11px] text-zinc-400">
                    {l.team} · {l.category} · <span className="tabular">{l.line}</span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Fold>

      <Fold title="Team stats">
        {detail.teamStats.length === 0 ? (
          <p className="text-sm text-zinc-400">No team stats posted.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-[10px] uppercase tracking-wider text-zinc-500">
                <th className="py-1 font-bold">{awayAbbr}</th>
                <th className="py-1 text-center font-bold"> </th>
                <th className="py-1 text-right font-bold">{homeAbbr}</th>
              </tr>
            </thead>
            <tbody>
              {detail.teamStats.map((s) => (
                <tr key={s.label} className="border-t border-purple-500/10">
                  <td className="tabular py-1.5 text-zinc-200">{s.away}</td>
                  <td className="px-2 py-1.5 text-center text-[11px] text-zinc-500">{s.label}</td>
                  <td className="tabular py-1.5 text-right text-zinc-200">{s.home}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Fold>

      <Fold title="Recent form">
        {detail.form.length === 0 ? (
          <p className="text-sm text-zinc-400">No recent games posted.</p>
        ) : (
          <ul className="space-y-1.5 text-sm">
            {detail.form.map((f) => (
              <li key={`${f.team}-${f.id}`}>
                <Link href={gameRoute(game.league, f.id)} className="flex justify-between gap-3 hover:text-white">
                  <span className="text-zinc-300">
                    {f.team} {f.label}
                  </span>
                  <span className="tabular text-[color:var(--flat)]">
                    {f.result} {f.score}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Fold>

      <Fold title="Head to head">
        {detail.series ? <p className="text-sm text-zinc-200">{detail.series}</p> : null}
        {detail.ats.length > 0 ? (
          <ul className="mt-2 space-y-1 text-sm text-zinc-300">
            {detail.ats.map((a) => (
              <li key={a.team}>
                {a.team} against the spread <span className="tabular text-[color:var(--flat)]">{a.summary}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {!detail.series && detail.ats.length === 0 ? (
          <p className="text-sm text-zinc-400">No series or spread record posted.</p>
        ) : null}
      </Fold>

      <Fold title={`Injuries${detail.injuries.length ? ` · ${detail.injuries.length}` : ""}`}>
        {detail.injuries.length === 0 ? (
          <p className="text-sm text-zinc-400">No injury list posted.</p>
        ) : (
          <ul className="space-y-2">
            {detail.injuries.map((inj) => (
              <li key={`${inj.team}-${inj.name}`} className="flex items-center gap-2 text-sm">
                <Mark team={inj.team} headshotUrl={inj.headshot} label={inj.name} size={32} />
                <span className="min-w-0 flex-1 truncate text-[color:var(--flat)]"><PlayerName league={game.league} id={idFromHeadshot(inj.headshot)} name={inj.name} team={inj.team} gameId={game.id} /></span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">{inj.status}</span>
              </li>
            ))}
          </ul>
        )}
      </Fold>

      <Fold title="News">
        {detail.stories.length === 0 ? (
          <p className="text-sm text-zinc-400">No stories from ESPN for this game.</p>
        ) : (
          <ul className="space-y-2">
            {detail.stories.map((s) => (
              <li key={s.id}>
                <a href={s.url} className="text-sm font-bold text-[color:var(--flat)] hover:text-white" rel="noreferrer">
                  {s.headline}
                </a>
                {s.published ? <div className="text-[10px] text-zinc-500">{ptDayTime(s.published)} · ESPN</div> : null}
              </li>
            ))}
          </ul>
        )}
      </Fold>
    </div>
  );
}

export { PropGroups };

/** Quick homework: last-five form, home/away splits, streaks, injuries count, line move, and the model-vs-price edge. */
function Homework({ bundle }: { bundle: DetailBundle }) {
  const { game, detail } = bundle;
  const home = game.home.abbr;
  const away = game.away.abbr;
  const move = detail.move;
  const edge = edgeCheck(detail.projection, move, { home, away });
  const form = formLines(detail.form, [away, home]);
  const facts: string[] = [];
  for (const f of form) {
    const n = f.w + f.l + f.t;
    const bits = [`${f.w}-${f.l}${f.t ? `-${f.t}` : ""} in last ${n}`];
    if (f.streak) bits.push(`on a ${f.streak.startsWith("W") ? "win" : "losing"} streak of ${f.streak.slice(1)}`);
    if (f.home) bits.push(`${f.home} at home`);
    if (f.away) bits.push(`${f.away} on the road`);
    if (f.avgFor != null && f.avgAgainst != null) bits.push(`avg ${f.avgFor}–${f.avgAgainst}`);
    facts.push(`${f.team}: ${bits.join(", ")}`);
  }
  if (move?.spreadHomeOpen != null && move.spreadHome != null && move.spreadHomeOpen !== move.spreadHome) {
    const d = Math.round((move.spreadHome - move.spreadHomeOpen) * 10) / 10;
    const sg = (n: number) => (n > 0 ? `+${n}` : String(n));
    facts.push(`Spread moved ${Math.abs(d)} pts toward ${d < 0 ? home : away} since open (${home} ${sg(move.spreadHomeOpen)} → ${sg(move.spreadHome)}).`);
  }
  if (move?.totalOpen != null && move.total != null && move.totalOpen !== move.total) {
    facts.push(`Total moved ${move.totalOpen} → ${move.total} (${move.total > move.totalOpen ? "up" : "down"}).`);
  }
  const outs = detail.injuries.filter((i) => /^(out|doubtful)/i.test(i.status));
  if (detail.injuries.length) {
    facts.push(`Injury report: ${outs.length} out/doubtful, ${detail.injuries.length - outs.length} other listed (see Injuries).`);
  }
  if (detail.series) facts.push(`Season series: ${detail.series}`);
  for (const a of detail.ats) facts.push(`${a.team} against the spread: ${a.summary}`);
  if (!facts.length && !edge) return null;
  return (
    <Fold title="Homework & edge" open>
      {edge ? (
        <div data-testid="edge-check">
          <table className="w-full text-[12px] tabular">
            <thead className="text-zinc-500">
              <tr>
                <th className="text-left font-bold">Win chance</th>
                <th className="text-right font-bold">Market (no vig)</th>
                <th className="text-right font-bold">ESPN model</th>
                <th className="text-right font-bold">Gap</th>
              </tr>
            </thead>
            <tbody>
              {edge.rows.map((r) => (
                <tr key={r.side} className={edge.lean?.side === r.side ? "text-[color:var(--plus)]" : "text-zinc-200"}>
                  <td className="font-black">{r.team}</td>
                  <td className="text-right">{r.market}%</td>
                  <td className="text-right">{r.model}%</td>
                  <td className="text-right">{r.gap > 0 ? `+${r.gap}` : r.gap}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[13px] text-zinc-200">{edge.text}</p>
          <p className="mt-1 text-[10px] text-zinc-500">
            Model = ESPN&apos;s matchup projection, not Portal&apos;s. <span className="web-only">Market = {move?.provider ?? "posted"} moneyline with the {edge.hold}% hold removed.</span><span className="native-only">Market = the posted moneyline with the {edge.hold}% hold removed.</span> A gap is a reason to dig, not a guarantee.
          </p>
        </div>
      ) : null}
      {facts.length ? (
        <ul className={`${edge ? "mt-3 " : ""}space-y-1 text-[13px] text-zinc-200`} data-testid="homework-facts">
          {facts.map((f) => (
            <li key={f} className="flex gap-2">
              <span className="text-purple-300" aria-hidden>•</span>
              <span>{f}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-2 text-[10px] text-zinc-500">From ESPN&apos;s game summary: last five, series, injuries and line history. Nothing filled in.</p>
    </Fold>
  );
}
