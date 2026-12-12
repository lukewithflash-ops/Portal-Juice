import Link from "next/link";
import { gameRoute } from "@/lib/gameRoute";
import { dayLabel } from "@/lib/slate";
import { ptDayTime } from "@/lib/time";
import { formatRecord, formatUnits, type OfficialBoard, type OfficialRow, type OfficialTally } from "@/lib/officialRecord";

function resultTone(r: OfficialRow["result"]): string {
  return r === "win" ? "bg-[color:var(--gold)] text-black" : r === "loss" ? "bg-[color:var(--minus)] text-white" : "bg-white/15 text-white";
}

function resultLetter(r: OfficialRow["result"]): string {
  return r === "win" ? "W" : r === "loss" ? "L" : "P";
}

function postedLine(row: OfficialRow): string {
  return row.postedAt ? `Posted ${ptDayTime(row.postedAt)}` : "Posted before kickoff";
}

function TallyTile({ label, t }: { label: string; t: OfficialTally }) {
  return (
    <div className="foil-tile rounded-2xl p-4">
      <div className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">{label}</div>
      <div className="mt-1 text-2xl font-black text-[color:var(--flat)]">{t.n ? formatRecord(t) : "—"}</div>
      <div className="mt-1 text-sm font-bold text-zinc-300">
        <span className="web-only">{t.counted ? `${formatUnits(t.units)} units${t.roi != null ? ` · ${t.roi}% ROI` : ""}` : t.n ? "Units need a posted price" : "No graded picks"}</span>
        <span className="native-only">{t.w + t.l > 0 ? `${Math.round((t.w / (t.w + t.l)) * 100)}% hit rate` : "No graded picks"}</span>
      </div>
    </div>
  );
}

function BreakdownTable({ title, rows }: { title: string; rows: OfficialBoard["byKind"] }) {
  if (!rows.length) return null;
  return (
    <section className="foil-tile rounded-2xl p-4">
      <h2 className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">{title}</h2>
      <table className="mt-2 w-full text-left text-[13px]">
        <thead>
          <tr className="text-[10px] uppercase tracking-wider text-zinc-500">
            <th className="py-1 font-bold">Group</th>
            <th className="py-1 font-bold">Record</th>
            <th className="web-only py-1 font-bold">Units</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-white/10">
              <td className="py-1.5 font-bold text-white"><span className="web-only">{r.label}</span><span className="native-only">{r.label.replace("Bettor's Choice", "Portal Picks").replace("Bettor’s Choice", "Portal Picks")}</span></td>
              <td className="py-1.5 tabular text-zinc-200">{formatRecord(r.tally)}</td>
              <td className="web-only py-1.5 tabular font-bold text-zinc-200">{r.tally.counted ? formatUnits(r.tally.units) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function PickRow({ row }: { row: OfficialRow }) {
  return (
    <li className="border-t border-white/10 py-3 first:border-t-0" data-testid="official-row">
      <Link href={gameRoute(row.league, row.gameId)} className="block">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] text-zinc-500">
              {dayLabel(row.date)} · {row.sport} · <span className="web-only">{row.kindLabel}</span><span className="native-only">{row.kindLabel.replace("Bettor's Choice", "Portal Picks").replace("Bettor’s Choice", "Portal Picks")}</span>
            </div>
            <div className="text-[13px] text-zinc-400">{row.matchup}</div>
            <div className="text-base font-black text-[color:var(--flat)]">
              {row.pick}
              {row.oddsText !== "—" ? <span className="web-only ml-2 tabular font-bold text-zinc-300">{row.oddsText}</span> : null}
            </div>
            {row.final ? <div className="text-[12px] text-zinc-400">Final {row.final}</div> : null}
            <div className="text-[11px] text-zinc-500">{postedLine(row)}</div>
          </div>
          <div className="shrink-0 text-right">
            <span className={"inline-flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-[11px] font-black " + resultTone(row.result)}>{resultLetter(row.result)}</span>
            <div className="web-only mt-1 tabular text-[13px] font-black text-zinc-200">{formatUnits(row.units)}</div>
          </div>
        </div>
      </Link>
    </li>
  );
}

export function OfficialRecordBoard({ board, limit }: { board: OfficialBoard; limit?: number }) {
  const shown = limit && limit < board.rows.length ? board.rows.slice(0, limit) : board.rows;
  return (
    <div className="space-y-4" data-testid="official-record">
      <div className="grid gap-3 sm:grid-cols-3">
        <TallyTile label="All time" t={board.overall} />
        <TallyTile label="Last 7 days" t={board.last7} />
        <TallyTile label="Last 30 days" t={board.last30} />
      </div>
      <div className="foil-tile rounded-2xl px-4 py-3 text-[13px]" data-testid="official-props">
        <span className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">Player props</span>{" "}
        <b className="text-[color:var(--flat)]">{board.props.n ? formatRecord(board.props) : "0 graded yet"}</b>
        <span className="text-zinc-500"> · every official prop, graded from the real final box score</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <BreakdownTable title="By pick type" rows={board.byKind} />
        <BreakdownTable title="By sport" rows={board.bySport} />
      </div>
      <section className="foil-tile rounded-2xl px-4 py-2">
        <h2 className="py-3 text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">Every official pick</h2>
        {board.rows.length ? (
          <>
          <ol className="pb-2">
            {shown.map((row) => (
              <PickRow key={row.id} row={row} />
            ))}
          </ol>
          {shown.length < board.rows.length ? (
            <Link href="/record?all=1" prefetch={false} className="press mb-3 block rounded-xl border border-white/10 py-2.5 text-center text-[13px] font-bold text-[color:var(--gold)]" data-testid="record-all">
              Show all {board.rows.length} picks
            </Link>
          ) : null}
          </>
        ) : (
          <p className="pb-4 text-sm text-zinc-400">No graded official picks yet. They land here after the final, losses included.</p>
        )}
      </section>
    </div>
  );
}
