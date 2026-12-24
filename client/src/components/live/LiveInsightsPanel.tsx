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

  return (
    <aside aria-label="Live match insights" className="flex flex-col gap-3">
      {/* Top Performers */}
      <div className="glass-card rounded-2xl p-3.5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-slate-200 uppercase">
            <TrendingUp
              className="h-3.5 w-3.5 text-neon-sky-bright"
              aria-hidden="true"
            />
            Top Performers
          </h2>
        </div>

        {isInitialLoading ? (
          <div className="flex flex-col gap-2.5">
            <div className="h-14 animate-shimmer rounded-xl" />
            <div className="h-14 animate-shimmer rounded-xl" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
            {/* Top Batter */}
            <div className="rounded-xl border border-stadium-border bg-stadium-deep/60 p-3">
              <p className="mb-1.5 text-[10px] font-semibold tracking-wider text-neon-emerald-bright uppercase">
                Top Batter
              </p>
              {scorecard?.topScorer ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-white">
                      {scorecard.topScorer.name}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span
                        className={`rounded px-1 py-0.5 font-display text-[9px] font-bold text-stadium-deep bg-gradient-to-br ${getTeamAccent(topScorerShort).gradientClass}`}
                      >
                        {topScorerShort}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums-strict">
                        SR {formatStrikeRate(scorecard.topScorer.strikeRate)}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono tabular-nums-strict">
                    <p className="text-sm font-bold text-neon-emerald-bright">
                      {scorecard.topScorer.runs}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      ({scorecard.topScorer.balls}b)
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400">Building innings...</p>
              )}
            </div>

            {/* Top Bowler */}
            <div className="rounded-xl border border-stadium-border bg-stadium-deep/60 p-3">
              <p className="mb-1.5 text-[10px] font-semibold tracking-wider text-neon-violet-bright uppercase">
                Top Bowler
              </p>
              {scorecard?.topWicketTaker ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-white">
                      {scorecard.topWicketTaker.name}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span
                        className={`rounded px-1 py-0.5 font-display text-[9px] font-bold text-stadium-deep bg-gradient-to-br ${getTeamAccent(topBowlerShort).gradientClass}`}
                      >
                        {topBowlerShort}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums-strict">
                        Econ {formatRunRate(scorecard.topWicketTaker.economy)}
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono tabular-nums-strict">
                    <p className="text-sm font-bold text-neon-violet-bright">
                      {scorecard.topWicketTaker.wickets}/
                      {scorecard.topWicketTaker.runsConceded}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      ({scorecard.topWicketTaker.overs} ov)
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400">No wickets yet</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Recent Form & Pace */}
      <div className="glass-card rounded-2xl p-3.5">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-slate-200 uppercase">
            <Flame
              className="h-3.5 w-3.5 text-neon-gold"
              aria-hidden="true"
            />
            Last {recentForm.count || 12} Balls
          </h2>
          <div className="flex items-center gap-1 font-mono text-[10px] tabular-nums-strict">
            <span className="rounded bg-neon-emerald/15 px-1.5 py-0.5 font-semibold text-neon-emerald-bright">
              CRR {formatRunRate(recentForm.crr)}
            </span>
            {scorecard?.chase?.requiredRunRate !== null &&
              scorecard?.chase?.requiredRunRate !== undefined && (
                <span className="rounded bg-neon-sky/15 px-1.5 py-0.5 font-semibold text-neon-sky-bright">
                  RRR {formatRunRate(scorecard.chase.requiredRunRate)}
                </span>
              )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center font-mono tabular-nums-strict">
          <div className="rounded-xl border border-stadium-border bg-stadium-deep/60 px-2 py-2">
            <p className="text-base font-bold text-white">{recentForm.runs}</p>
            <p className="font-sans text-[10px] text-slate-400">Runs</p>
          </div>
          <div className="rounded-xl border border-stadium-border bg-stadium-deep/60 px-2 py-2">
            <p className="text-base font-bold text-neon-gold">
              {recentForm.fours}/{recentForm.sixes}
            </p>
            <p className="font-sans text-[10px] text-slate-400">4s / 6s</p>
          </div>
          <div className="rounded-xl border border-stadium-border bg-stadium-deep/60 px-2 py-2">
            <p className="text-base font-bold text-neon-crimson">
              {recentForm.wickets}
            </p>
            <p className="font-sans text-[10px] text-slate-400">Wkts</p>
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
          className="glass-card group flex items-center justify-between gap-3 rounded-2xl p-3.5 text-left transition-colors hover:border-neon-amber/45"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neon-amber/15 text-neon-gold ring-1 ring-neon-amber/30">
              <Trophy className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white">Predict Next Over</p>
              <p className="font-mono text-[11px] text-neon-gold tabular-nums-strict">
                {recentForm.predictBadge}
              </p>
            </div>
          </div>
          <ArrowRight
            className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-neon-gold"
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('ask')}
          className="glass-card group flex items-center justify-between gap-3 rounded-2xl p-3.5 text-left transition-colors hover:border-neon-violet/45"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neon-violet/15 text-neon-violet-bright ring-1 ring-neon-violet/30">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white">Ask Match AI</p>
              <p className="truncate text-[11px] text-slate-400">
                Check top scorers or chase math
              </p>
            </div>
          </div>
          <Target
            className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-neon-violet-bright"
            aria-hidden="true"
          />
        </button>
      </div>
    </aside>
  );
}
