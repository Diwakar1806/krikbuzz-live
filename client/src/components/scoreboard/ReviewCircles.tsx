import { Check, X } from 'lucide-react';

interface ReviewCirclesProps {
  remaining: number;
  total: number;
  label?: string;
  ariaLabel?: string;
  title?: string;
  lightSurface?: boolean;
}

export function ReviewCircles({
  remaining,
  total,
  label,
  ariaLabel,
  title,
  lightSurface = false,
}: ReviewCirclesProps) {
  const safeTotal = Math.max(0, Math.floor(total));
  if (safeTotal <= 0) {
    return null;
  }

  const safeRemaining = Math.max(0, Math.min(safeTotal, Math.floor(remaining)));
  const isCompact = safeTotal >= 3;

  return (
    <div
      role="img"
      aria-label={
        ariaLabel ??
        `${label ? `${label}: ` : ''}${safeRemaining} of ${safeTotal} reviews remaining`
      }
      title={
        title ??
        `${label ? `${label}: ` : ''}${safeRemaining}/${safeTotal} reviews remaining`
      }
      className={`inline-flex shrink-0 flex-nowrap items-center ${
        isCompact ? 'gap-1' : 'gap-1.5'
      }`}
    >
      {label && (
        <span
          className={`mr-0.5 font-mono text-[10px] font-bold tracking-wider uppercase ${
            lightSurface ? 'text-slate-800' : 'text-slate-400'
          }`}
        >
          {label}
        </span>
      )}
      {Array.from({ length: safeTotal }).map((_, index) => {
        const available = index < safeRemaining;
        const circleTone = lightSurface
          ? available
            ? 'border-emerald-700 bg-emerald-100 text-emerald-800 shadow-xs'
            : 'border-rose-700 bg-rose-100 text-rose-800 shadow-xs'
          : available
            ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-400'
            : 'border-rose-400/60 bg-rose-500/15 text-rose-400';

        return (
          <span
            key={index}
            aria-hidden="true"
            className={`flex shrink-0 items-center justify-center rounded-full border ${
              isCompact
                ? 'h-5 w-5 sm:h-6 sm:w-6'
                : 'h-6 w-6 sm:h-7 sm:w-7'
            } ${circleTone}`}
          >
            {available ? (
              <Check
                className={isCompact ? 'h-3 w-3 stroke-[2.6]' : 'h-3.5 w-3.5 stroke-[2.6]'}
              />
            ) : (
              <X
                className={isCompact ? 'h-3 w-3 stroke-[2.6]' : 'h-3.5 w-3.5 stroke-[2.6]'}
              />
            )}
          </span>
        );
      })}
    </div>
  );
}
