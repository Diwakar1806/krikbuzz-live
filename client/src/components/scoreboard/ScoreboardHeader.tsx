import { useEffect, useRef } from 'react';
import {
  Bell,
  BellRing,
  CircleDot,
  Flame,
  ShieldCheck,
  Target,
  Trophy,
} from 'lucide-react';
import type { LiveBall } from '../../hooks/useMatchSocket';
import { useWicketNotifications } from '../../hooks/useWicketNotifications';
import { formatRunRate, getTeamAccent } from '../../lib/format';
import type { BallType, InningsSummary, MatchSummary } from '../../types/cricket';
import { getBroadcastTheme } from '../../utils/broadcastTheme';
import { CountUp } from '../ui/CountUp';
import { CricketBallBadge } from '../ui/CricketBallBadge';
import { InningsSummaryCard } from './InningsSummaryCard';
import { ReviewCircles } from './ReviewCircles';

interface ScoreboardHeaderProps {
  match: MatchSummary | null;
  isLoading?: boolean;
  latestBurst: 'none' | 'four' | 'six' | 'wicket';
  lastSeq: number;
  latestLiveBall?: LiveBall | null;
}

function findTeamInnings(
  innings: InningsSummary[],
  teamName: string
): InningsSummary | null {
  return innings.find((inn) => inn.battingTeam === teamName) ?? null;
}

function deriveBallType(match: MatchSummary): BallType {
  if (
    match.ballType === 'red' ||
    match.ballType === 'white' ||
    match.ballType === 'pink'
  ) {
    return match.ballType;
  }
  const fmt = match.format.toLowerCase();
  if (fmt.includes('pink')) return 'pink';
  if (fmt.includes('test')) {
    return fmt.includes('day-night') ||
      fmt.includes('day/night') ||
      /\bd\/n\b/.test(fmt)
      ? 'pink'
      : 'red';
  }
  return 'white';
}

const BALL_TYPE_LABEL: Record<BallType, string> = {
  white: 'White Ball',
  red: 'Red Ball',
  pink: 'Pink Ball',
};

