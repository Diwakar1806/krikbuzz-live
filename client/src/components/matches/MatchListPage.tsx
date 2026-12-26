import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  CalendarClock,
  MapPin,
  Play,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  CURRENT_LEAGUES,
  UPCOMING_MATCHES,
  computeLiveWinProbability,
  getTeamLastFive,
  type LeagueInfo,
  type MatchOutcomeBadge,
  type PlayerOfMatchInfo,
} from '../../data/cricketHubData';
import { useMatchesQuery } from '../../hooks/useCricketQueries';
import type {
  BallType,
  InningsSummary,
  MatchCategory,
  MatchSummary,
} from '../../types/cricket';
import { getBroadcastTheme } from '../../utils/broadcastTheme';
import { CricketBallBadge } from '../ui/CricketBallBadge';
import { LeaguePointsModal } from './LeaguePointsModal';

interface MatchListPageProps {
  onSelectMatch: (matchId: string) => void;
  onSelectUpcomingMatch: (matchId: string) => void;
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
    badgeClass: 'border-slate-900/20 bg-white/85 text-slate-900',
    hoverBorderClass: 'hover:border-sky-600',
  },
  red: {
    label: 'Red Ball',
    badgeClass: 'border-red-700/40 bg-red-100 text-red-900',
    hoverBorderClass: 'hover:border-red-600',
  },
  pink: {
    label: 'Pink Ball',
    badgeClass: 'border-pink-700/40 bg-pink-100 text-pink-900',
    hoverBorderClass: 'hover:border-pink-600',
  },
};

const CATEGORY_BADGE: Record<
  MatchCategory,
  { label: string; className: string }
> = {
  men: {
    label: "Men's",
    className: 'border-blue-700/35 bg-blue-100 text-blue-900',
  },
  women: {
    label: "Women's",
    className: 'border-pink-700/35 bg-pink-100 text-pink-900',
  },
};

const LEAGUE_RECT_CYCLE = [
  'kb-rect-sun',
  'kb-rect-lavender',
  'kb-rect-aqua',
  'kb-rect-rose',
  'kb-rect-sky',
  'kb-rect-peach',
] as const;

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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

const COMPLETED_POTM_BY_ID: Record<string, PlayerOfMatchInfo> = {
  'completed-kpl-1': {
    name: 'Aarav Kulkarni',
    teamShort: 'MM',
    statLine: '78* (46) · 4 sixes',
  },
  'completed-wtc-1': {
    name: 'Arjun Nair',
    teamShort: 'IND',
    statLine: '6/68 & 42* · Match Winner',
  },
  'completed-wpl-1': {
    name: 'Ananya Deshpande',
    teamShort: 'MMW',
    statLine: '64* (41) · 8 fours',
  },
  'completed-odi-w-1': {
    name: 'Kavya Rao',
    teamShort: 'INDW',
    statLine: '92 (88) · 2 catches',
  },
};

function deriveBackendPotm(match: MatchSummary): PlayerOfMatchInfo {
  const known = COMPLETED_POTM_BY_ID[match.id];
  if (known) return known;
  const resultLower = (match.result || '').toLowerCase();
  const winnerTeam =
    match.teams.find((t) => resultLower.startsWith(t.name.toLowerCase())) ??
    match.teams[0];
  return {
    name: winnerTeam?.players?.[0] || winnerTeam?.name || 'Star Performer',
    teamShort: winnerTeam?.shortName || 'POTM',
    statLine: match.result || 'Match-winning performance',
  };
}

const RESULT_BADGE_STYLE: Record<
  MatchOutcomeBadge,
  { className: string; text: string; label: string }
> = {
  W: {
    className: 'border-emerald-800/50 bg-emerald-700 text-white',
    text: 'W',
    label: 'Win',
  },
  L: {
    className: 'border-rose-800/50 bg-rose-700 text-white',
    text: 'L',
    label: 'Loss',
  },
  D: {
    className: 'border-slate-600 bg-slate-600 text-white',
    text: 'D',
    label: 'Draw',
  },
  NR: {
    className: 'border-slate-500 bg-slate-300 text-transparent',
    text: '',
    label: 'No Result',
  },
};

