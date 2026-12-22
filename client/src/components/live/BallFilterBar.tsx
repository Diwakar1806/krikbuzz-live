import type { ComponentType } from 'react';
import { Flame, ListFilter, PlusCircle, Zap } from 'lucide-react';

export type BallFilter = 'all' | 'boundaries' | 'wickets' | 'extras';

interface BallFilterBarProps {
  activeFilter: BallFilter;
  onFilterChange: (filter: BallFilter) => void;
  counts: Record<BallFilter, number>;
  activeInningsOnly: boolean;
  activeInningsNumber: number;
  onToggleInningsScope: () => void;
  hasMultipleInnings: boolean;
  totalVisibleBalls: number;
}

interface FilterOption {
  key: BallFilter;
  label: string;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  activeClass: string;
  badgeClass: string;
}

const FILTER_OPTIONS: FilterOption[] = [
  {
    key: 'all',
    label: 'All',
    icon: ListFilter,
    activeClass:
      'border-neon-sky-bright/70 bg-neon-sky/20 text-white shadow-[0_0_16px_rgba(14,165,233,0.18)]',
    badgeClass: 'bg-neon-sky/25 text-neon-sky-bright',
  },
  {
    key: 'boundaries',
    label: '4s & 6s',
    icon: Zap,
    activeClass:
      'border-neon-emerald-bright/70 bg-neon-emerald/20 text-white shadow-[0_0_16px_rgba(16,185,129,0.18)]',
    badgeClass: 'bg-neon-emerald/25 text-neon-emerald-bright',
  },
  {
    key: 'wickets',
    label: 'Wickets',
    icon: Flame,
    activeClass:
      'border-neon-crimson/70 bg-neon-crimson/20 text-white shadow-[0_0_16px_rgba(244,63,94,0.2)]',
    badgeClass: 'bg-neon-crimson/30 text-rose-100',
  },
  {
    key: 'extras',
    label: 'Extras',
    icon: PlusCircle,
    activeClass:
      'border-neon-violet-bright/70 bg-neon-violet/20 text-white shadow-[0_0_16px_rgba(139,92,246,0.2)]',
    badgeClass: 'bg-neon-violet/30 text-neon-violet-bright',
  },
];

export function BallFilterBar({
  activeFilter,
  onFilterChange,
  counts,
  activeInningsOnly,
  activeInningsNumber,
  onToggleInningsScope,
  hasMultipleInnings,
  totalVisibleBalls,
}: BallFilterBarProps) {
  return (
    <div
      className="glass-card flex items-center justify-between gap-2 rounded-2xl px-3 py-2"
      role="toolbar"
      aria-label="Filter deliveries"
    >
      <div className="no-scrollbar flex min-w-0 items-center gap-1.5 overflow-x-auto py-0.5">
        {FILTER_OPTIONS.map((option) => {
          const Icon = option.icon;
          const isActive = activeFilter === option.key;
          return (
            <button
              key={option.key}
              type="button"
              onClick={() => onFilterChange(option.key)}
              aria-pressed={isActive}
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
                isActive
                  ? option.activeClass
                  : 'border-stadium-border bg-stadium-deep/55 text-slate-300 hover:border-slate-500/70 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
              <span>{option.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none tabular-nums-strict ${
                  isActive
                    ? option.badgeClass
                    : 'bg-stadium-elevated text-slate-400'
                }`}
              >
                {counts[option.key]}
              </span>
            </button>
          );
        })}

        {hasMultipleInnings && (
          <button
            type="button"
            onClick={onToggleInningsScope}
            aria-pressed={activeInningsOnly}
            className={`inline-flex min-h-[38px] shrink-0 items-center rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
              activeInningsOnly
                ? 'border-neon-amber/60 bg-neon-amber/18 text-neon-gold'
                : 'border-stadium-border bg-stadium-deep/55 text-slate-300 hover:border-neon-amber/40 hover:text-white'
            }`}
          >
            {activeInningsOnly ? `Inn ${activeInningsNumber} Only` : 'All Inns'}
          </button>
        )}
      </div>

      <span className="hidden shrink-0 font-mono text-[11px] text-slate-400 tabular-nums-strict sm:inline">
        {totalVisibleBalls} {totalVisibleBalls === 1 ? 'ball' : 'balls'}
      </span>
    </div>
  );
}
