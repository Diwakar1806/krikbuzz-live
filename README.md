# Krikbuzz Live

> **Floodlight Stadium Neon** — A mobile-first, real-time AI cricket match center featuring gapless WebSocket reconnect replay, grounded Q&A, over predictions & leaderboard, and two-layer AI-moderated fan chat.

- **Live Frontend (Vercel):** `https://<your-vercel-app>.vercel.app` *(update after deploy)*
- **Live Backend API (Render):** `https://<your-render-service>.onrender.com` *(update after deploy)*
- **Health Check:** `https://<your-render-service>.onrender.com/api/health`
- **WebSocket Stream:** `wss://<your-render-service>.onrender.com/ws?matchId=demo`

---

## Architecture Overview

```text
+-------------------------------------------------------------------+
|  Browser (Mobile-First 360px - Desktop)                           |
|  React 19 + Vite 8 + Tailwind CSS v4 + TanStack Query v5          |
|  Lazy tabs: Scorecard (Recharts v3) | Predict | Chat | Ask AI     |
|  localStorage: JWT token + lastSeq replay cursor                  |
+-----------------------------+-------------------------------------+
                              |  HTTPS REST (/api/*) + WSS (/ws)
                              v
+-------------------------------------------------------------------+
|  Node.js (>=20) · Express 5 · Native `ws` Hub                     |
|  - Security: CORS allowlist (exposes Retry-After), trust proxy,   |
|    HS256 JWT RBAC, 32 KB JSON limit, nosniff + DENY headers       |
|  - Match Simulator: 1 ball / 3s, per-match mutex, cycle resets    |
|  - WS Hub: O(room) fan-out, dual replay/event buffers, 30s ping   |
|  - Services: Predictions settlement, 2-layer moderation, AI layer |
+-------------------+---------------------------+-------------------+
                    |                           |
                    v                           v
      +---------------------------+   +-----------------------------+
      | MongoDB Atlas (M0 Free)   |   | Groq Chat Completions API   |
      | Users, Matches, Balls,    |   | e.g. openai/gpt-oss-20b     |
      | Predictions, ChatMessages |   | Shared 429 cooldown +       |
      | (retains last 2,500 balls)|   | deterministic fallbacks     |
      +---------------------------+   +-----------------------------+
```

- **Backend:** Express 5 (`type: "module"`), Mongoose 9, native `ws` (no Socket.IO — raw WebSocket compatible), `jsonwebtoken` (`HS256`), `bcryptjs`.
- **Frontend:** React 19.3, TypeScript 7 (`strict: true`, `verbatimModuleSyntax`), Vite 8 (Rolldown vendor chunking for `recharts` and `@tanstack/react-query`), Tailwind CSS v4, Recharts v3, Lucide React, Oxlint (0 errors, 0 warnings).

---

## Key Engineering Decisions

### 1. Gapless, Duplicate-Free WebSocket Reconnect Replay
Every simulated delivery receives a strictly monotonically increasing integer `seq` per match (`match.lastSeq`) that **never resets** across match cycles.

- **Reconnect handshake:** Clients persist `lastSeq` in `localStorage` and reconnect to `/ws?matchId=demo&since=<seq>`.
- **Dual-buffer handoff (`server/services/wsHub.js`):**
  1. Sockets enter `ws.mode = 'replaying'` **before** joining the room (both `?since=` reconnects and fresh connects without `?since`, preventing live events from arriving ahead of the initial `snapshot`).
  2. Live balls arriving during the MongoDB lookup queue inside `ws.replayBuffer` (capped at `500`), while non-ball events (`commentary`, `chat`, `over_scored`, `match_reset`) queue FIFO inside `ws.eventBuffer` (capped at `200`). Overflow closes cleanly with `1011 replay_overflow` so the client retries safely.
  3. On `?since=`, the hub clamps stale future cursors (`since > match.lastSeq`, e.g., after a DB wipe or `?since=999999`) so subsequent live balls are never dropped.
  4. Server emits persisted missed balls strictly ascending (`seq > lastSentSeq`), drains `replayBuffer` synchronously, sends `replay_done`, sends `snapshot` (with `lastSeq: Math.max(matchSummary.lastSeq, ws.lastSentSeq)`), flips `ws.mode = 'live'`, and flushes `eventBuffer` FIFO.
