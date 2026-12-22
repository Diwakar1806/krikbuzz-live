import { useId } from 'react';

interface CricketBallBadgeProps {
  size?: 'sm' | 'md' | 'lg';
  spinning?: boolean;
  burst?: 'none' | 'four' | 'six' | 'wicket';
}

const SIZE_MAP: Record<'sm' | 'md' | 'lg', { box: string; svg: string }> = {
  sm: { box: 'h-9 w-9', svg: 'h-6 w-6' },
  md: { box: 'h-12 w-12', svg: 'h-8 w-8' },
  lg: { box: 'h-16 w-16', svg: 'h-11 w-11' },
};

const HALO_CLASS: Record<'none' | 'four' | 'six' | 'wicket', string> = {
  none: 'ring-1 ring-neon-sky/35 shadow-[0_0_18px_rgba(14,165,233,0.2)]',
  four: 'ring-2 ring-neon-emerald-bright/75 shadow-[0_0_26px_rgba(16,185,129,0.5)]',
  six: 'ring-2 ring-neon-gold/80 shadow-[0_0_28px_rgba(245,158,11,0.55)]',
  wicket: 'ring-2 ring-neon-crimson/85 shadow-[0_0_28px_rgba(244,63,94,0.55)]',
};

export function CricketBallBadge({
  size = 'md',
  spinning = true,
  burst = 'none',
}: CricketBallBadgeProps) {
  const gradientId = useId();
  const dimensions = SIZE_MAP[size];

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full bg-stadium-elevated/90 transition-shadow duration-300 ${dimensions.box} ${HALO_CLASS[burst]}`}
      aria-hidden="true"
    >
      {burst !== 'none' && (
        <span
          className={`animate-live-pulse absolute inset-0 rounded-full ${
            burst === 'four'
              ? 'bg-neon-emerald/35'
              : burst === 'six'
                ? 'bg-neon-amber/35'
                : 'bg-neon-crimson/35'
          }`}
        />
      )}
      <svg
        viewBox="0 0 64 64"
        className={`relative ${dimensions.svg} ${spinning ? 'animate-seam-spin' : ''}`}
      >
        <defs>
          <radialGradient id={gradientId} cx="32%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#fb7185" />
            <stop offset="60%" stopColor="#e11d48" />
            <stop offset="100%" stopColor="#881337" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="27" fill={`url(#${gradientId})`} />
        <path
          d="M18 13c10 11 10 27 0 38M46 13c-10 11-10 27 0 38"
          fill="none"
          stroke="#fef3c7"
          strokeWidth="2.8"
          strokeDasharray="4 3"
          strokeLinecap="round"
        />
        <circle
          cx="22"
          cy="20"
          r="5"
          fill="#ffffff"
          opacity="0.18"
        />
      </svg>
    </div>
  );
}
