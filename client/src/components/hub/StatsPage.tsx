import { useMemo, useState } from 'react';
import { BarChart3, Trophy } from 'lucide-react';
import {
  computeStatLeaders,
  type StatCategory,
} from '../../data/cricketDirectoryData';
import type { MatchCategory } from '../../types/cricket';
import { AuroraBackdrop } from '../ui/AuroraBackdrop';
import { ShinyText } from '../ui/ShinyText';

type GenderFilter = 'all' | MatchCategory;

const GENDER_FILTERS: readonly { id: GenderFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'men', label: "Men's" },
  { id: 'women', label: "Women's" },
];

const STAT_TABS: readonly {
  id: StatCategory;
  label: string;
  metricHeader: string;
  secondaryHeader: string;
  accentClass: string;
}[] = [
  {
    id: 'runs',
    label: 'Most Runs',
    metricHeader: 'Runs',
    secondaryHeader: 'Average',
    accentClass: 'text-neon-emerald-bright',
  },
  {
    id: 'wickets',
    label: 'Most Wickets',
    metricHeader: 'Wickets',
    secondaryHeader: 'Best',
    accentClass: 'text-neon-sky-bright',
  },
  {
    id: 'strikeRate',
    label: 'Highest Strike Rate',
    metricHeader: 'Strike Rate',
    secondaryHeader: 'Runs',
    accentClass: 'text-neon-gold',
  },
  {
    id: 'economy',
    label: 'Best Economy',
    metricHeader: 'Economy',
    secondaryHeader: 'Wickets',
    accentClass: 'text-neon-emerald-bright',
  },
  {
    id: 'sixes',
    label: 'Most Sixes',
    metricHeader: 'Sixes',
    secondaryHeader: 'Fours',
    accentClass: 'text-neon-violet-bright',
  },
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

const RANK_BADGE: Record<number, string> = {
  1: 'border-amber-300/70 bg-amber-400/20 text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.28)]',
  2: 'border-slate-300/65 bg-slate-300/18 text-slate-100',
  3: 'border-orange-400/65 bg-orange-500/18 text-orange-200',
};

function teamGradient(shortName: string): string {
  return TEAM_COLOR[shortName.toUpperCase()] ?? 'from-neon-emerald to-neon-sky';
}

export function StatsPage() {
  const [genderFilter, setGenderFilter] = useState<GenderFilter>('all');
  const [statCategory, setStatCategory] = useState<StatCategory>('runs');

  const activeTab = useMemo(
    () => STAT_TABS.find((t) => t.id === statCategory) ?? STAT_TABS[0],
    [statCategory]
  );

  const rows = useMemo(
    () => computeStatLeaders(statCategory, genderFilter, 10),
    [statCategory, genderFilter]
  );

  return (
    <section aria-label="Stats corner" className="flex flex-col gap-5">
      {/* Header */}
      <div className="glass-card relative overflow-hidden rounded-2xl p-5 sm:p-6">
        <AuroraBackdrop intensity="subtle" />
        <div className="relative">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-stadium-border bg-stadium-deep/75 px-3 py-1 text-[11px] font-bold tracking-wider uppercase">
            <BarChart3
              className="h-3 w-3 text-neon-emerald-bright"
              aria-hidden="true"
            />
            <ShinyText text="STATS CORNER" tone="emerald" />
          </span>
          <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Tournament Leaderboards
          </h1>
          <p className="mt-1 text-xs text-slate-300 sm:text-sm">
            Derived directly from the Krikbuzz Live Players Directory so every
            batting and bowling record stays consistent across the hub.
          </p>
        </div>
      </div>

      {/* Category & Leaderboard Tabs */}
      <div className="flex flex-col gap-3">
        <div
          role="tablist"
          aria-label="Stat leaderboard categories"
          className="no-scrollbar flex items-center gap-2 overflow-x-auto border-b border-stadium-border/75 pb-2.5"
        >
          {STAT_TABS.map((tab) => {
            const active = tab.id === statCategory;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatCategory(tab.id)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-colors sm:text-sm ${
                  active
                    ? 'border-neon-emerald-bright/65 bg-neon-emerald/16 text-white shadow-[0_0_18px_rgba(16,185,129,0.2)]'
                    : 'border-stadium-border bg-stadium-card/75 text-slate-300 hover:border-slate-500/70 hover:text-white'
                }`}
              >
                {active && (
                  <Trophy
                    className="h-3.5 w-3.5 text-neon-gold"
                    aria-hidden="true"
                  />
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div
          role="group"
          aria-label="Filter leaderboards by category"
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
                className={`inline-flex min-h-[36px] shrink-0 items-center rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                  active
                    ? opt.id === 'women'
                      ? 'border-pink-400/65 bg-pink-500/18 text-pink-100'
                      : 'border-neon-sky-bright/60 bg-neon-sky/16 text-white'
                    : 'border-stadium-border bg-stadium-deep/65 text-slate-300 hover:border-slate-500/70 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Ranked Leaderboard Table */}
      <div className="glass-card max-w-4xl overflow-hidden rounded-2xl border border-stadium-border/80">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stadium-border/80 bg-stadium-deep/65 font-mono text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                <th className="py-3 pr-2 pl-4 text-center">Rank</th>
                <th className="px-3 py-3">Player</th>
                <th className="px-3 py-3">Team</th>
                <th className="px-2 py-3 text-center">Matches</th>
                <th className="px-3 py-3 text-right">{activeTab.metricHeader}</th>
                <th className="py-3 pr-4 pl-3 text-right">
                  {activeTab.secondaryHeader}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stadium-border/50">
              {rows.map((row) => {
                const badgeClass = RANK_BADGE[row.rank];
                return (
                  <tr
                    key={row.player.id}
                    className={`transition-colors hover:bg-stadium-elevated/45 ${
                      row.rank <= 3 ? 'bg-neon-emerald/[0.03]' : ''
                    }`}
                  >
                    <td className="py-3 pr-2 pl-4 text-center">
                      {badgeClass ? (
                        <span
                          className={`inline-flex h-6 w-7 items-center justify-center rounded-md border font-mono text-[11px] font-bold tabular-nums-strict ${badgeClass}`}
                        >
                          {row.rank}
                        </span>
                      ) : (
                        <span className="font-mono font-semibold text-slate-400 tabular-nums-strict">
                          {row.rank}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-display text-sm font-bold text-white">
                          {row.player.name}
                        </span>
                        <span
                          className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold ${
                            row.player.category === 'women'
                              ? 'border-pink-400/40 bg-pink-500/12 text-pink-200'
                              : 'border-neon-sky/35 bg-neon-sky/10 text-neon-sky-bright'
                          }`}
                        >
                          {row.player.category === 'women' ? 'W' : 'M'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {row.player.shortRole}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex h-6 w-9 shrink-0 items-center justify-center rounded bg-gradient-to-br font-display text-[9px] font-bold text-white ${teamGradient(row.player.teamShort)}`}
                        >
                          {row.player.teamShort}
                        </span>
                        <span className="truncate text-slate-200">
                          {row.player.team}
                        </span>
                      </div>
                    </td>
                    <td className="px-2 py-3 text-center font-mono text-slate-300 tabular-nums-strict">
                      {row.player.matches}
                    </td>
                    <td
                      className={`px-3 py-3 text-right font-mono text-sm font-bold tabular-nums-strict ${activeTab.accentClass}`}
                    >
                      {row.primaryValue}
                    </td>
                    <td className="py-3 pr-4 pl-3 text-right font-mono text-slate-300 tabular-nums-strict">
                      {row.secondaryValue}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {(statCategory === 'strikeRate' || statCategory === 'economy') && (
          <div className="border-t border-stadium-border/75 bg-stadium-deep/55 px-4 py-2.5 text-[11px] text-slate-400">
            {statCategory === 'strikeRate'
              ? 'Qualification: minimum 1,000 career runs.'
              : 'Qualification: minimum 30 career wickets.'}
          </div>
        )}
      </div>
    </section>
  );
}
