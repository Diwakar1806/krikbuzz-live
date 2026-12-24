import type { BallType, MatchCategory, MatchSummary } from '../types/cricket';

export type MatchOutcomeBadge = 'W' | 'L' | 'D' | 'NR';

export interface PlayerOfMatchInfo {
  name: string;
  teamShort: string;
  statLine: string;
}

export interface CuratedTeamScore {
  name: string;
  shortName: string;
  score: string;
  overs: string;
  winner?: boolean;
}

export interface CompletedMatchCardData {
  id: string;
  title: string;
  series: string;
  category: MatchCategory;
  format: string;
  ballType: BallType;
  venue: string;
  dateLabel: string;
  result: string;
  teams: [CuratedTeamScore, CuratedTeamScore];
  playerOfMatch: PlayerOfMatchInfo;
}

export interface UpcomingMatchCardData {
  id: string;
  title: string;
  series: string;
  category: MatchCategory;
  format: string;
  ballType: BallType;
  venue: string;
  startLabel: string;
  countdownBadge: string;
  teams: [
    { name: string; shortName: string },
    { name: string; shortName: string },
  ];
  winProbability: [number, number];
}

export type FormResult = 'W' | 'L' | 'NR';

export interface LeagueStanding {
  pos: number;
  team: string;
  shortName: string;
  played: number;
  won: number;
  lost: number;
  nr: number;
  points: number;
  nrr: string;
  form: FormResult[];
}

export interface LeagueInfo {
  id: string;
  name: string;
  shortName: string;
  category: MatchCategory;
  format: string;
  ballType: BallType;
  season: string;
  stage: string;
  qualifyTop: number;
  drsReviewsPerInnings: 0 | 1 | 2 | 3;
  pointsNote?: string;
  standings: LeagueStanding[];
}

export const TEAM_LAST_FIVE_RESULTS: Record<string, readonly MatchOutcomeBadge[]> = {
  MM: ['W', 'W', 'L', 'W', 'W'],
  CC: ['W', 'L', 'W', 'W', 'L'],
  DD: ['W', 'D', 'L', 'W', 'D'],
  BB: ['L', 'W', 'D', 'NR', 'W'],
  KK: ['W', 'W', 'D', 'L', 'W'],
  HH: ['L', 'NR', 'W', 'D', 'L'],
  MMW: ['W', 'W', 'L', 'W', 'W'],
  BBW: ['W', 'NR', 'W', 'L', 'W'],
  DDW: ['L', 'W', 'W', 'L', 'W'],
  UPW: ['NR', 'L', 'W', 'L', 'W'],
  IND: ['W', 'W', 'D', 'W', 'W'],
  AUS: ['W', 'L', 'W', 'D', 'W'],
  SA: ['W', 'D', 'L', 'NR', 'W'],
  INDW: ['W', 'W', 'W', 'L', 'D'],
  ENGW: ['W', 'L', 'L', 'NR', 'W'],
  AUSW: ['W', 'W', 'L', 'W', 'D'],
};

export function getTeamLastFive(shortName: string): readonly MatchOutcomeBadge[] {
  return (
    TEAM_LAST_FIVE_RESULTS[shortName.toUpperCase()] ?? [
      'W',
      'L',
      'W',
      'D',
      'NR',
    ]
  );
}

