import { useState } from 'react';
import { ChevronDown, ChevronUp, Database, Sparkles } from 'lucide-react';
import type { AiInningsSummary, MatchStatus } from '../../types/cricket';

interface InningsSummaryCardProps {
  summaries?: AiInningsSummary[];
  status?: MatchStatus;
}

export function InningsSummaryCard({
  summaries,
  status,
}: InningsSummaryCardProps) {
  // Default expanded so grounded highlights are immediately visible; user can collapse anytime
  const [expanded, setExpanded] = useState(true);

  if (!summaries || summaries.length === 0) {
    return null;
  }

  const ordered = summaries.slice().sort((a, b) => a.innings - b.innings);
  const badgeText =
    status === 'completed'
      ? 'Full Match Highlights'
      : status === 'innings_break'
        ? 'Innings Break Recap'
        : `${ordered.length} ${ordered.length === 1 ? 'Innings' : 'Innings'} Ready`;

  return (
    <div className="kb-rect-sun rounded-xl p-3 sm:p-3.5">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex min-h-[40px] w-full items-center justify-between gap-2 text-left"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-700 text-white shadow-xs">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className="font-display text-xs font-bold tracking-wide text-slate-950 uppercase sm:text-[13px]">
            AI Innings Summary · 3 Key Highlights
          </span>
          <span className="rounded-full border border-amber-700/35 bg-white/80 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-950">
            {badgeText}
          </span>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-900/15 bg-white/75 px-2 py-1 text-[11px] font-semibold text-slate-800">
          <span className="hidden sm:inline">
            {expanded ? 'Hide' : 'Show'}
          </span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {ordered.map((summary) => (
            <article
              key={`${summary.innings}-${summary.generatedAt}`}
              className={`rounded-xl border border-slate-900/15 bg-white/85 p-3 shadow-xs ${
                ordered.length === 1 ? 'md:col-span-2' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/10 pb-2">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <span className="rounded-md bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                    INN {summary.innings}
                  </span>
                  <h3 className="truncate font-display text-xs font-bold text-slate-950">
                    {summary.teamName || `Innings ${summary.innings}`}
                  </h3>
                  {summary.scoreSummary && (
                    <span className="rounded-full border border-emerald-700/30 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-900 tabular-nums-strict">
                      {summary.scoreSummary}
                    </span>
                  )}
                </div>

                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${
                    summary.source === 'groq'
                      ? 'bg-violet-100 text-violet-900 ring-violet-500/40'
                      : 'bg-slate-100 text-slate-800 ring-slate-400/50'
                  }`}
                >
                  {summary.source === 'groq' ? (
                    <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                  ) : (
                    <Database className="h-2.5 w-2.5" aria-hidden="true" />
                  )}
                  {summary.source === 'groq' ? 'Groq AI' : 'Local Stats'}
                </span>
              </div>

              <ul className="mt-2.5 flex flex-col gap-1.5">
                {summary.highlights.slice(0, 3).map((line, idx) => (
                  <li
                    key={`${summary.innings}-hl-${idx}`}
                    className="flex items-start gap-2 text-xs font-medium leading-relaxed text-slate-800"
                  >
                    <span
                      className="mt-1 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-100 font-mono text-[9px] font-bold text-amber-900 ring-1 ring-amber-600/35"
                      aria-hidden="true"
                    >
                      {idx + 1}
                    </span>
                    <span className="min-w-0">{line}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