- **Client safety (`client/src/hooks/useMatchSocket.ts`):** Dedupes by `seq`, suppresses celebration banners during replay, resets local state cleanly on DB cursor regression or `match_reset`, halts infinite retries on terminal close code `1008`, and hydrates the latest ~24 balls when a fresh load or short replay returns fewer than 24 deliveries.

### 2. Anti-Hallucination Grounded AI & Quota Protection
- **Deterministic source of truth (`server/utils/matchStats.js`):** Computes all batting, bowling, extras, fall of wickets, overs breakdown, and chase equations purely from MongoDB documents.
- **Strict grounding & refusal:** `POST /api/matches/:id/ask` passes compact stats JSON to Groq with `temperature: 0.1` and strict prompt-injection guardrails. Out-of-scope questions (weather, pitch, umpires, careers, future winner predictions, unknown/external players) return the canonical refusal:
  > `"I don't have that information in the current match data."`
- **External-player post-check:** `sanitizeAskAnswer` rejects prompt echoes and runs `containsExternalPlayerMention(cleaned, stats)` to intercept hallucinated real-world cricketers absent from match squads (setting `grounded: false`).
- **Quota protection & fallback (`server/services/ai.js`):**
  - Commentary runs **strictly asynchronously** after live ball fan-out and calls Groq only when `getClientCount(matchId) > 0` AND the ball is a key moment (`4`, `6`, wicket, over/innings/match end), unless `GROQ_COMMENTARY_MODE=all`.
  - Conditional `reasoning_effort: 'low'` and `reasoning_format: 'hidden'` are sent only for reasoning models (`gpt-oss`, `qwen*3`, `deepseek-r1`) or when `GROQ_REASONING_MODEL=true`, avoiding HTTP `400` on standard models like `llama-3.1-8b-instant`.
  - A **shared global `429` circuit breaker** honors `Retry-After` (seconds or HTTP-date, default `45s`, max `10 min`) across commentary, `/ask`, and moderation, falling back cleanly to deterministic stats/templates so live delivery never stalls.

### 3. Two-Layer Chat Moderation Trade-Off
- **Layer 1 (local pre-filter, always on):** Applies Unicode `NFKC` normalization, zero-width character stripping, leetspeak folding (`0/1/3/4/5/@/$` and mid-word `!`), spaced-letter and punctuation-collapsed checks (`i d i o t`, `i.d.i.o.t`), phishing links, and flood detection — while preserving positive cricket idioms (`"What a shot!"`, `"Destroyed that bowling attack!"`, `"Killed that chase"`).
- **Layer 2 (Groq classifier):** Wraps untrusted fan text in `<fan_message>...</fan_message>` tags to resist prompt injection.
- **Explicit trade-off:** When Groq is unconfigured, timed out (`4s`), or in shared `429` cooldown, Layer 2 **fails open** after Layer 1 passes so a third-party LLM outage never freezes live match chat.

### 4. Scaling From 1 Instance to 100,000 Concurrent Fans
**What breaks first on a single Node instance:**
1. In-memory `rooms` Map (`wsHub.js`) — cannot fan out across multiple processes and hits per-host RAM/FD/event-loop ceilings.
2. Per-process `rateLimit` Map (`rateLimit.js`) — users bypass limits by hitting different instances.
3. Local `groqCooldownUntil` (`ai.js`) — every pod independently hammers Groq on `429`.
4. Local `scorecardCache` (`ai.js`) — duplicated recomputation and MongoDB reads across pods.
5. In-process `withLock` simulator mutex (`simulator.js`) — multiple instances would race to bowl duplicate balls.

**Production evolution:**
- Run stateless WS gateway pods behind an L4/L7 load balancer with **Redis Pub/Sub** (or **Redis Streams** for hot replay tails, falling back to MongoDB for older cursors) so one broadcast reaches every pod.
- Move sliding-window rate limits, the Groq `429` circuit breaker, and cached scorecards (plus CDN `s-maxage=2` / `stale-while-revalidate`) into **Redis**.
- Isolate ball generation into a **single leader-elected simulator worker** (Redis/Mongo lease) persisting to MongoDB and publishing serialized ball envelopes once.
- Add read replicas / sharded collections for chat history and predictions as write volume grows.

---

