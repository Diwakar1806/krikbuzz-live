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
        <div className="max-w-[88%] rounded-2xl rounded-tr-md border border-neon-sky/35 bg-neon-sky/16 px-3.5 py-2.5 text-sm text-white sm:max-w-[78%]">
          <p className="break-words">{entry.question}</p>
        </div>
        <span className="font-mono text-[10px] text-slate-500 tabular-nums-strict">
          {formatClockTime(entry.createdAt)}
        </span>
      </div>

      {/* Assistant Answer */}
      <div className="flex items-start gap-2.5">
        <span
          aria-hidden="true"
          className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-neon-violet/20 text-neon-violet-bright ring-1 ring-neon-violet/40"
        >
          <Sparkles className="h-4 w-4" />
        </span>

        <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-neon-violet/30 bg-stadium-elevated/75 p-3.5">
          {entry.isLoading ? (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium text-neon-violet-bright">
                Checking live match stats…
              </p>
              <div className="h-2.5 w-11/12 animate-shimmer rounded" />
              <div className="h-2.5 w-4/5 animate-shimmer rounded" />
              <div className="h-2.5 w-3/5 animate-shimmer rounded" />
            </div>
          ) : entry.error ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs text-rose-200">
                <AlertCircle
                  className="h-4 w-4 shrink-0 text-neon-crimson"
                  aria-hidden="true"
                />
                <span>{entry.error}</span>
              </p>
              {onRetry && (
                <button
                  type="button"
                  onClick={() => onRetry(entry.id, entry.question)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-neon-crimson/45 bg-neon-crimson/18 px-2.5 text-xs font-semibold text-white hover:bg-neon-crimson/30"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  Retry
                </button>
              )}
            </div>
          ) : entry.answer ? (
            <div className="flex flex-col gap-2.5">
              {/* Source + Grounding Badges + Copy */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stadium-border/70 pb-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${
                      entry.source === 'groq'
                        ? 'bg-neon-violet/20 text-neon-violet-bright ring-neon-violet/40'
                        : 'bg-stadium-deep/80 text-slate-300 ring-stadium-border'
                    }`}
                  >
                    {entry.source === 'groq' ? (
                      <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                    ) : (
                      <Database className="h-2.5 w-2.5" aria-hidden="true" />
                    )}
                    {entry.source === 'groq' ? 'Groq AI' : 'Local Stats'}
                  </span>

                  {entry.isRefusal ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-neon-amber/15 px-2 py-0.5 text-[10px] font-semibold text-neon-gold ring-1 ring-neon-amber/35">
                      <Info className="h-2.5 w-2.5" aria-hidden="true" />
                      No match data
                    </span>
                  ) : (
                    entry.grounded && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-neon-emerald/15 px-2 py-0.5 text-[10px] font-semibold text-neon-emerald-bright ring-1 ring-neon-emerald/35">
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
                  className="inline-flex items-center gap-1 rounded-lg border border-stadium-border bg-stadium-deep/65 px-2 py-1 text-[10px] font-medium text-slate-300 transition-colors hover:border-neon-violet/45 hover:text-white"
                >
                  {copied ? (
                    <>
                      <Check
                        className="h-3 w-3 text-neon-emerald-bright"
                        aria-hidden="true"
                      />
                      <span className="text-neon-emerald-bright">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <FormattedAnswer text={entry.answer} />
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
