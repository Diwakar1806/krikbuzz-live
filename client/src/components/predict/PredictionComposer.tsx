import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Flame,
  Loader2,
  LogIn,
  Shield,
  Target,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { useCreatePredictionMutation } from '../../hooks/useCricketQueries';
import { ApiError } from '../../lib/api';
import { getTeamAccent, PREDICTION_BUCKETS } from '../../lib/format';
import type {
  MatchSummary,
  Prediction,
  PredictionBucket,
} from '../../types/cricket';

interface PredictionComposerProps {
  matchId: string;
  match: MatchSummary | null;
  selectedInnings: number;
  selectedOver: number | null;
  isSelectedOpen: boolean;
  onPredictionSuccess: (prediction: Prediction) => void;
  onConflictPickNext: () => void;
  onConflictChange?: (active: boolean) => void;
}

interface ComposerFeedback {
  kind: 'success' | 'error' | 'conflict';
  message: string;
}

const BUCKET_VISUAL: Record<
  PredictionBucket,
  {
    icon: LucideIcon;
    idleClass: string;
    activeClass: string;
    iconClass: string;
  }
> = {
  '0-5': {
    icon: Shield,
    idleClass: 'kb-rect-mint opacity-90 hover:opacity-100',
    activeClass:
      'kb-rect-mint ring-2 ring-emerald-700 shadow-md',
    iconClass: 'text-emerald-900 bg-white/80',
  },
  '6-10': {
    icon: Target,
    idleClass: 'kb-rect-sky opacity-90 hover:opacity-100',
    activeClass:
      'kb-rect-sky ring-2 ring-blue-700 shadow-md',
    iconClass: 'text-blue-900 bg-white/80',
  },
  '11+': {
    icon: Flame,
    idleClass: 'kb-rect-peach opacity-90 hover:opacity-100',
    activeClass:
      'kb-rect-peach ring-2 ring-orange-700 shadow-md',
    iconClass: 'text-orange-900 bg-white/80',
  },
};

