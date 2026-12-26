import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Scale } from 'lucide-react';
import type { MatchSummary } from '../../types/cricket';
import { getBroadcastTheme } from '../../utils/broadcastTheme';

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

  const theme = getBroadcastTheme(match?.format, match?.ballType);
  return (
    <div className={`${theme.rootClass} ${theme.rects.reviews} rounded-2xl p-3.5`}>
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        className="flex min-h-[40px] w-full items-center justify-between gap-2 text-left"
      >
        <span
          className={`${theme.headingFontClass} flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-950 uppercase`}
        >
          <Scale
            className="h-3.5 w-3.5 text-emerald-800"
            aria-hidden="true"
          />
          <span>Reviews Summary</span>
          <span className="rounded border border-emerald-700/40 bg-emerald-100 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-900 normal-case">
            {drs.maxReviewsPerInnings} / inn
          </span>
        </span>

        <span className="flex items-center gap-2">
          <span className="rounded-full border border-slate-900/20 bg-white/85 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-950 tabular-nums-strict">
            {reviews.length}
          </span>
          <ChevronDown
            className={`h-4 w-4 text-slate-700 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-emerald-800' : ''
            }`}
            aria-hidden="true"
          />
        </span>
      </button>

      {/* Compact preview of the most recent review while collapsed */}
      {!isOpen && (
        <div className="mt-2.5 border-t border-slate-900/15 pt-2.5">
          {latestReview ? (
            <div className="flex flex-col gap-1.5 rounded-xl border border-slate-900/15 bg-white/75 px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="font-mono text-[10px] font-semibold text-slate-700 tabular-nums-strict">
                  Inn {latestReview.innings} · Ov {latestReview.overLabel} ·{' '}
                  <strong className="text-slate-950">
                    {latestReview.takenByShort}
                  </strong>
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${
                    latestReview.outcome === 'successful'
                      ? 'border-emerald-700/45 bg-emerald-100 text-emerald-900'
                      : 'border-rose-700/45 bg-rose-100 text-rose-900'
                  }`}
                >
                  {latestReview.outcome === 'successful'
                    ? 'Successful'
                    : 'Unsuccessful'}
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-800">
                <span className="text-slate-600">
                  {latestReview.beforeStatement}
                </span>{' '}
                →{' '}
                <span
                  className={
                    latestReview.outcome === 'successful'
                      ? 'font-bold text-emerald-800'
                      : 'font-semibold text-slate-900'
                  }
                >
                  {latestReview.afterStatement}
                </span>
              </p>
            </div>
          ) : (
            <p className="text-xs font-medium text-slate-700">
              No reviews taken yet in this match
            </p>
          )}
        </div>
      )}

      {/* Expanded downward chronological history (#1 top -> #N bottom, auto-scrolled to #N) */}
      {isOpen && (
        <div className="mt-3 border-t border-slate-900/15 pt-3">
          {reviews.length === 0 ? (
            <p className="text-xs font-medium text-slate-700">
              No reviews taken yet in this match
            </p>
          ) : (
            <>
              {reviews.length > 1 && (
                <p className="mb-2 text-center font-mono text-[10px] font-semibold text-slate-700">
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
                      className="flex flex-col gap-2 rounded-xl border border-slate-900/15 bg-white/80 p-3 text-xs"
                    >
                      {/* 1. Review # & Timing */}
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-mono text-[11px] font-bold text-slate-950 tabular-nums-strict">
                          Review #{review.reviewNumber}
                          <span className="font-medium text-slate-700">
                            {' '}
                            · Inn {review.innings} · Ov {review.overLabel}
                          </span>
                        </span>

                        {/* 4. Result Badge */}
                        <span
                          className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${
                            isSuccess
                              ? 'border-emerald-700/45 bg-emerald-100 text-emerald-900'
                              : 'border-rose-700/45 bg-rose-100 text-rose-900'
                          }`}
                        >
                          {isSuccess
                            ? 'Successful · Review Retained ✓'
                            : 'Unsuccessful · Review Lost ✕'}
                        </span>
                      </div>

                      {/* 2. Taken By & 3. Matchup */}
                      <div className="flex flex-col gap-0.5 text-[11px] text-slate-700">
                        <p>
                          <span className="text-slate-600">Taken by:</span>{' '}
                          <strong className="font-bold text-slate-950">
                            {review.takenByTeam} (
                            {review.takenByRole === 'batting'
                              ? 'Batting'
                              : 'Bowling'}
                            )
                          </strong>
                        </p>
                        <p>
                          <span className="text-slate-600">Batting:</span>{' '}
                          <strong className="font-semibold text-slate-950">
                            {review.batter}
                          </strong>{' '}
                          · <span className="text-slate-600">Bowling:</span>{' '}
                          <strong className="font-semibold text-slate-950">
                            {review.bowler}
                          </strong>
                        </p>
                      </div>

                      {/* 5. Umpire Statements (Before & After) */}
                      <div className="flex flex-col gap-1 rounded-lg border border-slate-900/12 bg-slate-900/5 px-2.5 py-2 text-[11px]">
                        <p className="text-slate-800">
                          <span className="font-bold text-slate-700">
                            Before Review (On-Field):
                          </span>{' '}
                          {review.beforeStatement}
                        </p>
                        <p
                          className={
                            isSuccess
                              ? 'font-bold text-emerald-800'
                              : 'font-semibold text-rose-800'
                          }
                        >
                          <span
                            className={`font-bold ${
                              isSuccess ? 'text-emerald-900' : 'text-rose-900'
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
