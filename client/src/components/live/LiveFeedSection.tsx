import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, FilterX, Radio } from 'lucide-react';
import type { LiveBall } from '../../hooks/useMatchSocket';
import type { AppTab, MatchSummary } from '../../types/cricket';
import { BallFilterBar, type BallFilter } from './BallFilterBar';
import { CurrentOverStrip } from './CurrentOverStrip';
import { LiveInsightsPanel } from './LiveInsightsPanel';
import { OverGroupCard } from './OverGroupCard';

interface LiveFeedSectionProps {
  matchId: string;
  match: MatchSummary | null;
  balls: LiveBall[];
  lastSeq: number;
  onNavigateTab: (tab: AppTab) => void;
}

interface OverGroup {
  groupKey: string;
  cycle: number;
  innings: 1 | 2;
  over: number;
  allBalls: LiveBall[];
  visibleBalls: LiveBall[];
  battingTeamShort: string;
  battingTeamName: string;
}

const SCROLL_THRESHOLD_PX = 420;
// Matches AppShell sticky top utility bar height (h-16 = 4rem)
const STICKY_OVER_HEADER_TOP = 'top-16';

function matchesFilter(ball: LiveBall, filter: BallFilter): boolean {
  switch (filter) {
    case 'boundaries':
      return ball.runsOffBat === 4 || ball.runsOffBat === 6;
    case 'wickets':
      return ball.isWicket;
    case 'extras':
      return ball.extraType !== 'none';
    default:
      return true;
  }
}

