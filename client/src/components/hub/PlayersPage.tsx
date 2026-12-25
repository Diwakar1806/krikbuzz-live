import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Award, ExternalLink, Search, UserRound, X } from 'lucide-react';
import {
  DIRECTORY_PLAYERS,
  type DirectoryPlayer,
  type PlayerRole,
} from '../../data/cricketDirectoryData';
import type { MatchCategory } from '../../types/cricket';

interface PlayersPageProps {
  initialQuery?: string;
}

type GenderFilter = 'all' | MatchCategory;
type RoleFilter = 'all' | PlayerRole;

const GENDER_FILTERS: readonly { id: GenderFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'men', label: "Men's" },
  { id: 'women', label: "Women's" },
];

const ROLE_FILTERS: readonly { id: RoleFilter; label: string }[] = [
  { id: 'all', label: 'All Roles' },
  { id: 'Batter', label: 'Batter' },
  { id: 'Bowler', label: 'Bowler' },
  { id: 'All-Rounder', label: 'All-Rounder' },
  { id: 'Wicketkeeper', label: 'Wicketkeeper' },
];

const TEAM_COLOR: Record<string, string> = {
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
};

const ROLE_BADGE_STYLE: Record<PlayerRole, string> = {
  Batter: 'border-blue-700/35 bg-white/85 text-blue-950',
  Bowler: 'border-rose-700/35 bg-white/85 text-rose-950',
  'All-Rounder': 'border-emerald-700/35 bg-white/85 text-emerald-950',
  Wicketkeeper: 'border-amber-700/40 bg-white/85 text-amber-950',
};

const PLAYER_RECT_CYCLE = [
  'kb-rect-sky',
  'kb-rect-mint',
  'kb-rect-peach',
  'kb-rect-lavender',
  'kb-rect-sun',
  'kb-rect-rose',
] as const;

