import { useMemo } from 'react';
import {
  ArrowRight,
  Flame,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { useScorecardQuery } from '../../hooks/useCricketQueries';
import type { LiveBall } from '../../hooks/useMatchSocket';
import {
  formatRunRate,
  formatStrikeRate,
  getTeamAccent,
} from '../../lib/format';
import type { AppTab, MatchSummary } from '../../types/cricket';
import { getBroadcastTheme } from '../../utils/broadcastTheme';
import { ReviewsSummaryCard } from './ReviewsSummaryCard';

interface LiveInsightsPanelProps {
  matchId: string;
  match: MatchSummary | null;
  balls: LiveBall[];
  onNavigateTab: (tab: AppTab) => void;
}

export function LiveInsightsPanel({
  matchId,
  match,
  balls,
  onNavigateTab,
}: LiveInsightsPanelProps) {
  const scorecardQuery = useScorecardQuery(matchId, { refetchInterval: 10_000 });
  const scorecard = scorecardQuery.data;
  const isInitialLoading = scorecardQuery.isPending && !scorecard;

  const recentForm = useMemo(() => {
    const cycleBalls = match
      ? balls.filter((b) => b.cycle === match.cycle)
      : balls;
    const activeInnings =
      match?.currentInnings ??
      (cycleBalls.length > 0 ? cycleBalls[cycleBalls.length - 1].innings : 1);
    const inningsBalls = cycleBalls.filter((b) => b.innings === activeInnings);
    const last12 = inningsBalls.slice(-12);

    let runs = 0;
    let fours = 0;
    let sixes = 0;
    let wickets = 0;
    for (const ball of last12) {
      runs += ball.runs;
      if (ball.runsOffBat === 4) fours += 1;
      if (ball.runsOffBat === 6) sixes += 1;
      if (ball.isWicket) wickets += 1;
    }

    const activeInnSummary =
      match?.innings[Math.max(0, activeInnings - 1)] ?? null;
    const maxBallOver = inningsBalls.reduce(
      (max, b) => Math.max(max, b.over),
      0
    );
    const legalBalls = activeInnSummary?.legalBalls ?? 0;
    const oversPerInnings = match?.oversPerInnings ?? 20;

    // Predictable next open over accounts for wides/no-balls that lock the active over early
    const nextUnlockedOver = Math.max(
      Math.floor(legalBalls / 6) + 1,
      maxBallOver + 1
    );

    let predictBadge = `Ov ${Math.min(nextUnlockedOver, oversPerInnings)} open`;
    if (match?.status === 'completed') {
      predictBadge = 'Next cycle';
    } else if (nextUnlockedOver > oversPerInnings) {
      predictBadge = activeInnings === 1 ? 'Next innings' : 'Final over';
    }

    return {
      count: last12.length,
      runs,
      fours,
      sixes,
      wickets,
      crr: activeInnSummary?.runRate ?? 0,
      predictBadge,
    };
  }, [match, balls]);

  const topScorerShort = scorecard?.topScorer
    ? match?.teams.find((t) => t.name === scorecard.topScorer?.team)?.shortName ??
      'TM'
    : 'TM';
  const topBowlerShort = scorecard?.topWicketTaker
    ? match?.teams.find((t) => t.name === scorecard.topWicketTaker?.team)
        ?.shortName ?? 'TM'
    : 'TM';

  const theme = getBroadcastTheme(match?.format, match?.ballType);
  return (
    <aside
      aria-label="Live match insights"
      className={`${theme.rootClass} flex flex-col gap-3`}
    >
      {/* Top Performers */}
      <div className={`${theme.rects.topPerformers} rounded-2xl p-3.5`}>
        <div className="mb-3 flex items-center justify-between">
          <h2
            className={`${theme.headingFontClass} flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-950 uppercase`}
          >
            <TrendingUp
              className="h-3.5 w-3.5 text-blue-800"
              aria-hidden="true"
            />
            Top Performers
          </h2>
        </div>

        {isInitialLoading ? (
          <div className="flex flex-col gap-2.5">
            <div className="h-14 animate-pulse rounded-xl bg-slate-900/12" />
            <div className="h-14 animate-pulse rounded-xl bg-slate-900/12" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
            {/* Top Batter */}
            <div className="rounded-xl border border-slate-900/15 bg-white/75 p-3">
              <p className="mb-1.5 text-[10px] font-bold tracking-wider text-emerald-800 uppercase">
                Top Batter
              </p>
              {scorecard?.topScorer ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-950">
                      {scorecard.topScorer.name}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span
                        className={`rounded px-1 py-0.5 font-display text-[9px] font-bold bg-gradient-to-br ring-1 ring-slate-900/15 ${getTeamAccent(topScorerShort).gradientClass} ${getTeamAccent(topScorerShort).textOnGradientClass}`}
                      >
                        {topScorerShort}
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-slate-700 tabular-nums-strict">
                        SR {formatStrikeRate(scorecard.topScorer.strikeRate)}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono tabular-nums-strict">
                    <p className="text-sm font-bold text-emerald-800">
                      {scorecard.topScorer.runs}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-600">
                      ({scorecard.topScorer.balls}b)
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-xs font-medium text-slate-700">Building innings...</p>
              )}
            </div>

            {/* Top Bowler */}
            <div className="rounded-xl border border-slate-900/15 bg-white/75 p-3">
              <p className="mb-1.5 text-[10px] font-bold tracking-wider text-violet-800 uppercase">
                Top Bowler
              </p>
              {scorecard?.topWicketTaker ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-950">
                      {scorecard.topWicketTaker.name}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span
                        className={`rounded px-1 py-0.5 font-display text-[9px] font-bold bg-gradient-to-br ring-1 ring-slate-900/15 ${getTeamAccent(topBowlerShort).gradientClass} ${getTeamAccent(topBowlerShort).textOnGradientClass}`}
                      >
                        {topBowlerShort}
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-slate-700 tabular-nums-strict">
                        Econ {formatRunRate(scorecard.topWicketTaker.economy)}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono tabular-nums-strict">
                    <p className="text-sm font-bold text-violet-800">
                      {scorecard.topWicketTaker.wickets}/
                      {scorecard.topWicketTaker.runsConceded}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-600">
                      ({scorecard.topWicketTaker.overs} ov)
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-xs font-medium text-slate-700">No wickets yet</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Recent Form & Pace */}
      <div className={`${theme.rects.last12} rounded-2xl p-3.5`}>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h2
            className={`${theme.headingFontClass} flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-950 uppercase`}
          >
            <Flame
              className="h-3.5 w-3.5 text-amber-700"
              aria-hidden="true"
            />
            Last {recentForm.count || 12} Balls
          </h2>
          <div className="flex items-center gap-1 font-mono text-[10px] tabular-nums-strict">
            <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-bold text-emerald-900 ring-1 ring-emerald-700/30">
              CRR {formatRunRate(recentForm.crr)}
            </span>
            {scorecard?.chase?.requiredRunRate !== null &&
              scorecard?.chase?.requiredRunRate !== undefined && (
                <span className="rounded bg-blue-100 px-1.5 py-0.5 font-bold text-blue-900 ring-1 ring-blue-700/30">
                  RRR {formatRunRate(scorecard.chase.requiredRunRate)}
                </span>
              )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center font-mono tabular-nums-strict">
          <div className="rounded-xl border border-slate-900/15 bg-white/80 px-2 py-2">
            <p className="text-base font-bold text-slate-950">{recentForm.runs}</p>
            <p className="font-sans text-[10px] font-semibold text-slate-600">Runs</p>
          </div>
          <div className="rounded-xl border border-slate-900/15 bg-white/80 px-2 py-2">
            <p className="text-base font-bold text-amber-800">
              {recentForm.fours}/{recentForm.sixes}
            </p>
            <p className="font-sans text-[10px] font-semibold text-slate-600">4s / 6s</p>
          </div>
          <div className="rounded-xl border border-slate-900/15 bg-white/80 px-2 py-2">
            <p className="text-base font-bold text-rose-700">
              {recentForm.wickets}
            </p>
            <p className="font-sans text-[10px] font-semibold text-slate-600">Wkts</p>
          </div>
        </div>
      </div>

      {/* DRS Reviews Summary (strictly below Last 12 Balls, above Predict Next Over; silent when disabled) */}
      <ReviewsSummaryCard match={match} />

      {/* Quick Action Teasers */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
        <button
          type="button"
          onClick={() => onNavigateTab('predict')}
          className={`${theme.rects.predict} group flex items-center justify-between gap-3 rounded-2xl p-3.5 text-left transition-all hover:-translate-y-0.5`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/85 text-amber-800 ring-1 ring-amber-700/35">
              <Trophy className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-950">Predict Next Over</p>
              <p className="font-mono text-[11px] font-bold text-amber-900 tabular-nums-strict">
                {recentForm.predictBadge}
              </p>
            </div>
          </div>
          <ArrowRight
            className="h-4 w-4 shrink-0 text-slate-700 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-900"
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('ask')}
          className={`${theme.rects.ask} group flex items-center justify-between gap-3 rounded-2xl p-3.5 text-left transition-all hover:-translate-y-0.5`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/85 text-violet-800 ring-1 ring-violet-700/35">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-950">Ask Match AI</p>
              <p className="truncate text-[11px] font-medium text-slate-700">
                Check top scorers or chase math
              </p>
            </div>
          </div>
          <Target
            className="h-4 w-4 shrink-0 text-slate-700 transition-transform group-hover:translate-x-0.5 group-hover:text-violet-900"
            aria-hidden="true"
          />
        </button>
      </div>
    </aside>
  );
}
