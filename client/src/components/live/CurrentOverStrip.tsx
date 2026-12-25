import { useMemo } from 'react';
import { getBallVisualMeta } from '../../lib/format';
import type { LiveBall } from '../../hooks/useMatchSocket';
import type { MatchSummary } from '../../types/cricket';
import { getBroadcastTheme } from '../../utils/broadcastTheme';
import { ReviewCircles } from '../scoreboard/ReviewCircles';

interface CurrentOverStripProps {
  match: MatchSummary | null;
  balls: LiveBall[];
}

function buildBallAriaLabel(ball: LiveBall): string {
  if (ball.isWicket) {
    const dismissal =
      ball.dismissalType === 'runout' ? 'run out' : ball.dismissalType ?? 'out';
    return `Over ${ball.overLabel}: Wicket, ${ball.batter} ${dismissal} off ${ball.bowler}`;
  }
  if (ball.extraType === 'wide') {
    return `Over ${ball.overLabel}: Wide by ${ball.bowler}, ${ball.runs} extra`;
  }
  if (ball.extraType === 'noball') {
    return `Over ${ball.overLabel}: No ball by ${ball.bowler}, ${ball.runs} total`;
  }
  if (ball.runsOffBat === 6) {
    return `Over ${ball.overLabel}: Six by ${ball.batter} off ${ball.bowler}`;
  }
  if (ball.runsOffBat === 4) {
    return `Over ${ball.overLabel}: Four by ${ball.batter} off ${ball.bowler}`;
  }
  if (ball.runs === 0) {
    return `Over ${ball.overLabel}: Dot ball, ${ball.bowler} to ${ball.batter}`;
  }
  return `Over ${ball.overLabel}: ${ball.runsOffBat} ${ball.runsOffBat === 1 ? 'run' : 'runs'} by ${ball.batter} off ${ball.bowler}`;
}

