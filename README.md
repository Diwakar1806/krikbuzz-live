# Krikbuzz Live

> Mobile-first, real-time AI cricket match center featuring gapless WebSocket reconnect replay, dynamic league-based DRS, grounded AI commentary & Q&A, over predictions & leaderboard, two-layer AI-moderated fan chat, complete cricket hubs, and PWA offline scorecards.

---

## Live Deployment

- **Live App (Vercel):** [https://krikbuzz-live-mu-coral.vercel.app](https://krikbuzz-live-mu-coral.vercel.app)
- **Live API (Render):** [https://krikbuzz-live-kype.onrender.com](https://krikbuzz-live-kype.onrender.com)
- **Health Check:** [https://krikbuzz-live-kype.onrender.com/api/health](https://krikbuzz-live-kype.onrender.com/api/health)
- **WebSocket Endpoint:** `wss://krikbuzz-live-kype.onrender.com/ws?matchId=demo`

> **Note for evaluators:** Render Free spins down after 15 minutes of inactivity and takes ~50 seconds on the very first cold-start request (hitting [https://krikbuzz-live-kype.onrender.com/api/health](https://krikbuzz-live-kype.onrender.com/api/health) wakes it cleanly).

---

## Feature Overview

### Live Match Center (`/match/:matchId`)
- **6 Live Simulated Matches** across formats and ball types (continuously ticking `demo` plus viewer-activated secondary rooms):
  - `demo` — *Mumbai Mavericks vs Chennai Chargers* (T20, White Ball, 2 DRS/inn)
  - `test-red` — *Delhi Dynamos vs Bengaluru Blazers* (Test, Red Ball, 3 DRS/inn)
  - `dn-test-pink` — *Kolkata Kings vs Hyderabad Hawks* (Day-Night Test, Pink Ball, 3 DRS/inn)
  - `womens-t20` — *Mumbai Mavericks W vs Bengaluru Blazers W* (Women's T20, White Ball, 2 DRS/inn)
  - `challenger-t20` — *Pune Panthers vs Ahmedabad Aces* (Challengers T20 Cup, White Ball, 1 DRS/inn)
  - `domestic-t20` — *Jaipur Jaguars vs Lucknow Lions* (Domestic State T20, White Ball, DRS disabled / `0`)
- **Dynamic League-Based DRS Engine:** Supports `0`, `1`, `2`, or `3` reviews per team per innings (`resolveLeagueDrsQuota`), authentic **retain-on-success / lose-on-failure** rules, reviewable batting dismissals restricted strictly to `lbw` and `caught` (never `bowled`, `runout`, or `stumped`, preserving the exact original dismissal on upheld reviews), silent omission when disabled (`maxReviewsPerInnings: 0`), team review circles in the scoreboard, and an expandable scroll-up **Reviews Summary** card in the Live tab.
- **Horizontal Match Tabs + YouTube-Style Live Chat Rail:** Sticky scoreboard hero, Ball-by-Ball Live Feed, Recharts v3 Scorecard & Analytics (Worm, Manhattan, Run Breakdown, Batting/Bowling tables, Fall of Wickets), Over Predictions & tie-aware Leaderboard, Moderated Fan Chat (docked right rail on desktop, dedicated tab on mobile), and Grounded "Ask the Match" AI.

### Completed Matches & Upcoming Previews
- **4 Completed Matches (`/match/completed-*`):** `completed-kpl-1`, `completed-wtc-1`, `completed-wpl-1`, and `completed-odi-w-1` are deterministically seeded from `0/0 (0.0)` so MongoDB `Ball` histories reconcile **1:1** with final scoreboard totals, wickets, overs, DRS histories, and pre-computed innings summaries. Archived matches open in the exact same full Match Center view.
- **Upcoming Match Previews (`/upcoming/:matchId`):** Pre-match preview page with **Match Overview**, **Head-to-Head Record**, **Critics Win Probability**, and a local pre-match **Discussion** thread saved on the user's device.

### Cricket Directory Hubs & Global Search (`Ctrl+K` / `Cmd+K`)
- **Home (`/`):** Stacked vertical hub with `Completed` / `Live` / `Upcoming` / `Current Leagues` tabs, `All` / `Men's` / `Women's` filters, last-5 form chips (`W`/`L`/`D`), and league points-table modals.
- **Players (`/players`):** Searchable directory with career modal and click-to-Google-search in a new tab.
- **Teams (`/teams`) & Series (`/series`):** Squad directories, standings, and fixture overviews.
- **Stats (`/stats`):** Tournament leaderboards and records overview.
- **Leagues (`/leagues`, alias `/rules`):** **32 leagues** across **12 categories** (ICC formats, BCCI Men's/Women's Senior & Youth, franchise, and state T20s) with concise rules, ball types, DRS regulations, **Previous Seasons** winner/runner-up tables, and an integrated AI Leagues Chatbot.
- **Cricket Stadiums (`/stadiums`):** **26 iconic stadiums** across **10 countries** with `All` / `Select Country` filtering, Wikipedia photo loading, click-to-Google-search in a new tab, and an integrated AI Stadiums Chatbot.

### Visual System — 12-Color Light High-Contrast Theme & Broadcast Skins
- Preserves the dark-blue stadium canvas and top navbar background with sparkling `Oxanium` nav typography, animated 3D tri-color cricket ball logo, and session-gated `BattingIntroSplash` (with **Replay Shot**).
- High-contrast **12-color light tinted rectangles** (`.kb-rect-*`) with deep dark ink (`#0b1220` / `#334155`) across all pages, plus **3 distinct broadcast format skins** (**T20**, **ODI**, **Test**).

### 4 Official Bonus Features
1. **G2 — Grounded AI Innings Summary (3 Key Highlights):** Stored in MongoDB (`inningsSummaries`), seeded deterministically for archived matches, persisted and broadcast **immediately** with deterministic highlights on `inningsCompleted` (so rapid cycle resets never drop a summary), then optionally enriched asynchronously by validated Groq highlights if the match stays on the same cycle. Cleared on cycle reset and displayed in the collapsible `InningsSummaryCard`.
2. **Voice "Ask the Match":** Browser Web Speech API (`Mic` / `MicOff`, `en-IN`) inside `AskSection` with interim transcript preview, auto-submit on final speech, inline permission/no-speech errors, unmount cleanup, and graceful omission when unsupported. Vercel `Permissions-Policy` permits `microphone=(self)`.
3. **Wicket Browser Notifications Opt-In:** `Wicket Alerts` toggle (`useWicketNotifications`) persisted in `localStorage` (`krikbuzz_wicket_alerts`), deduplicated by `matchId:cycle:seq`, triggered strictly on live non-replayed wicket deliveries, and hidden on completed matches.
4. **PWA Offline Scorecard:** `manifest.webmanifest` + network-first `sw.js` (never intercepts `/ws`, `/api/`, non-GET, or cross-origin requests), plus timestamped `localStorage` scorecard snapshots (`krikbuzz_offline_scorecard_${matchId}`) with an amber **`Offline Mode · Showing cached scorecard from {time}`** banner when disconnected.

---

## Architecture Overview

```text
+-------------------------------------------------------------------+
|  Browser (Mobile-First 360px - Desktop, PWA-enabled)              |
|  React 19 + TypeScript 7 + Vite 8 + Tailwind v4 + TanStack Query  |
|  Lazy hubs & tabs (Recharts v3, Ask AI + Voice, Predict, Chat)    |
|  localStorage: JWT, lastSeq cursor, wicket alerts, scorecard snap |
+-----------------------------+-------------------------------------+
                              |  HTTPS REST (/api/*) + WSS (/ws)
                              v
+-------------------------------------------------------------------+
|  Node.js (>=20) · Express 5 · Native `ws` Hub                     |
|  - Security: CORS allowlist (exposes Retry-After), trust proxy,   |
|    HS256 JWT RBAC, 32 KB JSON limit, nosniff/DENY/prod HSTS       |
|  - Match Simulator: 3s demo cadence + single-slot queued catch-up,|
|    per-match mutex, concurrent secondary rooms, cycle resets      |
|  - WS Hub: O(room) fan-out, 500-ball replay cap, dual buffers,    |
|    1 MiB slow-consumer guard, 30s heartbeat ping/pong             |
|  - AI & Moderation: shared Groq priority budget, 429 cooldown,    |
|    deterministic fallbacks, 2-layer NFKC/homoglyph moderation     |
+-------------------+---------------------------+-------------------+
                    |                           |
                    v                           v
      +---------------------------+   +-----------------------------+
      | MongoDB Atlas (M0 Free)   |   | Groq Chat Completions API   |
      | Users, Matches, Balls,    |   | Shared cap: 24 calls/min    |
      | Predictions, ChatMessages |   | 6 concurrent across lanes  |
      +---------------------------+   +-----------------------------+
```

---

## REST & WebSocket API Contract

Base prefix: `/api` (JSON body limit `32kb`, malformed JSON → `400`, oversized → `413`, unknown route → `404`).

| Method & Path | Auth | Rate Limit | Summary & Key Status Codes |
|---|---|---|---|
| `GET /api/health` | Public | — | Liveness check (`200 { status: "ok" }`) |
| `POST /api/auth/signup` | Public | `20 / 60s` | Registers fan (`role` forced to `'fan'`), UTF-8 max 72-byte password (`201`, `400`, `409`, `429`) |
| `POST /api/auth/login` | Public | `20 / 60s` | Verifies bcrypt hash, issues 7-day `HS256` JWT (`200`, `400`, `401`, `429`) |
| `GET /api/auth/me` | Bearer JWT | — | Returns authenticated user (`200`, `401`) |
| `GET /api/matches` | Public | — | Lists ordered match summaries including `drs` and `inningsSummaries` (`200`) |
| `GET /api/matches/:id` | Public | — | Single match summary (`200`, `404`) |
| `GET /api/matches/:id/balls` | Public | — | `?since=<int>&limit=<1..1000>`, includes `commentarySource` (`200`, `400`, `404`) |
| `GET /api/matches/:id/scorecard` | Public | — | Cached deterministic scorecard, batting/bowling, FoW, overs breakdown (`200`, `404`) |
| `POST /api/matches/:id/simulate` | Admin JWT | — | Bowls next ball immediately or advances break/cycle (`200`, `401`, `403`, `404`) |
| `POST /api/matches/:id/predictions` | Bearer JWT | — | Strict integer `innings`/`over`, bucket `0-5\|6-10\|11+`, TOCTOU cycle/ball lock (`201`, `400`, `409`) |
| `GET /api/matches/:id/predictions/me` | Bearer JWT | — | Latest 200 picks + all-cycle `{ totalPoints, totalCount }` (`200`, `401`, `404`) |
| `GET /api/matches/:id/leaderboard` | Public | — | Top 100 tie-aware rankings across all cycles (`200`, `404`) |
| `GET /api/matches/:id/chat` | Public | — | `?limit=<1..100>` (default `50`), chronological order (`200`, `400`, `404`) |
| `POST /api/matches/:id/chat` | Bearer JWT | `5 / 10s` / user | 2-layer moderation (`201`, `400`, `422 { error, reason }`, `429 Retry-After`) |
| `POST /api/matches/:id/ask` | Public | `12 / 60s` / IP | Grounded AI match Q&A (`200 { answer, source, grounded }`, `400`, `429 Retry-After`) |
| `GET /api/leagues` *(alias `/api/rules`)* | Public | — | 32 leagues across 12 categories with `previousSeasons` (`200`) |
| `POST /api/leagues/ask` *(alias `/api/rules/ask`)* | Public | `12 / 60s` / IP | Grounded rules & past-seasons Q&A (`q <= 100` search, `leagueId <= 60`) (`200`, `400`, `429`) |
| `GET /api/stadiums` | Public | — | 26 international stadiums across 10 countries (`200`) |
| `POST /api/stadiums/ask` | Public | `12 / 60s` / IP | Grounded stadium Q&A (`capacity`, `oldest`/`newest`, `smallest`/`largest`) (`200`, `400`, `429`) |

*CORS exposes `Retry-After` so split-origin frontends can display exact `429` countdown timers.*

### WebSocket Protocol (`/ws?matchId=<id>&since=<seq>`)

`maxPayload: 4096` · heartbeat ping every `30s` · `1 MiB` (`1_048_576` B) `bufferedAmount` slow-consumer cap (`1008 slow_consumer`) · invalid URL or unknown `matchId` closes with `1008`.

| Server Event `type` | Payload Summary |
|---|---|
| `ball` | Serialized delivery (`seq`, `cycle`, `innings`, `overLabel`, `commentarySource`, `scoreAfter`, flags); live broadcasts attach `score` (`MatchSummary`), replay omits it |
| `replay_done` | `{ matchId, lastSeq, truncated? }` — emitted after `?since=` catch-up (`truncated: true` if > `500` balls missed) |
| `snapshot` | `{ match, lastSeq }` — authoritative state sync with exact `ws.lastSentSeq` |
| `commentary` | `{ matchId, seq, commentary, source }` (`'groq' \| 'fallback'`) |
| `innings_summary` | `{ matchId, summary }` — grounded 3-highlight innings recap (`'groq' \| 'local'`) |
| `chat` | `{ message }` — approved fan chat message |
| `over_scored` | `{ matchId, cycle, innings, over, actualRuns, actualBucket, scoredCount }` |
| `match_reset` | `{ match }` — emitted when a completed match resets into its next cycle |

---

## Walkthrough Defense (Core Evaluation Questions)

### 1. How does gapless reconnect replay work without duplicates or dropped balls?
- Every ball gets a globally monotonic `seq` per match (`match.lastSeq`) that **never resets** across cycles.
- Clients persist `lastSeq` in `localStorage` and reconnect to `/ws?matchId=<id>&since=<seq>`.
- Inside `server/services/wsHub.js`, **every** socket (both `?since=` reconnects and fresh connects) enters `ws.mode = 'replaying'` **before** joining the match room.
- While MongoDB fetches missed deliveries (capped at **`MAX_REPLAY_BATCH = 500`**, fetching `+1` sentinel to emit `truncated: true` without an extra count query), live balls queue in `ws.replayBuffer` (cap `500`) and non-ball events (`commentary`, `chat`, `over_scored`, `match_reset`, `innings_summary`) queue FIFO in `ws.eventBuffer` (cap `200`). Overflow closes cleanly with `1011 replay_overflow`.
- Stale future cursors (`since > match.lastSeq`, e.g., after a DB wipe) are clamped so subsequent live balls are never dropped.
- The hub emits missed DB balls strictly ascending (`seq > ws.lastSentSeq`), drains `replayBuffer` sorted ascending, emits `replay_done`, emits `snapshot` reporting the **exact** `ws.lastSentSeq` (never a cursor past an unbroadcast ball), flips `ws.mode = 'live'`, and flushes `eventBuffer` FIFO.
- `safeSend()` checks `ws.bufferedAmount > 1_048_576` and closes stalled clients with `1008 slow_consumer` so one slow phone never exhausts server RAM.

### 2. How do you guarantee zero-hallucination AI answers and protect Groq quota?
- **Deterministic source of truth:** `buildMatchStats` computes batting, bowling, extras, fall of wickets, overs, and chase math strictly from MongoDB `Match` + `Ball` documents — the LLM never does arithmetic.
- **Shared lane budget (`callGroqChat` in `server/services/ai.js`):** Allows up to 6 concurrent calls, with lane caps of ask `10/min`, moderation `10/min`, background `6/min`, and catalog `4/min`. A shared aggregate cap defaults to `GROQ_TOTAL_MAX_PER_MIN=24` so the combined lanes cannot exceed the configured provider allowance.
- **Shared `429` circuit breaker:** Honors `Retry-After` (numeric seconds or HTTP-date, default `45s`, max `10 min`) across commentary, Q&A, innings summaries, and moderation, failing gracefully to deterministic stats/templates.
- **Refusal guardrails & claim verification:** Format-aware `isFormatMismatch` + `UNGROUNDED_TOPIC_PATTERN` refuse weather, pitch, umpires, careers, future predictions, and prompt injections with `"I don't have that information in the current match data."` `buildAllowedFactNumbers` + `validateGroundedClaims` verify score pairs, player stats, and standalone numbers, reject unsupported narrative words, and check external player names before a match answer or Groq innings highlight can return `grounded: true`. Invalid answers fall back to deterministic facts (`source: 'guardrail'`). League Q&A validates season answers via `isGroundedLeagueSeasonReply`; stadium Q&A checks capacities via `hasUngroundedCapacityNumber`.
- **Non-blocking async generation:** Live ball commentary (key moments only when viewers exist, unless `GROQ_COMMENTARY_MODE=all`) and optional Groq innings-summary enrichment run **strictly after** live ball fan-out and synchronous deterministic summary persistence, so ball latency is never tied to Groq latency.

### 2b. `demo` Live Delivery Cadence (3s + Catch-Up Guard)
- The `demo` room ticks every `3s` on its own non-starvable path isolated from secondary rooms.
- If a transient MongoDB write is still in flight when the next `3s` tick fires, a single-slot `demoTickQueued` flag coalesces overlapping ticks and fires one immediate catch-up tick as soon as the active write completes (logging a warning if a lock exceeds `15s`) instead of dropping a full extra `3s` cycle.

### 3. What breaks first at 100,000 concurrent fans, and how would you scale it?
**What breaks first on 1 Node.js instance:**
1. In-memory `rooms` Map (`wsHub.js`) — cannot fan out across multiple pods and hits single-host RAM, file-descriptor, and event-loop limits.
2. In-process `rateLimit` Maps (`rateLimit.js`) — users bypass limits across horizontally scaled instances.
3. Process-local `groqCooldownUntil` and `groqCallTimestamps` (`ai.js`) — every pod independently hits Groq during `429` storms.
4. Process-local `scorecardCache` (`ai.js`) — duplicated recomputation and Atlas reads across pods.
5. In-process `withLock` mutex (`simulator.js`) — multiple pods would race and emit duplicate balls.

**Scaling architecture for 100k fans:**
- Run stateless **WS Gateway pods** behind an L4/L7 load balancer connected via **Redis Pub/Sub** (1 serialized publish reaches every pod) and **Redis Streams** for hot replay tails (falling back to MongoDB for older `since` cursors).
- Move **sliding-window rate limits**, the **Groq `429` circuit breaker + priority budget**, and **cached scorecards** (with CDN `s-maxage=2` / `stale-while-revalidate`) into **Redis**.
- Run a **single leader-elected simulator worker** (Redis or MongoDB lease) writing balls to MongoDB and publishing once to Redis.
- Scale MongoDB with read replicas for historical replays, leaderboards, and chat scrollback.

---

## Local Development Setup

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env.local
```

| Service | Key Variables |
|---|---|
| `server/.env` | `PORT` (`5000`), `MONGODB_URI` *(required)*, `JWT_SECRET` *(min 16 chars, required)*, `CORS_ORIGINS`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` *(>= 8 chars to seed admin)*, `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_REASONING_MODEL`, `GROQ_COMMENTARY_MODE` |
| `client/.env.local` | Leave `VITE_API_URL` and `VITE_WS_URL` empty locally (uses Vite `/api` + `/ws` proxy); set origin & `wss://.../ws` in production |

```bash
# Terminal 1 — Backend (http://localhost:5000 + ws://localhost:5000/ws)
cd server && npm ci && npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd client && npm ci && npm run dev
```

---

## Verification Commands & Test Counts

```bash
# 1. Offline server unit tests (zero DB, zero network, zero API key required)
cd server && npm test
# Latest verified run: 34 pass / 0 fail (7 suites)

# 2. Strict live integration + 50-client WS fan-out & replay gate
# LOCALHOST OR DISPOSABLE STAGING ONLY (creates disposable_itest_* accounts, predictions, and chat rows!)
# Exits non-zero by default if unreachable; non-localhost targets require ALLOW_REMOTE_INTEGRATION=1.
cd server && npm run test:integration
# Explicit offline opt-in skip (for CI steps without a running backend):
cd server && npm run test:integration:soft
# Covers 11 end-to-end tests in server/test/integration.test.js

# 3. Frontend strict typecheck, lint (0 warnings/0 errors on 72 files), and production build
cd client && npx tsc -p tsconfig.app.json --noEmit && npx tsc -p tsconfig.node.json --noEmit && npx oxlint && npm run build
```

---

## Deployment Checklist

- **MongoDB Atlas (M0):** Create read/write DB user and allowlist `0.0.0.0/0` for dynamic Render outbound IPs.
- **Render (Backend):** Deploy via [render.yaml](render.yaml) (`rootDir: server`, `healthCheckPath: /api/health`) and configure `MONGODB_URI`, `JWT_SECRET` (32+ chars), `CORS_ORIGINS` (exact Vercel URL, no trailing slash), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `GROQ_API_KEY`, and `GROQ_MODEL`.
- **Vercel (Frontend):** Set Root Directory to `client` (Vite preset), add `VITE_API_URL` (no trailing slash) and `VITE_WS_URL` (`wss://<render-host>/ws`). [client/vercel.json](client/vercel.json) enforces SPA routing (excluding `/sw.js`, `/manifest.webmanifest`, `/favicon.svg`, and `/assets/`), `Permissions-Policy: camera=(), microphone=(self), geolocation=()`, tightened CSP (`https://*.onrender.com`, `wss://*.onrender.com`, `https://en.wikipedia.org`, Wikimedia images, Google Fonts), and immutable asset caching.