## Documented Simulator Simplifications
- Run-outs dismiss the current striker without rotating strike; run-outs are not credited to the bowler's wicket tally.
- Wides and no-balls never trigger dismissals (no stumpings/run-outs on extras).
- `innings_break` holds for `2` automatic ticks (~`6s` at `3s`/tick) before Innings 2 starts automatically; admins calling `POST /api/matches/:id/simulate` transition immediately.
- Completed matches automatically advance to the next `cycle` (flipping who bats first), keep `lastSeq` incrementing globally, retain the latest `2,500` balls to stay comfortably within Atlas M0 storage, and preserve all-time leaderboard points.

---

## REST API Reference

Base prefix: `/api` (JSON limit `32kb`, malformed JSON → `400`, oversized → `413`, unknown route → `404`).

| Method & Path | Auth | Rate Limit | Description & Key Status Codes |
|---|---|---|---|
| `GET /api/health` | Public | — | Liveness check (`200 { status: "ok" }`) |
| `POST /api/auth/signup` | Public | — | Registers fan (`role` forced to `'fan'`), UTF-8 max 72 bytes (`201`, `400`, `409`) |
| `POST /api/auth/login` | Public | — | Verifies password, issues 7-day `HS256` JWT (`200`, `400`, `401`) |
| `GET /api/auth/me` | Bearer JWT | — | Returns authenticated user (`200`, `401`) |
| `GET /api/matches` | Public | — | Lists match summaries (`200`) |
| `GET /api/matches/:id` | Public | — | Single match summary (`200`, `404`) |
| `GET /api/matches/:id/balls` | Public | — | Query `?since=<int>&limit=<1..1000>`, includes `commentarySource` (`200`, `400`, `404`) |
| `GET /api/matches/:id/scorecard` | Public | — | Cached deterministic scorecard, batting/bowling, FoW, overs breakdown (`200`, `404`) |
| `POST /api/matches/:id/simulate` | Admin JWT | — | Bowls next delivery immediately or transitions break/cycle (`200`, `401`, `403`, `404`) |
| `POST /api/matches/:id/predictions` | Bearer JWT | — | Strict integer `innings`/`over`, bucket `0-5\|6-10\|11+`, locks on first ball incl. extras (`201`, `400`, `409`) |
| `GET /api/matches/:id/predictions/me` | Bearer JWT | — | Latest 200 picks + all-cycle `{ totalPoints, totalCount }` (`200`, `401`, `404`) |
| `GET /api/matches/:id/leaderboard` | Public | — | Top 100 tie-aware rankings across all cycles (`200`, `404`) |
| `GET /api/matches/:id/chat` | Public | — | Query `?limit=<1..100>` (default `50`), chronological order (`200`, `400`, `404`) |
| `POST /api/matches/:id/chat` | Bearer JWT | `5 / 10s` per user | 2-layer moderation (`201`, `400`, `422 { error, reason }`, `429 Retry-After`) |
| `POST /api/matches/:id/ask` | Public | `12 / 60s` per IP/user | Grounded AI stats Q&A (`200 { answer, source, grounded }`, `400`, `429 Retry-After`) |

*CORS exposes `Retry-After` (`exposedHeaders: ['Retry-After']`) so split-origin browser clients can render live countdown timers on `429`.*

### WebSocket Protocol (`/ws?matchId=demo[&since=<seq>]`)

`maxPayload: 4096` · heartbeat ping every `30s` · invalid URL or unknown `matchId` closes with `1008`.

| Server Event `type` | Payload Summary |
|---|---|
| `ball` | Full serialized delivery (`seq`, `cycle`, `innings`, `over`, `overLabel`, `commentarySource`, `scoreAfter`, flags); live broadcasts also attach `score` (`MatchSummary`), replay omits it |
| `replay_done` | `{ matchId, lastSeq }` — marks completion of `?since=` catch-up before `snapshot` |
| `snapshot` | `{ match, lastSeq }` — authoritative state sync |
| `commentary` | `{ matchId, seq, commentary, source }` (`'groq' \| 'fallback'`) |
| `chat` | `{ message }` — approved fan chat message |
| `over_scored` | `{ matchId, cycle, innings, over, actualRuns, actualBucket, scoredCount }` |
| `match_reset` | `{ match }` — emitted when a completed match starts its next cycle |

---

## Local Development Setup