function teamGradient(shortName: string): string {
  return TEAM_COLOR[shortName.toUpperCase()] ?? 'from-neon-emerald to-neon-sky';
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

interface PlayerProfileModalProps {
  player: DirectoryPlayer | null;
  onClose: () => void;
}

function PlayerProfileModal({ player, onClose }: PlayerProfileModalProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!player) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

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
  }, [player, onClose]);

  if (!player) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-stadium-deep/80 p-3 backdrop-blur-sm sm:p-5"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close player profile overlay"
        className="absolute inset-0 cursor-default bg-transparent"
      />

      <div className="kb-rect-ivory kb-font-jakarta relative flex max-h-[90svh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl shadow-[0_24px_80px_rgba(2,6,23,0.85)]">
        <div className="flex items-start justify-between gap-3 border-b border-slate-900/15 bg-white/60 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <span
              className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br font-display text-base font-bold text-white shadow-md ${teamGradient(player.teamShort)}`}
            >
              {getInitials(player.name)}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                    player.category === 'women'
                      ? 'border-pink-700/40 bg-pink-100 text-pink-950'
                      : 'border-blue-700/40 bg-blue-100 text-blue-950'
                  }`}
                >
                  {player.category === 'women' ? "Women's" : "Men's"}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${ROLE_BADGE_STYLE[player.shortRole]}`}
                >
                  {player.shortRole}
                </span>
              </div>
              <h2
                id={titleId}
                className="kb-font-grotesk mt-1 truncate text-lg font-bold text-slate-950 sm:text-xl"
              >
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(player.name)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`Search ${player.name} on Google`}
                  className="inline-flex max-w-full items-center gap-1.5 transition-colors hover:text-blue-800 hover:underline"
                >
                  <span className="truncate">{player.name}</span>
                  <ExternalLink
                    className="h-3.5 w-3.5 shrink-0 text-slate-600"
                    aria-hidden="true"
                  />
                </a>
              </h2>
              <p className="text-xs font-medium text-slate-700">
                {player.team} ({player.teamShort}) · {player.matches} matches
              </p>
            </div>
          </div>

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close player profile"
            className="inline-flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl border border-slate-900/20 bg-white text-slate-800 transition-colors hover:border-rose-600 hover:bg-rose-50 hover:text-rose-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-4 overflow-y-auto p-5">
          <div className="grid grid-cols-1 gap-2 text-xs text-slate-800 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-900/15 bg-white/80 px-3.5 py-2.5">
              <span className="text-[10px] font-bold tracking-wider text-slate-600 uppercase">
                Batting Style
              </span>
              <p className="mt-0.5 font-bold text-slate-950">
                {player.battingStyle}
              </p>
            </div>
            <div className="rounded-xl border border-slate-900/15 bg-white/80 px-3.5 py-2.5">
              <span className="text-[10px] font-bold tracking-wider text-slate-600 uppercase">
                Bowling Style
              </span>
              <p className="mt-0.5 font-bold text-slate-950">
                {player.bowlingStyle}
              </p>
            </div>
          </div>

          {/* Batting Career Card */}
          <div className="kb-rect-mint rounded-xl p-4">
            <div className="mb-3 flex items-center gap-2">
              <Award
                className="h-4 w-4 text-emerald-800"
                aria-hidden="true"
              />
              <h3 className="kb-font-grotesk text-sm font-bold text-slate-950">
                Batting Career
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                ['Runs', player.runs.toLocaleString('en-IN')],
                ['Average', player.average.toFixed(1)],
                ['Strike Rate', player.strikeRate.toFixed(1)],
                ['100s / 50s', `${player.hundreds} / ${player.fifties}`],
                ['Fours', String(player.fours)],
                ['Sixes', String(player.sixes)],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-lg border border-emerald-700/20 bg-white/85 px-3 py-2"
                >
                  <p className="text-[10px] font-bold text-slate-600 uppercase">
                    {label}
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-extrabold text-slate-950 tabular-nums-strict">
                    {value}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Bowling Career Card */}
          <div className="kb-rect-periwinkle rounded-xl p-4">
            <h3 className="kb-font-grotesk mb-3 text-sm font-bold text-slate-950">
              Bowling Career
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                ['Wickets', String(player.wickets)],
                ['Economy', player.economy > 0 ? player.economy.toFixed(2) : '—'],
                ['Best Figures', player.bestBowling],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-lg border border-indigo-700/20 bg-white/85 px-3 py-2"
                >
                  <p className="text-[10px] font-bold text-slate-600 uppercase">
                    {label}
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-extrabold text-slate-950 tabular-nums-strict">
                    {value}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-900/15 bg-white/60 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[38px] items-center rounded-xl bg-slate-950 px-4 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export function PlayersPage({ initialQuery = '' }: PlayersPageProps) {
  const [query, setQuery] = useState(initialQuery);
  const [prevInitialQuery, setPrevInitialQuery] = useState(initialQuery);
  const [genderFilter, setGenderFilter] = useState<GenderFilter>('all');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [selectedPlayer, setSelectedPlayer] = useState<DirectoryPlayer | null>(
    null
  );

  // Sync deep-linked search queries without calling setState inside an effect
  if (initialQuery !== prevInitialQuery) {
    setPrevInitialQuery(initialQuery);
    setQuery(initialQuery);
  }

  const genderCounts = useMemo<Record<GenderFilter, number>>(() => {
    const counts = { all: 0, men: 0, women: 0 };
    for (const p of DIRECTORY_PLAYERS) {
      counts.all += 1;
      counts[p.category] += 1;
    }
    return counts;
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return DIRECTORY_PLAYERS.filter((p) => {
      if (genderFilter !== 'all' && p.category !== genderFilter) return false;
      if (roleFilter !== 'all' && p.shortRole !== roleFilter) return false;
      if (!needle) return true;
      return (
        p.name.toLowerCase().includes(needle) ||
        p.team.toLowerCase().includes(needle) ||
        p.teamShort.toLowerCase().includes(needle) ||
        p.shortRole.toLowerCase().includes(needle)
      );
    });
  }, [query, genderFilter, roleFilter]);

  return (
    <section
      aria-label="Players directory"
      className="kb-font-jakarta flex flex-col gap-5"
    >
      {/* Header */}
      <div className="kb-rect-aqua relative overflow-hidden rounded-2xl p-5 sm:p-6">
        <div className="relative flex flex-col gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-800/35 bg-white/85 px-3 py-1 text-[11px] font-bold tracking-wider text-teal-950 uppercase">
              <UserRound
                className="h-3 w-3 text-teal-800"
                aria-hidden="true"
              />
              <span>PLAYERS DIRECTORY</span>
            </span>
            <h1 className="kb-font-grotesk mt-3 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Players Directory
            </h1>
            <p className="mt-1 text-xs font-medium text-slate-800 sm:text-sm">
              Browse Men&apos;s and Women&apos;s squad profiles, career batting
              &amp; bowling records, and filter instantly by role or franchise.
            </p>
          </div>

          {/* Dedicated Players Search Bar */}
          <div className="relative max-w-2xl">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-teal-800"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search players by name, team, or role..."
              aria-label="Search players by name, team, or role"
              className="min-h-[44px] w-full rounded-xl border border-slate-900/20 bg-white pr-11 pl-10 text-sm text-slate-950 placeholder-slate-500 transition-colors focus:border-teal-700 focus:outline-none"
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear player search"
                className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-200 hover:text-slate-950"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-700">
            <span className="font-mono tabular-nums-strict">
              Showing{' '}
              <strong className="font-bold text-slate-950">
                {filtered.length}
              </strong>{' '}
              of {DIRECTORY_PLAYERS.length} players
            </span>
          </div>
        </div>
      </div>

      {/* Category & Role Filters */}
      <div className="flex flex-col gap-2.5">
        <div
          role="group"
          aria-label="Filter players by category"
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
                className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                  active
                    ? opt.id === 'women'
                      ? 'border-pink-400/65 bg-pink-500/18 text-pink-100'
                      : 'border-neon-emerald-bright/60 bg-neon-emerald/16 text-white'
                    : 'border-stadium-border bg-stadium-card/75 text-slate-300 hover:border-slate-500/70 hover:text-white'
                }`}
              >
                <span>{opt.label}</span>
                <span className="rounded-full bg-stadium-elevated px-1.5 py-0.5 font-mono text-[10px] leading-none text-slate-300 tabular-nums-strict">
                  {genderCounts[opt.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div
          role="group"
          aria-label="Filter players by role"
          className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5"
        >
          {ROLE_FILTERS.map((opt) => {
            const active = roleFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRoleFilter(opt.id)}
                aria-pressed={active}
                className={`inline-flex min-h-[34px] shrink-0 items-center rounded-full border px-3 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'border-neon-sky-bright/60 bg-neon-sky/16 text-white'
                    : 'border-stadium-border bg-stadium-deep/65 text-slate-300 hover:border-slate-500/70 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Vertical Players Stack */}
      {filtered.length === 0 ? (
        <div className="kb-rect-ivory flex max-w-4xl flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
          <Search className="mb-2 h-6 w-6 text-slate-600" aria-hidden="true" />
          <p className="text-sm font-bold text-slate-900">
            No players matched your search
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setGenderFilter('all');
              setRoleFilter('all');
            }}
            className="mt-3 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="flex max-w-4xl flex-col gap-2.5">
          {filtered.map((player, idx) => {
            const rectClass = PLAYER_RECT_CYCLE[idx % PLAYER_RECT_CYCLE.length];
            return (
              <button
                key={player.id}
                type="button"
                onClick={() => setSelectedPlayer(player)}
                className={`${rectClass} kb-player-lift group flex w-full flex-col gap-3 rounded-2xl p-4 text-left sm:flex-row sm:items-center sm:justify-between`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br font-display text-sm font-bold text-white shadow-sm ${teamGradient(player.teamShort)}`}
                  >
                    {getInitials(player.name)}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="kb-font-grotesk truncate text-sm font-bold text-slate-950 group-hover:text-blue-900 sm:text-base">
                        {player.name}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${ROLE_BADGE_STYLE[player.shortRole]}`}
                      >
                        {player.shortRole}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          player.category === 'women'
                            ? 'border-pink-700/35 bg-pink-100 text-pink-950'
                            : 'border-blue-700/35 bg-blue-100 text-blue-950'
                        }`}
                      >
                        {player.category === 'women' ? "Women's" : "Men's"}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs font-medium text-slate-700">
                      {player.team} ({player.teamShort}) · {player.battingStyle}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-4 border-t border-slate-900/15 pt-2.5 font-mono text-xs tabular-nums-strict sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    <p className="font-extrabold text-slate-950">
                      {player.runs.toLocaleString('en-IN')}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-600">
                      Runs
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="font-extrabold text-emerald-800">
                      {player.strikeRate.toFixed(1)}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-600">
                      SR
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="font-extrabold text-blue-900">
                      {player.wickets}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-600">
                      Wkts
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <PlayerProfileModal
        player={selectedPlayer}
        onClose={() => setSelectedPlayer(null)}
      />
    </section>
  );
}
