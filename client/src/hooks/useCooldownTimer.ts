import { useCallback, useEffect, useRef, useState } from 'react';

export interface CooldownTimerResult {
  secondsLeft: number;
  isCoolingDown: boolean;
  startCooldown: (seconds: number) => void;
  clearCooldown: () => void;
}

/**
 * Drift-free countdown hook anchored to a target timestamp (endTimeMs) so
 * mobile background-tab throttling never leaves rate-limit UIs stuck.
 */
export function useCooldownTimer(): CooldownTimerResult {
  const [secondsLeft, setSecondsLeft] = useState(0);
  const endTimeRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);

  const stopInterval = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const clearCooldown = useCallback(() => {
    stopInterval();
    endTimeRef.current = null;
    setSecondsLeft(0);
  }, [stopInterval]);

  const startCooldown = useCallback(
    (seconds: number) => {
      const clamped = Math.max(1, Math.ceil(Number.isFinite(seconds) ? seconds : 1));
      endTimeRef.current = Date.now() + clamped * 1000;
      setSecondsLeft(clamped);
      stopInterval();

      timerRef.current = window.setInterval(() => {
        const target = endTimeRef.current;
        if (target === null) {
          stopInterval();
          return;
        }
        const remaining = Math.max(0, Math.ceil((target - Date.now()) / 1000));
        setSecondsLeft(remaining);
        if (remaining === 0) {
          endTimeRef.current = null;
          stopInterval();
        }
      }, 250);
    },
    [stopInterval]
  );

  useEffect(() => stopInterval, [stopInterval]);

  return {
    secondsLeft,
    isCoolingDown: secondsLeft > 0,
    startCooldown,
    clearCooldown,
  };
}
