import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Layers,
  MapPin,
  Trophy,
} from 'lucide-react';
import {
  CURRENT_LEAGUES,
  UPCOMING_MATCHES,
  type LeagueInfo,
} from '../../data/cricketHubData';
import type { BallType, MatchCategory } from '../../types/cricket';
import { LeaguePointsModal } from '../matches/LeaguePointsModal';
import { CricketBallBadge } from '../ui/CricketBallBadge';

type GenderFilter = 'all' | MatchCategory;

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

const SERIES_RECT_CYCLE = [
  'kb-rect-ivory',
  'kb-rect-sun',
  'kb-rect-rose',
  'kb-rect-lavender',
  'kb-rect-mint',
  'kb-rect-sky',
] as const;

const TEAM_COLOR: Record<string, string> = {
  MM: 'from-neon-sky to-blue-600',
  CC: 'from-neon-amber to-orange-500',
  DD: 'from-red-500 to-rose-700',
  BB: 'from-violet-500 to-indigo-600',
  KK: 'from-purple-500 to-fuchsia-600',
  HH: 'from-orange-400 to-amber-600',
  IND: 'from-blue-500 to-sky-400',
  AUS: 'from-amber-400 to-yellow-600',
  SA: 'from-emerald-500 to-green-700',
  MMW: 'from-sky-400 to-cyan-600',
  BBW: 'from-fuchsia-500 to-violet-600',
  UPW: 'from-amber-400 to-purple-600',
  INDW: 'from-sky-500 to-blue-600',
  AUSW: 'from-yellow-400 to-emerald-600',
};

function teamGradient(shortName: string): string {
  return TEAM_COLOR[shortName.toUpperCase()] ?? 'from-neon-emerald to-neon-sky';
}

export function SeriesPage() {
  const [genderFilter, setGenderFilter] = useState<GenderFilter>('all');
  const [activeLeague, setActiveLeague] = useState<LeagueInfo | null>(null);

  const genderCounts = useMemo<Record<GenderFilter, number>>(() => {
    const tally = { all: 0, men: 0, women: 0 };
    for (const lg of CURRENT_LEAGUES) {
      tally.all += 1;
      tally[lg.category] += 1;
    }
    return tally;
  }, []);

  const filteredLeagues = useMemo(
    () =>
      genderFilter === 'all'
        ? CURRENT_LEAGUES
        : CURRENT_LEAGUES.filter((lg) => lg.category === genderFilter),
    [genderFilter]
  );

  const filteredUpcoming = useMemo(
    () =>
      genderFilter === 'all'
        ? UPCOMING_MATCHES
        : UPCOMING_MATCHES.filter((m) => m.category === genderFilter),
    [genderFilter]
  );

  return (
    <section
      aria-label="Series and leagues"
      className="kb-font-jakarta flex flex-col gap-5"
    >
      {/* Header */}
      <div className="kb-rect-ivory kb-heritage-fade relative overflow-hidden rounded-2xl p-5 sm:p-6">
        <div className="relative">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-700/35 bg-amber-100 px-3 py-1 text-[11px] font-bold tracking-wider text-amber-950 uppercase">
            <Layers
              className="h-3 w-3 text-amber-800"
              aria-hidden="true"
            />
            <span>SERIES &amp; LEAGUES</span>
          </span>
          <h1 className="kb-font-test mt-3 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Ongoing Series &amp; Points Tables
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-700 sm:text-sm">
            Inspect active Men&apos;s and Women&apos;s leagues, click any card to
            open its full points table, and track upcoming bilateral fixtures.
          </p>
        </div>
      </div>

      {/* Category Filter */}
      <div
        role="group"
        aria-label="Filter series by category"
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

      {/* Ongoing Leagues Stack */}
      <div className="flex max-w-4xl flex-col gap-3.5">
        <h2 className="kb-font-test text-sm font-bold tracking-wider text-slate-200 uppercase">
          Ongoing Leagues ({filteredLeagues.length})
        </h2>

        {filteredLeagues.map((league, idx) => {
          const ballMeta = BALL_META[league.ballType];
          const leaders = league.standings.slice(0, 2);
          const rectClass = SERIES_RECT_CYCLE[idx % SERIES_RECT_CYCLE.length];

          return (
            <button
              key={league.id}
              type="button"
              onClick={() => setActiveLeague(league)}
              style={{ animationDelay: `${Math.min(idx, 8) * 60}ms` }}
              className={`${rectClass} kb-heritage-fade group flex w-full flex-col gap-3.5 rounded-2xl p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_rgba(2,6,23,0.48)] sm:p-5 ${ballMeta.hoverBorderClass}`}
            >
              <div className="flex w-full items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      league.category === 'women'
                        ? 'border-pink-700/35 bg-pink-100 text-pink-950'
                        : 'border-blue-700/35 bg-blue-100 text-blue-950'
                    }`}
                  >
                    {league.category === 'women' ? "Women's" : "Men's"}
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

              <div className="flex w-full flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0 md:max-w-[44%]">
                  <h3 className="kb-font-test text-base font-bold text-slate-950 sm:text-lg">
                    {league.name}
                  </h3>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-700">
                    {league.season} · {league.stage}
                  </p>
                </div>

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
                      <span className="shrink-0 font-mono text-[11px] tabular-nums-strict">
                        <strong className="text-emerald-800">
                          {leader.points}
                        </strong>{' '}
                        <span className="font-medium text-slate-600">pts</span>
                      </span>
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
                  <span>
                    Top {league.qualifyTop} qualify · {league.standings.length}{' '}
                    teams
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-900 transition-transform group-hover:translate-x-0.5">
                  <span>View Points Table</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Upcoming Series Fixtures Stack */}
      <div className="mt-2 flex max-w-4xl flex-col gap-3.5">
        <h2 className="kb-font-test text-sm font-bold tracking-wider text-slate-200 uppercase">
          Upcoming Series Fixtures ({filteredUpcoming.length})
        </h2>

        {filteredUpcoming.map((fixture, idx) => {
          const ballMeta = BALL_META[fixture.ballType];
          const rectClass =
            SERIES_RECT_CYCLE[(idx + 2) % SERIES_RECT_CYCLE.length];
          return (
            <article
              key={fixture.id}
              style={{ animationDelay: `${Math.min(idx, 8) * 60}ms` }}
              className={`${rectClass} kb-heritage-fade flex flex-col gap-3 rounded-2xl p-4 sm:p-5`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full border border-blue-700/35 bg-white/85 px-2.5 py-0.5 font-mono text-[10px] font-bold text-blue-950">
                    <CalendarClock className="h-3 w-3" aria-hidden="true" />
                    {fixture.countdownBadge}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      fixture.category === 'women'
                        ? 'border-pink-700/35 bg-pink-100 text-pink-950'
                        : 'border-blue-700/35 bg-blue-100 text-blue-950'
                    }`}
                  >
                    {fixture.category === 'women' ? "Women's" : "Men's"}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${ballMeta.badgeClass}`}
                  >
                    {fixture.format} · {ballMeta.label}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-slate-700">
                  {fixture.series}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="kb-font-test text-base font-bold text-slate-950">
                  {fixture.title}
                </h3>
                <div className="flex items-center gap-2 text-xs text-slate-900">
                  <span className="font-bold">{fixture.startLabel}</span>
                </div>
              </div>

              <p className="flex items-center gap-1 text-[11px] font-medium text-slate-700">
                <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{fixture.venue}</span>
              </p>
            </article>
          );
        })}
      </div>

      <LeaguePointsModal
        league={activeLeague}
        onClose={() => setActiveLeague(null)}
      />
    </section>
  );
}
