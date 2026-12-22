import { useEffect, useRef, useState } from 'react';

interface CountUpProps {
  value: number;
  durationMs?: number;
  decimals?: number;
  className?: string;
}

/**
 * Animated tabular counter using requestAnimationFrame.
 * Renders `value` directly on mount, eases upward on live increases, and snaps
 * immediately on decreases (new innings / cycle reset) or reduced-motion preference.
 */
export function CountUp({
  value,
  durationMs = 450,
  decimals = 0,
  className = '',
}: CountUpProps) {
  const [displayValue, setDisplayValue] = useState<number>(value);
  const previousRef = useRef<number>(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const startValue = previousRef.current;
    previousRef.current = value;

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    // Snap immediately when score resets downward or motion is reduced
    if (value <= startValue || reducedMotion || durationMs <= 0) {
      setDisplayValue(value);
      return;
    }

    const startedAt = performance.now();
    const delta = value - startValue;

    const step = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / durationMs);
      // Cubic ease-out for crisp scoreboard arrival
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(startValue + delta * eased);

      if (progress < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        setDisplayValue(value);
      }
    };

    rafRef.current = window.requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [value, durationMs]);

  const formatted =
    decimals > 0
      ? displayValue.toFixed(decimals)
      : Math.round(displayValue).toFixed(0);

  return <span className={`tabular-nums-strict ${className}`}>{formatted}</span>;
}
