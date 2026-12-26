import { CheckCircle2, Lock, Sparkles } from 'lucide-react';
import { getTeamAccent } from '../../lib/format';
import type { MatchSummary, Prediction } from '../../types/cricket';

export type OverSlotState = 'open' | 'locked' | 'predicted' | 'completed';

export interface OverSlot {
  innings: number;
  over: number;
  state: OverSlotState;
  prediction?: Prediction;
}

interface OverPickerGridProps {
  match: MatchSummary | null;
  selectedInnings: number;
  onSelectInnings: (innings: number) => void;
  selectedOver: number | null;
  onSelectOver: (over: number) => void;
  slotsByInnings: Record<number, OverSlot[]>;
  onJumpToNextOpen: () => void;
  hasOpenSlot: boolean;
}

export function OverPickerGrid({
  match,
  selectedInnings,
  onSelectInnings,
  selectedOver,
  onSelectOver,
  slotsByInnings,
  onJumpToNextOpen,
  hasOpenSlot,
}: OverPickerGridProps) {
  const slots = slotsByInnings[selectedInnings] ?? [];

  const getInningsShort = (innNum: number): string => {
    const inn = match?.innings[innNum - 1];
    if (inn?.shortName) return inn.shortName;
    const team = match?.teams[innNum - 1];
    return team?.shortName ?? `I${innNum}`;
  };

  return (
    <section
      aria-label="Select upcoming over"
      className="kb-rect-periwinkle rounded-2xl p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {/* Innings Switcher */}
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Select innings"
        >
          {[1, 2].map((innNum) => {
            const shortName = getInningsShort(innNum);
            const accent = getTeamAccent(shortName);
            const isSelected = selectedInnings === innNum;
            const showPreChase =
              innNum === 2 &&
              match?.status === 'live' &&
              match.currentInnings === 1;

            return (
              <button
                key={innNum}
                type="button"
                onClick={() => onSelectInnings(innNum)}
                aria-pressed={isSelected}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  isSelected
                    ? 'border-indigo-700 bg-white text-slate-950 shadow-xs'
                    : 'border-slate-900/15 bg-white/55 text-slate-800 hover:border-indigo-500/60 hover:bg-white/85'
                }`}
              >
                <span
                  className={`inline-flex h-4.5 w-4.5 items-center justify-center rounded bg-gradient-to-br font-display text-[9px] font-bold ${accent.gradientClass} ${accent.textOnGradientClass}`}
                >
                  {shortName}
                </span>
                <span>Inn {innNum}</span>
                {showPreChase && (
                  <span className="hidden rounded bg-violet-100 px-1.5 py-0.5 text-[9px] font-bold text-violet-900 sm:inline">
                    Pre-chase open
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {hasOpenSlot && (
          <button
            type="button"
            onClick={onJumpToNextOpen}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-emerald-700/45 bg-emerald-100 px-3 text-[11px] font-bold text-emerald-950 transition-colors hover:bg-emerald-200"
          >
            <Sparkles className="h-3 w-3 text-emerald-800" aria-hidden="true" />
            <span>Next open</span>
          </button>
        )}
      </div>

      {slots.length === 0 ? (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div key={idx} className="h-14 animate-shimmer rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {slots.map((slot) => {
            const isSelected =
              slot.state === 'open' && selectedOver === slot.over;

            if (slot.state === 'predicted' && slot.prediction) {
              const pred = slot.prediction;
              const settledTag = pred.settled ? ` · +${pred.points} pts` : '';
              return (
                <button
                  key={`${slot.innings}-${slot.over}`}
                  type="button"
                  disabled
                  title={`Predicted ${pred.bucket}${settledTag}`}
                  aria-label={`Over ${slot.over}, predicted ${pred.bucket}${settledTag}`}
                  className="flex min-h-[54px] cursor-not-allowed flex-col items-center justify-center gap-0.5 rounded-xl border border-violet-600/50 bg-violet-100 px-1.5 py-1.5 text-center"
                >
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-violet-950 tabular-nums-strict">
                    <CheckCircle2
                      className="h-3 w-3 text-violet-700"
                      aria-hidden="true"
                    />
                    Ov {slot.over}
                  </span>
                  <span className="font-mono text-[10px] font-bold text-violet-800 tabular-nums-strict">
                    {pred.bucket}
                    {pred.settled ? ` · ${pred.points}p` : ''}
                  </span>
                </button>
              );
            }

            if (slot.state === 'locked' || slot.state === 'completed') {
              const reason =
                slot.state === 'completed'
                  ? 'match completed'
                  : 'locked (started or finished)';
              return (
                <button
                  key={`${slot.innings}-${slot.over}`}
                  type="button"
                  disabled
                  title={`Over ${slot.over} — ${reason}`}
                  aria-label={`Over ${slot.over} ${reason}`}
                  className="flex min-h-[54px] cursor-not-allowed flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-900/15 bg-white/45 px-1.5 py-1.5 text-center opacity-75"
                >
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-slate-600 tabular-nums-strict">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Ov {slot.over}
                  </span>
                  <span className="text-[9px] font-medium text-slate-600">
                    {slot.state === 'completed' ? 'Ended' : 'Locked'}
                  </span>
                </button>
              );
            }

            return (
              <button
                key={`${slot.innings}-${slot.over}`}
                type="button"
                onClick={() => onSelectOver(slot.over)}
                aria-pressed={isSelected}
                aria-label={`Select Innings ${slot.innings} Over ${slot.over}`}
                className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1.5 py-1.5 text-center transition-all ${
                  isSelected
                    ? 'border-blue-800 bg-blue-700 text-white shadow-md'
                    : 'border-slate-900/15 bg-white/85 text-slate-950 hover:border-emerald-600 hover:bg-emerald-50'
                }`}
              >
                <span className="font-mono text-xs font-bold tabular-nums-strict">
                  Ov {slot.over}
                </span>
                <span
                  className={`text-[9px] font-bold uppercase ${
                    isSelected ? 'text-sky-100' : 'text-emerald-800'
                  }`}
                >
                  {isSelected ? 'Selected' : 'Open'}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Color Key Row */}
      <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-900/15 pt-2.5 text-[10px] font-semibold text-slate-700">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded border border-blue-800 bg-blue-700"
            aria-hidden="true"
          />
          Open
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded border border-violet-600 bg-violet-200"
            aria-hidden="true"
          />
          Predicted
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded border border-slate-400 bg-white/60"
            aria-hidden="true"
          />
          Locked
        </span>
      </div>
    </section>
  );
}
