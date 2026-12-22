import { useMemo } from 'react';
import { PieChart as PieChartIcon } from 'lucide-react';
import {
  Pie,
  PieChart,
  ResponsiveContainer,
  Sector,
  Tooltip,
  type PieSectorShapeProps,
  type TooltipContentProps,
} from 'recharts';
import type { LiveBall } from '../../hooks/useMatchSocket';
import type { InningsScorecard } from '../../types/cricket';
import { ChartTooltipCard } from './ChartTooltipCard';

interface RunBreakdownChartProps {
  innings: InningsScorecard;
  cycleBalls: LiveBall[];
}

interface BreakdownSlice {
  name: string;
  value: number;
  fill: string;
  pct: number;
}

function isBreakdownSlice(value: unknown): value is BreakdownSlice {
  return (
    typeof value === 'object' &&
    value !== null &&
    'name' in value &&
    'value' in value &&
    'fill' in value &&
    'pct' in value
  );
}

// Recharts v3 custom sector shape replaces deprecated <Cell>
function DonutSectorShape(props: PieSectorShapeProps) {
  const {
    cx,
    cy,
    innerRadius,
    outerRadius,
    startAngle,
    endAngle,
    fill,
    cornerRadius,
    isActive,
  } = props;

  if (
    typeof cx !== 'number' ||
    typeof cy !== 'number' ||
    typeof innerRadius !== 'number' ||
    typeof outerRadius !== 'number'
  ) {
    return <g />;
  }

  return (
    <Sector
      cx={cx}
      cy={cy}
      innerRadius={innerRadius}
      outerRadius={isActive ? outerRadius + 4 : outerRadius}
      startAngle={startAngle}
      endAngle={endAngle}
      fill={typeof fill === 'string' ? fill : '#0ea5e9'}
      cornerRadius={typeof cornerRadius === 'number' ? cornerRadius : 4}
      fillOpacity={isActive ? 1 : 0.9}
    />
  );
}

function BreakdownTooltip({ active, payload }: TooltipContentProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const raw: unknown = payload[0]?.payload;
  if (!isBreakdownSlice(raw)) {
    return null;
  }

  return (
    <ChartTooltipCard
      title={raw.name}
      rows={[
        { label: 'Runs', value: String(raw.value), color: raw.fill },
        { label: 'Share', value: `${raw.pct.toFixed(1)}%` },
      ]}
    />
  );
}

export function RunBreakdownChart({
  innings,
  cycleBalls,
}: RunBreakdownChartProps) {
  const { slices, activeSlices, boundaryPct, dotInfo } = useMemo(() => {
    // Derive exact run buckets directly from innings totals so 240-ball WS capping never skews data
    const sixRuns = innings.batting.reduce((sum, b) => sum + b.sixes * 6, 0);
    const fourRuns = innings.batting.reduce((sum, b) => sum + b.fours * 4, 0);
    const extraRuns = innings.extras.total;
    const runningRuns = Math.max(0, innings.runs - sixRuns - fourRuns - extraRuns);

    const denom = Math.max(1, innings.runs);
    const allSlices: BreakdownSlice[] = [
      {
        name: 'Sixes (6s)',
        value: sixRuns,
        fill: '#f59e0b',
        pct: innings.runs > 0 ? (sixRuns / denom) * 100 : 0,
      },
      {
        name: 'Fours (4s)',
        value: fourRuns,
        fill: '#10b981',
        pct: innings.runs > 0 ? (fourRuns / denom) * 100 : 0,
      },
      {
        name: 'Running (1/2/3)',
        value: runningRuns,
        fill: '#0ea5e9',
        pct: innings.runs > 0 ? (runningRuns / denom) * 100 : 0,
      },
      {
        name: 'Extras',
        value: extraRuns,
        fill: '#8b5cf6',
        pct: innings.runs > 0 ? (extraRuns / denom) * 100 : 0,
      },
    ];

    const matchingLegal = cycleBalls.filter(
      (b) => b.innings === innings.inningsNumber && b.isLegal
    );
    const dotCount = matchingLegal.filter(
      (b) => b.runsOffBat === 0 && b.extraType === 'none'
    ).length;

    const computedDot =
      matchingLegal.length > 0
        ? {
            pct: (dotCount / matchingLegal.length) * 100,
            isRecentSubset: matchingLegal.length < innings.legalBalls,
            sampleSize: matchingLegal.length,
          }
        : null;

    return {
      slices: allSlices,
      activeSlices: allSlices.filter((s) => s.value > 0),
      boundaryPct:
        innings.runs > 0 ? ((fourRuns + sixRuns) / denom) * 100 : 0,
      dotInfo: computedDot,
    };
  }, [innings, cycleBalls]);

  return (
    <section
      aria-label={`Run breakdown chart for ${innings.battingTeam}`}
      className="glass-card flex h-full flex-col rounded-2xl p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-white">
            <PieChartIcon
              className="h-4 w-4 text-neon-violet-bright"
              aria-hidden="true"
            />
            Run Composition
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {innings.shortName} · Inn {innings.inningsNumber}
          </p>
        </div>

        {dotInfo && (
          <span
            title={`Based on ${dotInfo.sampleSize} legal deliveries`}
            className="rounded-full border border-stadium-border bg-stadium-deep/75 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300 tabular-nums-strict"
          >
            {dotInfo.isRecentSubset ? 'Recent dot' : 'Dot'}{' '}
            {dotInfo.pct.toFixed(0)}%
          </span>
        )}
      </div>

      {activeSlices.length === 0 ? (
        <div className="flex h-60 flex-col items-center justify-center rounded-xl border border-stadium-border bg-stadium-deep/45 px-4 text-center sm:h-68">
          <PieChartIcon
            className="mb-2 h-6 w-6 text-slate-500"
            aria-hidden="true"
          />
          <p className="text-xs font-medium text-slate-300">
            No runs scored yet in innings {innings.inningsNumber}
          </p>
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-between gap-3">
          <div className="relative h-48 w-full min-w-0 sm:h-52">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart accessibilityLayer>
                <Pie
                  data={activeSlices}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius="60%"
                  outerRadius="84%"
                  paddingAngle={3}
                  stroke="none"
                  shape={DonutSectorShape}
                  isAnimationActive="auto"
                />
                <Tooltip
                  content={BreakdownTooltip}
                  isAnimationActive="auto"
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Centered Metric Overlay */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-2xl font-bold text-white tabular-nums-strict">
                {innings.runs}
              </span>
              <span className="font-mono text-[10px] font-semibold text-neon-emerald-bright tabular-nums-strict">
                {boundaryPct.toFixed(0)}% Bnd
              </span>
            </div>
          </div>

          <ul className="grid grid-cols-2 gap-1.5 text-xs">
            {slices.map((slice) => (
              <li
                key={slice.name}
                className="flex items-center justify-between gap-1.5 rounded-lg border border-stadium-border/70 bg-stadium-deep/55 px-2.5 py-1.5"
              >
                <span className="flex min-w-0 items-center gap-1.5 text-[11px] text-slate-300">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: slice.fill }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{slice.name}</span>
                </span>
                <span className="shrink-0 font-mono text-[11px] font-semibold text-white tabular-nums-strict">
                  {slice.value}
                  <span className="ml-1 text-[10px] font-normal text-slate-400">
                    ({slice.pct.toFixed(0)}%)
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
