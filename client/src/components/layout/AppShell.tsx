import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import {
  BarChart3,
  LogIn,
  LogOut,
  MessageSquare,
  Radio,
  Search,
  Shield,
  Sparkles,
  Trophy,
  WifiOff,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../../context/useAuth';
import type { AppTab, ConnectionState } from '../../types/cricket';
import type { TopLevelRoute } from '../search/GlobalSearchModal';
import { ConnectionPill } from '../ui/ConnectionPill';
import { CricketBallBadge } from '../ui/CricketBallBadge';

export type ShellActiveRoute = TopLevelRoute | 'match';

interface AppShellProps {
  viewMode?: 'hub' | 'match';
  activeRoute: ShellActiveRoute;
  onNavigateRoute: (route: TopLevelRoute) => void;
  onOpenGlobalSearch: () => void;
  onGoHome?: () => void;
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  onPrefetchTab?: (tab: AppTab) => void;
  connectionState: ConnectionState;
  replayedCount: number;
  reconnectAttempt: number;
  onReconnect: () => void;
  sessionNotice: string | null;
  onDismissSessionNotice: () => void;
  isDesktop: boolean;
  chatRailOpen: boolean;
  onOpenChatRail: () => void;
  topContent?: ReactNode;
  rightRail?: ReactNode;
  matchTabsThemeClass?: string;
  children: ReactNode;
}

interface NavItem {
  id: AppTab;
  label: string;
  subLabel: string;
  icon: LucideIcon;
  activeClass: string;
  iconActiveClass: string;
}

const SITE_NAV_ITEMS: readonly { id: TopLevelRoute; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'players', label: 'Players' },
  { id: 'teams', label: 'Teams' },
  { id: 'series', label: 'Series' },
  { id: 'stats', label: 'Stats' },
  { id: 'leagues', label: 'Leagues' },
  { id: 'stadiums', label: 'Cricket Stadiums' },
];

function NavSparkleStar({ delay = '0s' }: { delay?: string }) {
  return (
    <svg
      viewBox="0 0 12 12"
      aria-hidden="true"
      style={{ animationDelay: delay }}
      className="kb-nav-sparkle-dot block h-2 w-2"
    >
      <path
        d="M6 0.5 L7.35 4.65 L11.5 6 L7.35 7.35 L6 11.5 L4.65 7.35 L0.5 6 L4.65 4.65 Z"
        fill="currentColor"
      />
    </svg>
  );
}

const ALL_TABS: NavItem[] = [
  {
    id: 'live',
    label: 'Live',
    subLabel: 'Ball-by-ball',
    icon: Radio,
    activeClass:
      'border-neon-emerald-bright/55 bg-neon-emerald/16 text-white shadow-[0_0_20px_rgba(16,185,129,0.18)]',
    iconActiveClass: 'text-neon-emerald-bright',
  },
  {
    id: 'scorecard',
    label: 'Scorecard',
    subLabel: 'Stats & charts',
    icon: BarChart3,
    activeClass:
      'border-neon-sky-bright/55 bg-neon-sky/16 text-white shadow-[0_0_20px_rgba(14,165,233,0.18)]',
    iconActiveClass: 'text-neon-sky-bright',
  },
  {
    id: 'predict',
    label: 'Predict',
    subLabel: 'Win points',
    icon: Trophy,
    activeClass:
      'border-neon-gold/55 bg-neon-amber/16 text-white shadow-[0_0_20px_rgba(245,158,11,0.18)]',
    iconActiveClass: 'text-neon-gold',
  },
  {
    id: 'chat',
    label: 'Chat',
    subLabel: 'Fan lounge',
    icon: MessageSquare,
    activeClass:
      'border-neon-emerald-bright/55 bg-neon-emerald/16 text-white shadow-[0_0_20px_rgba(16,185,129,0.18)]',
    iconActiveClass: 'text-neon-emerald-bright',
  },
  {
    id: 'ask',
    label: 'Ask AI',
    subLabel: 'Grounded Q&A',
    icon: Sparkles,
    activeClass:
      'border-neon-violet-bright/55 bg-neon-violet/18 text-white shadow-[0_0_20px_rgba(139,92,246,0.2)]',
    iconActiveClass: 'text-neon-violet-bright',
  },
];

