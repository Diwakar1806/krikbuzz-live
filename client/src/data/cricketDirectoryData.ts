import type { MatchCategory } from '../types/cricket';
import type { FormResult } from './cricketHubData';

export type PlayerRole = 'Batter' | 'Bowler' | 'All-Rounder' | 'Wicketkeeper';

export interface DirectoryPlayer {
  id: string;
  name: string;
  shortRole: PlayerRole;
  team: string;
  teamShort: string;
  category: MatchCategory;
  battingStyle: string;
  bowlingStyle: string;
  matches: number;
  runs: number;
  average: number;
  strikeRate: number;
  hundreds: number;
  fifties: number;
  wickets: number;
  economy: number;
  bestBowling: string;
  sixes: number;
  fours: number;
}

export interface DirectoryTeam {
  id: string;
  name: string;
  shortName: string;
  color: string;
  category: MatchCategory;
  captain: string;
  coach: string;
  homeGround: string;
  formatTags: string[];
  ranking: number;
  winPct: number;
  recentForm: FormResult[];
  liveMatchId?: string;
  keyPlayers: string[];
}

export type StatCategory =
  | 'runs'
  | 'wickets'
  | 'strikeRate'
  | 'economy'
  | 'sixes';

export const DIRECTORY_PLAYERS: readonly DirectoryPlayer[] = [
  // Men's — Mumbai Mavericks (MM)
  {
    id: 'mm-aarav-kulkarni',
    name: 'Aarav Kulkarni',
    shortRole: 'Batter',
    team: 'Mumbai Mavericks',
    teamShort: 'MM',
    category: 'men',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm off break',
    matches: 84,
    runs: 3412,
    average: 44.3,
    strikeRate: 146.8,
    hundreds: 4,
    fifties: 26,
    wickets: 2,
    economy: 8.6,
    bestBowling: '1/14',
    sixes: 128,
    fours: 318,
  },
  {
    id: 'mm-rohan-sawant',
    name: 'Rohan Sawant',
    shortRole: 'Wicketkeeper',
    team: 'Mumbai Mavericks',
    teamShort: 'MM',
    category: 'men',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Does not bowl',
    matches: 72,
    runs: 2298,
    average: 36.5,
    strikeRate: 152.4,
    hundreds: 2,
    fifties: 15,
    wickets: 0,
    economy: 0,
    bestBowling: '—',
    sixes: 109,
    fours: 214,
  },
  {
    id: 'mm-arjun-verma',
    name: 'Arjun Verma',
    shortRole: 'Bowler',
    team: 'Mumbai Mavericks',
    teamShort: 'MM',
    category: 'men',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast',
    matches: 68,
    runs: 142,
    average: 11.8,
    strikeRate: 118.3,
    hundreds: 0,
    fifties: 0,
    wickets: 104,
    economy: 6.72,
    bestBowling: '5/18',
    sixes: 6,
    fours: 11,
  },

  // Men's — Chennai Chargers (CC)
  {
    id: 'cc-karthik-subramanian',
    name: 'Karthik Subramanian',
    shortRole: 'Batter',
    team: 'Chennai Chargers',
    teamShort: 'CC',
    category: 'men',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm medium',
    matches: 91,
    runs: 3684,
    average: 46.1,
    strikeRate: 141.2,
    hundreds: 5,
    fifties: 29,
    wickets: 5,
    economy: 8.15,
    bestBowling: '2/22',
    sixes: 119,
    fours: 342,
  },
  {
    id: 'cc-surya-prakash',
    name: 'Surya Prakash',
    shortRole: 'All-Rounder',
    team: 'Chennai Chargers',
    teamShort: 'CC',
    category: 'men',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Slow left-arm orthodox',
    matches: 79,
    runs: 1842,
    average: 31.8,
    strikeRate: 158.9,
    hundreds: 1,
    fifties: 11,
    wickets: 72,
    economy: 7.14,
    bestBowling: '4/19',
    sixes: 96,
    fours: 154,
  },
  {
    id: 'cc-santhosh-kumar',
    name: 'Santhosh Kumar',
    shortRole: 'Bowler',
    team: 'Chennai Chargers',
    teamShort: 'CC',
    category: 'men',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm leg break',
    matches: 64,
    runs: 188,
    average: 13.4,
    strikeRate: 109.2,
    hundreds: 0,
    fifties: 0,
    wickets: 92,
    economy: 7.05,
    bestBowling: '4/16',
    sixes: 7,
    fours: 18,
  },

  // Men's — Delhi Dynamos (DD)
  {
    id: 'dd-reyansh-kapoor',
    name: 'Reyansh Kapoor',
    shortRole: 'Batter',
    team: 'Delhi Dynamos',
    teamShort: 'DD',
    category: 'men',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Does not bowl',
    matches: 58,
    runs: 2640,
    average: 48.9,
    strikeRate: 139.6,
    hundreds: 6,
    fifties: 18,
    wickets: 0,
    economy: 0,
    bestBowling: '—',
    sixes: 74,
    fours: 268,
  },
  {
    id: 'dd-gaurav-tomar',
    name: 'Gaurav Tomar',
    shortRole: 'Bowler',
    team: 'Delhi Dynamos',
    teamShort: 'DD',
    category: 'men',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast-medium',
    matches: 51,
    runs: 210,
    average: 14.0,
    strikeRate: 121.4,
    hundreds: 0,
    fifties: 0,
    wickets: 81,
    economy: 7.38,
    bestBowling: '5/29',
    sixes: 11,
    fours: 19,
  },

  // Men's — Bengaluru Blazers (BB)
  {
    id: 'bb-prateek-gowda',
    name: 'Prateek Gowda',
    shortRole: 'All-Rounder',
    team: 'Bengaluru Blazers',
    teamShort: 'BB',
    category: 'men',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm medium-fast',
    matches: 66,
    runs: 2115,
    average: 35.8,
    strikeRate: 161.2,
    hundreds: 2,
    fifties: 14,
    wickets: 58,
    economy: 7.94,
    bestBowling: '3/24',
    sixes: 134,
    fours: 176,
  },
  {
    id: 'bb-harish-kamath',
    name: 'Harish Kamath',
    shortRole: 'Bowler',
    team: 'Bengaluru Blazers',
    teamShort: 'BB',
    category: 'men',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Left-arm fast',
    matches: 49,
    runs: 98,
    average: 9.8,
    strikeRate: 102.0,
    hundreds: 0,
    fifties: 0,
    wickets: 76,
    economy: 7.51,
    bestBowling: '4/21',
    sixes: 4,
    fours: 9,
  },

  // Men's — Kolkata Kings (KK)
  {
    id: 'kk-sourav-banerjee',
    name: 'Sourav Banerjee',
    shortRole: 'Batter',
    team: 'Kolkata Kings',
    teamShort: 'KK',
    category: 'men',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm medium',
    matches: 74,
    runs: 3120,
    average: 43.3,
    strikeRate: 143.5,
    hundreds: 4,
    fifties: 23,
    wickets: 12,
    economy: 7.82,
    bestBowling: '2/18',
    sixes: 112,
    fours: 294,
  },

  // Men's — Hyderabad Hawks (HH)
  {
    id: 'hh-sai-krishna',
    name: 'Sai Krishna',
    shortRole: 'All-Rounder',
    team: 'Hyderabad Hawks',
    teamShort: 'HH',
    category: 'men',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm off break',
    matches: 62,
    runs: 1945,
    average: 34.1,
    strikeRate: 154.6,
    hundreds: 1,
    fifties: 13,
    wickets: 64,
    economy: 7.26,
    bestBowling: '4/25',
    sixes: 92,
    fours: 168,
  },

  // Women's — Mumbai Mavericks W (MMW)
  {
    id: 'mmw-ananya-deshpande',
    name: 'Ananya Deshpande',
    shortRole: 'Batter',
    team: 'Mumbai Mavericks W',
    teamShort: 'MMW',
    category: 'women',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Does not bowl',
    matches: 61,
    runs: 2540,
    average: 46.2,
    strikeRate: 142.9,
    hundreds: 3,
    fifties: 21,
    wickets: 0,
    economy: 0,
    bestBowling: '—',
    sixes: 88,
    fours: 248,
  },
  {
    id: 'mmw-meera-kulkarni',
    name: 'Meera Kulkarni',
    shortRole: 'All-Rounder',
    team: 'Mumbai Mavericks W',
    teamShort: 'MMW',
    category: 'women',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Slow left-arm orthodox',
    matches: 58,
    runs: 1485,
    average: 33.8,
    strikeRate: 138.4,
    hundreds: 0,
    fifties: 11,
    wickets: 74,
    economy: 6.18,
    bestBowling: '4/14',
    sixes: 49,
    fours: 142,
  },
  {
    id: 'mmw-ishita-verma',
    name: 'Ishita Verma',
    shortRole: 'Bowler',
    team: 'Mumbai Mavericks W',
    teamShort: 'MMW',
    category: 'women',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm fast',
    matches: 52,
    runs: 118,
    average: 11.8,
    strikeRate: 96.4,
    hundreds: 0,
    fifties: 0,
    wickets: 82,
    economy: 6.04,
    bestBowling: '5/15',
    sixes: 3,
    fours: 12,
  },
  {
    id: 'mmw-kavya-sawant',
    name: 'Kavya Sawant',
    shortRole: 'Wicketkeeper',
    team: 'Mumbai Mavericks W',
    teamShort: 'MMW',
    category: 'women',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Does not bowl',
    matches: 49,
    runs: 1592,
    average: 37.9,
    strikeRate: 149.1,
    hundreds: 1,
    fifties: 12,
    wickets: 0,
    economy: 0,
    bestBowling: '—',
    sixes: 62,
    fours: 158,
  },

  // Women's — Bengaluru Blazers W (BBW)
  {
    id: 'bbw-saanvi-gowda',
    name: 'Saanvi Gowda',
    shortRole: 'Batter',
    team: 'Bengaluru Blazers W',
    teamShort: 'BBW',
    category: 'women',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm off break',
    matches: 55,
    runs: 2218,
    average: 43.5,
    strikeRate: 136.7,
    hundreds: 2,
    fifties: 18,
    wickets: 6,
    economy: 6.85,
    bestBowling: '2/19',
    sixes: 71,
    fours: 224,
  },
  {
    id: 'bbw-aarohi-hegde',
    name: 'Aarohi Hegde',
    shortRole: 'All-Rounder',
    team: 'Bengaluru Blazers W',
    teamShort: 'BBW',
    category: 'women',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm leg break',
    matches: 53,
    runs: 1310,
    average: 29.8,
    strikeRate: 144.6,
    hundreds: 0,
    fifties: 9,
    wickets: 68,
    economy: 6.32,
    bestBowling: '4/18',
    sixes: 58,
    fours: 112,
  },
  {
    id: 'bbw-pooja-reddy',
    name: 'Pooja Reddy',
    shortRole: 'Bowler',
    team: 'Bengaluru Blazers W',
    teamShort: 'BBW',
    category: 'women',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm medium-fast',
    matches: 47,
    runs: 144,
    average: 12.0,
    strikeRate: 104.2,
    hundreds: 0,
    fifties: 0,
    wickets: 69,
    economy: 6.48,
    bestBowling: '4/22',
    sixes: 5,
    fours: 14,
  },

  // Women's — Delhi Warriors W (DDW)
  {
    id: 'ddw-nisha-sharma',
    name: 'Nisha Sharma',
    shortRole: 'Batter',
    team: 'Delhi Warriors W',
    teamShort: 'DDW',
    category: 'women',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Does not bowl',
    matches: 50,
    runs: 1984,
    average: 41.3,
    strikeRate: 155.4,
    hundreds: 2,
    fifties: 15,
    wickets: 0,
    economy: 0,
    bestBowling: '—',
    sixes: 94,
    fours: 186,
  },
  {
    id: 'ddw-ritu-saxena',
    name: 'Ritu Saxena',
    shortRole: 'Wicketkeeper',
    team: 'Delhi Warriors W',
    teamShort: 'DDW',
    category: 'women',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Does not bowl',
    matches: 44,
    runs: 1295,
    average: 33.2,
    strikeRate: 134.8,
    hundreds: 0,
    fifties: 8,
    wickets: 0,
    economy: 0,
    bestBowling: '—',
    sixes: 36,
    fours: 131,
  },

  // Women's — UP Warriors W (UPW)
  {
    id: 'upw-kiran-mishra',
    name: 'Kiran Mishra',
    shortRole: 'All-Rounder',
    team: 'UP Warriors W',
    teamShort: 'UPW',
    category: 'women',
    battingStyle: 'Left-hand bat',
    bowlingStyle: 'Right-arm off break',
    matches: 54,
    runs: 1528,
    average: 34.0,
    strikeRate: 139.2,
    hundreds: 1,
    fifties: 10,
    wickets: 61,
    economy: 6.41,
    bestBowling: '3/17',
    sixes: 52,
    fours: 146,
  },
  {
    id: 'upw-snehal-tiwari',
    name: 'Snehal Tiwari',
    shortRole: 'Bowler',
    team: 'UP Warriors W',
    teamShort: 'UPW',
    category: 'women',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Left-arm orthodox',
    matches: 46,
    runs: 92,
    average: 10.2,
    strikeRate: 88.5,
    hundreds: 0,
    fifties: 0,
    wickets: 71,
    economy: 5.92,
    bestBowling: '4/11',
    sixes: 2,
    fours: 8,
  },
  {
    id: 'upw-tanya-bose',
    name: 'Tanya Bose',
    shortRole: 'Batter',
    team: 'UP Warriors W',
    teamShort: 'UPW',
    category: 'women',
    battingStyle: 'Right-hand bat',
    bowlingStyle: 'Right-arm medium',
    matches: 42,
    runs: 1412,
    average: 38.2,
    strikeRate: 147.3,
    hundreds: 1,
    fifties: 11,
    wickets: 9,
    economy: 7.12,
    bestBowling: '2/21',
    sixes: 64,
    fours: 130,
  },
];

