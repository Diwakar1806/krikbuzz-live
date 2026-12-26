import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Clock,
  LockKeyhole,
  RefreshCw,
  Target,
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { useMyPredictionsQuery } from '../../hooks/useCricketQueries';
import { formatClockTime } from '../../lib/format';
import { CountUp } from '../ui/CountUp';

interface MyPredictionsListProps {
  matchId: string;
  currentCycle: number | null;
}

type HistoryFilter = 'all' | 'pending' | 'settled';

export function MyPredictionsList({
  matchId,
  currentCycle,
}: MyPredictionsListProps) {
  const { isAuthenticated, openAuthModal } = useAuth();
  const predictionsQuery = useMyPredictionsQuery(matchId);
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const summary = useMemo(() => {
    const items = predictionsQuery.data?.predictions ?? [];
    const sorted = items.slice().sort((a, b) => {
      if (b.cycle !== a.cycle) return b.cycle - a.cycle;
      if (b.innings !== a.innings) return b.innings - a.innings;
      if (b.over !== a.over) return b.over - a.over;
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });

    const uniqueCycles = new Set(items.map((p) => p.cycle));
    const showCycleBadge =
      uniqueCycles.size > 1 ||
      (currentCycle !== null && items.some((p) => p.cycle !== currentCycle));

    const isActivePending = (p: (typeof items)[number]) =>
      !p.settled && (currentCycle === null || p.cycle >= currentCycle);

    const pendingCount = items.filter(isActivePending).length;
    const settledCount = items.filter((p) => p.settled).length;
    const exactHits = items.filter((p) => p.settled && p.points === 10).length;

    const visible =
      filter === 'pending'
        ? sorted.filter(isActivePending)
        : filter === 'settled'
          ? sorted.filter((p) => p.settled)
          : sorted;

    const totalCount = predictionsQuery.data?.totalCount;
    const isCapped =
      (totalCount !== undefined && totalCount > items.length) ||
      items.length >= 200;

    return {
      totalPoints: predictionsQuery.data?.totalPoints ?? 0,
      exactHits,
      pendingCount,
      settledCount,
      allCount: items.length,
      totalCount,
      isCapped,
      showCycleBadge,
      visible,
    };
  }, [predictionsQuery.data, filter, currentCycle]);

  if (!isAuthenticated) {
    return (
      <section
        aria-label="My predictions sign in prompt"
        className="kb-rect-ivory flex flex-col items-center rounded-2xl px-5 py-8 text-center"
      >
        <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-100 text-blue-800 ring-1 ring-sky-600/35">
          <LockKeyhole className="h-5 w-5" aria-hidden="true" />
        </span>
        <h3 className="font-display text-base font-bold text-slate-950">
          Track your picks &amp; points
        </h3>
        <p className="mt-1 max-w-sm text-xs font-medium text-slate-700">
          Sign in to save over predictions, watch pending overs settle live, and
          build your score across match cycles.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() =>
              openAuthModal(
                'login',
                'Sign in to track your predictions and points.'
              )
            }
            className="min-h-[40px] rounded-xl bg-slate-950 px-4 text-xs font-bold text-white transition-colors hover:bg-slate-800"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() =>
              openAuthModal(
                'signup',
                'Create a fan account to start predicting overs.'
              )
            }
            className="min-h-[40px] rounded-xl border border-slate-900/20 bg-white px-4 text-xs font-semibold text-slate-900 transition-colors hover:border-emerald-600 hover:bg-emerald-50"
          >
            Create Account
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="My predictions history"
      className="kb-rect-ivory rounded-2xl p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-slate-950">
            <Target className="h-4 w-4 text-blue-800" aria-hidden="true" />
            My Predictions
          </h3>
          {summary.isCapped && (
            <span className="rounded-full border border-slate-900/15 bg-white/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700 tabular-nums-strict">
              Showing latest {summary.allCount} of {summary.totalCount ?? '200+'}
            </span>
          )}
        </div>

        <div
          className="flex items-center gap-1 rounded-xl border border-slate-900/15 bg-white/75 p-0.5"
          role="group"
          aria-label="Filter predictions"
        >
          {(
            [
              { key: 'all', label: 'All', count: summary.allCount },
              { key: 'pending', label: 'Pending', count: summary.pendingCount },
              { key: 'settled', label: 'Settled', count: summary.settledCount },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              aria-pressed={filter === item.key}
              className={`min-h-[40px] rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors tabular-nums-strict ${
                filter === item.key
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              {item.label} ({item.count})
            </button>
          ))}
        </div>
      </div>

      {/* Mini KPI Bar */}
      <div className="mb-3 grid grid-cols-3 gap-2 text-center font-mono tabular-nums-strict">
        <div className="rounded-xl border border-amber-600/35 bg-amber-100/80 px-2 py-2">
          <p className="text-lg font-bold text-amber-950">
            <CountUp value={summary.totalPoints} />
          </p>
          <p className="font-sans text-[10px] font-semibold text-amber-900">
            Total Points
          </p>
        </div>
        <div className="rounded-xl border border-emerald-600/35 bg-emerald-100/80 px-2 py-2">
          <p className="text-lg font-bold text-emerald-950">
            <CountUp value={summary.exactHits} />
          </p>
          <p className="font-sans text-[10px] font-semibold text-emerald-900">
            Exact (+10)
          </p>
        </div>
        <div className="rounded-xl border border-sky-600/35 bg-sky-100/80 px-2 py-2">
          <p className="text-lg font-bold text-sky-950">
            <CountUp value={summary.pendingCount} />
          </p>
          <p className="font-sans text-[10px] font-semibold text-sky-900">
            Pending
          </p>
        </div>
      </div>

      {predictionsQuery.isPending && !predictionsQuery.data ? (
        <div className="flex flex-col gap-2">
          <div className="h-14 animate-shimmer rounded-xl" />
          <div className="h-14 animate-shimmer rounded-xl" />
        </div>
      ) : predictionsQuery.isError && !predictionsQuery.data ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-600/40 bg-rose-100 p-4 text-center"
        >
          <AlertCircle
            className="mx-auto mb-1.5 h-5 w-5 text-rose-700"
            aria-hidden="true"
          />
          <p className="text-xs font-semibold text-rose-950">
            Could not load your predictions.
          </p>
          <button
            type="button"
            onClick={() => void predictionsQuery.refetch()}
            className="mt-2.5 inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : summary.visible.length === 0 ? (
        <p className="rounded-xl border border-slate-900/15 bg-white/70 px-4 py-6 text-center text-xs font-medium text-slate-700">
          {summary.allCount === 0
            ? 'No predictions yet — pick an upcoming over above!'
            : `No ${filter} predictions right now.`}
        </p>
      ) : (
        <ul className="flex max-h-[340px] flex-col gap-2 overflow-y-auto pr-0.5">
          {summary.visible.map((pred) => {
            const isUnplayedPastCycle =
              !pred.settled &&
              currentCycle !== null &&
              pred.cycle < currentCycle;
            const outcomeClass = isUnplayedPastCycle
              ? 'border-slate-400 bg-slate-200 text-slate-700'
              : !pred.settled
                ? 'border-sky-600/45 bg-sky-100 text-sky-950'
                : pred.points === 10
                  ? 'border-emerald-700/45 bg-emerald-100 text-emerald-950'
                  : pred.points === 3
                    ? 'border-blue-700/45 bg-blue-100 text-blue-950'
                    : 'border-rose-600/40 bg-rose-100 text-rose-950';

            return (
              <li
                key={pred.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-900/15 bg-white/85 px-3 py-2.5"
              >
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="rounded-lg border border-slate-900/15 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-950 tabular-nums-strict">
                    Inn {pred.innings} · Ov {pred.over}
                  </span>
                  {summary.showCycleBadge && (
                    <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-800 tabular-nums-strict">
                      C{pred.cycle}
                    </span>
                  )}
                  <span className="rounded-full bg-violet-100 px-2 py-0.5 font-mono text-[10px] font-bold text-violet-900 tabular-nums-strict">
                    Predicted: {pred.bucket}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-600">
                    <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                    {formatClockTime(pred.createdAt)}
                  </span>
                </div>

                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold tabular-nums-strict ${outcomeClass}`}
                >
                  {isUnplayedPastCycle ? (
                    'Unplayed'
                  ) : !pred.settled ? (
                    <>
                      <span
                        className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-700"
                        aria-hidden="true"
                      />
                      Pending
                    </>
                  ) : (
                    <>
                      Actual: {pred.actualRuns ?? 0} ({pred.actualBucket ?? '—'})
                      · {pred.points > 0 ? `+${pred.points}` : '0'} pts
                    </>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
