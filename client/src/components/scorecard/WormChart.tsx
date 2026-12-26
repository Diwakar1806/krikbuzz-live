import { useMemo, useState, type ReactElement } from 'react';
import { TrendingUp } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts';
import type { InningsScorecard } from '../../types/cricket';
import { ChartTooltipCard, type TooltipRow } from './ChartTooltipCard';

interface WormChartProps {
  inningsList: InningsScorecard[];
  target: number | null;
  oversPerInnings: number;
  teamColors: {
    inn1Short: string;
    inn1Name: string;
    inn2Short: string;
    inn2Name: string;
  };
}

interface WormPoint {
  over: number;
  inn1?: number;
  inn1Wickets?: number;
  inn1FellWicket: boolean;
  inn2?: number;
  inn2Wickets?: number;
  inn2FellWicket: boolean;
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

function isWormPoint(value: unknown): value is WormPoint {
  return (
    typeof value === 'object' &&
    value !== null &&
    'over' in value &&
    'inn1FellWicket' in value
  );
}

interface WormDotProps {
  cx?: number;
  cy?: number;
  index?: number;
  payload?: unknown;
}

function makeWicketDotRenderer(series: 'inn1' | 'inn2', strokeColor: string) {
  return function WicketDot(props: WormDotProps): ReactElement {
    const { cx, cy, index, payload } = props;
    const fell =
      isWormPoint(payload) &&
      (series === 'inn1' ? payload.inn1FellWicket : payload.inn2FellWicket);

    if (!fell || typeof cx !== 'number' || typeof cy !== 'number') {
      return <g key={`${series}-dot-${index ?? 'x'}`} />;
    }

    return (
      <circle
        key={`${series}-wkt-${index ?? 'x'}`}
        cx={cx}
        cy={cy}
        r={4.5}
        fill="#f43f5e"
        stroke={strokeColor}
        strokeWidth={1.6}
      />
    );
  };
}

export function WormChart({
  inningsList,
  target,
  oversPerInnings,
  teamColors,
}: WormChartProps) {
  const [showInn1, setShowInn1] = useState(true);
  const [showInn2, setShowInn2] = useState(true);

  const resolvedColors = useMemo(() => {
    const first = getTeamHex(teamColors.inn1Short);
    const secondRaw = getTeamHex(teamColors.inn2Short);
    // Keep both worm lines visually distinct even if two teams share a fallback color
    const second =
      first === secondRaw ? (first === '#1d4ed8' ? '#b45309' : '#047857') : secondRaw;
    return { inn1: first, inn2: second };
  }, [teamColors.inn1Short, teamColors.inn2Short]);

  const { data, hasInn1, hasInn2, maxY } = useMemo(() => {
    const inn1 = inningsList.find((i) => i.inningsNumber === 1);
    const inn2 = inningsList.find((i) => i.inningsNumber === 2);
    const inn1Map = new Map(
      (inn1?.oversBreakdown ?? []).map((row) => [row.over, row])
    );
    const inn2Map = new Map(
      (inn2?.oversBreakdown ?? []).map((row) => [row.over, row])
    );

    const inn1MaxOver = (inn1?.oversBreakdown ?? []).reduce(
      (max, row) => Math.max(max, row.over),
      0
    );
    const inn2MaxOver = (inn2?.oversBreakdown ?? []).reduce(
      (max, row) => Math.max(max, row.over),
      0
    );
    const peakOver = Math.min(
      oversPerInnings,
      Math.max(inn1MaxOver, inn2MaxOver)
    );

    const hasFirst = inn1MaxOver > 0;
    const hasSecond = inn2MaxOver > 0;

    if (!hasFirst && !hasSecond) {
      return { data: [] as WormPoint[], hasInn1: false, hasInn2: false, maxY: 20 };
    }

    // Align both series on over 0..peakOver; unplayed Inn 2 overs stay undefined so line stops cleanly
    const rows: WormPoint[] = [];
    let cum1 = 0;
    let wkt1 = 0;
    let cum2 = 0;
    let wkt2 = 0;
    let highest = target ?? 0;

    rows.push({
      over: 0,
      inn1: hasFirst ? 0 : undefined,
      inn1Wickets: hasFirst ? 0 : undefined,
      inn1FellWicket: false,
      inn2: hasSecond ? 0 : undefined,
      inn2Wickets: hasSecond ? 0 : undefined,
      inn2FellWicket: false,
    });

    for (let ov = 1; ov <= peakOver; ov += 1) {
      const ov1 = inn1Map.get(ov);
      const ov2 = inn2Map.get(ov);

      let point1: number | undefined;
      let point1Wkts: number | undefined;
      let fell1 = false;
      if (hasFirst && ov <= inn1MaxOver) {
        if (ov1) {
          cum1 += ov1.runs;
          wkt1 += ov1.wickets;
          fell1 = ov1.wickets > 0;
        }
        point1 = cum1;
        point1Wkts = wkt1;
        if (cum1 > highest) highest = cum1;
      }

      let point2: number | undefined;
      let point2Wkts: number | undefined;
      let fell2 = false;
      if (hasSecond && ov <= inn2MaxOver) {
        if (ov2) {
          cum2 += ov2.runs;
          wkt2 += ov2.wickets;
          fell2 = ov2.wickets > 0;
        }
        point2 = cum2;
        point2Wkts = wkt2;
        if (cum2 > highest) highest = cum2;
      }

      rows.push({
        over: ov,
        inn1: point1,
        inn1Wickets: point1Wkts,
        inn1FellWicket: fell1,
        inn2: point2,
        inn2Wickets: point2Wkts,
        inn2FellWicket: fell2,
      });
    }

    return {
      data: rows,
      hasInn1: hasFirst,
      hasInn2: hasSecond,
      maxY: Math.max(20, Math.ceil(highest * 1.1)),
    };
  }, [inningsList, oversPerInnings, target]);

  const inn1Dot = useMemo(
    () => makeWicketDotRenderer('inn1', resolvedColors.inn1),
    [resolvedColors.inn1]
  );
  const inn2Dot = useMemo(
    () => makeWicketDotRenderer('inn2', resolvedColors.inn2),
    [resolvedColors.inn2]
  );

  const renderTooltip = (props: TooltipContentProps) => {
    const { active, payload } = props;
    if (!active || !payload || payload.length === 0) {
      return null;
    }

    const raw: unknown = payload[0]?.payload;
    if (!isWormPoint(raw)) {
      return null;
    }

    const rows: TooltipRow[] = [];
    if (showInn1 && raw.inn1 !== undefined) {
      rows.push({
        label: teamColors.inn1Short,
        value: `${raw.inn1}/${raw.inn1Wickets ?? 0}`,
        color: resolvedColors.inn1,
      });
    }
    if (showInn2 && raw.inn2 !== undefined) {
      rows.push({
        label: teamColors.inn2Short,
        value: `${raw.inn2}/${raw.inn2Wickets ?? 0}`,
        color: resolvedColors.inn2,
      });
    }

    let subtitle: string | undefined;
    if (raw.inn1 !== undefined && raw.inn2 !== undefined && raw.over > 0) {
      const diff = raw.inn2 - raw.inn1;
      subtitle =
        diff > 0
          ? `${teamColors.inn2Short} +${diff} ahead at Ov ${raw.over}`
          : diff < 0
            ? `${teamColors.inn2Short} ${Math.abs(diff)} behind at Ov ${raw.over}`
            : `Level at Ov ${raw.over}`;
    }

    const footerParts: string[] = [];
    if (raw.inn1FellWicket && showInn1) {
      footerParts.push(`Wicket fell (${teamColors.inn1Short})`);
    }
    if (raw.inn2FellWicket && showInn2) {
      footerParts.push(`Wicket fell (${teamColors.inn2Short})`);
    }

    return (
      <ChartTooltipCard
        title={raw.over === 0 ? 'Start of Innings' : `After Over ${raw.over}`}
        subtitle={subtitle}
        rows={rows}
        footer={footerParts.length > 0 ? footerParts.join(' · ') : undefined}
      />
    );
  };

  return (
    <section
      aria-label="Cumulative worm chart comparing both innings"
      className="kb-rect-ivory rounded-2xl p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-slate-950">
            <TrendingUp
              className="h-4 w-4 text-emerald-800"
              aria-hidden="true"
            />
            Worm — Cumulative Progression
          </h3>
          <p className="mt-0.5 text-[11px] font-medium text-slate-700">
            Crimson ringed markers indicate overs where a wicket fell
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {hasInn1 && (
            <button
              type="button"
              onClick={() => setShowInn1((prev) => !prev)}
              aria-pressed={showInn1}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition-opacity ${
                showInn1
                  ? 'border-slate-900/20 bg-white text-slate-950 shadow-xs'
                  : 'border-slate-900/15 bg-white/50 text-slate-500 opacity-65'
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: resolvedColors.inn1 }}
                aria-hidden="true"
              />
              {teamColors.inn1Short} Inn 1
            </button>
          )}
          {hasInn2 && (
            <button
              type="button"
              onClick={() => setShowInn2((prev) => !prev)}
              aria-pressed={showInn2}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition-opacity ${
                showInn2
                  ? 'border-slate-900/20 bg-white text-slate-950 shadow-xs'
                  : 'border-slate-900/15 bg-white/50 text-slate-500 opacity-65'
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: resolvedColors.inn2 }}
                aria-hidden="true"
              />
              {teamColors.inn2Short} Inn 2
            </button>
          )}
        </div>
      </div>

