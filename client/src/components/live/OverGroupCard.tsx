import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { getBallVisualMeta, getTeamAccent } from '../../lib/format';
import type { LiveBall } from '../../hooks/useMatchSocket';
import { BallEventRow } from './BallEventRow';

interface OverGroupCardProps {
  groupKey: string;
  cycle: number;
  innings: number;
  over: number;
  battingTeamShort: string;
  battingTeamName: string;
  // Filtered rows to display (newest-first)
  balls: LiveBall[];
  // All deliveries in this over before outcome filtering (keeps header totals accurate)
  summaryBalls?: LiveBall[];
  isCurrentOver: boolean;
  defaultExpanded: boolean;
  latestSeq: number;
  stickyTopClass: string;
  filterActive: boolean;
}

export function OverGroupCard({
  groupKey,
  cycle,
  innings,
  over,
  battingTeamShort,
  battingTeamName,
  balls,
  summaryBalls,
  isCurrentOver,
  defaultExpanded,
  latestSeq,
  stickyTopClass,
  filterActive,
}: OverGroupCardProps) {
  const [userExpanded, setUserExpanded] = useState<boolean>(defaultExpanded);

  // Force-expand while filtering or during the active over; render static header so click isn't misleading
  const isForcedOpen = filterActive || isCurrentOver;
  const isExpanded = isForcedOpen || userExpanded;

  const statsSource = summaryBalls ?? balls;
  const chronological = [...statsSource].sort((a, b) => a.seq - b.seq);
  const totalRuns = chronological.reduce((sum, b) => sum + b.runs, 0);
  const totalWickets = chronological.reduce(
    (sum, b) => sum + (b.isWicket ? 1 : 0),
    0
  );
  const overCompleted = chronological.some((b) => b.overCompleted);
  const inningsCompleted = chronological.some((b) => b.inningsCompleted);
  const matchCompleted = chronological.some((b) => b.matchCompleted);
  const bowlerName =
    chronological.length > 0
      ? chronological[chronological.length - 1].bowler
      : '';
  const teamAccent = getTeamAccent(battingTeamShort);

  const headerClass = `sticky ${stickyTopClass} z-10 flex w-full flex-wrap items-center justify-between gap-2 bg-stadium-card/92 px-3.5 py-2.5 text-left backdrop-blur-md sm:px-4 ${
    isExpanded
      ? 'rounded-t-2xl border-b border-stadium-border/80'
      : 'rounded-2xl'
  }`;

  const headerContent = (
    <>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="rounded-lg border border-stadium-border bg-stadium-deep/80 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-100 tabular-nums-strict">
          Inn {innings} · Ov {over}
        </span>

        <span
          title={battingTeamName}
          className={`inline-flex items-center rounded-md px-1.5 py-0.5 font-display text-[10px] font-bold text-stadium-deep bg-gradient-to-br ${teamAccent.gradientClass}`}
        >
          {battingTeamShort || 'TM'}
        </span>

        {bowlerName && (
          <span className="max-w-36 truncate text-xs text-slate-300">
            {bowlerName}
          </span>
        )}

        {isCurrentOver ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-neon-emerald/15 px-2 py-0.5 text-[10px] font-bold text-neon-emerald-bright ring-1 ring-neon-emerald/35">
            <span
              className="h-1.5 w-1.5 animate-pulse rounded-full bg-neon-emerald-bright"
              aria-hidden="true"
            />
            LIVE
          </span>
        ) : matchCompleted ? (
          <span className="rounded-full bg-neon-amber/18 px-2 py-0.5 font-mono text-[10px] font-semibold text-neon-gold ring-1 ring-neon-amber/40">
            FINAL OVER
          </span>
        ) : inningsCompleted ? (
          <span className="rounded-full bg-neon-violet/18 px-2 py-0.5 font-mono text-[10px] font-semibold text-neon-violet-bright ring-1 ring-neon-violet/40">
            INNINGS END
          </span>
        ) : overCompleted ? (
          <span className="rounded-full bg-stadium-elevated px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-300 ring-1 ring-stadium-border">
            END OF OVER
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {/* Chronological mini over pips */}
        <div
          className="hidden items-center gap-1 sm:flex"
          aria-hidden="true"
        >
          {chronological.map((b) => {
            const pipMeta = getBallVisualMeta(b);
            return (
              <span
                key={b.seq}
                className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-[9px] leading-none tabular-nums-strict ${pipMeta.badgeClass}`}
              >
                {pipMeta.shortLabel}
              </span>
            );
          })}
        </div>

        <span className="font-mono text-xs font-semibold text-neon-emerald-bright tabular-nums-strict">
          +{totalRuns} {totalRuns === 1 ? 'run' : 'runs'}
        </span>

        {totalWickets > 0 && (
          <span className="font-mono text-xs font-bold text-neon-crimson tabular-nums-strict">
            {totalWickets} {totalWickets === 1 ? 'wkt' : 'wkts'}
          </span>
        )}

        {!isForcedOpen && (
          <span className="text-slate-400" aria-hidden="true">
            {isExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </span>
        )}
      </div>
    </>
  );

  return (
    // Avoid overflow-hidden on this wrapper so position:sticky works cleanly on the header
    <article
      data-over-key={groupKey}
      className="rounded-2xl border border-stadium-border/90 bg-stadium-card/75 shadow-sm"
    >
      {isForcedOpen ? (
        <div
          aria-label={`Cycle ${cycle}, Innings ${innings}, Over ${over} summary (${totalRuns} runs, ${totalWickets} wickets)`}
          className={headerClass}
        >
          {headerContent}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setUserExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          aria-label={`Cycle ${cycle}, Innings ${innings}, Over ${over} summary (${totalRuns} runs, ${totalWickets} wickets)`}
          className={`${headerClass} transition-colors hover:bg-stadium-elevated/90`}
        >
          {headerContent}
        </button>
      )}

      {isExpanded && (
        <ul className="overflow-hidden rounded-b-2xl">
          {balls.map((ball, idx) => (
            <BallEventRow
              key={ball.seq}
              ball={ball}
              isLatest={ball.seq === latestSeq}
              indexInOver={idx}
            />
          ))}
        </ul>
      )}
    </article>
  );
}