export function CurrentOverStrip({ match, balls }: CurrentOverStripProps) {
  const overData = useMemo(() => {
    const cycleBalls = match
      ? balls.filter((b) => b.cycle === match.cycle)
      : balls;
    const isEndedState =
      match?.status === 'innings_break' || match?.status === 'completed';

    const activeInnings =
      match?.currentInnings ??
      (cycleBalls.length > 0
        ? cycleBalls[cycleBalls.length - 1].innings
        : 1);

    let inningsBalls = cycleBalls.filter((b) => b.innings === activeInnings);
    let displayInnings = activeInnings;

    // On innings break with no balls yet in innings 2, fall back to the closing over of innings 1
    if (isEndedState && inningsBalls.length === 0 && cycleBalls.length > 0) {
      displayInnings = cycleBalls[cycleBalls.length - 1].innings;
      inningsBalls = cycleBalls.filter((b) => b.innings === displayInnings);
    }

    const maxOverInInnings = inningsBalls.reduce(
      (max, b) => Math.max(max, b.over),
      0
    );
    const activeInnSummary =
      match?.innings[Math.max(0, displayInnings - 1)] ?? null;
    const derivedOver = activeInnSummary
      ? Math.min(
          match?.oversPerInnings ?? 20,
          Math.floor(activeInnSummary.legalBalls / 6) + 1
        )
      : 1;

    const overNumber = maxOverInInnings > 0 ? maxOverInInnings : derivedOver;
    const overBalls = inningsBalls
      .filter((b) => b.over === overNumber)
      .sort((a, b) => a.seq - b.seq);

    const legalCount = overBalls.filter((b) => b.isLegal).length;
    const remainingLegal = isEndedState ? 0 : Math.max(0, 6 - legalCount);
    const totalRuns = overBalls.reduce((sum, b) => sum + b.runs, 0);
    const totalWickets = overBalls.reduce(
      (sum, b) => sum + (b.isWicket ? 1 : 0),
      0
    );
    const bowlerName =
      overBalls.length > 0
        ? overBalls[overBalls.length - 1].bowler
        : match?.bowler || 'Setting bowler';
    const latestSeqInOver =
      overBalls.length > 0 ? overBalls[overBalls.length - 1].seq : null;

    return {
      isLastOver: isEndedState,
      innings: displayInnings,
      overNumber,
      overBalls,
      remainingLegal,
      totalRuns,
      totalWickets,
      bowlerName,
      latestSeqInOver,
    };
  }, [match, balls]);

  const hasDrs = Boolean(
    match?.drs?.enabled && match.drs.maxReviewsPerInnings > 0
  );
  const activeInnSummary =
    match?.innings[Math.max(0, (match?.currentInnings ?? 1) - 1)] ?? null;
  const bowlingTeamName = activeInnSummary?.bowlingTeam || 'Bowling team';
  const bowlingTeamShort =
    match?.teams.find((t) => t.name === activeInnSummary?.bowlingTeam)
      ?.shortName || 'BOWLING';

  const theme = getBroadcastTheme(match?.format, match?.ballType);
  const stripSection = (
    <section
      aria-label={overData.isLastOver ? 'Last over summary' : 'Current over strip'}
      className={`${theme.rootClass} ${theme.rects.thisOver} rounded-2xl px-3.5 py-3 sm:px-4 ${
        hasDrs ? 'min-w-0 flex-1' : ''
      }`}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span
            className={`${theme.headingFontClass} text-xs font-bold tracking-wider text-slate-950 uppercase`}
          >
            {overData.isLastOver ? 'Last Over' : 'This Over'}
          </span>
          <span className="rounded-md border border-blue-700/35 bg-white/80 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-900 tabular-nums-strict">
            Inn {overData.innings} · Ov {overData.overNumber}
          </span>
          <span className="truncate text-xs font-semibold text-slate-700">
            {overData.bowlerName}
          </span>
        </div>

        <span className="rounded-full border border-slate-900/20 bg-white/85 px-2.5 py-0.5 font-mono text-[11px] font-bold text-slate-950 tabular-nums-strict">
          {overData.totalRuns} {overData.totalRuns === 1 ? 'run' : 'runs'}
          {overData.totalWickets > 0 && (
            <span className="text-rose-700">
              {' '}
              · {overData.totalWickets}{' '}
              {overData.totalWickets === 1 ? 'wkt' : 'wkts'}
            </span>
          )}
        </span>
      </div>

      <div
        className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5"
        role="list"
        aria-label={`Deliveries in over ${overData.overNumber}`}
      >
        {overData.overBalls.map((ball) => {
          const meta = getBallVisualMeta(ball);
          const isNewest = ball.seq === overData.latestSeqInOver;
          const label = buildBallAriaLabel(ball);
          const highContrastPill =
            ball.isWicket
              ? 'bg-rose-700 text-white'
              : ball.runsOffBat === 6
                ? 'bg-amber-600 text-white'
                : ball.runsOffBat === 4
                  ? 'bg-emerald-700 text-white'
                  : ball.extraType !== 'none'
                    ? 'bg-violet-700 text-white'
                    : 'bg-slate-900/85 text-white';
          return (
            <div
              key={ball.seq}
              role="listitem"
              title={label}
              aria-label={label}
              className={`inline-flex h-9 min-w-9 shrink-0 items-center justify-center rounded-full px-2 font-mono text-xs font-bold tabular-nums-strict shadow-xs transition-transform ${highContrastPill} ${
                isNewest
                  ? 'ring-2 ring-slate-950 ring-offset-2 ring-offset-white/80'
                  : ''
              }`}
            >
              {meta.shortLabel}
            </div>
          );
        })}

        {Array.from({ length: overData.remainingLegal }).map((_, idx) => (
          <div
            key={`pending-${overData.overNumber}-${idx}`}
            aria-hidden="true"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-dashed border-slate-700/45 bg-white/55 text-[10px] font-bold text-slate-600"
          >
            ·
          </div>
        ))}

        {overData.overBalls.length === 0 && overData.remainingLegal === 0 && (
          <p className="text-xs font-medium text-slate-700">
            Waiting for deliveries in this over…
          </p>
        )}
      </div>
    </section>
  );

  // Silent omission: non-DRS matches keep THIS OVER at full original width
  if (!hasDrs || !match?.drs) {
    return stripSection;
  }

  const maxReviews = match.drs.maxReviewsPerInnings;

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
      {stripSection}

      <div
        className={`${theme.rects.bowlingDrs} flex shrink-0 items-center justify-between gap-1.5 rounded-2xl px-3.5 py-2.5 sm:w-auto sm:min-w-[148px] sm:flex-col sm:justify-center`}
      >
        <span className="font-mono text-[10px] font-bold tracking-wider text-slate-800 uppercase">
          {bowlingTeamShort} Reviews
        </span>
        <ReviewCircles
          remaining={match.drs.bowlingRemaining}
          total={maxReviews}
          lightSurface
          ariaLabel={`${bowlingTeamName} bowling reviews: ${match.drs.bowlingRemaining} of ${maxReviews} remaining`}
          title={`${bowlingTeamName} bowling reviews: ${match.drs.bowlingRemaining}/${maxReviews}`}
        />
      </div>
    </div>
  );
}
