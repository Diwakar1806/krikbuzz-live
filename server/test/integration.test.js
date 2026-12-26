import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';

const BASE_URL = (process.env.TEST_BASE_URL || 'http://localhost:5000').replace(/\/+$/, '');
const WS_BASE_URL = BASE_URL.replace(/^http/i, 'ws');
const ALLOWED_ORIGIN = 'http://localhost:5173';
const LOCAL_TEST_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function isLocalTargetUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return LOCAL_TEST_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

// AUD-02: Prevent accidental production DB pollution — integration tests create disposable
// fan accounts, predictions, and chat messages and must target localhost or disposable staging.
if (!isLocalTargetUrl(BASE_URL) && process.env.ALLOW_REMOTE_INTEGRATION !== '1') {
  console.error(
    `[integration] REFUSED: ${BASE_URL} is not localhost. Integration tests create disposable accounts, predictions, and chat messages and must only target a local or disposable staging database. Set ALLOW_REMOTE_INTEGRATION=1 only for disposable staging.`
  );
  process.exit(1);
}

async function checkServerReachable() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`${BASE_URL}/api/health`, { signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

// AUD-01: Integration gate is strict (non-zero exit) by default unless ALLOW_SKIP_INTEGRATION=1.
const serverUp = await checkServerReachable();
const allowSkip = process.env.ALLOW_SKIP_INTEGRATION === '1';
const skipReason = serverUp
  ? false
  : `No server reachable at ${BASE_URL}. Start it first (cd server && npm start) or set TEST_BASE_URL.`;

if (!serverUp) {
  if (allowSkip) {
    console.warn(`[integration] SKIPPING (ALLOW_SKIP_INTEGRATION=1): ${skipReason}`);
  } else {
    console.error(`[integration] REQUIRED GATE FAILED: ${skipReason}`);
    process.exit(1);
  }
}

async function apiJson(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, options);
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { res, data };
}

function connectWs(query = '?matchId=demo') {
  return new WebSocket(`${WS_BASE_URL}/ws${query}`);
}

