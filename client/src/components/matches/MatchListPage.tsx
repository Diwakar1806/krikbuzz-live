import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Play,
  RefreshCw,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import { useMatchesQuery } from '../../hooks/useCricketQueries';
import type { BallType, InningsSummary, MatchSummary } from '../../types/cricket';
import { AuroraBackdrop } from '../ui/AuroraBackdrop';
import { CricketBallBadge } from '../ui/CricketBallBadge';
import { ShinyText } from '../ui/ShinyText';

interface MatchListPageProps {
  onSelectMatch: (matchId: string) => void;
  onReplayIntro?: () => void;
}

type FormatFilter = 'all' | 'T20' | 'Test' | 'Day-Night Test';

const FORMAT_FILTERS: readonly { id: FormatFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'T20', label: 'T20' },
  { id: 'Test', label: 'Test' },
  { id: 'Day-Night Test', label: 'Day-Night Test' },
];

const BALL_META: Record<
  BallType,
  { label: string; badgeClass: string; hoverBorderClass: string }
> = {
  white: {
    label: 'White Ball',
    badgeClass: 'border-slate-300/35 bg-white/10 text-slate-100',
    hoverBorderClass: 'hover:border-neon-sky-bright/55',
  },
  red: {
    label: 'Red Ball',
    badgeClass: 'border-red-400/40 bg-red-500/15 text-red-200',
    hoverBorderClass: 'hover:border-red-400/60',
  },
  pink: {
    label: 'Pink Ball',
    badgeClass: 'border-pink-400/45 bg-pink-500/15 text-pink-200',
    hoverBorderClass: 'hover:border-pink-400/65',
  },
};

const TEAM_MONOGRAM_GRADIENT: Record<string, string> = {
  MM: 'from-neon-sky to-blue-600',
  CC: 'from-neon-amber to-orange-500',
  DD: 'from-red-500 to-rose-700',
  BB: 'from-violet-500 to-indigo-600',
  KK: 'from-purple-500 to-fuchsia-600',
  HH: 'from-orange-400 to-amber-600',
};

