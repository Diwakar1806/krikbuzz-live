import { WebSocket } from 'ws';
import Ball from '../models/Ball.js';
import Match from '../models/Match.js';
import { serializeBall } from '../utils/scorecard.js';

const HEARTBEAT_INTERVAL_MS = 30_000;
const MAX_REPLAY_BUFFER = 500;
const MAX_EVENT_BUFFER = 200;
const MATCH_CACHE_TTL_MS = 60_000;
const NEGATIVE_MATCH_CACHE_TTL_MS = 10_000;
const MAX_MATCH_CACHE_ENTRIES = 500;
const SHUTDOWN_TERMINATE_MS = 1_500;
const MATCH_ID_REGEX = /^[a-z0-9_-]{1,40}$/i;

// Maps matchId -> Set<WebSocket> for O(subscribers) room fan-out
const rooms = new Map();
// Short-TTL match existence cache avoids hammering MongoDB during reconnect storms
const knownMatches = new Map();
let heartbeatTimer = null;
let activeWss = null;
let shutdownTerminateTimer = null;

function addSocketToRoom(matchId, ws) {
  let room = rooms.get(matchId);
  if (!room) {
    room = new Set();
    rooms.set(matchId, room);
  }
  room.add(ws);
}

function removeSocketFromRoom(ws) {
  const room = rooms.get(ws.matchId);
  if (!room) {
    return;
  }
  room.delete(ws);
  if (room.size === 0) {
    rooms.delete(ws.matchId);
  }
}

function discardBuffers(ws) {
  ws.replayBuffer = [];
  ws.eventBuffer = [];
}

function parseSinceParam(rawValue) {
  if (rawValue === null || rawValue === '') {
    return { hasSince: false, since: 0 };
  }
  if (!/^\d+$/.test(rawValue)) {
    return { hasSince: false, since: 0 };
  }
  const parsed = Number(rawValue);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    return { hasSince: false, since: 0 };
  }
  return { hasSince: true, since: parsed };
}

function clearHeartbeat() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
}

async function matchExistsCached(matchId) {
  const now = Date.now();
  const cached = knownMatches.get(matchId);
  if (cached && cached.expiresAt > now) {
    return cached.exists;
  }

  const exists = Boolean(await Match.exists({ id: matchId }));

  if (knownMatches.size >= MAX_MATCH_CACHE_ENTRIES) {
    for (const [key, entry] of knownMatches.entries()) {
      if (entry.expiresAt <= now) {
        knownMatches.delete(key);
      }
    }
    if (knownMatches.size >= MAX_MATCH_CACHE_ENTRIES) {
      const oldestKey = knownMatches.keys().next().value;
      if (oldestKey !== undefined) {
        knownMatches.delete(oldestKey);
      }
    }
  }

  knownMatches.set(matchId, {
    exists,
    expiresAt: now + (exists ? MATCH_CACHE_TTL_MS : NEGATIVE_MATCH_CACHE_TTL_MS),
  });
  return exists;
}

/**
 * Attach room management, bounded gapless reconnect replay, ordered event buffering,
 * and heartbeat monitoring to the ws server.
 */
