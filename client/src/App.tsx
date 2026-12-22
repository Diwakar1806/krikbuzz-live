import {
  LogIn,
  LogOut,
  Play,
  RefreshCw,
  Shield,
  Sparkles,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { useSimulateBallMutation } from './hooks/useCricketQueries';
import { useMatchSocket } from './hooks/useMatchSocket';
import { DEFAULT_MATCH_ID } from './lib/env';
import {
  formatClockTime,
  formatRunRate,
  getBallVisualMeta,
} from './lib/format';
import type { ConnectionState } from './types/cricket';

const CONNECTION_PILL: Record<
  ConnectionState,
  { label: string; className: string; dotClass: string }
> = {
  connecting: {
    label: 'Connecting',
    className: 'bg-slate-700/40 text-slate-200 ring-1 ring-slate-500/40',
    dotClass: 'bg-slate-300',
  },
  replaying: {
    label: 'Replaying',
    className: 'bg-neon-sky/15 text-neon-sky-bright ring-1 ring-neon-sky/40',
    dotClass: 'bg-neon-sky-bright animate-pulse',
  },
  live: {
    label: 'Live',
    className:
      'bg-neon-emerald/15 text-neon-emerald-bright ring-1 ring-neon-emerald/40',
    dotClass: 'bg-neon-emerald-bright',
  },
  reconnecting: {
    label: 'Reconnecting',
    className: 'bg-neon-amber/15 text-neon-gold ring-1 ring-neon-amber/40',
    dotClass: 'bg-neon-gold animate-pulse',
  },
  offline: {
    label: 'Offline',
    className:
      'bg-neon-crimson/15 text-neon-crimson ring-1 ring-neon-crimson/40',
    dotClass: 'bg-neon-crimson',
  },
};

export default function App() {
  const {
    user,
    isAuthenticated,
    isAdmin,
    isBootstrapping,
    sessionNotice,
    openAuthModal,
    logout,
    clearSessionNotice,
  } = useAuth();

  const {
    connectionState,
    match,
    balls,
    lastSeq,
    replayedCount,
    lastEventAt,
    manualReconnect,
  } = useMatchSocket(DEFAULT_MATCH_ID);

  const simulateMutation = useSimulateBallMutation(DEFAULT_MATCH_ID);

  const pill = CONNECTION_PILL[connectionState];
  const activeInnings = match
    ? match.innings[Math.max(0, match.currentInnings - 1)]
    : null;
  const recentBalls = balls.slice(-8).reverse();

  return (
    <main className="stadium-backdrop min-h-[100svh] px-4 py-6 text-slate-100 sm:px-6">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <header className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 shadow-xl">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-neon-sky to-neon-emerald font-display text-sm font-bold text-stadium-deep">
              KB
            </span>
            <div>
              <h1 className="font-display text-base font-bold text-white sm:text-lg">
                Krikbuzz Live
              </h1>
              <p className="text-[11px] text-slate-400">
                Auth &amp; Live WS Smoke Console
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${pill.className}`}
              aria-live="polite"
            >
              <span className="relative flex h-2 w-2" aria-hidden="true">
                {connectionState === 'live' && (
                  <span className="animate-live-pulse absolute inline-flex h-full w-full rounded-full bg-neon-emerald-bright" />
                )}
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${pill.dotClass}`}
                />
              </span>
              {connectionState === 'offline' ? (
                <WifiOff className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Wifi className="h-3 w-3" aria-hidden="true" />
              )}
              {pill.label}
            </span>

            <button
              type="button"
              onClick={manualReconnect}
              aria-label="Reconnect live stream"
              title="Reconnect"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stadium-border bg-stadium-deep/60 text-slate-300 transition-colors hover:border-neon-sky/50 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {isBootstrapping ? (
              <span className="animate-shimmer h-8 w-20 rounded-lg" />
            ) : isAuthenticated && user ? (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-stadium-border bg-stadium-deep/70 px-2.5 py-1.5 text-xs text-slate-200">
                  {isAdmin && (
                    <Shield
                      className="h-3.5 w-3.5 text-neon-gold"
                      aria-hidden="true"
                    />
                  )}
                  <span className="max-w-28 truncate font-medium">
                    {user.name}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      isAdmin
                        ? 'bg-neon-amber/20 text-neon-gold'
                        : 'bg-neon-sky/15 text-neon-sky-bright'
                    }`}
                  >
                    {user.role}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-1 rounded-lg border border-stadium-border bg-stadium-deep/60 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-neon-crimson/50 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-neon-sky to-neon-emerald px-3 py-1.5 text-xs font-semibold text-stadium-deep transition-opacity hover:opacity-90"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </header>

        {sessionNotice && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-xl border border-neon-amber/40 bg-neon-amber/12 px-4 py-2.5 text-xs font-medium text-amber-100"
          >
            <span>{sessionNotice}</span>
            <button
              type="button"
              onClick={clearSessionNotice}
              aria-label="Dismiss session notice"
              className="rounded p-0.5 text-amber-200 hover:bg-neon-amber/20"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        <section
          aria-label="Live match summary"
          className="glass-card rounded-2xl p-5"
        >
          {!match || !activeInnings ? (
            <div className="h-24 animate-shimmer rounded-xl" />
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium tracking-wide text-neon-sky-bright uppercase">
                    {match.format} • Cycle {match.cycle} • {match.status}
                  </p>
                  <h2 className="mt-0.5 font-display text-xl font-bold text-white">
                    {match.title}
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    {activeInnings.battingTeam} batting • {match.striker}* &amp;{' '}
                    {match.nonStriker} vs {match.bowler}
                  </p>
                </div>

                <div className="text-right">
                  <p
                    className="tabular-nums-strict font-mono text-3xl font-bold text-neon-emerald-bright"
                    aria-live="polite"
                  >
                    {activeInnings.runs}/{activeInnings.wickets}
                  </p>
                  <p className="tabular-nums-strict font-mono text-xs text-slate-300">
                    {activeInnings.overs} ov • RR{' '}
                    {formatRunRate(activeInnings.runRate)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stadium-border pt-3 font-mono text-[11px] text-slate-400 tabular-nums-strict">
                <div className="flex flex-wrap items-center gap-3">
                  <span>lastSeq: {lastSeq}</span>
                  <span>replayed: {replayedCount}</span>
                  <span>
                    lastEvent:{' '}
                    {lastEventAt ? formatClockTime(lastEventAt) : '—'}
                  </span>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => simulateMutation.mutate()}
                    disabled={simulateMutation.isPending}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-neon-amber/40 bg-neon-amber/15 px-3 py-1.5 font-sans text-xs font-semibold text-neon-gold transition-colors hover:bg-neon-amber/25 disabled:opacity-60"
                  >
                    <Play className="h-3 w-3" aria-hidden="true" />
                    <span>
                      {simulateMutation.isPending
                        ? 'Bowling…'
                        : 'Test Bowl Next Ball'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        <section
          aria-label="Recent deliveries stream"
          className="glass-card rounded-2xl p-5"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-wide text-slate-300 uppercase">
              Latest 8 Deliveries
            </h2>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums-strict">
              {balls.length} buffered
            </span>
          </div>

          {recentBalls.length === 0 ? (
            <p className="rounded-xl border border-stadium-border bg-stadium-deep/50 px-4 py-6 text-center text-xs text-slate-400">
              Waiting for deliveries from the live stream…
            </p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {recentBalls.map((ball) => {
                const meta = getBallVisualMeta(ball);
                return (
                  <li
                    key={ball.seq}
                    className="flex items-start gap-3 rounded-xl border border-stadium-border bg-stadium-deep/55 p-3"
                  >
                    <span
                      className={`inline-flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full px-1.5 font-mono text-xs tabular-nums-strict ${meta.badgeClass} ${meta.ringClass}`}
                    >
                      {meta.shortLabel}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-100">
                          <span className="tabular-nums-strict font-mono text-neon-sky-bright">
                            {ball.overLabel}
                          </span>{' '}
                          • {ball.bowler} to {ball.batter}
                        </p>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] text-slate-500 tabular-nums-strict">
                            #{ball.seq}
                          </span>
                          {ball.commentarySource && (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                ball.commentarySource === 'groq'
                                  ? 'bg-neon-violet/20 text-neon-violet-bright ring-1 ring-neon-violet/35'
                                  : 'bg-stadium-elevated text-slate-400 ring-1 ring-stadium-border'
                              }`}
                            >
                              {ball.commentarySource === 'groq' && (
                                <Sparkles
                                  className="h-2.5 w-2.5"
                                  aria-hidden="true"
                                />
                              )}
                              {ball.commentarySource === 'groq'
                                ? 'Groq AI'
                                : 'Local'}
                            </span>
                          )}
                        </div>
                      </div>
                      {ball.commentary ? (
                        <p className="mt-1 text-xs leading-relaxed text-slate-300">
                          {ball.commentary}
                        </p>
                      ) : (
                        <div className="mt-1.5 h-3 w-3/4 animate-shimmer rounded" />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
