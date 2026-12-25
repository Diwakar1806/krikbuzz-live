import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Globe2,
  Layers,
  Radio,
  Search,
  Shield,
  Trophy,
  UserRound,
  X,
} from 'lucide-react';
import {
  DIRECTORY_PLAYERS,
  DIRECTORY_TEAMS,
  type DirectoryTeam,
} from '../../data/cricketDirectoryData';
import {
  CURRENT_LEAGUES,
  UPCOMING_MATCHES,
  type LeagueInfo,
} from '../../data/cricketHubData';
import { fetchCricketStadiums, fetchLeaguesDirectory } from '../../lib/api';
import type { MatchSummary } from '../../types/cricket';

export type TopLevelRoute =
  | 'home'
  | 'players'
  | 'teams'
  | 'series'
  | 'stats'
  | 'leagues'
  | 'stadiums';

interface GlobalSearchModalProps {
  matches: MatchSummary[];
  onClose: () => void;
  onSelectMatch: (matchId: string) => void;
  onSelectUpcomingMatch: (matchId: string) => void;
  onSelectPlayer: (playerName: string) => void;
  onSelectTeam: (team: DirectoryTeam) => void;
  onSelectLeague: (league: LeagueInfo) => void;
  onSelectLeagueGuide: (leagueId?: string) => void;
  onSelectStadiums: (query?: string) => void;
}

const POPULAR_SEARCHES: readonly string[] = [
  'Aarav Kulkarni',
  'Mumbai Mavericks W',
  'KPL 2026',
  'WTC',
  'Pink Ball',
  'Ananya Deshpande',
];

