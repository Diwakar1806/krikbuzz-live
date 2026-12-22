import { AlertCircle, Crown, RefreshCw, Trophy } from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import { useLeaderboardQuery } from '../../hooks/useCricketQueries';
import { getOrdinal } from '../../lib/format';
import type { LeaderboardEntry } from '../../types/cricket';
import { CountUp } from '../ui/CountUp';

interface LeaderboardPanelProps {
  matchId: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || 'F';
}

function PodiumCard({
  entry,
  isMe,
  orderClass = '',
}: {
  entry: LeaderboardEntry;
  isMe: boolean;
  orderClass?: string;
}) {
  // Visual tier derives strictly from competition rank, never array position
  const rankTier =
    entry.rank === 1 || entry.rank === 2 || entry.rank === 3
      ? entry.rank
      : null;

  const toneClass =
    rankTier === 1
      ? 'border-neon-gold/60 bg-gradient-to-b from-neon-amber/22 to-stadium-deep/90 shadow-[0_0_26px_rgba(251,191,36,0.2)]'
      : rankTier === 2
        ? 'border-neon-sky/45 bg-gradient-to-b from-neon-sky/16 to-stadium-deep/90'
        : rankTier === 3
          ? 'border-amber-600/45 bg-gradient-to-b from-orange-500/14 to-stadium-deep/90'
          : 'border-stadium-border bg-stadium-deep/75';

  const avatarGradient =
    rankTier === 1
      ? 'from-neon-gold to-neon-amber'
      : rankTier === 2
        ? 'from-sky-200 to-neon-sky'
        : rankTier === 3
          ? 'from-amber-400 to-orange-600'
          : 'from-slate-500 to-slate-600';

  const badgeColor =
    rankTier === 1
      ? 'text-neon-gold'
      : rankTier === 2
        ? 'text-neon-sky-bright'
        : rankTier === 3
          ? 'text-amber-400'
          : 'text-slate-300';

  return (
    <div
      className={`flex flex-row items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 text-left sm:flex-col sm:items-center sm:justify-start sm:gap-0 sm:px-3 sm:text-center ${orderClass} ${toneClass}`}
    >
      <div className="flex min-w-0 items-center gap-2.5 sm:flex-col sm:gap-0">
        <div className="flex shrink-0 items-center gap-1 font-mono text-[11px] font-bold sm:mb-1.5">
          {rankTier === 1 && (
            <Crown className="h-3.5 w-3.5 text-neon-gold" aria-hidden="true" />
          )}
          <span className={badgeColor}>{getOrdinal(entry.rank)}</span>
        </div>

        <span
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-display text-xs font-bold text-stadium-deep shadow-md sm:h-10 sm:w-10 ${avatarGradient}`}
        >
          {getInitials(entry.name)}
        </span>

        <p className="flex min-w-0 items-center gap-1 text-xs font-bold text-white sm:mt-2 sm:max-w-full sm:justify-center">
          <span className="truncate">{entry.name}</span>
          {isMe && (
            <span className="shrink-0 rounded bg-neon-sky/25 px-1 py-0.5 text-[9px] font-bold text-neon-sky-bright">
              You
            </span>
          )}
        </p>
      </div>

      <div className="shrink-0 text-right sm:text-center">
        <p className="font-display text-lg font-bold text-white tabular-nums-strict sm:mt-1">
          <CountUp value={entry.points} />
          <span className="ml-0.5 font-mono text-[10px] font-normal text-slate-400">
            pts
          </span>
        </p>

        <p className="font-mono text-[10px] text-slate-400 tabular-nums-strict">
          {entry.exactHits} exact
        </p>
      </div>
    </div>
  );
}

export function LeaderboardPanel({ matchId }: LeaderboardPanelProps) {
  const { user, isAuthenticated } = useAuth();
  const leaderboardQuery = useLeaderboardQuery(matchId);
  const entries = leaderboardQuery.data ?? [];

  // Visual podium takes top 3 entries; remaining entries populate the scrollable ranked list
  const podiumEntries = entries.slice(0, 3);
  const listEntries = entries.slice(3);
  // Center-elevate sole 1st place between the other two cards; keep tied 1st-place cards level
  const useBroadcastOrder =
    podiumEntries.length === 3 &&
    podiumEntries.filter((e) => e.rank === 1).length === 1;
  const soleFirstUserId = useBroadcastOrder
    ? podiumEntries.find((e) => e.rank === 1)?.userId ?? null
    : null;
  const myEntry = user
    ? entries.find((entry) => entry.userId === user.id) ?? null
    : null;

  return (
    <section
      aria-label="Live fan leaderboard"
      className="glass-card flex flex-col gap-3 rounded-2xl p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="h-4.5 w-4.5 text-neon-gold" aria-hidden="true" />
          <h3 className="font-display text-base font-bold text-white">
            Leaderboard
          </h3>
          <span className="rounded-full border border-stadium-border bg-stadium-deep/70 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-300">
            All cycles
          </span>
        </div>

        <button
          type="button"
          onClick={() => void leaderboardQuery.refetch()}
          aria-label="Refresh leaderboard"
          title="Refresh leaderboard"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-stadium-border bg-stadium-deep/60 text-slate-300 transition-colors hover:border-neon-amber/50 hover:text-white"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${leaderboardQuery.isFetching ? 'animate-spin text-neon-gold' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Your Standing Summary Bar */}
      {isAuthenticated && (
        <div className="rounded-xl border border-neon-sky/35 bg-neon-sky/12 px-3 py-2 text-xs">
          {myEntry ? (
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono tabular-nums-strict">
              <span className="font-sans font-semibold text-sky-100">
                Your Rank:{' '}
                <strong className="font-mono text-neon-sky-bright">
                  #{myEntry.rank}
                </strong>
              </span>
              <span className="text-slate-200">
                <strong className="text-white">{myEntry.points} pts</strong> ·{' '}
                {myEntry.exactHits} exact
              </span>
            </div>
          ) : (
            <p className="text-sky-100/90">
              Settle your first over prediction to join the rankings.
            </p>
          )}
        </div>
      )}

      {leaderboardQuery.isPending && !leaderboardQuery.data ? (
        <div className="flex flex-col gap-2.5">
          <div className="grid grid-cols-3 gap-2">
            <div className="h-32 animate-shimmer rounded-2xl" />
            <div className="h-36 animate-shimmer rounded-2xl" />
            <div className="h-32 animate-shimmer rounded-2xl" />
          </div>
          <div className="h-10 animate-shimmer rounded-xl" />
          <div className="h-10 animate-shimmer rounded-xl" />
        </div>
      ) : leaderboardQuery.isError && !leaderboardQuery.data ? (
        <div
          role="alert"
          className="rounded-xl border border-neon-crimson/40 bg-neon-crimson/10 p-5 text-center"
        >
          <AlertCircle
            className="mx-auto mb-1.5 h-5 w-5 text-neon-crimson"
            aria-hidden="true"
          />
          <p className="text-xs text-rose-100">
            Could not load leaderboard rankings.
          </p>
          <button
            type="button"
            onClick={() => void leaderboardQuery.refetch()}
            className="mt-3 inline-flex items-center gap-1 rounded-lg bg-neon-crimson/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-neon-crimson/30"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-xl border border-stadium-border bg-stadium-deep/45 px-4 py-10 text-center">
          <Trophy
            className="mx-auto mb-2 h-6 w-6 text-slate-500"
            aria-hidden="true"
          />
          <p className="text-xs font-medium text-slate-300">
            No rankings yet — place a pick and wait for the over to finish!
          </p>
        </div>
      ) : (
        <>
          {/* Top 3 Podium Cards */}
          <div
            className={`grid gap-2.5 sm:pt-3 ${
              podiumEntries.length === 1
                ? 'grid-cols-1'
                : podiumEntries.length === 2
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : 'grid-cols-1 sm:grid-cols-3'
            }`}
          >
            {podiumEntries.map((entry) => {
              let orderClass = '';
              if (useBroadcastOrder) {
                if (entry.userId === soleFirstUserId) {
                  orderClass = 'sm:order-2 sm:-mt-3';
                } else {
                  const nonFirstOrder = podiumEntries
                    .filter((e) => e.userId !== soleFirstUserId)
                    .indexOf(entry);
                  orderClass = nonFirstOrder === 0 ? 'sm:order-1' : 'sm:order-3';
                }
              }
              return (
                <PodiumCard
                  key={entry.userId}
                  entry={entry}
                  orderClass={orderClass}
                  isMe={Boolean(user && entry.userId === user.id)}
                />
              );
            })}
          </div>

          {/* Remaining Ranked List */}
          {listEntries.length > 0 && (
            <div className="max-h-[420px] overflow-x-auto overflow-y-auto rounded-xl border border-stadium-border/80 bg-stadium-deep/50">
              <table className="w-full min-w-[280px] border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-stadium-deep/95 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  <tr className="border-b border-stadium-border/80">
                    <th className="px-3 py-2">#</th>
                    <th className="px-2 py-2">Fan</th>
                    <th className="px-2 py-2 text-right">Exact</th>
                    <th className="px-2 py-2 text-right">Picks</th>
                    <th className="px-3 py-2 text-right">Pts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stadium-border/50">
                  {listEntries.map((entry) => {
                    const isMe = Boolean(user && entry.userId === user.id);
                    return (
                      <tr
                        key={entry.userId}
                        className={
                          isMe
                            ? 'border-l-2 border-l-neon-sky-bright bg-neon-sky/10'
                            : 'hover:bg-stadium-elevated/30'
                        }
                      >
                        <td className="px-3 py-2.5 font-mono text-[11px] text-slate-400 tabular-nums-strict">
                          {getOrdinal(entry.rank)}
                        </td>
                        <td className="px-2 py-2.5">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-100">
                            <span className="max-w-28 truncate">
                              {entry.name}
                            </span>
                            {isMe && (
                              <span className="rounded bg-neon-sky/25 px-1.5 py-0.5 text-[9px] font-bold text-neon-sky-bright">
                                You
                              </span>
                            )}
                          </span>
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono text-neon-emerald-bright tabular-nums-strict">
                          {entry.exactHits}
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono text-slate-400 tabular-nums-strict">
                          {entry.totalPredictions}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-neon-gold tabular-nums-strict">
                          {entry.points}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
