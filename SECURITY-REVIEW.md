# Krikbuzz Live — Security & Readiness Review

## Scope

Post-audit security review of the Krikbuzz Live repository (`root`, `server/`, and `client/`), excluding `node_modules/`, `dist/`, `.git/`, and `server/.env` (never opened or printed).

## Verified Status

All prior audit findings blocking submission (automated tests, strict input validation, UTF-8 bcrypt bounds, WS snapshot ordering, partial-replay hydration, AI grounding post-checks, header hardening, and documentation) have been remediated and verified in code.

## Verified Security Controls

### Authentication, Authorization & Input Validation
- **Algorithm-pinned JWT (`server/middleware/auth.js`, `server/routes/auth.js`):** Signs and verifies tokens strictly with `HS256` (`7d` expiry), rejects missing/malformed tokens and empty `id` claims with `401`, and validates `JWT_SECRET.trim().length >= 16` at boot.
- **Role-Based Access Control:** `POST /api/auth/signup` always forces `role: 'fan'` regardless of body input; `POST /api/matches/:id/simulate` requires `requireAuth` + `requireRole('admin')`.
- **UTF-8-Safe Password & Field Checks:** Signup enforces `name` (`2..60` chars, zero-width stripped), `email` (`<= 254` chars, format checked), and `password` (`>= 6` visible chars and **`Buffer.byteLength(password, 'utf8') <= 72`** to prevent silent bcrypt truncation). Login rejects oversized passwords (`> 72` bytes) or emails (`> 254` chars) with `401`.
- **Strict Prediction Validation & TOCTOU Guard (`server/routes/predictions.js`):** Enforces `typeof === 'number'` and `Number.isInteger(...)` on `innings`/`over` (rejecting string/boolean/array coercion), locks overs on the first delivery (including wides/no-balls), and re-checks `cycle`/`currentInnings`/`status` + concurrent ball creation after `Prediction.create`, rolling back with `409` on race.
- **Catalog Query Caps (`server/routes/rules.js`, `server/routes/stadiums.js`):** Enforces `question` (`2..300` chars), search `q <= 100` chars, and `leagueId`/`country`/`stadiumId <= 60` chars (`400`).
- **Payload & Error Hygiene (`server/index.js`):** `express.json({ limit: '32kb' })`, JSON-only `400` parse errors, `413` oversized errors, Express 5–safe `/api` `404` handler, and generic `500` responses without stack traces.

### Rate Limiting & Shared AI Quota Protection
- **LRU Sliding-Window Limiters (`server/middleware/rateLimit.js`):** Bounded `maxKeys: 10_000` with periodic sweep, LRU eviction, `trust proxy = 1` for real client IPs behind Render, and `Retry-After` exposed via CORS:
  - `POST /api/auth/signup` & `POST /api/auth/login`: **`20 req / 60s`**
  - `POST /api/matches/:id/chat`: **`5 req / 10s`** per user (runs before Groq moderation)
  - `POST /api/matches/:id/ask`, `/api/leagues/ask`, `/api/stadiums/ask`: **`12 req / 60s`**
- **Shared Groq Lane Budget (`server/services/ai.js`):** `callGroqChat` enforces up to 6 concurrent calls, per-lane caps (ask `10/min`, moderation `10/min`, background `6/min`, catalog `4/min`), and an aggregate `GROQ_TOTAL_MAX_PER_MIN` cap (default `24/min`).
- **Shared `429` Circuit Breaker:** Parses numeric and HTTP-date `Retry-After` headers (default `45s`, capped at `10 min`) across commentary, `/ask`, innings summaries, catalog Q&A, and moderation, degrading cleanly to deterministic fallbacks.

### Transport, Browser & Header Hardening
- **CORS Allowlist (`server/index.js`):** Reads `CORS_ORIGINS` strictly (normalized, trailing slashes stripped); defaults to localhost dev/preview origins only outside production; exposes `Retry-After`.
- **Backend Security Headers (`server/index.js`):** Sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Strict-Transport-Security: max-age=31536000; includeSubDomains` when `NODE_ENV === 'production'`.
- **Vercel Production Headers (`client/vercel.json`):**
  - `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`.
  - `Permissions-Policy: camera=(), microphone=(self), geolocation=()` — unlocks Voice "Ask the Match" while blocking camera and geolocation.
  - Tightened `Content-Security-Policy`: `default-src 'self'`, `script-src 'self'`, Google Fonts `style-src`/`font-src`, `img-src 'self' data: https://upload.wikimedia.org https://*.wikimedia.org`, `connect-src 'self' https://*.onrender.com wss://*.onrender.com https://en.wikipedia.org` (no `localhost` origins in production), `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`.
  - SPA rewrite excludes `/sw.js`, `/manifest.webmanifest`, `/favicon.svg`, and `/assets/`; `/sw.js` serves with `max-age=0, must-revalidate`.