export function AppShell({
  viewMode = 'match',
  activeRoute,
  onNavigateRoute,
  onOpenGlobalSearch,
  onGoHome,
  activeTab,
  onTabChange,
  onPrefetchTab,
  connectionState,
  replayedCount,
  reconnectAttempt,
  onReconnect,
  sessionNotice,
  onDismissSessionNotice,
  isDesktop,
  chatRailOpen,
  onOpenChatRail,
  topContent,
  rightRail,
  matchTabsThemeClass,
  children,
}: AppShellProps) {
  const { user, isAuthenticated, isAdmin, isBootstrapping, openAuthModal, logout } =
    useAuth();
  const tabRefs = useRef<Partial<Record<AppTab, HTMLButtonElement | null>>>({});
  const isHub = viewMode === 'hub';

  // Desktop docks Live Chat in the right rail, keeping the horizontal bar focused on 4 match tabs
  const visibleTabs = isDesktop
    ? ALL_TABS.filter((item) => item.id !== 'chat')
    : ALL_TABS;

  const currentTab: AppTab =
    isDesktop && activeTab === 'chat' ? 'live' : activeTab;

  const handleTabListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const idx = visibleTabs.findIndex((item) => item.id === currentTab);
    if (idx === -1) return;

    let nextIdx: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIdx = (idx + 1) % visibleTabs.length;
    } else if (event.key === 'ArrowLeft') {
      nextIdx = (idx - 1 + visibleTabs.length) % visibleTabs.length;
    } else if (event.key === 'Home') {
      nextIdx = 0;
    } else if (event.key === 'End') {
      nextIdx = visibleTabs.length - 1;
    }

    if (nextIdx === null) return;
    event.preventDefault();
    const nextTab = visibleTabs[nextIdx].id;
    onTabChange(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  const userInitial = user?.name?.trim().charAt(0).toUpperCase() || 'F';

  return (
    <div className="stadium-backdrop min-h-[100svh] overflow-x-clip text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-xl focus:bg-neon-sky focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-stadium-deep focus:shadow-lg"
      >
        Skip to content
      </a>

      {/* CREX-Style Sticky Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-stadium-border/80 bg-stadium-base/88 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center justify-between gap-2 px-3 sm:px-5">
          {/* Left: Brand + Desktop Site Navigation + Global Search Pill */}
          <div className="flex min-w-0 items-center gap-4 lg:gap-6">
            <button
              type="button"
              onClick={onGoHome ?? (() => onNavigateRoute('home'))}
              aria-label="Krikbuzz Live home"
              title="Home"
              className="group flex shrink-0 items-center gap-2.5 rounded-xl pr-1 text-left transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-sky-bright"
            >
              <CricketBallBadge
                size="sm"
                variant="tricolor"
                animated
                title="Krikbuzz Live — Red, White & Pink Ball Cricket"
              />
              <div className="flex items-center gap-2">
                <span className="font-display text-base font-bold tracking-tight text-white sm:text-lg">
                  Krikbuzz
                </span>
                <span className="rounded-md bg-neon-emerald/15 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-neon-emerald-bright ring-1 ring-neon-emerald/40">
                  LIVE
                </span>
              </div>
            </button>

            <nav
              aria-label="Primary site navigation"
              className="hidden items-center gap-1 xl:flex"
            >
              {SITE_NAV_ITEMS.map((item, idx) => {
                const isActive = activeRoute === item.id;
                const delay = `${(idx * 0.35).toFixed(2)}s`;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigateRoute(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`group relative inline-flex min-h-[40px] items-center rounded-lg px-2.5 text-sm whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-sky-bright lg:px-3 ${
                      isActive
                        ? 'bg-white/8 font-bold'
                        : 'font-semibold hover:bg-white/5'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-1 right-1 text-amber-200 transition-opacity duration-200 ${
                        isActive
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-90'
                      }`}
                    >
                      <NavSparkleStar delay={delay} />
                    </span>
                    <span
                      style={{ animationDelay: delay }}
                      className={`kb-nav-sparkle-text ${
                        isActive ? 'kb-nav-sparkle-text-active' : ''
                      }`}
                    >
                      {item.label}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute bottom-1 left-1 text-cyan-200 transition-opacity duration-200 ${
                        isActive
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-85'
                      }`}
                    >
                      <NavSparkleStar delay={`${(idx * 0.35 + 0.9).toFixed(2)}s`} />
                    </span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute right-2.5 bottom-0 left-2.5 h-0.5 rounded-full bg-neon-emerald-bright"
                      />
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={onOpenGlobalSearch}
                aria-label="Search matches, players, teams, or series"
                className="ml-2 inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/20 bg-stadium-deep/60 px-4 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-emerald-400/50 hover:bg-stadium-elevated/80 hover:text-white"
              >
                <Search className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />
                <span>Search</span>
                <kbd className="hidden rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-300 xl:inline">
                  Ctrl K
                </kbd>
              </button>
            </nav>
          </div>

          {/* Right: Mobile Search Icon, Match Utilities & Auth */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onOpenGlobalSearch}
              aria-label="Open global search"
              className="inline-flex h-10 w-10 min-h-[40px] min-w-[40px] items-center justify-center rounded-full border border-white/20 bg-stadium-deep/65 text-slate-200 transition-colors hover:border-emerald-400/50 hover:text-white xl:hidden"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>

            {!isHub && (
              <>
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

                {!chatRailOpen && (
                  <button
                    type="button"
                    onClick={onOpenChatRail}
                    onMouseEnter={() => onPrefetchTab?.('chat')}
                    onFocus={() => onPrefetchTab?.('chat')}
                    className="hidden min-h-[40px] items-center gap-1.5 rounded-lg border border-neon-emerald/40 bg-neon-emerald/12 px-3 text-xs font-semibold text-neon-emerald-bright transition-colors hover:bg-neon-emerald/22 lg:inline-flex"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Show Chat</span>
                  </button>
                )}
              </>
            )}

            {isBootstrapping ? (
              <span className="animate-shimmer h-8 w-16 rounded-lg" />
            ) : isAuthenticated && user ? (
              <div className="flex items-center gap-1.5">
                <div className="flex min-h-[40px] items-center gap-2 rounded-xl border border-stadium-border bg-stadium-deep/70 py-1 pr-2.5 pl-1.5">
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
                  <span className="hidden max-w-28 truncate text-xs font-medium text-slate-100 lg:inline">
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
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-lg border border-stadium-border bg-stadium-deep/60 px-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-neon-crimson/50 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden xl:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-neon-sky to-neon-emerald px-3.5 text-xs font-semibold text-stadium-deep shadow-sm transition-opacity hover:opacity-90"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile & Tablet Secondary Horizontal Nav Strip */}
        <nav
          aria-label="Mobile site navigation"
          className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-stadium-border/60 px-3 py-1.5 xl:hidden"
        >
          {SITE_NAV_ITEMS.map((item, idx) => {
            const isActive = activeRoute === item.id;
            const delay = `${(idx * 0.35).toFixed(2)}s`;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateRoute(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`group relative inline-flex min-h-[40px] shrink-0 items-center rounded-full border px-3.5 text-xs whitespace-nowrap transition-colors ${
                  isActive
                    ? 'border-neon-emerald-bright/60 bg-neon-emerald/16 font-bold'
                    : 'border-transparent bg-stadium-deep/55 font-semibold'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-0.5 right-1.5 text-amber-200 transition-opacity duration-200 ${
                    isActive
                      ? 'opacity-100'
                      : 'opacity-0 group-hover:opacity-90'
                  }`}
                >
                  <NavSparkleStar delay={delay} />
                </span>
                <span
                  style={{ animationDelay: delay }}
                  className={`kb-nav-sparkle-text ${
                    isActive ? 'kb-nav-sparkle-text-active' : ''
                  }`}
                >
                  {item.label}
                </span>
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-0.5 left-1.5 text-cyan-200 transition-opacity duration-200 ${
                    isActive
                      ? 'opacity-100'
                      : 'opacity-0 group-hover:opacity-85'
                  }`}
                >
                  <NavSparkleStar delay={`${(idx * 0.35 + 0.9).toFixed(2)}s`} />
                </span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Offline Banner */}
      {!isHub && connectionState === 'offline' && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-neon-crimson/40 bg-neon-crimson/14 px-3 py-2 sm:px-5"
        >
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 text-xs text-rose-100">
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
              className="inline-flex min-h-[40px] items-center rounded-md bg-neon-crimson/25 px-3 font-semibold text-white transition-colors hover:bg-neon-crimson/35"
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
          className="border-b border-neon-amber/35 bg-neon-amber/12 px-3 py-2 sm:px-5"
        >
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 text-xs text-amber-100">
            <span>{sessionNotice}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="inline-flex min-h-[40px] items-center rounded-md bg-neon-amber/25 px-3 font-semibold text-neon-gold transition-colors hover:bg-neon-amber/35"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={onDismissSessionNotice}
                aria-label="Dismiss session notice"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded text-amber-200 transition-colors hover:bg-neon-amber/20"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {isHub ? (
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1600px] px-3 py-5 sm:px-5 lg:py-7 focus:outline-none"
        >
          {children}
        </main>
      ) : (
        /* Wide Two-Column Workspace: Match Center + YouTube Live–Style Right Chat Rail */
        <div className="mx-auto flex w-full max-w-[1600px] items-start gap-4 px-3 py-4 sm:px-5 lg:gap-5">
          <main
            id="main-content"
            tabIndex={-1}
            className="flex min-w-0 flex-1 flex-col gap-4 pb-6 focus:outline-none"
          >
            {topContent}

            {/* Horizontal Segmented Pill Navigation Bar directly below the Scoreboard */}
            <div
              role="tablist"
              aria-label="Match center sections"
              onKeyDown={handleTabListKeyDown}
              className={`${matchTabsThemeClass ?? 'glass-card'} no-scrollbar flex items-center gap-1.5 overflow-x-auto rounded-2xl p-1.5`}
            >
              {visibleTabs.map((item) => {
                const Icon = item.icon;
                const isActive = currentTab === item.id;
                const useLightTabs = Boolean(matchTabsThemeClass);
                const lightActiveClass =
                  item.id === 'live'
                    ? 'border-emerald-700 bg-white text-emerald-950 shadow-sm'
                    : item.id === 'scorecard'
                      ? 'border-blue-700 bg-white text-blue-950 shadow-sm'
                      : item.id === 'predict'
                        ? 'border-amber-700 bg-white text-amber-950 shadow-sm'
                        : item.id === 'chat'
                          ? 'border-emerald-700 bg-white text-emerald-950 shadow-sm'
                          : 'border-violet-700 bg-white text-violet-950 shadow-sm';
                const lightIconActiveClass =
                  item.id === 'live'
                    ? 'text-emerald-700'
                    : item.id === 'scorecard'
                      ? 'text-blue-700'
                      : item.id === 'predict'
                        ? 'text-amber-700'
                        : item.id === 'chat'
                          ? 'text-emerald-700'
                          : 'text-violet-700';
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      tabRefs.current[item.id] = el;
                    }}
                    id={`tab-${item.id}`}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-controls={`tabpanel-${item.id}`}
                    tabIndex={isActive ? 0 : -1}
                    onClick={() => onTabChange(item.id)}
                    onMouseEnter={() => onPrefetchTab?.(item.id)}
                    onFocus={() => onPrefetchTab?.(item.id)}
                    className={`inline-flex min-h-[42px] shrink-0 flex-1 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 sm:px-3.5 sm:text-sm ${
                      useLightTabs
                        ? isActive
                          ? lightActiveClass
                          : 'border-transparent text-slate-800 hover:bg-white/60 hover:text-slate-950'
                        : isActive
                          ? item.activeClass
                          : 'border-transparent text-slate-300 hover:bg-stadium-elevated/70 hover:text-white'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        useLightTabs
                          ? isActive
                            ? lightIconActiveClass
                            : 'text-slate-700'
                          : isActive
                            ? item.iconActiveClass
                            : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                    <span
                      className={`hidden text-[11px] font-medium xl:inline ${
                        useLightTabs ? 'text-slate-600' : 'text-slate-400'
                      }`}
                    >
                      {item.subLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              id={`tabpanel-${currentTab}`}
              role="tabpanel"
              aria-labelledby={`tab-${currentTab}`}
              className="min-w-0"
            >
              {children}
            </div>
          </main>

          {rightRail && (
            <aside
              aria-label="Live chat rail"
              className="sticky top-[4.75rem] hidden h-[calc(100vh-5.75rem)] w-[360px] shrink-0 lg:flex xl:w-[390px]"
            >
              <div className="h-full min-h-0 w-full">{rightRail}</div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