      {data.length === 0 ? (
        <div className="flex h-60 flex-col items-center justify-center rounded-xl border border-slate-900/15 bg-white/60 px-4 text-center sm:h-68">
          <TrendingUp
            className="mb-2 h-6 w-6 text-slate-600"
            aria-hidden="true"
          />
          <p className="text-xs font-semibold text-slate-700">
            Waiting for the first over to plot score progression
          </p>
        </div>
      ) : (
        <div className="h-60 w-full min-w-0 sm:h-68">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <LineChart
              data={data}
              accessibilityLayer
              margin={{ top: 14, right: 16, left: -4, bottom: 2 }}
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
              />
              <YAxis
                allowDecimals={false}
                width={34}
                domain={[0, maxY]}
                tick={{ fill: '#334155', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              {target !== null && (
                <ReferenceLine
                  y={target}
                  stroke="#b45309"
                  strokeDasharray="5 5"
                  strokeOpacity={0.9}
                  label={{
                    value: `Target ${target}`,
                    position: 'insideTopRight',
                    fill: '#78350f',
                    fontSize: 10,
                    fontWeight: 700,
                  }}
                />
              )}
              <Tooltip content={renderTooltip} isAnimationActive="auto" />
              {hasInn1 && showInn1 && (
                <Line
                  type="monotone"
                  dataKey="inn1"
                  name={teamColors.inn1Name}
                  stroke={resolvedColors.inn1}
                  strokeWidth={2.6}
                  connectNulls={false}
                  dot={inn1Dot}
                  activeDot={{ r: 5, fill: resolvedColors.inn1 }}
                  isAnimationActive="auto"
                />
              )}
              {hasInn2 && showInn2 && (
                <Line
                  type="monotone"
                  dataKey="inn2"
                  name={teamColors.inn2Name}
                  stroke={resolvedColors.inn2}
                  strokeWidth={2.6}
                  connectNulls={false}
                  dot={inn2Dot}
                  activeDot={{ r: 5, fill: resolvedColors.inn2 }}
                  isAnimationActive="auto"
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