- **Zero Unsafe HTML Injection:** Frontend renders chat messages, commentary, and formatted AI answers as plain React nodes without `dangerouslySetInnerHTML`.

### Two-Layer Chat Moderation Policy
- **Layer 1 (local deterministic, always on — `server/services/moderation.js`):** Unicode `NFKC` normalization, zero-width stripping, **Cyrillic & Greek homoglyph folding**, repetition collapse, leetspeak folding (incl. mid-word `!`), spaced-letter and punctuation-collapsed evasion detection, slur/threat/phishing filters, and flood detection — preserving positive cricket idioms.
- **Layer 2 (Groq classifier):** Wraps untrusted fan text in `<fan_message>...</fan_message>` tags to resist prompt injection.
- **Outage behavior:** Clear abuse is blocked locally. A narrow allowlist keeps familiar safe cricket phrases available; unclassified text fails closed with `503` if Groq is unconfigured, timed out (`4s`), returns invalid output, or is cooling down (`429`).

### WebSocket DoS & Ordering Hardening (`server/services/wsHub.js`)
- `maxPayload: 4096`, `try/catch` URL parsing, `matchId` allowlist regex + short-TTL cached `Match.exists()` check (`1008` policy close on invalid/unknown matches).
- Every socket starts in `ws.mode = 'replaying'` before joining its room; replay batch capped at `500` (`truncated: true` sentinel), `replayBuffer` cap `500`, `eventBuffer` cap `200` (`1011 replay_overflow` on breach), exact `ws.lastSentSeq` reported on `snapshot`.
- `safeSend()` drops slow consumers exceeding `1_048_576` bytes (`1008 slow_consumer`) to protect server memory; `30s` ping/pong heartbeat reaps dead connections.

### AI Grounding & Guardrails
- `POST /api/matches/:id/ask` computes stats deterministically from MongoDB, honors format-aware refusal checks (`isFormatMismatch` + `UNGROUNDED_TOPIC_PATTERN`), strips prompt echoes, and blocks hallucinated external player names via `containsExternalPlayerMention` (`source: 'guardrail'`, `grounded: false`).
- `POST /api/leagues/ask` checks season replies via `isGroundedLeagueSeasonReply`; `POST /api/stadiums/ask` checks capacity figures via `hasUngroundedCapacityNumber`.
- Async G2 innings summaries are constrained to 3 grounded highlights and fall back deterministically when Groq is unavailable.

## Automated Test Coverage

- **Unit Suite (`cd server && npm test`):** **34 pass / 0 fail** (7 suites) covering scorecard math, dynamic DRS (`0/1/2/3`), prediction matrix, commentary templates, match stats/grounding/refusals, G2 3-highlight innings summaries, Layer-1 homoglyph/leetspeak/idiom moderation, aggregate Groq budgets, simulator timeout serialization, 32-league catalog & fallback Q&A, and 26-stadium catalog & fallback Q&A.
- **Integration Suite (`cd server && npm run test:integration`):** Strict by default; **11 end-to-end tests** in `server/test/integration.test.js` cover health/error shapes, auth/RBAC/72-byte password check, strict prediction types & `totalCount`, chat moderation & `Retry-After` `429`, grounded `/ask` refusal, **50-client concurrent WS fan-out (`<1000ms`)**, gapless reconnect replay, future-cursor clamping, `1008` unknown-match close, leagues/stadiums API caps, and `completed-kpl-1` 1:1 scorecard reconciliation + DRS quotas. Run only against localhost or explicitly disposable staging.
- **Frontend Gates (`client/`):** `tsc -p tsconfig.app.json --noEmit`, `tsc -p tsconfig.node.json --noEmit`, `oxlint` (**0 warnings / 0 errors** across 72 files), and `npm run build`.

## Residual Risks & Horizontal Scaling Notes
- **Simulator Timeout Safety:** A tick request times out for its caller after `12s`, but its match gate stays held until the underlying operation settles; MongoDB socket operations are bounded at `20s` so a late DB operation cannot overlap a newer tick indefinitely.
- **Single-Instance State:** In-memory `rooms`, `rateLimit` Maps, `groqCooldownUntil`, `scorecardCache`, and simulator mutexes are appropriate for a single-instance deployment; scaling to 100k concurrent fans requires moving pub/sub, replay tails, rate limits, circuit breakers, caches, and leader election to **Redis** (see [README.md](README.md)).
- **Browser Offline Cache:** `localStorage` caches non-sensitive public match scorecards (`krikbuzz_offline_scorecard_*`), replay cursors, and local upcoming-match notes; JWT tokens should be rotated if any device compromise is suspected.
- **Secret Hygiene:** `server/.env`, `node_modules/`, and `dist/` are excluded via `.gitignore` and never committed. Rotate `JWT_SECRET`, `ADMIN_PASSWORD`, or `GROQ_API_KEY` if ever exposed outside hosting dashboards.
