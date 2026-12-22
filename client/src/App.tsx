import { useCallback, useEffect, useRef, useState } from 'react';
import { Radio, Sparkles } from 'lucide-react';
import { AppShell } from './components/layout/AppShell';
import { TabPlaceholder } from './components/layout/TabPlaceholder';
import { AdminControlBar } from './components/scoreboard/AdminControlBar';
import {
  HighlightBanner,
  type BannerEvent,
} from './components/scoreboard/HighlightBanner';
import { ScoreboardHeader } from './components/scoreboard/ScoreboardHeader';
import { useAuth } from './context/AuthContext';
import { useMatchSocket, type LiveBall } from './hooks/useMatchSocket';
import { DEFAULT_MATCH_ID } from './lib/env';
import { getBallVisualMeta, getDismissalShort } from './lib/format';
import type {
  AppTab,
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

function readTabFromHash(): AppTab {
  if (typeof window === 'undefined') return 'live';
  const raw = window.location.hash.replace(/^#/, '').trim().toLowerCase();
  return VALID_TABS.includes(raw as AppTab) ? (raw as AppTab) : 'live';
}

export default function App() {
  const { sessionNotice, clearSessionNotice } = useAuth();
  const [activeTab, setActiveTab] = useState<AppTab>(() => readTabFromHash());
  const [banner, setBanner] = useState<BannerEvent | null>(null);
  const [latestBurst, setLatestBurst] = useState<
    'none' | 'four' | 'six' | 'wicket'
  >('none');

  const bannerTimerRef = useRef<number | null>(null);
  const burstTimerRef = useRef<number | null>(null);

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

  // Sync active tab with URL hash so direct links (#scorecard, #predict, etc.) work cleanly
  useEffect(() => {
    const handleHashChange = () => {
      setActiveTab(readTabFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleTabChange = useCallback((nextTab: AppTab) => {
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
    (ball: LiveBall) => {
      const scoreTag = `${ball.scoreAfter.runs}/${ball.scoreAfter.wickets} (${ball.scoreAfter.overs})`;

      if (ball.matchCompleted) {
        showBanner(
          {
            id: `result-${ball.seq}`,
            kind: 'result',
            title: 'MATCH RESULT',
            subtitle: `Match finished at ${scoreTag} — check the scoreboard for the final outcome.`,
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
            subtitle: `${ball.batter} (${getDismissalShort(ball.dismissalType)}) off ${ball.bowler} · ${scoreTag}`,
            badge: ball.overLabel,
          },
          3200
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
            subtitle: `${ball.batter} launches ${ball.bowler} over the rope · ${scoreTag}`,
            badge: '+6',
          },
          3200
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
            subtitle: `${ball.batter} finds the boundary off ${ball.bowler} · ${scoreTag}`,
            badge: '+4',
          },
          3200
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
  } = useMatchSocket(DEFAULT_MATCH_ID, {
    onLiveBall: handleLiveBall,
    onOverScored: handleOverScored,
    onMatchReset: handleMatchReset,
  });

  const recentBalls = balls.slice(-10).reverse();

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={handleTabChange}
      connectionState={connectionState}
      replayedCount={replayedCount}
      reconnectAttempt={reconnectAttempt}
      onReconnect={manualReconnect}
      match={match}
      lastSeq={lastSeq}
      sessionNotice={sessionNotice}
      onDismissSessionNotice={clearSessionNotice}
    >
      <HighlightBanner banner={banner} onDismiss={dismissBanner} />

      <ScoreboardHeader
        match={match}
        isLoading={!match && connectionState === 'connecting'}
        latestBurst={latestBurst}
        lastSeq={lastSeq}
      />

      <AdminControlBar
        matchId={DEFAULT_MATCH_ID}
        matchStatus={match?.status ?? null}
      />

      {activeTab === 'live' ? (
        <section
          aria-label="Live ball-by-ball feed preview"
          className="glass-card rounded-2xl p-4 sm:p-5"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-sm font-bold tracking-wide text-slate-200 uppercase">
              <Radio
                className="h-4 w-4 text-neon-emerald-bright"
                aria-hidden="true"
              />
              Live Ball Feed
            </h2>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums-strict">
              Latest 10 of {balls.length} buffered
            </span>
          </div>

          {recentBalls.length === 0 ? (
            <p className="rounded-xl border border-stadium-border bg-stadium-deep/55 px-4 py-8 text-center text-xs text-slate-400">
              Waiting for the next delivery from the live simulator…
            </p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {recentBalls.map((ball) => {
                const meta = getBallVisualMeta(ball);
                return (
                  <li
                    key={ball.seq}
                    className="flex items-start gap-3 rounded-xl border border-stadium-border bg-stadium-deep/55 p-3 transition-colors hover:border-neon-sky/30"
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

          <p className="mt-4 border-t border-stadium-border pt-3 text-center text-[11px] text-slate-400">
            Preview feed — full grouped Over Feed &amp; Current Over Strip arrive next.
          </p>
        </section>
      ) : (
        <TabPlaceholder
          tab={activeTab}
          onBackToLive={() => handleTabChange('live')}
        />
      )}
    </AppShell>
  );
}
