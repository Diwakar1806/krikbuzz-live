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

export interface UpcomingPlayerToWatch {
  name: string;
  teamShort: string;
  role: string;
  formNote: string;
}

export interface UpcomingMatchOverview {
  summary: string;
  pitchType: string;
  paceRating: 1 | 2 | 3 | 4 | 5;
  spinRating: 1 | 2 | 3 | 4 | 5;
  avgFirstInningsScore: string;
  chasingWinPct: number;
  weather: string;
  tossInsight: string;
  teamAProbableXI: readonly string[];
  teamBProbableXI: readonly string[];
  playersToWatch: readonly UpcomingPlayerToWatch[];
}

export interface UpcomingLastMeeting {
  date: string;
  venue: string;
  winnerShort: string;
  margin: string;
  scores: string;
}

export interface UpcomingHeadToHead {
  totalPlayed: number;
  teamAWins: number;
  teamBWins: number;
  drawsOrNR: number;
  highestTeamA: string;
  highestTeamB: string;
  lastFive: readonly UpcomingLastMeeting[];
}

export interface UpcomingCriticPick {
  name: string;
  role: string;
  favoredTeamShort: string;
  teamAPct: number;
  teamBPct: number;
  drawPct?: number;
  verdict: string;
}

export interface UpcomingCriticsWinProbability {
  teamAPct: number;
  teamBPct: number;
  drawPct?: number;
  consensusNote: string;
  critics: readonly UpcomingCriticPick[];
}

export interface UpcomingHotTopic {
  id: string;
  title: string;
  tag: string;
  summary: string;
  initialVotes: number;
}

export interface UpcomingDiscussionComment {
  id: string;
  author: string;
  handle: string;
  badge?: string;
  timeAgo: string;
  text: string;
  likes: number;
}

export interface UpcomingDiscussion {
  hotTopics: readonly UpcomingHotTopic[];
  initialComments: readonly UpcomingDiscussionComment[];
}

export interface UpcomingMatchItem {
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
  overview: UpcomingMatchOverview;
  headToHead: UpcomingHeadToHead;
  criticsWinProbability: UpcomingCriticsWinProbability;
  discussion: UpcomingDiscussion;
}

export type UpcomingMatchCardData = UpcomingMatchItem;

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

