import { useQuery } from '@tanstack/react-query';
import { Radio, Sparkles, AlertCircle, CheckCircle2 } from 'lucide-react';
import { fetchHealth, fetchMatches } from './lib/api';
import { DEFAULT_MATCH_ID } from './lib/env';
import { formatRunRate, normalizeMatchText, parseInlineBold } from './lib/format';
import { queryKeys } from './lib/queryClient';

const ACCENT_SWATCHES = [
  { label: 'Live / 4', hex: '#10b981', className: 'bg-neon-emerald' },
  { label: 'SIX', hex: '#f59e0b', className: 'bg-neon-amber' },
  { label: 'WICKET', hex: '#f43f5e', className: 'bg-neon-crimson' },
  { label: 'MM Sky', hex: '#0ea5e9', className: 'bg-neon-sky' },
  { label: 'AI Violet', hex: '#8b5cf6', className: 'bg-neon-violet' },
];

const SMOKE_MARKDOWN = 'Parser check: **bold**\u00a0stats & **safe**\u202frendering active.';

export default function App() {
  const healthQuery = useQuery({
    queryKey: queryKeys.health,
    queryFn: fetchHealth,
  });

  const matchesQuery = useQuery({
    queryKey: queryKeys.matches,
    queryFn: fetchMatches,
  });

  const demoMatch =
    matchesQuery.data?.matches.find((m) => m.id === DEFAULT_MATCH_ID) ??
    matchesQuery.data?.matches[0] ??
    null;
  const activeInnings = demoMatch
    ? demoMatch.innings[Math.max(0, demoMatch.currentInnings - 1)]
    : null;
  const boldSegments = parseInlineBold(normalizeMatchText(SMOKE_MARKDOWN));

  return (
    <main className="stadium-backdrop min-h-[100svh] px-4 py-8 text-slate-100 sm:px-6 sm:py-12">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <header className="glass-card flex items-center gap-4 rounded-2xl p-5 shadow-xl">
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-stadium-elevated ring-1 ring-neon-sky/30">
            <svg
              viewBox="0 0 64 64"
              className="h-9 w-9 animate-seam-spin"
              aria-hidden="true"
            >
              <defs>
                <radialGradient id="kb-ball" cx="32%" cy="28%" r="72%">
                  <stop offset="0%" stopColor="#fb7185" />
                  <stop offset="65%" stopColor="#e11d48" />
                  <stop offset="100%" stopColor="#881337" />
                </radialGradient>
              </defs>
              <circle cx="32" cy="32" r="26" fill="url(#kb-ball)" />
              <path
                d="M18 14c9 10 9 26 0 36M46 14c-9 10-9 26 0 36"
                fill="none"
                stroke="#fef3c7"
                strokeWidth="2.8"
                strokeDasharray="4 3"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="bg-gradient-to-r from-neon-sky-bright via-neon-emerald-bright to-neon-gold bg-clip-text text-2xl font-bold tracking-tight text-transparent sm:text-3xl">
              Krikbuzz Live
            </h1>
            <p className="text-xs text-slate-400 sm:text-sm">
              Floodlight Stadium Neon — Design System &amp; API Smoke Preview
            </p>
          </div>
        </header>

        <section
          aria-label="Accent color swatches"
          className="glass-card rounded-2xl p-5"
        >
          <h2 className="mb-3 text-sm font-semibold tracking-wide text-slate-300 uppercase">
            Accent Palette
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {ACCENT_SWATCHES.map((swatch) => (
              <div
                key={swatch.label}
                className="flex flex-col gap-2 rounded-xl border border-stadium-border bg-stadium-deep/60 p-3"
              >
                <div className={`h-8 w-full rounded-lg ${swatch.className}`} />
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-slate-100">
                    {swatch.label}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    {swatch.hex}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section
          aria-label="Backend connectivity status"
          className="glass-card flex flex-col gap-4 rounded-2xl p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold tracking-wide text-slate-300 uppercase">
              <Radio className="h-4 w-4 text-neon-emerald-bright" aria-hidden="true" />
              Backend Connectivity
            </h2>

            {healthQuery.isPending ? (
              <span className="animate-shimmer rounded-full px-3 py-1 text-xs text-slate-300">
                Checking…
              </span>
            ) : healthQuery.isError ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-neon-crimson/15 px-3 py-1 text-xs font-semibold text-neon-crimson ring-1 ring-neon-crimson/40">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                API Offline
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-neon-emerald/15 px-3 py-1 text-xs font-semibold text-neon-emerald-bright ring-1 ring-neon-emerald/40">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                API {healthQuery.data.status.toUpperCase()}
              </span>
            )}
          </div>

          {matchesQuery.isPending && (
            <div className="h-20 animate-shimmer rounded-xl" />
          )}

          {matchesQuery.isError && (
            <div
              role="alert"
              className="rounded-xl border border-neon-crimson/35 bg-neon-crimson/10 p-3 text-sm text-rose-200"
            >
              Could not reach backend matches endpoint:{' '}
              {matchesQuery.error instanceof Error
                ? matchesQuery.error.message
                : 'Unknown error'}
            </div>
          )}

          {demoMatch && activeInnings && (
            <div className="rounded-xl border border-stadium-border bg-stadium-deep/65 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-neon-sky-bright uppercase">
                    {demoMatch.format} • Match ID: {demoMatch.id}
                  </p>
                  <p className="mt-0.5 font-display text-lg font-semibold text-white">
                    {demoMatch.title}
                  </p>
                </div>
                <div className="text-right">
                  <p className="tabular-nums-strict font-mono text-2xl font-bold text-neon-emerald-bright">
                    {activeInnings.runs}/{activeInnings.wickets}
                  </p>
                  <p className="tabular-nums-strict font-mono text-xs text-slate-400">
                    {activeInnings.overs} ov • RR {formatRunRate(activeInnings.runRate)}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-stadium-border pt-3 font-mono text-xs text-slate-300 tabular-nums-strict">
                <span>Status: {demoMatch.status}</span>
                <span>Cycle: {demoMatch.cycle}</span>
                <span>lastSeq: {demoMatch.lastSeq}</span>
              </div>
            </div>
          )}

          <p className="flex items-center gap-2 border-t border-stadium-border pt-3 text-xs text-slate-300">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-neon-violet-bright" aria-hidden="true" />
            <span>
              {boldSegments.map((seg, idx) =>
                seg.bold ? (
                  <strong key={idx} className="font-semibold text-white">
                    {seg.text}
                  </strong>
                ) : (
                  <span key={idx}>{seg.text}</span>
                )
              )}
            </span>
          </p>
        </section>
      </div>
    </main>
  );
}
