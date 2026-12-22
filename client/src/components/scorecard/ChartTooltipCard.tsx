export interface TooltipRow {
  label: string;
  value: string;
  color?: string;
}

interface ChartTooltipCardProps {
  title?: string;
  subtitle?: string;
  rows: TooltipRow[];
  footer?: string;
}

/**
 * Reusable Floodlight Stadium Neon tooltip shell rendered inside Recharts tooltips.
 */
export function ChartTooltipCard({
  title,
  subtitle,
  rows,
  footer,
}: ChartTooltipCardProps) {
  return (
    <div className="min-w-[148px] rounded-xl border border-neon-sky/25 bg-stadium-deep/95 px-3 py-2.5 text-xs shadow-xl backdrop-blur-md">
      {title && (
        <p className="font-display text-xs font-bold text-white">{title}</p>
      )}
      {subtitle && (
        <p className="mt-0.5 text-[10px] text-slate-400">{subtitle}</p>
      )}

      {rows.length > 0 && (
        <ul className={`${title || subtitle ? 'mt-2' : ''} flex flex-col gap-1.5`}>
          {rows.map((row) => (
            <li
              key={row.label}
              className="flex items-center justify-between gap-3"
            >
              <span className="flex min-w-0 items-center gap-1.5 text-slate-300">
                {row.color && (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: row.color }}
                    aria-hidden="true"
                  />
                )}
                <span className="truncate">{row.label}</span>
              </span>
              <span className="shrink-0 font-mono font-bold text-white tabular-nums-strict">
                {row.value}
              </span>
            </li>
          ))}
        </ul>
      )}

      {footer && (
        <p className="mt-2 border-t border-stadium-border pt-1.5 text-[11px] font-semibold text-neon-crimson">
          {footer}
        </p>
      )}
    </div>
  );
}
