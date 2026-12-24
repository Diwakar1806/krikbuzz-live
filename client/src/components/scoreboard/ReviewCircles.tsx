import { Check, X } from 'lucide-react';

interface ReviewCirclesProps {
  remaining: number;
  total?: number;
  label?: string;
  ariaLabel?: string;
  title?: string;
}

export function ReviewCircles({
  remaining,
  total = 2,
  label,
  ariaLabel,
  title,
}: ReviewCirclesProps) {
  const safeTotal = Math.max(0, total);
  const safeRemaining = Math.max(0, Math.min(safeTotal, remaining));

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
      className="inline-flex items-center gap-1.5"
    >
      {label && (
        <span className="mr-0.5 font-mono text-[10px] font-bold tracking-wider text-slate-400 uppercase">
          {label}
        </span>
      )}
      {Array.from({ length: safeTotal }).map((_, index) => {
        const available = index < safeRemaining;
        return (
          <span
            key={index}
            aria-hidden="true"
            className={`flex h-6 w-6 items-center justify-center rounded-full border sm:h-7 sm:w-7 ${
              available
                ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-400'
                : 'border-rose-400/60 bg-rose-500/15 text-rose-400'
            }`}
          >
            {available ? (
              <Check className="h-3.5 w-3.5 stroke-[2.6]" />
            ) : (
              <X className="h-3.5 w-3.5 stroke-[2.6]" />
            )}
          </span>
        );
      })}
    </div>
  );
}