/** Deterministic live win probability [team0%, team1%] derived from match score & wickets. */
export function computeLiveWinProbability(match: MatchSummary): [number, number] {
  const activeIdx = Math.max(0, Math.min(1, match.currentInnings - 1));
  const activeInn = match.innings[activeIdx];
  const battingIndex =
    match.teams.findIndex((t) => t.name === activeInn?.battingTeam) >= 0
      ? match.teams.findIndex((t) => t.name === activeInn?.battingTeam)
      : activeIdx;

  let battingWin = 50;
  if (activeInn) {
    const maxBalls = Math.max(6, match.oversPerInnings * 6);
    const ballsLeft = Math.max(0, maxBalls - activeInn.legalBalls);
    const wicketsInHand = Math.max(0, 10 - activeInn.wickets);

    if (match.currentInnings === 2 && match.target !== null && match.target > 0) {
      const runsNeeded = match.target - activeInn.runs;
      if (runsNeeded <= 0) {
        battingWin = 95;
      } else if (ballsLeft === 0 || wicketsInHand === 0) {
        battingWin = 5;
      } else {
        const reqRate = runsNeeded / (ballsLeft / 6);
        const parRate = 8.4;
        const rateEdge = (parRate - reqRate) * 7.2;
        const wicketEdge = (wicketsInHand - 5) * 6.5;
        battingWin = 52 + rateEdge + wicketEdge;
      }
    } else {
      const oversDone = activeInn.legalBalls / 6;
      const runRateDiff =
        oversDone >= 0.5 ? activeInn.runRate - 8.2 : 0;
      const expectedWickets = (activeInn.legalBalls / maxBalls) * 6.5;
      const wicketEdge = (expectedWickets - activeInn.wickets) * 5.8;
      battingWin = 50 + runRateDiff * 4.5 + wicketEdge;
    }
  }

  const clampedBatting = Math.round(Math.max(5, Math.min(95, battingWin)));
  return battingIndex === 0
    ? [clampedBatting, 100 - clampedBatting]
    : [100 - clampedBatting, clampedBatting];
}

export const COMPLETED_MATCHES: readonly CompletedMatchCardData[] = [
  {
    id: 'comp-men-t20-1',
    title: 'Mumbai Mavericks vs Delhi Dynamos',
    series: 'Krikbuzz Premier League 2026',
    category: 'men',
    format: 'T20',
    ballType: 'white',
    venue: 'Wankhede Stadium, Mumbai',
    dateLabel: 'Yesterday',
    result: 'Mumbai Mavericks won by 18 runs',
    teams: [
      { name: 'Mumbai Mavericks', shortName: 'MM', score: '198/5', overs: '20.0 ov', winner: true },
      { name: 'Delhi Dynamos', shortName: 'DD', score: '180/8', overs: '20.0 ov' },
    ],
    playerOfMatch: {
      name: 'Aarav Kulkarni',
      teamShort: 'MM',
      statLine: '78* (46) · 4 sixes',
    },
  },
  {
    id: 'comp-men-test-1',
    title: 'India vs Australia — 2nd Test',
    series: 'World Test Championship 2025–27',
    category: 'men',
    format: 'Test',
    ballType: 'red',
    venue: 'M. Chinnaswamy Stadium, Bengaluru',
    dateLabel: '2 days ago',
    result: 'India won by 6 wickets',
    teams: [
      { name: 'Australia', shortName: 'AUS', score: '274 & 212', overs: '148.2 ov' },
      { name: 'India', shortName: 'IND', score: '318 & 171/4', overs: '142.5 ov', winner: true },
    ],
    playerOfMatch: {
      name: 'Arjun Nair',
      teamShort: 'IND',
      statLine: '6/68 & 42* · Match Winner',
    },
  },
  {
    id: 'comp-women-t20-1',
    title: 'Mumbai Mavericks W vs Delhi Warriors W',
    series: "Women's Premier League 2026",
    category: 'women',
    format: 'T20',
    ballType: 'white',
    venue: 'Brabourne Stadium, Mumbai',
    dateLabel: 'Yesterday',
    result: 'Mumbai Mavericks W won by 5 wickets',
    teams: [
      { name: 'Delhi Warriors W', shortName: 'DDW', score: '154/7', overs: '20.0 ov' },
      { name: 'Mumbai Mavericks W', shortName: 'MMW', score: '158/5', overs: '18.4 ov', winner: true },
    ],
    playerOfMatch: {
      name: 'Ananya Deshpande',
      teamShort: 'MMW',
      statLine: '64* (41) · 8 fours',
    },
  },
  {
    id: 'comp-women-odi-1',
    title: 'India W vs England W — 3rd ODI',
    series: "Women's International ODI Series",
    category: 'women',
    format: 'ODI',
    ballType: 'white',
    venue: 'M. A. Chidambaram Stadium, Chennai',
    dateLabel: '3 days ago',
    result: 'India W won by 32 runs',
    teams: [
      { name: 'India W', shortName: 'INDW', score: '286/6', overs: '50.0 ov', winner: true },
      { name: 'England W', shortName: 'ENGW', score: '254/9', overs: '50.0 ov' },
    ],
    playerOfMatch: {
      name: 'Kavya Rao',
      teamShort: 'INDW',
      statLine: '92 (88) · 2 catches',
    },
  },
];