export const DIRECTORY_TEAMS: readonly DirectoryTeam[] = [
  {
    id: 'team-mm',
    name: 'Mumbai Mavericks',
    shortName: 'MM',
    color: 'from-neon-sky to-blue-600',
    category: 'men',
    captain: 'Aarav Kulkarni',
    coach: 'Vikram Rathore',
    homeGround: 'Wankhede Stadium, Mumbai',
    formatTags: ['T20', 'White Ball', 'KPL'],
    ranking: 1,
    winPct: 74,
    recentForm: ['W', 'W', 'L', 'W', 'W'],
    liveMatchId: 'demo',
    keyPlayers: ['Aarav Kulkarni', 'Rohan Sawant', 'Arjun Verma', 'Kabir Deshmukh'],
  },
  {
    id: 'team-cc',
    name: 'Chennai Chargers',
    shortName: 'CC',
    color: 'from-neon-amber to-orange-500',
    category: 'men',
    captain: 'Karthik Subramanian',
    coach: 'Suresh Narayanan',
    homeGround: 'M. A. Chidambaram Stadium, Chennai',
    formatTags: ['T20', 'White Ball', 'KPL'],
    ranking: 2,
    winPct: 68,
    recentForm: ['W', 'L', 'W', 'W', 'W'],
    liveMatchId: 'demo',
    keyPlayers: ['Karthik Subramanian', 'Surya Prakash', 'Santhosh Kumar', 'Raghav Menon'],
  },
  {
    id: 'team-dd',
    name: 'Delhi Dynamos',
    shortName: 'DD',
    color: 'from-red-500 to-rose-700',
    category: 'men',
    captain: 'Reyansh Kapoor',
    coach: 'Rajesh Malhotra',
    homeGround: 'Arun Jaitley Stadium, Delhi',
    formatTags: ['Test', 'Red Ball', 'T20'],
    ranking: 3,
    winPct: 58,
    recentForm: ['W', 'NR', 'L', 'W', 'L'],
    liveMatchId: 'test-red',
    keyPlayers: ['Reyansh Kapoor', 'Aditya Bansal', 'Gaurav Tomar', 'Kunal Grover'],
  },
  {
    id: 'team-bb',
    name: 'Bengaluru Blazers',
    shortName: 'BB',
    color: 'from-violet-500 to-indigo-600',
    category: 'men',
    captain: 'Prateek Gowda',
    coach: 'Prakash Rao',
    homeGround: 'M. Chinnaswamy Stadium, Bengaluru',
    formatTags: ['Test', 'Red Ball', 'T20'],
    ranking: 4,
    winPct: 55,
    recentForm: ['L', 'W', 'W', 'L', 'W'],
    liveMatchId: 'test-red',
    keyPlayers: ['Prateek Gowda', 'Rohan Hegde', 'Harish Kamath', 'Nikhil Shetty'],
  },
  {
    id: 'team-kk',
    name: 'Kolkata Kings',
    shortName: 'KK',
    color: 'from-purple-500 to-fuchsia-600',
    category: 'men',
    captain: 'Sourav Banerjee',
    coach: 'Dipak Chatterjee',
    homeGround: 'Eden Gardens, Kolkata',
    formatTags: ['Day-Night Test', 'Pink Ball', 'T20'],
    ranking: 5,
    winPct: 62,
    recentForm: ['W', 'W', 'W', 'L', 'W'],
    liveMatchId: 'dn-test-pink',
    keyPlayers: ['Sourav Banerjee', 'Ankit Chatterjee', 'Ritam Mukherjee', 'Suman Mondal'],
  },
  {
    id: 'team-hh',
    name: 'Hyderabad Hawks',
    shortName: 'HH',
    color: 'from-orange-400 to-amber-600',
    category: 'men',
    captain: 'Sai Krishna',
    coach: 'Mohan Reddy',
    homeGround: 'Rajiv Gandhi Stadium, Hyderabad',
    formatTags: ['Day-Night Test', 'Pink Ball', 'T20'],
    ranking: 6,
    winPct: 49,
    recentForm: ['W', 'L', 'W', 'W', 'L'],
    liveMatchId: 'dn-test-pink',
    keyPlayers: ['Sai Krishna', 'Vamsi Reddy', 'Naveen Naidu', 'Pramod Sharma'],
  },
  {
    id: 'team-mmw',
    name: 'Mumbai Mavericks W',
    shortName: 'MMW',
    color: 'from-sky-400 to-cyan-600',
    category: 'women',
    captain: 'Ananya Deshpande',
    coach: 'Shweta Kulkarni',
    homeGround: 'Brabourne Stadium, Mumbai',
    formatTags: ['T20', 'White Ball', 'WPL'],
    ranking: 1,
    winPct: 75,
    recentForm: ['W', 'W', 'L', 'W', 'W'],
    liveMatchId: 'womens-t20',
    keyPlayers: ['Ananya Deshpande', 'Meera Kulkarni', 'Kavya Sawant', 'Ishita Verma'],
  },
  {
    id: 'team-bbw',
    name: 'Bengaluru Blazers W',
    shortName: 'BBW',
    color: 'from-fuchsia-500 to-violet-600',
    category: 'women',
    captain: 'Saanvi Gowda',
    coach: 'Rekha Shetty',
    homeGround: 'M. Chinnaswamy Stadium, Bengaluru',
    formatTags: ['T20', 'White Ball', 'WPL'],
    ranking: 2,
    winPct: 66,
    recentForm: ['W', 'NR', 'W', 'L', 'W'],
    liveMatchId: 'womens-t20',
    keyPlayers: ['Saanvi Gowda', 'Aarohi Hegde', 'Navya Shetty', 'Pooja Reddy'],
  },
  {
    id: 'team-ddw',
    name: 'Delhi Warriors W',
    shortName: 'DDW',
    color: 'from-rose-500 to-red-600',
    category: 'women',
    captain: 'Nisha Sharma',
    coach: 'Anjali Menon',
    homeGround: 'Arun Jaitley Stadium, Delhi',
    formatTags: ['T20', 'White Ball', 'WPL'],
    ranking: 3,
    winPct: 54,
    recentForm: ['L', 'W', 'W', 'L', 'L'],
    keyPlayers: ['Nisha Sharma', 'Ritu Saxena'],
  },
  {
    id: 'team-upw',
    name: 'UP Warriors W',
    shortName: 'UPW',
    color: 'from-amber-400 to-purple-600',
    category: 'women',
    captain: 'Kiran Mishra',
    coach: 'Sunita Verma',
    homeGround: 'Ekana Stadium, Lucknow',
    formatTags: ['T20', 'White Ball', 'WPL'],
    ranking: 4,
    winPct: 46,
    recentForm: ['NR', 'L', 'W', 'L', 'W'],
    keyPlayers: ['Kiran Mishra', 'Snehal Tiwari', 'Tanya Bose'],
  },
];

