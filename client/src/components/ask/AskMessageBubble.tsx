import { memo, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Database,
  Info,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { formatClockTime } from '../../lib/format';
import type { AiSource } from '../../types/cricket';
import { FormattedAnswer } from './FormattedAnswer';

export interface AskEntry {
  id: string;
  question: string;
  answer?: string;
  source?: AiSource;
  grounded?: boolean;
  isRefusal?: boolean;
  isLoading?: boolean;
  error?: string;
  createdAt: string;
}

interface AskMessageBubbleProps {
  entry: AskEntry;
  onRetry?: (id: string, question: string) => void;
}

function AskMessageBubbleInner({ entry, onRetry }: AskMessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    },
    []
  );

  const handleCopy = async () => {
    if (!entry.answer) return;
    try {
      await navigator.clipboard?.writeText(entry.answer);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 1500);
    } catch {
      // Clipboard API may be unavailable on non-HTTPS origins
    }
  };

  return (
    <div className="flex flex-col gap-2.5">
      {/* User Question */}
      <div className="flex flex-col items-end gap-1">
        <div className="max-w-[88%] rounded-2xl rounded-tr-md border border-sky-500 bg-sky-200/95 px-3.5 py-2.5 text-sm font-medium text-slate-950 shadow-xs sm:max-w-[78%]">
          <p className="break-words">{entry.question}</p>
        </div>
        <span className="font-mono text-[10px] font-medium text-slate-600 tabular-nums-strict">
          {formatClockTime(entry.createdAt)}
        </span>
      </div>

      {/* Assistant Answer */}
      <div className="flex items-start gap-2.5">
        <span
          aria-hidden="true"
          className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-700 text-white shadow-xs"
        >
          <Sparkles className="h-4 w-4" />
        </span>

        <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-violet-400/75 bg-white/95 p-3.5 shadow-xs">
          {entry.isLoading ? (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-semibold text-violet-800">
                Checking live match stats…
              </p>
              <div className="h-2.5 w-11/12 animate-shimmer rounded" />
              <div className="h-2.5 w-4/5 animate-shimmer rounded" />
              <div className="h-2.5 w-3/5 animate-shimmer rounded" />
            </div>
          ) : entry.error ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-900">
                <AlertCircle
                  className="h-4 w-4 shrink-0 text-rose-700"
                  aria-hidden="true"
                />
                <span>{entry.error}</span>
              </p>
              {onRetry && (
                <button
                  type="button"
                  onClick={() => onRetry(entry.id, entry.question)}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-rose-700 px-3 text-xs font-semibold text-white hover:bg-rose-800"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  Retry
                </button>
              )}
            </div>
          ) : entry.answer ? (
            <div className="flex flex-col gap-2.5">
              {/* Source + Grounding Badges + Copy */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/10 pb-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${
                      entry.source === 'groq'
                        ? 'bg-violet-100 text-violet-900 ring-violet-500/40'
                        : entry.source === 'guardrail'
                          ? 'bg-teal-100 text-teal-900 ring-teal-600/40'
                          : 'bg-slate-100 text-slate-800 ring-slate-400/50'
                    }`}
                  >
                    {entry.source === 'groq' ? (
                      <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                    ) : entry.source === 'guardrail' ? (
                      <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
                    ) : (
                      <Database className="h-2.5 w-2.5" aria-hidden="true" />
                    )}
                    {entry.source === 'groq'
                      ? 'Groq AI'
                      : entry.source === 'guardrail'
                        ? 'Guardrail'
                        : 'Local Stats'}
                  </span>

                  {entry.isRefusal ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900 ring-1 ring-amber-600/40">
                      <Info className="h-2.5 w-2.5" aria-hidden="true" />
                      No match data
                    </span>
                  ) : (
                    entry.grounded && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900 ring-1 ring-emerald-600/40">
                        <ShieldCheck
                          className="h-2.5 w-2.5"
                          aria-hidden="true"
                        />
                        Grounded
                      </span>
                    )
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  aria-label={copied ? 'Answer copied' : 'Copy answer'}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-900/15 bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-800 transition-colors hover:border-violet-500 hover:bg-violet-50"
                >
                  {copied ? (
                    <>
                      <Check
                        className="h-3 w-3 text-emerald-700"
                        aria-hidden="true"
                      />
                      <span className="text-emerald-800">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <FormattedAnswer text={entry.answer} lightSurface />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export const AskMessageBubble = memo(
  AskMessageBubbleInner,
  (prev, next) =>
    prev.entry.id === next.entry.id &&
    prev.entry.answer === next.entry.answer &&
    prev.entry.isLoading === next.entry.isLoading &&
    prev.entry.error === next.entry.error &&
    prev.entry.source === next.entry.source &&
    prev.entry.grounded === next.entry.grounded &&
    prev.entry.isRefusal === next.entry.isRefusal
);
