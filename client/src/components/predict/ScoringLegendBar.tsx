import { Info } from 'lucide-react';
import { PREDICTION_BUCKETS } from '../../lib/format';

export function ScoringLegendBar() {
  return (
    <section
      aria-label="Prediction buckets and scoring rules"
      className="glass-card flex flex-wrap items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {PREDICTION_BUCKETS.map((bucket) => (
          <span
            key={bucket.value}
            className={`inline-flex items-center gap-1 rounded-lg border bg-stadium-deep/65 px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums-strict ${bucket.accentClass}`}
          >
            <span>{bucket.value}</span>
            <span className="font-sans text-[10px] font-normal text-slate-400">
              {bucket.description}
            </span>
          </span>
        ))}
        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
          <Info className="h-3 w-3 shrink-0" aria-hidden="true" />
          includes wides &amp; no-balls
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="inline-flex items-center gap-1 rounded-full border border-neon-emerald/40 bg-neon-emerald/15 px-2.5 py-0.5 font-mono font-bold text-neon-emerald-bright tabular-nums-strict">
          +10 pts
          <span className="font-sans text-[10px] font-medium text-emerald-100/90">
            Exact
          </span>
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-neon-sky/40 bg-neon-sky/15 px-2.5 py-0.5 font-mono font-bold text-neon-sky-bright tabular-nums-strict">
          +3 pts
          <span className="font-sans text-[10px] font-medium text-sky-100/90">
            Adjacent
          </span>
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-stadium-border bg-stadium-elevated/80 px-2.5 py-0.5 font-mono font-semibold text-slate-300 tabular-nums-strict">
          0 pts
          <span className="font-sans text-[10px] font-normal text-slate-400">
            Opposite
          </span>
        </span>
      </div>
    </section>
  );
}
