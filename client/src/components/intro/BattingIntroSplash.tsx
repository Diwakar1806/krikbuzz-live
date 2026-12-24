import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';

interface BattingIntroSplashProps {
  onComplete: () => void;
}

const INTRO_PLAY_MS = 2100;
const INTRO_EXIT_MS = 350;
const REDUCED_MOTION_HOLD_MS = 700;

export function BattingIntroSplash({ onComplete }: BattingIntroSplashProps) {
  const uid = useId().replace(/:/g, '');
  const glowLeftId = `${uid}-glow-l`;
  const glowRightId = `${uid}-glow-r`;
  const pitchGradId = `${uid}-pitch`;
  const swooshGradId = `${uid}-swoosh`;
  const cometGradId = `${uid}-comet`;
  const willowGradId = `${uid}-willow`;
  const jerseyGradId = `${uid}-jersey`;
  const ballGradId = `${uid}-ball`;
  const sparkGradId = `${uid}-spark`;

  const [isExiting, setIsExiting] = useState(false);
  const [reducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const onCompleteRef = useRef(onComplete);
  const exitedRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const beginExit = useCallback((exitDurationMs = INTRO_EXIT_MS) => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    setIsExiting(true);
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
    }
    exitTimerRef.current = window.setTimeout(() => {
      exitTimerRef.current = null;
      onCompleteRef.current();
    }, exitDurationMs);
  }, []);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const playTimer = window.setTimeout(
      () => beginExit(INTRO_EXIT_MS),
      reducedMotion ? REDUCED_MOTION_HOLD_MS : INTRO_PLAY_MS
    );

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        beginExit(200);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(playTimer);
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [beginExit, reducedMotion]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Krikbuzz Live batting six intro"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#06090f] px-4 transition-all duration-350 ease-out ${
        isExiting ? 'pointer-events-none scale-105 opacity-0' : 'scale-100 opacity-100'
      }`}
    >
      {/* Subtle Floodlight Atmosphere */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="absolute -top-28 -left-24 h-80 w-80 rounded-full blur-3xl sm:h-[28rem] sm:w-[28rem]"
          style={{
            background:
              'radial-gradient(circle, rgba(20,184,166,0.22) 0%, rgba(20,184,166,0) 70%)',
          }}
        />
        <div
          className="absolute -top-24 -right-24 h-80 w-80 rounded-full blur-3xl sm:h-[30rem] sm:w-[30rem]"
          style={{
            background:
              'radial-gradient(circle, rgba(251,191,36,0.22) 0%, rgba(251,191,36,0) 70%)',
          }}
        />
        <div
          className="absolute bottom-[-8rem] left-1/2 h-64 w-[36rem] -translate-x-1/2 rounded-full blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(16,185,129,0.16) 0%, rgba(16,185,129,0) 72%)',
          }}
        />
      </div>

      {/* Skip Intro Button */}
      <button
        type="button"
        onClick={() => beginExit(200)}
        className="absolute top-4 right-4 z-10 inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 text-xs font-semibold text-slate-200 backdrop-blur-md transition-colors hover:border-neon-emerald/50 hover:bg-white/10 hover:text-white sm:top-6 sm:right-6"
      >
        <span>Skip Intro</span>
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      {/* Centered Broadcast Stage */}
      <div className="relative flex w-[320px] flex-col items-center sm:w-[440px]">
        <svg
          viewBox="0 0 360 270"
          className="w-full overflow-visible drop-shadow-[0_24px_48px_rgba(0,0,0,0.65)]"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={glowLeftId} cx="20%" cy="15%" r="60%">
              <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#14b8a6" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={glowRightId} cx="88%" cy="10%" r="65%">
              <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={pitchGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#1e293b" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0.15" />
            </linearGradient>
            <linearGradient id={swooshGradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.15" />
              <stop offset="52%" stopColor="#fbbf24" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#fef3c7" stopOpacity="1" />
            </linearGradient>
            <linearGradient id={cometGradId} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0" />
              <stop offset="45%" stopColor="#fbbf24" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#fef3c7" stopOpacity="1" />
            </linearGradient>
            <linearGradient id={willowGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef3c7" />
              <stop offset="45%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
            <linearGradient id={jerseyGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1e3a8a" />
              <stop offset="60%" stopColor="#0f1f3d" />
              <stop offset="100%" stopColor="#0b1224" />
            </linearGradient>
            <radialGradient id={ballGradId} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="45%" stopColor="#fde68a" />
              <stop offset="100%" stopColor="#f59e0b" />
            </radialGradient>
            <radialGradient id={sparkGradId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="45%" stopColor="#fbbf24" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle Stadium Floodlight Beams */}
          <rect x="0" y="0" width="360" height="270" fill={`url(#${glowLeftId})`} opacity="0.75" />
          <rect x="0" y="0" width="360" height="270" fill={`url(#${glowRightId})`} opacity="0.85" />

          {/* Perspective Pitch Strip & Popping Crease */}
          <polygon points="36,226 300,226 332,262 12,262" fill={`url(#${pitchGradId})`} />
          <line
            x1="54"
            y1="230"
            x2="282"
            y2="230"
            stroke="#e2e8f0"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.58"
          />
          <line
            x1="78"
            y1="226"
            x2="78"
            y2="246"
            stroke="#e2e8f0"
            strokeWidth="1.5"
            opacity="0.35"
          />
          <line
            x1="214"
            y1="226"
            x2="230"
            y2="246"
            stroke="#e2e8f0"
            strokeWidth="1.5"
            opacity="0.35"
          />
          {/* Subtle Crease Shadow beneath Batter */}
          <ellipse cx="152" cy="231" rx="46" ry="7" fill="#020617" opacity="0.65" />

          {/* 3-Stump Wicket Silhouette behind the Batter (no bowler) */}
          <g opacity="0.82">
            <rect x="82" y="176" width="3.5" height="53" rx="1.5" fill="#cbd5e1" />
            <rect x="88.5" y="176" width="3.5" height="53" rx="1.5" fill="#e2e8f0" />
            <rect x="95" y="176" width="3.5" height="53" rx="1.5" fill="#cbd5e1" />
            <rect x="81.5" y="174" width="17.5" height="2.8" rx="1.2" fill="#fbbf24" />
          </g>

          {/* Golden-Emerald Bat Swing Motion Swoosh (appears during smash arc) */}
          <path
            d="M 88 86 Q 112 204 196 188 Q 238 176 232 68"
            fill="none"
            stroke={`url(#${swooshGradId})`}
            strokeWidth="9"
            strokeLinecap="round"
            className={reducedMotion ? 'opacity-25' : 'kb-intro-swoosh'}
          />

          {/* Articulated Right-Handed Batter (straight-bat lofted six) */}
          <g>
            {/* Back (right) leg planted behind */}
            <path
              d="M 140 156 L 134 191 L 128 224"
              fill="none"
              stroke="#0f1f3d"
              strokeWidth="14"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Back leg pad */}
            <path
              d="M 134 185 L 129 221"
              fill="none"
              stroke="#cbd5e1"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <rect x="119" y="220" width="18" height="9" rx="4" fill="#f8fafc" />
            <rect x="119" y="225" width="18" height="3.5" rx="1.5" fill="#fbbf24" />

            {/* Front (left) leg striding cleanly into the pitch */}
            <path
              d="M 157 156 L 172 190 L 178 224"
              fill="none"
              stroke="#1e3a8a"
              strokeWidth="14"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Front leg pad */}
            <path
              d="M 171 183 L 178 220"
              fill="none"
              stroke="#f1f5f9"
              strokeWidth="13"
              strokeLinecap="round"
            />
            <line x1="167" y1="194" x2="179" y2="192" stroke="#94a3b8" strokeWidth="1.6" />
            <line x1="170" y1="206" x2="182" y2="204" stroke="#94a3b8" strokeWidth="1.6" />
            <rect x="171" y="220" width="21" height="9" rx="4" fill="#ffffff" />
            <rect x="171" y="225" width="21" height="3.5" rx="1.5" fill="#10b981" />

            {/* Pivoting Upper Body */}
            <g className={reducedMotion ? 'kb-intro-torso-final' : 'kb-intro-torso'}>
              {/* Athletic Jersey Torso */}
              <path
                d="M 134 106 C 135 98, 162 98, 164 108 L 161 159 L 136 159 Z"
                fill={`url(#${jerseyGradId})`}
                stroke="#38bdf8"
                strokeWidth="0.9"
                strokeOpacity="0.45"
              />
              {/* Gold jersey shoulder piping & hem */}
              <path
                d="M 136 108 Q 149 102 162 110"
                fill="none"
                stroke="#fbbf24"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <rect x="136" y="152" width="25" height="3.5" rx="1.5" fill="#fbbf24" opacity="0.9" />

              {/* Head + Cricket Helmet */}
              <g className={reducedMotion ? 'kb-intro-head-final' : 'kb-intro-head'}>
                <rect x="145" y="92" width="8" height="11" rx="3" fill="#e2b494" />
                <circle cx="151" cy="82" r="12.5" fill="#0f1f3d" stroke="#fbbf24" strokeWidth="1.1" />
                {/* Face profile & grille */}
                <path d="M 157 81 Q 165 82 164 89 Q 160 93 155 92 Z" fill="#e2b494" />
                {/* Helmet peak visor */}
                <path d="M 154 78 L 171 80.5 L 169 83 L 154 81.5 Z" fill="#0b1224" />
                {/* Protective grille */}
                <path
                  d="M 164 82.5 L 166 89.5 M 160 85.5 L 166 85.5 M 159 89 L 166 88.8"
                  fill="none"
                  stroke="#cbd5e1"
                  strokeWidth="1.1"
                  strokeLinecap="round"
                />
                {/* Helmet gold stripe */}
                <path
                  d="M 141 79 Q 148 68 159 74"
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </g>

              {/* Articulated Arms + Cricket Bat pivoted exactly at shoulder (148, 112) */}
              <g className={reducedMotion ? 'kb-intro-swing-final' : 'kb-intro-swing'}>
                {/* Back arm */}
                <path
                  d="M 143 114 L 146 135 L 152 156"
                  fill="none"
                  stroke="#0f1f3d"
                  strokeWidth="8.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Front lead arm with high-elbow silhouette */}
                <path
                  d="M 152 112 L 169 131 L 153 149"
                  fill="none"
                  stroke="#1e3a8a"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Gold wrist cuffs & white batting gloves */}
                <rect x="146" y="146" width="12" height="4" rx="2" fill="#fbbf24" />
                <rect x="146" y="149" width="12" height="10" rx="4" fill="#f8fafc" />
                <rect x="146" y="157" width="12" height="9" rx="4" fill="#e2e8f0" />

                {/* Bat Handle */}
                <rect x="150" y="144" width="4.5" height="24" rx="2" fill="#1e293b" />
                <line x1="150.5" y1="150" x2="154" y2="150" stroke="#10b981" strokeWidth="1.2" />
                <line x1="150.5" y1="154" x2="154" y2="154" stroke="#10b981" strokeWidth="1.2" />

                {/* Willow Cricket Bat Blade */}
                <rect
                  x="145"
                  y="166"
                  width="14.5"
                  height="49"
                  rx="4"
                  fill={`url(#${willowGradId})`}
                  stroke="#78350f"
                  strokeWidth="0.9"
                />
                {/* Center spine ridge */}
                <line
                  x1="152.25"
                  y1="168"
                  x2="152.25"
                  y2="213"
                  stroke="#fffbeb"
                  strokeWidth="1.6"
                  opacity="0.7"
                />
                {/* Krikbuzz brand chevron on blade */}
                <path
                  d="M 148 182 L 156.5 186 L 148 190"
                  fill="none"
                  stroke="#0f172a"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.65"
                />
              </g>
            </g>
          </g>

          {/* Soaring Six Parabolic Comet Trail */}
          <path
            d="M 192 186 Q 268 72 356 20"
            fill="none"
            stroke={`url(#${cometGradId})`}
            strokeWidth="4.5"
            strokeLinecap="round"
            className={reducedMotion ? 'opacity-80' : 'kb-intro-comet'}
          />

          {/* Impact Spark Burst & Expanding Shockwave Ring at Sweet Spot (192, 186) */}
          <g className={reducedMotion ? 'opacity-0' : 'kb-intro-impact'}>
            <circle cx="192" cy="186" r="24" fill={`url(#${sparkGradId})`} />
            <circle
              cx="192"
              cy="186"
              r="18"
              fill="none"
              stroke="#fef3c7"
              strokeWidth="2.5"
              className="kb-intro-ring"
            />
            <g stroke="#fde68a" strokeWidth="2.2" strokeLinecap="round">
              <line x1="192" y1="160" x2="192" y2="148" />
              <line x1="210" y1="168" x2="220" y2="159" />
              <line x1="218" y1="186" x2="230" y2="186" />
              <line x1="210" y1="204" x2="220" y2="213" />
              <line x1="192" y1="212" x2="192" y2="224" />
              <line x1="174" y1="204" x2="164" y2="213" />
              <line x1="166" y1="186" x2="154" y2="186" />
              <line x1="174" y1="168" x2="164" y2="159" />
            </g>
          </g>

          {/* Launching Glowing Cricket Ball */}
          <g className={reducedMotion ? 'translate-x-[156px] translate-y-[-162px]' : 'kb-intro-ball'}>
            <circle cx="192" cy="186" r="7" fill={`url(#${ballGradId})`} />
            <circle cx="192" cy="186" r="7" fill="none" stroke="#ffffff" strokeWidth="0.9" opacity="0.7" />
          </g>
        </svg>

        {/* Crisp Brand Reveal & 6 · MAXIMUM Badge beneath the crease */}
        <div
          className={`mt-2 flex flex-col items-center gap-2 text-center ${
            reducedMotion ? 'opacity-100' : 'kb-intro-badge'
          }`}
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-neon-gold/60 bg-gradient-to-r from-neon-amber/25 via-neon-emerald/20 to-neon-amber/25 px-4 py-1 font-mono text-xs font-bold tracking-[0.18em] text-neon-gold shadow-[0_0_24px_rgba(251,191,36,0.32)] uppercase">
            <span>6</span>
            <span className="h-1 w-1 rounded-full bg-neon-emerald-bright" aria-hidden="true" />
            <span>MAXIMUM</span>
          </span>

          <div className="flex items-center gap-2">
            <span className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              KRIKBUZZ
            </span>
            <span className="rounded-md bg-neon-emerald/20 px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-neon-emerald-bright ring-1 ring-neon-emerald/45">
              LIVE
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
