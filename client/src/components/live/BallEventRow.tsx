import { memo, useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { getBallVisualMeta, getDismissalShort } from '../../lib/format';
import type { LiveBall } from '../../hooks/useMatchSocket';

interface BallEventRowProps {
  ball: LiveBall;
  isLatest: boolean;
  indexInOver?: number;
}

const COMMENTARY_SHIMMER_WINDOW_MS = 15_000;

function getLeftAccentClass(category: ReturnType<typeof getBallVisualMeta>['category']): string {
  switch (category) {
    case 'four':
      return 'border-l-emerald-700';
    case 'six':
      return 'border-l-amber-600';
    case 'wicket':
      return 'border-l-rose-700';
    case 'extra':
      return 'border-l-violet-700';
    default:
      return 'border-l-transparent';
  }
}

function BallEventRowInner({ ball, isLatest, indexInOver }: BallEventRowProps) {
  const [shimmerTimedOut, setShimmerTimedOut] = useState(false);

  // Stop the commentary skeleton automatically after 15s if no async update arrives
  useEffect(() => {
    if (ball.commentary || !isLatest || shimmerTimedOut) {
      return;
    }
    const timer = window.setTimeout(() => {
      setShimmerTimedOut(true);
    }, COMMENTARY_SHIMMER_WINDOW_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [ball.commentary, isLatest, shimmerTimedOut, ball.seq]);

  const meta = getBallVisualMeta(ball);
  const leftAccent = getLeftAccentClass(meta.category);
  const runUnit = ball.runs === 1 ? 'run' : 'runs';

  const isSpecialHeadline =
    ball.isWicket ||
    ball.runsOffBat === 6 ||
    ball.runsOffBat === 4 ||
    ball.extraType !== 'none';

  const headline = ball.isWicket
    ? 'WICKET!'
    : ball.runsOffBat === 6
      ? 'SIX!'
      : ball.runsOffBat === 4
        ? 'FOUR!'
        : ball.extraType === 'noball'
          ? 'No Ball'
          : ball.extraType === 'wide'
            ? 'Wide'
            : `${ball.bowler} to ${ball.batter}`;

  const headlineColor = ball.isWicket
    ? 'text-rose-800'
    : ball.runsOffBat === 6
      ? 'text-amber-800'
      : ball.runsOffBat === 4
        ? 'text-emerald-800'
        : ball.extraType !== 'none'
          ? 'text-violet-800'
          : 'text-slate-950';

  const outcomePillTone = ball.isWicket
    ? 'bg-rose-700 text-white'
    : ball.runsOffBat === 6
      ? 'bg-amber-600 text-white'
      : ball.runsOffBat === 4
        ? 'bg-emerald-700 text-white'
        : ball.extraType !== 'none'
          ? 'bg-violet-700 text-white'
          : 'bg-slate-900/85 text-white';

  const showShimmer = !ball.commentary && isLatest && !shimmerTimedOut;

  return (
    <li
      data-ball-index={indexInOver}
      className={`flex items-start gap-3 border-b border-l-4 border-slate-900/12 px-3 py-3 transition-colors last:border-b-0 sm:px-4 ${leftAccent} ${
        isLatest
          ? 'animate-banner-enter bg-white/80'
          : 'bg-white/45 hover:bg-white/75'
      }`}
    >
      {/* Overs Label + Outcome Pill */}
      <div className="flex w-12 shrink-0 flex-col items-center gap-1.5 pt-0.5">
        <span className="font-mono text-[11px] font-bold text-slate-800 tabular-nums-strict">
          {ball.overLabel}
        </span>
        <span
          className={`inline-flex h-8 min-w-8 items-center justify-center rounded-full px-1.5 font-mono text-xs font-bold tabular-nums-strict shadow-xs ${outcomePillTone}`}
        >
          {meta.shortLabel}
        </span>
      </div>

      {/* Main Delivery Content */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className={`font-display text-sm font-bold ${headlineColor}`}>
              {headline}
            </p>

            {ball.isWicket && (
              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-900 ring-1 ring-rose-700/35">
                {getDismissalShort(ball.dismissalType)}
              </span>
            )}

            {ball.extraType === 'wide' && (
              <span className="rounded-full bg-violet-100 px-2 py-0.5 font-mono text-[10px] font-bold text-violet-900 ring-1 ring-violet-700/30 tabular-nums-strict">
                wd +{ball.runs} {runUnit}
              </span>
            )}

            {ball.extraType === 'noball' && (
              <span className="rounded-full bg-violet-100 px-2 py-0.5 font-mono text-[10px] font-bold text-violet-900 ring-1 ring-violet-700/30 tabular-nums-strict">
                nb +{ball.runs} {runUnit}
              </span>
            )}
          </div>

          <span className="font-mono text-[10px] font-semibold text-slate-700 tabular-nums-strict">
            {ball.scoreAfter.runs}/{ball.scoreAfter.wickets} · #{ball.seq}
          </span>
        </div>

        {isSpecialHeadline && (
          <p className="mt-0.5 text-xs text-slate-800">
            <span>
              {ball.bowler} to{' '}
              <strong className="font-bold text-slate-950">
                {ball.batter}
              </strong>
            </span>
            <span className="ml-2 font-mono text-[11px] font-semibold text-slate-700 tabular-nums-strict">
              +{ball.runs} {runUnit}
            </span>
          </p>
        )}

        {/* Async Commentary Block */}
        <div className="mt-1.5">
          {ball.commentary ? (
            <div className="flex flex-wrap items-start gap-2">
              <p className="min-w-0 flex-1 text-xs leading-relaxed font-medium text-slate-800">
                {ball.commentary}
              </p>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  ball.commentarySource === 'groq'
                    ? 'bg-violet-100 text-violet-900 ring-1 ring-violet-700/35'
                    : 'bg-white/80 text-slate-700 ring-1 ring-slate-900/20'
                }`}
              >
                {ball.commentarySource === 'groq' && (
                  <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                )}
                {ball.commentarySource === 'groq' ? 'Groq AI' : 'Local'}
              </span>
            </div>
          ) : showShimmer ? (
            <div className="flex flex-col gap-1.5 py-0.5">
              <span className="sr-only">Generating commentary...</span>
              <div className="h-2.5 w-11/12 animate-pulse rounded bg-slate-900/15" />
              <div className="h-2.5 w-2/3 animate-pulse rounded bg-slate-900/15" />
            </div>
          ) : (
            <p className="text-[11px] font-medium text-slate-600">Live delivery logged</p>
          )}
        </div>
      </div>
    </li>
  );
}

// Memoize historical rows so 3s live ticks don't re-render unchanged deliveries
export const BallEventRow = memo(
  BallEventRowInner,
  (prev, next) =>
    prev.ball.seq === next.ball.seq &&
    prev.ball.commentary === next.ball.commentary &&
    prev.ball.commentarySource === next.ball.commentarySource &&
    prev.isLatest === next.isLatest &&
    prev.indexInOver === next.indexInOver
);
