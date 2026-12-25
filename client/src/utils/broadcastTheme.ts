export type BroadcastMode = 't20' | 'odi' | 'test' | 'pink';

export interface BroadcastRectPalette {
  outer: string;
  teamA: string;
  teamB: string;
  mainScore: string;
  progress: string;
  striker: string;
  nonStriker: string;
  bowler: string;
  thisOver: string;
  bowlingDrs: string;
  topPerformers: string;
  last12: string;
  reviews: string;
  predict: string;
  ask: string;
  feedCard: string;
  chatRail: string;
}

export interface BroadcastTheme {
  mode: BroadcastMode;
  rootClass: string;
  headingFontClass: string;
  scoreFontClass: string;
  animClass: string;
  scorePopClass: string;
  badgeLabel: string;
  badgeClass: string;
  chartPrimary: string;
  chartSecondary: string;
  chartGrid: string;
  chartTick: string;
  rects: BroadcastRectPalette;
}

const T20_THEME: BroadcastTheme = {
  mode: 't20',
  rootClass: 'kb-broadcast-t20',
  headingFontClass: 'kb-font-t20',
  scoreFontClass: 'kb-font-t20',
  animClass: 'kb-anim-t20-pulse',
  scorePopClass: 'kb-score-pop-t20',
  badgeLabel: 'T20 Kinetic',
  badgeClass: 'border-sky-600/50 bg-white/80 text-sky-900',
  chartPrimary: '#1d4ed8',
  chartSecondary: '#c2410c',
  chartGrid: 'rgba(15,23,42,0.14)',
  chartTick: '#334155',
  rects: {
    outer: 'kb-rect-sky',
    teamA: 'kb-rect-peach',
    teamB: 'kb-rect-mint',
    mainScore: 'kb-rect-sun',
    progress: 'kb-rect-aqua',
    striker: 'kb-rect-lavender',
    nonStriker: 'kb-rect-rose',
    bowler: 'kb-rect-periwinkle',
    thisOver: 'kb-rect-lime',
    bowlingDrs: 'kb-rect-coral',
    topPerformers: 'kb-rect-orchid',
    last12: 'kb-rect-ivory',
    reviews: 'kb-rect-aqua',
    predict: 'kb-rect-sun',
    ask: 'kb-rect-lavender',
    feedCard: 'kb-rect-sky',
    chatRail: 'kb-rect-mint',
  },
};

const ODI_THEME: BroadcastTheme = {
  mode: 'odi',
  rootClass: 'kb-broadcast-odi',
  headingFontClass: 'kb-font-odi',
  scoreFontClass: 'kb-font-odi',
  animClass: 'kb-anim-odi-wipe',
  scorePopClass: 'animate-score-pop',
  badgeLabel: 'ODI Studio',
  badgeClass: 'border-indigo-600/50 bg-white/80 text-indigo-900',
  chartPrimary: '#4338ca',
  chartSecondary: '#0f766e',
  chartGrid: 'rgba(15,23,42,0.14)',
  chartTick: '#334155',
  rects: {
    outer: 'kb-rect-periwinkle',
    teamA: 'kb-rect-aqua',
    teamB: 'kb-rect-sky',
    mainScore: 'kb-rect-lavender',
    progress: 'kb-rect-peach',
    striker: 'kb-rect-mint',
    nonStriker: 'kb-rect-sun',
    bowler: 'kb-rect-ivory',
    thisOver: 'kb-rect-rose',
    bowlingDrs: 'kb-rect-coral',
    topPerformers: 'kb-rect-lime',
    last12: 'kb-rect-orchid',
    reviews: 'kb-rect-sky',
    predict: 'kb-rect-peach',
    ask: 'kb-rect-lavender',
    feedCard: 'kb-rect-aqua',
    chatRail: 'kb-rect-ivory',
  },
};

const TEST_THEME: BroadcastTheme = {
  mode: 'test',
  rootClass: 'kb-broadcast-test',
  headingFontClass: 'kb-font-test',
  scoreFontClass: 'kb-font-news',
  animClass: 'kb-anim-test-gleam',
  scorePopClass: 'animate-score-pop',
  badgeLabel: 'Test Heritage',
  badgeClass: 'border-amber-700/45 bg-white/85 text-amber-950',
  chartPrimary: '#991b1b',
  chartSecondary: '#15803d',
  chartGrid: 'rgba(15,23,42,0.15)',
  chartTick: '#334155',
  rects: {
    outer: 'kb-rect-ivory',
    teamA: 'kb-rect-sun',
    teamB: 'kb-rect-lime',
    mainScore: 'kb-rect-peach',
    progress: 'kb-rect-sky',
    striker: 'kb-rect-mint',
    nonStriker: 'kb-rect-coral',
    bowler: 'kb-rect-aqua',
    thisOver: 'kb-rect-lavender',
    bowlingDrs: 'kb-rect-periwinkle',
    topPerformers: 'kb-rect-rose',
    last12: 'kb-rect-ivory',
    reviews: 'kb-rect-sun',
    predict: 'kb-rect-lime',
    ask: 'kb-rect-sky',
    feedCard: 'kb-rect-peach',
    chatRail: 'kb-rect-ivory',
  },
};

const PINK_TEST_THEME: BroadcastTheme = {
  mode: 'pink',
  rootClass: 'kb-broadcast-pink',
  headingFontClass: 'kb-font-test',
  scoreFontClass: 'kb-font-news',
  animClass: 'kb-anim-pink-gleam',
  scorePopClass: 'animate-score-pop',
  badgeLabel: 'D/N Pink Ball',
  badgeClass: 'border-rose-600/50 bg-white/85 text-rose-900',
  chartPrimary: '#be123c',
  chartSecondary: '#6d28d9',
  chartGrid: 'rgba(15,23,42,0.14)',
  chartTick: '#334155',
  rects: {
    outer: 'kb-rect-rose',
    teamA: 'kb-rect-orchid',
    teamB: 'kb-rect-lavender',
    mainScore: 'kb-rect-sky',
    progress: 'kb-rect-peach',
    striker: 'kb-rect-mint',
    nonStriker: 'kb-rect-sun',
    bowler: 'kb-rect-aqua',
    thisOver: 'kb-rect-ivory',
    bowlingDrs: 'kb-rect-periwinkle',
    topPerformers: 'kb-rect-lime',
    last12: 'kb-rect-coral',
    reviews: 'kb-rect-orchid',
    predict: 'kb-rect-sun',
    ask: 'kb-rect-lavender',
    feedCard: 'kb-rect-sky',
    chatRail: 'kb-rect-rose',
  },
};

/**
 * Resolve the active Match Center light high-contrast rectangle palette,
 * broadcast typography, and signature animation strictly from format & ballType.
 */
export function getBroadcastTheme(
  format?: string,
  ballType?: string
): BroadcastTheme {
  const fmt = (format ?? '').toLowerCase();
  const ball = (ballType ?? '').toLowerCase();

  if (
    ball === 'pink' ||
    fmt.includes('pink') ||
    fmt.includes('day-night') ||
    fmt.includes('day/night')
  ) {
    return PINK_TEST_THEME;
  }
  if (fmt.includes('test') || ball === 'red') {
    return TEST_THEME;
  }
  if (fmt.includes('odi') || fmt.includes('one day') || fmt.includes('list a')) {
    return ODI_THEME;
  }
  return T20_THEME;
}
