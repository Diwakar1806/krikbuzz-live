import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchBalls } from '../lib/api';
import { buildWsUrl } from '../lib/env';
import { queryClient, queryKeys } from '../lib/queryClient';
import type {
  AiInningsSummary,
  AiSource,
  Ball,
  ChatMessage,
  ConnectionState,
  MatchSummary,
  WsMatchResetMessage,
  WsOverScoredMessage,
  WsServerMessage,
} from '../types/cricket';

const MAX_BALLS = 240;
const MAX_CHAT_CACHE = 100;
const MAX_PENDING_COMMENTARY = 50;
const BACKOFF_STEPS_MS = [1000, 2000, 4000, 8000, 15000];

export interface LiveBall extends Ball {
  commentarySource?: AiSource;
}

export interface UseMatchSocketOptions {
  // Fires ONLY for live non-replayed deliveries (prevents alert spam during catch-up)
  onLiveBall?: (ball: LiveBall, score?: MatchSummary) => void;
  onOverScored?: (event: WsOverScoredMessage) => void;
  onMatchReset?: (event: WsMatchResetMessage) => void;
}

export interface UseMatchSocketResult {
  connectionState: ConnectionState;
  match: MatchSummary | null;
  balls: LiveBall[];
  lastSeq: number;
  replayedCount: number;
  reconnectAttempt: number;
  lastEventAt: string | null;
  manualReconnect: () => void;
}

function getCursorKey(matchId: string): string {
  return `krikbuzz_last_seq_${matchId}`;
}

