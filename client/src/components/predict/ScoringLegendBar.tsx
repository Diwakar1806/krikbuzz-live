import { Info } from 'lucide-react';
import { PREDICTION_BUCKETS } from '../../lib/format';
import type { PredictionBucket } from '../../types/cricket';

const LIGHT_BUCKET_BADGE: Record<PredictionBucket, string> = {
  '0-5': 'border-emerald-600/45 bg-white/85 text-emerald-950',
  '6-10': 'border-sky-600/45 bg-white/85 text-sky-950',
  '11+': 'border-amber-600/50 bg-white/85 text-amber-950',
};

export function ScoringLegendBar() {
  return (
    <section
      aria-label="Prediction buckets and scoring rules"
      className="kb-rect-aqua flex flex-wrap items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        {PREDICTION_BUCKETS.map((bucket) => (
          <span
            key={bucket.value}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold tabular-nums-strict ${LIGHT_BUCKET_BADGE[bucket.value]}`}
          >
            <span>{bucket.value}</span>
            <span className="font-sans text-[10px] font-medium text-slate-700">
              {bucket.description}
            </span>
          </span>
        ))}
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-800">
          <Info className="h-3 w-3 shrink-0 text-teal-900" aria-hidden="true" />
          includes wides &amp; no-balls
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-700/45 bg-emerald-100 px-2.5 py-0.5 font-mono font-bold text-emerald-950 tabular-nums-strict">
          +10 pts
          <span className="font-sans text-[10px] font-semibold text-emerald-900">
            Exact
          </span>
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-sky-700/45 bg-sky-100 px-2.5 py-0.5 font-mono font-bold text-sky-950 tabular-nums-strict">
          +3 pts
          <span className="font-sans text-[10px] font-semibold text-sky-900">
            Adjacent
          </span>
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-900/20 bg-white/80 px-2.5 py-0.5 font-mono font-bold text-slate-800 tabular-nums-strict">
          0 pts
          <span className="font-sans text-[10px] font-medium text-slate-600">
            Opposite
          </span>
        </span>
      </div>
    </section>
  );
}
