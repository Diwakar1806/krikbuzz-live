import { useEffect, useRef } from 'react';
import { CircleDot, Flame, ShieldCheck, Target, Trophy } from 'lucide-react';
import { formatRunRate, getTeamAccent } from '../../lib/format';
import type { BallType, InningsSummary, MatchSummary } from '../../types/cricket';
import { AuroraBackdrop } from '../ui/AuroraBackdrop';
import { CountUp } from '../ui/CountUp';
import { CricketBallBadge } from '../ui/CricketBallBadge';
import { ShinyText } from '../ui/ShinyText';
import { ReviewCircles } from './ReviewCircles';

interface ScoreboardHeaderProps {
  match: MatchSummary | null;
  isLoading?: boolean;
  latestBurst: 'none' | 'four' | 'six' | 'wicket';
  lastSeq: number;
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
}: ScoreboardHeaderProps) {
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

  // Trigger CSS pop pulse directly on the DOM node so <CountUp> stays mounted and eases smoothly
  useEffect(() => {
    if (!scoreAnimKey || prevScoreKeyRef.current === scoreAnimKey) {
      prevScoreKeyRef.current = scoreAnimKey;
      return;
    }
    prevScoreKeyRef.current = scoreAnimKey;
    const el = scorePopRef.current;
    if (!el) return;
    el.classList.remove('animate-score-pop');
    void el.offsetWidth;
    el.classList.add('animate-score-pop');
  }, [scoreAnimKey]);

  if (isLoading || !match) {
    return (
      <section
        aria-label="Scoreboard loading"
        className="glass-card relative overflow-hidden rounded-2xl p-4 sm:p-6"
      >
        <AuroraBackdrop intensity="subtle" />
        <div className="relative flex flex-col gap-4">
          <div className="h-5 w-40 animate-shimmer rounded-full" />
          <div className="h-7 w-72 max-w-full animate-shimmer rounded-lg" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-20 animate-shimmer rounded-xl" />
            <div className="h-20 animate-shimmer rounded-xl" />
          </div>
          <div className="h-14 animate-shimmer rounded-xl" />
          <div className="h-10 animate-shimmer rounded-xl" />
        </div>
      </section>
    );
  }

  const totalBallsInInnings = Math.max(1, match.oversPerInnings * 6);

  const statusTone =
    match.status === 'completed'
      ? 'gold'
      : match.status === 'innings_break'
        ? 'violet'
        : 'emerald';

  const statusLabel =
    match.status === 'completed'
      ? 'MATCH RESULT'
      : match.status === 'innings_break'
        ? 'INNINGS BREAK'
        : 'LIVE MATCH CENTER';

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
  const ballType = deriveBallType(match);
  const ballTitle = `${BALL_TYPE_LABEL[ballType]} · ${match.format}`;

  return (
    <section
      aria-label="Live scoreboard"
      className="glass-card relative overflow-hidden rounded-2xl p-4 shadow-[0_18px_60px_rgba(2,6,23,0.55)] sm:p-6"
    >
      <AuroraBackdrop intensity={latestBurst === 'none' ? 'subtle' : 'vivid'} />

      <div className="relative flex flex-col gap-4">
        {/* Match Identity Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-stadium-border bg-stadium-deep/75 px-3 py-1 text-[11px] font-bold tracking-wider uppercase">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  match.status === 'completed'
                    ? 'bg-neon-gold'
                    : match.status === 'innings_break'
                      ? 'bg-neon-violet-bright'
                      : 'animate-pulse bg-neon-emerald-bright'
                }`}
                aria-hidden="true"
              />
              <ShinyText text={statusLabel} tone={statusTone} />
            </span>
            <span className="rounded-full border border-stadium-border bg-stadium-deep/55 px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-300 tabular-nums-strict">
              {match.format} · {match.oversPerInnings} ov
            </span>
            <span className="rounded-full border border-stadium-border bg-stadium-deep/55 px-2.5 py-0.5 font-mono text-[11px] font-medium text-neon-sky-bright tabular-nums-strict">
              Cycle #{match.cycle}
            </span>
            <span className="hidden rounded-full border border-stadium-border bg-stadium-deep/55 px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-400 tabular-nums-strict sm:inline-block">
              Seq #{lastSeq}
            </span>
          </div>
        </div>

        <div>
          <h1 className="font-display text-lg font-bold tracking-tight text-white sm:text-2xl">
            {match.title}
          </h1>
          {match.tossText && (
            <p className="mt-0.5 text-xs text-slate-400">{match.tossText}</p>
          )}
        </div>

        {/* Team Score Duel Grid */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          {match.teams.slice(0, 2).map((team) => {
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

            return (
              <div
                key={team.shortName}
                className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 transition-colors sm:p-3.5 ${
                  isBattingNow
                    ? `${accent.borderClass} ${accent.bgSoftClass}`
                    : 'border-stadium-border bg-stadium-deep/55'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br font-display text-xs font-bold text-stadium-deep shadow-sm sm:h-10 sm:w-10 sm:text-sm ${accent.gradientClass}`}
                  >
                    {team.shortName}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-xs font-bold text-white sm:hidden">
                      {team.shortName}
                    </p>
                    <p className="hidden truncate font-display text-sm font-bold text-white sm:block">
                      {team.name}
                    </p>
                    {isBattingNow ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-neon-emerald-bright">
                        <span
                          className="h-1.5 w-1.5 animate-pulse rounded-full bg-neon-emerald-bright"
                          aria-hidden="true"
                        />
                        Batting
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400">
                        {hasStarted ? 'Completed' : 'Yet to bat'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="shrink-0 text-right font-mono tabular-nums-strict">
                  {hasStarted && teamInnings ? (
                    <>
                      <p className="text-sm font-bold text-white sm:text-base">
                        {teamInnings.runs}/{teamInnings.wickets}
                      </p>
                      <p className="text-[10px] text-slate-400 sm:text-[11px]">
                        {teamInnings.overs} ov
                      </p>
                    </>
                  ) : (
                    <p className="text-[11px] font-medium text-slate-500">—</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Primary Active Score Block */}
        {activeInnings && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stadium-border/90 bg-stadium-deep/65 px-4 py-3.5 sm:px-5 sm:py-4">
            <div className="flex flex-wrap items-baseline gap-3">
              <div
                ref={scorePopRef}
                aria-live="polite"
                className="inline-flex items-baseline gap-1 font-display text-4xl font-bold tracking-tight text-white tabular-nums-strict sm:text-5xl"
              >
                <CountUp
                  key={`${match.cycle}-${match.currentInnings}`}
                  value={activeInnings.runs}
                  className="bg-gradient-to-b from-white to-neon-emerald-bright bg-clip-text text-transparent"
                />
                <span className="text-2xl font-semibold text-slate-400 sm:text-3xl">
                  /{activeInnings.wickets}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums-strict">
                <span className="rounded-lg border border-stadium-border bg-stadium-elevated/80 px-2.5 py-1 text-slate-200">
                  <span className="text-slate-400">OV </span>
                  <strong className="font-semibold text-white">
                    {activeInnings.overs}
                  </strong>
                </span>
                <span className="rounded-lg border border-stadium-border bg-stadium-elevated/80 px-2.5 py-1 text-slate-200">
                  <span className="text-slate-400">CRR </span>
                  <strong className="font-semibold text-neon-emerald-bright">
                    {formatRunRate(activeInnings.runRate)}
                  </strong>
                </span>
                {match.currentInnings === 2 && match.target !== null && (
                  <span className="rounded-lg border border-neon-amber/35 bg-neon-amber/12 px-2.5 py-1 text-neon-gold">
                    <span className="text-amber-200/80">TGT </span>
                    <strong className="font-bold">{match.target}</strong>
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3">
              {match.drs?.enabled && match.drs.maxReviewsPerInnings > 0 && (
                <ReviewCircles
                  remaining={match.drs.battingRemaining}
                  total={match.drs.maxReviewsPerInnings}
                  label="DRS"
                  ariaLabel={`${activeInnings.battingTeam} batting reviews: ${match.drs.battingRemaining} of ${match.drs.maxReviewsPerInnings} remaining`}
                  title={`${activeInnings.battingTeam} batting reviews: ${match.drs.battingRemaining}/${match.drs.maxReviewsPerInnings}`}
                />
              )}
              <div className="hidden sm:flex">
                <CricketBallBadge
                  size="md"
                  spinning={match.status === 'live'}
                  burst={latestBurst}
                  variant={ballType}
                  title={ballTitle}
                  ariaLabel={ballTitle}
                />
              </div>
            </div>
          </div>
        )}

        {/* Dynamic Chase / Status Bar */}
        {isLiveChase && (
          <div className="flex flex-col gap-2 rounded-xl border border-neon-emerald/30 bg-neon-emerald/10 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-emerald-100 tabular-nums-strict">
              <span className="inline-flex items-center gap-1.5">
                <Target
                  className="h-3.5 w-3.5 text-neon-emerald-bright"
                  aria-hidden="true"
                />
                Need <strong>{runsNeeded}</strong>{' '}
                {runsNeeded === 1 ? 'run' : 'runs'} off{' '}
                <strong>{ballsRemaining}</strong>{' '}
                {ballsRemaining === 1 ? 'ball' : 'balls'}
              </span>
              <span className="font-mono text-[11px] font-semibold text-neon-sky-bright">
                RRR {formatRunRate(requiredRunRate)}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-stadium-deep/80">
              <div
                className="h-full rounded-full bg-gradient-to-r from-neon-emerald to-neon-sky-bright transition-all duration-500"
                style={{ width: `${chaseProgressPct}%` }}
              />
            </div>
          </div>
        )}

        {match.status === 'innings_break' && match.target !== null && (
          <div className="flex items-center gap-2 rounded-xl border border-neon-violet/40 bg-neon-violet/14 px-3.5 py-2.5 text-xs font-semibold text-violet-100">
            <ShieldCheck
              className="h-4 w-4 shrink-0 text-neon-violet-bright"
              aria-hidden="true"
            />
            <span>Target set: {match.target} runs</span>
          </div>
        )}

        {match.status === 'completed' && match.result && (
          <div className="flex items-center gap-2 rounded-xl border border-neon-gold/45 bg-neon-amber/15 px-3.5 py-2.5 text-xs font-bold text-amber-100">
            <Trophy
              className="h-4 w-4 shrink-0 text-neon-gold"
              aria-hidden="true"
            />
            <span>{match.result}</span>
          </div>
        )}

        {match.status === 'live' && match.currentInnings === 1 && activeInnings && (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between font-mono text-[10px] text-slate-400 tabular-nums-strict">
              <span>1st Innings Progress</span>
              <span>
                {activeInnings.overs} / {match.oversPerInnings}.0 ov
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-stadium-deep/80">
              <div
                className="h-full rounded-full bg-gradient-to-r from-neon-sky to-neon-emerald-bright transition-all duration-500"
                style={{ width: `${innings1ProgressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Active Crease Strip (hidden once match finishes) */}
        {match.status === 'completed' ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stadium-border bg-stadium-deep/55 px-3.5 py-2.5 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-semibold text-neon-gold">
              <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Final Summary
            </span>
            <span className="font-mono text-[11px] text-slate-300 tabular-nums-strict">
              {match.innings
                .map((inn) => `${inn.shortName} ${inn.runs}/${inn.wickets} (${inn.overs})`)
                .join(' · ')}
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="flex items-center gap-2 rounded-xl border border-neon-sky/30 bg-stadium-deep/55 px-3 py-2">
              <Flame
                className="h-3.5 w-3.5 shrink-0 text-neon-sky-bright"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold tracking-wider text-neon-sky-bright uppercase">
                  Striker
                </p>
                <p className="truncate text-xs font-semibold text-white">
                  {strikerLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-stadium-border bg-stadium-deep/55 px-3 py-2">
              <CircleDot
                className="h-3.5 w-3.5 shrink-0 text-slate-400"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Non-Striker
                </p>
                <p className="truncate text-xs font-medium text-slate-200">
                  {nonStrikerLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-neon-violet/30 bg-stadium-deep/55 px-3 py-2">
              <Target
                className="h-3.5 w-3.5 shrink-0 text-neon-violet-bright"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold tracking-wider text-neon-violet-bright uppercase">
                  Bowler
                </p>
                <p className="truncate text-xs font-semibold text-white">
                  {bowlerLabel}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