export function LiveFeedSection({
  matchId,
  match,
  balls,
  lastSeq,
  onNavigateTab,
}: LiveFeedSectionProps) {
  const [activeFilter, setActiveFilter] = useState<BallFilter>('all');
  const [activeInningsOnly, setActiveInningsOnly] = useState(false);
  const [showJumpButton, setShowJumpButton] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const isScrolledDownRef = useRef(false);
  const prevLatestSeqRef = useRef<number>(lastSeq);

  const latestSeq = useMemo(() => {
    if (balls.length === 0) return lastSeq;
    return Math.max(lastSeq, balls[balls.length - 1].seq);
  }, [balls, lastSeq]);

  // Passive scroll listener powering the non-intrusive "Jump to latest" pill
  useEffect(() => {
    const handleScroll = () => {
      const scrolled = window.scrollY > SCROLL_THRESHOLD_PX;
      isScrolledDownRef.current = scrolled;
      setShowJumpButton(scrolled);
      if (!scrolled) {
        setUnreadCount(0);
      }
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Accumulate unread count only when new deliveries arrive while scrolled down
  useEffect(() => {
    const prev = prevLatestSeqRef.current;
    prevLatestSeqRef.current = latestSeq;
    // Skip initial hydration jump (0 -> N) so browser scroll restoration never shows phantom unread balls
    if (prev > 0 && latestSeq > prev && isScrolledDownRef.current) {
      setUnreadCount((count) => count + (latestSeq - prev));
    }
  }, [latestSeq]);

  const handleJumpToLatest = () => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: 0,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
    setUnreadCount(0);
  };

  const feedData = useMemo(() => {
    const effectiveCycle =
      match?.cycle ??
      (balls.length > 0 ? balls[balls.length - 1].cycle : null);

    // Restrict grouping strictly to the active cycle so resets never mix cycles
    const cycleBalls =
      effectiveCycle !== null
        ? balls.filter((b) => b.cycle === effectiveCycle)
        : balls;

    const hasInnings1 = cycleBalls.some((b) => b.innings === 1);
    const hasInnings2 = cycleBalls.some((b) => b.innings === 2);
    const hasMultipleInnings = hasInnings1 && hasInnings2;

    const activeInningsNumber = match?.currentInnings ?? (hasInnings2 ? 2 : 1);

    const scopedBalls =
      hasMultipleInnings && activeInningsOnly
        ? cycleBalls.filter((b) => b.innings === activeInningsNumber)
        : cycleBalls;

    const counts: Record<BallFilter, number> = {
      all: scopedBalls.length,
      boundaries: 0,
      wickets: 0,
      extras: 0,
    };

    for (const ball of scopedBalls) {
      if (ball.runsOffBat === 4 || ball.runsOffBat === 6) counts.boundaries += 1;
      if (ball.isWicket) counts.wickets += 1;
      if (ball.extraType !== 'none') counts.extras += 1;
    }

    // Group by (cycle, innings, over); preserve unfiltered allBalls for true over totals
    const groupMap = new Map<string, OverGroup>();
    for (const ball of scopedBalls) {
      const groupKey = `${ball.cycle}-${ball.innings}-${ball.over}`;
      let group = groupMap.get(groupKey);
      if (!group) {
        const innMeta = match?.innings[ball.innings - 1];
        group = {
          groupKey,
          cycle: ball.cycle,
          innings: ball.innings,
          over: ball.over,
          allBalls: [],
          visibleBalls: [],
          battingTeamShort: innMeta?.shortName || `I${ball.innings}`,
          battingTeamName: innMeta?.battingTeam || `Inn ${ball.innings}`,
        };
        groupMap.set(groupKey, group);
      }
      group.allBalls.push(ball);
      if (matchesFilter(ball, activeFilter)) {
        group.visibleBalls.push(ball);
      }
    }

    const groups = Array.from(groupMap.values())
      .filter((group) => group.visibleBalls.length > 0)
      .map((group) => ({
        ...group,
        // Newest ball first inside each over card
        visibleBalls: group.visibleBalls.slice().sort((a, b) => b.seq - a.seq),
      }))
      // Newest innings and newest over at the top
      .sort((a, b) => b.innings - a.innings || b.over - a.over);

    const activeInningsBalls = cycleBalls.filter(
      (b) => b.innings === activeInningsNumber
    );
    const latestActiveOver = activeInningsBalls.reduce(
      (max, b) => Math.max(max, b.over),
      0
    );

    const totalVisibleBalls = groups.reduce(
      (sum, g) => sum + g.visibleBalls.length,
      0
    );

    return {
      hasMultipleInnings,
      activeInningsNumber,
      counts,
      groups,
      latestActiveOver,
      totalVisibleBalls,
      hasAnyBalls: cycleBalls.length > 0,
    };
  }, [match, balls, activeFilter, activeInningsOnly]);

  const filterActive = activeFilter !== 'all';

  return (
    <div className="flex flex-col gap-4">
      <CurrentOverStrip match={match} balls={balls} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Main Ball-by-Ball Feed */}
        <section
          aria-label="Ball-by-ball live feed"
          className="order-1 flex min-w-0 flex-col gap-3 lg:col-span-8"
        >
          <BallFilterBar
            activeFilter={activeFilter}
            onFilterChange={setActiveFilter}
            counts={feedData.counts}
            activeInningsOnly={activeInningsOnly}
            activeInningsNumber={feedData.activeInningsNumber}
            onToggleInningsScope={() => setActiveInningsOnly((prev) => !prev)}
            hasMultipleInnings={feedData.hasMultipleInnings}
            totalVisibleBalls={feedData.totalVisibleBalls}
          />

          {/* Smart Jump-to-Latest Pill (anchored bottom-center to avoid sticky over-header collisions) */}
          {showJumpButton && (
            <button
              type="button"
              onClick={handleJumpToLatest}
              className="fixed bottom-20 left-1/2 z-30 inline-flex min-h-[40px] -translate-x-1/2 items-center gap-1.5 rounded-full bg-gradient-to-r from-neon-emerald to-neon-sky-bright px-4 py-2 text-xs font-bold text-stadium-deep shadow-[0_8px_28px_rgba(16,185,129,0.4)] transition-transform hover:scale-105 lg:bottom-6"
            >
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {unreadCount > 0
                  ? `Latest ball (+${unreadCount})`
                  : 'Jump to latest'}
              </span>
            </button>
          )}

          {!feedData.hasAnyBalls ? (
            <div className="kb-rect-ivory flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
              <Radio
                className="mb-3 h-7 w-7 animate-pulse text-emerald-700"
                aria-hidden="true"
              />
              <h2 className="font-display text-base font-bold text-slate-950">
                Waiting for first ball…
              </h2>
              <p className="mt-1 max-w-xs text-xs font-medium text-slate-700">
                Deliveries stream automatically every few seconds once the match
                is underway.
              </p>
            </div>
          ) : feedData.groups.length === 0 ? (
            <div className="kb-rect-ivory flex flex-col items-center justify-center rounded-2xl px-6 py-10 text-center">
              <FilterX
                className="mb-2.5 h-6 w-6 text-slate-700"
                aria-hidden="true"
              />
              <p className="text-sm font-bold text-slate-950">
                No {activeFilter === 'boundaries' ? 'boundaries' : activeFilter}{' '}
                match this filter
              </p>
              <p className="mt-1 text-xs font-medium text-slate-700">
                New deliveries appear live as soon as they happen.
              </p>
              <button
                type="button"
                onClick={() => setActiveFilter('all')}
                className="mt-4 inline-flex min-h-[40px] items-center rounded-xl border border-blue-700/40 bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
              >
                Clear filter
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {feedData.groups.map((group, idx) => {
                const isCurrentOver =
                  match?.status === 'live' &&
                  group.innings === match.currentInnings &&
                  group.over === feedData.latestActiveOver &&
                  !group.allBalls.some((b) => b.overCompleted);
                return (
                  <OverGroupCard
                    key={group.groupKey}
                    groupKey={group.groupKey}
                    cycle={group.cycle}
                    innings={group.innings}
                    over={group.over}
                    battingTeamShort={group.battingTeamShort}
                    battingTeamName={group.battingTeamName}
                    balls={group.visibleBalls}
                    summaryBalls={group.allBalls}
                    isCurrentOver={isCurrentOver}
                    defaultExpanded={idx < 2}
                    latestSeq={latestSeq}
                    stickyTopClass={STICKY_OVER_HEADER_TOP}
                    filterActive={filterActive}
                  />
                );
              })}
            </div>
          )}
        </section>

        {/* Live Insights Side Rail (stacks cleanly beneath the feed on mobile) */}
        <div className="order-2 min-w-0 lg:sticky lg:top-20 lg:col-span-4 lg:self-start">
          <LiveInsightsPanel
            matchId={matchId}
            match={match}
            balls={balls}
            onNavigateTab={onNavigateTab}
          />
        </div>
      </div>
    </div>
  );
}