### 1. Prerequisites
- Node.js `>= 20`
- MongoDB Atlas M0 cluster (or local MongoDB instance)
- Optional: Groq API key (the app runs fully on deterministic fallbacks without one)

### 2. Environment Files
Copy the example templates (never commit real `.env` files):

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env.local
```

| Service | Variable | Purpose |
|---|---|---|
| `server/.env` | `PORT` | HTTP/WS port (default `5000`) |
| `server/.env` | `MONGODB_URI` | MongoDB connection string *(required)* |
| `server/.env` | `JWT_SECRET` | `HS256` signing secret, **min 16 chars** *(required)* |
| `server/.env` | `CORS_ORIGINS` | Comma-separated allowed origins (e.g., `http://localhost:5173,http://localhost:4173`) |
| `server/.env` | `ADMIN_EMAIL` | Default seeded admin email (default `admin@krikbuzz.live`) |
| `server/.env` | `ADMIN_PASSWORD` | Optional; if `>= 8` chars, seeds admin once idempotently |
| `server/.env` | `GROQ_API_KEY` | Optional Groq key; leave placeholder for deterministic fallback mode |
| `server/.env` | `GROQ_MODEL` | Active Groq model ID (e.g., `openai/gpt-oss-20b` or `llama-3.1-8b-instant`) |
| `server/.env` | `GROQ_REASONING_MODEL` | Optional `"true"` / `"false"` override (auto-detects by default) |
| `server/.env` | `GROQ_COMMENTARY_MODE` | Optional `"all"` to call Groq on non-key balls |
| `client/.env.local` | `VITE_API_URL` | Leave empty in local dev (uses Vite `/api` proxy); set origin in prod |
| `client/.env.local` | `VITE_WS_URL` | Leave empty in local dev (uses Vite `/ws` proxy); set full `wss://.../ws` in prod |

### 3. Run Locally
```bash
# Terminal 1 — Backend (http://localhost:5000 + ws://localhost:5000/ws)
cd server
npm ci
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd client
npm ci
npm run dev
```

### 4. Automated Tests & Checks
```bash
# Offline unit tests (zero DB, zero network, zero API key required)
cd server && npm test

# Live REST contract + 50-client WS fan-out & reconnect replay tests
# (Start server first, or set TEST_BASE_URL=https://<your-render-service>.onrender.com)
cd server && npm run test:integration

# Frontend typecheck, lint (0 warnings/errors), and production build
cd client && npx tsc -p tsconfig.app.json --noEmit && npx tsc -p tsconfig.node.json --noEmit && npx oxlint && npm run build
```

---

## Production Deployment Checklist

### MongoDB Atlas (M0 Free)
1. Create a database user with read/write access to the `krikbuzz` database.
2. Under **Network Access**, allowlist `0.0.0.0/0` (Render free outbound IPs are dynamic).

### Render (Backend Web Service)
Deploy using the included [render.yaml](render.yaml) blueprint (`rootDir: server`, `buildCommand: npm ci`, `startCommand: npm start`, `healthCheckPath: /api/health`), then set all `sync: false` secrets in the Render dashboard:
- `MONGODB_URI`
- `JWT_SECRET` (random 32+ character secret)
- `GROQ_API_KEY`
- `GROQ_MODEL` (e.g., `openai/gpt-oss-20b`)
- `CORS_ORIGINS` (your exact Vercel URL without trailing slash, e.g., `https://<your-vercel-app>.vercel.app`)
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD` (strong password, `>= 8` chars)

Verify `https://<your-render-service>.onrender.com/api/health` returns `{"status":"ok"}`.

### Vercel (Frontend Static SPA)
1. Import repository with **Root Directory** set to `client`.
2. Framework preset: **Vite** (`Build Command: npm run build`, `Output Directory: dist`). [client/vercel.json](client/vercel.json) already configures SPA rewrites, immutable `/assets/*` caching, CSP, and security headers.
3. Add Environment Variables:
   - `VITE_API_URL=https://<your-render-service>.onrender.com` *(no trailing slash)*
   - `VITE_WS_URL=wss://<your-render-service>.onrender.com/ws`
4. Redeploy if `CORS_ORIGINS` changed, then run `TEST_BASE_URL=https://<your-render-service>.onrender.com npm run test:integration` from `server/` to verify live contracts and 50-client WS replay.
