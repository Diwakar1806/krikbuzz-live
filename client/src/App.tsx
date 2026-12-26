import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { ArrowLeft } from 'lucide-react';
import { AppShell } from './components/layout/AppShell';
import { LiveFeedSection } from './components/live/LiveFeedSection';
import { LeaguePointsModal } from './components/matches/LeaguePointsModal';
import { MatchListPage } from './components/matches/MatchListPage';
import { AdminControlBar } from './components/scoreboard/AdminControlBar';
import {
  HighlightBanner,
  type BannerEvent,
} from './components/scoreboard/HighlightBanner';
import { ScoreboardHeader } from './components/scoreboard/ScoreboardHeader';
import {
  GlobalSearchModal,
  type TopLevelRoute,
} from './components/search/GlobalSearchModal';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { TabSkeleton } from './components/ui/TabSkeleton';
import { useAuth } from './context/useAuth';
import { UPCOMING_MATCHES, type LeagueInfo } from './data/cricketHubData';
import { useMatchesQuery } from './hooks/useCricketQueries';
import { useMatchSocket, type LiveBall } from './hooks/useMatchSocket';
import { getDismissalShort } from './lib/format';
import {
  LazyAskSection,
  LazyChatSection,
  LazyPredictSection,
  LazyScorecardSection,
  preloadTab,
} from './lib/lazyTabs';
import { unlockSixAudio } from './lib/sixSound';
import { getBroadcastTheme } from './utils/broadcastTheme';
import type {
  AppTab,
  MatchSummary,
  WsMatchResetMessage,
  WsOverScoredMessage,
} from './types/cricket';

const INTRO_SEEN_KEY = 'krikbuzz_intro_seen';

const LazyPlayersPage = lazy(() =>
  import('./components/hub/PlayersPage').then((m) => ({
    default: m.PlayersPage,
  }))
);
const LazyTeamsPage = lazy(() =>
  import('./components/hub/TeamsPage').then((m) => ({ default: m.TeamsPage }))
);
const LazySeriesPage = lazy(() =>
  import('./components/hub/SeriesPage').then((m) => ({
    default: m.SeriesPage,
  }))
);
const LazyStatsPage = lazy(() =>
  import('./components/hub/StatsPage').then((m) => ({ default: m.StatsPage }))
);
const LazyLeaguesPage = lazy(() =>
  import('./components/hub/LeaguesPage').then((m) => ({
    default: m.LeaguesPage,
  }))
);
const LazyStadiumsPage = lazy(() =>
  import('./components/hub/StadiumsPage').then((m) => ({
    default: m.StadiumsPage,
  }))
);
const LazyUpcomingMatchPage = lazy(() =>
  import('./components/matches/UpcomingMatchPage').then((m) => ({
    default: m.UpcomingMatchPage,
  }))
);
const LazyBattingIntroSplash = lazy(() =>
  import('./components/intro/BattingIntroSplash').then((m) => ({
    default: m.BattingIntroSplash,
  }))
);

function RouteLoadingSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading page..."
      className="flex flex-col gap-4"
    >
      <div className="h-28 w-full animate-shimmer rounded-2xl" />
      <div className="h-12 w-full max-w-xl animate-shimmer rounded-xl" />
      <div className="h-40 w-full animate-shimmer rounded-2xl" />
      <div className="h-40 w-full animate-shimmer rounded-2xl" />
    </div>
  );
}

function shouldShowInitialIntro(): boolean {
  if (typeof window === 'undefined' || readAppRoute().kind !== 'home') {
    return false;
  }
  try {
    return window.sessionStorage.getItem(INTRO_SEEN_KEY) !== '1';
  } catch {
    return false;
  }
}

