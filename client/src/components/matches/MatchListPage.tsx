import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  MapPin,
  Play,
  RefreshCw,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import {
  COMPLETED_MATCHES,
  CURRENT_LEAGUES,
  UPCOMING_MATCHES,
  type LeagueInfo,
} from '../../data/cricketHubData';
import { useMatchesQuery } from '../../hooks/useCricketQueries';
import type {
  BallType,
  InningsSummary,
  MatchCategory,
  MatchSummary,
} from '../../types/cricket';
import { AuroraBackdrop } from '../ui/AuroraBackdrop';
import { CricketBallBadge } from '../ui/CricketBallBadge';
import { ShinyText } from '../ui/ShinyText';
import { LeaguePointsModal } from './LeaguePointsModal';

interface MatchListPageProps {
  onSelectMatch: (matchId: string) => void;
  onReplayIntro?: () => void;
}

type PrimaryHubTab = 'completed' | 'live' | 'upcoming' | 'leagues';
type GenderFilter = 'all' | MatchCategory;

const PRIMARY_TABS: readonly { id: PrimaryHubTab; label: string }[] = [
  { id: 'completed', label: 'Completed' },
  { id: 'live', label: 'Live' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'leagues', label: 'Current Leagues' },
];

const GENDER_FILTERS: readonly { id: GenderFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'men', label: "Men's" },
  { id: 'women', label: "Women's" },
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

const CATEGORY_BADGE: Record<
  MatchCategory,
  { label: string; className: string }
> = {
  men: {
    label: "Men's",
    className: 'border-neon-sky/40 bg-neon-sky/12 text-neon-sky-bright',
  },
  women: {
    label: "Women's",
    className: 'border-pink-400/45 bg-pink-500/14 text-pink-200',
  },
};

