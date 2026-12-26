import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  Flame,
  RefreshCw,
  Target,
  WifiOff,
  Zap,
} from 'lucide-react';
import { useScorecardQuery } from '../../hooks/useCricketQueries';
import type { LiveBall } from '../../hooks/useMatchSocket';
import {
  formatClockTime,
  formatRunRate,
  formatStrikeRate,
  getTeamAccent,
} from '../../lib/format';
import type { MatchScorecard, MatchSummary } from '../../types/cricket';
import { getBroadcastTheme } from '../../utils/broadcastTheme';
import { CountUp } from '../ui/CountUp';
import { BattingTable } from './BattingTable';
import { BowlingTable } from './BowlingTable';
import { FallOfWicketsTimeline } from './FallOfWicketsTimeline';
import { ManhattanChart } from './ManhattanChart';
import { RunBreakdownChart } from './RunBreakdownChart';
import { WormChart } from './WormChart';

interface ScorecardSectionProps {
  matchId: string;
  match: MatchSummary | null;
  balls: LiveBall[];
}

interface CachedScorecardSnapshot {
  savedAt: string;
  data: MatchScorecard;
}

function getOfflineScorecardKey(matchId: string): string {
  return `krikbuzz_offline_scorecard_${matchId}`;
}

function readOfflineScorecard(matchId: string): CachedScorecardSnapshot | null {
  if (typeof window === 'undefined' || !matchId) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(getOfflineScorecardKey(matchId));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<CachedScorecardSnapshot>;
    if (
      typeof parsed?.savedAt === 'string' &&
      parsed.data &&
      Array.isArray(parsed.data.innings)
    ) {
      return {
        savedAt: parsed.savedAt,
        data: parsed.data,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeOfflineScorecard(matchId: string, data: MatchScorecard): void {
  if (typeof window === 'undefined' || !matchId) {
    return;
  }
  try {
    const payload: CachedScorecardSnapshot = {
      savedAt: new Date().toISOString(),
      data,
    };
    window.localStorage.setItem(
      getOfflineScorecardKey(matchId),
      JSON.stringify(payload)
    );
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function ScorecardSection({
  matchId,
  match,
  balls,
}: ScorecardSectionProps) {
  const scorecardQuery = useScorecardQuery(matchId, { refetchInterval: 10_000 });
  const liveScorecard = scorecardQuery.data;

  const [trackedMatchId, setTrackedMatchId] = useState(matchId);
  const [cachedSnapshot, setCachedSnapshot] =
    useState<CachedScorecardSnapshot | null>(() =>
      readOfflineScorecard(matchId)
    );
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  // Null means follow match.currentInnings until user explicitly picks a tab
  const [userSelectedInnings, setUserSelectedInnings] = useState<number | null>(
    null
  );

  if (trackedMatchId !== matchId) {
    setTrackedMatchId(matchId);
    setCachedSnapshot(readOfflineScorecard(matchId));
    setUserSelectedInnings(null);
  }

  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  useEffect(() => {
    if (liveScorecard) {
      writeOfflineScorecard(matchId, liveScorecard);
    }
  }, [matchId, liveScorecard, scorecardQuery.dataUpdatedAt]);

  const scorecard =
    liveScorecard ??
    (isOffline || scorecardQuery.isError ? cachedSnapshot?.data : undefined);

  const showOfflineBanner = Boolean(
    scorecard &&
      (isOffline || (!liveScorecard && scorecardQuery.isError && cachedSnapshot))
  );
  const offlineSavedAt =
    liveScorecard && scorecardQuery.dataUpdatedAt > 0
      ? new Date(scorecardQuery.dataUpdatedAt).toISOString()
      : cachedSnapshot?.savedAt ?? null;

  const cycleBalls = useMemo(() => {
    const activeCycle = scorecard?.cycle ?? match?.cycle;
    return activeCycle !== undefined
      ? balls.filter((b) => b.cycle === activeCycle)
      : balls;
  }, [balls, scorecard?.cycle, match?.cycle]);

  if (scorecardQuery.isPending && !scorecard) {
    return (
      <section
        aria-label="Scorecard loading"
        className="flex flex-col gap-4"
      >
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="h-24 animate-shimmer rounded-2xl" />
          <div className="h-24 animate-shimmer rounded-2xl" />
          <div className="h-24 animate-shimmer rounded-2xl" />
          <div className="h-24 animate-shimmer rounded-2xl" />
        </div>
        <div className="h-72 animate-shimmer rounded-2xl" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="h-72 animate-shimmer rounded-2xl lg:col-span-7" />
          <div className="h-72 animate-shimmer rounded-2xl lg:col-span-5" />
        </div>
        <div className="h-56 animate-shimmer rounded-2xl" />
      </section>
    );
  }

  if (scorecardQuery.isError && !scorecard) {
    return (
      <section
        role="alert"
        className="kb-rect-rose rounded-2xl p-6 text-center"
      >
        <AlertCircle
          className="mx-auto mb-2 h-6 w-6 text-rose-700"
          aria-hidden="true"
        />
        <h2 className="font-display text-base font-bold text-slate-950">
          Unable to load match scorecard
        </h2>
        <p className="mt-1 text-xs text-rose-900">
          {scorecardQuery.error instanceof Error
            ? scorecardQuery.error.message
            : 'Please check your connection and try again.'}
        </p>
        <button
          type="button"
          onClick={() => void scorecardQuery.refetch()}
          className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-700/40 bg-rose-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-800"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </button>
      </section>
    );
  }

  if (!scorecard || scorecard.innings.length === 0) {
    return (
      <section className="kb-rect-ivory rounded-2xl px-6 py-12 text-center">
        <p className="text-sm font-semibold text-slate-800">
          Scorecard data will appear once the match starts.
        </p>
      </section>
    );
  }

  const theme = getBroadcastTheme(
    scorecard.format ?? match?.format,
    match?.ballType
  );

  const defaultInnings = scorecard.currentInnings || 1;
  const selectedExists =
    userSelectedInnings !== null &&
    scorecard.innings.some((inn) => inn.inningsNumber === userSelectedInnings);
  const selectedInningsNumber = selectedExists
    ? userSelectedInnings
    : defaultInnings;

  const selectedInnings =
    scorecard.innings.find(
      (inn) => inn.inningsNumber === selectedInningsNumber
    ) ?? scorecard.innings[0];

  const totalFours = scorecard.innings.reduce((sum, i) => sum + i.fours, 0);
  const totalSixes = scorecard.innings.reduce((sum, i) => sum + i.sixes, 0);

  const inn1 = scorecard.innings[0];
  const inn2 = scorecard.innings[1];
  const teamColors = {
    inn1Short: inn1?.shortName || scorecard.teams[0]?.shortName || 'MM',
    inn1Name: inn1?.battingTeam || scorecard.teams[0]?.name || 'Innings 1',
    inn2Short: inn2?.shortName || scorecard.teams[1]?.shortName || 'CC',
    inn2Name: inn2?.battingTeam || scorecard.teams[1]?.name || 'Innings 2',
  };

  const selectedRoster =
    match?.teams.find((t) => t.name === selectedInnings.battingTeam)?.players ??
    scorecard.teams.find((t) => t.name === selectedInnings.battingTeam)
      ?.players ??
    [];

  const isSelectedCurrentInnings =
    scorecard.status !== 'completed' &&
    selectedInnings.inningsNumber === scorecard.currentInnings;

  const contextCard = (() => {
    if (scorecard.status === 'completed' && scorecard.result) {
      return {
        label: 'Result',
        primary: 'Final',
        detail: scorecard.result,
        accent: 'text-amber-800',
      };
    }
    if (scorecard.status === 'innings_break' && scorecard.target !== null) {
      return {
        label: 'Target Set',
        primary: String(scorecard.target),
        detail: `To win in ${scorecard.oversPerInnings} ov`,
        accent: 'text-violet-800',
      };
    }
    if (scorecard.chase) {
      const rrr =
        scorecard.chase.requiredRunRate !== null
          ? `RRR ${formatRunRate(scorecard.chase.requiredRunRate)}`
          : 'Chase live';
      return {
        label: 'Chase Equation',
        primary: `${scorecard.chase.runsNeeded} off ${scorecard.chase.ballsRemaining}`,
        detail: `Target ${scorecard.chase.target} · ${rrr}`,
        accent: 'text-sky-900',
      };
    }
    return {
      label: 'Current RR',
      primary: formatRunRate(inn1?.runRate ?? 0),
      detail: `${inn1?.overs ?? '0.0'} / ${scorecard.oversPerInnings}.0 ov`,
      accent: 'text-emerald-900',
    };
  })();

  return (
    <div className={`flex flex-col gap-4 ${theme.rootClass}`}>
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            className={`${theme.headingFontClass} text-lg font-bold text-white sm:text-xl`}
          >
            Scorecard &amp; Analytics
          </h2>
          <p className="text-[11px] text-slate-300">
            {showOfflineBanner
              ? 'Offline snapshot · Reconnect to resume live sync'
              : 'Live stats auto-sync · Updated every 10s'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void scorecardQuery.refetch()}
          aria-label="Refresh scorecard"
          title="Refresh scorecard"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stadium-border bg-stadium-card/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-neon-sky/45 hover:text-white"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${scorecardQuery.isFetching ? 'animate-spin text-neon-sky-bright' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </div>

      {showOfflineBanner && (
        <div
          role="status"
          aria-live="polite"
          className="kb-rect-sun flex flex-wrap items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-bold text-amber-950"
        >
          <WifiOff
            className="h-4 w-4 shrink-0 text-amber-800"
            aria-hidden="true"
          />
          <span>
            Offline Mode · Showing cached scorecard
            {offlineSavedAt ? ` from ${formatClockTime(offlineSavedAt)}` : ''}
          </span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-4">
        <div className="kb-rect-mint rounded-2xl p-3.5">
          <p className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-emerald-900 uppercase">
            <Award className="h-3 w-3" aria-hidden="true" />
            Top Batter
          </p>
          {scorecard.topScorer ? (
            <>
              <p
                className={`mt-1.5 flex items-baseline gap-1 ${theme.scoreFontClass} text-2xl font-bold text-slate-950 tabular-nums-strict`}
              >
                <CountUp value={scorecard.topScorer.runs} />
                <span className="font-mono text-xs font-medium text-slate-700">
                  ({scorecard.topScorer.balls}b)
                </span>
              </p>
              <p className="mt-0.5 truncate text-xs font-medium text-slate-800">
                {scorecard.topScorer.name} · SR{' '}
                {formatStrikeRate(scorecard.topScorer.strikeRate)}
              </p>
            </>
          ) : (
            <p className="mt-2 text-xs font-medium text-slate-700">
              Building innings…
            </p>
          )}
        </div>

        <div className="kb-rect-lavender rounded-2xl p-3.5">
          <p className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-violet-900 uppercase">
            <Target className="h-3 w-3" aria-hidden="true" />
            Top Bowler
          </p>
          {scorecard.topWicketTaker ? (
            <>
              <p
                className={`mt-1.5 flex items-baseline gap-1 ${theme.scoreFontClass} text-2xl font-bold text-slate-950 tabular-nums-strict`}
              >
                <span>
                  {scorecard.topWicketTaker.wickets}/
                  {scorecard.topWicketTaker.runsConceded}
                </span>
                <span className="font-mono text-xs font-medium text-slate-700">
                  ({scorecard.topWicketTaker.overs})
                </span>
              </p>
              <p className="mt-0.5 truncate text-xs font-medium text-slate-800">
                {scorecard.topWicketTaker.name} · Ec{' '}
                {formatRunRate(scorecard.topWicketTaker.economy)}
              </p>
            </>
          ) : (
            <p className="mt-2 text-xs font-medium text-slate-700">
              No wickets yet
            </p>
          )}
        </div>

        <div className="kb-rect-sun rounded-2xl p-3.5">
          <p className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-amber-900 uppercase">
            <Zap className="h-3 w-3" aria-hidden="true" />
            Boundaries
          </p>
          <p
            className={`mt-1.5 ${theme.scoreFontClass} text-2xl font-bold text-slate-950 tabular-nums-strict`}
          >
            <CountUp value={totalFours + totalSixes} />
          </p>
          <p className="mt-0.5 font-mono text-[11px] font-semibold text-slate-800 tabular-nums-strict">
            <span className="text-emerald-800">{totalFours} fours</span> ·{' '}
            <span className="text-amber-900">{totalSixes} sixes</span>
          </p>
        </div>

        <div className="kb-rect-sky rounded-2xl p-3.5">
          <p
            className={`flex items-center gap-1 text-[10px] font-bold tracking-wider uppercase ${contextCard.accent}`}
          >
            <Flame className="h-3 w-3" aria-hidden="true" />
            {contextCard.label}
          </p>
          <p
            className={`mt-1.5 truncate ${theme.scoreFontClass} text-xl font-bold text-slate-950 tabular-nums-strict sm:text-2xl`}
          >
            {contextCard.primary}
          </p>
          <p className="mt-0.5 truncate text-[11px] font-medium text-slate-800 tabular-nums-strict">
            {contextCard.detail}
          </p>
        </div>
      </div>

      {/* Innings Switcher Pills */}
      <div
        className="flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Select innings"
      >
        {scorecard.innings.map((inn) => {
          const isSelected = inn.inningsNumber === selectedInningsNumber;
          const accent = getTeamAccent(inn.shortName);
          const started =
            inn.legalBalls > 0 ||
            inn.runs > 0 ||
            inn.wickets > 0 ||
            inn.inningsNumber === scorecard.currentInnings;

          return (
            <button
              key={inn.inningsNumber}
              type="button"
              onClick={() => setUserSelectedInnings(inn.inningsNumber)}
              aria-pressed={isSelected}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                isSelected
                  ? `${accent.borderClass} ${accent.bgSoftClass} text-white shadow-sm`
                  : 'border-stadium-border bg-stadium-card/65 text-slate-300 hover:border-slate-500/60 hover:text-white'
              }`}
            >
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded-md bg-gradient-to-br font-display text-[9px] font-bold ${accent.gradientClass} ${accent.textOnGradientClass}`}
              >
                {inn.shortName}
              </span>
              <span className="font-mono tabular-nums-strict">
                {inn.shortName} ·{' '}
                {started ? `${inn.runs}/${inn.wickets} (${inn.overs})` : 'Yet to bat'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Recharts Analytics Deck */}
      <WormChart
        inningsList={scorecard.innings}
        target={scorecard.target}
        oversPerInnings={scorecard.oversPerInnings}
        teamColors={teamColors}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <ManhattanChart
            inningsList={scorecard.innings}
            selectedInnings={selectedInnings.inningsNumber}
            oversPerInnings={scorecard.oversPerInnings}
            teamShort={selectedInnings.shortName}
            teamName={selectedInnings.battingTeam}
          />
        </div>
        <div className="min-w-0 lg:col-span-5">
          <RunBreakdownChart innings={selectedInnings} cycleBalls={cycleBalls} />
        </div>
      </div>

      {/* Detailed Scorecard Deck */}
      <BattingTable
        innings={selectedInnings}
        isCurrentInnings={isSelectedCurrentInnings}
        strikerName={isSelectedCurrentInnings ? scorecard.striker : undefined}
        nonStrikerName={
          isSelectedCurrentInnings ? scorecard.nonStriker : undefined
        }
        teamShort={selectedInnings.shortName}
        rosterNames={selectedRoster}
      />

      <BowlingTable
        innings={selectedInnings}
        activeBowlerName={
          isSelectedCurrentInnings ? scorecard.bowler : undefined
        }
      />

      <FallOfWicketsTimeline
        fallOfWickets={selectedInnings.fallOfWickets}
        teamShort={selectedInnings.shortName}
      />
    </div>
  );
}

export default ScorecardSection;
