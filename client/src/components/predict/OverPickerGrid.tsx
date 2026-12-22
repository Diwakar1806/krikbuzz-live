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
      className="glass-card rounded-2xl p-4"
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
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isSelected
                    ? `${accent.borderClass} ${accent.bgSoftClass} text-white`
                    : 'border-stadium-border bg-stadium-deep/55 text-slate-300 hover:border-slate-500/60 hover:text-white'
                }`}
              >
                <span
                  className={`inline-flex h-4.5 w-4.5 items-center justify-center rounded bg-gradient-to-br font-display text-[9px] font-bold text-stadium-deep ${accent.gradientClass}`}
                >
                  {shortName}
                </span>
                <span>Inn {innNum}</span>
                {showPreChase && (
                  <span className="hidden rounded bg-neon-violet/20 px-1.5 py-0.5 text-[9px] font-semibold text-neon-violet-bright sm:inline">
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
            className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-neon-emerald/40 bg-neon-emerald/15 px-3 text-[11px] font-semibold text-neon-emerald-bright transition-colors hover:bg-neon-emerald/25"
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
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
                  className="flex min-h-[54px] cursor-not-allowed flex-col items-center justify-center gap-0.5 rounded-xl border border-neon-violet/45 bg-neon-violet/16 px-1.5 py-1.5 text-center"
                >
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-white tabular-nums-strict">
                    <CheckCircle2
                      className="h-3 w-3 text-neon-violet-bright"
                      aria-hidden="true"
                    />
                    Ov {slot.over}
                  </span>
                  <span className="font-mono text-[10px] font-semibold text-neon-violet-bright tabular-nums-strict">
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
                  className="flex min-h-[54px] cursor-not-allowed flex-col items-center justify-center gap-0.5 rounded-xl border border-stadium-border/70 bg-stadium-deep/55 px-1.5 py-1.5 text-center opacity-55"
                >
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-slate-400 tabular-nums-strict">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Ov {slot.over}
                  </span>
                  <span className="text-[9px] text-slate-500">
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
                    ? 'border-neon-sky-bright bg-neon-sky/22 text-white shadow-[0_0_20px_rgba(14,165,233,0.3)]'
                    : 'border-stadium-border bg-stadium-deep/75 text-slate-200 hover:border-neon-emerald/55 hover:bg-neon-emerald/10 hover:text-white'
                }`}
              >
                <span className="font-mono text-xs font-bold tabular-nums-strict">
                  Ov {slot.over}
                </span>
                <span
                  className={`text-[9px] font-semibold uppercase ${
                    isSelected
                      ? 'text-neon-sky-bright'
                      : 'text-neon-emerald-bright/85'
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
      <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-stadium-border/70 pt-2.5 text-[10px] text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded border border-neon-sky-bright bg-neon-sky/25"
            aria-hidden="true"
          />
          Open
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded border border-neon-violet-bright/70 bg-neon-violet/25"
            aria-hidden="true"
          />
          Predicted
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded border border-stadium-border bg-stadium-deep opacity-65"
            aria-hidden="true"
          />
          Locked
        </span>
      </div>
    </section>
  );
}
