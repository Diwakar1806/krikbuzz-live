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
    activeClass: 'border-blue-700 bg-blue-700 text-white shadow-xs',
    badgeClass: 'bg-white/25 text-white',
  },
  {
    key: 'boundaries',
    label: '4s & 6s',
    icon: Zap,
    activeClass: 'border-emerald-700 bg-emerald-700 text-white shadow-xs',
    badgeClass: 'bg-white/25 text-white',
  },
  {
    key: 'wickets',
    label: 'Wickets',
    icon: Flame,
    activeClass: 'border-rose-700 bg-rose-700 text-white shadow-xs',
    badgeClass: 'bg-white/25 text-white',
  },
  {
    key: 'extras',
    label: 'Extras',
    icon: PlusCircle,
    activeClass: 'border-violet-700 bg-violet-700 text-white shadow-xs',
    badgeClass: 'bg-white/25 text-white',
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
      className="kb-rect-ivory flex items-center justify-between gap-2 rounded-2xl px-3 py-2"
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
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition-colors ${
                isActive
                  ? option.activeClass
                  : 'border-slate-900/18 bg-white/80 text-slate-800 hover:border-slate-900/35 hover:bg-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
              <span>{option.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none tabular-nums-strict ${
                  isActive
                    ? option.badgeClass
                    : 'bg-slate-900/10 text-slate-700'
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
            className={`inline-flex min-h-[38px] shrink-0 items-center rounded-xl border px-2.5 text-xs font-bold transition-colors ${
              activeInningsOnly
                ? 'border-amber-700 bg-amber-600 text-white'
                : 'border-slate-900/18 bg-white/80 text-slate-800 hover:border-amber-700/50 hover:bg-white'
            }`}
          >
            {activeInningsOnly ? `Inn ${activeInningsNumber} Only` : 'All Inns'}
          </button>
        )}
      </div>

      <span className="hidden shrink-0 font-mono text-[11px] font-bold text-slate-700 tabular-nums-strict sm:inline">
        {totalVisibleBalls} {totalVisibleBalls === 1 ? 'ball' : 'balls'}
      </span>
    </div>
  );
}
