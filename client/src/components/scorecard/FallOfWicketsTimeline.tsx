import { Flame } from 'lucide-react';
import { getDismissalShort } from '../../lib/format';
import type { FallOfWicket } from '../../types/cricket';

interface FallOfWicketsTimelineProps {
  fallOfWickets: FallOfWicket[];
  teamShort: string;
}

export function FallOfWicketsTimeline({
  fallOfWickets,
  teamShort,
}: FallOfWicketsTimelineProps) {
  return (
    <section
      aria-label={`Fall of wickets for ${teamShort}`}
      className="kb-rect-rose rounded-2xl p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-slate-950">
          <Flame className="h-4 w-4 text-rose-700" aria-hidden="true" />
          Fall of Wickets — {teamShort}
        </h3>
        <span className="font-mono text-[11px] font-semibold text-rose-900 tabular-nums-strict">
          {fallOfWickets.length}{' '}
          {fallOfWickets.length === 1 ? 'wicket' : 'wickets'}
        </span>
      </div>

      {fallOfWickets.length === 0 ? (
        <p className="rounded-xl border border-slate-900/15 bg-white/65 px-4 py-5 text-center text-xs font-medium text-slate-700">
          No wickets fallen yet
        </p>
      ) : (
        <div className="relative">
          {/* Subtle connecting timeline rail on sm+ */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-4 right-4 left-4 hidden h-px bg-gradient-to-r from-rose-700/45 via-rose-700/25 to-rose-700/45 sm:block"
          />
          <ol className="no-scrollbar relative flex gap-2.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
            {fallOfWickets.map((wkt) => (
              <li
                key={wkt.seq}
                className="flex min-w-[145px] shrink-0 flex-col gap-1 rounded-xl border border-rose-600/35 bg-white/85 px-3 py-2 shadow-xs sm:min-w-[155px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-slate-950 tabular-nums-strict">
                    <span
                      className="h-2 w-2 rounded-full bg-rose-700"
                      aria-hidden="true"
                    />
                    {wkt.score}
                  </span>
                  <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-900 tabular-nums-strict">
                    Ov {wkt.overLabel}
                  </span>
                </div>
                <p className="truncate text-xs font-semibold text-slate-900">
                  {wkt.batter}
                </p>
                <p className="truncate text-[10px] font-medium text-slate-600">
                  {getDismissalShort(wkt.dismissal)}
                </p>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
