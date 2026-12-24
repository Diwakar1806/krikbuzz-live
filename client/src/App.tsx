import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { BattingIntroSplash } from './components/intro/BattingIntroSplash';
import { AppShell } from './components/layout/AppShell';
import { LiveFeedSection } from './components/live/LiveFeedSection';
import { MatchListPage } from './components/matches/MatchListPage';
import { AdminControlBar } from './components/scoreboard/AdminControlBar';
import {
  HighlightBanner,
  type BannerEvent,
} from './components/scoreboard/HighlightBanner';
import { ScoreboardHeader } from './components/scoreboard/ScoreboardHeader';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { TabSkeleton } from './components/ui/TabSkeleton';
import { useAuth } from './context/useAuth';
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
import type {
  AppTab,
  MatchSummary,
  WsMatchResetMessage,
  WsOverScoredMessage,
} from './types/cricket';

const VALID_TABS: readonly AppTab[] = [
  'live',
  'scorecard',
  'predict',
  'chat',
  'ask',
];

const MATCH_PATH_REGEX = /^\/match\/([^/]+)\/?$/;
const MATCH_ID_SAFE_REGEX = /^[a-z0-9_-]{1,40}$/i;

function readTabFromHash(): AppTab {
  if (typeof window === 'undefined') return 'live';
  const raw = window.location.hash.replace(/^#/, '').trim().toLowerCase();
  return VALID_TABS.includes(raw as AppTab) ? (raw as AppTab) : 'live';
}

function readMatchIdFromPath(): string | null {
  if (typeof window === 'undefined') return null;
  const hit = MATCH_PATH_REGEX.exec(window.location.pathname);
  if (!hit) return null;
  try {
    const decoded = decodeURIComponent(hit[1]);
    return MATCH_ID_SAFE_REGEX.test(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

export default function App() {
  const { sessionNotice, clearSessionNotice } = useAuth();
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(() =>
    readMatchIdFromPath()
  );
  // Play the slow-motion batting six intro on initial load, refresh (any URL), and page changes
  const [showIntro, setShowIntro] = useState(true);
  const [introKey, setIntroKey] = useState(0);
  const [activeTab, setActiveTab] = useState<AppTab>(() => readTabFromHash());
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(min-width: 1024px)').matches
      : true
  );
  const [chatRailOpen, setChatRailOpen] = useState(true);
  const [banner, setBanner] = useState<BannerEvent | null>(null);
  const [latestBurst, setLatestBurst] = useState<
    'none' | 'four' | 'six' | 'wicket'
  >('none');

  const bannerTimerRef = useRef<number | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const matchRef = useRef<MatchSummary | null>(null);
  const isDesktopRef = useRef(isDesktop);
  const selectedMatchIdRef = useRef<string | null>(selectedMatchId);
  const activeTabRef = useRef<AppTab>(activeTab);

  useEffect(() => {
    isDesktopRef.current = isDesktop;
  }, [isDesktop]);

  useEffect(() => {
    selectedMatchIdRef.current = selectedMatchId;
  }, [selectedMatchId]);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const triggerIntro = useCallback(() => {
    // Unlock AudioContext inside the navigation click gesture so browsers allow autoplay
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

  // Sync pathname (/ vs /match/:matchId) with browser back/forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const nextMatchId = readMatchIdFromPath();
      const nextTab = readTabFromHash();
      const resolvedTab: AppTab =
        isDesktopRef.current && nextTab === 'chat' ? 'live' : nextTab;
      const routeChanged =
        nextMatchId !== selectedMatchIdRef.current ||
        resolvedTab !== activeTabRef.current;

      setSelectedMatchId(nextMatchId);
      if (isDesktopRef.current && nextTab === 'chat') {
        setChatRailOpen(true);
        setActiveTab('live');
      } else {
        setActiveTab(nextTab);
      }
      setBanner(null);
      setLatestBurst('none');
      if (routeChanged) {
        triggerIntro();
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [triggerIntro]);

  const openMatch = useCallback(
    (matchId: string) => {
      clearTimers();
      setBanner(null);
      setLatestBurst('none');
      setActiveTab('live');
      setSelectedMatchId(matchId);
      if (typeof window !== 'undefined') {
        const nextUrl = `/match/${encodeURIComponent(matchId)}#live`;
        window.history.pushState(null, '', nextUrl);
        window.scrollTo({ top: 0 });
      }
      triggerIntro();
    },
    [clearTimers, triggerIntro]
  );

  const goHome = useCallback(() => {
    const wasInMatch = selectedMatchIdRef.current !== null;
    clearTimers();
    setBanner(null);
    setLatestBurst('none');
    setSelectedMatchId(null);
    if (typeof window !== 'undefined') {
      if (window.location.pathname !== '/' || window.location.hash) {
        window.history.pushState(null, '', '/');
      }
      window.scrollTo({ top: 0 });
    }
    if (wasInMatch) {
      triggerIntro();
    }
  }, [clearTimers, triggerIntro]);

  // Sync active tab with URL hash so direct links (#scorecard, #predict, #chat, etc.) work cleanly
  useEffect(() => {
    const handleHashChange = () => {
      const next = readTabFromHash();
      const resolvedTab: AppTab =
        isDesktopRef.current && next === 'chat' ? 'live' : next;
      const changed = resolvedTab !== activeTabRef.current;
      if (isDesktopRef.current && next === 'chat') {
        setChatRailOpen(true);
        setActiveTab('live');
      } else {
        setActiveTab(next);
      }
      if (changed) {
        triggerIntro();
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [triggerIntro]);

  const handleTabChange = useCallback(
    (nextTab: AppTab) => {
      if (isDesktopRef.current && nextTab === 'chat') {
        setChatRailOpen(true);
        setActiveTab((current) => (current === 'chat' ? 'live' : current));
        return;
      }
      const changed = nextTab !== activeTabRef.current;
      setActiveTab(nextTab);
      if (typeof window !== 'undefined') {
        const nextHash = `#${nextTab}`;
        if (window.location.hash !== nextHash) {
          window.history.replaceState(null, '', nextHash);
        }
      }
      if (changed) {
        triggerIntro();
      }
    },
    [triggerIntro]
  );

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

  // Keep latest match summary in a ref for callback access and sync document title
  useEffect(() => {
    matchRef.current = match;
    if (typeof document === 'undefined') return;
    if (!selectedMatchId) {
      document.title = 'Krikbuzz Live — Live Matches & Real-Time Cricket';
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
  }, [match, selectedMatchId]);

  const effectiveTab: AppTab =
    isDesktop && activeTab === 'chat' ? 'live' : activeTab;

  const introOverlay = showIntro ? (
    <BattingIntroSplash key={introKey} onComplete={() => setShowIntro(false)} />
  ) : null;

  if (!selectedMatchId) {
    return (
      <>
        {introOverlay}
        <AppShell
          viewMode="hub"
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
          <MatchListPage
            onSelectMatch={openMatch}
            onReplayIntro={triggerIntro}
          />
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
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-stadium-border bg-stadium-card/75 px-3 text-xs font-semibold text-slate-200 transition-colors hover:border-neon-sky/45 hover:text-white"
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
      />

      <AdminControlBar
        matchId={selectedMatchId}
        matchStatus={match?.status ?? null}
      />
    </>
  );

  // Mount ChatSection inside the sticky right rail ONLY on desktop when open
  const rightRail =
    isDesktop && chatRailOpen ? (
      <ErrorBoundary variant="tab" resetKey={`chat-rail-${selectedMatchId}`}>
        <Suspense fallback={<TabSkeleton tab="chat" />}>
          <LazyChatSection
            matchId={selectedMatchId}
            match={match}
            layout="rail"
            onCloseRail={() => setChatRailOpen(false)}
          />
        </Suspense>
      </ErrorBoundary>
    ) : undefined;

  return (
    <>
      {introOverlay}
      <AppShell
        viewMode="match"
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
      >
        {effectiveTab === 'live' ? (
          <LiveFeedSection
            matchId={selectedMatchId}
            match={match}
            balls={balls}
            lastSeq={lastSeq}
            onNavigateTab={handleTabChange}
          />
        ) : (
          <ErrorBoundary
            variant="tab"
            resetKey={`${selectedMatchId}-${effectiveTab}`}
            onReturnToLive={() => handleTabChange('live')}
          >
            <Suspense fallback={<TabSkeleton tab={effectiveTab} />}>
              {effectiveTab === 'scorecard' ? (
                <LazyScorecardSection
                  matchId={selectedMatchId}
                  match={match}
                  balls={balls}
                />
              ) : effectiveTab === 'predict' ? (
                <LazyPredictSection
                  matchId={selectedMatchId}
                  match={match}
                  balls={balls}
                />
              ) : effectiveTab === 'chat' ? (
                <LazyChatSection
                  matchId={selectedMatchId}
                  match={match}
                  layout="page"
                />
              ) : (
                <LazyAskSection matchId={selectedMatchId} match={match} />
              )}
            </Suspense>
          </ErrorBoundary>
        )}
      </AppShell>
    </>
  );
}
