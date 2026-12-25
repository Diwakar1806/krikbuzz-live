import { useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Rectangle,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
  type TooltipContentProps,
} from 'recharts';
import { formatRunRate } from '../../lib/format';
import type { InningsScorecard } from '../../types/cricket';
import { ChartTooltipCard } from './ChartTooltipCard';

interface ManhattanChartProps {
  inningsList: InningsScorecard[];
  selectedInnings: number;
  oversPerInnings: number;
  teamShort: string;
  teamName: string;
}

interface ManhattanDatum {
  over: number;
  label: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  extras: number;
  summary: string;
  barFill: string;
  isBigOver: boolean;
  wicketMarker: string;
}

const TEAM_HEX_MAP: Record<string, string> = {
  MM: '#1d4ed8',
  CC: '#b45309',
  DD: '#dc2626',
  BB: '#6d28d9',
  KK: '#7e22ce',
  HH: '#c2410c',
  MMW: '#0284c7',
  BBW: '#c026d3',
  DDW: '#e11d48',
  IND: '#1e40af',
  AUS: '#a16207',
  ENG: '#be123c',
  SA: '#15803d',
  INDW: '#0369a1',
  ENGW: '#be185d',
  PP: '#0f766e',
  AA: '#4338ca',
  JJ: '#db2777',
  LL: '#0d9488',
};

function getTeamHex(shortName: string): string {
  const code = shortName.trim().toUpperCase();
  return TEAM_HEX_MAP[code] ?? '#047857';
}

function isManhattanDatum(value: unknown): value is ManhattanDatum {
  return (
    typeof value === 'object' &&
    value !== null &&
    'over' in value &&
    'runs' in value &&
    'wickets' in value &&
    'summary' in value
  );
}

// Recharts v3 custom bar shape replaces deprecated <Cell> for per-bar fills & wicket highlights
function ManhattanBarShape(props: BarShapeProps) {
  const { x, y, width, height, fill, isActive, payload } = props;
  if (typeof x !== 'number' || typeof y !== 'number' || width <= 0 || height < 0) {
    return <g />;
  }

  const hasWicket = isManhattanDatum(payload) && payload.wickets > 0;
  const resolvedFill = typeof fill === 'string' ? fill : '#0ea5e9';

  return (
    <Rectangle
      x={x}
      y={y}
      width={width}
      height={Math.max(height, 2)}
      fill={resolvedFill}
      fillOpacity={isActive ? 1 : 0.9}
      stroke={hasWicket ? '#be123c' : isActive ? '#0f172a' : 'none'}
      strokeWidth={hasWicket ? 1.8 : isActive ? 1.2 : 0}
      radius={[6, 6, 0, 0]}
    />
  );
}

function ManhattanTooltip({ active, payload }: TooltipContentProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const raw: unknown = payload[0]?.payload;
  if (!isManhattanDatum(raw)) {
    return null;
  }

  const overRunRate =
    raw.legalBalls > 0 ? formatRunRate(raw.runs / (raw.legalBalls / 6)) : '0.00';

  return (
    <ChartTooltipCard
      title={`Over ${raw.over}`}
      subtitle={raw.summary}
      rows={[
        { label: 'Runs', value: String(raw.runs), color: raw.barFill },
        { label: 'Extras', value: String(raw.extras), color: '#8b5cf6' },
        { label: 'Over RR', value: overRunRate, color: '#38bdf8' },
      ]}
      footer={
        raw.wickets > 0
          ? `${raw.wickets} ${raw.wickets === 1 ? 'wicket fell' : 'wickets fell'}`
          : undefined
      }
    />
  );
}

interface WicketLabelProps {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  value?: unknown;
}

function renderWicketLabel(props: WicketLabelProps) {
  const marker = typeof props.value === 'string' ? props.value : '';
  if (!marker) {
    return <g />;
  }
  const numX = Number(props.x ?? 0);
  const numY = Number(props.y ?? 0);
  const numWidth = Number(props.width ?? 0);
  const cx = numX + numWidth / 2;
  const cy = Math.max(10, numY - 8);

  return (
    <g>
      <circle cx={cx} cy={cy} r={6.5} fill="#f43f5e" />
      <text
        x={cx}
        y={cy + 3}
        textAnchor="middle"
        fill="#ffffff"
        fontSize={8}
        fontWeight={700}
      >
        {marker}
      </text>
    </g>
  );
}

