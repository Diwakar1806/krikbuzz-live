import { Award, Flame } from 'lucide-react';
import {
  formatRunRate,
  formatStrikeRate,
  getDismissalShort,
  getTeamAccent,
} from '../../lib/format';
import type { InningsScorecard } from '../../types/cricket';

interface BattingTableProps {
  innings: InningsScorecard;
  isCurrentInnings: boolean;
  strikerName?: string;
  nonStrikerName?: string;
  teamShort: string;
  rosterNames?: string[];
}

export function BattingTable({
  innings,
  isCurrentInnings,
  strikerName,
  nonStrikerName,
  teamShort,
  rosterNames = [],
}: BattingTableProps) {
  const accent = getTeamAccent(teamShort);
  const topBatterName = innings.topBatter?.name ?? null;
  const battedNames = new Set(innings.batting.map((b) => b.name));
  const yetToBat = rosterNames.filter((name) => !battedNames.has(name));

  return (
    <section
      aria-label={`Batting scorecard for ${innings.battingTeam}`}
      className="glass-card overflow-hidden rounded-2xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stadium-border/80 px-4 py-3">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br font-display text-[10px] font-bold text-stadium-deep ${accent.gradientClass}`}
          >
            {teamShort}
          </span>
          <h3 className="font-display text-sm font-bold text-white">
            Batting — {innings.battingTeam}
          </h3>
        </div>
        <span className="font-mono text-xs font-semibold text-neon-emerald-bright tabular-nums-strict">
          {innings.runs}/{innings.wickets} ({innings.overs} ov)
        </span>
      </div>

      {innings.batting.length === 0 ? (
        <p className="px-4 py-8 text-center text-xs text-slate-400">
          No batting entries recorded yet for {innings.battingTeam}.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[460px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stadium-border/70 bg-stadium-deep/55 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                <th className="sticky left-0 z-10 min-w-[150px] bg-stadium-deep/95 px-4 py-2.5 sm:min-w-[190px]">
                  Batter
                </th>
                <th className="hidden px-3 py-2.5 sm:table-cell">Dismissal</th>
                <th className="px-2.5 py-2.5 text-right">R</th>
                <th className="px-2.5 py-2.5 text-right">B</th>
                <th className="px-2.5 py-2.5 text-right">4s</th>
                <th className="px-2.5 py-2.5 text-right">6s</th>
                <th className="px-4 py-2.5 text-right">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stadium-border/50">
              {innings.batting.map((row) => {
                const isStriker =
                  isCurrentInnings && !row.isOut && row.name === strikerName;
                const isNonStriker =
                  isCurrentInnings && !row.isOut && row.name === nonStrikerName;
                const isAtCrease =
                  isCurrentInnings && (isStriker || isNonStriker || row.currentlyBatting);
                const isTop = row.name === topBatterName && row.runs > 0;
                const dismissalText = row.isOut
                  ? getDismissalShort(row.dismissal)
                  : isAtCrease
                    ? 'batting'
                    : 'not out';

                return (
                  <tr
                    key={row.name}
                    className={`transition-colors hover:bg-stadium-elevated/35 ${
                      isTop ? 'bg-neon-amber/6' : ''
                    }`}
                  >
                    <td
                      className={`sticky left-0 z-10 px-4 py-2.5 ${
                        isTop
                          ? 'border-l-2 border-l-neon-gold bg-stadium-card/95'
                          : isAtCrease
                            ? 'border-l-2 border-l-neon-emerald-bright bg-stadium-card/95'
                            : 'bg-stadium-card/95'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-slate-100">
                          {row.name}
                          {isStriker && (
                            <span className="text-neon-sky-bright">*</span>
                          )}
                        </span>
                        {isAtCrease && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-neon-emerald/15 px-1.5 py-0.5 text-[9px] font-bold text-neon-emerald-bright ring-1 ring-neon-emerald/35">
                            <Flame className="h-2.5 w-2.5" aria-hidden="true" />
                            batting
                          </span>
                        )}
                        {isTop && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-neon-amber/18 px-1.5 py-0.5 text-[9px] font-bold text-neon-gold ring-1 ring-neon-amber/35">
                            <Award className="h-2.5 w-2.5" aria-hidden="true" />
                            Top
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400 sm:hidden">
                        {dismissalText}
                      </p>
                    </td>
                    <td className="hidden px-3 py-2.5 text-[11px] text-slate-400 sm:table-cell">
                      {dismissalText}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-mono font-bold text-white tabular-nums-strict">
                      {row.runs}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-mono text-slate-300 tabular-nums-strict">
                      {row.balls}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-mono text-neon-emerald-bright tabular-nums-strict">
                      {row.fours}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-mono text-neon-gold tabular-nums-strict">
                      {row.sixes}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-300 tabular-nums-strict">
                      {formatStrikeRate(row.strikeRate)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-stadium-border/80 bg-stadium-deep/45 text-xs">
                <td className="sticky left-0 bg-stadium-deep/90 px-4 py-2.5 font-semibold text-slate-300">
                  Extras
                </td>
                <td className="hidden px-3 py-2.5 text-[11px] text-slate-400 sm:table-cell">
                  (Wd {innings.extras.wides}, Nb {innings.extras.noballs})
                </td>
                <td
                  colSpan={5}
                  className="px-4 py-2.5 text-right font-mono font-semibold text-neon-violet-bright tabular-nums-strict"
                >
                  {innings.extras.total}{' '}
                  <span className="text-[10px] font-normal text-slate-400 sm:hidden">
                    (Wd {innings.extras.wides}, Nb {innings.extras.noballs})
                  </span>
                </td>
              </tr>
              <tr className="border-t border-stadium-border bg-stadium-elevated/55 text-xs font-bold">
                <td className="sticky left-0 bg-stadium-elevated/95 px-4 py-2.5 text-white">
                  Total
                </td>
                <td className="hidden px-3 py-2.5 font-mono text-[11px] font-normal text-slate-300 tabular-nums-strict sm:table-cell">
                  {innings.overs} ov · RR {formatRunRate(innings.runRate)}
                </td>
                <td
                  colSpan={5}
                  className="px-4 py-2.5 text-right font-mono text-neon-emerald-bright tabular-nums-strict"
                >
                  {innings.runs}/{innings.wickets}
                  <span className="ml-2 text-[10px] font-normal text-slate-300 sm:hidden">
                    ({innings.overs} ov · RR {formatRunRate(innings.runRate)})
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {yetToBat.length > 0 && (
        <div className="border-t border-stadium-border/70 bg-stadium-deep/35 px-4 py-3">
          <p className="mb-2 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
            Yet to bat
          </p>
          <div className="flex flex-wrap gap-1.5">
            {yetToBat.map((player) => (
              <span
                key={player}
                className="rounded-lg border border-stadium-border bg-stadium-card/80 px-2.5 py-1 text-[11px] text-slate-300"
              >
                {player}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
