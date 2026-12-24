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
import { AuroraBackdrop } from '../ui/AuroraBackdrop';
import { ShinyText } from '../ui/ShinyText';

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
  W: 'border-neon-emerald/50 bg-neon-emerald/18 text-neon-emerald-bright',
  L: 'border-neon-crimson/45 bg-neon-crimson/15 text-rose-300',
  NR: 'border-slate-500/45 bg-slate-700/40 text-slate-300',
};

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
      <div className="glass-card relative overflow-hidden rounded-2xl p-5 sm:p-6">
        <AuroraBackdrop intensity="subtle" />
        <div className="relative flex flex-col gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-stadium-border bg-stadium-deep/75 px-3 py-1 text-[11px] font-bold tracking-wider uppercase">
              <Shield
                className="h-3 w-3 text-neon-emerald-bright"
                aria-hidden="true"
              />
              <ShinyText text="TEAMS DIRECTORY" tone="emerald" />
            </span>
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Teams &amp; Squads
            </h1>
            <p className="mt-1 text-xs text-slate-300 sm:text-sm">
              Explore rankings, home venues, recent form, key squad stars, and
              jump straight into any active live fixture.
            </p>
          </div>

          <div className="relative max-w-xl">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter teams by name, captain, or ground..."
              aria-label="Filter teams by name, captain, or ground"
              className="min-h-[42px] w-full rounded-xl border border-stadium-border bg-stadium-deep/85 pr-10 pl-10 text-sm text-white placeholder-slate-400 transition-colors focus:border-neon-emerald-bright/65 focus:outline-none"
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear team filter"
                className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-stadium-elevated hover:text-white"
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

      {/* Vertical Teams Stack */}
      {filtered.length === 0 ? (
        <div className="glass-card flex max-w-4xl flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
          <Shield className="mb-2 h-6 w-6 text-slate-500" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-200">
            No teams matched your filter
          </p>
        </div>
      ) : (
        <div className="flex max-w-4xl flex-col gap-3.5">
          {filtered.map((team) => (
            <article
              key={team.id}
              className="glass-card flex flex-col gap-4 rounded-2xl p-4 sm:p-5"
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
                      <h2 className="font-display text-base font-bold text-white sm:text-lg">
                        {team.name}
                      </h2>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                          team.category === 'women'
                            ? 'border-pink-400/45 bg-pink-500/15 text-pink-200'
                            : 'border-neon-sky/40 bg-neon-sky/12 text-neon-sky-bright'
                        }`}
                      >
                        {team.category === 'women' ? "Women's" : "Men's"}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-neon-gold/40 bg-neon-amber/12 px-2 py-0.5 font-mono text-[10px] font-bold text-neon-gold">
                        <Trophy className="h-2.5 w-2.5" aria-hidden="true" />
                        Rank #{team.ranking}
                      </span>
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-400">
                      <span>
                        Captain:{' '}
                        <strong className="font-semibold text-slate-200">
                          {team.captain}
                        </strong>
                      </span>
                      <span>Coach: {team.coach}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="rounded-xl border border-stadium-border/75 bg-stadium-deep/65 px-3 py-1.5 text-right font-mono tabular-nums-strict">
                    <p className="text-sm font-bold text-neon-emerald-bright">
                      {team.winPct}%
                    </p>
                    <p className="text-[10px] text-slate-400">Win Rate</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stadium-border/75 bg-stadium-deep/50 px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-slate-300">
                    <MapPin
                      className="h-3.5 w-3.5 shrink-0 text-slate-400"
                      aria-hidden="true"
                    />
                    {team.homeGround}
                  </span>
                  <div className="flex flex-wrap items-center gap-1">
                    {team.formatTags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-stadium-border bg-stadium-card px-2 py-0.5 text-[10px] font-medium text-slate-300"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <span className="mr-1 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                    Form
                  </span>
                  {team.recentForm.map((result, idx) => (
                    <span
                      key={`${team.shortName}-form-${idx}`}
                      className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded border px-1 font-mono text-[9px] font-bold ${FORM_STYLE[result]}`}
                    >
                      {result}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stadium-border/70 pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                    Key Squad:
                  </span>
                  {team.keyPlayers.map((playerName) => (
                    <span
                      key={playerName}
                      className="rounded-lg border border-stadium-border/80 bg-stadium-card/70 px-2.5 py-1 text-[11px] font-medium text-slate-200"
                    >
                      {playerName}
                    </span>
                  ))}
                </div>

                {team.liveMatchId && (
                  <button
                    type="button"
                    onClick={() => onSelectMatch(team.liveMatchId!)}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-neon-sky to-neon-emerald px-3.5 text-xs font-bold text-stadium-deep shadow-sm transition-transform hover:translate-x-0.5"
                  >
                    <span>Watch Live</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