const TEAM_MONOGRAM_GRADIENT: Record<string, string> = {
  MM: 'from-neon-sky to-blue-600',
  CC: 'from-neon-amber to-orange-500',
  DD: 'from-red-500 to-rose-700',
  BB: 'from-violet-500 to-indigo-600',
  KK: 'from-purple-500 to-fuchsia-600',
  HH: 'from-orange-400 to-amber-600',
  MMW: 'from-sky-400 to-cyan-600',
  BBW: 'from-fuchsia-500 to-violet-600',
  DDW: 'from-rose-500 to-red-600',
  UPW: 'from-amber-400 to-purple-600',
  GGW: 'from-orange-400 to-amber-600',
  IND: 'from-blue-500 to-sky-400',
  AUS: 'from-amber-400 to-yellow-600',
  SA: 'from-emerald-500 to-green-700',
  ENG: 'from-rose-500 to-blue-700',
  NZ: 'from-slate-500 to-slate-800',
  PAK: 'from-emerald-600 to-teal-800',
  INDW: 'from-sky-500 to-blue-600',
  AUSW: 'from-yellow-400 to-emerald-600',
  ENGW: 'from-pink-500 to-indigo-600',
  SAW: 'from-emerald-500 to-lime-600',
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

function resolveCategory(match: MatchSummary): MatchCategory {
  return match.category === 'women' ? 'women' : 'men';
}

function findTeamInnings(
  innings: InningsSummary[],
  teamName: string
): InningsSummary | null {
  return innings.find((inn) => inn.battingTeam === teamName) ?? null;
}

function teamGradient(shortName: string): string {
  return (
    TEAM_MONOGRAM_GRADIENT[shortName.toUpperCase()] ??
    'from-neon-emerald to-neon-sky'
  );
}

export function MatchListPage({
  onSelectMatch,
  onReplayIntro,
}: MatchListPageProps) {
  const matchesQuery = useMatchesQuery({ refetchInterval: 10_000 });
  const [primaryTab, setPrimaryTab] = useState<PrimaryHubTab>('live');
  const [genderFilter, setGenderFilter] = useState<GenderFilter>('all');
  const [activeLeague, setActiveLeague] = useState<LeagueInfo | null>(null);

  const allBackendMatches = useMemo(
    () => matchesQuery.data ?? [],
    [matchesQuery.data]
  );

  const liveBackendMatches = useMemo(
    () => allBackendMatches.filter((m) => m.status !== 'completed'),
    [allBackendMatches]
  );
  const completedBackendMatches = useMemo(
    () => allBackendMatches.filter((m) => m.status === 'completed'),
    [allBackendMatches]
  );

  const primaryCounts = useMemo<Record<PrimaryHubTab, number>>(
    () => ({
      completed: completedBackendMatches.length + COMPLETED_MATCHES.length,
      live: liveBackendMatches.length,
      upcoming: UPCOMING_MATCHES.length,
      leagues: CURRENT_LEAGUES.length,
    }),
    [completedBackendMatches.length, liveBackendMatches.length]
  );

  // Dynamic Men's / Women's counts for whichever primary tab is currently active
  const genderCounts = useMemo<Record<GenderFilter, number>>(() => {
    const tally = { all: 0, men: 0, women: 0 };
    if (primaryTab === 'live') {
      for (const m of liveBackendMatches) {
        tally.all += 1;
        tally[resolveCategory(m)] += 1;
      }
      return tally;
    }
    if (primaryTab === 'completed') {
      for (const m of completedBackendMatches) {
        tally.all += 1;
        tally[resolveCategory(m)] += 1;
      }
      for (const m of COMPLETED_MATCHES) {
        tally.all += 1;
        tally[m.category] += 1;
      }
      return tally;
    }
    if (primaryTab === 'upcoming') {
      for (const m of UPCOMING_MATCHES) {
        tally.all += 1;
        tally[m.category] += 1;
      }
      return tally;
    }
    for (const lg of CURRENT_LEAGUES) {
      tally.all += 1;
      tally[lg.category] += 1;
    }
    return tally;
  }, [primaryTab, liveBackendMatches, completedBackendMatches]);

  const filteredLive = useMemo(
    () =>
      genderFilter === 'all'
        ? liveBackendMatches
        : liveBackendMatches.filter((m) => resolveCategory(m) === genderFilter),
    [liveBackendMatches, genderFilter]
  );

  const filteredCompletedBackend = useMemo(
    () =>
      genderFilter === 'all'
        ? completedBackendMatches
        : completedBackendMatches.filter(
            (m) => resolveCategory(m) === genderFilter
          ),
    [completedBackendMatches, genderFilter]
  );

  const filteredCompletedCurated = useMemo(
    () =>
      genderFilter === 'all'
        ? COMPLETED_MATCHES
        : COMPLETED_MATCHES.filter((m) => m.category === genderFilter),
    [genderFilter]
  );

  const filteredUpcoming = useMemo(
    () =>
      genderFilter === 'all'
        ? UPCOMING_MATCHES
        : UPCOMING_MATCHES.filter((m) => m.category === genderFilter),
    [genderFilter]
  );

  const filteredLeagues = useMemo(
    () =>
      genderFilter === 'all'
        ? CURRENT_LEAGUES
        : CURRENT_LEAGUES.filter((lg) => lg.category === genderFilter),
    [genderFilter]
  );

  const renderBackendMatchCard = (match: MatchSummary) => {
    const ballType = resolveBallType(match);
    const ballMeta = BALL_META[ballType];
    const category = resolveCategory(match);
    const catMeta = CATEGORY_BADGE[category];
    const activeInn = match.innings[Math.max(0, match.currentInnings - 1)];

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
              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${catMeta.className}`}
            >
              {catMeta.label}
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

        <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
          {match.teams.slice(0, 2).map((team) => {
            const teamInn = findTeamInnings(match.innings, team.name);
            const isBattingNow =
              match.status === 'live' && activeInn?.battingTeam === team.name;
            const hasStarted = Boolean(
              teamInn &&
                (teamInn.legalBalls > 0 ||
                  teamInn.runs > 0 ||
                  teamInn.wickets > 0 ||
                  isBattingNow)
            );

            return (
              <div
                key={team.shortName}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                  isBattingNow
                    ? 'border-neon-emerald/35 bg-neon-emerald/8'
                    : 'border-stadium-border/80 bg-stadium-deep/55'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`inline-flex h-8 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br font-display text-[11px] font-bold text-white shadow-sm ${teamGradient(team.shortName)}`}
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
            <span>
              {match.status === 'completed' ? 'View Scorecard' : 'Watch Live'}
            </span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
      </button>
    );
  };

  return (
    <section aria-label="Cricket matches hub" className="flex flex-col gap-5">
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
              Matches & Leagues Hub
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
              Track live Men&apos;s and Women&apos;s fixtures, finished results,
              upcoming schedules, and current league points tables in one place.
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
                  matchesQuery.isFetching
                    ? 'animate-spin text-neon-sky-bright'
                    : ''
                }`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2-Tier Navigation Bar: Primary Status Tabs + Secondary Gender Filter */}
      <div className="flex flex-col gap-3">
        <div
          role="tablist"
          aria-label="Match schedule sections"
          className="no-scrollbar flex items-center gap-2 overflow-x-auto border-b border-stadium-border/75 pb-2.5"
        >
          {PRIMARY_TABS.map((tab) => {
            const active = primaryTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPrimaryTab(tab.id)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl border px-4 text-xs font-bold transition-all sm:text-sm ${
                  active
                    ? 'border-neon-emerald-bright/65 bg-neon-emerald/16 text-white shadow-[0_0_20px_rgba(16,185,129,0.22)]'
                    : 'border-stadium-border bg-stadium-card/75 text-slate-300 hover:border-slate-500/70 hover:text-white'
                }`}
              >
                {tab.id === 'live' && (
                  <span
                    className={`h-2 w-2 rounded-full bg-neon-emerald-bright ${
                      active ? 'animate-pulse' : 'opacity-80'
                    }`}
                    aria-hidden="true"
                  />
                )}
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none tabular-nums-strict ${
                    active
                      ? 'bg-neon-emerald/25 text-neon-emerald-bright'
                      : 'bg-stadium-elevated text-slate-400'
                  }`}
                >
                  {primaryCounts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div
          role="group"
          aria-label="Filter by category"
          className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5"
        >
          {GENDER_FILTERS.map((opt) => {
            const active = genderFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setGenderFilter(opt.id)}
                aria-pressed={active}
                className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                  active
                    ? opt.id === 'women'
                      ? 'border-pink-400/65 bg-pink-500/18 text-pink-100'
                      : 'border-neon-sky-bright/60 bg-neon-sky/16 text-white'
                    : 'border-stadium-border bg-stadium-deep/65 text-slate-300 hover:border-slate-500/70 hover:text-white'
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none tabular-nums-strict ${
                    active
                      ? opt.id === 'women'
                        ? 'bg-pink-500/30 text-pink-100'
                        : 'bg-neon-sky/25 text-neon-sky-bright'
                      : 'bg-stadium-elevated text-slate-400'
                  }`}
                >
                  {genderCounts[opt.id]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content — strictly vertical top-to-bottom stack */}
      {primaryTab === 'live' && (
        <>
          {matchesQuery.isPending && !matchesQuery.data ? (
            <div className="flex max-w-4xl flex-col gap-3.5">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="glass-card h-44 animate-shimmer rounded-2xl"
                />
              ))}
            </div>
          ) : matchesQuery.isError && !matchesQuery.data ? (
            <div
              role="alert"
              className="glass-card flex max-w-4xl flex-col items-center justify-center rounded-2xl border border-neon-crimson/40 bg-neon-crimson/10 px-6 py-12 text-center"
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
          ) : filteredLive.length === 0 ? (
            <div className="glass-card flex max-w-4xl flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
              <Trophy
                className="mb-2.5 h-7 w-7 text-slate-500"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-slate-200">
                No {genderFilter === 'all' ? '' : `${genderFilter === 'women' ? "Women's" : "Men's"} `}
                live matches right now
              </p>
              {genderFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setGenderFilter('all')}
                  className="mt-3 rounded-xl border border-neon-sky/40 bg-neon-sky/15 px-3.5 py-2 text-xs font-semibold text-neon-sky-bright hover:bg-neon-sky/25"
                >
                  Show all live matches
                </button>
              )}
            </div>
          ) : (
            <div className="flex max-w-4xl flex-col gap-3.5">
              {filteredLive.map(renderBackendMatchCard)}
            </div>
          )}
        </>
      )}

      {primaryTab === 'completed' && (
        <div className="flex max-w-4xl flex-col gap-3.5">
          {filteredCompletedBackend.map(renderBackendMatchCard)}

          {filteredCompletedCurated.map((match) => {
            const ballMeta = BALL_META[match.ballType];
            const catMeta = CATEGORY_BADGE[match.category];

            return (
              <article
                key={match.id}
                className="glass-card flex flex-col gap-3.5 rounded-2xl p-4 sm:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full border border-neon-gold/40 bg-neon-amber/15 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-neon-gold">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      RESULT
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${catMeta.className}`}
                    >
                      {catMeta.label}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${ballMeta.badgeClass}`}
                    >
                      {match.format} · {ballMeta.label}
                    </span>
                    <span className="text-[11px] font-medium text-slate-400">
                      {match.series} · {match.dateLabel}
                    </span>
                  </div>

                  <CricketBallBadge
                    size="sm"
                    variant={match.ballType}
                    spinning={false}
                    title={`${match.format} · ${ballMeta.label}`}
                  />
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {match.teams.map((team) => (
                    <div
                      key={team.shortName}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                        team.winner
                          ? 'border-neon-emerald/40 bg-neon-emerald/8'
                          : 'border-stadium-border/80 bg-stadium-deep/55'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`inline-flex h-8 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br font-display text-[11px] font-bold text-white shadow-sm ${teamGradient(team.shortName)}`}
                        >
                          {team.shortName}
                        </span>
                        <p
                          className={`truncate font-display text-sm font-bold ${
                            team.winner ? 'text-white' : 'text-slate-300'
                          }`}
                        >
                          {team.name}
                        </p>
                      </div>

                      <div className="shrink-0 text-right font-mono tabular-nums-strict">
                        <p
                          className={`text-sm font-bold ${
                            team.winner ? 'text-white' : 'text-slate-300'
                          }`}
                        >
                          {team.score}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {team.overs}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stadium-border/70 pt-3">
                  <p className="text-xs font-bold text-neon-emerald-bright">
                    {match.result}
                  </p>
                  <p className="flex min-w-0 items-center gap-1 truncate text-[11px] text-slate-400">
                    <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{match.venue}</span>
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {primaryTab === 'upcoming' && (
        <div className="flex max-w-4xl flex-col gap-3.5">
          {filteredUpcoming.map((match) => {
            const ballMeta = BALL_META[match.ballType];
            const catMeta = CATEGORY_BADGE[match.category];

            return (
              <article
                key={match.id}
                className="glass-card flex flex-col gap-3.5 rounded-2xl p-4 sm:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full border border-neon-sky/40 bg-neon-sky/14 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-neon-sky-bright">
                      <CalendarClock className="h-3 w-3" aria-hidden="true" />
                      {match.countdownBadge}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${catMeta.className}`}
                    >
                      {catMeta.label}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${ballMeta.badgeClass}`}
                    >
                      {match.format} · {ballMeta.label}
                    </span>
                    <span className="text-[11px] font-medium text-slate-400">
                      {match.series}
                    </span>
                  </div>

                  <CricketBallBadge
                    size="sm"
                    variant={match.ballType}
                    spinning={false}
                    title={`${match.format} · ${ballMeta.label}`}
                  />
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-stadium-border/80 bg-stadium-deep/55 px-3.5 py-3.5">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span
                      className={`inline-flex h-9 w-11 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br font-display text-[11px] font-bold text-white shadow-sm ${teamGradient(match.teams[0].shortName)}`}
                    >
                      {match.teams[0].shortName}
                    </span>
                    <span className="truncate font-display text-sm font-bold text-white sm:text-base">
                      {match.teams[0].name}
                    </span>
                  </div>

                  <span className="shrink-0 font-mono text-[11px] font-bold tracking-widest text-slate-500 uppercase">
                    VS
                  </span>

                  <div className="flex min-w-0 flex-1 items-center justify-end gap-2.5">
                    <span className="truncate text-right font-display text-sm font-bold text-white sm:text-base">
                      {match.teams[1].name}
                    </span>
                    <span
                      className={`inline-flex h-9 w-11 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br font-display text-[11px] font-bold text-white shadow-sm ${teamGradient(match.teams[1].shortName)}`}
                    >
                      {match.teams[1].shortName}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stadium-border/70 pt-3">
                  <p className="text-xs font-semibold text-slate-200">
                    {match.startLabel}
                  </p>
                  <p className="flex min-w-0 items-center gap-1 truncate text-[11px] text-slate-400">
                    <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{match.venue}</span>
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {primaryTab === 'leagues' && (
        <div className="flex max-w-4xl flex-col gap-3.5">
          {filteredLeagues.map((league) => {
            const ballMeta = BALL_META[league.ballType];
            const catMeta = CATEGORY_BADGE[league.category];
            const leaders = league.standings.slice(0, 2);

            return (
              <button
                key={league.id}
                type="button"
                onClick={() => setActiveLeague(league)}
                className={`glass-card group flex w-full flex-col gap-3.5 rounded-2xl p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:bg-stadium-elevated/70 hover:shadow-[0_14px_40px_rgba(2,6,23,0.6)] sm:p-5 ${ballMeta.hoverBorderClass}`}
              >
                <div className="flex w-full items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${catMeta.className}`}
                    >
                      {catMeta.label}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${ballMeta.badgeClass}`}
                    >
                      {league.format} · {ballMeta.label}
                    </span>
                  </div>

                  <CricketBallBadge
                    size="sm"
                    variant={league.ballType}
                    spinning={false}
                    title={`${league.format} · ${ballMeta.label}`}
                  />
                </div>

                <div className="flex w-full flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0 md:max-w-[44%]">
                    <h2 className="font-display text-base font-bold leading-snug text-white sm:text-lg">
                      {league.name}
                    </h2>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {league.season} · {league.stage}
                    </p>
                  </div>

                  {/* Top 2 Leader Preview */}
                  <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                    {leaders.map((leader) => (
                      <div
                        key={leader.shortName}
                        className="flex items-center justify-between gap-2 rounded-xl border border-stadium-border/75 bg-stadium-deep/55 px-3 py-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="font-mono text-[10px] font-bold text-neon-emerald-bright">
                            #{leader.pos}
                          </span>
                          <span
                            className={`inline-flex h-6 w-9 shrink-0 items-center justify-center rounded bg-gradient-to-br font-display text-[9px] font-bold text-white ${teamGradient(leader.shortName)}`}
                          >
                            {leader.shortName}
                          </span>
                          <span className="truncate font-semibold text-slate-100">
                            {leader.team}
                          </span>
                        </div>
                        <div className="shrink-0 text-right font-mono text-[11px] tabular-nums-strict">
                          <span className="font-bold text-neon-emerald-bright">
                            {leader.points}
                          </span>{' '}
                          <span className="text-slate-400">pts</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex w-full items-center justify-between gap-3 border-t border-stadium-border/70 pt-3">
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
                    <Trophy
                      className="h-3.5 w-3.5 text-neon-gold"
                      aria-hidden="true"
                    />
                    <span>{league.standings.length} teams</span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-neon-emerald-bright transition-transform group-hover:translate-x-0.5">
                    <span>View Points Table</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <LeaguePointsModal
        league={activeLeague}
        onClose={() => setActiveLeague(null)}
      />
    </section>
  );
}
