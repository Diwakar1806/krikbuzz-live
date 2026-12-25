import { Target } from 'lucide-react';
import { formatRunRate } from '../../lib/format';
import type { InningsScorecard } from '../../types/cricket';

interface BowlingTableProps {
  innings: InningsScorecard;
  activeBowlerName?: string;
}

export function BowlingTable({ innings, activeBowlerName }: BowlingTableProps) {
  // Lowest economy among bowlers who have delivered at least one full over
  const qualified = innings.bowling.filter((b) => b.legalBalls >= 6);
  const bestEconName =
    qualified.length > 0
      ? qualified.reduce((best, curr) =>
          curr.economy < best.economy ? curr : best
        ).name
      : null;

  return (
    <section
      aria-label={`Bowling figures for ${innings.bowlingTeam}`}
      className="kb-rect-peach overflow-hidden rounded-2xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/15 bg-white/45 px-4 py-3">
        <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-slate-950">
          <Target className="h-4 w-4 text-violet-800" aria-hidden="true" />
          Bowling — {innings.bowlingTeam}
        </h3>
        <span className="font-mono text-[11px] font-semibold text-slate-700 tabular-nums-strict">
          {innings.bowling.length}{' '}
          {innings.bowling.length === 1 ? 'bowler' : 'bowlers'}
        </span>
      </div>

      {innings.bowling.length === 0 ? (
        <p className="px-4 py-8 text-center text-xs font-medium text-slate-700">
          No deliveries bowled yet by {innings.bowlingTeam}.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[440px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-900/15 bg-orange-200/80 text-[10px] font-bold tracking-wider text-slate-800 uppercase">
                <th className="sticky left-0 z-10 min-w-[140px] bg-orange-200 px-4 py-2.5">
                  Bowler
                </th>
                <th className="px-2.5 py-2.5 text-right">O</th>
                <th className="px-2.5 py-2.5 text-right">R</th>
                <th className="px-2.5 py-2.5 text-right">W</th>
                <th className="px-2.5 py-2.5 text-right">Econ</th>
                <th className="px-2.5 py-2.5 text-right">Wd</th>
                <th className="px-4 py-2.5 text-right">Nb</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/10 bg-white/55">
              {innings.bowling.map((row) => {
                const isActive = row.name === activeBowlerName;
                const isBestEcon = row.name === bestEconName;
                const hasHaul = row.wickets >= 2;

                return (
                  <tr
                    key={row.name}
                    className="transition-colors hover:bg-white/85"
                  >
                    <td className="sticky left-0 z-10 bg-white px-4 py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {isActive && (
                          <span
                            className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-violet-700"
                            title="Currently bowling"
                            aria-hidden="true"
                          />
                        )}
                        <span className="font-semibold text-slate-950">
                          {row.name}
                        </span>
                        {isBestEcon && (
                          <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-900 ring-1 ring-emerald-600/35">
                            Best Econ
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-mono text-slate-700 tabular-nums-strict">
                      {row.overs}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-mono text-slate-800 tabular-nums-strict">
                      {row.runsConceded}
                    </td>
                    <td
                      className={`px-2.5 py-2.5 text-right font-mono font-bold tabular-nums-strict ${
                        hasHaul
                          ? 'text-rose-700'
                          : row.wickets > 0
                            ? 'text-slate-950'
                            : 'text-slate-600'
                      }`}
                    >
                      {row.wickets}
                    </td>
                    <td
                      className={`px-2.5 py-2.5 text-right font-mono tabular-nums-strict ${
                        isBestEcon
                          ? 'font-bold text-emerald-800'
                          : 'text-slate-800'
                      }`}
                    >
                      {formatRunRate(row.economy)}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-mono text-slate-600 tabular-nums-strict">
                      {row.wides}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-600 tabular-nums-strict">
                      {row.noballs}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