function getStoredLastSeq(matchId: string | null): number {
  if (!matchId) {
    return 0;
  }
  try {
    const raw = window.localStorage.getItem(getCursorKey(matchId));
    if (!raw || !/^\d+$/.test(raw)) {
      return 0;
    }
    const parsed = Number(raw);
    return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function setStoredLastSeq(matchId: string, seq: number): void {
  try {
    window.localStorage.setItem(getCursorKey(matchId), String(seq));
  } catch {
    // Ignore private-mode or quota errors
  }
}

interface PendingCommentary {
  commentary: string;
  source: AiSource;
}

function mergeBalls(
  existing: LiveBall[],
  incoming: LiveBall[],
  targetCycle: number | null,
  pendingCommentary?: Map<number, PendingCommentary>
): LiveBall[] {
  const bySeq = new Map<number, LiveBall>();
  let newestCycle = targetCycle ?? -1;

  for (const ball of existing) {
    if (ball.cycle > newestCycle) newestCycle = ball.cycle;
  }
  for (const ball of incoming) {
    if (ball.cycle > newestCycle) newestCycle = ball.cycle;
  }

  const effectiveCycle = targetCycle ?? (newestCycle >= 0 ? newestCycle : null);

  for (const ball of existing) {
    if (effectiveCycle !== null && ball.cycle !== effectiveCycle) continue;
    bySeq.set(ball.seq, ball);
  }

  for (const ball of incoming) {
    if (effectiveCycle !== null && ball.cycle !== effectiveCycle) continue;
    const prev = bySeq.get(ball.seq);
    if (prev) {
      // Preserve async commentary already patched onto an earlier copy of this seq
      bySeq.set(ball.seq, {
        ...ball,
        commentary: ball.commentary || prev.commentary,
        commentarySource: ball.commentarySource ?? prev.commentarySource,
      });
    } else {
      bySeq.set(ball.seq, ball);
    }
  }

  // Apply any commentary events that arrived while initial REST hydration was in flight
  if (pendingCommentary && pendingCommentary.size > 0) {
    for (const [seq, pending] of pendingCommentary.entries()) {
      const target = bySeq.get(seq);
      if (target) {
        bySeq.set(seq, {
          ...target,
          commentary: pending.commentary,
          commentarySource: pending.source,
        });
        pendingCommentary.delete(seq);
      }
    }
  }

  const sorted = Array.from(bySeq.values()).sort((a, b) => a.seq - b.seq);
  return sorted.length > MAX_BALLS ? sorted.slice(-MAX_BALLS) : sorted;
}

function appendChatMessage(
  existing: ChatMessage[] | undefined,
  incoming: ChatMessage
): ChatMessage[] {
  const list = existing ?? [];
  if (list.some((item) => item.id === incoming.id)) {
    return list;
  }
  const next = [...list, incoming];
  return next.length > MAX_CHAT_CACHE ? next.slice(-MAX_CHAT_CACHE) : next;
}

function mergeInningsSummary(
  match: MatchSummary,
  summary: AiInningsSummary
): MatchSummary {
  const existing = match.inningsSummaries ?? [];
  const filtered = existing.filter((item) => item.innings !== summary.innings);
  const next = [...filtered, summary].sort((a, b) => a.innings - b.innings);
  return {
    ...match,
    inningsSummaries: next,
  };
}

export function useMatchSocket(
  matchId: string | null,
  options: UseMatchSocketOptions = {}
): UseMatchSocketResult {
  const [trackedMatchId, setTrackedMatchId] = useState(matchId);
  const [connectionState, setConnectionState] =
    useState<ConnectionState>('connecting');
  const [match, setMatch] = useState<MatchSummary | null>(null);
  const [balls, setBalls] = useState<LiveBall[]>([]);
  const [lastSeq, setLastSeq] = useState<number>(() => getStoredLastSeq(matchId));
  const [replayedCount, setReplayedCount] = useState(0);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const [lastEventAt, setLastEventAt] = useState<string | null>(null);

  // Reset UI state during render on matchId change instead of synchronously inside useEffect
  if (trackedMatchId !== matchId) {
    setTrackedMatchId(matchId);
    setConnectionState('connecting');
    setMatch(null);
    setBalls([]);
    setLastSeq(getStoredLastSeq(matchId));
    setReplayedCount(0);
    setReconnectAttempt(0);
    setLastEventAt(null);
  }

  const lastSeqRef = useRef<number>(getStoredLastSeq(matchId));
  const ballsRef = useRef<LiveBall[]>([]);
  const seenSeqsRef = useRef<Set<number>>(new Set());
  const pendingCommentaryRef = useRef<Map<number, PendingCommentary>>(new Map());
  const activeCycleRef = useRef<number | null>(null);
  const hasHydratedRef = useRef(false);
  const expectingReplayRef = useRef(false);
  const replayCountRef = useRef(0);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef(0);
  const disposedRef = useRef(false);
  const hydrationAbortRef = useRef<AbortController | null>(null);
  const connectRef = useRef<() => void>(() => {});
  const callbacksRef = useRef<UseMatchSocketOptions>(options);

  useEffect(() => {
    callbacksRef.current = options;
  });

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const persistCursor = useCallback(
    (nextSeq: number) => {
      if (!matchId) {
        return;
      }
      lastSeqRef.current = nextSeq;
      setStoredLastSeq(matchId, nextSeq);
      setLastSeq(nextSeq);
    },
    [matchId]
  );

  // Hydrate recent deliveries relative to lastSeq (avoids old-cycle `since=0&limit=30` trap)
  const hydrateRecentBalls = useCallback(
    async (targetSeq: number, targetCycle: number | null) => {
      if (!matchId || hasHydratedRef.current || targetSeq <= 0) {
        return;
      }

      hasHydratedRef.current = true;
      hydrationAbortRef.current?.abort();
      const controller = new AbortController();
      hydrationAbortRef.current = controller;

      try {
        const since = Math.max(0, targetSeq - 24);
        const res = await fetchBalls(matchId, { since, limit: 30 });
        if (disposedRef.current || controller.signal.aborted) {
          return;
        }

        const fetched: LiveBall[] = res.balls.map((ball) => ({
          ...ball,
          commentarySource: ball.commentarySource ?? undefined,
        }));
        const effectiveCycle =
          targetCycle ??
          activeCycleRef.current ??
          (fetched.length > 0 ? fetched[fetched.length - 1].cycle : null);

        const filtered =
          effectiveCycle !== null
            ? fetched.filter((ball) => ball.cycle === effectiveCycle)
            : fetched;

        if (filtered.length > 0) {
          const merged = mergeBalls(
            ballsRef.current,
            filtered,
            effectiveCycle,
            pendingCommentaryRef.current
          );
          ballsRef.current = merged;
          for (const ball of merged) {
            seenSeqsRef.current.add(ball.seq);
          }
          setBalls(merged);

          const maxHydratedSeq = merged[merged.length - 1].seq;
          if (maxHydratedSeq > lastSeqRef.current) {
            persistCursor(maxHydratedSeq);
          }
        }
      } catch {
        // Allow retry on a later snapshot if initial hydration failed transiently
        if (!controller.signal.aborted) {
          hasHydratedRef.current = false;
        }
      }
    },
    [matchId, persistCursor]
  );

  useEffect(() => {
    const pendingCommentary = pendingCommentaryRef.current;
    if (!matchId) {
      disposedRef.current = true;
      lastSeqRef.current = 0;
      ballsRef.current = [];
      seenSeqsRef.current.clear();
      pendingCommentary.clear();
      activeCycleRef.current = null;
      hasHydratedRef.current = false;
      replayCountRef.current = 0;
      reconnectAttemptRef.current = 0;
      connectRef.current = () => {};
      clearReconnectTimer();
      hydrationAbortRef.current?.abort();
      return;
    }

    disposedRef.current = false;
    const storedSeq = getStoredLastSeq(matchId);
    lastSeqRef.current = storedSeq;
    ballsRef.current = [];
    seenSeqsRef.current.clear();
    pendingCommentary.clear();
    activeCycleRef.current = null;
    hasHydratedRef.current = false;
    replayCountRef.current = 0;
    reconnectAttemptRef.current = 0;

    const scheduleReconnect = () => {
      if (disposedRef.current) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setConnectionState('offline');
        return;
      }

      clearReconnectTimer();
      const attempt = reconnectAttemptRef.current;
      const baseDelay =
        BACKOFF_STEPS_MS[Math.min(attempt, BACKOFF_STEPS_MS.length - 1)];
      const jitter = Math.floor(Math.random() * 300);

      reconnectAttemptRef.current = attempt + 1;
      setReconnectAttempt(reconnectAttemptRef.current);
      setConnectionState('reconnecting');

      reconnectTimerRef.current = window.setTimeout(() => {
        reconnectTimerRef.current = null;
        connectRef.current();
      }, baseDelay + jitter);
    };

    const connect = () => {
      if (disposedRef.current) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setConnectionState('offline');
        return;
      }

      clearReconnectTimer();

      // Detach handlers from any previous socket before closing so StrictMode/reconnects
      // never trigger phantom backoff loops from the old socket's onclose event
      const previous = wsRef.current;
      if (previous) {
        previous.onopen = null;
        previous.onmessage = null;
        previous.onerror = null;
        previous.onclose = null;
        wsRef.current = null;
        if (
          previous.readyState === WebSocket.OPEN ||
          previous.readyState === WebSocket.CONNECTING
        ) {
          previous.close(1000, 'reconnect');
        }
      }

      const since = lastSeqRef.current > 0 ? lastSeqRef.current : undefined;
      expectingReplayRef.current = since !== undefined;
      replayCountRef.current = 0;
      setReplayedCount(0);
      setConnectionState(
        reconnectAttemptRef.current > 0 ? 'reconnecting' : 'connecting'
      );

      const ws = new WebSocket(buildWsUrl(matchId, since));
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposedRef.current || wsRef.current !== ws) {
          ws.onopen = null;
          ws.onmessage = null;
          ws.onerror = null;
          ws.onclose = null;
          ws.close(1000, 'stale');
          return;
        }
        reconnectAttemptRef.current = 0;
        setReconnectAttempt(0);
      };

      ws.onmessage = (event) => {
        if (disposedRef.current || wsRef.current !== ws) return;

        let msg: WsServerMessage;
        try {
          msg = JSON.parse(String(event.data)) as WsServerMessage;
        } catch {
          return;
        }

        if (!msg || typeof msg.type !== 'string') {
          return;
        }

        setLastEventAt(new Date().toISOString());

        switch (msg.type) {
          case 'ball': {
            const incomingBall: LiveBall = {
              matchId: msg.matchId,
              cycle: msg.cycle,
              seq: msg.seq,
              innings: msg.innings,
              over: msg.over,
              ballInOver: msg.ballInOver,
              overLabel: msg.overLabel,
              batter: msg.batter,
              nonStriker: msg.nonStriker,
              bowler: msg.bowler,
              runsOffBat: msg.runsOffBat,
              extraRuns: msg.extraRuns,
              extraType: msg.extraType,
              runs: msg.runs,
              isLegal: msg.isLegal,
              isWicket: msg.isWicket,
              dismissalType: msg.dismissalType,
              description: msg.description,
              commentary: msg.commentary,
              commentarySource: msg.commentarySource ?? undefined,
              scoreAfter: msg.scoreAfter,
              overCompleted: msg.overCompleted,
              inningsCompleted: msg.inningsCompleted,
              matchCompleted: msg.matchCompleted,
              timestamp: msg.timestamp,
            };

            const cycleChanged =
              activeCycleRef.current !== null &&
              incomingBall.cycle > activeCycleRef.current;

            if (cycleChanged) {
              seenSeqsRef.current.clear();
              pendingCommentaryRef.current.clear();
              ballsRef.current = [];
              activeCycleRef.current = incomingBall.cycle;
            } else if (activeCycleRef.current === null) {
              activeCycleRef.current = incomingBall.cycle;
            }

            if (seenSeqsRef.current.has(incomingBall.seq)) {
              break;
            }
            seenSeqsRef.current.add(incomingBall.seq);

            const merged = mergeBalls(
              ballsRef.current,
              [incomingBall],
              activeCycleRef.current,
              pendingCommentaryRef.current
            );
            ballsRef.current = merged;
            setBalls(merged);

            if (incomingBall.seq > lastSeqRef.current) {
              persistCursor(incomingBall.seq);
            }

            // Live broadcasts attach `score`; replayed balls omit it and sync on `snapshot`
            if (msg.score) {
              setMatch(msg.score);
              queryClient.setQueryData(queryKeys.match(matchId), msg.score);
            }

            if (expectingReplayRef.current) {
              setConnectionState('replaying');
              replayCountRef.current += 1;
              setReplayedCount(replayCountRef.current);
            } else {
              callbacksRef.current.onLiveBall?.(incomingBall, msg.score);
            }
            break;
          }

          case 'replay_done': {
            expectingReplayRef.current = false;
            if (msg.lastSeq > lastSeqRef.current) {
              persistCursor(msg.lastSeq);
            }
            setConnectionState('live');
            break;
          }

          case 'snapshot': {
            const snapshotLastSeq = msg.lastSeq ?? msg.match?.lastSeq ?? 0;

            // Stale-cursor safety: if the backend DB was wiped/reseeded, reset local cursor
            if (snapshotLastSeq < lastSeqRef.current) {
              persistCursor(snapshotLastSeq);
              seenSeqsRef.current.clear();
              pendingCommentaryRef.current.clear();
              ballsRef.current = [];
              setBalls([]);
              hasHydratedRef.current = false;
              replayCountRef.current = 0;
              setReplayedCount(0);
            } else if (snapshotLastSeq > lastSeqRef.current) {
              persistCursor(snapshotLastSeq);
            }

            if (msg.match) {
              if (
                activeCycleRef.current !== null &&
                msg.match.cycle !== activeCycleRef.current
              ) {
                seenSeqsRef.current.clear();
                pendingCommentaryRef.current.clear();
                ballsRef.current = [];
                setBalls([]);
                hasHydratedRef.current = false;
              }
              activeCycleRef.current = msg.match.cycle;
              setMatch(msg.match);
              queryClient.setQueryData(queryKeys.match(matchId), msg.match);
            }

            // Also hydrate when partial replay returned only a handful of missed balls
            if (
              ballsRef.current.length < 24 &&
              snapshotLastSeq > ballsRef.current.length
            ) {
              void hydrateRecentBalls(
                snapshotLastSeq,
                msg.match?.cycle ?? activeCycleRef.current
              );
            }

            if (!expectingReplayRef.current) {
              setConnectionState('live');
            }
            break;
          }

          case 'commentary': {
            const idx = ballsRef.current.findIndex((b) => b.seq === msg.seq);
            if (idx === -1) {
              // Stash commentary arriving before initial ball hydration completes
              const pending = pendingCommentaryRef.current;
              if (!pending.has(msg.seq) && pending.size >= MAX_PENDING_COMMENTARY) {
                const oldestSeq = pending.keys().next().value;
                if (oldestSeq !== undefined) {
                  pending.delete(oldestSeq);
                }
              }
              pending.set(msg.seq, {
                commentary: msg.commentary,
                source: msg.source,
              });
              break;
            }
            pendingCommentaryRef.current.delete(msg.seq);
            const next = ballsRef.current.slice();
            next[idx] = {
              ...next[idx],
              commentary: msg.commentary,
              commentarySource: msg.source,
            };
            ballsRef.current = next;
            setBalls(next);
            break;
          }

          case 'chat': {
            // Only append when chat history is already cached so staleTime never hides old messages
            queryClient.setQueriesData<ChatMessage[]>(
              { queryKey: queryKeys.chat(matchId) },
              (prev) => (prev ? appendChatMessage(prev, msg.message) : prev)
            );
            break;
          }

          case 'over_scored': {
            void queryClient.invalidateQueries({
              queryKey: queryKeys.leaderboard(matchId),
            });
            void queryClient.invalidateQueries({
              queryKey: ['predictions', matchId],
            });
            void queryClient.invalidateQueries({
              queryKey: queryKeys.scorecard(matchId),
            });
            callbacksRef.current.onOverScored?.(msg);
            break;
          }

          case 'innings_summary': {
            if (msg.matchId !== matchId) {
              break;
            }
            setMatch((prev) =>
              prev ? mergeInningsSummary(prev, msg.summary) : prev
            );
            queryClient.setQueryData<MatchSummary | undefined>(
              queryKeys.match(matchId),
              (prev) => (prev ? mergeInningsSummary(prev, msg.summary) : prev)
            );
            break;
          }

          case 'match_reset': {
            const resetMatch: MatchSummary = {
              ...msg.match,
              inningsSummaries: msg.match.inningsSummaries ?? [],
            };
            activeCycleRef.current = resetMatch.cycle;
            setMatch(resetMatch);
            queryClient.setQueryData(queryKeys.match(matchId), resetMatch);
            seenSeqsRef.current.clear();
            pendingCommentaryRef.current.clear();
            ballsRef.current = [];
            setBalls([]);
            hasHydratedRef.current = true;
            replayCountRef.current = 0;
            setReplayedCount(0);
            if (msg.match.lastSeq > lastSeqRef.current) {
              persistCursor(msg.match.lastSeq);
            }
            void queryClient.invalidateQueries({ queryKey: queryKeys.matches });
            void queryClient.invalidateQueries({
              queryKey: queryKeys.match(matchId),
            });
            void queryClient.invalidateQueries({
              queryKey: queryKeys.scorecard(matchId),
            });
            void queryClient.invalidateQueries({
              queryKey: ['predictions', matchId],
            });
            callbacksRef.current.onMatchReset?.(msg);
            break;
          }
        }
      };

      ws.onerror = () => {
        // Close handler owns teardown and backoff scheduling
      };

      ws.onclose = (event) => {
        if (disposedRef.current || wsRef.current !== ws) return;
        wsRef.current = null;
        // Stop retrying on terminal server policy closes (e.g., unknown_match / invalid_url)
        if (event.code === 1008) {
          clearReconnectTimer();
          setConnectionState('offline');
          return;
        }
        scheduleReconnect();
      };
    };

    connectRef.current = connect;

    const handleOffline = () => {
      clearReconnectTimer();
      setConnectionState('offline');
    };

    const handleOnline = () => {
      if (disposedRef.current) return;
      reconnectAttemptRef.current = 0;
      setReconnectAttempt(0);
      connect();
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    connect();

    // StrictMode unmount cleanup: detach listeners and close socket without triggering retries
    return () => {
      disposedRef.current = true;
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      clearReconnectTimer();
      hydrationAbortRef.current?.abort();
      pendingCommentary.clear();

      const active = wsRef.current;
      if (active) {
        active.onopen = null;
        active.onmessage = null;
        active.onerror = null;
        active.onclose = null;
        wsRef.current = null;
        if (
          active.readyState === WebSocket.OPEN ||
          active.readyState === WebSocket.CONNECTING
        ) {
          active.close(1000, 'unmount');
        }
      }
    };
  }, [matchId, clearReconnectTimer, hydrateRecentBalls, persistCursor]);

  const manualReconnect = useCallback(() => {
    if (!matchId) {
      return;
    }
    reconnectAttemptRef.current = 0;
    setReconnectAttempt(0);
    clearReconnectTimer();
    connectRef.current();
  }, [matchId, clearReconnectTimer]);

  return {
    connectionState,
    match,
    balls,
    lastSeq,
    replayedCount,
    reconnectAttempt,
    lastEventAt,
    manualReconnect,
  };
}