export function ScoreboardHeader({
  match,
  isLoading = false,
  latestBurst,
  lastSeq,
  latestLiveBall = null,
}: ScoreboardHeaderProps) {
  const wicketAlerts = useWicketNotifications(
    match?.id ?? '',
    match?.title,
    latestLiveBall,
    match?.cycle
  );
  const scorePopRef = useRef<HTMLDivElement | null>(null);
  const activeIdx = match ? Math.max(0, match.currentInnings - 1) : 0;
  const activeInnings = match
    ? match.innings[activeIdx] ?? match.innings[0]
    : undefined;
  const scoreAnimKey =
    match && activeInnings
      ? `${match.cycle}-${match.currentInnings}-${activeInnings.runs}-${activeInnings.wickets}`
      : '';
  const prevScoreKeyRef = useRef(scoreAnimKey);

  const ballType = match ? deriveBallType(match) : undefined;
  const theme = getBroadcastTheme(match?.format, ballType);

  // Trigger format-specific CSS pop pulse directly on the DOM node so <CountUp> stays mounted
  useEffect(() => {
    if (!scoreAnimKey || prevScoreKeyRef.current === scoreAnimKey) {
      prevScoreKeyRef.current = scoreAnimKey;
      return;
    }
    prevScoreKeyRef.current = scoreAnimKey;
    const el = scorePopRef.current;
    if (!el) return;
    el.classList.remove('animate-score-pop', 'kb-score-pop-t20');
    void el.offsetWidth;
    el.classList.add(theme.scorePopClass);
  }, [scoreAnimKey, theme.scorePopClass]);

  if (isLoading || !match) {
    return (
      <section
        aria-label="Scoreboard loading"
        className="kb-rect-sky relative overflow-hidden rounded-2xl p-4 sm:p-6"
      >
        <div className="relative flex flex-col gap-4">
          <div className="h-5 w-40 animate-pulse rounded-full bg-slate-900/12" />
          <div className="h-7 w-72 max-w-full animate-pulse rounded-lg bg-slate-900/12" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-20 animate-pulse rounded-xl bg-slate-900/10" />
            <div className="h-20 animate-pulse rounded-xl bg-slate-900/10" />
          </div>
          <div className="h-14 animate-pulse rounded-xl bg-slate-900/10" />
          <div className="h-10 animate-pulse rounded-xl bg-slate-900/10" />
        </div>
      </section>
    );
  }

  const totalBallsInInnings = Math.max(1, match.oversPerInnings * 6);

  const statusLabel =
    match.status === 'completed'
      ? 'FINAL RESULT'
      : match.status === 'innings_break'
        ? 'INNINGS BREAK'
        : 'LIVE MATCH CENTER';

  const statusPillClass =
    match.status === 'completed'
      ? 'border-amber-700/45 bg-amber-100 text-amber-950'
      : match.status === 'innings_break'
        ? 'border-violet-700/45 bg-violet-100 text-violet-950'
        : 'border-emerald-700/45 bg-emerald-100 text-emerald-950';

  // Guard chase math cleanly against zero remaining balls or completed targets
  const isLiveChase =
    match.currentInnings === 2 &&
    match.status === 'live' &&
    match.target !== null &&
    activeInnings !== undefined;
  const runsNeeded =
    isLiveChase && match.target !== null
      ? Math.max(0, match.target - activeInnings.runs)
      : 0;
  const ballsRemaining = isLiveChase
    ? Math.max(0, totalBallsInInnings - activeInnings.legalBalls)
    : 0;
  const requiredRunRate =
    isLiveChase && ballsRemaining > 0 && runsNeeded > 0
      ? runsNeeded / (ballsRemaining / 6)
      : 0;
  const chaseProgressPct =
    isLiveChase && match.target && match.target > 0
      ? Math.min(100, Math.max(0, (activeInnings.runs / match.target) * 100))
      : 0;
  const innings1ProgressPct = activeInnings
    ? Math.min(100, Math.max(0, (activeInnings.legalBalls / totalBallsInInnings) * 100))
    : 0;

  const strikerLabel = match.striker ? `${match.striker}*` : 'Between overs';
  const nonStrikerLabel = match.nonStriker || 'Setting crease';
  const bowlerLabel = match.bowler || 'Between overs';
  const resolvedBallType = ballType ?? deriveBallType(match);
  const ballTitle = `${BALL_TYPE_LABEL[resolvedBallType]} · ${match.format}`;
  const burstRingClass =
    latestBurst === 'four'
      ? 'ring-2 ring-emerald-600/80'
      : latestBurst === 'six'
        ? 'ring-2 ring-amber-600/85'
        : latestBurst === 'wicket'
          ? 'ring-2 ring-rose-600/85'
          : '';

  return (
    <section
      aria-label="Live scoreboard"
      className={`${theme.rootClass} ${theme.rects.outer} ${burstRingClass} relative overflow-hidden rounded-2xl p-4 sm:p-6`}
    >
      <div className="relative flex flex-col gap-4">
        {/* Match Identity Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold tracking-wider uppercase ${statusPillClass}`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  match.status === 'completed'
                    ? 'bg-amber-700'
                    : match.status === 'innings_break'
                      ? 'bg-violet-700'
                      : 'animate-pulse bg-emerald-700'
                }`}
                aria-hidden="true"
              />
              <span>{statusLabel}</span>
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase ${theme.badgeClass}`}
            >
              {theme.badgeLabel}
            </span>
            <span className="rounded-full border border-slate-900/20 bg-white/75 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-900 tabular-nums-strict">
              {match.format} · {match.oversPerInnings} ov
            </span>
            <span className="rounded-full border border-blue-700/30 bg-white/80 px-2.5 py-0.5 font-mono text-[11px] font-bold text-blue-800 tabular-nums-strict">
              Cycle #{match.cycle}
            </span>
            <span className="hidden rounded-full border border-slate-900/20 bg-white/70 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 tabular-nums-strict sm:inline-block">
              Seq #{lastSeq}
            </span>
          </div>

          {match.status !== 'completed' && wicketAlerts.supported && (
            <button
              type="button"
              onClick={() => void wicketAlerts.toggle()}
              disabled={wicketAlerts.permission === 'denied'}
              aria-pressed={wicketAlerts.enabled}
              title={
                wicketAlerts.permission === 'denied'
                  ? 'Browser notifications are blocked for this site'
                  : wicketAlerts.enabled
                    ? 'Disable browser wicket notifications'
                    : 'Enable browser notifications on live wickets'
              }
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                wicketAlerts.enabled
                  ? 'border-emerald-700/50 bg-emerald-700 text-white hover:bg-emerald-800'
                  : wicketAlerts.permission === 'denied'
                    ? 'border-slate-900/20 bg-slate-200/80 text-slate-600'
                    : 'border-slate-900/25 bg-white/85 text-slate-900 hover:border-emerald-700/50 hover:bg-emerald-50 hover:text-emerald-900'
              }`}
            >
              {wicketAlerts.enabled ? (
                <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {wicketAlerts.enabled
                  ? 'Wicket Alerts On'
                  : wicketAlerts.permission === 'denied'
                    ? 'Alerts Blocked'
                    : 'Wicket Alerts'}
              </span>
            </button>
          )}
        </div>

        <div>
          <h1
            className={`${theme.headingFontClass} text-lg font-bold tracking-tight text-slate-950 sm:text-2xl`}
          >
            {match.title}
          </h1>
          {match.tossText && (
            <p className="mt-0.5 text-xs font-medium text-slate-700">
              {match.tossText}
            </p>
          )}
        </div>

        {/* Team Score Duel Grid */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          {match.teams.slice(0, 2).map((team, idx) => {
            const accent = getTeamAccent(team.shortName);
            const teamInnings = findTeamInnings(match.innings, team.name);
            const isBattingNow =
              match.status === 'live' &&
              activeInnings?.battingTeam === team.name;
            const hasStarted = Boolean(
              teamInnings &&
                (teamInnings.legalBalls > 0 ||
                  teamInnings.runs > 0 ||
                  teamInnings.wickets > 0 ||
                  isBattingNow)
            );
            const rectClass = idx === 0 ? theme.rects.teamA : theme.rects.teamB;

            return (
              <div
                key={team.shortName}
                className={`${rectClass} flex items-center justify-between gap-2 rounded-xl p-2.5 transition-all sm:p-3.5 ${
                  isBattingNow ? 'ring-2 ring-emerald-700/70' : ''
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br font-display text-xs font-bold shadow-sm ring-1 ring-slate-900/15 sm:h-10 sm:w-10 sm:text-sm ${accent.gradientClass} ${accent.textOnGradientClass}`}
                  >
                    {team.shortName}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`${theme.headingFontClass} truncate text-xs font-bold text-slate-950 sm:hidden`}
                    >
                      {team.shortName}
                    </p>
                    <p
                      className={`${theme.headingFontClass} hidden truncate text-sm font-bold text-slate-950 sm:block`}
                    >
                      {team.name}
                    </p>
                    {isBattingNow ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800">
                        <span
                          className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-700"
                          aria-hidden="true"
                        />
                        Batting
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium text-slate-700">
                        {hasStarted ? 'Completed' : 'Yet to bat'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="shrink-0 text-right font-mono tabular-nums-strict">
                  {hasStarted && teamInnings ? (
                    <>
                      <p
                        className={`${theme.scoreFontClass} text-sm font-bold text-slate-950 sm:text-base`}
                      >
                        {teamInnings.runs}/{teamInnings.wickets}
                      </p>
                      <p className="text-[10px] font-semibold text-slate-700 sm:text-[11px]">
                        {teamInnings.overs} ov
                      </p>
                    </>
                  ) : (
                    <p className="text-[11px] font-semibold text-slate-600">—</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Primary Active Score Block */}
        {activeInnings && (
          <div
            className={`${theme.rects.mainScore} ${theme.animClass} flex flex-wrap items-center justify-between gap-4 rounded-xl px-4 py-3.5 sm:px-5 sm:py-4`}
          >
            <div className="relative z-10 flex flex-wrap items-baseline gap-3">
              <div
                ref={scorePopRef}
                aria-live="polite"
                className={`${theme.scoreFontClass} inline-flex items-baseline gap-1 text-4xl font-bold tracking-tight text-slate-950 tabular-nums-strict sm:text-5xl`}
              >
                <CountUp
                  key={`${match.cycle}-${match.currentInnings}`}
                  value={activeInnings.runs}
                  className="text-slate-950"
                />
                <span className="text-2xl font-bold text-slate-700 sm:text-3xl">
                  /{activeInnings.wickets}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums-strict">
                <span className="rounded-lg border border-slate-900/20 bg-white/80 px-2.5 py-1 text-slate-800">
                  <span className="text-slate-600">OV </span>
                  <strong className="font-bold text-slate-950">
                    {activeInnings.overs}
                  </strong>
                </span>
                <span className="rounded-lg border border-emerald-700/30 bg-white/85 px-2.5 py-1 text-slate-800">
                  <span className="text-slate-600">CRR </span>
                  <strong className="font-bold text-emerald-800">
                    {formatRunRate(activeInnings.runRate)}
                  </strong>
                </span>
                {match.currentInnings === 2 && match.target !== null && (
                  <span className="rounded-lg border border-amber-700/35 bg-amber-100/90 px-2.5 py-1 text-amber-950">
                    <span className="text-amber-800">TGT </span>
                    <strong className="font-bold">{match.target}</strong>
                  </span>
                )}
              </div>
            </div>

            <div className="relative z-10 flex items-center gap-2.5 sm:gap-3">
              {match.drs?.enabled && match.drs.maxReviewsPerInnings > 0 && (
                <ReviewCircles
                  remaining={match.drs.battingRemaining}
                  total={match.drs.maxReviewsPerInnings}
                  label="DRS"
                  lightSurface
                  ariaLabel={`${activeInnings.battingTeam} batting reviews: ${match.drs.battingRemaining} of ${match.drs.maxReviewsPerInnings} remaining`}
                  title={`${activeInnings.battingTeam} batting reviews: ${match.drs.battingRemaining}/${match.drs.maxReviewsPerInnings}`}
                />
              )}
              <div className="hidden sm:flex">
                <span
                  className={
                    resolvedBallType === 'white' ? 'kb-ball-contrast-halo' : ''
                  }
                >
                  <CricketBallBadge
                    size="md"
                    spinning={match.status === 'live'}
                    burst={latestBurst}
                    variant={resolvedBallType}
                    title={ballTitle}
                    ariaLabel={ballTitle}
                  />
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Dynamic Chase / Status Bar */}
        {isLiveChase && (
          <div
            className={`${theme.rects.progress} flex flex-col gap-2 rounded-xl px-3.5 py-2.5`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-900 tabular-nums-strict">
              <span className="inline-flex items-center gap-1.5">
                <Target
                  className="h-3.5 w-3.5 text-emerald-800"
                  aria-hidden="true"
                />
                Need <strong>{runsNeeded}</strong>{' '}
                {runsNeeded === 1 ? 'run' : 'runs'} off{' '}
                <strong>{ballsRemaining}</strong>{' '}
                {ballsRemaining === 1 ? 'ball' : 'balls'}
              </span>
              <span className="font-mono text-[11px] font-bold text-blue-900">
                RRR {formatRunRate(requiredRunRate)}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-700 to-blue-700 transition-all duration-500"
                style={{ width: `${chaseProgressPct}%` }}
              />
            </div>
          </div>
        )}

        {match.status === 'innings_break' && match.target !== null && (
          <div
            className={`${theme.rects.progress} flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold text-violet-950`}
          >
            <ShieldCheck
              className="h-4 w-4 shrink-0 text-violet-800"
              aria-hidden="true"
            />
            <span>Target set: {match.target} runs</span>
          </div>
        )}

        {match.status === 'completed' && match.result && (
          <div
            className={`${theme.rects.progress} flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold text-amber-950`}
          >
            <Trophy
              className="h-4 w-4 shrink-0 text-amber-800"
              aria-hidden="true"
            />
            <span>{match.result}</span>
          </div>
        )}

        {match.status === 'live' && match.currentInnings === 1 && activeInnings && (
          <div
            className={`${theme.rects.progress} flex flex-col gap-1.5 rounded-xl px-3.5 py-2`}
          >
            <div className="flex items-center justify-between font-mono text-[10px] font-bold text-slate-800 tabular-nums-strict">
              <span>1st Innings Progress</span>
              <span>
                {activeInnings.overs} / {match.oversPerInnings}.0 ov
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-700 to-emerald-700 transition-all duration-500"
                style={{ width: `${innings1ProgressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Active Crease Strip (hidden once match finishes) */}
        {match.status === 'completed' ? (
          <div
            className={`${theme.rects.striker} flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs text-slate-900`}
          >
            <span className="inline-flex items-center gap-1.5 font-bold text-amber-900">
              <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Final Summary
            </span>
            <span className="font-mono text-[11px] font-bold text-slate-900 tabular-nums-strict">
              {match.innings
                .map((inn) => `${inn.shortName} ${inn.runs}/${inn.wickets} (${inn.overs})`)
                .join(' · ')}
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div
              className={`${theme.rects.striker} flex items-center gap-2 rounded-xl px-3 py-2`}
            >
              <Flame
                className="h-3.5 w-3.5 shrink-0 text-blue-800"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-[10px] font-bold tracking-wider text-blue-900 uppercase">
                  Striker
                </p>
                <p className="truncate text-xs font-bold text-slate-950">
                  {strikerLabel}
                </p>
              </div>
            </div>

            <div
              className={`${theme.rects.nonStriker} flex items-center gap-2 rounded-xl px-3 py-2`}
            >
              <CircleDot
                className="h-3.5 w-3.5 shrink-0 text-slate-700"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-[10px] font-bold tracking-wider text-slate-700 uppercase">
                  Non-Striker
                </p>
                <p className="truncate text-xs font-bold text-slate-950">
                  {nonStrikerLabel}
                </p>
              </div>
            </div>

            <div
              className={`${theme.rects.bowler} flex items-center gap-2 rounded-xl px-3 py-2`}
            >
              <Target
                className="h-3.5 w-3.5 shrink-0 text-violet-800"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-[10px] font-bold tracking-wider text-violet-900 uppercase">
                  Bowler
                </p>
                <p className="truncate text-xs font-bold text-slate-950">
                  {bowlerLabel}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* G2: Grounded AI Innings Summary (3 Key Highlights) */}
        {match.inningsSummaries && match.inningsSummaries.length > 0 && (
          <InningsSummaryCard
            summaries={match.inningsSummaries}
            status={match.status}
          />
        )}
      </div>
    </section>
  );
}