function markIntroSeen(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(INTRO_SEEN_KEY, '1');
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

const VALID_TABS: readonly AppTab[] = [
  'live',
  'scorecard',
  'predict',
  'chat',
  'ask',
];

const MATCH_PATH_REGEX = /^\/match\/([^/]+)\/?$/;
const UPCOMING_PATH_REGEX = /^\/upcoming\/([^/]+)\/?$/;
const MATCH_ID_SAFE_REGEX = /^[a-z0-9_-]{1,40}$/i;

type ParsedAppRoute =
  | { kind: TopLevelRoute }
  | { kind: 'match'; matchId: string }
  | { kind: 'upcoming'; matchId: string };

const ROUTE_PATHS: Record<TopLevelRoute, string> = {
  home: '/',
  players: '/players',
  teams: '/teams',
  series: '/series',
  stats: '/stats',
  leagues: '/leagues',
  stadiums: '/stadiums',
};

const ROUTE_TITLES: Record<TopLevelRoute, string> = {
  home: 'Krikbuzz Live — Live Matches & Real-Time Cricket',
  players: 'Players Directory · Krikbuzz Live',
  teams: 'Teams & Squads · Krikbuzz Live',
  series: 'Series & Leagues · Krikbuzz Live',
  stats: 'Stats Corner · Krikbuzz Live',
  leagues: 'Leagues Directory & Rules · Krikbuzz Live',
  stadiums: 'Cricket Stadiums · Krikbuzz Live',
};

function readTabFromHash(): AppTab {
  if (typeof window === 'undefined') return 'live';
  const raw = window.location.hash.replace(/^#/, '').trim().toLowerCase();
  return VALID_TABS.includes(raw as AppTab) ? (raw as AppTab) : 'live';
}

function readAppRoute(): ParsedAppRoute {
  if (typeof window === 'undefined') return { kind: 'home' };
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/players') return { kind: 'players' };
  if (path === '/teams') return { kind: 'teams' };
  if (path === '/series') return { kind: 'series' };
  if (path === '/stats') return { kind: 'stats' };
  // Treat legacy /rules bookmarks cleanly as an alias for /leagues
  if (path === '/leagues' || path === '/rules') return { kind: 'leagues' };
  if (path === '/stadiums') return { kind: 'stadiums' };

  const hit = MATCH_PATH_REGEX.exec(window.location.pathname);
  if (hit) {
    try {
      const decoded = decodeURIComponent(hit[1]);
      if (MATCH_ID_SAFE_REGEX.test(decoded)) {
        return { kind: 'match', matchId: decoded };
      }
    } catch {
      return { kind: 'home' };
    }
  }

  const upcomingHit = UPCOMING_PATH_REGEX.exec(window.location.pathname);
  if (upcomingHit) {
    try {
      const decoded = decodeURIComponent(upcomingHit[1]);
      if (MATCH_ID_SAFE_REGEX.test(decoded)) {
        return { kind: 'upcoming', matchId: decoded };
      }
    } catch {
      return { kind: 'home' };
    }
  }
  return { kind: 'home' };
}

export default function App() {
  const { user, sessionNotice, clearSessionNotice } = useAuth();
  const matchesQuery = useMatchesQuery();

  const [route, setRoute] = useState<ParsedAppRoute>(() => readAppRoute());
  // Play BattingIntroSplash once per browser tab session on `/` (evaluators can replay on demand)
  const [showIntro, setShowIntro] = useState<boolean>(() =>
    shouldShowInitialIntro()
  );
  const [introKey, setIntroKey] = useState(0);
  const [playerSearchPrefill, setPlayerSearchPrefill] = useState('');
  const [selectedLeagueGuideId, setSelectedLeagueGuideId] = useState<
    string | undefined
  >(undefined);
  const [leaguesNavToken, setLeaguesNavToken] = useState(0);
  const [stadiumSearchPrefill, setStadiumSearchPrefill] = useState('');
  const [stadiumsNavToken, setStadiumsNavToken] = useState(0);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [searchLeague, setSearchLeague] = useState<LeagueInfo | null>(null);

  const [activeTab, setActiveTab] = useState<AppTab>(() => readTabFromHash());
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(min-width: 1024px)').matches
      : true
  );
  const [chatRailOpen, setChatRailOpen] = useState(true);
  const [banner, setBanner] = useState<BannerEvent | null>(null);
  const [latestLiveBall, setLatestLiveBall] = useState<LiveBall | null>(null);
  const [latestBurst, setLatestBurst] = useState<
    'none' | 'four' | 'six' | 'wicket'
  >('none');

  const bannerTimerRef = useRef<number | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const matchRef = useRef<MatchSummary | null>(null);
  const isDesktopRef = useRef(isDesktop);

  useEffect(() => {
    isDesktopRef.current = isDesktop;
  }, [isDesktop]);

  const selectedMatchId = route.kind === 'match' ? route.matchId : null;

  const replayIntro = useCallback(() => {
    void unlockSixAudio();
    setIntroKey((current) => current + 1);
    setShowIntro(true);
  }, []);

  // Track lg breakpoint so ChatSection mounts in ONLY one slot (right rail OR mobile tab)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsDesktop(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  // Spotlight keyboard shortcut: Ctrl+K / Cmd+K opens global search
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setGlobalSearchOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  const clearTimers = useCallback(() => {
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
    if (burstTimerRef.current !== null) {
      window.clearTimeout(burstTimerRef.current);
      burstTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  // Sync pathname routing with browser back/forward navigation
  useEffect(() => {
    const handlePopState = () => {
      setRoute(readAppRoute());
      const nextTab = readTabFromHash();
      if (isDesktopRef.current && nextTab === 'chat') {
        setChatRailOpen(true);
        setActiveTab('live');
      } else {
        setActiveTab(nextTab);
      }
      setBanner(null);
      setLatestLiveBall(null);
      setLatestBurst('none');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateRoute = useCallback(
    (nextRoute: TopLevelRoute) => {
      clearTimers();
      setBanner(null);
      setLatestLiveBall(null);
      setLatestBurst('none');
      if (nextRoute !== 'players') {
        setPlayerSearchPrefill('');
      }
      if (nextRoute !== 'leagues') {
        setSelectedLeagueGuideId(undefined);
      }
      if (nextRoute !== 'stadiums') {
        setStadiumSearchPrefill('');
      }
      setRoute({ kind: nextRoute });
      if (typeof window !== 'undefined') {
        const nextPath = ROUTE_PATHS[nextRoute];
        if (window.location.pathname !== nextPath || window.location.hash) {
          window.history.pushState(null, '', nextPath);
        }
        window.scrollTo({ top: 0 });
      }
    },
    [clearTimers]
  );

  const openMatch = useCallback(
    (matchId: string) => {
      clearTimers();
      setBanner(null);
      setLatestLiveBall(null);
      setLatestBurst('none');
      setActiveTab('live');
      setRoute({ kind: 'match', matchId });
      if (typeof window !== 'undefined') {
        const nextUrl = `/match/${encodeURIComponent(matchId)}#live`;
        window.history.pushState(null, '', nextUrl);
        window.scrollTo({ top: 0 });
      }
    },
    [clearTimers]
  );

  const openUpcomingMatch = useCallback(
    (matchId: string) => {
      clearTimers();
      setBanner(null);
      setLatestLiveBall(null);
      setLatestBurst('none');
      setRoute({ kind: 'upcoming', matchId });
      if (typeof window !== 'undefined') {
        const nextUrl = `/upcoming/${encodeURIComponent(matchId)}`;
        window.history.pushState(null, '', nextUrl);
        window.scrollTo({ top: 0 });
      }
    },
    [clearTimers]
  );

  const goHome = useCallback(() => {
    navigateRoute('home');
  }, [navigateRoute]);

  const openPlayerFromSearch = useCallback(
    (playerName: string) => {
      setPlayerSearchPrefill(playerName);
      navigateRoute('players');
    },
    [navigateRoute]
  );

  const openLeagueFromSearch = useCallback(
    (league: LeagueInfo) => {
      navigateRoute('series');
      setSearchLeague(league);
    },
    [navigateRoute]
  );

  const openLeagueGuideFromSearch = useCallback(
    (leagueId?: string) => {
      setSelectedLeagueGuideId(leagueId);
      setLeaguesNavToken((current) => current + 1);
      navigateRoute('leagues');
    },
    [navigateRoute]
  );

  const openStadiumsFromSearch = useCallback(
    (query?: string) => {
      setStadiumSearchPrefill(query ?? '');
      setStadiumsNavToken((current) => current + 1);
      navigateRoute('stadiums');
    },
    [navigateRoute]
  );

  // Sync active tab with URL hash so direct links (#scorecard, #predict, #chat, etc.) work cleanly
  useEffect(() => {
    const handleHashChange = () => {
      const next = readTabFromHash();
      if (isDesktopRef.current && next === 'chat') {
        setChatRailOpen(true);
        setActiveTab('live');
      } else {
        setActiveTab(next);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleTabChange = useCallback((nextTab: AppTab) => {
    if (isDesktopRef.current && nextTab === 'chat') {
      setChatRailOpen(true);
      setActiveTab((current) => (current === 'chat' ? 'live' : current));
      return;
    }
    setActiveTab(nextTab);
    if (typeof window !== 'undefined') {
      const nextHash = `#${nextTab}`;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      }
    }
  }, []);

  const showBanner = useCallback((nextBanner: BannerEvent, durationMs: number) => {
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
    }
    setBanner(nextBanner);
    bannerTimerRef.current = window.setTimeout(() => {
      bannerTimerRef.current = null;
      setBanner((current) =>
        current?.id === nextBanner.id ? null : current
      );
    }, durationMs);
  }, []);

  const triggerBurst = useCallback(
    (kind: 'four' | 'six' | 'wicket', durationMs = 3200) => {
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
      setLatestBurst(kind);
      burstTimerRef.current = window.setTimeout(() => {
        burstTimerRef.current = null;
        setLatestBurst('none');
      }, durationMs);
    },
    []
  );

  const dismissBanner = useCallback(() => {
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
    setBanner(null);
  }, []);

  // Priority: match result > wicket > SIX > FOUR > innings break (live balls only)
  const handleLiveBall = useCallback(
    (ball: LiveBall, score?: MatchSummary) => {
      setLatestLiveBall(ball);
      const scoreTag = `${ball.scoreAfter.runs}/${ball.scoreAfter.wickets} (${ball.scoreAfter.overs})`;
      const breakSuffix = ball.inningsCompleted ? ' · Innings Break' : '';
      const breakBadge = ball.inningsCompleted
        ? ` · TGT ${ball.scoreAfter.runs + 1}`
        : '';

      if (ball.matchCompleted) {
        const resultText =
          score?.result ||
          matchRef.current?.result ||
          `Match finished at ${scoreTag} — check the scoreboard for the final outcome.`;
        showBanner(
          {
            id: `result-${ball.seq}`,
            kind: 'result',
            title: 'MATCH RESULT',
            subtitle: resultText,
            badge: 'FINAL',
          },
          4500
        );
        return;
      }

      if (ball.isWicket) {
        triggerBurst('wicket', 3200);
        showBanner(
          {
            id: `wicket-${ball.seq}`,
            kind: 'wicket',
            title: 'WICKET!',
            subtitle: `${ball.batter} (${getDismissalShort(ball.dismissalType)}) off ${ball.bowler} · ${scoreTag}${breakSuffix}`,
            badge: `${ball.overLabel}${breakBadge}`,
          },
          ball.inningsCompleted ? 4500 : 3200
        );
        return;
      }

      if (ball.runsOffBat === 6) {
        triggerBurst('six', 3200);
        showBanner(
          {
            id: `six-${ball.seq}`,
            kind: 'six',
            title: 'MAXIMUM! SIX!',
            subtitle: `${ball.batter} launches ${ball.bowler} over the rope · ${scoreTag}${breakSuffix}`,
            badge: `+6${breakBadge}`,
          },
          ball.inningsCompleted ? 4500 : 3200
        );
        return;
      }

      if (ball.runsOffBat === 4) {
        triggerBurst('four', 3200);
        showBanner(
          {
            id: `four-${ball.seq}`,
            kind: 'four',
            title: 'FOUR!',
            subtitle: `${ball.batter} finds the boundary off ${ball.bowler} · ${scoreTag}${breakSuffix}`,
            badge: `+4${breakBadge}`,
          },
          ball.inningsCompleted ? 4500 : 3200
        );
        return;
      }

      if (ball.inningsCompleted) {
        showBanner(
          {
            id: `innings-${ball.seq}`,
            kind: 'innings',
            title: 'INNINGS BREAK',
            subtitle: `Innings complete at ${scoreTag}. Target set for the chase!`,
            badge: `TGT ${ball.scoreAfter.runs + 1}`,
          },
          4500
        );
      }
    },
    [showBanner, triggerBurst]
  );

  const handleOverScored = useCallback(
    (event: WsOverScoredMessage) => {
      showBanner(
        {
          id: `over-${event.cycle}-${event.innings}-${event.over}`,
          kind: 'over_scored',
          title: 'OVER SETTLED',
          subtitle: `Over ${event.over} scored (${event.actualRuns} runs · ${event.actualBucket})`,
          badge: `${event.scoredCount} scored`,
        },
        4000
      );
    },
    [showBanner]
  );

  const handleMatchReset = useCallback(
    (event: WsMatchResetMessage) => {
      setLatestLiveBall(null);
      triggerBurst('four', 1500);
      showBanner(
        {
          id: `reset-${event.match.cycle}`,
          kind: 'match_reset',
          title: 'NEW CYCLE STARTED',
          subtitle: `Cycle #${event.match.cycle} underway — fresh toss & scoreboard!`,
          badge: `C${event.match.cycle}`,
        },
        4500
      );
    },
    [showBanner, triggerBurst]
  );

  // Idle WebSocket guarantee: pass null whenever user is outside /match/:matchId
  const {
    connectionState,
    match,
    balls,
    lastSeq,
    replayedCount,
    reconnectAttempt,
    manualReconnect,
  } = useMatchSocket(selectedMatchId, {
    onLiveBall: handleLiveBall,
    onOverScored: handleOverScored,
    onMatchReset: handleMatchReset,
  });

  const upcomingMatch =
    route.kind === 'upcoming'
      ? UPCOMING_MATCHES.find((m) => m.id === route.matchId)
      : undefined;

  // Sync document title across directory routes, upcoming previews, and live match center
  useEffect(() => {
    matchRef.current = match;
    if (typeof document === 'undefined') return;
    if (route.kind === 'upcoming') {
      document.title = upcomingMatch
        ? `${upcomingMatch.title} — Match Preview · Krikbuzz Live`
        : 'Match Preview · Krikbuzz Live';
      return;
    }
    if (route.kind !== 'match') {
      document.title = ROUTE_TITLES[route.kind];
      return;
    }
    const activeInn = match
      ? match.innings[Math.max(0, match.currentInnings - 1)]
      : null;
    if (activeInn) {
      document.title = `${activeInn.shortName} ${activeInn.runs}/${activeInn.wickets} (${activeInn.overs}) · Krikbuzz Live`;
    } else {
      document.title = 'Krikbuzz Live — Real-Time Cricket Match Center';
    }
  }, [match, route.kind, upcomingMatch]);

  const effectiveTab: AppTab =
    isDesktop && activeTab === 'chat' ? 'live' : activeTab;

  const handleIntroComplete = useCallback(() => {
    markIntroSeen();
    setShowIntro(false);
  }, []);

  const overlays = (
    <>
      {showIntro && (
        <Suspense fallback={null}>
          <LazyBattingIntroSplash
            key={introKey}
            onComplete={handleIntroComplete}
          />
        </Suspense>
      )}
      {globalSearchOpen && (
        <GlobalSearchModal
          matches={matchesQuery.data ?? []}
          onClose={() => setGlobalSearchOpen(false)}
          onSelectMatch={openMatch}
          onSelectUpcomingMatch={openUpcomingMatch}
          onSelectPlayer={openPlayerFromSearch}
          onSelectTeam={() => navigateRoute('teams')}
          onSelectLeague={openLeagueFromSearch}
          onSelectLeagueGuide={openLeagueGuideFromSearch}
          onSelectStadiums={openStadiumsFromSearch}
        />
      )}
      <LeaguePointsModal
        league={searchLeague}
        onClose={() => setSearchLeague(null)}
      />
    </>
  );

  if (route.kind !== 'match') {
    const shellActiveRoute: TopLevelRoute =
      route.kind === 'upcoming' ? 'home' : route.kind;

    return (
      <>
        {overlays}
        <AppShell
          viewMode="hub"
          activeRoute={shellActiveRoute}
          onNavigateRoute={navigateRoute}
          onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
          onGoHome={goHome}
          activeTab={effectiveTab}
          onTabChange={handleTabChange}
          onPrefetchTab={preloadTab}
          connectionState={connectionState}
          replayedCount={replayedCount}
          reconnectAttempt={reconnectAttempt}
          onReconnect={manualReconnect}
          sessionNotice={sessionNotice}
          onDismissSessionNotice={clearSessionNotice}
          isDesktop={isDesktop}
          chatRailOpen={false}
          onOpenChatRail={() => {}}
        >
          {route.kind === 'home' ? (
            <MatchListPage
              onSelectMatch={openMatch}
              onSelectUpcomingMatch={openUpcomingMatch}
              onReplayIntro={replayIntro}
            />
          ) : (
            <ErrorBoundary
              variant="tab"
              resetKey={
                route.kind === 'upcoming'
                  ? `upcoming-${route.matchId}`
                  : route.kind
              }
              onReturnToLive={goHome}
            >
              <Suspense fallback={<RouteLoadingSkeleton />}>
                {route.kind === 'upcoming' ? (
                  <LazyUpcomingMatchPage
                    key={route.matchId}
                    match={upcomingMatch}
                    user={user}
                    onBack={() => navigateRoute('home')}
                  />
                ) : route.kind === 'players' ? (
                  <LazyPlayersPage initialQuery={playerSearchPrefill} />
                ) : route.kind === 'teams' ? (
                  <LazyTeamsPage onSelectMatch={openMatch} />
                ) : route.kind === 'series' ? (
                  <LazySeriesPage />
                ) : route.kind === 'leagues' ? (
                  <LazyLeaguesPage
                    key={`leagues-${leaguesNavToken}`}
                    initialLeagueId={selectedLeagueGuideId}
                  />
                ) : route.kind === 'stadiums' ? (
                  <LazyStadiumsPage
                    key={`stadiums-${stadiumsNavToken}`}
                    initialQuery={stadiumSearchPrefill}
                  />
                ) : (
                  <LazyStatsPage />
                )}
              </Suspense>
            </ErrorBoundary>
          )}
        </AppShell>
      </>
    );
  }

  const topContent = (
    <>
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={goHome}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-stadium-border bg-stadium-card/75 px-3 text-xs font-semibold text-slate-200 transition-colors hover:border-neon-sky/45 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>All Matches</span>
        </button>
      </div>

      <HighlightBanner banner={banner} onDismiss={dismissBanner} />

      <ScoreboardHeader
        match={match}
        isLoading={!match && connectionState === 'connecting'}
        latestBurst={latestBurst}
        lastSeq={lastSeq}
        latestLiveBall={
          latestLiveBall && latestLiveBall.matchId === route.matchId
            ? latestLiveBall
            : null
        }
      />

      {!route.matchId.startsWith('completed-') && (
        <AdminControlBar
          matchId={route.matchId}
          matchStatus={match?.status ?? null}
        />
      )}
    </>
  );

  // Mount ChatSection inside the sticky right rail ONLY on desktop when open
  const rightRail =
    isDesktop && chatRailOpen ? (
      <ErrorBoundary variant="tab" resetKey={`chat-rail-${route.matchId}`}>
        <Suspense fallback={<TabSkeleton tab="chat" />}>
          <LazyChatSection
            matchId={route.matchId}
            match={match}
            layout="rail"
            onCloseRail={() => setChatRailOpen(false)}
          />
        </Suspense>
      </ErrorBoundary>
    ) : undefined;

  const activeMatchTheme = getBroadcastTheme(match?.format, match?.ballType);

  return (
    <>
      {overlays}
      <AppShell
        viewMode="match"
        activeRoute="match"
        onNavigateRoute={navigateRoute}
        onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
        onGoHome={goHome}
        activeTab={effectiveTab}
        onTabChange={handleTabChange}
        onPrefetchTab={preloadTab}
        connectionState={connectionState}
        replayedCount={replayedCount}
        reconnectAttempt={reconnectAttempt}
        onReconnect={manualReconnect}
        sessionNotice={sessionNotice}
        onDismissSessionNotice={clearSessionNotice}
        isDesktop={isDesktop}
        chatRailOpen={chatRailOpen}
        onOpenChatRail={() => setChatRailOpen(true)}
        topContent={topContent}
        rightRail={rightRail}
        matchTabsThemeClass={activeMatchTheme.rects.outer}
      >
        {effectiveTab === 'live' ? (
          <LiveFeedSection
            matchId={route.matchId}
            match={match}
            balls={balls}
            lastSeq={lastSeq}
            onNavigateTab={handleTabChange}
          />
        ) : (
          <ErrorBoundary
            variant="tab"
            resetKey={`${route.matchId}-${effectiveTab}`}
            onReturnToLive={() => handleTabChange('live')}
          >
            <Suspense fallback={<TabSkeleton tab={effectiveTab} />}>
              {effectiveTab === 'scorecard' ? (
                <LazyScorecardSection
                  matchId={route.matchId}
                  match={match}
                  balls={balls}
                />
              ) : effectiveTab === 'predict' ? (
                <LazyPredictSection
                  matchId={route.matchId}
                  match={match}
                  balls={balls}
                />
              ) : effectiveTab === 'chat' ? (
                <LazyChatSection
                  matchId={route.matchId}
                  match={match}
                  layout="page"
                />
              ) : (
                <LazyAskSection matchId={route.matchId} match={match} />
              )}
            </Suspense>
          </ErrorBoundary>
        )}
      </AppShell>
    </>
  );
}
