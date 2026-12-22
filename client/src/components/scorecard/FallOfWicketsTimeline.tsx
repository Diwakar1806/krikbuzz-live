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
      className="glass-card rounded-2xl p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-white">
          <Flame className="h-4 w-4 text-neon-crimson" aria-hidden="true" />
          Fall of Wickets — {teamShort}
        </h3>
        <span className="font-mono text-[11px] text-slate-400 tabular-nums-strict">
          {fallOfWickets.length}{' '}
          {fallOfWickets.length === 1 ? 'wicket' : 'wickets'}
        </span>
      </div>

      {fallOfWickets.length === 0 ? (
        <p className="rounded-xl border border-stadium-border bg-stadium-deep/45 px-4 py-5 text-center text-xs text-slate-400">
          No wickets fallen yet
        </p>
      ) : (
        <div className="relative">
          {/* Subtle connecting timeline rail on sm+ */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-4 right-4 left-4 hidden h-px bg-gradient-to-r from-neon-crimson/40 via-neon-crimson/20 to-neon-crimson/40 sm:block"
          />
          <ol className="no-scrollbar relative flex gap-2.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
            {fallOfWickets.map((wkt) => (
              <li
                key={wkt.seq}
                className="flex min-w-[145px] shrink-0 flex-col gap-1 rounded-xl border border-neon-crimson/35 bg-stadium-deep/85 px-3 py-2 sm:min-w-[155px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-white tabular-nums-strict">
                    <span
                      className="h-2 w-2 rounded-full bg-neon-crimson"
                      aria-hidden="true"
                    />
                    {wkt.score}
                  </span>
                  <span className="rounded bg-neon-crimson/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-200 tabular-nums-strict">
                    Ov {wkt.overLabel}
                  </span>
                </div>
                <p className="truncate text-xs font-semibold text-slate-100">
                  {wkt.batter}
                </p>
                <p className="truncate text-[10px] text-slate-400">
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
