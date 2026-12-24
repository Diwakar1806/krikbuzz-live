import type { ReactNode } from 'react';
import {
  BarChart3,
  LogIn,
  LogOut,
  MessageSquare,
  Radio,
  Shield,
  Sparkles,
  Trophy,
  WifiOff,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import type { AppTab, ConnectionState, MatchSummary } from '../../types/cricket';
import { ConnectionPill } from '../ui/ConnectionPill';
import { CricketBallBadge } from '../ui/CricketBallBadge';

interface AppShellProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onPrefetchTab?: (tab: AppTab) => void;
  connectionState: ConnectionState;
  replayedCount: number;
  reconnectAttempt: number;
  onReconnect: () => void;
  match: MatchSummary | null;
  lastSeq: number;
  sessionNotice: string | null;
  onDismissSessionNotice: () => void;
  children: ReactNode;
}

interface NavItem {
  id: AppTab;
  label: string;
  mobileLabel: string;
  subLabel: string;
  icon: LucideIcon;
  activeColor: string;
  activeBg: string;
  activeBar: string;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'live',
    label: 'Live',
    mobileLabel: 'Live',
    subLabel: 'Ball-by-ball',
    icon: Radio,
    activeColor: 'text-neon-emerald-bright',
    activeBg: 'bg-neon-emerald/14 ring-1 ring-neon-emerald/35 shadow-[0_0_24px_rgba(16,185,129,0.16)]',
    activeBar: 'bg-neon-emerald-bright',
  },
  {
    id: 'scorecard',
    label: 'Scorecard',
    mobileLabel: 'Stats',
    subLabel: 'Stats & charts',
    icon: BarChart3,
    activeColor: 'text-neon-sky-bright',
    activeBg: 'bg-neon-sky/14 ring-1 ring-neon-sky/35 shadow-[0_0_24px_rgba(14,165,233,0.16)]',
    activeBar: 'bg-neon-sky-bright',
  },
  {
    id: 'predict',
    label: 'Predict',
    mobileLabel: 'Predict',
    subLabel: 'Win points',
    icon: Trophy,
    activeColor: 'text-neon-gold',
    activeBg: 'bg-neon-amber/14 ring-1 ring-neon-amber/35 shadow-[0_0_24px_rgba(245,158,11,0.16)]',
    activeBar: 'bg-neon-gold',
  },
  {
    id: 'chat',
    label: 'Chat',
    mobileLabel: 'Chat',
    subLabel: 'Fan lounge',
    icon: MessageSquare,
    activeColor: 'text-neon-emerald-bright',
    activeBg: 'bg-neon-emerald/14 ring-1 ring-neon-emerald/35 shadow-[0_0_24px_rgba(16,185,129,0.16)]',
    activeBar: 'bg-neon-emerald-bright',
  },
  {
    id: 'ask',
    label: 'Ask AI',
    mobileLabel: 'Ask AI',
    subLabel: 'Grounded Q&A',
    icon: Sparkles,
    activeColor: 'text-neon-violet-bright',
    activeBg: 'bg-neon-violet/14 ring-1 ring-neon-violet/35 shadow-[0_0_24px_rgba(139,92,246,0.18)]',
    activeBar: 'bg-neon-violet-bright',
  },
];

