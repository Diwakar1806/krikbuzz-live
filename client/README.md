# Krikbuzz Live — Frontend Client

Mobile-first real-time cricket match center built with **React 19**, **TypeScript 7** (`strict: true`), **Vite 8**, **Tailwind CSS v4**, **TanStack Query v5**, **Recharts v3**, and **Lucide React**.

For full architecture, API/WebSocket contracts, reconnect replay design, AI guardrails, and deployment instructions, see the root [../README.md](../README.md).

## Local Development

```bash
npm ci
npm run dev
```

Leave `VITE_API_URL` and `VITE_WS_URL` empty in `.env.local` (see [.env.example](.env.example)) so Vite proxies `/api` and `/ws` directly to `http://localhost:5000`.

## Scripts & Quality Checks

| Command | Description |
|---|---|
| `npm run dev` | Start Vite dev server on `http://localhost:5173` with `/api` + `/ws` proxy |
| `npm run build` | Type-check (`tsc -b`) and build production bundle with Rolldown vendor chunks |
| `npm run preview` | Preview production build locally on `http://localhost:4173` |
| `npm run lint` | Run Oxlint across `src/` |
| `npx tsc -p tsconfig.app.json --noEmit` | Strict TypeScript check for app source |
| `npx tsc -p tsconfig.node.json --noEmit` | Strict TypeScript check for Vite config |

## Production Notes

- Set `VITE_API_URL` (no trailing slash) and `VITE_WS_URL` (`wss://<backend>/ws`) in Vercel.
- [vercel.json](vercel.json) configures SPA rewrites, immutable asset caching, `Permissions-Policy`, and `Content-Security-Policy`.
- Heavy tabs (`Scorecard`, `Predict`, `Chat`, `Ask AI`) are lazy-loaded with Data Saver–aware prefetching and `ErrorBoundary` recovery.
