import { useId } from 'react';
import type { BallType } from '../../types/cricket';

export type CricketBallVariant = BallType | 'tricolor';

interface CricketBallBadgeProps {
  size?: 'sm' | 'md' | 'lg';
  spinning?: boolean;
  burst?: 'none' | 'four' | 'six' | 'wicket';
  variant?: CricketBallVariant;
  title?: string;
  ariaLabel?: string;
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

const LEATHER_PALETTE: Record<
  BallType,
  {
    stop0: string;
    stop60: string;
    stop100: string;
    seam: string;
    rim: string;
    rimOpacity: number;
    shineOpacity: number;
  }
> = {
  red: {
    stop0: '#f87171',
    stop60: '#dc2626',
    stop100: '#7f1d1d',
    seam: '#fef3c7',
    rim: '#fca5a5',
    rimOpacity: 0.25,
    shineOpacity: 0.22,
  },
  white: {
    stop0: '#ffffff',
    stop60: '#e2e8f0',
    stop100: '#94a3b8',
    seam: '#334155',
    rim: '#f1f5f9',
    rimOpacity: 0.55,
    shineOpacity: 0.45,
  },
  pink: {
    stop0: '#fbcfe8',
    stop60: '#ec4899',
    stop100: '#9d174d',
    seam: '#0f172a',
    rim: '#f9a8d4',
    rimOpacity: 0.35,
    shineOpacity: 0.28,
  },
};

export function CricketBallBadge({
  size = 'md',
  spinning = true,
  burst = 'none',
  variant = 'white',
  title,
  ariaLabel,
}: CricketBallBadgeProps) {
  // Sanitize useId() so multiple ball badges on one page never collide on SVG <defs> IDs
  const uid = useId().replace(/:/g, '');
  const sphereGradId = `${uid}-sphere`;
  const shadeGradId = `${uid}-shade`;
  const clipId = `${uid}-clip`;
  const dimensions = SIZE_MAP[size];
  const isAccessible = Boolean(ariaLabel);

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full bg-stadium-elevated/90 transition-shadow duration-300 ${dimensions.box} ${HALO_CLASS[burst]}`}
      title={title}
      role={isAccessible ? 'img' : undefined}
      aria-label={isAccessible ? ariaLabel : undefined}
      aria-hidden={isAccessible ? undefined : true}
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
        {variant === 'tricolor' ? (
          <>
            <defs>
              <clipPath id={clipId}>
                <circle cx="32" cy="32" r="27" />
              </clipPath>
              <radialGradient id={shadeGradId} cx="30%" cy="26%" r="76%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
                <stop offset="52%" stopColor="#ffffff" stopOpacity="0" />
                <stop offset="100%" stopColor="#020617" stopOpacity="0.48" />
              </radialGradient>
            </defs>
            <g clipPath={`url(#${clipId})`}>
              {/* Balanced 1/3 each at center: Red (Test), White (ODI/T20), Pink (Day-Night Test) */}
              <polygon points="0,0 27,0 21,64 0,64" fill="#dc2626" />
              <polygon points="26,0 44,0 38,64 20,64" fill="#f8fafc" />
              <polygon points="43,0 64,0 64,64 37,64" fill="#ec4899" />
              <path
                d="M26 0 L20 64 M44 0 L38 64"
                fill="none"
                stroke="#1e293b"
                strokeWidth="3"
                strokeDasharray="4.5 3"
                strokeLinecap="round"
              />
              <circle cx="32" cy="32" r="27" fill={`url(#${shadeGradId})`} />
            </g>
            <circle
              cx="32"
              cy="32"
              r="27"
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="1.2"
              opacity="0.4"
            />
            <circle cx="22" cy="19" r="5" fill="#ffffff" opacity="0.26" />
          </>
        ) : (
          (() => {
            const palette = LEATHER_PALETTE[variant];
            return (
              <>
                <defs>
                  <radialGradient id={sphereGradId} cx="32%" cy="28%" r="72%">
                    <stop offset="0%" stopColor={palette.stop0} />
                    <stop offset="60%" stopColor={palette.stop60} />
                    <stop offset="100%" stopColor={palette.stop100} />
                  </radialGradient>
                </defs>
                <circle cx="32" cy="32" r="27" fill={`url(#${sphereGradId})`} />
                <circle
                  cx="32"
                  cy="32"
                  r="27"
                  fill="none"
                  stroke={palette.rim}
                  strokeWidth="1.2"
                  opacity={palette.rimOpacity}
                />
                <path
                  d="M18 13c10 11 10 27 0 38M46 13c-10 11-10 27 0 38"
                  fill="none"
                  stroke={palette.seam}
                  strokeWidth="2.8"
                  strokeDasharray="4 3"
                  strokeLinecap="round"
                />
                <circle
                  cx="22"
                  cy="20"
                  r="5"
                  fill="#ffffff"
                  opacity={palette.shineOpacity}
                />
              </>
            );
          })()
        )}
      </svg>
    </div>
  );
}
