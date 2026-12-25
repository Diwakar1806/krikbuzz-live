import type { Ball, PredictionBucket } from '../types/cricket';

export interface PredictionBucketMeta {
  value: PredictionBucket;
  label: string;
  description: string;
  accentClass: string;
  selectedClass: string;
}

export const PREDICTION_BUCKETS: PredictionBucketMeta[] = [
  {
    value: '0-5',
    label: '0–5 runs',
    description: 'Tight over',
    accentClass: 'text-neon-sky-bright border-neon-sky/30',
    selectedClass:
      'bg-neon-sky/20 border-neon-sky-bright text-white shadow-[0_0_20px_rgba(14,165,233,0.28)]',
  },
  {
    value: '6-10',
    label: '6–10 runs',
    description: 'Balanced over',
    accentClass: 'text-neon-emerald-bright border-neon-emerald/30',
    selectedClass:
      'bg-neon-emerald/20 border-neon-emerald-bright text-white shadow-[0_0_20px_rgba(16,185,129,0.28)]',
  },
  {
    value: '11+',
    label: '11+ runs',
    description: 'Big over',
    accentClass: 'text-neon-gold border-neon-amber/30',
    selectedClass:
      'bg-neon-amber/20 border-neon-gold text-white shadow-[0_0_20px_rgba(245,158,11,0.28)]',
  },
];

export function formatRunRate(rate: number): string {
  return Number.isFinite(rate) ? rate.toFixed(2) : '0.00';
}

export function formatStrikeRate(sr: number): string {
  return Number.isFinite(sr) ? sr.toFixed(1) : '0.0';
}

export function formatClockTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Normalize narrow/non-breaking spaces emitted by GPT-OSS models into regular ASCII spaces.
 */
export function normalizeMatchText(text: string): string {
  return text
    .replace(/[\u202f\u00a0]/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export interface BoldSegment {
  text: string;
  bold: boolean;
}

/**
 * Parse inline **bold** markdown segments safely so React renders real <strong>
 * nodes without ever touching dangerouslySetInnerHTML.
 */
export function parseInlineBold(text: string): BoldSegment[] {
  const segments: BoldSegment[] = [];
  const pattern = /\*\*(.+?)\*\*/g;
  let cursor = 0;
  let match: RegExpExecArray | null = pattern.exec(text);

  while (match !== null) {
    if (match.index > cursor) {
      segments.push({ text: text.slice(cursor, match.index), bold: false });
    }
    if (match[1].length > 0) {
      segments.push({ text: match[1], bold: true });
    }
    cursor = match.index + match[0].length;
    match = pattern.exec(text);
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), bold: false });
  }

  return segments;
}

export type BallVisualCategory = 'dot' | 'run' | 'four' | 'six' | 'wicket' | 'extra';

export interface BallVisualMeta {
  shortLabel: string;
  badgeClass: string;
  ringClass: string;
  category: BallVisualCategory;
  isHighlight: boolean;
}

export function getBallVisualMeta(
  ball: Pick<Ball, 'isWicket' | 'extraType' | 'runsOffBat' | 'runs'> & {
    extraRuns?: number;
  }
): BallVisualMeta {
  if (ball.isWicket) {
    return {
      shortLabel: 'W',
      badgeClass: 'bg-neon-crimson text-white font-bold',
      ringClass: 'ring-2 ring-neon-crimson/55',
      category: 'wicket',
      isHighlight: true,
    };
  }

  if (ball.extraType === 'wide') {
    return {
      shortLabel: 'Wd',
      badgeClass: 'bg-neon-violet/25 text-neon-violet-bright border border-neon-violet/50 font-semibold',
      ringClass: 'ring-1 ring-neon-violet/45',
      category: 'extra',
      isHighlight: false,
    };
  }

  if (ball.extraType === 'noball') {
    return {
      shortLabel: ball.runsOffBat > 0 ? `Nb+${ball.runsOffBat}` : 'Nb',
      badgeClass: 'bg-neon-violet/25 text-neon-violet-bright border border-neon-violet/50 font-semibold',
      ringClass: 'ring-1 ring-neon-violet/45',
      category: 'extra',
      isHighlight: ball.runsOffBat >= 4,
    };
  }

  if (ball.runsOffBat === 6) {
    return {
      shortLabel: '6',
      badgeClass: 'bg-neon-amber text-stadium-deep font-bold',
      ringClass: 'ring-2 ring-neon-gold/60',
      category: 'six',
      isHighlight: true,
    };
  }

  if (ball.runsOffBat === 4) {
    return {
      shortLabel: '4',
      badgeClass: 'bg-neon-emerald text-stadium-deep font-bold',
      ringClass: 'ring-2 ring-neon-emerald-bright/60',
      category: 'four',
      isHighlight: true,
    };
  }

  if (ball.runs === 0) {
    return {
      shortLabel: '•',
      badgeClass: 'bg-stadium-elevated text-slate-400 border border-stadium-border',
      ringClass: '',
      category: 'dot',
      isHighlight: false,
    };
  }

  return {
    shortLabel: String(ball.runsOffBat),
    badgeClass: 'bg-stadium-elevated text-slate-100 border border-neon-sky/30 font-semibold',
    ringClass: '',
    category: 'run',
    isHighlight: false,
  };
}

export interface TeamAccent {
  gradientClass: string;
  textOnGradientClass: string;
  textClass: string;
  borderClass: string;
  bgSoftClass: string;
  dotClass: string;
}

export function getTeamAccent(shortName: string): TeamAccent {
  const code = shortName.trim().toUpperCase();
  if (code === 'MM') {
    return {
      gradientClass: 'from-neon-sky to-blue-600',
      textOnGradientClass: 'text-white',
      textClass: 'text-neon-sky-bright',
      borderClass: 'border-neon-sky/40',
      bgSoftClass: 'bg-neon-sky/12',
      dotClass: 'bg-neon-sky-bright',
    };
  }
  if (code === 'CC') {
    return {
      gradientClass: 'from-neon-amber to-orange-500',
      textOnGradientClass: 'text-slate-950',
      textClass: 'text-neon-gold',
      borderClass: 'border-neon-amber/40',
      bgSoftClass: 'bg-neon-amber/12',
      dotClass: 'bg-neon-gold',
    };
  }
  return {
    gradientClass: 'from-neon-emerald to-neon-violet',
    textOnGradientClass: 'text-white',
    textClass: 'text-neon-emerald-bright',
    borderClass: 'border-neon-emerald/40',
    bgSoftClass: 'bg-neon-emerald/12',
    dotClass: 'bg-neon-emerald-bright',
  };
}

export function getOrdinal(rank: number): string {
  const abs = Math.abs(Math.floor(rank));
  const mod100 = abs % 100;
  if (mod100 >= 11 && mod100 <= 13) {
    return `${abs}th`;
  }
  switch (abs % 10) {
    case 1:
      return `${abs}st`;
    case 2:
      return `${abs}nd`;
    case 3:
      return `${abs}rd`;
    default:
      return `${abs}th`;
  }
}

export function getDismissalShort(dismissal: string | null): string {
  if (!dismissal) {
    return 'not out';
  }
  return dismissal.replace(/\brunout\b/gi, 'run out');
}