export function initWsHub(wss, { getMatchSummary }) {
  activeWss = wss;

  wss.on('connection', async (ws, req) => {
    ws.isAlive = true;
    ws.replayBuffer = [];
    ws.eventBuffer = [];
    ws.mode = 'live';
    ws.lastSentSeq = 0;

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('error', (err) => {
      console.error(
        `WebSocket client error (${ws.matchId || 'unassigned'}):`,
        err?.message || 'Unknown error'
      );
    });

    ws.on('close', () => {
      discardBuffers(ws);
      removeSocketFromRoom(ws);
    });

    let matchId;
    let hasSince;
    let since;
    try {
      const url = new URL(req.url || '/ws', 'http://localhost');
      matchId = (url.searchParams.get('matchId') ?? 'demo').trim() || 'demo';
      ({ hasSince, since } = parseSinceParam(url.searchParams.get('since')));
    } catch {
      ws.close(1008, 'invalid_url');
      return;
    }

    if (!MATCH_ID_REGEX.test(matchId)) {
      ws.close(1008, 'unknown_match');
      return;
    }

    try {
      const exists = await matchExistsCached(matchId);
      if (ws.readyState !== WebSocket.OPEN) {
        return;
      }
      if (!exists) {
        ws.close(1008, 'unknown_match');
        return;
      }

      ws.matchId = matchId;
      // Start ALL sockets in 'replaying' mode before joining the room so balls and events
      // arriving during the initial DB lookup never arrive ahead of snapshot/replay
      ws.mode = 'replaying';
      ws.lastSentSeq = hasSince ? since : 0;
      addSocketToRoom(matchId, ws);

      if (hasSince) {
        // Fetch missed balls and current snapshot while live arrivals accumulate in buffers
        const [missedDocs, matchSummary] = await Promise.all([
          Ball.find({ matchId, seq: { $gt: since } }).sort({ seq: 1 }).lean(),
          getMatchSummary(matchId),
        ]);

        if (ws.readyState !== WebSocket.OPEN) {
          discardBuffers(ws);
          return;
        }

        // Clamp stale future cursors (e.g., DB reset or ?since=99999) so live balls aren't dropped
        if (matchSummary && ws.lastSentSeq > matchSummary.lastSeq) {
          ws.lastSentSeq = matchSummary.lastSeq;
        }

        // 1. Send persisted missed balls strictly in ascending seq order
        for (const doc of missedDocs) {
          if (ws.readyState !== WebSocket.OPEN) {
            discardBuffers(ws);
            return;
          }
          const ball = serializeBall(doc);
          if (ball.seq > ws.lastSentSeq) {
            ws.send(JSON.stringify({ type: 'ball', ...ball }));
            ws.lastSentSeq = ball.seq;
          }
        }

        // 2. Drain buffered live balls synchronously before flipping to 'live'
        //    so no ball can slip between DB replay and live streaming or duplicate
        while (ws.replayBuffer.length > 0) {
          if (ws.readyState !== WebSocket.OPEN) {
            discardBuffers(ws);
            return;
          }
          const pending = ws.replayBuffer;
          ws.replayBuffer = [];
          pending.sort((a, b) => a.seq - b.seq);

          for (const event of pending) {
            if (ws.readyState !== WebSocket.OPEN) {
              discardBuffers(ws);
              return;
            }
            if (event.seq > ws.lastSentSeq) {
              ws.send(JSON.stringify(event));
              ws.lastSentSeq = event.seq;
            }
          }
        }

        if (ws.readyState !== WebSocket.OPEN) {
          discardBuffers(ws);
          return;
        }

        ws.send(
          JSON.stringify({
            type: 'replay_done',
            matchId,
            lastSeq: ws.lastSentSeq,
          })
        );

        // Never report a snapshot lastSeq below already-drained live balls (avoids client reset)
        const snapshotLastSeq = Math.max(matchSummary?.lastSeq ?? 0, ws.lastSentSeq);
        ws.send(
          JSON.stringify({
            type: 'snapshot',
            match: matchSummary,
            lastSeq: snapshotLastSeq,
          })
        );

        ws.mode = 'live';
        ws.replayBuffer = [];

        // 3. Flush non-ball events (commentary, chat, over_scored, match_reset) in FIFO order
        while (ws.eventBuffer.length > 0) {
          const pendingEvents = ws.eventBuffer;
          ws.eventBuffer = [];
          for (const serializedEvent of pendingEvents) {
            if (ws.readyState !== WebSocket.OPEN) {
              discardBuffers(ws);
              return;
            }
            ws.send(serializedEvent);
          }
        }
      } else {
        const matchSummary = await getMatchSummary(matchId);
        if (ws.readyState !== WebSocket.OPEN) {
          discardBuffers(ws);
          return;
        }

        ws.lastSentSeq = matchSummary?.lastSeq ?? 0;
        ws.send(
          JSON.stringify({
            type: 'snapshot',
            match: matchSummary,
            lastSeq: ws.lastSentSeq,
          })
        );

        // Drain balls received during getMatchSummary strictly after snapshot.lastSeq
        while (ws.replayBuffer.length > 0) {
          if (ws.readyState !== WebSocket.OPEN) {
            discardBuffers(ws);
            return;
          }
          const pending = ws.replayBuffer;
          ws.replayBuffer = [];
          pending.sort((a, b) => a.seq - b.seq);

          for (const event of pending) {
            if (ws.readyState !== WebSocket.OPEN) {
              discardBuffers(ws);
              return;
            }
            if (event.seq > ws.lastSentSeq) {
              ws.send(JSON.stringify(event));
              ws.lastSentSeq = event.seq;
            }
          }
        }

        if (ws.readyState !== WebSocket.OPEN) {
          discardBuffers(ws);
          return;
        }

        ws.mode = 'live';
        ws.replayBuffer = [];

        // Flush non-ball events (commentary, chat, over_scored, match_reset) in FIFO order
        while (ws.eventBuffer.length > 0) {
          const pendingEvents = ws.eventBuffer;
          ws.eventBuffer = [];
          for (const serializedEvent of pendingEvents) {
            if (ws.readyState !== WebSocket.OPEN) {
              discardBuffers(ws);
              return;
            }
            ws.send(serializedEvent);
          }
        }
      }
    } catch (err) {
      console.error(
        `WebSocket init/replay error (${matchId}):`,
        err?.message || 'Unknown error'
      );
      discardBuffers(ws);
      ws.mode = 'closing';
      removeSocketFromRoom(ws);
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close(1011, 'replay_error');
      }
    }
  });

  wss.on('error', (err) => {
    console.error('WebSocket server error:', err?.message || 'Unknown error');
  });

  wss.on('close', () => {
    clearHeartbeat();
  });

  // Ping every 30s and terminate unresponsive sockets to keep 50+ connections healthy
  clearHeartbeat();
  heartbeatTimer = setInterval(() => {
    for (const room of rooms.values()) {
      for (const ws of room) {
        if (!ws.isAlive) {
          discardBuffers(ws);
          removeSocketFromRoom(ws);
          ws.terminate();
          continue;
        }
        ws.isAlive = false;
        ws.ping();
      }
    }
  }, HEARTBEAT_INTERVAL_MS);
  heartbeatTimer.unref?.();

  return {
    close: closeAll,
    closeAll,
  };
}

