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

  const headerClass = `sticky ${stickyTopClass} z-10 flex w-full flex-wrap items-center justify-between gap-2 bg-white/90 px-3.5 py-2.5 text-left backdrop-blur-md sm:px-4 ${
    isExpanded
      ? 'rounded-t-2xl border-b border-slate-900/15'
      : 'rounded-2xl'
  }`;

  const headerContent = (
    <>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="rounded-lg border border-slate-900/20 bg-slate-900/8 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-950 tabular-nums-strict">
          Inn {innings} · Ov {over}
        </span>

        <span
          title={battingTeamName}
          className={`inline-flex items-center rounded-md px-1.5 py-0.5 font-display text-[10px] font-bold ring-1 ring-slate-900/15 bg-gradient-to-br ${teamAccent.gradientClass} ${teamAccent.textOnGradientClass}`}
        >
          {battingTeamShort || 'TM'}
        </span>

        {bowlerName && (
          <span className="max-w-36 truncate text-xs font-semibold text-slate-800">
            {bowlerName}
          </span>
        )}

        {isCurrentOver ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900 ring-1 ring-emerald-700/35">
            <span
              className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-700"
              aria-hidden="true"
            />
            LIVE
          </span>
        ) : matchCompleted ? (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-900 ring-1 ring-amber-700/35">
            FINAL OVER
          </span>
        ) : inningsCompleted ? (
          <span className="rounded-full bg-violet-100 px-2 py-0.5 font-mono text-[10px] font-bold text-violet-900 ring-1 ring-violet-700/35">
            INNINGS END
          </span>
        ) : overCompleted ? (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700 ring-1 ring-slate-400/50">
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
            const pipTone = b.isWicket
              ? 'bg-rose-700 text-white'
              : b.runsOffBat === 6
                ? 'bg-amber-600 text-white'
                : b.runsOffBat === 4
                  ? 'bg-emerald-700 text-white'
                  : b.extraType !== 'none'
                    ? 'bg-violet-700 text-white'
                    : 'bg-slate-800 text-white';
            return (
              <span
                key={b.seq}
                className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-mono text-[9px] font-bold leading-none tabular-nums-strict ${pipTone}`}
              >
                {pipMeta.shortLabel}
              </span>
            );
          })}
        </div>

        <span className="font-mono text-xs font-bold text-emerald-800 tabular-nums-strict">
          +{totalRuns} {totalRuns === 1 ? 'run' : 'runs'}
        </span>

        {totalWickets > 0 && (
          <span className="font-mono text-xs font-bold text-rose-700 tabular-nums-strict">
            {totalWickets} {totalWickets === 1 ? 'wkt' : 'wkts'}
          </span>
        )}

        {!isForcedOpen && (
          <span className="text-slate-700" aria-hidden="true">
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

  const OVER_CARD_RECTS = [
    'kb-rect-sky',
    'kb-rect-mint',
    'kb-rect-peach',
    'kb-rect-lavender',
    'kb-rect-aqua',
    'kb-rect-periwinkle',
  ];
  const cardSurface = OVER_CARD_RECTS[over % OVER_CARD_RECTS.length];

  return (
    // Avoid overflow-hidden on this wrapper so position:sticky works cleanly on the header
    <article
      data-over-key={groupKey}
      className={`${cardSurface} rounded-2xl shadow-md`}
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
          className={`${headerClass} min-h-[40px] transition-colors hover:bg-white`}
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