export function ManhattanChart({
  inningsList,
  selectedInnings,
  oversPerInnings,
  teamShort,
  teamName,
}: ManhattanChartProps) {
  const teamHex = getTeamHex(teamShort);

  const { data, avgRpo, maxRuns, totalLegalBalls } = useMemo(() => {
    const target = inningsList.find(
      (inn) => inn.inningsNumber === selectedInnings
    );
    const breakdown = target?.oversBreakdown ?? [];

    const rows: ManhattanDatum[] = breakdown.map((ov) => {
      const isBigOver = ov.runs >= 12;
      return {
        over: ov.over,
        label: `Ov ${ov.over}`,
        runs: ov.runs,
        wickets: ov.wickets,
        legalBalls: ov.legalBalls,
        extras: ov.extras,
        summary: ov.summary,
        barFill: isBigOver ? '#f59e0b' : teamHex,
        isBigOver,
        wicketMarker: ov.wickets > 0 ? (ov.wickets > 1 ? `${ov.wickets}W` : 'W') : '',
      };
    });

    const totalRuns = rows.reduce((sum, r) => sum + r.runs, 0);
    const totalLegalBalls = rows.reduce((sum, r) => sum + r.legalBalls, 0);
    // Use actual fractional overs bowled so an in-progress partial over doesn't skew Avg RPO
    const average =
      totalLegalBalls > 0
        ? totalRuns / (totalLegalBalls / 6)
        : rows.length > 0
          ? totalRuns / rows.length
          : 0;
    const peak = rows.reduce((max, r) => Math.max(max, r.runs), 6);

    return {
      data: rows,
      avgRpo: Number(average.toFixed(1)),
      maxRuns: peak,
      totalLegalBalls,
    };
  }, [inningsList, selectedInnings, teamHex]);

  return (
    <section
      aria-label={`Runs per over chart for ${teamName}`}
      className="kb-rect-mint flex h-full flex-col rounded-2xl p-4"
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-slate-950">
            <BarChart3 className="h-4 w-4 text-blue-800" aria-hidden="true" />
            Manhattan — Runs / Over
          </h3>
          <p className="mt-0.5 text-[11px] font-medium text-slate-700">
            {teamName} · Inn {selectedInnings} ({data.length} / {oversPerInnings}{' '}
            ov)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold text-slate-800">
          <span className="inline-flex items-center gap-1">
            <span
              className="h-2 w-2 rounded-xs"
              style={{ backgroundColor: teamHex }}
              aria-hidden="true"
            />
            Runs
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              className="h-2 w-2 rounded-xs bg-amber-600"
              aria-hidden="true"
            />
            12+ Big
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              className="h-2 w-2 rounded-full bg-rose-700"
              aria-hidden="true"
            />
            Wicket
          </span>
          {totalLegalBalls >= 6 && (
            <span className="font-mono text-slate-700 tabular-nums-strict">
              Avg {avgRpo.toFixed(1)}
            </span>
          )}
        </div>
      </div>

      {data.length === 0 ? (
        <div className="flex h-60 flex-col items-center justify-center rounded-xl border border-slate-900/15 bg-white/60 px-4 text-center sm:h-68">
          <BarChart3
            className="mb-2 h-6 w-6 text-slate-600"
            aria-hidden="true"
          />
          <p className="text-xs font-semibold text-slate-700">
            No overs bowled yet for {teamName}
          </p>
        </div>
      ) : (
        <div className="h-60 w-full min-w-0 sm:h-68">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart
              data={data}
              accessibilityLayer
              margin={{ top: 20, right: 12, left: -4, bottom: 2 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="rgba(15,23,42,0.14)"
              />
              <XAxis
                dataKey="over"
                tickFormatter={(v: number) => `Ov ${v}`}
                tick={{ fill: '#334155', fontSize: 11 }}
                axisLine={{ stroke: 'rgba(15,23,42,0.24)' }}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                allowDecimals={false}
                width={30}
                domain={[0, Math.ceil(maxRuns * 1.2)]}
                tick={{ fill: '#334155', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              {totalLegalBalls >= 6 && (
                <ReferenceLine
                  y={avgRpo}
                  stroke="#1d4ed8"
                  strokeDasharray="4 4"
                  strokeOpacity={0.85}
                  label={{
                    value: `Avg ${avgRpo.toFixed(1)}`,
                    position: 'insideTopRight',
                    fill: '#1e3a8a',
                    fontSize: 10,
                    fontWeight: 700,
                  }}
                />
              )}
              <Tooltip
                cursor={{ fill: 'rgba(29,78,216,0.08)' }}
                content={ManhattanTooltip}
                isAnimationActive="auto"
              />
              <Bar
                dataKey="runs"
                fill={teamHex}
                shape={ManhattanBarShape}
                isAnimationActive="auto"
                maxBarSize={32}
              >
                <LabelList
                  dataKey="wicketMarker"
                  position="top"
                  content={renderWicketLabel}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