export interface StatLeaderRow {
  rank: number;
  player: DirectoryPlayer;
  primaryValue: string;
  secondaryValue: string;
}

/** Derive leaderboard rows directly from DIRECTORY_PLAYERS so stats never drift across pages. */
export function computeStatLeaders(
  category: StatCategory,
  gender: 'all' | MatchCategory,
  limit = 10
): StatLeaderRow[] {
  const pool =
    gender === 'all'
      ? [...DIRECTORY_PLAYERS]
      : DIRECTORY_PLAYERS.filter((p) => p.category === gender);

  if (category === 'runs') {
    return pool
      .sort((a, b) => b.runs - a.runs || b.average - a.average)
      .slice(0, limit)
      .map((player, idx) => ({
        rank: idx + 1,
        player,
        primaryValue: player.runs.toLocaleString('en-IN'),
        secondaryValue: `Avg ${player.average.toFixed(1)}`,
      }));
  }

  if (category === 'wickets') {
    return pool
      .filter((p) => p.wickets > 0)
      .sort((a, b) => b.wickets - a.wickets || a.economy - b.economy)
      .slice(0, limit)
      .map((player, idx) => ({
        rank: idx + 1,
        player,
        primaryValue: String(player.wickets),
        secondaryValue: `Best ${player.bestBowling}`,
      }));
  }

  if (category === 'strikeRate') {
    return pool
      .filter((p) => p.runs >= 1000)
      .sort((a, b) => b.strikeRate - a.strikeRate || b.runs - a.runs)
      .slice(0, limit)
      .map((player, idx) => ({
        rank: idx + 1,
        player,
        primaryValue: player.strikeRate.toFixed(1),
        secondaryValue: `${player.runs.toLocaleString('en-IN')} runs`,
      }));
  }

  if (category === 'economy') {
    return pool
      .filter((p) => p.wickets >= 30 && p.economy > 0)
      .sort((a, b) => a.economy - b.economy || b.wickets - a.wickets)
      .slice(0, limit)
      .map((player, idx) => ({
        rank: idx + 1,
        player,
        primaryValue: player.economy.toFixed(2),
        secondaryValue: `${player.wickets} wkts`,
      }));
  }

  return pool
    .sort((a, b) => b.sixes - a.sixes || b.fours - a.fours)
    .slice(0, limit)
    .map((player, idx) => ({
      rank: idx + 1,
      player,
      primaryValue: String(player.sixes),
      secondaryValue: `${player.fours} fours`,
    }));
}
