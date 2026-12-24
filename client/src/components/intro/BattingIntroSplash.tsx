import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  scheduleSixImpactSound,
  unlockSixAudio,
  type SixAudioPlayback,
} from '../../lib/sixSound';

interface BattingIntroSplashProps {
  onComplete: () => void;
}

// Slow-motion broadcast timing: 4.6s play + 0.45s fade-out; impact hits cleanly at 52%
const INTRO_PLAY_MS = 4600;
const INTRO_EXIT_MS = 450;
const IMPACT_RATIO = 0.52;
const IMPACT_AT_MS = Math.round(INTRO_PLAY_MS * IMPACT_RATIO);
const REDUCED_MOTION_HOLD_MS = 850;

// Exact sweet-spot contact at bat angle -65deg around pivot (178, 134), L = 82, torso = 0deg
const IMPACT_X = 252.3;
const IMPACT_Y = 168.7;
// Towering straight-bat lofted six curve aligned with the -65deg -> -135deg follow-through
const BALL_FLIGHT_PATH = 'M 252.3 168.7 Q 332 76 446 18';
// Incoming red cherry delivery bouncing cleanly into sweet spot (252.3, 168.7)
const BALL_INCOMING_PATH = 'M 442 170 L 342 261 L 252.3 168.7';

export function BattingIntroSplash({ onComplete }: BattingIntroSplashProps) {
  const uid = useId().replace(/:/g, '');
  const flightMaskId = `${uid}-flight-mask`;
  const jerseyGradId = `${uid}-jersey`;
  const pantGradId = `${uid}-pant`;
  const helmetGradId = `${uid}-helmet`;
  const willowGradId = `${uid}-willow`;
  const skinGradId = `${uid}-skin`;
  const padGradId = `${uid}-pad`;
  const ballGradId = `${uid}-ball`;
  const stumpGradId = `${uid}-stump`;
  const downSmearGradId = `${uid}-down-smear`;
  const followSmearGradId = `${uid}-follow-smear`;
  const impactGlowId = `${uid}-impact-glow`;

  const [isExiting, setIsExiting] = useState(false);
  const [reducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const onCompleteRef = useRef(onComplete);
  const exitedRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  const audioRef = useRef<SixAudioPlayback | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const swallowNextSkipClickRef = useRef(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.stop();
      audioRef.current = null;
    }
  }, []);

  const beginExit = useCallback(
    (exitDurationMs = INTRO_EXIT_MS) => {
      if (exitedRef.current) return;
      exitedRef.current = true;
      setIsExiting(true);
      stopAudio();
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
      exitTimerRef.current = window.setTimeout(() => {
        exitTimerRef.current = null;
        onCompleteRef.current();
      }, exitDurationMs);
    },
    [stopAudio]
  );

  const resyncUnlockedAudio = useCallback(() => {
    if (reducedMotion || exitedRef.current || !audioRef.current?.isSuspended()) {
      return;
    }
    void unlockSixAudio().then((ok) => {
      if (!ok || exitedRef.current) return;
      const startedAt = startedAtRef.current ?? performance.now();
      const remainingMs = Math.max(
        60,
        Math.round(IMPACT_AT_MS - (performance.now() - startedAt))
      );
      stopAudio();
      audioRef.current = scheduleSixImpactSound(remainingMs);
    });
  }, [reducedMotion, stopAudio]);

  // Automatically play bat whoosh + willow crack + crowd roar synced to the 52% impact frame
  useEffect(() => {
    if (startedAtRef.current === null) {
      startedAtRef.current = performance.now();
    }
    if (reducedMotion) {
      stopAudio();
      return;
    }

    const elapsedMs = performance.now() - startedAtRef.current;
    const delayMs = Math.max(60, Math.round(IMPACT_AT_MS - elapsedMs));
    const playback = scheduleSixImpactSound(delayMs);
    audioRef.current = playback;

    // Silent fallback: unlock on first key/pointer gesture (except Skip/Esc) if autoplay is blocked
    const unlockOnGesture = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key === 'Escape') {
        return;
      }
      if (
        event.target instanceof Element &&
        event.target.closest('[data-intro-skip]')
      ) {
        return;
      }
      if (event.type === 'pointerdown' && audioRef.current?.isSuspended()) {
        swallowNextSkipClickRef.current = true;
      }
      resyncUnlockedAudio();
    };
    window.addEventListener('pointerdown', unlockOnGesture, { passive: true });
    window.addEventListener('keydown', unlockOnGesture, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
      stopAudio();
    };
  }, [reducedMotion, resyncUnlockedAudio, stopAudio]);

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
        beginExit(220);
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
      stopAudio();
    };
  }, [beginExit, reducedMotion, stopAudio]);

  const handleBackdropClick = useCallback(() => {
    // Prevent the same first click that woke suspended audio from also dismissing the intro
    if (swallowNextSkipClickRef.current) {
      swallowNextSkipClickRef.current = false;
      resyncUnlockedAudio();
      return;
    }
    if (!reducedMotion && audioRef.current?.isSuspended()) {
      resyncUnlockedAudio();
      return;
    }
    beginExit(220);
  }, [beginExit, reducedMotion, resyncUnlockedAudio]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Krikbuzz Live slow-motion batting six intro"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#04130f]/68 backdrop-blur-md transition-opacity duration-450 ease-out ${
        isExiting ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Full-backdrop click/tap target (unlocks blocked refresh audio first, then skips) */}
      <button
        type="button"
        onClick={handleBackdropClick}
        aria-label="Skip intro animation"
        className="absolute inset-0 cursor-default bg-transparent focus-visible:outline-offset-[-4px]"
      />

      {/* Top-Right Compact Skip Control */}
      <div className="absolute top-4 right-4 z-10 flex items-center sm:top-6 sm:right-6">
        <button
          type="button"
          data-intro-skip
          onClick={() => beginExit(220)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 text-xs font-semibold text-white/90 backdrop-blur-md transition-colors hover:border-white/40 hover:bg-white/15"
        >
          <span>Skip</span>
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Large Centered Colored Broadcast Slow-Motion Stage */}
      <div className="pointer-events-none relative flex w-[350px] flex-col items-center sm:w-[500px] md:w-[600px]">
        <div className={`w-full ${reducedMotion ? '' : 'kb-six-stage-shake'}`}>
          <svg
            viewBox="0 0 460 320"
            className="h-auto w-full overflow-visible bg-transparent drop-shadow-[0_24px_46px_rgba(0,0,0,0.6)]"
            style={{ background: 'transparent' }}
            aria-hidden="true"
          >
            <defs>
              {/* Royal Blue & Gold Jersey */}
              <linearGradient id={jerseyGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#3b82f6" />
                <stop offset="52%" stopColor="#1d4ed8" />
                <stop offset="100%" stopColor="#1e3a8a" />
              </linearGradient>
              {/* Navy Trousers */}
              <linearGradient id={pantGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1e40af" />
                <stop offset="58%" stopColor="#172554" />
                <stop offset="100%" stopColor="#0f172a" />
              </linearGradient>
              {/* Glossy Navy-Blue Helmet */}
              <linearGradient id={helmetGradId} x1="15%" y1="0%" x2="85%" y2="100%">
                <stop offset="0%" stopColor="#2563eb" />
                <stop offset="52%" stopColor="#1e3a8a" />
                <stop offset="100%" stopColor="#0b1533" />
              </linearGradient>
              {/* Warm Natural Skin Tone */}
              <linearGradient id={skinGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#e0a97f" />
                <stop offset="100%" stopColor="#b5744a" />
              </linearGradient>
              {/* English Willow Wood Bat */}
              <linearGradient id={willowGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fef3c7" />
                <stop offset="35%" stopColor="#f5c16c" />
                <stop offset="75%" stopColor="#c88a35" />
                <stop offset="100%" stopColor="#92400e" />
              </linearGradient>
              {/* Crisp Pearl White Batting Pads */}
              <linearGradient id={padGradId} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="68%" stopColor="#e2e8f0" />
                <stop offset="100%" stopColor="#94a3b8" />
              </linearGradient>
              {/* Glossy Crimson Red Cricket Ball */}
              <radialGradient id={ballGradId} cx="35%" cy="30%" r="68%">
                <stop offset="0%" stopColor="#fca5a5" />
                <stop offset="32%" stopColor="#ef4444" />
                <stop offset="76%" stopColor="#b91c1c" />
                <stop offset="100%" stopColor="#450a0a" />
              </radialGradient>
              {/* Ash Wood Stumps */}
              <linearGradient id={stumpGradId} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#fde68a" />
                <stop offset="55%" stopColor="#d97706" />
                <stop offset="100%" stopColor="#78350f" />
              </linearGradient>
              {/* Tapered Gold-White Downswing Smear */}
              <linearGradient id={downSmearGradId} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#fbbf24" stopOpacity="0" />
                <stop offset="46%" stopColor="#fde68a" stopOpacity="0.68" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0.96" />
              </linearGradient>
              {/* Emerald-Gold Lofted Follow-Through Smear */}
              <linearGradient id={followSmearGradId} x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.12" />
                <stop offset="48%" stopColor="#fbbf24" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#34d399" stopOpacity="0.95" />
              </linearGradient>
              <radialGradient id={impactGlowId} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="34%" stopColor="#fbbf24" stopOpacity="0.88" />
                <stop offset="70%" stopColor="#34d399" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
              </radialGradient>
              <mask id={flightMaskId}>
                <path
                  d={BALL_FLIGHT_PATH}
                  pathLength="100"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="12"
                  strokeLinecap="round"
                  className={reducedMotion ? undefined : 'kb-six-trail-mask'}
                />
              </mask>
            </defs>

            {/* Subtle Rotating Dotted Broadcast Ring */}
            <g className={reducedMotion ? undefined : 'kb-six-outer-ring'}>
              <circle
                cx="212"
                cy="168"
                r="134"
                fill="none"
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="2"
                strokeDasharray="3 13"
                strokeLinecap="round"
              />
            </g>

            {/* Turf Ground Shadow & Dashed Popping Crease */}
            <ellipse cx="174" cy="268" rx="84" ry="10" fill="rgba(2, 10, 8, 0.56)" />
            <path
              d="M 56 268 H 356"
              fill="none"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="2"
              strokeDasharray="4 10"
              strokeLinecap="round"
            />

            {/* Wooden Ash Stumps & Glowing LED Zing Bails */}
            <g>
              <rect x="82" y="206" width="5.2" height="60" rx="2.2" fill={`url(#${stumpGradId})`} />
              <rect x="91" y="206" width="5.2" height="60" rx="2.2" fill={`url(#${stumpGradId})`} />
              <rect x="100" y="206" width="5.2" height="60" rx="2.2" fill={`url(#${stumpGradId})`} />
              <rect
                x="81"
                y="202.5"
                width="25"
                height="4"
                rx="1.8"
                fill="#fbbf24"
                className={reducedMotion ? 'opacity-80' : 'kb-six-bails'}
              />
            </g>

            {/* Incoming Ball Guide & Bounce Turf Puff */}
            {!reducedMotion && (
              <>
                <path
                  d={BALL_INCOMING_PATH}
                  fill="none"
                  stroke="rgba(248,113,113,0.34)"
                  strokeWidth="1.8"
                  strokeDasharray="3 8"
                  strokeLinecap="round"
                  className="kb-six-incoming-trail"
                />
                <ellipse
                  cx="342"
                  cy="262"
                  rx="11"
                  ry="3.5"
                  fill="none"
                  stroke="rgba(253,230,138,0.75)"
                  strokeWidth="1.8"
                  vectorEffect="non-scaling-stroke"
                  className="kb-six-pitch-puff"
                />
              </>
            )}

            {/* Tapered Gold-White Downswing Smear & Emerald-Gold Follow-Through Smear (exact bat arc 178,134) */}
            <path
              d="M 105.7 104.8 A 82 82 0 0 0 259.6 172.0 L 234.2 160.2 A 58 58 0 0 1 105.7 104.8 Z"
              fill={`url(#${downSmearGradId})`}
              className={reducedMotion ? 'opacity-0' : 'kb-six-down-smear'}
            />
            <path
              d="M 178 212 A 82 82 0 0 0 252.6 83.7 L 229.4 99.3 A 60 60 0 0 1 178 212 Z"
              fill={`url(#${followSmearGradId})`}
              className={reducedMotion ? 'opacity-38' : 'kb-six-follow-smear'}
            />

            {/* Athletic Colored Cricket Batter (Facing RIGHT) */}
            <g>
              {/* Back (right) leg — navy trousers + crisp white batting pad + heel-lift pivot */}
              <g className={reducedMotion ? 'kb-six-backleg-final' : 'kb-six-backleg'}>
                {/* Curved thigh & calf */}
                <path
                  d="M 159 178 C 151 196, 144 210, 140 220 L 122 256 L 136 260 L 154 224 C 162 208, 171 192, 174 179 Z"
                  fill={`url(#${pantGradId})`}
                />
                {/* Gold trouser side stripe */}
                <path
                  d="M 162 182 C 153 198, 146 212, 142 222"
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  opacity="0.7"
                />
                {/* Back white batting pad */}
                <path
                  d="M 134 205 C 145 200, 156 207, 152 224 L 134 257 C 127 261, 118 258, 118 249 Z"
                  fill={`url(#${padGradId})`}
                  stroke="#1e3a8a"
                  strokeOpacity="0.45"
                  strokeWidth="1.3"
                />
                <path
                  d="M 129 224 Q 141 221 150 224 M 126 234 Q 137 232 146 234 M 123 244 Q 133 242 141 244"
                  fill="none"
                  stroke="#1d4ed8"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  opacity="0.6"
                />
                {/* Back cricket shoe */}
                <path
                  d="M 114 256 C 120 250, 134 252, 140 259 L 138 266 L 112 266 Z"
                  fill="#f8fafc"
                />
                <rect x="112" y="263" width="27" height="3.2" rx="1.5" fill="#1e40af" />
              </g>

              {/* Front (left) leg — dynamic bent-knee power stride */}
              <g>
                <path
                  d="M 171 177 C 186 190, 206 202, 213 216 L 222 256 L 200 258 L 194 224 C 184 209, 168 194, 159 180 Z"
                  fill={`url(#${pantGradId})`}
                />
                <path
                  d="M 175 180 C 191 193, 204 205, 210 218"
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  opacity="0.82"
                />
                {/* Sculpted front white batting pad with royal-blue piping */}
                <path
                  d="M 193 203 C 209 196, 224 204, 223 222 L 229 256 C 221 262, 207 262, 203 255 L 199 224 Z"
                  fill={`url(#${padGradId})`}
                  stroke="#1e3a8a"
                  strokeOpacity="0.48"
                  strokeWidth="1.4"
                />
                <line
                  x1="211"
                  y1="202"
                  x2="215"
                  y2="257"
                  stroke="#94a3b8"
                  strokeWidth="1.3"
                  opacity="0.65"
                />
                <path
                  d="M 199 218 Q 213 215 223 219 M 201 229 Q 214 226 225 230 M 203 240 Q 216 237 227 241"
                  fill="none"
                  stroke="#1d4ed8"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  opacity="0.72"
                />
                {/* Front cricket shoe with emerald/gold heel flash */}
                <path
                  d="M 206 256 C 216 250, 236 252, 241 260 L 239 266 L 205 266 Z"
                  fill="#ffffff"
                />
                <path d="M 206 257 L 216 257 L 214 263 L 206 263 Z" fill="#10b981" />
                <rect x="205" y="263" width="35" height="3.2" rx="1.5" fill="#fbbf24" />
              </g>

              {/* Pivoting Athletic Upper Body (exact 0deg at 52% impact!) */}
              <g className={reducedMotion ? 'kb-six-torso-final' : 'kb-six-torso'}>
                {/* Natural Royal-Blue V-taper jersey */}
                <path
                  d="M 152 128 C 154 118, 189 117, 194 127 C 194 146, 189 164, 187 181 L 154 181 C 152 162, 149 144, 152 128 Z"
                  fill={`url(#${jerseyGradId})`}
                  stroke="#0f172a"
                  strokeOpacity="0.32"
                  strokeWidth="1.3"
                />
                {/* Saffron/Gold shoulder panels & side athletic stripe */}
                <path
                  d="M 153 128 C 160 120, 182 119, 193 127 L 191 134 C 180 127, 162 128, 151 135 Z"
                  fill="#fbbf24"
                />
                <path
                  d="M 157 136 L 159 178"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  opacity="0.72"
                />
                {/* Subtle jersey fold lines & chest emblem bar */}
                <path
                  d="M 164 150 Q 176 154 185 147 M 162 165 Q 175 168 185 162"
                  fill="none"
                  stroke="#93c5fd"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  opacity="0.45"
                />
                <path
                  d="M 173 139 L 185 137 L 185 140.5 L 173 142.5 Z"
                  fill="#fbbf24"
                  opacity="0.92"
                />
                {/* Waist hem trim */}
                <rect x="154" y="176.5" width="33" height="3.2" rx="1.5" fill="#fbbf24" opacity="0.92" />

                {/* Tilted Warm-Toned Neck + Sculpted Royal-Blue Cricket Helmet */}
                <g className={reducedMotion ? 'kb-six-head-final' : 'kb-six-head'}>
                  {/* Natural neck seated smoothly into V-neck collar */}
                  <path
                    d="M 170 110 C 170 118, 169 124, 174 125 C 180 125, 184 121, 183 111 Z"
                    fill={`url(#${skinGradId})`}
                  />
                  {/* Face jaw & cheek profile */}
                  <path
                    d="M 183 96 C 194 96, 197 104, 193 111 C 189 116, 180 116, 176 112 Z"
                    fill={`url(#${skinGradId})`}
                  />
                  {/* Glossy Royal-Navy Helmet Shell */}
                  <path
                    d="M 160 100 C 159 83, 174 75, 189 80 C 196 83, 198 90, 196 95 L 181 95 C 177 95, 175 103, 173 111 C 165 111, 161 106, 160 100 Z"
                    fill={`url(#${helmetGradId})`}
                    stroke="#0f172a"
                    strokeOpacity="0.45"
                    strokeWidth="1.2"
                  />
                  {/* Gold helmet crest stripe & specular shine */}
                  <path
                    d="M 168 82 Q 179 75 191 83"
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 166 90 Q 172 82 180 81"
                    fill="none"
                    stroke="#93c5fd"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    opacity="0.65"
                  />
                  {/* Navy Visor Peak */}
                  <path d="M 184 91 L 208 95 L 206 99 L 183 95.5 Z" fill="#0f172a" />
                  <path d="M 188 92.5 L 206 95.5" stroke="#fbbf24" strokeWidth="1" opacity="0.85" />
                  {/* Metallic Silver Steel Grille */}
                  <path
                    d="M 188 98.5 L 202 99 M 187 103 L 200.5 103.5 M 186 107.5 L 198.5 107.5 M 196.5 97.5 L 194 110.5"
                    fill="none"
                    stroke="#e2e8f0"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </g>

                {/* Articulated Colored Arms + English Willow Bat (Pivot strictly at 178, 134) */}
                <g className={reducedMotion ? 'kb-six-bat-final' : 'kb-six-bat'}>
                  {/* Back sleeve + warm forearm */}
                  <path
                    d="M 169 134 L 166 146"
                    fill="none"
                    stroke="#1e3a8a"
                    strokeWidth="12"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 166 146 L 175 160"
                    fill="none"
                    stroke={`url(#${skinGradId})`}
                    strokeWidth="8.2"
                    strokeLinecap="round"
                  />
                  {/* Lead royal-blue sleeve + forearm */}
                  <path
                    d="M 181 133 L 193 145"
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth="12.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 193 145 L 180 158"
                    fill="none"
                    stroke={`url(#${skinGradId})`}
                    strokeWidth="8.5"
                    strokeLinecap="round"
                  />
                  {/* Gold shoulder cap edge on sleeve */}
                  <path d="M 176 130 L 187 134" stroke="#fbbf24" strokeWidth="2.4" strokeLinecap="round" />

                  {/* Bat Handle with emerald/gold spiral grip */}
                  <line
                    x1="178"
                    y1="147"
                    x2="178"
                    y2="173"
                    stroke="#0f172a"
                    strokeWidth="6.4"
                    strokeLinecap="round"
                  />
                  <line
                    x1="178"
                    y1="149"
                    x2="178"
                    y2="167"
                    stroke="#10b981"
                    strokeWidth="4.4"
                    strokeLinecap="round"
                    strokeDasharray="2.5 3"
                  />
                  <line
                    x1="178"
                    y1="152"
                    x2="178"
                    y2="167"
                    stroke="#fbbf24"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeDasharray="1.5 4.5"
                  />

                  {/* White/Blue/Gold Padded Batting Gloves */}
                  <rect
                    x="171"
                    y="149"
                    width="14.5"
                    height="9.5"
                    rx="4"
                    fill="#ffffff"
                    stroke="#1e40af"
                    strokeWidth="1.2"
                  />
                  <rect x="171" y="149" width="14.5" height="2.8" rx="1.4" fill="#fbbf24" />
                  <rect
                    x="171"
                    y="157.5"
                    width="14.5"
                    height="9.5"
                    rx="4"
                    fill="#f1f5f9"
                    stroke="#1e40af"
                    strokeWidth="1.2"
                  />

                  {/* Sculpted Natural English Willow Bat Blade (y=172..226, sweet spot y=216, L=82) */}
                  <path
                    d="M 173.5 172 L 182.5 172 L 186 179 L 186 221 C 186 225, 182.5 227, 178 227 C 173.5 227, 170 225, 170 221 L 170 179 Z"
                    fill={`url(#${willowGradId})`}
                    stroke="#78350f"
                    strokeWidth="1.4"
                  />
                  {/* Subtle wood-grain ridges & raised spine highlight */}
                  <line
                    x1="174.2"
                    y1="176"
                    x2="174.2"
                    y2="222"
                    stroke="#92400e"
                    strokeWidth="0.9"
                    opacity="0.35"
                  />
                  <line
                    x1="181.8"
                    y1="176"
                    x2="181.8"
                    y2="222"
                    stroke="#92400e"
                    strokeWidth="0.9"
                    opacity="0.35"
                  />
                  <line
                    x1="178"
                    y1="174"
                    x2="178"
                    y2="223"
                    stroke="#fffbeb"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    opacity="0.72"
                  />
                  {/* Vibrant Krikbuzz Bat Sticker Chevron */}
                  <path
                    d="M 172 187 L 178 193 L 184 187 L 184 193 L 178 199 L 172 193 Z"
                    fill="#1d4ed8"
                  />
                  <path
                    d="M 173.2 196 L 178 201 L 182.8 196"
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              </g>
            </g>

            {/* Soaring Six Luminous Gold-Emerald Dotted Flight Trail */}
            <path
              d={BALL_FLIGHT_PATH}
              fill="none"
              stroke="rgba(52, 211, 153, 0.94)"
              strokeWidth="3.4"
              strokeDasharray="3 10"
              strokeLinecap="round"
              mask={`url(#${flightMaskId})`}
              className={reducedMotion ? 'opacity-85' : 'kb-six-trail'}
            />

            {/* Explosive Sweet-Spot Impact Burst, Shockwave Rings & Gold/White Sparks */}
            <g className={reducedMotion ? 'opacity-0' : 'kb-six-impact'}>
              <circle cx={IMPACT_X} cy={IMPACT_Y} r="42" fill={`url(#${impactGlowId})`} />
              <circle
                cx={IMPACT_X}
                cy={IMPACT_Y}
                r="15"
                fill="none"
                stroke="#fef3c7"
                strokeWidth="3"
                vectorEffect="non-scaling-stroke"
                className="kb-six-shock-ring"
              />
              <circle
                cx={IMPACT_X}
                cy={IMPACT_Y}
                r="11"
                fill="none"
                stroke="#34d399"
                strokeWidth="2.4"
                strokeDasharray="3 6"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                className="kb-six-shock-dotted"
              />
              <g stroke="#fde68a" strokeWidth="2.6" strokeLinecap="round">
                <line x1={IMPACT_X} y1={IMPACT_Y - 22} x2={IMPACT_X} y2={IMPACT_Y - 40} />
                <line x1={IMPACT_X + 17} y1={IMPACT_Y - 17} x2={IMPACT_X + 32} y2={IMPACT_Y - 32} />
                <line x1={IMPACT_X + 24} y1={IMPACT_Y} x2={IMPACT_X + 42} y2={IMPACT_Y} />
                <line x1={IMPACT_X + 16} y1={IMPACT_Y + 16} x2={IMPACT_X + 30} y2={IMPACT_Y + 30} />
                <line x1={IMPACT_X - 16} y1={IMPACT_Y - 16} x2={IMPACT_X - 30} y2={IMPACT_Y - 30} />
                <line x1={IMPACT_X - 19} y1={IMPACT_Y + 15} x2={IMPACT_X - 33} y2={IMPACT_Y + 28} />
              </g>
            </g>

            {/* Incoming Crimson Red Leather Cricket Ball */}
            {!reducedMotion && (
              <g className="kb-six-incoming-ball">
                <circle
                  cx="442"
                  cy="170"
                  r="6"
                  fill={`url(#${ballGradId})`}
                  style={{
                    filter: 'drop-shadow(0 0 6px rgba(239,68,68,0.65))',
                  }}
                />
                <path
                  d="M 438.5 167 Q 442 170 445.5 173"
                  fill="none"
                  stroke="#fef3c7"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
              </g>
            )}

            {/* Launched Crimson Red Leather Cricket Ball with Gold-Emerald Glow */}
            <g className={reducedMotion ? 'kb-six-ball-final' : 'kb-six-ball'}>
              <circle
                cx={IMPACT_X}
                cy={IMPACT_Y}
                r="7.2"
                fill={`url(#${ballGradId})`}
                style={{
                  filter: 'drop-shadow(0 0 12px rgba(251,191,36,0.9))',
                }}
              />
              <path
                d={`M ${IMPACT_X - 4.2} ${IMPACT_Y - 3.6} Q ${IMPACT_X} ${IMPACT_Y} ${IMPACT_X + 4.2} ${IMPACT_Y + 3.6}`}
                fill="none"
                stroke="#fef3c7"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeDasharray="1.8 1.4"
              />
            </g>
          </svg>
        </div>

        {/* Preserved KRIKBUZZ LIVE Wordmark + 3 Dots */}
        <div className="mt-1 flex flex-col items-center gap-2.5 text-center">
          <span
            className={`font-display text-lg font-bold tracking-[0.28em] text-white/95 uppercase sm:text-xl ${
              reducedMotion ? 'opacity-100' : 'kb-six-wordmark'
            }`}
          >
            KRIKBUZZ <span className="text-emerald-300">LIVE</span>
          </span>

          <div className="flex items-center gap-2" aria-hidden="true">
            <span
              className={`h-1.5 w-1.5 rounded-full bg-white/80 ${
                reducedMotion ? 'opacity-70' : 'kb-dot-pulse'
              }`}
            />
            <span
              className={`h-1.5 w-1.5 rounded-full bg-emerald-300/90 ${
                reducedMotion ? 'opacity-70' : 'kb-dot-pulse'
              }`}
              style={{ animationDelay: '0.22s' }}
            />
            <span
              className={`h-1.5 w-1.5 rounded-full bg-white/80 ${
                reducedMotion ? 'opacity-70' : 'kb-dot-pulse'
              }`}
              style={{ animationDelay: '0.44s' }}
            />
          </div>
        </div>
      </div>

      {/* Tiny muted skip hint */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 text-[11px] font-medium tracking-wide text-white opacity-45"
      >
        Click anywhere to skip · Esc
      </span>
    </div>
  );
}
