import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Scale } from 'lucide-react';
import type { MatchSummary } from '../../types/cricket';

interface ReviewsSummaryCardProps {
  match: MatchSummary | null;
}

export function ReviewsSummaryCard({ match }: ReviewsSummaryCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const wasNearBottomRef = useRef(true);
  const prevCountRef = useRef(0);

  const drs = match?.drs;
  const reviews = drs?.reviews ?? [];
  const latestReview =
    reviews.length > 0 ? reviews[reviews.length - 1] : null;

  // Auto-scroll to the latest review when expanding, and follow new live reviews if near bottom
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!isOpen || !el) {
      prevCountRef.current = reviews.length;
      return;
    }

    const addedReview = reviews.length > prevCountRef.current;
    if (prevCountRef.current === 0 || (addedReview && wasNearBottomRef.current)) {
      el.scrollTop = el.scrollHeight;
      wasNearBottomRef.current = true;
    }
    prevCountRef.current = reviews.length;
  }, [isOpen, reviews.length]);

  // Silent omission: render nothing at all on non-DRS or 0-review matches
  if (!drs?.enabled || drs.maxReviewsPerInnings <= 0) {
    return null;
  }

  const handleToggle = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        // Ensure next expand always opens scrolled straight to the latest review
        prevCountRef.current = 0;
        wasNearBottomRef.current = true;
      }
      return next;
    });
  };

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    wasNearBottomRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < 96;
  };

  return (
    <div className="glass-card rounded-2xl p-3.5">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <span className="flex items-center gap-1.5 font-display text-xs font-bold tracking-wider text-slate-200 uppercase">
          <Scale
            className="h-3.5 w-3.5 text-neon-emerald-bright"
            aria-hidden="true"
          />
          <span>Reviews Summary</span>
          <span className="rounded border border-emerald-400/35 bg-emerald-500/12 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-emerald-300 normal-case">
            {drs.maxReviewsPerInnings} / inn
          </span>
        </span>

        <span className="flex items-center gap-2">
          <span className="rounded-full border border-stadium-border bg-stadium-deep/80 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-200 tabular-nums-strict">
            {reviews.length}
          </span>
          <ChevronDown
            className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-neon-emerald-bright' : ''
            }`}
            aria-hidden="true"
          />
        </span>
      </button>

      {/* Compact preview of the most recent review while collapsed */}
      {!isOpen && (
        <div className="mt-2.5 border-t border-stadium-border/70 pt-2.5">
          {latestReview ? (
            <div className="flex flex-col gap-1.5 rounded-xl border border-stadium-border/80 bg-stadium-deep/55 px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="font-mono text-[10px] font-semibold text-slate-300 tabular-nums-strict">
                  Inn {latestReview.innings} · Ov {latestReview.overLabel} ·{' '}
                  <strong className="text-white">
                    {latestReview.takenByShort}
                  </strong>
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
                    latestReview.outcome === 'successful'
                      ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-rose-400/50 bg-rose-500/15 text-rose-300'
                  }`}
                >
                  {latestReview.outcome === 'successful'
                    ? 'Successful'
                    : 'Unsuccessful'}
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-300">
                <span className="text-slate-400">
                  {latestReview.beforeStatement}
                </span>{' '}
                →{' '}
                <span
                  className={
                    latestReview.outcome === 'successful'
                      ? 'font-medium text-emerald-300'
                      : 'text-slate-200'
                  }
                >
                  {latestReview.afterStatement}
                </span>
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              No reviews taken yet in this match
            </p>
          )}
        </div>
      )}

      {/* Expanded downward chronological history (#1 top -> #N bottom, auto-scrolled to #N) */}
      {isOpen && (
        <div className="mt-3 border-t border-stadium-border/75 pt-3">
          {reviews.length === 0 ? (
            <p className="text-xs text-slate-400">
              No reviews taken yet in this match
            </p>
          ) : (
            <>
              {reviews.length > 1 && (
                <p className="mb-2 text-center font-mono text-[10px] text-slate-400">
                  ↑ Scroll up for earlier reviews · #1 to #{reviews.length}
                </p>
              )}

              <div
                ref={scrollContainerRef}
                onScroll={handleScroll}
                className="max-h-[320px] space-y-2.5 overflow-y-auto pr-1"
              >
                {reviews.map((review) => {
                  const isSuccess = review.outcome === 'successful';
                  return (
                    <article
                      key={`${review.reviewNumber}-${review.seq}`}
                      className="flex flex-col gap-2 rounded-xl border border-stadium-border/80 bg-stadium-deep/65 p-3 text-xs"
                    >
                      {/* 1. Review # & Timing */}
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-mono text-[11px] font-bold text-white tabular-nums-strict">
                          Review #{review.reviewNumber}
                          <span className="font-medium text-slate-400">
                            {' '}
                            · Inn {review.innings} · Ov {review.overLabel}
                          </span>
                        </span>

                        {/* 4. Result Badge */}
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${
                            isSuccess
                              ? 'border-emerald-400/55 bg-emerald-500/15 text-emerald-300'
                              : 'border-rose-400/55 bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {isSuccess
                            ? 'Successful · Review Retained ✓'
                            : 'Unsuccessful · Review Lost ✕'}
                        </span>
                      </div>

                      {/* 2. Taken By & 3. Matchup */}
                      <div className="flex flex-col gap-0.5 text-[11px] text-slate-300">
                        <p>
                          <span className="text-slate-400">Taken by:</span>{' '}
                          <strong className="font-semibold text-white">
                            {review.takenByTeam} (
                            {review.takenByRole === 'batting'
                              ? 'Batting'
                              : 'Bowling'}
                            )
                          </strong>
                        </p>
                        <p>
                          <span className="text-slate-400">Batting:</span>{' '}
                          <strong className="font-medium text-slate-100">
                            {review.batter}
                          </strong>{' '}
                          · <span className="text-slate-400">Bowling:</span>{' '}
                          <strong className="font-medium text-slate-100">
                            {review.bowler}
                          </strong>
                        </p>
                      </div>

                      {/* 5. Umpire Statements (Before & After) */}
                      <div className="flex flex-col gap-1 rounded-lg border border-stadium-border/70 bg-stadium-card/65 px-2.5 py-2 text-[11px]">
                        <p className="text-slate-300">
                          <span className="font-semibold text-slate-400">
                            Before Review (On-Field):
                          </span>{' '}
                          {review.beforeStatement}
                        </p>
                        <p
                          className={
                            isSuccess
                              ? 'font-medium text-emerald-300'
                              : 'text-rose-200/90'
                          }
                        >
                          <span
                            className={`font-semibold ${
                              isSuccess ? 'text-emerald-200' : 'text-rose-300'
                            }`}
                          >
                            After Review (Umpire Statement):
                          </span>{' '}
                          {review.afterStatement}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