export const UPCOMING_MATCHES: readonly UpcomingMatchCardData[] = [
  {
    id: 'up-men-odi-1',
    title: 'Chennai Chargers vs Kolkata Kings',
    series: 'Champions Floodlight Cup',
    category: 'men',
    format: 'ODI',
    ballType: 'white',
    venue: 'Eden Gardens, Kolkata',
    startLabel: 'Tomorrow · 2:00 PM IST',
    countdownBadge: 'Starts in 14h',
    teams: [
      { name: 'Chennai Chargers', shortName: 'CC' },
      { name: 'Kolkata Kings', shortName: 'KK' },
    ],
    winProbability: [56, 44],
  },
  {
    id: 'up-men-dntest-1',
    title: 'India vs South Africa — Pink-Ball Test',
    series: 'World Test Championship 2025–27',
    category: 'men',
    format: 'Day-Night Test',
    ballType: 'pink',
    venue: 'Narendra Modi Stadium, Ahmedabad',
    startLabel: 'Fri, 27 Dec · 1:30 PM IST',
    countdownBadge: 'Starts Soon',
    teams: [
      { name: 'India', shortName: 'IND' },
      { name: 'South Africa', shortName: 'SA' },
    ],
    winProbability: [62, 38],
  },
  {
    id: 'up-women-t20-1',
    title: 'Bengaluru Blazers W vs UP Warriors W',
    series: "Women's Premier League 2026",
    category: 'women',
    format: 'T20',
    ballType: 'white',
    venue: 'M. Chinnaswamy Stadium, Bengaluru',
    startLabel: 'Tomorrow · 7:30 PM IST',
    countdownBadge: 'Starts in 20h',
    teams: [
      { name: 'Bengaluru Blazers W', shortName: 'BBW' },
      { name: 'UP Warriors W', shortName: 'UPW' },
    ],
    winProbability: [58, 42],
  },
  {
    id: 'up-women-test-1',
    title: 'India W vs Australia W — Only Test',
    series: "Women's Bilateral Test Series",
    category: 'women',
    format: 'Test',
    ballType: 'red',
    venue: 'DY Patil Stadium, Navi Mumbai',
    startLabel: 'Mon, 30 Dec · 9:30 AM IST',
    countdownBadge: 'Upcoming',
    teams: [
      { name: 'India W', shortName: 'INDW' },
      { name: 'Australia W', shortName: 'AUSW' },
    ],
    winProbability: [47, 53],
  },
];

