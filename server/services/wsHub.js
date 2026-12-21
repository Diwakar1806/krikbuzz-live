import { WebSocket } from 'ws';
import Ball from '../models/Ball.js';
import { serializeBall } from '../utils/scorecard.js';

const HEARTBEAT_INTERVAL_MS = 30_000;

// Maps matchId -> Set<WebSocket> for O(subscribers) room fan-out
const rooms = new Map();
let heartbeatTimer = null;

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

/**
 * Attach room management, gapless reconnect replay, and heartbeat to the ws server.
 */
export function initWsHub(wss, { getMatchSummary }) {
  wss.on('connection', async (ws, req) => {
    const url = new URL(req.url || '/ws', 'http://localhost');
    const matchId = url.searchParams.get('matchId')?.trim() || 'demo';
    const { hasSince, since } = parseSinceParam(url.searchParams.get('since'));

    ws.matchId = matchId;
    ws.isAlive = true;
    // Mark replaying sockets so broadcastBall buffers live arrivals during DB lookup
    ws.mode = hasSince ? 'replaying' : 'live';
    ws.replayBuffer = [];
    ws.lastSentSeq = hasSince ? since : 0;

    addSocketToRoom(matchId, ws);

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('error', (err) => {
      console.error(`WebSocket client error (${matchId}):`, err.message);
    });

    ws.on('close', () => {
      removeSocketFromRoom(ws);
    });

    try {
      if (hasSince) {
        // Fetch missed balls and current snapshot while live arrivals accumulate in replayBuffer
        const [missedDocs, matchSummary] = await Promise.all([
          Ball.find({ matchId, seq: { $gt: since } }).sort({ seq: 1 }).lean(),
          getMatchSummary(matchId),
        ]);

        if (ws.readyState !== WebSocket.OPEN) {
          return;
        }

        // 1. Send persisted missed balls strictly in ascending seq order
        for (const doc of missedDocs) {
          if (ws.readyState !== WebSocket.OPEN) {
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
            return;
          }
          const pending = ws.replayBuffer;
          ws.replayBuffer = [];
          pending.sort((a, b) => a.seq - b.seq);

          for (const event of pending) {
            if (event.seq > ws.lastSentSeq) {
              ws.send(JSON.stringify(event));
              ws.lastSentSeq = event.seq;
            }
          }
        }

        ws.mode = 'live';
        ws.replayBuffer = [];

        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'replay_done',
              matchId,
              lastSeq: ws.lastSentSeq,
            })
          );
          ws.send(
            JSON.stringify({
              type: 'snapshot',
              match: matchSummary,
              lastSeq: matchSummary?.lastSeq ?? ws.lastSentSeq,
            })
          );
        }
      } else {
        const matchSummary = await getMatchSummary(matchId);
        if (ws.readyState !== WebSocket.OPEN) {
          return;
        }
        if (matchSummary && matchSummary.lastSeq > ws.lastSentSeq) {
          ws.lastSentSeq = matchSummary.lastSeq;
        }
        ws.send(
          JSON.stringify({
            type: 'snapshot',
            match: matchSummary,
            lastSeq: matchSummary?.lastSeq ?? ws.lastSentSeq,
          })
        );
      }
    } catch (err) {
      console.error(`WebSocket init/replay error (${matchId}):`, err.message);
      ws.mode = 'live';
      ws.replayBuffer = [];
    }
  });

  wss.on('error', (err) => {
    console.error('WebSocket server error:', err.message);
  });

  // Ping every 30s and terminate unresponsive sockets to keep 50+ connections healthy
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
  }
  heartbeatTimer = setInterval(() => {
    for (const room of rooms.values()) {
      for (const ws of room) {
        if (!ws.isAlive) {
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
      ws.replayBuffer.push(event);
      continue;
    }
    if (ballObj.seq > ws.lastSentSeq) {
      ws.lastSentSeq = ballObj.seq;
      ws.send(serialized);
    }
  }
}

/**
 * Broadcast arbitrary match-scoped events (chat, commentary, match_reset).
 */
export function broadcastEvent(matchId, eventObj) {
  const room = rooms.get(matchId);
  if (!room || room.size === 0) {
    return;
  }

  const serialized = JSON.stringify(eventObj);
  for (const ws of room) {
    if (ws.readyState === WebSocket.OPEN) {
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

export function shutdownWsHub() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  rooms.clear();
}