export function AppShell({
  activeTab,
  onTabChange,
  onPrefetchTab,
  connectionState,
  replayedCount,
  reconnectAttempt,
  onReconnect,
  match,
  lastSeq,
  sessionNotice,
  onDismissSessionNotice,
  children,
}: AppShellProps) {
  const { user, isAuthenticated, isAdmin, isBootstrapping, openAuthModal, logout } =
    useAuth();

  const statusText =
    match?.status === 'completed'
      ? 'Completed'
      : match?.status === 'innings_break'
        ? 'Innings Break'
        : match
          ? 'Live'
          : 'Loading';

  const statusDot =
    match?.status === 'completed'
      ? 'bg-neon-gold'
      : match?.status === 'innings_break'
        ? 'bg-neon-violet-bright'
        : 'bg-neon-emerald-bright';

  const userInitial = user?.name?.trim().charAt(0).toUpperCase() || 'F';

  return (
    <div className="stadium-backdrop min-h-[100svh] overflow-x-clip text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-xl focus:bg-neon-sky focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-stadium-deep focus:shadow-lg"
      >
        Skip to match content
      </a>

      {/* Sticky Top Utility Bar */}
      <header className="sticky top-0 z-40 border-b border-stadium-border/80 bg-stadium-base/85 backdrop-blur-md">
        <div className="flex h-16 w-full items-center justify-between gap-2 px-3 sm:px-5 lg:px-6">
          <div className="group flex min-w-0 items-center gap-2.5">
            <CricketBallBadge
              size="sm"
              variant="tricolor"
              animated
              title="Krikbuzz Live — Red, White & Pink Ball Cricket"
            />
            <div className="flex min-w-0 items-center gap-2">
              <span className="font-display text-base font-bold tracking-tight text-white sm:text-lg">
                Krikbuzz
              </span>
              <span className="rounded-md bg-neon-emerald/15 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-neon-emerald-bright ring-1 ring-neon-emerald/40">
                LIVE
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="sm:hidden">
              <ConnectionPill
                state={connectionState}
                replayedCount={replayedCount}
                reconnectAttempt={reconnectAttempt}
                onReconnect={onReconnect}
                compact
              />
            </div>
            <div className="hidden sm:block">
              <ConnectionPill
                state={connectionState}
                replayedCount={replayedCount}
                reconnectAttempt={reconnectAttempt}
                onReconnect={onReconnect}
              />
            </div>

            {isBootstrapping ? (
              <span className="animate-shimmer h-8 w-16 rounded-lg" />
            ) : isAuthenticated && user ? (
              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-2 rounded-xl border border-stadium-border bg-stadium-deep/70 py-1 pr-2 pl-1">
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-display text-xs font-bold text-stadium-deep ${
                      isAdmin
                        ? 'bg-gradient-to-br from-neon-amber to-neon-gold'
                        : 'bg-gradient-to-br from-neon-sky-bright to-neon-emerald-bright'
                    }`}
                    aria-hidden="true"
                  >
                    {userInitial}
                  </span>
                  <span className="hidden max-w-28 truncate text-xs font-medium text-slate-100 md:inline">
                    {user.name}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                      isAdmin
                        ? 'bg-neon-amber/20 text-neon-gold'
                        : 'bg-neon-sky/15 text-neon-sky-bright'
                    }`}
                  >
                    {isAdmin && (
                      <Shield className="h-2.5 w-2.5" aria-hidden="true" />
                    )}
                    {isAdmin ? 'ADMIN' : 'FAN'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={logout}
                  aria-label="Sign out"
                  title="Sign out"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stadium-border bg-stadium-deep/60 px-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-neon-crimson/50 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-r from-neon-sky to-neon-emerald px-3 text-xs font-semibold text-stadium-deep shadow-sm transition-opacity hover:opacity-90"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Offline Banner */}
      {connectionState === 'offline' && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-neon-crimson/40 bg-neon-crimson/14 px-3 py-2 sm:px-5 lg:px-6"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs text-rose-100">
            <span className="inline-flex items-center gap-2">
              <WifiOff
                className="h-3.5 w-3.5 shrink-0 text-neon-crimson"
                aria-hidden="true"
              />
              <span>
                Offline — showing cached match data. Reconnecting automatically
                when online.
              </span>
            </span>
            <button
              type="button"
              onClick={onReconnect}
              className="rounded-md bg-neon-crimson/25 px-2.5 py-1 font-semibold text-white transition-colors hover:bg-neon-crimson/35"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Dismissible Session Notice Strip */}
      {sessionNotice && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-neon-amber/35 bg-neon-amber/12 px-3 py-2 sm:px-5 lg:px-6"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs text-amber-100">
            <span>{sessionNotice}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="rounded-md bg-neon-amber/25 px-2.5 py-1 font-semibold text-neon-gold transition-colors hover:bg-neon-amber/35"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={onDismissSessionNotice}
                aria-label="Dismiss session notice"
                className="rounded p-1 text-amber-200 transition-colors hover:bg-neon-amber/20"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Body Grid: Desktop Left Side Rail + Main Content */}
      <div className="flex w-full">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] shrink-0 border-r border-stadium-border/70 bg-stadium-deep/35 p-3 lg:flex lg:w-60 lg:flex-col lg:justify-between xl:w-64">
          <nav aria-label="Primary navigation" className="flex flex-col gap-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  onMouseEnter={() => onPrefetchTab?.(item.id)}
                  onFocus={() => onPrefetchTab?.(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-sky-bright ${
                    isActive
                      ? item.activeBg
                      : 'text-slate-300 hover:bg-stadium-elevated/70 hover:text-white'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className={`absolute top-2 bottom-2 left-0 w-1 rounded-r-full ${item.activeBar}`}
                    />
                  )}
                  <span
                    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                      isActive
                        ? `bg-stadium-deep/70 ${item.activeColor}`
                        : 'bg-stadium-elevated/70 text-slate-400 group-hover:text-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block text-sm font-semibold ${
                        isActive ? 'text-white' : 'text-slate-200'
                      }`}
                    >
                      {item.label}
                    </span>
                    <span className="block text-[11px] text-slate-400">
                      {item.subLabel}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Compact Stream Telemetry Card */}
          <div className="rounded-xl border border-stadium-border bg-stadium-card/70 p-3 font-mono text-[11px] text-slate-400 tabular-nums-strict">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-sans text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Stream Telemetry
              </span>
              <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-slate-200">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${statusDot}`}
                  aria-hidden="true"
                />
                {statusText}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span>Match ID</span>
                <span className="text-slate-200">{match?.id ?? 'demo'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Cycle</span>
                <span className="text-neon-sky-bright">
                  #{match?.cycle ?? '—'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Cursor</span>
                <span className="text-neon-emerald-bright">#{lastSeq}</span>
              </div>
            </div>
            <p className="mt-2.5 border-t border-stadium-border/70 pt-2 text-center font-sans text-[10px] text-slate-500">
              Replay WS · Grounded AI
            </p>
          </div>
        </aside>

        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 focus:outline-none">
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-3 pt-4 pb-24 sm:px-5 lg:px-6 lg:pb-8">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Floating Bottom Navigation Dock */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-stadium-border/80 bg-stadium-base/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="grid grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                onMouseEnter={() => onPrefetchTab?.(item.id)}
                onFocus={() => onPrefetchTab?.(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-sky-bright focus-visible:ring-inset ${
                  isActive ? item.activeColor : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className={`absolute top-0 h-0.5 w-10 rounded-full ${item.activeBar}`}
                  />
                )}
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="text-[11px] font-semibold leading-none">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