export const CURRENT_LEAGUES: readonly LeagueInfo[] = [
  {
    id: 'kpl-2026',
    name: 'Krikbuzz Premier League (KPL 2026)',
    shortName: 'KPL',
    category: 'men',
    format: 'T20',
    ballType: 'white',
    season: '2026 Season',
    stage: 'League Stage · Match 28 of 42',
    qualifyTop: 4,
    drsReviewsPerInnings: 2,
    pointsNote: '2 pts win · 1 pt NR',
    standings: [
      { pos: 1, team: 'Mumbai Mavericks', shortName: 'MM', played: 10, won: 8, lost: 2, nr: 0, points: 16, nrr: '+1.428', form: ['W', 'W', 'L', 'W', 'W'] },
      { pos: 2, team: 'Chennai Chargers', shortName: 'CC', played: 10, won: 7, lost: 3, nr: 0, points: 14, nrr: '+0.914', form: ['W', 'L', 'W', 'W', 'W'] },
      { pos: 3, team: 'Bengaluru Blazers', shortName: 'BB', played: 9, won: 6, lost: 3, nr: 0, points: 12, nrr: '+0.532', form: ['L', 'W', 'W', 'L', 'W'] },
      { pos: 4, team: 'Delhi Dynamos', shortName: 'DD', played: 10, won: 5, lost: 4, nr: 1, points: 11, nrr: '+0.105', form: ['W', 'NR', 'L', 'W', 'L'] },
      { pos: 5, team: 'Kolkata Kings', shortName: 'KK', played: 9, won: 3, lost: 5, nr: 1, points: 7, nrr: '-0.418', form: ['L', 'W', 'NR', 'L', 'L'] },
      { pos: 6, team: 'Hyderabad Hawks', shortName: 'HH', played: 10, won: 1, lost: 9, nr: 0, points: 2, nrr: '-1.685', form: ['L', 'L', 'L', 'W', 'L'] },
    ],
  },
  {
    id: 'wtc-2025-27',
    name: 'World Test Championship (WTC 2025–27)',
    shortName: 'WTC',
    category: 'men',
    format: 'Test',
    ballType: 'red',
    season: '2025–27 Cycle',
    stage: 'Round 4 · Red-Ball Table',
    qualifyTop: 2,
    drsReviewsPerInnings: 3,
    pointsNote: '12 pts win · 4 pts draw',
    standings: [
      { pos: 1, team: 'India', shortName: 'IND', played: 8, won: 6, lost: 1, nr: 1, points: 76, nrr: '+0.684', form: ['W', 'W', 'NR', 'W', 'W'] },
      { pos: 2, team: 'Australia', shortName: 'AUS', played: 8, won: 5, lost: 2, nr: 1, points: 64, nrr: '+0.512', form: ['W', 'L', 'W', 'NR', 'W'] },
      { pos: 3, team: 'South Africa', shortName: 'SA', played: 7, won: 4, lost: 2, nr: 1, points: 52, nrr: '+0.228', form: ['W', 'W', 'L', 'NR', 'L'] },
      { pos: 4, team: 'England', shortName: 'ENG', played: 8, won: 4, lost: 4, nr: 0, points: 48, nrr: '-0.084', form: ['L', 'W', 'W', 'L', 'W'] },
      { pos: 5, team: 'New Zealand', shortName: 'NZ', played: 7, won: 3, lost: 3, nr: 1, points: 40, nrr: '-0.195', form: ['NR', 'L', 'W', 'L', 'W'] },
      { pos: 6, team: 'Pakistan', shortName: 'PAK', played: 8, won: 2, lost: 6, nr: 0, points: 24, nrr: '-0.742', form: ['L', 'L', 'W', 'L', 'L'] },
    ],
  },
  {
    id: 'champions-floodlight-cup',
    name: 'Champions Floodlight Cup',
    shortName: 'CFC',
    category: 'men',
    format: 'Day-Night Test',
    ballType: 'pink',
    season: '2026 Edition',
    stage: 'Group Stage · Match 18 of 24',
    qualifyTop: 4,
    drsReviewsPerInnings: 1,
    pointsNote: '2 pts win · 1 pt NR',
    standings: [
      { pos: 1, team: 'Kolkata Kings', shortName: 'KK', played: 6, won: 5, lost: 1, nr: 0, points: 10, nrr: '+1.182', form: ['W', 'W', 'W', 'L', 'W'] },
      { pos: 2, team: 'Hyderabad Hawks', shortName: 'HH', played: 6, won: 4, lost: 2, nr: 0, points: 8, nrr: '+0.614', form: ['W', 'L', 'W', 'W', 'L'] },
      { pos: 3, team: 'Mumbai Mavericks', shortName: 'MM', played: 6, won: 3, lost: 2, nr: 1, points: 7, nrr: '+0.290', form: ['NR', 'W', 'L', 'W', 'W'] },
      { pos: 4, team: 'Delhi Dynamos', shortName: 'DD', played: 6, won: 3, lost: 3, nr: 0, points: 6, nrr: '-0.104', form: ['L', 'W', 'L', 'W', 'L'] },
      { pos: 5, team: 'Chennai Chargers', shortName: 'CC', played: 6, won: 2, lost: 4, nr: 0, points: 4, nrr: '-0.588', form: ['L', 'L', 'W', 'L', 'W'] },
      { pos: 6, team: 'Bengaluru Blazers', shortName: 'BB', played: 6, won: 0, lost: 5, nr: 1, points: 1, nrr: '-1.394', form: ['L', 'NR', 'L', 'L', 'L'] },
    ],
  },
  {
    id: 'wpl-2026',
    name: "Women's Premier League (WPL 2026)",
    shortName: 'WPL',
    category: 'women',
    format: 'T20',
    ballType: 'white',
    season: '2026 Season',
    stage: 'League Stage · Match 20 of 22',
    qualifyTop: 3,
    drsReviewsPerInnings: 2,
    pointsNote: '2 pts win · 1 pt NR',
    standings: [
      { pos: 1, team: 'Mumbai Mavericks W', shortName: 'MMW', played: 8, won: 6, lost: 2, nr: 0, points: 12, nrr: '+1.310', form: ['W', 'W', 'L', 'W', 'W'] },
      { pos: 2, team: 'Bengaluru Blazers W', shortName: 'BBW', played: 8, won: 5, lost: 2, nr: 1, points: 11, nrr: '+0.742', form: ['W', 'NR', 'W', 'L', 'W'] },
      { pos: 3, team: 'Delhi Warriors W', shortName: 'DDW', played: 8, won: 4, lost: 4, nr: 0, points: 8, nrr: '+0.118', form: ['L', 'W', 'W', 'L', 'L'] },
      { pos: 4, team: 'UP Warriors W', shortName: 'UPW', played: 8, won: 3, lost: 4, nr: 1, points: 7, nrr: '-0.462', form: ['NR', 'L', 'W', 'L', 'W'] },
      { pos: 5, team: 'Gujarat Giants W', shortName: 'GGW', played: 8, won: 1, lost: 7, nr: 0, points: 2, nrr: '-1.708', form: ['L', 'L', 'L', 'W', 'L'] },
    ],
  },
  {
    id: 'womens-intl-t20',
    name: "Women's International T20 Series",
    shortName: 'WT20',
    category: 'women',
    format: 'T20',
    ballType: 'white',
    season: '2026 Tri+1 Series',
    stage: 'Round Robin · Final Week',
    qualifyTop: 2,
    drsReviewsPerInnings: 0,
    pointsNote: '2 pts win · 1 pt NR',
    standings: [
      { pos: 1, team: 'India W', shortName: 'INDW', played: 6, won: 5, lost: 1, nr: 0, points: 10, nrr: '+1.245', form: ['W', 'W', 'W', 'L', 'W'] },
      { pos: 2, team: 'Australia W', shortName: 'AUSW', played: 6, won: 4, lost: 2, nr: 0, points: 8, nrr: '+0.806', form: ['L', 'W', 'W', 'W', 'L'] },
      { pos: 3, team: 'England W', shortName: 'ENGW', played: 6, won: 2, lost: 4, nr: 0, points: 4, nrr: '-0.634', form: ['W', 'L', 'L', 'L', 'W'] },
      { pos: 4, team: 'South Africa W', shortName: 'SAW', played: 6, won: 1, lost: 5, nr: 0, points: 2, nrr: '-1.417', form: ['L', 'L', 'W', 'L', 'L'] },
    ],
  },
];
