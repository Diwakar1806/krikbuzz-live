# Krikbuzz Live — Frontend Client

Mobile-first real-time cricket match center built with **React 19**, **TypeScript 7** (`strict: true`, `verbatimModuleSyntax`, `erasableSyntaxOnly`), **Vite 8**, **Tailwind CSS v4**, **TanStack Query v5**, **Recharts v3**, and **Lucide React**.

For full system architecture, REST/WebSocket contracts, walkthrough defense, and deployment steps, see [../README.md](../README.md).

## Pages & Features

- **Home (`/`):** Stacked vertical hub with `Completed` / `Live` / `Upcoming` / `Current Leagues`, `All` / `Men's` / `Women's` filters, last-5 form chips (`W`/`L`/`D`), and league points-table modals.
- **Live & Completed Match Center (`/match/:matchId`):** Sticky scoreboard hero, dynamic league-based DRS (`0`/`1`/`2`/`3` reviews + expandable Reviews Summary), Ball-by-Ball feed, Recharts v3 Scorecard & Analytics, Over Predictions & tie-aware Leaderboard, YouTube-style Live Chat rail (desktop) / tab (mobile), and Grounded AI Q&A.
- **Upcoming Match Preview (`/upcoming/:matchId`):** Overview, Head-to-Head record, Critics Win %, and local pre-match discussion.
- **Directory Hubs:** `Players` (`/players`), `Teams` (`/teams`), `Series` (`/series`), `Stats` (`/stats`), `Leagues` (`/leagues`, 32 leagues + Previous Seasons + AI Chatbot), and `Cricket Stadiums` (`/stadiums`, 26 venues + Wikipedia photos + Google Search + AI Chatbot), plus global `Ctrl+K` / `Cmd+K` search.
- **Design System:** Unchanged dark-blue stadium canvas & navbar with sparkling `Oxanium` nav links, animated 3D tri-color cricket ball logo, **12-color light high-contrast rectangles** (`.kb-rect-*`), and **T20 / ODI / Test** broadcast skins.
- **Bonus Features:** Grounded **AI Innings Summary (3 Highlights)**, **Voice "Ask the Match"** (Web Speech API, `en-IN`), opt-in **Wicket Browser Alerts** (`krikbuzz_wicket_alerts`), and **PWA Offline Scorecard** (`manifest.webmanifest`, `sw.js`, and timestamped `localStorage` fallback).

## Local Development

```bash
npm ci
npm run dev
```

Leave `VITE_API_URL` and `VITE_WS_URL` empty in `.env.local` (see [.env.example](.env.example)) so Vite proxies `/api` and `/ws` to `http://localhost:5000`.

## Scripts & Quality Checks

| Command | Description |
|---|---|
| `npm run dev` | Start Vite dev server on `http://localhost:5173` with `/api` + `/ws` proxy |
| `npm run build` | Run `tsc -b` and build production bundle with Rolldown vendor chunks |
| `npm run preview` | Preview production build locally on `http://localhost:4173` |
| `npm run lint` | Run Oxlint across `src/` (verified: 0 warnings, 0 errors across 72 files) |
| `npx tsc -p tsconfig.app.json --noEmit` | Strict TypeScript check for app source |
| `npx tsc -p tsconfig.node.json --noEmit` | Strict TypeScript check for Vite config |

## Production Notes

- Set `VITE_API_URL` (no trailing slash) and `VITE_WS_URL` (`wss://<render-host>/ws`) in Vercel.
- [vercel.json](vercel.json) enforces SPA rewrites (excluding `/sw.js`, `/manifest.webmanifest`, `/favicon.svg`, and `/assets/`), `Permissions-Policy: camera=(), microphone=(self), geolocation=()` (enabling Voice Ask), tightened CSP (`*.onrender.com`, `en.wikipedia.org`, Wikimedia images, Google Fonts), and immutable asset caching.
- Heavy tabs and hub routes are lazy-loaded with `ErrorBoundary` recovery and Data Saver–aware prefetching.
