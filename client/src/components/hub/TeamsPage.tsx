import { useMemo, useState } from 'react';
import {
  ArrowRight,
  MapPin,
  Search,
  Shield,
  Trophy,
  X,
} from 'lucide-react';
import { DIRECTORY_TEAMS } from '../../data/cricketDirectoryData';
import type { FormResult } from '../../data/cricketHubData';
import type { MatchCategory } from '../../types/cricket';

interface TeamsPageProps {
  onSelectMatch: (matchId: string) => void;
}

type GenderFilter = 'all' | MatchCategory;

const GENDER_FILTERS: readonly { id: GenderFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'men', label: "Men's" },
  { id: 'women', label: "Women's" },
];

const FORM_STYLE: Record<FormResult, string> = {
  W: 'border-emerald-800/50 bg-emerald-700 text-white',
  L: 'border-rose-800/50 bg-rose-700 text-white',
  NR: 'border-slate-500 bg-slate-300 text-slate-900',
};

const TEAM_RECT_CYCLE = [
  'kb-rect-peach',
  'kb-rect-aqua',
  'kb-rect-orchid',
  'kb-rect-lime',
  'kb-rect-sky',
  'kb-rect-sun',
] as const;

export function TeamsPage({ onSelectMatch }: TeamsPageProps) {
  const [genderFilter, setGenderFilter] = useState<GenderFilter>('all');
  const [query, setQuery] = useState('');

  const genderCounts = useMemo<Record<GenderFilter, number>>(() => {
    const tally = { all: 0, men: 0, women: 0 };
    for (const team of DIRECTORY_TEAMS) {
      tally.all += 1;
      tally[team.category] += 1;
    }
    return tally;
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return DIRECTORY_TEAMS.filter((team) => {
      if (genderFilter !== 'all' && team.category !== genderFilter) return false;
      if (!needle) return true;
      return (
        team.name.toLowerCase().includes(needle) ||
        team.shortName.toLowerCase().includes(needle) ||
        team.captain.toLowerCase().includes(needle) ||
        team.homeGround.toLowerCase().includes(needle)
      );
    });
  }, [genderFilter, query]);

  return (
    <section aria-label="Teams directory" className="flex flex-col gap-5">
      {/* Header */}
      <div className="kb-rect-periwinkle relative overflow-hidden rounded-2xl p-5 sm:p-6">
        <div className="relative flex flex-col gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-800/35 bg-white/85 px-3 py-1 text-[11px] font-bold tracking-wider text-indigo-950 uppercase">
              <Shield
                className="h-3 w-3 text-indigo-800"
                aria-hidden="true"
              />
              <span>TEAMS DIRECTORY</span>
            </span>
            <h1 className="kb-font-odi mt-3 text-2xl font-bold tracking-wide text-slate-950 uppercase sm:text-3xl">
              Teams &amp; Squads
            </h1>
            <p className="mt-1 text-xs font-medium text-slate-800 sm:text-sm">
              Explore rankings, home venues, recent form, key squad stars, and
              jump straight into any active live fixture.
            </p>
          </div>

          <div className="relative max-w-xl">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-indigo-800"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter teams by name, captain, or ground..."
              aria-label="Filter teams by name, captain, or ground"
              className="min-h-[42px] w-full rounded-xl border border-slate-900/20 bg-white pr-10 pl-10 text-sm text-slate-950 placeholder-slate-500 transition-colors focus:border-indigo-700 focus:outline-none"
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear team filter"
                className="absolute top-1/2 right-1.5 inline-flex h-10 w-10 min-h-[40px] min-w-[40px] -translate-y-1/2 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200 hover:text-slate-950"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Category Filter */}
      <div
        role="group"
        aria-label="Filter teams by category"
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
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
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

      {/* Vertical Teams Stack */}
      {filtered.length === 0 ? (
        <div className="kb-rect-ivory flex max-w-4xl flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
          <Shield className="mb-2 h-6 w-6 text-slate-600" aria-hidden="true" />
          <p className="text-sm font-bold text-slate-900">
            No teams matched your filter
          </p>
        </div>
      ) : (
        <div className="flex max-w-4xl flex-col gap-3.5">
          {filtered.map((team, idx) => {
            const rectClass = TEAM_RECT_CYCLE[idx % TEAM_RECT_CYCLE.length];
            return (
              <article
                key={team.id}
                className={`${rectClass} kb-team-glow flex flex-col gap-4 rounded-2xl p-4 sm:p-5`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`inline-flex h-12 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br font-display text-sm font-bold text-white shadow-md ${team.color}`}
                    >
                      {team.shortName}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h2 className="kb-font-odi text-base font-bold tracking-wide text-slate-950 uppercase sm:text-lg">
                          {team.name}
                        </h2>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                            team.category === 'women'
                              ? 'border-pink-700/35 bg-pink-100 text-pink-950'
                              : 'border-blue-700/35 bg-blue-100 text-blue-950'
                          }`}
                        >
                          {team.category === 'women' ? "Women's" : "Men's"}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-700/40 bg-white/85 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-950">
                          <Trophy className="h-2.5 w-2.5 text-amber-700" aria-hidden="true" />
                          Rank #{team.ranking}
                        </span>
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-medium text-slate-700">
                        <span>
                          Captain:{' '}
                          <strong className="font-bold text-slate-950">
                            {team.captain}
                          </strong>
                        </span>
                        <span>Coach: {team.coach}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="rounded-xl border border-slate-900/15 bg-white/80 px-3 py-1.5 text-right font-mono tabular-nums-strict">
                      <p className="text-sm font-extrabold text-emerald-800">
                        {team.winPct}%
                      </p>
                      <p className="text-[10px] font-semibold text-slate-600">
                        Win Rate
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-900/15 bg-white/75 px-3.5 py-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                      <MapPin
                        className="h-3.5 w-3.5 shrink-0 text-slate-600"
                        aria-hidden="true"
                      />
                      {team.homeGround}
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      {team.formatTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full border border-slate-900/15 bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-800"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <span className="mr-1 text-[10px] font-bold tracking-wider text-slate-600 uppercase">
                      Form
                    </span>
                    {team.recentForm.map((result, rIdx) => (
                      <span
                        key={`${team.shortName}-form-${rIdx}`}
                        className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded border px-1 font-mono text-[9px] font-bold ${FORM_STYLE[result]}`}
                      >
                        {result}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-900/15 pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold tracking-wider text-slate-700 uppercase">
                      Key Squad:
                    </span>
                    {team.keyPlayers.map((playerName) => (
                      <span
                        key={playerName}
                        className="rounded-lg border border-slate-900/15 bg-white/85 px-2.5 py-1 text-[11px] font-semibold text-slate-900"
                      >
                        {playerName}
                      </span>
                    ))}
                  </div>

                  {team.liveMatchId && (
                    <button
                      type="button"
                      onClick={() => onSelectMatch(team.liveMatchId!)}
                      className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-sky-600 px-3.5 text-xs font-bold text-white shadow-sm transition-transform hover:translate-x-0.5"
                    >
                      <span>Watch Live</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
