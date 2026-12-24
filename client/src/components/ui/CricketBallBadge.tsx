import { useId } from 'react';
import type { BallType } from '../../types/cricket';

export type CricketBallVariant = BallType | 'tricolor';

interface CricketBallBadgeProps {
  size?: 'sm' | 'md' | 'lg';
  spinning?: boolean;
  animated?: boolean;
  burst?: 'none' | 'four' | 'six' | 'wicket';
  variant?: CricketBallVariant;
  title?: string;
  ariaLabel?: string;
  className?: string;
}

const SIZE_MAP: Record<'sm' | 'md' | 'lg', { box: string; svg: string }> = {
  sm: { box: 'h-9 w-9', svg: 'h-7 w-7' },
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
  animated = false,
  burst = 'none',
  variant = 'white',
  title,
  ariaLabel,
  className = '',
}: CricketBallBadgeProps) {
  // Sanitize useId() so multiple ball badges on one page never collide on SVG <defs> IDs
  const uid = useId().replace(/:/g, '');
  const sphereGradId = `${uid}-sphere`;
  const redGradId = `${uid}-red`;
  const pinkGradId = `${uid}-pink`;
  const whiteGradId = `${uid}-white`;
  const glossGradId = `${uid}-gloss`;
  const shadeGradId = `${uid}-shade`;
  const clipId = `${uid}-clip`;
  const dimensions = SIZE_MAP[size];
  const isAccessible = Boolean(ariaLabel);
  const useLogoRing = variant === 'tricolor' && animated && burst === 'none';

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full bg-stadium-deep/90 transition-shadow duration-300 ${dimensions.box} ${
        useLogoRing ? 'kb-logo-ring border border-white/10' : HALO_CLASS[burst]
      } ${className}`}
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
        className={`relative ${dimensions.svg} ${
          variant !== 'tricolor' && (animated || spinning)
            ? 'animate-seam-spin'
            : ''
        }`}
      >
        {variant === 'tricolor' ? (
          <>
            <defs>
              <clipPath id={clipId}>
                <circle cx="32" cy="32" r="27" />
              </clipPath>
              <linearGradient id={redGradId} x1="10%" y1="5%" x2="85%" y2="95%">
                <stop offset="0%" stopColor="#ef4444" />
                <stop offset="55%" stopColor="#dc2626" />
                <stop offset="100%" stopColor="#991b1b" />
              </linearGradient>
              <linearGradient id={pinkGradId} x1="0%" y1="80%" x2="100%" y2="20%">
                <stop offset="0%" stopColor="#be185d" />
                <stop offset="48%" stopColor="#ff2e88" />
                <stop offset="100%" stopColor="#fb7185" />
              </linearGradient>
              <linearGradient id={whiteGradId} x1="20%" y1="20%" x2="90%" y2="95%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="60%" stopColor="#e2e8f0" />
                <stop offset="100%" stopColor="#cbd5e1" />
              </linearGradient>
              <radialGradient id={glossGradId} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.62" />
                <stop offset="55%" stopColor="#ffffff" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </radialGradient>
              <radialGradient id={shadeGradId} cx="34%" cy="28%" r="74%">
                <stop offset="0%" stopColor="#020617" stopOpacity="0" />
                <stop offset="62%" stopColor="#020617" stopOpacity="0" />
                <stop offset="86%" stopColor="#020617" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#020617" stopOpacity="0.62" />
              </radialGradient>
            </defs>

            <g clipPath={`url(#${clipId})`}>
              {/* Rotating leather group fills exact 0..64 bounds so fill-box rotates cleanly around (32, 32) */}
              <g className={animated ? 'kb-ball-spin' : undefined}>
                {/* 1. Top-left glossy crimson dome */}
                <rect x="0" y="0" width="64" height="64" fill={`url(#${redGradId})`} />

                {/* 2. Bottom-right pearl-white section */}
                <path
                  d="M 0 57 Q 28 41 64 23 L 64 64 L 0 64 Z"
                  fill={`url(#${whiteGradId})`}
                />

                {/* 3. Sweeping middle floodlight-pink diagonal band */}
                <path
                  d="M 0 43 Q 26 26 64 9 L 64 25 Q 28 41 0 57 Z"
                  fill={`url(#${pinkGradId})`}
                />

                {/* Crisp thin white/blush separator lines & tapered upper highlight */}
                <path
                  d="M 0 43 Q 26 26 64 9"
                  fill="none"
                  stroke="#fff1f2"
                  strokeWidth="1.25"
                  opacity="0.92"
                />
                <path
                  d="M 16 30.5 Q 32 20 46 13.8 Q 33 22 18 32 Z"
                  fill="#ffe4e6"
                  opacity="0.92"
                />
                <path
                  d="M 0 57 Q 28 41 64 23.5"
                  fill="none"
                  stroke="#fce7f3"
                  strokeWidth="1.2"
                  opacity="0.92"
                />

                {/* Prominent curved right-third crimson raised seam + 4 cream-gold stitch rows */}
                <path
                  d="M 33.2 0 Q 59.2 32 33.2 64"
                  fill="none"
                  stroke="#450a0a"
                  strokeWidth="9.5"
                  opacity="0.45"
                />
                <path
                  d="M 34 0 Q 60 32 34 64"
                  fill="none"
                  stroke="#b91c1c"
                  strokeWidth="8"
                />
                <path
                  d="M 34 0 Q 60 32 34 64"
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="5.2"
                  opacity="0.28"
                />
                <path
                  d="M 34 0 Q 60 32 34 64"
                  fill="none"
                  stroke="#7f1d1d"
                  strokeWidth="1.15"
                  opacity="0.72"
                />
                <path
                  d="M 30.9 0 Q 56.9 32 30.9 64"
                  fill="none"
                  stroke="#fde68a"
                  strokeWidth="1.05"
                  strokeDasharray="2.2 1.8"
                  strokeLinecap="round"
                />
                <path
                  d="M 32.55 0 Q 58.55 32 32.55 64"
                  fill="none"
                  stroke="#fef3c7"
                  strokeWidth="1.2"
                  strokeDasharray="2.4 1.7"
                  strokeLinecap="round"
                />
                <path
                  d="M 35.45 0 Q 61.45 32 35.45 64"
                  fill="none"
                  stroke="#fef3c7"
                  strokeWidth="1.2"
                  strokeDasharray="2.4 1.7"
                  strokeLinecap="round"
                />
                <path
                  d="M 37.1 0 Q 63.1 32 37.1 64"
                  fill="none"
                  stroke="#fde68a"
                  strokeWidth="1.05"
                  strokeDasharray="2.2 1.8"
                  strokeLinecap="round"
                />
              </g>

              {/* Stationary 3D lighting layer keeps sphere grounded during spin */}
              <g>
                <g className={animated ? 'kb-ball-sheen' : undefined}>
                  <ellipse
                    cx="22"
                    cy="18"
                    rx="14"
                    ry="9.5"
                    transform="rotate(-28 22 18)"
                    fill={`url(#${glossGradId})`}
                  />
                </g>
                <circle cx="32" cy="32" r="27" fill={`url(#${shadeGradId})`} />
              </g>
            </g>

            {/* Crisp rim keeps white bottom-right edge sharp on dark backgrounds */}
            <circle
              cx="32"
              cy="32"
              r="27"
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="1"
              opacity="0.42"
            />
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