export const UPCOMING_MATCHES: readonly UpcomingMatchItem[] = [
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
    overview: {
      summary:
        'Two explosive top orders collide at Eden Gardens with crucial Champions Floodlight Cup table points on the line. Chennai arrive on a sharper bowling rhythm, while Kolkata rely on home conditions and middle-overs spin squeeze.',
      pitchType: 'Pace & bounce early, batting paradise under lights',
      paceRating: 4,
      spinRating: 3,
      avgFirstInningsScore: '294',
      chasingWinPct: 59,
      weather: '27°C · Clear evening, moderate dew expected after 8:30 PM',
      tossInsight:
        'Captains winning the toss have fielded first in 7 of the last 10 day-night ODIs at Eden Gardens.',
      teamAProbableXI: [
        'Rohan Iyer (c)',
        'Karthik Subramanian',
        'Pranav Nair',
        'Vikramaditya Rao',
        'Siddharth Menon (wk)',
        'Atharva Joshi',
        'Deepak Pillai',
        'Harshit Malhotra',
        'Raghav Deshmukh',
        'Nikhil Sundaram',
        'Manav Kapoor',
      ],
      teamBProbableXI: [
        'Shubhankar Ghosh',
        'Ritwik Banerjee (c)',
        'Tushar Chatterjee',
        'Arnab Sen',
        'Kunal Verma (wk)',
        'Samarth Tiwari',
        'Abhishek Bose',
        'Piyush Agarwal',
        'Mayank Tiwari',
        'Sourav Dutta',
        'Ishaan Mukherjee',
      ],
      playersToWatch: [
        {
          name: 'Rohan Iyer',
          teamShort: 'CC',
          role: 'Top-order Batter',
          formNote: '286 runs in last 4 innings at 104.2 SR',
        },
        {
          name: 'Ritwik Banerjee',
          teamShort: 'KK',
          role: 'Middle-order Batter',
          formNote: 'Averages 58.4 in ODIs at Eden Gardens',
        },
        {
          name: 'Harshit Malhotra',
          teamShort: 'CC',
          role: 'Fast Bowler',
          formNote: '9 wickets in the last 3 powerplay spells',
        },
      ],
    },
    headToHead: {
      totalPlayed: 28,
      teamAWins: 16,
      teamBWins: 11,
      drawsOrNR: 1,
      highestTeamA: '342/5',
      highestTeamB: '328/7',
      lastFive: [
        {
          date: '14 Oct 2026',
          venue: 'M. A. Chidambaram Stadium, Chennai',
          winnerShort: 'CC',
          margin: 'CC won by 24 runs',
          scores: 'CC 304/6 · KK 280/9',
        },
        {
          date: '02 Apr 2026',
          venue: 'Eden Gardens, Kolkata',
          winnerShort: 'KK',
          margin: 'KK won by 4 wickets',
          scores: 'CC 276/8 · KK 279/6',
        },
        {
          date: '19 Nov 2025',
          venue: 'M. A. Chidambaram Stadium, Chennai',
          winnerShort: 'CC',
          margin: 'CC won by 6 wickets',
          scores: 'KK 258/10 · CC 262/4',
        },
        {
          date: '08 May 2025',
          venue: 'Eden Gardens, Kolkata',
          winnerShort: 'NR',
          margin: 'No Result (rain)',
          scores: 'CC 148/3 (24.2 ov)',
        },
        {
          date: '22 Jan 2025',
          venue: 'DY Patil Stadium, Navi Mumbai',
          winnerShort: 'CC',
          margin: 'CC won by 37 runs',
          scores: 'CC 319/5 · KK 282/10',
        },
      ],
    },
    criticsWinProbability: {
      teamAPct: 56,
      teamBPct: 44,
      consensusNote:
        'Analysts narrowly favor Chennai Chargers due to superior new-ball seam threat and lower-order finishing depth under Kolkata lights.',
      critics: [
        {
          name: 'Vikramaditya Menon',
          role: 'Former National Captain',
          favoredTeamShort: 'CC',
          teamAPct: 58,
          teamBPct: 42,
          verdict:
            'Chennai’s top three rotate strike relentlessly against spin, neutralizing Kolkata’s biggest strength through overs 15 to 35.',
        },
        {
          name: 'KrikPulse WinModel',
          role: 'Predictive Analytics Engine',
          favoredTeamShort: 'CC',
          teamAPct: 57,
          teamBPct: 43,
          verdict:
            'Expected run-rate gap in the final 10 overs stands at +1.15 in Chennai’s favor when chasing with moderate dew.',
        },
        {
          name: 'Neha Chatterjee',
          role: 'Pitch & Venue Specialist',
          favoredTeamShort: 'KK',
          teamAPct: 48,
          teamBPct: 52,
          verdict:
            'If Kolkata bat first on a fresh hard strip and pass 310, their twin wrist-spinners become nearly unplayable in twilight.',
        },
        {
          name: 'Harshvardhan Rao',
          role: 'Broadcast Commentator',
          favoredTeamShort: 'CC',
          teamAPct: 61,
          teamBPct: 39,
          verdict:
            'Harshit Malhotra hitting the splice early could hand Chennai a decisive powerplay cushion before the dew arrives.',
        },
      ],
    },
    discussion: {
      hotTopics: [
        {
          id: 'odi-t1',
          title: 'Should the toss winner chase even with 294 avg first-innings?',
          tag: 'Toss Debate',
          summary:
            'Dew settled in sharply during the last two Eden Gardens fixtures, turning yorkers into low full-tosses after 8:30 PM.',
          initialVotes: 142,
        },
        {
          id: 'odi-t2',
          title: 'Can Kolkata’s extra wrist-spinner contain Siddharth Menon?',
          tag: 'Matchup',
          summary:
            'Menon strikes at 138 vs leg-spin in ODIs this year, putting pressure on KK’s middle-overs captaincy.',
          initialVotes: 98,
        },
        {
          id: 'odi-t3',
          title: 'Powerplay pace: three seamers or batting depth at No. 8?',
          tag: 'Team XI',
          summary:
            'Chennai must decide between an extra express quick and an all-rounder to cushion late-innings collapses.',
          initialVotes: 76,
        },
        {
          id: 'odi-t4',
          title: 'Is 320+ par under the upgraded Eden floodlights?',
          tag: 'Pitch',
          summary:
            'With true bounce and quick outfields, batters are clearing the straight boundary comfortably after settling in.',
          initialVotes: 64,
        },
      ],
      initialComments: [
        {
          id: 'odi-c1',
          author: 'Aakash Bose',
          handle: '@aakashbose',
          badge: 'Verified Fan',
          timeAgo: '18m ago',
          text: 'Whoever wins the toss bowls first without thinking twice. Eden dew at 9 PM makes defending anything under 315 brutal.',
          likes: 34,
        },
        {
          id: 'odi-c2',
          author: 'Priyanka Iyer',
          handle: '@priyankaiyer',
          timeAgo: '42m ago',
          text: 'Don’t sleep on KK’s top order at home. Ritwik Banerjee always raises his tempo in front of this crowd.',
          likes: 21,
        },
        {
          id: 'odi-c3',
          author: 'Surya Prakash',
          handle: '@suryaprakash',
          badge: 'Stats Nerd',
          timeAgo: '1h ago',
          text: 'CC have won 4 of the last 5 completed meetings because they concede 14 fewer dot balls in overs 11–40.',
          likes: 29,
        },
        {
          id: 'odi-c4',
          author: 'Tanvi Deshmukh',
          handle: '@tanvideshmukh',
          timeAgo: '2h ago',
          text: 'Calling a century from Rohan Iyer tomorrow — his cover drive on true bounce is pure box office.',
          likes: 16,
        },
        {
          id: 'odi-c5',
          author: 'Farhan Siddiqui',
          handle: '@farhansiddiqui',
          timeAgo: '3h ago',
          text: 'Expect fireworks in the death overs. Both bowling units have leaked 10+ an over in overs 45–50 recently.',
          likes: 12,
        },
      ],
    },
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
    overview: {
      summary:
        'A marquee pink-ball showdown lights up Ahmedabad with precious WTC 2025–27 final points up for grabs. Expect relentless twilight seam movement before spinners gradually enter the contest on Days 3 and 4.',
      pitchType: 'Extra lacquer seam zip in twilight, grips for spin late',
      paceRating: 5,
      spinRating: 3,
      avgFirstInningsScore: '248',
      chasingWinPct: 44,
      weather: '29°C day / 17°C night · Crisp skies, sharp twilight swing window',
      tossInsight:
        'Batting first to avoid facing a brand-new pink ball under lights on Day 1 remains the preferred template.',
      teamAProbableXI: [
        'Yashvardhan Singh',
        'Shreyas Kulkarni',
        'Aarav Mehta (c)',
        'Devansh Nair',
        'Prateek Joshi (wk)',
        'Kabir Deshpande',
        'Rohan Verma',
        'Arjun Nair',
        'Siddharth Sharma',
        'Harshdeep Gill',
        'Vivaan Patel',
      ],
      teamBProbableXI: [
        'Heinrich van Wyk',
        'Lukas Pretorius',
        'Willem Botha (c)',
        'Devon Coetzee',
        'Rohan Pillay (wk)',
        'Marco Jansen',
        'Keegan Naidoo',
        'Kagiso Mokoena',
        'Tristan Olivier',
        'Lungi Khumalo',
        'Anrich Steyn',
      ],
      playersToWatch: [
        {
          name: 'Arjun Nair',
          teamShort: 'IND',
          role: 'Lead Spinner',
          formNote: '18 wickets at 16.4 average in last 2 home Tests',
        },
        {
          name: 'Kagiso Mokoena',
          teamShort: 'SA',
          role: 'Express Fast Bowler',
          formNote: 'Clocks 146 km/h with lethal pink-ball wobble seam',
        },
        {
          name: 'Aarav Mehta',
          teamShort: 'IND',
          role: 'Captain & No. 3',
          formNote: 'Two hundreds in his last four twilight sessions',
        },
        {
          name: 'Willem Botha',
          teamShort: 'SA',
          role: 'Captain & Batter',
          formNote: 'Resilient 118* in South Africa’s last D/N Test',
        },
      ],
    },
    headToHead: {
      totalPlayed: 44,
      teamAWins: 16,
      teamBWins: 18,
      drawsOrNR: 10,
      highestTeamA: '643/6d',
      highestTeamB: '620/4d',
      lastFive: [
        {
          date: '11 Feb 2026',
          venue: 'Newlands, Cape Town',
          winnerShort: 'SA',
          margin: 'SA won by 5 wickets',
          scores: 'IND 228 & 241 · SA 256 & 214/5',
        },
        {
          date: '28 Jan 2026',
          venue: 'SuperSport Park, Centurion',
          winnerShort: 'IND',
          margin: 'IND won by 87 runs',
          scores: 'IND 312 & 264 · SA 239 & 250',
        },
        {
          date: '15 Nov 2025',
          venue: 'M. Chinnaswamy Stadium, Bengaluru',
          winnerShort: 'IND',
          margin: 'IND won by 10 wickets',
          scores: 'SA 194 & 208 · IND 366 & 39/0',
        },
        {
          date: '04 Mar 2025',
          venue: 'Narendra Modi Stadium, Ahmedabad',
          winnerShort: 'DRAW',
          margin: 'Match Drawn',
          scores: 'IND 412 & 188/4 · SA 341 & 164/3',
        },
        {
          date: '19 Dec 2024',
          venue: 'Wanderers, Johannesburg',
          winnerShort: 'SA',
          margin: 'SA won by 4 wickets',
          scores: 'IND 245 & 290 · SA 271 & 268/6',
        },
      ],
    },
    criticsWinProbability: {
      teamAPct: 54,
      teamBPct: 32,
      drawPct: 14,
      consensusNote:
        'India hold the home-condition edge through Arjun Nair’s control and lower-order runs, though South Africa’s tall seamers keep the twilight window very live.',
      critics: [
        {
          name: 'Rohan Deshmukh',
          role: 'Former Test Opener',
          favoredTeamShort: 'IND',
          teamAPct: 58,
          teamBPct: 28,
          drawPct: 14,
          verdict:
            'If India survive the final 90 minutes on Day 1 without losing four wickets, their batting depth should dictate every session after.',
        },
        {
          name: 'KrikPulse TestSim',
          role: 'Ball-by-Ball Test Model',
          favoredTeamShort: 'IND',
          teamAPct: 55,
          teamBPct: 31,
          drawPct: 14,
          verdict:
            'Twilight wickets per session surge by 42% with the pink ball in Ahmedabad, keeping draw odds modest at 14%.',
        },
        {
          name: 'Shaunak Verma',
          role: 'Pace Bowling Analyst',
          favoredTeamShort: 'SA',
          teamAPct: 44,
          teamBPct: 42,
          drawPct: 14,
          verdict:
            'South Africa bring taller release heights and harder lengths — if they get the second new ball under lights, they can run through anyone.',
        },
        {
          name: 'Claire Henderson',
          role: 'International Broadcast Analyst',
          favoredTeamShort: 'IND',
          teamAPct: 59,
          teamBPct: 27,
          drawPct: 14,
          verdict:
            'India’s fielding standards and reverse-swing skills tilt the balance once the pink ball softens past 35 overs.',
        },
      ],
    },
    discussion: {
      hotTopics: [
        {
          id: 'dn-t1',
          title: 'Two spinners or three specialist pacers for Ahmedabad?',
          tag: 'Selection',
          summary:
            'Extra grass under lights favors seam early, yet pink-ball history here still sees massive turn by Day 3.',
          initialVotes: 215,
        },
        {
          id: 'dn-t2',
          title: 'How critical is the twilight session declaration tactic?',
          tag: 'Strategy',
          summary:
            'Declaring 25 minutes before dinner breaks has trapped touring top orders repeatedly in Day-Night Tests.',
          initialVotes: 168,
        },
        {
          id: 'dn-t3',
          title: 'Can South Africa tame Arjun Nair on the back foot?',
          tag: 'Battle',
          summary:
            'Nair’s skidding arm ball claimed 11 LBW/bowled dismissals across his last two home pink-ball outings.',
          initialVotes: 129,
        },
        {
          id: 'dn-t4',
          title: 'Will this Test even reach Day 5?',
          tag: 'Prediction',
          summary:
            'With 14% draw probability and sharp evening movement, most pundits expect a result by late Day 4.',
          initialVotes: 94,
        },
      ],
      initialComments: [
        {
          id: 'dn-c1',
          author: 'Raghavendra K',
          handle: '@raghavendrak',
          badge: 'Test Purist',
          timeAgo: '12m ago',
          text: 'Pink-ball twilight cricket is the most electric 90 minutes in sport. First team to read length against the extra lacquer wins.',
          likes: 47,
        },
        {
          id: 'dn-c2',
          author: 'Nikhil Joshi',
          handle: '@nikhiljoshi',
          timeAgo: '35m ago',
          text: 'SA’s seam attack is no joke, but India’s bottom four always add 60–80 stubborn runs that break visitors mentally.',
          likes: 31,
        },
        {
          id: 'dn-c3',
          author: 'Elena Pretorius',
          handle: '@elenapretorius',
          timeAgo: '1h ago',
          text: 'If Botha and Mokoena win the key Day 1 dinner session, South Africa can pull off an upset in Ahmedabad.',
          likes: 26,
        },
        {
          id: 'dn-c4',
          author: 'Manish Kulkarni',
          handle: '@manishkulkarni',
          timeAgo: '2h ago',
          text: 'Three seamers + Arjun Nair + an all-round spinner gives India total coverage across daytime and night sessions.',
          likes: 19,
        },
        {
          id: 'dn-c5',
          author: 'Zoya Khan',
          handle: '@zoyakhan',
          timeAgo: '4h ago',
          text: 'Prediction: Test ends in the post-dinner session of Day 4 with India ahead by 5 wickets.',
          likes: 14,
        },
      ],
    },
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
    overview: {
      summary:
        'Big-hitting firepower takes center stage at M. Chinnaswamy as Bengaluru host UP in a pivotal WPL 2026 playoff race clash. Short boundaries reward aggressive powerplay batting while brave slow bowlers hold the key at the death.',
      pitchType: 'Flat batting deck, lightning outfield & short square ropes',
      paceRating: 4,
      spinRating: 2,
      avgFirstInningsScore: '176',
      chasingWinPct: 64,
      weather: '24°C · Pleasant evening breeze, light dew from 9:15 PM',
      tossInsight:
        'Chasing teams have won 64% of WPL night games at Chinnaswamy over the past two seasons.',
      teamAProbableXI: [
        'Smriti Rao (c)',
        'Nandini Verma',
        'Ellyse Carter',
        'Ritika Sharma',
        'Ishita Patel (wk)',
        'Pooja Menon',
        'Aditi Kulkarni',
        'Megha Reddy',
        'Sophie Turner',
        'Shreya Hegde',
        'Kavita Bhat',
      ],
      teamBProbableXI: [
        'Anjali Singh',
        'Grace Matthews (c)',
        'Neha Tiwari',
        'Tahlia Brooks',
        'Sana Sheikh (wk)',
        'Priya Rathore',
        'Diksha Yadav',
        'Sonal Chavan',
        'Roshni Gaikwad',
        'Lauren Pearce',
        'Nisha Rajput',
      ],
      playersToWatch: [
        {
          name: 'Smriti Rao',
          teamShort: 'BBW',
          role: 'Captain & Opener',
          formNote: '214 runs in 4 home outings at 152.8 SR',
        },
        {
          name: 'Grace Matthews',
          teamShort: 'UPW',
          role: 'All-Rounder',
          formNote: '148 runs & 7 wickets across the last 4 matches',
        },
        {
          name: 'Ellyse Carter',
          teamShort: 'BBW',
          role: 'Pace All-Rounder',
          formNote: 'Strikes every 13 balls in middle-overs spells',
        },
      ],
    },
    headToHead: {
      totalPlayed: 11,
      teamAWins: 6,
      teamBWins: 4,
      drawsOrNR: 1,
      highestTeamA: '196/4',
      highestTeamB: '188/6',
      lastFive: [
        {
          date: '16 Dec 2026',
          venue: 'BRSABV Ekana Stadium, Lucknow',
          winnerShort: 'BBW',
          margin: 'BBW won by 14 runs',
          scores: 'BBW 181/5 · UPW 167/8',
        },
        {
          date: '03 Mar 2026',
          venue: 'M. Chinnaswamy Stadium, Bengaluru',
          winnerShort: 'UPW',
          margin: 'UPW won by 3 wickets',
          scores: 'BBW 174/6 · UPW 178/7',
        },
        {
          date: '19 Feb 2026',
          venue: 'M. Chinnaswamy Stadium, Bengaluru',
          winnerShort: 'BBW',
          margin: 'BBW won by 6 wickets',
          scores: 'UPW 159/8 · BBW 163/4',
        },
        {
          date: '11 Mar 2025',
          venue: 'Brabourne Stadium, Mumbai',
          winnerShort: 'NR',
          margin: 'No Result (rain)',
          scores: 'UPW 72/2 (9.1 ov)',
        },
        {
          date: '26 Feb 2025',
          venue: 'BRSABV Ekana Stadium, Lucknow',
          winnerShort: 'UPW',
          margin: 'UPW won by 11 runs',
          scores: 'UPW 188/6 · BBW 177/7',
        },
      ],
    },
    criticsWinProbability: {
      teamAPct: 58,
      teamBPct: 42,
      consensusNote:
        'Bengaluru hold a strong Chinnaswamy edge thanks to powerplay boundary percentage, though UP’s all-rounders keep any chase within reach.',
      critics: [
        {
          name: 'Meera Nair',
          role: 'Former Women’s Captain',
          favoredTeamShort: 'BBW',
          teamAPct: 60,
          teamBPct: 40,
          verdict:
            'Smriti Rao and Ellyse Carter know every angle of Chinnaswamy. If they bat through over 10, 195 is easily on.',
        },
        {
          name: 'KrikPulse W-T20 Index',
          role: 'T20 Boundary Analytics',
          favoredTeamShort: 'BBW',
          teamAPct: 62,
          teamBPct: 38,
          verdict:
            'BBW lead the league in powerplay boundary rate (26.4%) while UP concede 8.9 RPO in overs 1–6.',
        },
        {
          name: 'Divya Subramanian',
          role: 'WPL Tactical Analyst',
          favoredTeamShort: 'UPW',
          teamAPct: 48,
          teamBPct: 52,
          verdict:
            'UP’s flexible left-right batting order and slower-ball cutters could steal this if they chase under moderate dew.',
        },
        {
          name: 'Sanjay Patwardhan',
          role: 'Lead Broadcast Commentator',
          favoredTeamShort: 'BBW',
          teamAPct: 62,
          teamBPct: 38,
          verdict:
            'The Bengaluru home crowd lifts BBW’s fielding intensity — expect two decisive direct-hit moments tomorrow.',
        },
      ],
    },
    discussion: {
      hotTopics: [
        {
          id: 'wt20-t1',
          title: 'What is a safe defending score at Chinnaswamy in 2026?',
          tag: 'Pitch',
          summary:
            'Anything under 185 has been chased with at least an over to spare in recent evening fixtures.',
          initialVotes: 118,
        },
        {
          id: 'wt20-t2',
          title: 'Should UP promote Grace Matthews to open the batting?',
          tag: 'Lineup',
          summary:
            'Matthews averages 41 at 158 SR when facing powerplay pace compared to 124 SR in the middle overs.',
          initialVotes: 91,
        },
        {
          id: 'wt20-t3',
          title: 'Wide yorkers vs hard lengths at the death for BBW',
          tag: 'Bowling',
          summary:
            'Sophie Turner’s wide slower balls have been Bengaluru’s best defense against straight-line six hitters.',
          initialVotes: 57,
        },
      ],
      initialComments: [
        {
          id: 'wt20-c1',
          author: 'Aishwarya Rao',
          handle: '@aishwaryarao',
          badge: 'Blazers Fan',
          timeAgo: '24m ago',
          text: 'Chinnaswamy under lights with Smriti and Ellyse firing — feels like another 190+ thriller coming up!',
          likes: 28,
        },
        {
          id: 'wt20-c2',
          author: 'Prashant Dubey',
          handle: '@prashantdubey',
          timeAgo: '55m ago',
          text: 'UPW have been clutch in close chases all season. Don’t write them off even if the required rate hits 11.',
          likes: 17,
        },
        {
          id: 'wt20-c3',
          author: 'Komal Sharma',
          handle: '@komalsharma',
          timeAgo: '1h ago',
          text: 'Shreya Hegde bowling overs 16 and 18 calmly will decide whether Bengaluru stay in the top two.',
          likes: 15,
        },
        {
          id: 'wt20-c4',
          author: 'Ritu Verma',
          handle: '@rituverma',
          timeAgo: '3h ago',
          text: 'Toss winner definitely bowls first. Chasing 180 here looks calmer than defending 195.',
          likes: 11,
        },
      ],
    },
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
    overview: {
      summary:
        'A rare four-day red-ball classic brings India W and Australia W to Navi Mumbai for a stern examination of patience, spin craft, and seam discipline. With fresh mornings and wearing afternoon tracks, first-innings leads will prove priceless.',
      pitchType: 'Good carry early, widening spin turn from Day 2 evening',
      paceRating: 3,
      spinRating: 5,
      avgFirstInningsScore: '312',
      chasingWinPct: 48,
      weather: '31°C · Humid coastal mornings, sea breeze assists late swing',
      tossInsight:
        'Teams winning the toss prefer batting first on Day 1 before footmarks open for fourth-innings spin.',
      teamAProbableXI: [
        'Kavya Rao',
        'Shreya Deshpande',
        'Meenakshi Iyer (c)',
        'Sonia Kulkarni',
        'Nidhi Verma',
        'Tanisha Patel (wk)',
        'Pooja Menon',
        'Roshni Gaikwad',
        'Ananya Nair',
        'Divya Hegde',
        'Kritika Joshi',
      ],
      teamBProbableXI: [
        'Sophie McLaren',
        'Grace Perry',
        'Meg Harris (c)',
        'Chloe Thornton',
        'Alyssa Wade (wk)',
        'Hannah Bennett',
        'Tahlia Brooks',
        'Ashleigh Shaw',
        'Molly King',
        'Georgia Ware',
        'Megan Wells',
      ],
      playersToWatch: [
        {
          name: 'Kavya Rao',
          teamShort: 'INDW',
          role: 'Opening Batter',
          formNote: '92 in her latest international outing · rock-solid defense',
        },
        {
          name: 'Ananya Nair',
          teamShort: 'INDW',
          role: 'Off-Spinner',
          formNote: '12 wickets in last 2 multi-day matches in Mumbai',
        },
        {
          name: 'Grace Perry',
          teamShort: 'AUSW',
          role: 'Star All-Rounder',
          formNote: 'Test average of 61.2 with bat and 2.4 economy with ball',
        },
      ],
    },
    headToHead: {
      totalPlayed: 12,
      teamAWins: 2,
      teamBWins: 4,
      drawsOrNR: 6,
      highestTeamA: '467',
      highestTeamB: '525',
      lastFive: [
        {
          date: '21 Dec 2025',
          venue: 'Wankhede Stadium, Mumbai',
          winnerShort: 'INDW',
          margin: 'INDW won by 8 wickets',
          scores: 'AUSW 219 & 261 · INDW 406 & 75/2',
        },
        {
          date: '30 Sep 2024',
          venue: 'Metricon Stadium, Gold Coast',
          winnerShort: 'DRAW',
          margin: 'Match Drawn',
          scores: 'INDW 377/8d & 135/3d · AUSW 241/9d & 36/2',
        },
        {
          date: '14 Oct 2022',
          venue: 'Junction Oval, Melbourne',
          winnerShort: 'AUSW',
          margin: 'AUSW won by 6 wickets',
          scores: 'INDW 234 & 248 · AUSW 310 & 174/4',
        },
        {
          date: '06 Mar 2021',
          venue: 'DY Patil Stadium, Navi Mumbai',
          winnerShort: 'DRAW',
          margin: 'Match Drawn',
          scores: 'INDW 318 & 192/4 · AUSW 344 & 151/2',
        },
        {
          date: '19 Nov 2019',
          venue: 'Sydney Cricket Ground, Sydney',
          winnerShort: 'AUSW',
          margin: 'AUSW won by 92 runs',
          scores: 'AUSW 329 & 214/6d · INDW 260 & 191',
        },
      ],
    },
    criticsWinProbability: {
      teamAPct: 36,
      teamBPct: 42,
      drawPct: 22,
      consensusNote:
        'Australia W start as slight red-ball favorites on overall Test depth, though spinning Navi Mumbai surfaces keep India W — and a classic draw — firmly in play.',
      critics: [
        {
          name: 'Anjali Kulkarni',
          role: 'Former Test All-Rounder',
          favoredTeamShort: 'INDW',
          teamAPct: 44,
          teamBPct: 34,
          drawPct: 22,
          verdict:
            'India W proved at Wankhede they can out-bowl anyone on home turners. Ananya Nair will relish Day 3 bounce here.',
        },
        {
          name: 'KrikPulse Red-Ball Model',
          role: 'Historical Format Engine',
          favoredTeamShort: 'AUSW',
          teamAPct: 32,
          teamBPct: 48,
          drawPct: 20,
          verdict:
            'Four-day Tests between evenly matched lineups show a 20–24% draw window unless first-innings collapses strike early.',
        },
        {
          name: 'Hannah Reid',
          role: 'Visiting Tour Correspondent',
          favoredTeamShort: 'AUSW',
          teamAPct: 28,
          teamBPct: 50,
          drawPct: 22,
          verdict:
            'Grace Perry batting at four anchors Australia’s lower half and gives them the tactical flexibility to push for 20 wickets.',
        },
        {
          name: 'Devika Menon',
          role: 'Spin Bowling Specialist',
          favoredTeamShort: 'INDW',
          teamAPct: 40,
          teamBPct: 36,
          drawPct: 24,
          verdict:
            'A four-day schedule rewards teams willing to declare aggressively on Day 2 evening to buy extra overs under coastal drift.',
        },
      ],
    },
    discussion: {
      hotTopics: [
        {
          id: 'wt-t1',
          title: 'Should Women’s Tests move permanently to five days?',
          tag: 'Format',
          summary:
            'Half of the last 12 India W vs Australia W Tests have ended in draws due to compressed four-day schedules.',
          initialVotes: 184,
        },
        {
          id: 'wt-t2',
          title: 'Can Kavya Rao blunt the new ball on a humid morning?',
          tag: 'Opening',
          summary:
            'Seeing off the first 20 overs with soft hands sets up India’s middle-order sweep specialists against off-spin.',
          initialVotes: 109,
        },
        {
          id: 'wt-t3',
          title: 'Three spinners vs extra seam backup at DY Patil',
          tag: 'XI Call',
          summary:
            'Coastal sea breezes help swing bowlers late, making the 11th spot a fascinating tactical choice for both captains.',
          initialVotes: 88,
        },
        {
          id: 'wt-t4',
          title: 'Grace Perry vs Ananya Nair — defining rivalry of the Test?',
          tag: 'Matchup',
          summary:
            'Their patient duels across 12+ overs last summer captivated fans and shaped the entire series tempo.',
          initialVotes: 72,
        },
      ],
      initialComments: [
        {
          id: 'wt-c1',
          author: 'Siddhi Kulkarni',
          handle: '@siddhikulkarni',
          badge: 'Red-Ball Fan',
          timeAgo: '31m ago',
          text: 'Give these two teams five full days! The quality of red-ball skill deserves a guaranteed result window.',
          likes: 39,
        },
        {
          id: 'wt-c2',
          author: 'Lachlan Reid',
          handle: '@lachlanreid',
          timeAgo: '1h ago',
          text: 'Australia’s batting down to No. 8 travels well, but surviving Ananya Nair on Day 3 afternoon is the ultimate test.',
          likes: 22,
        },
        {
          id: 'wt-c3',
          author: 'Shruti Nair',
          handle: '@shrutinair',
          timeAgo: '2h ago',
          text: 'India W’s historic win at Wankhede changed everything mentally — expect them to attack early with spin.',
          likes: 27,
        },
        {
          id: 'wt-c4',
          author: 'Gaurav Bhatia',
          handle: '@gauravbhatia',
          timeAgo: '3h ago',
          text: 'Hoping for a 350+ first innings from either side so the final day sets up a nail-biting chase.',
          likes: 14,
        },
        {
          id: 'wt-c5',
          author: 'Nandini Rao',
          handle: '@nandinirao',
          timeAgo: '5h ago',
          text: 'Kavya Rao has the temperament built for Test cricket. Huge century loading at DY Patil.',
          likes: 18,
        },
      ],
    },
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