export function PredictionComposer({
  matchId,
  match,
  selectedInnings,
  selectedOver,
  isSelectedOpen,
  onPredictionSuccess,
  onConflictPickNext,
  onConflictChange,
}: PredictionComposerProps) {
  const { isAuthenticated, openAuthModal } = useAuth();
  const createMutation = useCreatePredictionMutation(matchId);

  const [selectedBucket, setSelectedBucket] = useState<PredictionBucket>('6-10');
  const [feedback, setFeedback] = useState<ComposerFeedback | null>(null);
  const prevSlotKeyRef = useRef(`${selectedInnings}-${selectedOver}`);

  // Clear stale error/conflict feedback when switching slots, while keeping a just-locked
  // success confirmation visible after PredictSection auto-advances to the next open over
  useEffect(() => {
    const nextKey = `${selectedInnings}-${selectedOver}`;
    if (prevSlotKeyRef.current !== nextKey) {
      prevSlotKeyRef.current = nextKey;
      setFeedback((current) => (current?.kind === 'success' ? current : null));
      onConflictChange?.(false);
    }
  }, [selectedInnings, selectedOver, onConflictChange]);

  const teamShort =
    match?.innings[selectedInnings - 1]?.shortName ??
    match?.teams[selectedInnings - 1]?.shortName ??
    `I${selectedInnings}`;
  const accent = getTeamAccent(teamShort);
  const isCompleted = match?.status === 'completed';

  const handleSubmit = async () => {
    if (!isAuthenticated) {
      openAuthModal(
        'login',
        'Sign in to place over predictions and climb the leaderboard.'
      );
      return;
    }

    if (selectedOver === null || !isSelectedOpen || isCompleted) {
      return;
    }

    setFeedback(null);
    onConflictChange?.(false);

    try {
      const res = await createMutation.mutateAsync({
        innings: selectedInnings === 2 ? 2 : 1,
        over: selectedOver,
        bucket: selectedBucket,
      });

      setFeedback({
        kind: 'success',
        message: `Locked ${res.prediction.bucket} for Inn ${res.prediction.innings} · Ov ${res.prediction.over}! Scores automatically when the over ends.`,
      });
      onPredictionSuccess(res.prediction);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setFeedback({
          kind: 'conflict',
          message: err.error,
        });
        onConflictChange?.(true);
      } else if (err instanceof ApiError) {
        setFeedback({
          kind: 'error',
          message: err.error,
        });
      } else if (err instanceof Error) {
        setFeedback({
          kind: 'error',
          message: err.message,
        });
      } else {
        setFeedback({
          kind: 'error',
          message: 'Could not lock prediction. Please try again.',
        });
      }
    }
  };

  return (
    <section
      aria-label="Lock in over prediction"
      className="kb-rect-sun rounded-2xl p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br font-display text-[10px] font-bold ${accent.gradientClass} ${accent.textOnGradientClass}`}
          >
            {teamShort}
          </span>
          <h3 className="font-display text-sm font-bold text-slate-950">
            {isCompleted
              ? 'All overs locked'
              : selectedOver !== null
                ? `Innings ${selectedInnings} · Over ${selectedOver}`
                : 'Select an open over'}
          </h3>
        </div>

        {isCompleted && (
          <span className="rounded-full bg-white/85 px-2.5 py-0.5 text-[10px] font-bold text-amber-950 ring-1 ring-amber-700/40">
            Next cycle starts automatically
          </span>
        )}
      </div>

      {/* 3 Tactile Run Bucket Cards */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {PREDICTION_BUCKETS.map((bucket) => {
          const visual = BUCKET_VISUAL[bucket.value];
          const Icon = visual.icon;
          const isSelected = selectedBucket === bucket.value;

          return (
            <button
              key={bucket.value}
              type="button"
              onClick={() => setSelectedBucket(bucket.value)}
              aria-pressed={isSelected}
              className={`relative flex min-h-[76px] items-center justify-between gap-2 rounded-xl p-3 text-left transition-all sm:flex-col sm:items-start sm:justify-between ${
                isSelected ? visual.activeClass : visual.idleClass
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${visual.iconClass}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full border transition-colors ${
                    isSelected
                      ? 'border-slate-950 bg-slate-950 text-white'
                      : 'border-slate-900/25 bg-white/70 text-transparent'
                  }`}
                  aria-hidden="true"
                >
                  <Check className="h-3 w-3" />
                </span>
              </div>

              <div className="sm:mt-2">
                <p className="font-mono text-base font-bold text-slate-950 tabular-nums-strict">
                  {bucket.value}
                </p>
                <p className="text-[11px] font-medium text-slate-700">
                  {bucket.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Primary Action CTA */}
      <button
        type="button"
        onClick={() => void handleSubmit()}
        disabled={
          isAuthenticated &&
          (!isSelectedOpen ||
            selectedOver === null ||
            isCompleted ||
            createMutation.isPending)
        }
        className="mt-4 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-bold text-white shadow-md transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {!isAuthenticated ? (
          <>
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>Sign in to Lock Prediction</span>
          </>
        ) : createMutation.isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Locking prediction…</span>
          </>
        ) : isSelectedOpen && selectedOver !== null && !isCompleted ? (
          <>
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>
              Lock In {selectedBucket} for Inn {selectedInnings} · Ov{' '}
              {selectedOver}
            </span>
          </>
        ) : (
          <span>Waiting for open over</span>
        )}
      </button>

      {/* Inline Feedback Banner */}
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
            feedback.kind === 'success'
              ? 'border-emerald-700/45 bg-emerald-100 text-emerald-950'
              : feedback.kind === 'conflict'
                ? 'border-amber-700/45 bg-white/90 text-amber-950'
                : 'border-rose-700/45 bg-rose-100 text-rose-950'
          }`}
        >
          <span className="flex min-w-0 items-center gap-2">
            {feedback.kind === 'success' ? (
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle
                className={`h-4 w-4 shrink-0 ${
                  feedback.kind === 'conflict'
                    ? 'text-amber-700'
                    : 'text-rose-700'
                }`}
                aria-hidden="true"
              />
            )}
            <span>{feedback.message}</span>
          </span>

          {feedback.kind === 'conflict' && (
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                onConflictChange?.(false);
                onConflictPickNext();
              }}
              className="inline-flex min-h-[40px] shrink-0 items-center rounded-lg bg-amber-700 px-3 text-[11px] font-bold text-white transition-colors hover:bg-amber-800"
            >
              Pick next open over
            </button>
          )}
        </div>
      )}
    </section>
  );
}