function waitForMessage(ws, predicate, timeoutMs = 10_000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Timed out waiting for WS message after ${timeoutMs}ms`));
    }, timeoutMs);

    const onMessage = (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (predicate(msg)) {
        cleanup();
        resolve(msg);
      }
    };

    const onError = (err) => {
      cleanup();
      reject(err);
    };

    const onClose = (code, reason) => {
      cleanup();
      reject(new Error(`WS closed unexpectedly (${code}: ${reason.toString()})`));
    };

    function cleanup() {
      clearTimeout(timer);
      ws.off('message', onMessage);
      ws.off('error', onError);
      ws.off('close', onClose);
    }

    ws.on('message', onMessage);
    ws.on('error', onError);
    ws.on('close', onClose);
  });
}

function closeWsClean(ws) {
  return new Promise((resolve) => {
    if (ws.readyState === WebSocket.CLOSED) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, 1000);
    ws.once('close', () => {
      clearTimeout(timer);
      resolve();
    });
    ws.close(1000, 'test_done');
  });
}

const runStamp = Date.now();
const createdEmails = [];
const createdUserIds = [];

async function signupFreshFan(tag) {
  const email = `itest_${runStamp}_${tag}_${Math.floor(Math.random() * 10000)}@krikbuzz.test`;
  const password = 'TestPassword123!';
  const { res, data } = await apiJson('/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: `[ITEST] Fan ${tag}`, email, password, role: 'admin' }),
  });
  if (res.status === 201) {
    createdEmails.push(email);
    if (data?.user?.id) {
      createdUserIds.push(data.user.id);
    }
  }
  return { email, password, res, data };
}

describe('REST API & WebSocket Integration Suite', { skip: skipReason }, () => {
  // AUD-06: Clean up only disposable documents created by this integration run
  after(async () => {
    if (
      (createdEmails.length === 0 && createdUserIds.length === 0) ||
      (!isLocalTargetUrl(BASE_URL) && process.env.CLEANUP_TEST_DB !== '1')
    ) {
      return;
    }

    const { default: dotenv } = await import('dotenv');
    if (!process.env.MONGODB_URI) {
      dotenv.config({ path: new URL('../.env', import.meta.url) });
    }
    if (!process.env.MONGODB_URI) {
      console.warn('[integration] Cleanup skipped: MONGODB_URI is not set');
      return;
    }

    const { default: mongoose } = await import('mongoose');
    const [{ default: User }, { default: Prediction }, { default: ChatMessage }] =
      await Promise.all([
        import('../models/User.js'),
        import('../models/Prediction.js'),
        import('../models/ChatMessage.js'),
      ]);

    try {
      await mongoose.connect(process.env.MONGODB_URI, {
        serverSelectionTimeoutMS: 5000,
      });

      const userDocs =
        createdEmails.length > 0
          ? await User.find({ email: { $in: createdEmails } }).select('_id').lean()
          : [];
      const allIdStrings = new Set([
        ...createdUserIds,
        ...userDocs.map((u) => u._id.toString()),
      ]);
      const objectIds = Array.from(allIdStrings)
        .filter((id) => mongoose.isValidObjectId(id))
        .map((id) => new mongoose.Types.ObjectId(id));

      const [predRes, chatRes, userRes] = await Promise.all([
        objectIds.length > 0
          ? Prediction.deleteMany({ userId: { $in: objectIds } })
          : { deletedCount: 0 },
        objectIds.length > 0
          ? ChatMessage.deleteMany({ userId: { $in: objectIds } })
          : { deletedCount: 0 },
        createdEmails.length > 0
          ? User.deleteMany({ email: { $in: createdEmails } })
          : { deletedCount: 0 },
      ]);

      console.log(
        `[integration] Cleaned up users=${userRes.deletedCount} predictions=${predRes.deletedCount} chat=${chatRes.deletedCount}`
      );
    } catch (err) {
      console.warn(`[integration] Cleanup warning: ${err?.message || 'Unknown error'}`);
    } finally {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
    }
  });
  it('health, 404 JSON, malformed JSON, and invalid query params', async () => {
    const health = await apiJson('/api/health');
    assert.equal(health.res.status, 200);
    assert.deepEqual(health.data, { status: 'ok' });

    const notFound = await apiJson('/api/does-not-exist');
    assert.equal(notFound.res.status, 404);
    assert.ok(notFound.data?.error);

    const malformed = await apiJson('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    assert.equal(malformed.res.status, 400);
    assert.ok(malformed.data?.error);

    const badBalls = await apiJson('/api/matches/demo/balls?since=abc');
    assert.equal(badBalls.res.status, 400);

    const badChat = await apiJson('/api/matches/demo/chat?limit=abc');
    assert.equal(badChat.res.status, 400);
  });

  it('auth signup enforces fan role, rejects duplicate & >72-byte passwords, and enforces RBAC', async () => {
    const first = await signupFreshFan('auth');
    assert.equal(first.res.status, 201);
    assert.equal(first.data.user.role, 'fan');
    assert.ok(first.data.token);

    const dup = await apiJson('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Dup Fan',
        email: first.email,
        password: first.password,
      }),
    });
    assert.equal(dup.res.status, 409);

    const tooLongUtf8 = await apiJson('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Emoji Fan',
        email: `emoji_${Date.now()}@krikbuzz.test`,
        password: '😀'.repeat(20), // 80 UTF-8 bytes (> 72)
      }),
    });
    assert.equal(tooLongUtf8.res.status, 400);

    const badLogin = await apiJson('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: first.email, password: 'wrongpassword' }),
    });
    assert.equal(badLogin.res.status, 401);

    const unauthMe = await apiJson('/api/auth/me');
    assert.equal(unauthMe.res.status, 401);

    const authMe = await apiJson('/api/auth/me', {
      headers: { Authorization: `Bearer ${first.data.token}` },
    });
    assert.equal(authMe.res.status, 200);
    assert.equal(authMe.data.user.email, first.email);

    const unauthSim = await apiJson('/api/matches/demo/simulate', { method: 'POST' });
    assert.equal(unauthSim.res.status, 401);

    const fanSim = await apiJson('/api/matches/demo/simulate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${first.data.token}` },
    });
    assert.equal(fanSim.res.status, 403);
  });

  it('predictions enforce strict types, locking, deduplication, and return totalCount', async () => {
    const fan = await signupFreshFan('pred');
    assert.equal(fan.res.status, 201);
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${fan.data.token}`,
    };

    const badTypes = [
      { innings: '1', over: 20, bucket: '6-10' },
      { innings: true, over: 20, bucket: '6-10' },
      { innings: 2, over: '20', bucket: '6-10' },
    ];
    for (const payload of badTypes) {
      const bad = await apiJson('/api/matches/demo/predictions', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      assert.equal(bad.res.status, 400, `expected 400 for ${JSON.stringify(payload)}`);
    }

    const matchRes = await apiJson('/api/matches/demo');
    assert.equal(matchRes.res.status, 200);
    const match = matchRes.data.match;
    const targetOver = match.oversPerInnings;

    if (match.status !== 'completed' && match.innings[1].legalBalls < (targetOver - 1) * 6) {
      const created = await apiJson('/api/matches/demo/predictions', {
        method: 'POST',
        headers,
        body: JSON.stringify({ innings: 2, over: targetOver, bucket: '6-10' }),
      });
      assert.equal(created.res.status, 201);
      assert.equal(created.data.prediction.actualRuns, null);
      assert.equal(created.data.prediction.actualBucket, null);
      assert.equal(created.data.prediction.settledAt, null);

      const dup = await apiJson('/api/matches/demo/predictions', {
        method: 'POST',
        headers,
        body: JSON.stringify({ innings: 2, over: targetOver, bucket: '0-5' }),
      });
      assert.equal(dup.res.status, 409);
    }

    const latestBallRes = await apiJson('/api/matches/demo/balls?limit=1');
    if (latestBallRes.data?.balls?.length > 0) {
      const latest = latestBallRes.data.balls[0];
      // Guard against cycle reset boundary where latest ball belongs to the finished prior cycle
      if (latest.cycle === match.cycle) {
        const locked = await apiJson('/api/matches/demo/predictions', {
          method: 'POST',
          headers,
          body: JSON.stringify({ innings: latest.innings, over: latest.over, bucket: '6-10' }),
        });
        assert.equal(locked.res.status, 409);
      }
    }

    const mine = await apiJson('/api/matches/demo/predictions/me', { headers });
    assert.equal(mine.res.status, 200);
    assert.ok(Array.isArray(mine.data.predictions));
    assert.equal(typeof mine.data.totalPoints, 'number');
    assert.equal(typeof mine.data.totalCount, 'number');

    const lb = await apiJson('/api/matches/demo/leaderboard');
    assert.equal(lb.res.status, 200);
    assert.ok(Array.isArray(lb.data.leaderboard));
  });

  it('chat allows cricket idioms, blocks abuse (422), and exposes Retry-After on 429', async () => {
    const fan = await signupFreshFan('chat');
    assert.equal(fan.res.status, 201);
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${fan.data.token}`,
      Origin: ALLOWED_ORIGIN,
    };

    const good = await apiJson('/api/matches/demo/chat', {
      method: 'POST',
      headers,
      body: JSON.stringify({ text: 'Destroyed that bowling attack!' }),
    });
    assert.equal(good.res.status, 201);
    assert.equal(good.data.message.text, 'Destroyed that bowling attack!');

    const abusive = await apiJson('/api/matches/demo/chat', {
      method: 'POST',
      headers,
      body: JSON.stringify({ text: 'You are a complete idiot' }),
    });
    assert.equal(abusive.res.status, 422);
    assert.ok(abusive.data?.error);
    assert.ok(abusive.data?.reason);

    // Fire concurrently so slow LLM moderation latency cannot expire the 10s sliding window
    const burst = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        apiJson('/api/matches/demo/chat', {
          method: 'POST',
          headers,
          body: JSON.stringify({ text: `Great over ${i}!` }),
        })
      )
    );
    const rateLimitedRes = burst.find((attempt) => attempt.res.status === 429)?.res ?? null;
    assert.ok(rateLimitedRes, 'expected HTTP 429 within burst of 6 messages');
    const exposeHeader = rateLimitedRes.headers.get('access-control-expose-headers') || '';
    assert.match(exposeHeader, /retry-after/i);
    const retryAfter = Number.parseInt(rateLimitedRes.headers.get('retry-after') || '', 10);
    assert.ok(Number.isInteger(retryAfter) && retryAfter >= 1);
  });

  it('ask endpoint returns grounded answer and refuses out-of-scope weather queries', async () => {
    const scoreAsk = await apiJson('/api/matches/demo/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'What is the current score?' }),
    });
    assert.equal(scoreAsk.res.status, 200);
    assert.equal(typeof scoreAsk.data.answer, 'string');
    assert.ok(scoreAsk.data.source === 'groq' || scoreAsk.data.source === 'fallback');
    assert.equal(typeof scoreAsk.data.grounded, 'boolean');

    const weatherAsk = await apiJson('/api/matches/demo/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'What is the weather at the stadium?' }),
    });
    assert.equal(weatherAsk.res.status, 200);
    assert.match(weatherAsk.data.answer, /don't have that information/i);
  });

  it('50 concurrent WS clients receive the next live ball within <1000ms with zero duplicates', async () => {
    const CLIENT_COUNT = 50;
    const sockets = Array.from({ length: CLIENT_COUNT }, () => connectWs('?matchId=demo'));
    const perClientSeqs = sockets.map(() => []);
    let targetSeq = null;
    const receiptTimes = new Map();

    try {
      const snapshots = await Promise.all(
        sockets.map((ws) => waitForMessage(ws, (msg) => msg.type === 'snapshot', 10_000))
      );
      const baselineSeq = Math.max(...snapshots.map((s) => s.lastSeq ?? 0));

      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          reject(new Error(`Only ${receiptTimes.size}/${CLIENT_COUNT} clients got live ball ${targetSeq}`));
        }, 18_000);

        sockets.forEach((ws, idx) => {
          ws.on('message', (raw) => {
            let msg;
            try {
              msg = JSON.parse(raw.toString());
            } catch {
              return;
            }
            if (msg.type !== 'ball' || msg.seq <= baselineSeq) {
              return;
            }
            if (targetSeq === null) {
              targetSeq = msg.seq;
            }
            if (msg.seq !== targetSeq) {
              return;
            }
            perClientSeqs[idx].push(msg.seq);
            if (!receiptTimes.has(idx)) {
              receiptTimes.set(idx, performance.now());
            }
            if (receiptTimes.size === CLIENT_COUNT) {
              clearTimeout(timer);
              resolve();
            }
          });
        });
      });

      const times = Array.from(receiptTimes.values());
      const spreadMs = Math.max(...times) - Math.min(...times);
      assert.ok(spreadMs < 1000, `Expected fan-out spread < 1000ms, got ${spreadMs.toFixed(1)}ms`);

      for (let i = 0; i < CLIENT_COUNT; i += 1) {
        assert.deepEqual(perClientSeqs[i], [targetSeq], `client ${i} should get seq ${targetSeq} once`);
      }
    } finally {
      await Promise.all(sockets.map(closeWsClean));
    }
  });

  it('reconnect replay delivers N+1..M strictly in order followed by replay_done and snapshot', async () => {
    const initialRes = await apiJson('/api/matches/demo');
    const startSeq = initialRes.data.match.lastSeq;

    // Wait until at least 2 new balls have been bowled
    let currentSeq = startSeq;
    const deadline = Date.now() + 15_000;
    while (currentSeq < startSeq + 2 && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 500));
      const poll = await apiJson('/api/matches/demo');
      currentSeq = poll.data.match.lastSeq;
    }
    assert.ok(currentSeq >= startSeq + 2, `Expected >=2 new balls after seq ${startSeq}`);

    const ws = connectWs(`?matchId=demo&since=${startSeq}`);
    const received = [];
    try {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Replay timed out')), 10_000);
        ws.on('message', (raw) => {
          const msg = JSON.parse(raw.toString());
          received.push(msg);
          if (msg.type === 'snapshot') {
            clearTimeout(timer);
            resolve();
          }
        });
        ws.on('error', (err) => {
          clearTimeout(timer);
          reject(err);
        });
      });

      const replayDoneIdx = received.findIndex((m) => m.type === 'replay_done');
      const snapshotIdx = received.findIndex((m) => m.type === 'snapshot');
      assert.ok(replayDoneIdx >= 0, 'expected replay_done');
      assert.ok(snapshotIdx > replayDoneIdx, 'expected snapshot after replay_done');

      const replayedBalls = received.slice(0, replayDoneIdx).filter((m) => m.type === 'ball');
      assert.ok(replayedBalls.length >= 2, 'expected at least 2 replayed balls');
      for (let i = 0; i < replayedBalls.length; i += 1) {
        assert.equal(replayedBalls[i].seq, startSeq + 1 + i, 'replay seq must be gapless & ordered');
      }
      assert.equal(received[replayDoneIdx].lastSeq, startSeq + replayedBalls.length);
      assert.ok(received[snapshotIdx].lastSeq >= received[replayDoneIdx].lastSeq);
    } finally {
      await closeWsClean(ws);
    }
  });

  it('future cursor clamps safely and still receives next live ball', async () => {
    const initialRes = await apiJson('/api/matches/demo');
    const futureSeq = (initialRes.data?.match?.lastSeq ?? 0) + 100_000;
    const ws = connectWs(`?matchId=demo&since=${futureSeq}`);
    try {
      const snapshot = await waitForMessage(ws, (m) => m.type === 'snapshot', 10_000);
      assert.ok(snapshot.lastSeq < futureSeq, 'cursor should clamp to server lastSeq');

      const liveBall = await waitForMessage(
        ws,
        (m) => m.type === 'ball' && m.seq > snapshot.lastSeq,
        18_000
      );
      assert.ok(liveBall.seq > snapshot.lastSeq);
    } finally {
      await closeWsClean(ws);
    }
  });

  it('unknown matchId closes WebSocket with policy code 1008', async () => {
    const ws = connectWs('?matchId=nonexistent_match_xyz');
    const closeCode = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Expected close 1008')), 5000);
      ws.once('close', (code) => {
        clearTimeout(timer);
        resolve(code);
      });
      ws.once('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
    assert.equal(closeCode, 1008);
  });

  it('leagues and stadiums APIs enforce query caps, grounded answers, and off-topic refusals', async () => {
    const leaguesList = await apiJson('/api/leagues');
    assert.equal(leaguesList.res.status, 200);
    assert.ok(Array.isArray(leaguesList.data?.leagues) && leaguesList.data.leagues.length >= 30);

    const longLeagueQ = await apiJson(`/api/leagues?q=${'a'.repeat(101)}`);
    assert.equal(longLeagueQ.res.status, 400);

    const leagueAsk = await apiJson('/api/leagues/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Who won IPL 2026 and who was the runner-up?', leagueId: 'ipl' }),
    });
    assert.equal(leagueAsk.res.status, 200);
    assert.match(leagueAsk.data?.answer || '', /Royal Challengers Bengaluru/i);

    const leagueOffTopic = await apiJson('/api/leagues/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'How do I cook it?', leagueId: 'ipl' }),
    });
    assert.equal(leagueOffTopic.res.status, 200);
    assert.match(leagueOffTopic.data?.answer || '', /only help with cricket rules/i);

    const stadiumsList = await apiJson('/api/stadiums');
    assert.equal(stadiumsList.res.status, 200);
    assert.ok(Array.isArray(stadiumsList.data?.stadiums) && stadiumsList.data.stadiums.length === 26);

    const longStadiumQ = await apiJson(`/api/stadiums?q=${'s'.repeat(101)}`);
    assert.equal(longStadiumQ.res.status, 400);

    const oldestAsk = await apiJson('/api/stadiums/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Which is the oldest stadium?' }),
    });
    assert.equal(oldestAsk.res.status, 200);
    assert.match(oldestAsk.data?.answer || '', /Lord's/i);
    assert.match(oldestAsk.data?.answer || '', /1814/);

    const stadiumOffTopic = await apiJson('/api/stadiums/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'How do I cook it?', stadiumId: 'lords-cricket-ground' }),
    });
    assert.equal(stadiumOffTopic.res.status, 200);
    assert.match(stadiumOffTopic.data?.answer || '', /only help with cricket stadiums/i);
  });

  it('completed-kpl-1 scorecard totals match scoreboard totals 1:1 and DRS quotas match match configs', async () => {
    const [matchRes, scorecardRes] = await Promise.all([
      apiJson('/api/matches/completed-kpl-1'),
      apiJson('/api/matches/completed-kpl-1/scorecard'),
    ]);
    assert.equal(matchRes.res.status, 200);
    assert.equal(scorecardRes.res.status, 200);

    for (let i = 0; i < 2; i += 1) {
      const mInn = matchRes.data.match.innings[i];
      const sInn = scorecardRes.data.scorecard.innings[i];
      assert.equal(sInn.runs, mInn.runs, `inn ${i + 1} runs must reconcile`);
      assert.equal(sInn.wickets, mInn.wickets, `inn ${i + 1} wickets must reconcile`);
      assert.equal(sInn.legalBalls, mInn.legalBalls, `inn ${i + 1} legalBalls must reconcile`);
      assert.equal(sInn.overs, mInn.overs, `inn ${i + 1} overs must reconcile`);
    }

    const expectedDrs = [
      { id: 'domestic-t20', enabled: false, max: 0 },
      { id: 'completed-odi-w-1', enabled: false, max: 0 },
      { id: 'test-red', enabled: true, max: 3 },
      { id: 'demo', enabled: true, max: 2 },
      { id: 'challenger-t20', enabled: true, max: 1 },
    ];
    for (const item of expectedDrs) {
      const res = await apiJson(`/api/matches/${item.id}`);
      assert.equal(res.res.status, 200, `expected 200 for ${item.id}`);
      assert.equal(res.data.match.drs.enabled, item.enabled, `${item.id} drs.enabled`);
      assert.equal(res.data.match.drs.maxReviewsPerInnings, item.max, `${item.id} drs.maxReviewsPerInnings`);
    }
  });
});