function LastFiveResultsPanel({
  teamAShort,
  teamBShort,
  rectClass = 'kb-rect-ivory',
}: {
  teamAShort: string;
  teamBShort: string;
  rectClass?: string;
}) {
  const rows: readonly { shortName: string; results: readonly MatchOutcomeBadge[] }[] = [
    { shortName: teamAShort, results: getTeamLastFive(teamAShort) },
    { shortName: teamBShort, results: getTeamLastFive(teamBShort) },
  ];

  return (
    <div
      className={`${rectClass} flex flex-col justify-between gap-2 rounded-xl px-3.5 py-2.5`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-bold tracking-wider text-slate-800 uppercase">
          Last 5 Matches
        </span>
        <span className="font-mono text-[9px] font-semibold text-slate-600">
          W · L · D · NR
        </span>
      </div>

      <div className="flex flex-col gap-2">
        {rows.map((row) => (
          <div
            key={row.shortName}
            className="flex items-center justify-between gap-2.5"
          >
            <span className="w-10 shrink-0 font-mono text-[11px] font-extrabold text-slate-950">
              {row.shortName}
            </span>
            <div className="flex items-center gap-1.5">
              {row.results.map((outcome, idx) => {
                const meta = RESULT_BADGE_STYLE[outcome];
                return (
                  <span
                    key={`${row.shortName}-${idx}`}
                    title={meta.label}
                    aria-label={`${row.shortName} ${meta.label}`}
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-md border font-mono text-[10px] font-bold shadow-xs ${meta.className}`}
                  >
                    {meta.text}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function WinProbabilityPanel({
  teamAShort,
  teamBShort,
  pctA,
  pctB,
  label,
  rectClass = 'kb-rect-mint',
}: {
  teamAShort: string;
  teamBShort: string;
  pctA: number;
  pctB: number;
  label: string;
  rectClass?: string;
}) {
  return (
    <div
      className={`${rectClass} flex flex-col justify-between gap-2 rounded-xl px-3.5 py-2.5`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-wider text-slate-800 uppercase">
          <TrendingUp
            className="h-3 w-3 text-emerald-800"
            aria-hidden="true"
          />
          <span>Win Probability</span>
        </span>
        <span className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-800 uppercase ring-1 ring-slate-900/15">
          {label}
        </span>
      </div>

      <div className="flex items-baseline justify-between gap-2 font-mono tabular-nums-strict">
        <span className="text-sm font-extrabold text-blue-900">
          {teamAShort} {pctA}%
        </span>
        <span className="text-sm font-extrabold text-emerald-900">
          {teamBShort} {pctB}%
        </span>
      </div>

      <div
        role="img"
        aria-label={`${teamAShort} ${pctA}% versus ${teamBShort} ${pctB}% win probability`}
        className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-900/15"
      >
        <div
          className="h-full bg-gradient-to-r from-blue-700 to-sky-600 transition-all duration-500"
          style={{ width: `${pctA}%` }}
        />
        <div
          className="h-full bg-gradient-to-r from-emerald-600 to-emerald-700 transition-all duration-500"
          style={{ width: `${pctB}%` }}
        />
      </div>
    </div>
  );
}

function PlayerOfMatchPanel({
  potm,
  rectClass = 'kb-rect-sun',
}: {
  potm: PlayerOfMatchInfo;
  rectClass?: string;
}) {
  return (
    <div
      className={`${rectClass} flex flex-col justify-between gap-2 rounded-xl px-3.5 py-2.5`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-wider text-amber-950 uppercase">
          <Award className="h-3.5 w-3.5 text-amber-800" aria-hidden="true" />
          <span>Player of the Match</span>
        </span>
      </div>

      <div className="flex items-center gap-2.5">
        <span
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br font-display text-xs font-bold text-white shadow-sm ${teamGradient(potm.teamShort)}`}
        >
          {getInitials(potm.name)}
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-bold text-slate-950">
            {potm.name}{' '}
            <span className="font-mono text-[10px] font-bold text-amber-900">
              ({potm.teamShort})
            </span>
          </p>
          <p className="truncate text-[11px] font-semibold text-emerald-900">
            {potm.statLine}
          </p>
        </div>
      </div>
    </div>
  );
}

export function MatchListPage({
  onSelectMatch,
  onSelectUpcomingMatch,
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
      completed: completedBackendMatches.length,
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
    const theme = getBroadcastTheme(match.format, ballType);
    const category = resolveCategory(match);
    const catMeta = CATEGORY_BADGE[category];
    const activeInn = match.innings[Math.max(0, match.currentInnings - 1)];
    const [pctA, pctB] = computeLiveWinProbability(match);
    const isCompleted = match.status === 'completed';

    const statusLabel = isCompleted
      ? 'COMPLETED'
      : match.status === 'innings_break'
        ? 'INNINGS BREAK'
        : 'LIVE';
    const statusClass = isCompleted
      ? 'border-amber-700/45 bg-amber-100 text-amber-950'
      : match.status === 'innings_break'
        ? 'border-violet-700/45 bg-violet-100 text-violet-950'
        : 'border-emerald-700/45 bg-emerald-100 text-emerald-950';

    const footerText =
      isCompleted && match.result
        ? match.result
        : match.status === 'innings_break' && match.target !== null
          ? `Target set: ${match.target} runs`
          : match.tossText || `${match.format} · Cycle #${match.cycle}`;

    return (
      <button
        key={match.id}
        type="button"
        onClick={() => onSelectMatch(match.id)}
        className={`${theme.rects.outer} ${theme.rootClass} ${theme.animClass} group flex w-full flex-col gap-3.5 rounded-2xl p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_40px_rgba(2,6,23,0.55)] sm:p-5 ${ballMeta.hoverBorderClass}`}
      >
        <div className="flex w-full items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider ${statusClass}`}
            >
              {match.status === 'live' && (
                <span
                  className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-700"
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

            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${theme.badgeClass}`}
            >
              {theme.badgeLabel}
            </span>
          </div>

          <span
            className={
              ballType === 'white'
                ? 'kb-ball-contrast-halo shrink-0'
                : 'shrink-0'
            }
          >
            <CricketBallBadge
              size="sm"
              variant={ballType}
              spinning={match.status === 'live'}
              title={`${ballMeta.label} · ${match.format}`}
            />
          </span>
        </div>

        {/* 3-Zone Full-Width Broadcast Layout: Teams | H2H Last 5 | Win % or POTM */}
        <div className="grid w-full grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(250px,1fr)_minmax(240px,0.95fr)] lg:items-stretch">
          <div className="flex flex-col justify-center gap-2">
            {match.teams.slice(0, 2).map((team, teamIdx) => {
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
              const teamRectClass =
                teamIdx === 0 ? theme.rects.teamA : theme.rects.teamB;

              return (
                <div
                  key={team.shortName}
                  className={`${teamRectClass} flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 ${
                    isBattingNow ? 'ring-2 ring-emerald-700/60' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`inline-flex h-8 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br font-display text-[11px] font-bold text-white shadow-sm ${teamGradient(team.shortName)}`}
                    >
                      {team.shortName}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`truncate ${theme.headingFontClass} text-sm font-bold text-slate-950`}
                      >
                        {team.name}
                      </p>
                      {isBattingNow && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800">
                          <span
                            className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-700"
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
                        <p
                          className={`${theme.scoreFontClass} text-sm font-extrabold text-slate-950`}
                        >
                          {teamInn.runs}/{teamInn.wickets}
                        </p>
                        <p className="text-[10px] font-semibold text-slate-700">
                          {teamInn.overs} ov
                        </p>
                      </>
                    ) : (
                      <p className="text-xs font-semibold text-slate-600">
                        Yet to bat
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <LastFiveResultsPanel
            teamAShort={match.teams[0]?.shortName || 'T1'}
            teamBShort={match.teams[1]?.shortName || 'T2'}
            rectClass={theme.rects.last12}
          />

          {isCompleted ? (
            <PlayerOfMatchPanel
              potm={deriveBackendPotm(match)}
              rectClass={theme.rects.predict}
            />
          ) : (
            <WinProbabilityPanel
              teamAShort={match.teams[0]?.shortName || 'T1'}
              teamBShort={match.teams[1]?.shortName || 'T2'}
              pctA={pctA}
              pctB={pctB}
              label="Live"
              rectClass={theme.rects.predict}
            />
          )}
        </div>

        <div className="flex w-full items-center justify-between gap-3 border-t border-slate-900/15 pt-3">
          <p className="flex min-w-0 items-center gap-1.5 truncate text-[11px] font-medium text-slate-700">
            {match.status === 'innings_break' && (
              <ShieldCheck
                className="h-3.5 w-3.5 shrink-0 text-violet-700"
                aria-hidden="true"
              />
            )}
            <span className="truncate">{footerText}</span>
          </p>

          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-transform group-hover:translate-x-0.5">
            <span>{isCompleted ? 'View Full Match' : 'Watch Live'}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
      </button>
    );
  };

  return (
    <section
      aria-label="Cricket matches hub"
      className="flex w-full flex-col gap-5"
    >
      <h1 className="sr-only">Matches &amp; Leagues Hub</h1>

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
          className="flex flex-wrap items-center justify-between gap-2 pb-0.5"
        >
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto">
            {GENDER_FILTERS.map((opt) => {
              const active = genderFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGenderFilter(opt.id)}
                  aria-pressed={active}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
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

          {onReplayIntro && (
            <button
              type="button"
              onClick={onReplayIntro}
              aria-label="Replay batting shot intro"
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-stadium-border bg-stadium-deep/65 px-3.5 text-xs font-semibold text-slate-300 transition-colors hover:border-neon-emerald-bright/55 hover:text-white"
            >
              <Play className="h-3 w-3 text-neon-emerald-bright" aria-hidden="true" />
              <span>Replay Shot</span>
            </button>
          )}
        </div>
      </div>

      {/* Tab Content — full-width vertical broadcast rows */}
      {primaryTab === 'live' && (
        <>
          {matchesQuery.isPending && !matchesQuery.data ? (
            <div className="flex w-full flex-col gap-3.5">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="glass-card h-44 w-full animate-shimmer rounded-2xl"
                />
              ))}
            </div>
          ) : matchesQuery.isError && !matchesQuery.data ? (
            <div
              role="alert"
              className="kb-rect-rose flex w-full flex-col items-center justify-center rounded-2xl px-6 py-12 text-center"
            >
              <AlertCircle
                className="mb-2.5 h-7 w-7 text-rose-700"
                aria-hidden="true"
              />
              <h2 className="font-display text-base font-bold text-slate-950">
                Could not load live matches
              </h2>
              <p className="mt-1 max-w-sm text-xs font-medium text-rose-900">
                {matchesQuery.error instanceof Error
                  ? matchesQuery.error.message
                  : 'Please check your connection and try again.'}
              </p>
              <button
                type="button"
                onClick={() => void matchesQuery.refetch()}
                className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rose-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-rose-800"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : filteredLive.length === 0 ? (
            <div className="kb-rect-ivory flex w-full flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
              <Trophy
                className="mb-2.5 h-7 w-7 text-amber-700"
                aria-hidden="true"
              />
              <p className="text-sm font-bold text-slate-900">
                No{' '}
                {genderFilter === 'all'
                  ? ''
                  : `${genderFilter === 'women' ? "Women's" : "Men's"} `}
                live matches right now
              </p>
              {genderFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setGenderFilter('all')}
                  className="mt-3 inline-flex min-h-[40px] items-center rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  Show all live matches
                </button>
              )}
            </div>
          ) : (
            <div className="flex w-full flex-col gap-3.5">
              {filteredLive.map(renderBackendMatchCard)}
            </div>
          )}
        </>
      )}

      {primaryTab === 'completed' && (
        <>
          {matchesQuery.isPending && !matchesQuery.data ? (
            <div className="flex w-full flex-col gap-3.5">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="glass-card h-44 w-full animate-shimmer rounded-2xl"
                />
              ))}
            </div>
          ) : matchesQuery.isError && !matchesQuery.data ? (
            <div
              role="alert"
              className="kb-rect-rose flex w-full flex-col items-center justify-center rounded-2xl px-6 py-12 text-center"
            >
              <AlertCircle
                className="mb-2.5 h-7 w-7 text-rose-700"
                aria-hidden="true"
              />
              <h2 className="font-display text-base font-bold text-slate-950">
                Could not load completed matches
              </h2>
              <button
                type="button"
                onClick={() => void matchesQuery.refetch()}
                className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rose-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-rose-800"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : filteredCompletedBackend.length === 0 ? (
            <div className="kb-rect-ivory flex w-full flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
              <Trophy
                className="mb-2.5 h-7 w-7 text-amber-700"
                aria-hidden="true"
              />
              <p className="text-sm font-bold text-slate-900">
                No{' '}
                {genderFilter === 'all'
                  ? ''
                  : `${genderFilter === 'women' ? "Women's" : "Men's"} `}
                completed matches yet
              </p>
              {genderFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setGenderFilter('all')}
                  className="mt-3 inline-flex min-h-[40px] items-center rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  Show all completed matches
                </button>
              )}
            </div>
          ) : (
            <div className="flex w-full flex-col gap-3.5">
              {filteredCompletedBackend.map(renderBackendMatchCard)}
            </div>
          )}
        </>
      )}

      {primaryTab === 'upcoming' && (
        <div className="flex w-full flex-col gap-3.5">
          {filteredUpcoming.map((match) => {
            const ballMeta = BALL_META[match.ballType];
            const catMeta = CATEGORY_BADGE[match.category];
            const theme = getBroadcastTheme(match.format, match.ballType);

            return (
              <button
                key={match.id}
                type="button"
                onClick={() => onSelectUpcomingMatch(match.id)}
                className={`${theme.rects.outer} ${theme.rootClass} ${theme.animClass} group flex w-full flex-col gap-3.5 rounded-2xl p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_40px_rgba(2,6,23,0.55)] sm:p-5 ${ballMeta.hoverBorderClass}`}
              >
                <div className="flex w-full items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full border border-sky-700/40 bg-sky-100 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-sky-950">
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
                    <span className="text-[11px] font-semibold text-slate-700">
                      {match.series}
                    </span>
                  </div>

                  <span
                    className={
                      match.ballType === 'white'
                        ? 'kb-ball-contrast-halo shrink-0'
                        : 'shrink-0'
                    }
                  >
                    <CricketBallBadge
                      size="sm"
                      variant={match.ballType}
                      spinning={false}
                      title={`${match.format} · ${ballMeta.label}`}
                    />
                  </span>
                </div>

                {/* 3-Zone Full-Width Upcoming Row: Teams | H2H Last 5 | Pre-Match Win % */}
                <div className="grid w-full grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(250px,1fr)_minmax(240px,0.95fr)] lg:items-stretch">
                  <div
                    className={`${theme.rects.teamA} flex items-center justify-between gap-3 rounded-xl px-3.5 py-3.5`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span
                        className={`inline-flex h-9 w-11 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br font-display text-[11px] font-bold text-white shadow-sm ${teamGradient(match.teams[0].shortName)}`}
                      >
                        {match.teams[0].shortName}
                      </span>
                      <span
                        className={`truncate ${theme.headingFontClass} text-sm font-bold text-slate-950 sm:text-base`}
                      >
                        {match.teams[0].name}
                      </span>
                    </div>

                    <span
                      className={`${theme.rects.teamB} shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-extrabold tracking-widest text-slate-900 uppercase`}
                    >
                      VS
                    </span>

                    <div className="flex min-w-0 flex-1 items-center justify-end gap-2.5">
                      <span
                        className={`truncate text-right ${theme.headingFontClass} text-sm font-bold text-slate-950 sm:text-base`}
                      >
                        {match.teams[1].name}
                      </span>
                      <span
                        className={`inline-flex h-9 w-11 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br font-display text-[11px] font-bold text-white shadow-sm ${teamGradient(match.teams[1].shortName)}`}
                      >
                        {match.teams[1].shortName}
                      </span>
                    </div>
                  </div>

                  <LastFiveResultsPanel
                    teamAShort={match.teams[0].shortName}
                    teamBShort={match.teams[1].shortName}
                    rectClass={theme.rects.last12}
                  />

                  <WinProbabilityPanel
                    teamAShort={match.teams[0].shortName}
                    teamBShort={match.teams[1].shortName}
                    pctA={match.winProbability[0]}
                    pctB={match.winProbability[1]}
                    label="Pre-Match"
                    rectClass={theme.rects.predict}
                  />
                </div>

                <div className="flex w-full flex-wrap items-center justify-between gap-2.5 border-t border-slate-900/15 pt-3">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                    <p className="text-xs font-bold text-slate-900">
                      {match.startLabel}
                    </p>
                    <p className="flex min-w-0 items-center gap-1 truncate text-[11px] font-medium text-slate-700">
                      <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{match.venue}</span>
                    </p>
                  </div>

                  <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-bold text-white transition-all group-hover:translate-x-0.5 group-hover:bg-blue-900">
                    <span>Match Preview &amp; Critics</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {primaryTab === 'leagues' && (
        <div className="flex w-full flex-col gap-3.5">
          {filteredLeagues.map((league, idx) => {
            const ballMeta = BALL_META[league.ballType];
            const catMeta = CATEGORY_BADGE[league.category];
            const leaders = league.standings.slice(0, 2);
            const rectClass = LEAGUE_RECT_CYCLE[idx % LEAGUE_RECT_CYCLE.length];

            return (
              <button
                key={league.id}
                type="button"
                onClick={() => setActiveLeague(league)}
                className={`${rectClass} group flex w-full flex-col gap-3.5 rounded-2xl p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_40px_rgba(2,6,23,0.55)] sm:p-5 ${ballMeta.hoverBorderClass}`}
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

                  <span
                    className={
                      league.ballType === 'white'
                        ? 'kb-ball-contrast-halo shrink-0'
                        : 'shrink-0'
                    }
                  >
                    <CricketBallBadge
                      size="sm"
                      variant={league.ballType}
                      spinning={false}
                      title={`${league.format} · ${ballMeta.label}`}
                    />
                  </span>
                </div>

                <div className="grid w-full grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:items-center">
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-bold leading-snug text-slate-950 sm:text-lg">
                      {league.name}
                    </h2>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-700">
                      {league.season} · {league.stage}
                    </p>
                  </div>

                  {/* Top 2 Leader Preview */}
                  <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                    {leaders.map((leader) => (
                      <div
                        key={leader.shortName}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-900/15 bg-white/80 px-3 py-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="font-mono text-[10px] font-extrabold text-emerald-800">
                            #{leader.pos}
                          </span>
                          <span
                            className={`inline-flex h-6 w-9 shrink-0 items-center justify-center rounded bg-gradient-to-br font-display text-[9px] font-bold text-white ${teamGradient(leader.shortName)}`}
                          >
                            {leader.shortName}
                          </span>
                          <span className="truncate font-semibold text-slate-950">
                            {leader.team}
                          </span>
                        </div>
                        <div className="shrink-0 text-right font-mono text-[11px] tabular-nums-strict">
                          <span className="font-bold text-emerald-800">
                            {leader.points}
                          </span>{' '}
                          <span className="font-medium text-slate-600">pts</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex w-full items-center justify-between gap-3 border-t border-slate-900/15 pt-3">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                    <Trophy
                      className="h-3.5 w-3.5 text-amber-800"
                      aria-hidden="true"
                    />
                    <span>{league.standings.length} teams</span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-emerald-900 transition-transform group-hover:translate-x-0.5">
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
