import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMyPredictionsQuery } from '../../hooks/useCricketQueries';
import type { LiveBall } from '../../hooks/useMatchSocket';
import type { MatchSummary, Prediction } from '../../types/cricket';
import { ShinyText } from '../ui/ShinyText';
import { LeaderboardPanel } from './LeaderboardPanel';
import { MyPredictionsList } from './MyPredictionsList';
import { OverPickerGrid, type OverSlot } from './OverPickerGrid';
import { PredictionComposer } from './PredictionComposer';
import { ScoringLegendBar } from './ScoringLegendBar';

interface PredictSectionProps {
  matchId: string;
  match: MatchSummary | null;
  balls: LiveBall[];
}

function findEarliestOpenSlot(
  slotsByInnings: Record<number, OverSlot[]>,
  preferredInnings: number
): { innings: number; over: number } | null {
  const order = preferredInnings === 2 ? [2, 1] : [1, 2];
  for (const inn of order) {
    const open = (slotsByInnings[inn] ?? []).find((s) => s.state === 'open');
    if (open) {
      return { innings: inn, over: open.over };
    }
  }
  return null;
}

export function PredictSection({
  matchId,
  match,
  balls,
}: PredictSectionProps) {
  const myPredictionsQuery = useMyPredictionsQuery(matchId);
  const [selectedInnings, setSelectedInnings] = useState<number>(
    match?.currentInnings ?? 1
  );
  const [selectedOver, setSelectedOver] = useState<number | null>(null);
  const conflictActiveRef = useRef(false);

  const handleConflictChange = useCallback((active: boolean) => {
    conflictActiveRef.current = active;
  }, []);

  const { slotsByInnings, firstOpen } = useMemo(() => {
    const oversCount = match?.oversPerInnings ?? 20;
    const activeCycle = match?.cycle ?? null;
    const currentInnings = match?.currentInnings ?? 1;
    const isMatchCompleted = match?.status === 'completed';

    const predictions = myPredictionsQuery.data?.predictions ?? [];
    const predMap = new Map<string, Prediction>();
    if (activeCycle !== null) {
      for (const pred of predictions) {
        if (pred.cycle === activeCycle) {
          predMap.set(`${pred.innings}-${pred.over}`, pred);
        }
      }
    }

    // Track every started over from live/hydrated balls so wides/no-balls lock the over immediately
    const startedOvers = new Set<string>();
    if (activeCycle !== null) {
      for (const ball of balls) {
        if (ball.cycle === activeCycle) {
          startedOvers.add(`${ball.innings}-${ball.over}`);
        }
      }
    }

    const byInnings: Record<number, OverSlot[]> = { 1: [], 2: [] };
    if (!match) {
      return { slotsByInnings: byInnings, firstOpen: null };
    }

    for (const inn of [1, 2] as const) {
      const completedOvers = Math.floor(
        (match.innings[inn - 1]?.legalBalls ?? 0) / 6
      );

      for (let ov = 1; ov <= oversCount; ov += 1) {
        const key = `${inn}-${ov}`;
        const prediction = predMap.get(key);

        let state: OverSlot['state'];
        if (prediction) {
          // Keep user's prediction visible even once the over locks or settles
          state = 'predicted';
        } else if (isMatchCompleted) {
          state = 'completed';
        } else if (
          inn < currentInnings ||
          (inn === currentInnings && ov <= completedOvers) ||
          startedOvers.has(key)
        ) {
          state = 'locked';
        } else {
          state = 'open';
        }

        byInnings[inn].push({ innings: inn, over: ov, state, prediction });
      }
    }

    return {
      slotsByInnings: byInnings,
      firstOpen: findEarliestOpenSlot(byInnings, currentInnings),
    };
  }, [match, balls, myPredictionsQuery.data?.predictions]);

  const jumpToNextOpen = useCallback(() => {
    if (!firstOpen) {
      setSelectedOver(null);
      return;
    }
    setSelectedInnings(firstOpen.innings);
    setSelectedOver(firstOpen.over);
  }, [firstOpen]);

  const currentSlot = useMemo(() => {
    if (selectedOver === null) return null;
    return (
      (slotsByInnings[selectedInnings] ?? []).find(
        (s) => s.over === selectedOver
      ) ?? null
    );
  }, [slotsByInnings, selectedInnings, selectedOver]);

  // Auto-select earliest open over on mount or when a live delivery locks the current slot
  // (pauses while a 409 conflict banner is visible so feedback isn't wiped away)
  useEffect(() => {
    if (!match || conflictActiveRef.current) return;

    if (selectedOver === null || currentSlot?.state !== 'open') {
      if (firstOpen) {
        setSelectedInnings(firstOpen.innings);
        setSelectedOver(firstOpen.over);
      } else if (selectedOver !== null) {
        setSelectedOver(null);
      }
    }
  }, [match, selectedOver, currentSlot?.state, firstOpen]);

  const handleSelectInnings = useCallback(
    (inn: number) => {
      conflictActiveRef.current = false;
      setSelectedInnings(inn);
      const nextOpenInInn = (slotsByInnings[inn] ?? []).find(
        (s) => s.state === 'open'
      );
      setSelectedOver(nextOpenInInn ? nextOpenInInn.over : null);
    },
    [slotsByInnings]
  );

  const handleSelectOver = useCallback((over: number) => {
    conflictActiveRef.current = false;
    setSelectedOver(over);
  }, []);

  const handlePredictionSuccess = useCallback(
    (prediction: Prediction) => {
      // Advance smoothly to the next open over after locking one in
      const next = (slotsByInnings[prediction.innings] ?? []).find(
        (s) => s.state === 'open' && s.over !== prediction.over
      );
      if (next) {
        setSelectedOver(next.over);
      } else if (firstOpen && firstOpen.over !== prediction.over) {
        setSelectedInnings(firstOpen.innings);
        setSelectedOver(firstOpen.over);
      }
    },
    [slotsByInnings, firstOpen]
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight sm:text-xl">
            <ShinyText text="PREDICT & WIN POINTS" tone="gold" />
          </h2>
          <p className="text-xs text-slate-400">
            Pick the run range before an over starts
          </p>
        </div>

        {match && (
          <span className="rounded-full border border-neon-amber/35 bg-neon-amber/12 px-3 py-1 font-mono text-[11px] font-semibold text-neon-gold tabular-nums-strict">
            Cycle #{match.cycle}
          </span>
        )}
      </div>

      <ScoringLegendBar />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
          <OverPickerGrid
            match={match}
            selectedInnings={selectedInnings}
            onSelectInnings={handleSelectInnings}
            selectedOver={selectedOver}
            onSelectOver={handleSelectOver}
            slotsByInnings={slotsByInnings}
            onJumpToNextOpen={jumpToNextOpen}
            hasOpenSlot={firstOpen !== null}
          />

          <PredictionComposer
            matchId={matchId}
            match={match}
            selectedInnings={selectedInnings}
            selectedOver={selectedOver}
            isSelectedOpen={currentSlot?.state === 'open'}
            onPredictionSuccess={handlePredictionSuccess}
            onConflictPickNext={jumpToNextOpen}
            onConflictChange={handleConflictChange}
          />

          <MyPredictionsList
            matchId={matchId}
            currentCycle={match?.cycle ?? null}
          />
        </div>

        <div className="min-w-0 lg:sticky lg:top-20 lg:col-span-5">
          <LeaderboardPanel matchId={matchId} />
        </div>
      </div>
    </div>
  );
}

export default PredictSection;