export function GlobalSearchModal({
  matches,
  onClose,
  onSelectMatch,
  onSelectUpcomingMatch,
  onSelectPlayer,
  onSelectTeam,
  onSelectLeague,
  onSelectLeagueGuide,
  onSelectStadiums,
}: GlobalSearchModalProps) {
  const titleId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const leaguesDirectoryQuery = useQuery({
    queryKey: ['leagues-directory'],
    queryFn: () => fetchLeaguesDirectory(),
    staleTime: 5 * 60_000,
  });
  const stadiumsQuery = useQuery({
    queryKey: ['cricket-stadiums'],
    queryFn: () => fetchCricketStadiums(),
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    inputRef.current?.focus();

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const trimmed = query.trim();
  const needle = trimmed.toLowerCase();

  const results = useMemo(() => {
    const activeMatches = matches.filter((m) => m.status !== 'completed');
    const ruleLeagues = leaguesDirectoryQuery.data?.leagues ?? [];
    const allStadiums = stadiumsQuery.data?.stadiums ?? [];
    if (!needle) {
      return {
        liveMatches: activeMatches,
        completedMatches: [],
        upcomingMatches: [],
        players: [],
        teams: [],
        leagues: [],
        ruleEntries: [],
        stadiums: [],
      };
    }

    const matchPredicate = (m: MatchSummary) =>
      m.title.toLowerCase().includes(needle) ||
      m.format.toLowerCase().includes(needle) ||
      (m.ballType ?? '').toLowerCase().includes(needle) ||
      (m.result || '').toLowerCase().includes(needle) ||
      m.teams.some(
        (t) =>
          t.name.toLowerCase().includes(needle) ||
          t.shortName.toLowerCase().includes(needle)
      );

    const liveMatches = activeMatches.filter(matchPredicate);
    const completedMatches = matches
      .filter((m) => m.status === 'completed')
      .filter(matchPredicate);

    const upcomingMatches = UPCOMING_MATCHES.filter(
      (m) =>
        m.title.toLowerCase().includes(needle) ||
        m.series.toLowerCase().includes(needle) ||
        m.format.toLowerCase().includes(needle) ||
        m.ballType.toLowerCase().includes(needle) ||
        m.venue.toLowerCase().includes(needle)
    );

    const players = DIRECTORY_PLAYERS.filter(
      (p) =>
        p.name.toLowerCase().includes(needle) ||
        p.team.toLowerCase().includes(needle) ||
        p.teamShort.toLowerCase().includes(needle) ||
        p.shortRole.toLowerCase().includes(needle)
    );

    const teams = DIRECTORY_TEAMS.filter(
      (t) =>
        t.name.toLowerCase().includes(needle) ||
        t.shortName.toLowerCase().includes(needle) ||
        t.captain.toLowerCase().includes(needle) ||
        t.homeGround.toLowerCase().includes(needle)
    );

    const leagues = CURRENT_LEAGUES.filter(
      (lg) =>
        lg.name.toLowerCase().includes(needle) ||
        lg.shortName.toLowerCase().includes(needle) ||
        lg.format.toLowerCase().includes(needle) ||
        lg.ballType.toLowerCase().includes(needle)
    );

    const ruleEntries = ruleLeagues.filter(
      (rl) =>
        rl.name.toLowerCase().includes(needle) ||
        rl.shortName.toLowerCase().includes(needle) ||
        rl.format.toLowerCase().includes(needle) ||
        rl.governingBody.toLowerCase().includes(needle) ||
        rl.drsRule.toLowerCase().includes(needle) ||
        rl.briefHistory.toLowerCase().includes(needle) ||
        rl.keyRules.some((rule) => rule.toLowerCase().includes(needle)) ||
        (rl.previousSeasons ?? []).some(
          (s) =>
            String(s.seasonNumber).toLowerCase().includes(needle) ||
            s.year.toLowerCase().includes(needle) ||
            s.winner.toLowerCase().includes(needle) ||
            s.runnerUp.toLowerCase().includes(needle)
        )
    );

    const stadiums = allStadiums.filter(
      (s) =>
        s.name.toLowerCase().includes(needle) ||
        s.city.toLowerCase().includes(needle) ||
        s.country.toLowerCase().includes(needle) ||
        s.homeTeams.some((team) => team.toLowerCase().includes(needle))
    );

    return {
      liveMatches,
      completedMatches,
      upcomingMatches,
      players,
      teams,
      leagues,
      ruleEntries,
      stadiums,
    };
  }, [matches, needle, leaguesDirectoryQuery.data?.leagues, stadiumsQuery.data?.stadiums]);

  const totalCount =
    results.liveMatches.length +
    results.completedMatches.length +
    results.upcomingMatches.length +
    results.players.length +
    results.teams.length +
    results.leagues.length +
    results.ruleEntries.length +
    results.stadiums.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-start justify-center bg-stadium-deep/80 p-3 pt-12 backdrop-blur-md sm:p-6 sm:pt-20"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close global search"
        className="absolute inset-0 cursor-default bg-transparent"
      />

      <div className="glass-card relative flex max-h-[82svh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-stadium-border shadow-[0_28px_90px_rgba(2,6,23,0.9)]">
        <h2 id={titleId} className="sr-only">
          Search Krikbuzz Live
        </h2>

        {/* Search Input Header */}
        <div className="flex items-center gap-2 border-b border-stadium-border/80 bg-stadium-deep/75 px-4 py-3">
          <Search
            className="h-4.5 w-4.5 shrink-0 text-neon-emerald-bright"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search matches, players, teams, or series..."
            aria-label="Search matches, players, teams, or series"
            className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder-slate-400 focus:outline-none"
          />
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search query"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-stadium-elevated hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search dialog"
            className="inline-flex h-9 w-9 min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-xl border border-stadium-border bg-stadium-card text-slate-200 transition-colors hover:border-neon-crimson/55 hover:bg-neon-crimson/15 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Grouped Results */}
        <div className="flex flex-col gap-5 overflow-y-auto p-4 sm:p-5">
          {!needle && (
            <>
              <div>
                <p className="mb-2.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  Popular Searches
                </p>
                <div className="flex flex-wrap gap-2">
                  {POPULAR_SEARCHES.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        setQuery(term);
                        inputRef.current?.focus();
                      }}
                      className="rounded-full border border-stadium-border bg-stadium-deep/70 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-neon-emerald-bright/55 hover:text-white"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>

              {results.liveMatches.length > 0 && (
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-neon-emerald-bright uppercase">
                    <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Live Matches</span>
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {results.liveMatches.map((match) => (
                      <button
                        key={match.id}
                        type="button"
                        onClick={() => {
                          onSelectMatch(match.id);
                          onClose();
                        }}
                        className="group flex items-center justify-between gap-3 rounded-xl border border-stadium-border/75 bg-stadium-deep/55 px-3.5 py-2.5 text-left transition-colors hover:border-neon-emerald/55 hover:bg-stadium-elevated/70"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-bold text-white">
                            {match.title}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {match.format} ·{' '}
                            {match.category === 'women' ? "Women's" : "Men's"} ·{' '}
                            {match.status === 'live' ? 'Live now' : match.status}
                          </p>
                        </div>
                        <ArrowRight
                          className="h-4 w-4 shrink-0 text-neon-emerald-bright transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {needle && totalCount === 0 && (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Search
                className="mb-2 h-6 w-6 text-slate-500"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-slate-200">
                No results for &ldquo;{trimmed}&rdquo;
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Try searching for a team, player name, format (T20, Test, Pink
                Ball), or league.
              </p>
            </div>
          )}

          {needle &&
            (results.liveMatches.length > 0 ||
              results.completedMatches.length > 0 ||
              results.upcomingMatches.length > 0) && (
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-neon-emerald-bright uppercase">
                  <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Matches</span>
                </p>
                <div className="flex flex-col gap-1.5">
                  {results.liveMatches.map((match) => (
                    <button
                      key={`live-${match.id}`}
                      type="button"
                      onClick={() => {
                        onSelectMatch(match.id);
                        onClose();
                      }}
                      className="group flex items-center justify-between gap-3 rounded-xl border border-stadium-border/75 bg-stadium-deep/55 px-3.5 py-2.5 text-left transition-colors hover:border-neon-emerald/55 hover:bg-stadium-elevated/70"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-bold text-white">
                          {match.title}
                        </p>
                        <p className="text-[11px] text-neon-emerald-bright">
                          LIVE · {match.format} ·{' '}
                          {match.category === 'women' ? "Women's" : "Men's"}
                        </p>
                      </div>
                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-neon-emerald-bright transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </button>
                  ))}

                  {results.completedMatches.map((match) => (
                    <button
                      key={match.id}
                      type="button"
                      onClick={() => {
                        onSelectMatch(match.id);
                        onClose();
                      }}
                      className="group flex items-center justify-between gap-3 rounded-xl border border-stadium-border/75 bg-stadium-deep/55 px-3.5 py-2.5 text-left transition-colors hover:border-neon-gold/50 hover:bg-stadium-elevated/70"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-bold text-white">
                          {match.title}
                        </p>
                        <p className="flex items-center gap-1 truncate text-[11px] text-slate-400">
                          <CheckCircle2
                            className="h-3 w-3 shrink-0 text-neon-gold"
                            aria-hidden="true"
                          />
                          <span className="truncate">
                            {match.result || `${match.format} · Completed`}
                          </span>
                        </p>
                      </div>
                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-neon-gold transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </button>
                  ))}

                  {results.upcomingMatches.map((match) => (
                    <button
                      key={match.id}
                      type="button"
                      onClick={() => {
                        onSelectUpcomingMatch(match.id);
                        onClose();
                      }}
                      className="group flex items-center justify-between gap-3 rounded-xl border border-stadium-border/75 bg-stadium-deep/55 px-3.5 py-2.5 text-left transition-colors hover:border-neon-sky/50 hover:bg-stadium-elevated/70"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-bold text-white">
                          {match.title}
                        </p>
                        <p className="flex items-center gap-1 truncate text-[11px] text-slate-400">
                          <CalendarClock
                            className="h-3 w-3 shrink-0 text-neon-sky-bright"
                            aria-hidden="true"
                          />
                          <span className="truncate">
                            {match.startLabel} · {match.format}
                          </span>
                        </p>
                      </div>
                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-white"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

          {needle && results.players.length > 0 && (
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-neon-sky-bright uppercase">
                <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Players</span>
              </p>
              <div className="flex flex-col gap-1.5">
                {results.players.slice(0, 6).map((player) => (
                  <button
                    key={player.id}
                    type="button"
                    onClick={() => {
                      onSelectPlayer(player.name);
                      onClose();
                    }}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-stadium-border/75 bg-stadium-deep/55 px-3.5 py-2.5 text-left transition-colors hover:border-neon-sky/55 hover:bg-stadium-elevated/70"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-bold text-white">
                        {player.name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {player.shortRole} · {player.team} ({player.teamShort})
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-neon-sky-bright">
                      {player.runs.toLocaleString('en-IN')} r · {player.wickets}{' '}
                      w
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {needle && results.teams.length > 0 && (
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-neon-emerald-bright uppercase">
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Teams</span>
              </p>
              <div className="flex flex-col gap-1.5">
                {results.teams.slice(0, 6).map((team) => (
                  <div
                    key={team.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-stadium-border/75 bg-stadium-deep/55 px-3.5 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectTeam(team);
                        onClose();
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left hover:opacity-90"
                    >
                      <span
                        className={`inline-flex h-8 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br font-display text-[10px] font-bold text-white ${team.color}`}
                      >
                        {team.shortName}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-bold text-white">
                          {team.name}
                        </p>
                        <p className="truncate text-[11px] text-slate-400">
                          Rank #{team.ranking} · {team.homeGround}
                        </p>
                      </div>
                    </button>
                    {team.liveMatchId && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectMatch(team.liveMatchId!);
                          onClose();
                        }}
                        className="shrink-0 rounded-lg border border-neon-emerald/45 bg-neon-emerald/15 px-2.5 py-1 text-[10px] font-bold text-neon-emerald-bright hover:bg-neon-emerald/25"
                      >
                        Live
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {needle && results.leagues.length > 0 && (
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-neon-gold uppercase">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Series &amp; Leagues</span>
              </p>
              <div className="flex flex-col gap-1.5">
                {results.leagues.map((league) => (
                  <button
                    key={league.id}
                    type="button"
                    onClick={() => {
                      onSelectLeague(league);
                      onClose();
                    }}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-stadium-border/75 bg-stadium-deep/55 px-3.5 py-2.5 text-left transition-colors hover:border-neon-gold/55 hover:bg-stadium-elevated/70"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-bold text-white">
                        {league.name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {league.category === 'women' ? "Women's" : "Men's"} ·{' '}
                        {league.format} · {league.stage}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-neon-gold">
                      <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Table</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {needle && results.stadiums.length > 0 && (
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-neon-emerald-bright uppercase">
                <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cricket Stadiums</span>
              </p>
              <div className="flex flex-col gap-1.5">
                {results.stadiums.slice(0, 5).map((stadium) => (
                  <button
                    key={stadium.id}
                    type="button"
                    onClick={() => {
                      onSelectStadiums(stadium.name);
                      onClose();
                    }}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-stadium-border/75 bg-stadium-deep/55 px-3.5 py-2.5 text-left transition-colors hover:border-neon-emerald/55 hover:bg-stadium-elevated/70"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-bold text-white">
                        {stadium.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {stadium.city}, {stadium.country} · {stadium.capacity}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-neon-emerald-bright">
                      <span>Venue</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {needle && (
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-neon-violet-bright uppercase">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Leagues &amp; History</span>
              </p>
              <div className="flex flex-col gap-1.5">
                {results.ruleEntries.slice(0, 5).map((rl) => {
                  const latest = rl.previousSeasons?.[0];
                  return (
                    <button
                      key={rl.id}
                      type="button"
                      onClick={() => {
                        onSelectLeagueGuide(rl.id);
                        onClose();
                      }}
                      className="group flex items-center justify-between gap-3 rounded-xl border border-stadium-border/75 bg-stadium-deep/55 px-3.5 py-2.5 text-left transition-colors hover:border-neon-violet/55 hover:bg-stadium-elevated/70"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-bold text-white">
                          {rl.name}
                        </p>
                        <p className="truncate text-[11px] text-slate-400">
                          {rl.format} · Founded {rl.founded}
                          {latest ? ` · ${latest.year}: ${latest.winner}` : ''}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-neon-violet-bright">
                        <span>Leagues</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    onSelectLeagueGuide(undefined);
                    onClose();
                  }}
                  className="group flex items-center justify-between gap-3 rounded-xl border border-dashed border-neon-violet/45 bg-neon-violet/8 px-3.5 py-2.5 text-left text-xs font-semibold text-violet-100 transition-colors hover:border-neon-violet-bright/70 hover:bg-neon-violet/16"
                >
                  <span className="truncate">
                    Search Leagues &amp; Previous Seasons for &ldquo;{trimmed}&rdquo;
                  </span>
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 text-neon-violet-bright transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-stadium-border/75 bg-stadium-deep/65 px-4 py-2 text-[11px] text-slate-400">
          <span>
            Press <kbd className="rounded bg-stadium-elevated px-1.5 py-0.5 font-mono text-[10px] text-slate-200">Esc</kbd> to close
          </span>
          <span className="font-mono">
            <kbd className="rounded bg-stadium-elevated px-1.5 py-0.5 text-[10px] text-slate-200">Ctrl+K</kbd> anytime
          </span>
        </div>
      </div>
    </div>
  );
}