function resolveBallType(match: MatchSummary): BallType {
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

function findTeamInnings(
  innings: InningsSummary[],
  teamName: string
): InningsSummary | null {
  return innings.find((inn) => inn.battingTeam === teamName) ?? null;
}

export function MatchListPage({
  onSelectMatch,
  onReplayIntro,
}: MatchListPageProps) {
  const matchesQuery = useMatchesQuery({ refetchInterval: 10_000 });
  const [formatFilter, setFormatFilter] = useState<FormatFilter>('all');

  const matches = useMemo(() => matchesQuery.data ?? [], [matchesQuery.data]);

  const counts = useMemo(() => {
    const map: Record<FormatFilter, number> = {
      all: matches.length,
      T20: 0,
      Test: 0,
      'Day-Night Test': 0,
    };
    for (const m of matches) {
      if (m.format === 'T20') map.T20 += 1;
      else if (m.format === 'Test') map.Test += 1;
      else if (m.format === 'Day-Night Test') map['Day-Night Test'] += 1;
    }
    return map;
  }, [matches]);

  const filtered = useMemo(
    () =>
      formatFilter === 'all'
        ? matches
        : matches.filter((m) => m.format === formatFilter),
    [matches, formatFilter]
  );

  return (
    <section aria-label="Live matches hub" className="flex flex-col gap-5">
      {/* Hero Banner */}
      <div className="glass-card relative overflow-hidden rounded-2xl p-5 sm:p-7">
        <AuroraBackdrop intensity="subtle" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-stadium-border bg-stadium-deep/75 px-3 py-1 text-[11px] font-bold tracking-wider uppercase">
              <span
                className="h-1.5 w-1.5 animate-pulse rounded-full bg-neon-emerald-bright"
                aria-hidden="true"
              />
              <ShinyText text="LIVE MATCH CENTER" tone="emerald" />
            </span>
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Select a Live Match
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
              Watch T20 white-ball, Test red-ball, and Day-Night pink-ball
              action with sub-second ball updates, reconnect replay, predictions,
              and grounded match AI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onReplayIntro && (
              <button
                type="button"
                onClick={onReplayIntro}
                aria-label="Replay batting six intro animation"
                title="Replay Shot"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-neon-amber/35 bg-neon-amber/10 px-3.5 text-xs font-semibold text-neon-gold transition-colors hover:border-neon-gold/60 hover:bg-neon-amber/18 hover:text-amber-100"
              >
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>Replay Shot</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void matchesQuery.refetch()}
              aria-label="Refresh match list"
              title="Refresh matches"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-stadium-border bg-stadium-deep/70 px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:border-neon-sky/45 hover:text-white"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  matchesQuery.isFetching ? 'animate-spin text-neon-sky-bright' : ''
                }`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* Format Filter Pills */}
      <div
        role="group"
        aria-label="Filter matches by format"
        className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5"
      >
        {FORMAT_FILTERS.map((opt) => {
          const active = formatFilter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFormatFilter(opt.id)}
              aria-pressed={active}
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                active
                  ? 'border-neon-emerald-bright/60 bg-neon-emerald/16 text-white shadow-[0_0_16px_rgba(16,185,129,0.2)]'
                  : 'border-stadium-border bg-stadium-card/75 text-slate-300 hover:border-slate-500/70 hover:text-white'
              }`}
            >
              <span>{opt.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none tabular-nums-strict ${
                  active
                    ? 'bg-neon-emerald/25 text-neon-emerald-bright'
                    : 'bg-stadium-elevated text-slate-400'
                }`}
              >
                {counts[opt.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Match Cards Grid */}
      {matchesQuery.isPending && !matchesQuery.data ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="glass-card h-64 animate-shimmer rounded-2xl"
            />
          ))}
        </div>
      ) : matchesQuery.isError && !matchesQuery.data ? (
        <div
          role="alert"
          className="glass-card flex flex-col items-center justify-center rounded-2xl border border-neon-crimson/40 bg-neon-crimson/10 px-6 py-12 text-center"
        >
          <AlertCircle
            className="mb-2.5 h-7 w-7 text-neon-crimson"
            aria-hidden="true"
          />
          <h2 className="font-display text-base font-bold text-white">
            Could not load live matches
          </h2>
          <p className="mt-1 max-w-sm text-xs text-rose-100/85">
            {matchesQuery.error instanceof Error
              ? matchesQuery.error.message
              : 'Please check your connection and try again.'}
          </p>
          <button
            type="button"
            onClick={() => void matchesQuery.refetch()}
            className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-neon-crimson/25 px-4 text-xs font-semibold text-white transition-colors hover:bg-neon-crimson/35"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
          <Trophy
            className="mb-2.5 h-7 w-7 text-slate-500"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-slate-200">
            No {formatFilter === 'all' ? '' : `${formatFilter} `}matches live right now
          </p>
          {formatFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setFormatFilter('all')}
              className="mt-3 rounded-xl border border-neon-sky/40 bg-neon-sky/15 px-3.5 py-2 text-xs font-semibold text-neon-sky-bright hover:bg-neon-sky/25"
            >
              Show all formats
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((match) => {
            const ballType = resolveBallType(match);
            const ballMeta = BALL_META[ballType];
            const activeInn =
              match.innings[Math.max(0, match.currentInnings - 1)];

            const statusLabel =
              match.status === 'completed'
                ? 'COMPLETED'
                : match.status === 'innings_break'
                  ? 'INNINGS BREAK'
                  : 'LIVE';
            const statusClass =
              match.status === 'completed'
                ? 'border-neon-gold/40 bg-neon-amber/15 text-neon-gold'
                : match.status === 'innings_break'
                  ? 'border-neon-violet/40 bg-neon-violet/15 text-neon-violet-bright'
                  : 'border-neon-emerald/45 bg-neon-emerald/15 text-neon-emerald-bright';

            const footerText =
              match.status === 'completed' && match.result
                ? match.result
                : match.status === 'innings_break' && match.target !== null
                  ? `Target set: ${match.target} runs`
                  : match.tossText || `${match.format} · Cycle #${match.cycle}`;

            return (
              <button
                key={match.id}
                type="button"
                onClick={() => onSelectMatch(match.id)}
                className={`glass-card group flex flex-col justify-between gap-4 rounded-2xl p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:bg-stadium-elevated/70 hover:shadow-[0_14px_40px_rgba(2,6,23,0.6)] sm:p-5 ${ballMeta.hoverBorderClass}`}
              >
                {/* Card Header */}
                <div className="flex w-full items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider ${statusClass}`}
                    >
                      {match.status === 'live' && (
                        <span
                          className="h-1.5 w-1.5 animate-pulse rounded-full bg-neon-emerald-bright"
                          aria-hidden="true"
                        />
                      )}
                      {statusLabel}
                    </span>

                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${ballMeta.badgeClass}`}
                    >
                      {match.format} · {ballMeta.label}
                    </span>
                  </div>

                  <CricketBallBadge
                    size="sm"
                    variant={ballType}
                    spinning={match.status === 'live'}
                    title={`${ballMeta.label} · ${match.format}`}
                  />
                </div>

                {/* Teams & Live Scores */}
                <div className="flex w-full flex-col gap-2.5">
                  {match.teams.slice(0, 2).map((team) => {
                    const teamInn = findTeamInnings(match.innings, team.name);
                    const isBattingNow =
                      match.status === 'live' &&
                      activeInn?.battingTeam === team.name;
                    const hasStarted = Boolean(
                      teamInn &&
                        (teamInn.legalBalls > 0 ||
                          teamInn.runs > 0 ||
                          teamInn.wickets > 0 ||
                          isBattingNow)
                    );
                    const gradient =
                      TEAM_MONOGRAM_GRADIENT[team.shortName.toUpperCase()] ??
                      'from-neon-emerald to-neon-sky';

                    return (
                      <div
                        key={team.shortName}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 ${
                          isBattingNow
                            ? 'border-neon-emerald/35 bg-neon-emerald/8'
                            : 'border-stadium-border/80 bg-stadium-deep/55'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br font-display text-xs font-bold text-white shadow-sm ${gradient}`}
                          >
                            {team.shortName}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-display text-sm font-bold text-white">
                              {team.name}
                            </p>
                            {isBattingNow && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-neon-emerald-bright">
                                <span
                                  className="h-1.5 w-1.5 animate-pulse rounded-full bg-neon-emerald-bright"
                                  aria-hidden="true"
                                />
                                Batting
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="shrink-0 text-right font-mono tabular-nums-strict">
                          {hasStarted && teamInn ? (
                            <>
                              <p className="text-sm font-bold text-white">
                                {teamInn.runs}/{teamInn.wickets}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                {teamInn.overs} ov
                              </p>
                            </>
                          ) : (
                            <p className="text-xs font-medium text-slate-500">
                              Yet to bat
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Card Footer */}
                <div className="flex w-full items-center justify-between gap-3 border-t border-stadium-border/70 pt-3">
                  <p className="flex min-w-0 items-center gap-1.5 truncate text-[11px] text-slate-400">
                    {match.status === 'innings_break' && (
                      <ShieldCheck
                        className="h-3.5 w-3.5 shrink-0 text-neon-violet-bright"
                        aria-hidden="true"
                      />
                    )}
                    <span className="truncate">{footerText}</span>
                  </p>

                  <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-gradient-to-r from-neon-sky to-neon-emerald px-3 py-1.5 text-xs font-bold text-stadium-deep shadow-sm transition-transform group-hover:translate-x-0.5">
                    <span>Watch Live</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