/**
 * Broadcast one newly persisted ball to all subscribers of matchId.
 * Serializes JSON ONCE outside the loop with zero per-client DB queries.
 */
export function broadcastBall(matchId, ballObj, matchSummary) {
  const room = rooms.get(matchId);
  if (!room || room.size === 0) {
    return;
  }

  const event = {
    type: 'ball',
    ...ballObj,
    score: matchSummary,
  };
  const serialized = JSON.stringify(event);

  for (const ws of room) {
    if (ws.readyState !== WebSocket.OPEN) {
      continue;
    }
    if (ws.mode === 'replaying') {
      if (ws.replayBuffer.length >= MAX_REPLAY_BUFFER) {
        discardBuffers(ws);
        ws.mode = 'closing';
        removeSocketFromRoom(ws);
        ws.close(1011, 'replay_overflow');
        continue;
      }
      ws.replayBuffer.push(event);
      continue;
    }
    if (ws.mode === 'live' && ballObj.seq > ws.lastSentSeq) {
      ws.lastSentSeq = ballObj.seq;
      ws.send(serialized);
    }
  }
}

/**
 * Broadcast arbitrary match-scoped events (chat, commentary, over_scored, match_reset).
 * Buffers events FIFO while a socket is replaying so they arrive after missed balls/snapshot.
 */
export function broadcastEvent(matchId, eventObj) {
  const room = rooms.get(matchId);
  if (!room || room.size === 0) {
    return;
  }

  const serialized = JSON.stringify(eventObj);
  for (const ws of room) {
    if (ws.readyState !== WebSocket.OPEN) {
      continue;
    }
    if (ws.mode === 'replaying') {
      if (ws.eventBuffer.length >= MAX_EVENT_BUFFER) {
        discardBuffers(ws);
        ws.mode = 'closing';
        removeSocketFromRoom(ws);
        ws.close(1011, 'replay_overflow');
        continue;
      }
      ws.eventBuffer.push(serialized);
      continue;
    }
    if (ws.mode === 'live') {
      ws.send(serialized);
    }
  }
}

/**
 * Return open WebSocket subscriber count for a match (used to protect Groq quota in M6).
 */
export function getClientCount(matchId) {
  const room = rooms.get(matchId);
  if (!room) {
    return 0;
  }
  let count = 0;
  for (const ws of room) {
    if (ws.readyState === WebSocket.OPEN) {
      count += 1;
    }
  }
  return count;
}

/**
 * Alias returning active open WebSocket viewers in a match room (used by multi-match simulator).
 */
export function getRoomSize(matchId) {
  return getClientCount(matchId);
}

export function shutdownWsHub() {
  clearHeartbeat();
  rooms.clear();
  knownMatches.clear();
}

/**
 * Gracefully close all connected WebSocket clients and stop heartbeat monitoring.
 */
export function closeAll() {
  shutdownWsHub();

  if (shutdownTerminateTimer) {
    clearTimeout(shutdownTerminateTimer);
    shutdownTerminateTimer = null;
  }

  const wss = activeWss;
  activeWss = null;
  if (!wss) {
    return;
  }

  for (const client of wss.clients) {
    discardBuffers(client);
    if (
      client.readyState === WebSocket.OPEN ||
      client.readyState === WebSocket.CONNECTING
    ) {
      client.close(1001, 'server_shutdown');
    }
  }

  shutdownTerminateTimer = setTimeout(() => {
    shutdownTerminateTimer = null;
    for (const client of wss.clients) {
      if (client.readyState !== WebSocket.CLOSED) {
        client.terminate();
      }
    }
  }, SHUTDOWN_TERMINATE_MS);
  shutdownTerminateTimer.unref?.();

  wss.close();
}
