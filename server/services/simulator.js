import Match from '../models/Match.js';
import Ball from '../models/Ball.js';
import {
  formatOvers,
  calcRunRate,
  serializeBall,
  serializeInningsSummary,
  computeMatchSummary,
  resolveMatchDrs,
  applyDrsOutcome,
} from '../utils/scorecard.js';
import { buildFallbackCommentary } from '../utils/commentary.js';
import { buildMatchStats } from '../utils/matchStats.js';
import {
  buildDeterministicInningsSummary,
  generateInningsSummary,
} from './ai.js';
import { broadcastBall, broadcastEvent, getRoomSize } from './wsHub.js';

const DEMO_MATCH_ID = 'demo';
const SECONDARY_MATCH_IDS = [
  'test-red',
  'dn-test-pink',
  'womens-t20',
  'challenger-t20',
  'domestic-t20',
];
const DEFAULT_TEAMS = [
  {
    name: 'Mumbai Mavericks',
    shortName: 'MM',
    players: [
      'Aarav Kulkarni',
      'Rohan Sawant',
      'Kabir Deshmukh',
      'Vivaan Nair',
      'Devansh Mehta',
      'Siddharth Joshi',
      'Pranav Iyer',
      'Karan Malhotra',
      'Harsh Vardhan',
      'Nikhil Rao',
      'Arjun Verma',
    ],
  },
  {
    name: 'Chennai Chargers',
    shortName: 'CC',
    players: [
      'Karthik Subramanian',
      'Vikramaditya Pillai',
      'Raghav Menon',
      'Anirudh Krishnan',
      'Surya Prakash',
      'Manish Reddy',
      'Deepak Natarajan',
      'Varun Sundaram',
      'Ashwin Balasubramanian',
      'Tarun Murugan',
      'Santhosh Kumar',
    ],
  },
];

const COMPLETED_MATCH_SPECS = [
  {
    id: 'completed-kpl-1',
    title: 'Mumbai Mavericks vs Delhi Dynamos',
    leagueName: 'Krikbuzz Premier League 2026',
    format: 'T20',
    ballType: 'white',
    category: 'men',
    oversPerInnings: 20,
    tossText: 'Mumbai Mavericks won the toss and elected to bat',
    target: 199,
    result: 'Mumbai Mavericks won by 18 runs',
    maxReviewsPerInnings: 2,
    drsEnabled: true,
    hoursAgo: 18,
    teams: [
      {
        name: 'Mumbai Mavericks',
        shortName: 'MM',
        players: [...DEFAULT_TEAMS[0].players],
      },
      {
        name: 'Delhi Dynamos',
        shortName: 'DD',
        players: [
          'Reyansh Kapoor',
          'Aditya Bansal',
          'Shaurya Khanna',
          'Kunal Grover',
          'Naman Sethi',
          'Rishit Arora',
          'Yashwant Chauhan',
          'Tushar Malik',
          'Dhruv Tyagi',
          'Mayank Saini',
          'Gaurav Tomar',
        ],
      },
    ],
    inningsSpecs: [
      {
        battingTeamIndex: 0,
        bowlingTeamIndex: 1,
        startRuns: 166,
        startWickets: 4,
        startLegalBalls: 102,
        startExtras: { wides: 3, noballs: 1 },
        strikerIndex: 0,
        nonStrikerIndex: 4,
        nextBatterIndex: 5,
        bowlerIndex: 9,
        deliveries: [
          { runsOffBat: 1, bowlerIdx: 9 },
          { runsOffBat: 4, bowlerIdx: 9 },
          { runsOffBat: 0, bowlerIdx: 9 },
          { runsOffBat: 2, bowlerIdx: 9 },
          { runsOffBat: 6, bowlerIdx: 9 },
          { runsOffBat: 1, bowlerIdx: 9 },
          {
            runsOffBat: 0,
            bowlerIdx: 10,
            review: {
              takenByRole: 'batting',
              outcome: 'successful',
              beforeStatement: 'Out — LBW',
              afterStatement: 'Overturned — Not Out (Ball-tracking missing leg stump)',
            },
          },
          { runsOffBat: 0, extraType: 'wide', extraRuns: 1, bowlerIdx: 10 },
          { runsOffBat: 4, bowlerIdx: 10 },
          { runsOffBat: 0, isWicket: true, dismissalType: 'caught', bowlerIdx: 10 },
          { runsOffBat: 1, bowlerIdx: 10 },
          { runsOffBat: 2, bowlerIdx: 10 },
          { runsOffBat: 0, bowlerIdx: 10 },
          { runsOffBat: 2, bowlerIdx: 8 },
          { runsOffBat: 0, bowlerIdx: 8 },
          { runsOffBat: 4, bowlerIdx: 8 },
          { runsOffBat: 1, bowlerIdx: 8 },
          { runsOffBat: 2, bowlerIdx: 8 },
          { runsOffBat: 1, bowlerIdx: 8 },
        ],
      },
      {
        battingTeamIndex: 1,
        bowlingTeamIndex: 0,
        startRuns: 154,
        startWickets: 6,
        startLegalBalls: 102,
        startExtras: { wides: 4, noballs: 0 },
        strikerIndex: 4,
        nonStrikerIndex: 6,
        nextBatterIndex: 7,
        bowlerIndex: 10,
        deliveries: [
          { runsOffBat: 1, bowlerIdx: 10 },
          { runsOffBat: 4, bowlerIdx: 10 },
          {
            runsOffBat: 0,
            bowlerIdx: 10,
            review: {
              takenByRole: 'bowling',
              outcome: 'unsuccessful',
              beforeStatement: 'Not Out — LBW appeal',
              afterStatement: 'Decision Upheld — Not Out (Impact outside off stump)',
            },
          },
          { runsOffBat: 2, bowlerIdx: 10 },
          { runsOffBat: 0, isWicket: true, dismissalType: 'lbw', bowlerIdx: 10 },
          { runsOffBat: 1, bowlerIdx: 10 },
          { runsOffBat: 2, bowlerIdx: 9 },
          { runsOffBat: 4, bowlerIdx: 9 },
          { runsOffBat: 0, bowlerIdx: 9 },
          { runsOffBat: 1, bowlerIdx: 9 },
          { runsOffBat: 0, bowlerIdx: 9 },
          { runsOffBat: 2, bowlerIdx: 9 },
          { runsOffBat: 1, bowlerIdx: 10 },
          { runsOffBat: 4, bowlerIdx: 10 },
          { runsOffBat: 0, isWicket: true, dismissalType: 'bowled', bowlerIdx: 10 },
          { runsOffBat: 2, bowlerIdx: 10 },
          { runsOffBat: 1, bowlerIdx: 10 },
          { runsOffBat: 1, bowlerIdx: 10 },
        ],
      },
    ],
  },
  {
    id: 'completed-wtc-1',
    title: 'Australia vs India',
    leagueName: 'World Test Championship 2025–27',
    format: 'Test',
    ballType: 'red',
    category: 'men',
    oversPerInnings: 90,
    tossText: 'Australia won the toss and elected to bat',
    target: 275,
    result: 'India won by 6 wickets',
    maxReviewsPerInnings: 3,
    drsEnabled: true,
    hoursAgo: 42,
    teams: [
      {
        name: 'Australia',
        shortName: 'AUS',
        players: [
          'Liam Carter',
          'Mitchell Reid',
          'Noah Hayes',
          'Oliver Brooks',
          'Lucas Grant',
          'Henry Collins',
          'Samir Hughes',
          'Daniel Cooper',
          'Ethan Ward',
          'Jack Turner',
          'Nathan Price',
        ],
      },
      {
        name: 'India',
        shortName: 'IND',
        players: [
          'Arjun Nair',
          'Rohan Kulkarni',
          'Karthik Menon',
          'Vivaan Deshmukh',
          'Devansh Rao',
          'Siddharth Iyer',
          'Pranav Joshi',
          'Harsh Sharma',
          'Nikhil Verma',
          'Tushar Reddy',
          'Anirudh Patil',
        ],
      },
    ],
    inningsSpecs: [
      {
        battingTeamIndex: 0,
        bowlingTeamIndex: 1,
        startRuns: 258,
        startWickets: 8,
        startLegalBalls: 486,
        startExtras: { wides: 2, noballs: 1 },
        strikerIndex: 8,
        nonStrikerIndex: 9,
        nextBatterIndex: 10,
        bowlerIndex: 10,
        deliveries: [
          { runsOffBat: 0, bowlerIdx: 10 },
          { runsOffBat: 2, bowlerIdx: 10 },
          {
            runsOffBat: 0,
            bowlerIdx: 10,
            review: {
              takenByRole: 'batting',
              outcome: 'successful',
              beforeStatement: 'Out — Caught Behind',
              afterStatement: 'Overturned — Not Out (UltraEdge flat line, no edge)',
            },
          },
          { runsOffBat: 4, bowlerIdx: 10 },
          { runsOffBat: 0, bowlerIdx: 10 },
          { runsOffBat: 1, bowlerIdx: 10 },
          { runsOffBat: 0, bowlerIdx: 9 },
          { runsOffBat: 0, bowlerIdx: 9 },
          { runsOffBat: 4, bowlerIdx: 9 },
          { runsOffBat: 0, isWicket: true, dismissalType: 'caught', bowlerIdx: 9 },
          { runsOffBat: 0, bowlerIdx: 9 },
          { runsOffBat: 2, bowlerIdx: 9 },
          { runsOffBat: 0, bowlerIdx: 10 },
          { runsOffBat: 1, bowlerIdx: 10 },
          { runsOffBat: 0, bowlerIdx: 10 },
          { runsOffBat: 2, bowlerIdx: 10 },
          { runsOffBat: 0, bowlerIdx: 10 },
          { runsOffBat: 0, isWicket: true, dismissalType: 'lbw', bowlerIdx: 10 },
        ],
      },
      {
        battingTeamIndex: 1,
        bowlingTeamIndex: 0,
        startRuns: 252,
        startWickets: 3,
        startLegalBalls: 462,
        startExtras: { wides: 1, noballs: 0 },
        strikerIndex: 0,
        nonStrikerIndex: 4,
        nextBatterIndex: 5,
        bowlerIndex: 9,
        deliveries: [
          { runsOffBat: 1, bowlerIdx: 9 },
          { runsOffBat: 0, bowlerIdx: 9 },
          { runsOffBat: 4, bowlerIdx: 9 },
          {
            runsOffBat: 0,
            isWicket: true,
            dismissalType: 'lbw',
            bowlerIdx: 9,
            review: {
              takenByRole: 'bowling',
              outcome: 'successful',
              beforeStatement: 'Not Out — LBW appeal',
              afterStatement: 'Overturned — Out (Three reds on ball-tracking)',
            },
          },
          { runsOffBat: 2, bowlerIdx: 9 },
          { runsOffBat: 0, bowlerIdx: 9 },
          { runsOffBat: 4, bowlerIdx: 10 },
          { runsOffBat: 1, bowlerIdx: 10 },
          {
            runsOffBat: 0,
            bowlerIdx: 10,
            review: {
              takenByRole: 'bowling',
              outcome: 'unsuccessful',
              beforeStatement: 'Not Out — Caught Behind appeal',
              afterStatement: 'Decision Upheld — Not Out (Clear gap between bat and ball)',
            },
          },
          { runsOffBat: 2, bowlerIdx: 10 },
          { runsOffBat: 4, bowlerIdx: 10 },
          { runsOffBat: 0, bowlerIdx: 10 },
          { runsOffBat: 4, bowlerIdx: 9 },
          { runsOffBat: 4, bowlerIdx: 9 },
        ],
      },
    ],
  },
  {
    id: 'completed-wpl-1',
    title: 'Delhi Warriors W vs Mumbai Mavericks W',
    leagueName: "Women's Premier League 2026",
    format: 'T20',
    ballType: 'white',
    category: 'women',
    oversPerInnings: 20,
    tossText: 'Delhi Warriors W won the toss and elected to bat',
    target: 155,
    result: 'Mumbai Mavericks W won by 5 wickets',
    maxReviewsPerInnings: 2,
    drsEnabled: true,
    hoursAgo: 22,
    teams: [
      {
        name: 'Delhi Warriors W',
        shortName: 'DDW',
        players: [
          'Nisha Sharma',
          'Ritu Saxena',
          'Palak Kapoor',
          'Simran Bansal',
          'Aisha Khanna',
          'Mansi Grover',
          'Kajal Arora',
          'Neha Tyagi',
          'Kritika Saini',
          'Shreya Malik',
          'Vani Tomar',
        ],
      },
      {
        name: 'Mumbai Mavericks W',
        shortName: 'MMW',
        players: [
          'Ananya Deshpande',
          'Meera Kulkarni',
          'Ira Joshi',
          'Kavya Sawant',
          'Diya Mehta',
          'Riya Nair',
          'Nandini Iyer',
          'Tanvi Patil',
          'Sanya Malhotra',
          'Aditi Rao',
          'Ishita Verma',
        ],
      },
    ],
    inningsSpecs: [
      {
        battingTeamIndex: 0,
        bowlingTeamIndex: 1,
        startRuns: 127,
        startWickets: 5,
        startLegalBalls: 102,
        startExtras: { wides: 3, noballs: 0 },
        strikerIndex: 4,
        nonStrikerIndex: 6,
        nextBatterIndex: 7,
        bowlerIndex: 10,
        deliveries: [
          { runsOffBat: 1, bowlerIdx: 10 },
          { runsOffBat: 4, bowlerIdx: 10 },
          {
            runsOffBat: 0,
            isWicket: true,
            dismissalType: 'lbw',
            bowlerIdx: 10,
            review: {
              takenByRole: 'bowling',
              outcome: 'successful',
              beforeStatement: 'Not Out — LBW appeal',
              afterStatement: 'Overturned — Out (Three reds on ball-tracking)',
            },
          },
          { runsOffBat: 1, bowlerIdx: 10 },
          { runsOffBat: 2, bowlerIdx: 10 },
          { runsOffBat: 0, bowlerIdx: 10 },
          { runsOffBat: 4, bowlerIdx: 9 },
          { runsOffBat: 1, bowlerIdx: 9 },
          { runsOffBat: 0, bowlerIdx: 9 },
          { runsOffBat: 2, bowlerIdx: 9 },
          { runsOffBat: 1, bowlerIdx: 9 },
          { runsOffBat: 2, bowlerIdx: 9 },
          { runsOffBat: 1, bowlerIdx: 10 },
          { runsOffBat: 0, isWicket: true, dismissalType: 'caught', bowlerIdx: 10 },
          { runsOffBat: 2, bowlerIdx: 10 },
          { runsOffBat: 4, bowlerIdx: 10 },
          { runsOffBat: 1, bowlerIdx: 10 },
          { runsOffBat: 1, bowlerIdx: 10 },
        ],
      },
      {
        battingTeamIndex: 1,
        bowlingTeamIndex: 0,
        startRuns: 128,
        startWickets: 4,
        startLegalBalls: 96,
        startExtras: { wides: 2, noballs: 1 },
        strikerIndex: 0,
        nonStrikerIndex: 3,
        nextBatterIndex: 5,
        bowlerIndex: 9,
        deliveries: [
          { runsOffBat: 1, bowlerIdx: 9 },
          { runsOffBat: 4, bowlerIdx: 9 },
          { runsOffBat: 0, bowlerIdx: 9 },
          { runsOffBat: 2, bowlerIdx: 9 },
          {
            runsOffBat: 0,
            isWicket: true,
            dismissalType: 'lbw',
            bowlerIdx: 9,
            review: {
              takenByRole: 'batting',
              outcome: 'unsuccessful',
              beforeStatement: 'Out — LBW',
              afterStatement: 'Decision Upheld — Out (Three reds on Hawk-Eye)',
            },
          },
          { runsOffBat: 2, bowlerIdx: 9 },
          { runsOffBat: 1, bowlerIdx: 10 },
          { runsOffBat: 4, bowlerIdx: 10 },
          { runsOffBat: 2, bowlerIdx: 10 },
          { runsOffBat: 1, bowlerIdx: 10 },
          { runsOffBat: 2, bowlerIdx: 10 },
          { runsOffBat: 0, bowlerIdx: 10 },
          { runsOffBat: 4, bowlerIdx: 8 },
          { runsOffBat: 1, bowlerIdx: 8 },
          { runsOffBat: 2, bowlerIdx: 8 },
          { runsOffBat: 4, bowlerIdx: 8 },
        ],
      },
    ],
  },
  {
    id: 'completed-odi-w-1',
    title: 'India W vs England W',
    leagueName: "Women's International ODI Series",
    format: 'ODI',
    ballType: 'white',
    category: 'women',
    oversPerInnings: 50,
    tossText: 'India W won the toss and elected to bat',
    target: 287,
    result: 'India W won by 32 runs',
    maxReviewsPerInnings: 0,
    drsEnabled: false,
    hoursAgo: 68,
    teams: [
      {
        name: 'India W',
        shortName: 'INDW',
        players: [
          'Kavya Rao',
          'Aarohi Deshpande',
          'Meera Nair',
          'Diya Kulkarni',
          'Nandini Joshi',
          'Ishita Menon',
          'Riya Iyer',
          'Tanvi Sawant',
          'Aditi Verma',
          'Sanya Sharma',
          'Pooja Patil',
        ],
      },
      {
        name: 'England W',
        shortName: 'ENGW',
        players: [
          'Clara Bennett',
          'Hannah Wright',
          'Grace Foster',
          'Emily Clarke',
          'Sophia Ward',
          'Lucy Barnes',
          'Sophie Taylor',
          'Molly Hughes',
          'Amelia Reed',
          'Ella Cooper',
          'Ruby Adams',
        ],
      },
    ],
    inningsSpecs: [
      {
        battingTeamIndex: 0,
        bowlingTeamIndex: 1,
        startRuns: 254,
        startWickets: 5,
        startLegalBalls: 282,
        startExtras: { wides: 5, noballs: 1 },
        strikerIndex: 0,
        nonStrikerIndex: 5,
        nextBatterIndex: 6,
        bowlerIndex: 10,
        deliveries: [
          { runsOffBat: 1, bowlerIdx: 10 },
          { runsOffBat: 4, bowlerIdx: 10 },
          { runsOffBat: 2, bowlerIdx: 10 },
          { runsOffBat: 0, bowlerIdx: 10 },
          { runsOffBat: 2, bowlerIdx: 10 },
          { runsOffBat: 1, bowlerIdx: 10 },
          { runsOffBat: 4, bowlerIdx: 9 },
          { runsOffBat: 0, isWicket: true, dismissalType: 'caught', bowlerIdx: 9 },
          { runsOffBat: 1, bowlerIdx: 9 },
          { runsOffBat: 2, bowlerIdx: 9 },
          { runsOffBat: 4, bowlerIdx: 9 },
          { runsOffBat: 1, bowlerIdx: 9 },
          { runsOffBat: 2, bowlerIdx: 10 },
          { runsOffBat: 4, bowlerIdx: 10 },
          { runsOffBat: 1, bowlerIdx: 10 },
          { runsOffBat: 0, bowlerIdx: 10 },
          { runsOffBat: 2, bowlerIdx: 10 },
          { runsOffBat: 1, bowlerIdx: 10 },
        ],
      },
      {
        battingTeamIndex: 1,
        bowlingTeamIndex: 0,
        startRuns: 227,
        startWickets: 7,
        startLegalBalls: 282,
        startExtras: { wides: 4, noballs: 0 },
        strikerIndex: 6,
        nonStrikerIndex: 8,
        nextBatterIndex: 9,
        bowlerIndex: 9,
        deliveries: [
          { runsOffBat: 1, bowlerIdx: 9 },
          { runsOffBat: 2, bowlerIdx: 9 },
          { runsOffBat: 0, bowlerIdx: 9 },
          { runsOffBat: 4, bowlerIdx: 9 },
          { runsOffBat: 1, bowlerIdx: 9 },
          { runsOffBat: 0, bowlerIdx: 9 },
          { runsOffBat: 2, bowlerIdx: 10 },
          { runsOffBat: 0, isWicket: true, dismissalType: 'bowled', bowlerIdx: 10 },
          { runsOffBat: 1, bowlerIdx: 10 },
          { runsOffBat: 4, bowlerIdx: 10 },
          { runsOffBat: 0, bowlerIdx: 10 },
          { runsOffBat: 2, bowlerIdx: 10 },
          { runsOffBat: 4, bowlerIdx: 9 },
          { runsOffBat: 1, bowlerIdx: 9 },
          { runsOffBat: 0, isWicket: true, dismissalType: 'lbw', bowlerIdx: 9 },
          { runsOffBat: 2, bowlerIdx: 9 },
          { runsOffBat: 2, bowlerIdx: 9 },
          { runsOffBat: 1, bowlerIdx: 9 },
        ],
      },
    ],
  },
];
const TICK_INTERVAL_MS = 3000;
const MAX_RETAINED_BALLS = 2500;
const INNINGS_BREAK_TICKS = 2;
const BOWLER_INDICES = [6, 7, 8, 9, 10];
const DISMISSAL_TYPES = ['caught', 'bowled', 'lbw', 'runout'];

const EXTRA_MATCH_CONFIGS = [
  {
    id: 'test-red',
    title: 'Delhi Dynamos vs Bengaluru Blazers',
    leagueName: 'World Test Championship',
    format: 'Test',
    ballType: 'red',
    category: 'men',
    maxReviewsPerInnings: 3,
    oversPerInnings: 20,
    tossText: 'Delhi Dynamos won the toss and elected to bat',
    openingBalls: 5,
    teams: [
      {
        name: 'Delhi Dynamos',
        shortName: 'DD',
        players: [
          'Reyansh Kapoor',
          'Aditya Bansal',
          'Shaurya Khanna',
          'Kunal Grover',
          'Naman Sethi',
          'Rishit Arora',
          'Yashwant Chauhan',
          'Tushar Malik',
          'Dhruv Tyagi',
          'Mayank Saini',
          'Gaurav Tomar',
        ],
      },
      {
        name: 'Bengaluru Blazers',
        shortName: 'BB',
        players: [
          'Prateek Gowda',
          'Rohan Hegde',
          'Nikhil Shetty',
          'Sagar Bhat',
          'Darshan Gowda',
          'Chetan Kulkarni',
          'Vinay Rao',
          'Pavan Kumar',
          'Shreyas Pai',
          'Abhishek Nayak',
          'Harish Kamath',
        ],
      },
    ],
  },
  {
    id: 'dn-test-pink',
    title: 'Kolkata Kings vs Hyderabad Hawks',
    leagueName: 'World Test Championship',
    format: 'Day-Night Test',
    ballType: 'pink',
    category: 'men',
    maxReviewsPerInnings: 3,
    oversPerInnings: 20,
    tossText: 'Kolkata Kings won the toss and elected to bat under lights',
    openingBalls: 4,
    teams: [
      {
        name: 'Kolkata Kings',
        shortName: 'KK',
        players: [
          'Sourav Banerjee',
          'Ankit Chatterjee',
          'Ritam Mukherjee',
          'Subham Ghosh',
          'Debjit Sen',
          'Arijit Bose',
          'Koushik Roy',
          'Pritam Das',
          'Niladri Dutta',
          'Tanmoy Sarkar',
          'Suman Mondal',
        ],
      },
      {
        name: 'Hyderabad Hawks',
        shortName: 'HH',
        players: [
          'Sai Krishna',
          'Vamsi Reddy',
          'Naveen Naidu',
          'Akash Varma',
          'Harsha Rao',
          'Teja Chowdary',
          'Sandeep Raju',
          'Mahesh Babu',
          'Kiran Prasad',
          'Venkat Yadav',
          'Pramod Sharma',
        ],
      },
    ],
  },
  {
    id: 'womens-t20',
    title: 'Mumbai Mavericks W vs Bengaluru Blazers W',
    leagueName: "Women's Premier League",
    format: 'T20',
    ballType: 'white',
    category: 'women',
    maxReviewsPerInnings: 2,
    oversPerInnings: 20,
    tossText: 'Mumbai Mavericks W won the toss and elected to bat',
    openingBalls: 4,
    teams: [
      {
        name: 'Mumbai Mavericks W',
        shortName: 'MMW',
        players: [
          'Ananya Deshpande',
          'Meera Kulkarni',
          'Ira Joshi',
          'Kavya Sawant',
          'Diya Mehta',
          'Riya Nair',
          'Nandini Iyer',
          'Tanvi Patil',
          'Sanya Malhotra',
          'Aditi Rao',
          'Ishita Verma',
        ],
      },
      {
        name: 'Bengaluru Blazers W',
        shortName: 'BBW',
        players: [
          'Saanvi Gowda',
          'Aarohi Hegde',
          'Navya Shetty',
          'Priya Bhat',
          'Shruti Kulkarni',
          'Keerthi Rao',
          'Rakshitha Kumar',
          'Divya Pai',
          'Bhavna Nayak',
          'Sneha Kamath',
          'Pooja Reddy',
        ],
      },
    ],
  },
  {
    id: 'challenger-t20',
    title: 'Pune Panthers vs Ahmedabad Aces',
    leagueName: 'Challengers T20 Cup',
    format: 'T20',
    ballType: 'white',
    category: 'men',
    maxReviewsPerInnings: 1,
    oversPerInnings: 20,
    tossText: 'Pune Panthers won the toss and elected to bat',
    openingBalls: 4,
    teams: [
      {
        name: 'Pune Panthers',
        shortName: 'PP',
        players: [
          'Rohan Kulkarni',
          'Aryan Deshmukh',
          'Kedar Joshi',
          'Nikhil Sawant',
          'Varun Patil',
          'Siddharth Bhosale',
          'Omkar Shinde',
          'Tanmay Naik',
          'Harshad Pawar',
          'Prathamesh Mane',
          'Suhas Gokhale',
        ],
      },
      {
        name: 'Ahmedabad Aces',
        shortName: 'AA',
        players: [
          'Dhruv Patel',
          'Kushal Shah',
          'Meet Desai',
          'Vraj Mehta',
          'Harsh Trivedi',
          'Parth Solanki',
          'Jayesh Parmar',
          'Yash Pandya',
          'Dev Chauhan',
          'Rohan Jadeja',
          'Niraj Bhatt',
        ],
      },
    ],
  },
  {
    id: 'domestic-t20',
    title: 'Jaipur Jaguars vs Lucknow Lions',
    leagueName: 'Domestic State T20',
    format: 'T20',
    ballType: 'white',
    category: 'men',
    drsEnabled: false,
    maxReviewsPerInnings: 0,
    oversPerInnings: 20,
    tossText: 'Jaipur Jaguars won the toss and elected to bat',
    openingBalls: 4,
    teams: [
      {
        name: 'Jaipur Jaguars',
        shortName: 'JJ',
        players: [
          'Samarth Rathore',
          'Raghav Shekhawat',
          'Lakshya Gehlot',
          'Yuvraj Chouhan',
          'Anshul Mathur',
          'Siddhant Joshi',
          'Ritik Sharma',
          'Vikas Solanki',
          'Nitin Bhati',
          'Prashant Yadav',
          'Keshav Meena',
        ],
      },
      {
        name: 'Lucknow Lions',
        shortName: 'LL',
        players: [
          'Aman Srivastava',
          'Utkarsh Mishra',
          'Pranav Tiwari',
          'Harshit Shukla',
          'Arpit Verma',
          'Shubham Pandey',
          'Mayank Tripathi',
          'Rohit Awasthi',
          'Aryan Dixit',
          'Saurabh Dubey',
          'Vivek Singh',
        ],
      },
    ],
  },
];

function createDefaultDrs(enabled = true, maxReviewsPerInnings = 2) {
  if (!enabled || maxReviewsPerInnings <= 0) {
    return {
      enabled: false,
      maxReviewsPerInnings: 0,
      battingRemaining: 0,
      bowlingRemaining: 0,
      reviews: [],
    };
  }
  const safeMax = Math.min(5, Math.floor(maxReviewsPerInnings));
  return {
    enabled: true,
    maxReviewsPerInnings: safeMax,
    battingRemaining: safeMax,
    bowlingRemaining: safeMax,
    reviews: [],
  };
}

// Per-match promise mutex with generation-guarded hard timeout recovery
const locks = new Map();
const activeLockTokens = new Map();
let lockSeq = 0;
const TICK_OPERATION_TIMEOUT_MS = 12_000;
// Hold brief innings_break pause (~2 auto ticks = 6s); cleared on restart or admin /simulate
const inningsBreakTicks = new Map();
const inFlightMatches = new Set();
const ballListeners = [];
const overListeners = [];

let simulatorTimer = null;
let demoTickQueued = false;
let demoInFlightStartedAt = 0;
const DEMO_STUCK_LOCK_MS = 15_000;

/**
 * Pure helper enforcing reviewable on-field batting dismissals for DRS (LBW / Caught only).
 */
export function isReviewableBattingDismissal(outcome) {
  return Boolean(
    outcome?.isWicket &&
      (outcome.dismissalType === 'lbw' || outcome.dismissalType === 'caught')
  );
}

/**
 * Pure helper returning the original on-field dismissal statement for a reviewable wicket.
 */
export function getBattingReviewBeforeStatement(dismissalType) {
  return dismissalType === 'lbw' ? 'Out — LBW' : 'Out — Caught Behind';
}

export function withTimeout(
  promise,
  ms = TICK_OPERATION_TIMEOUT_MS,
  label = 'operation'
) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
    timerId.unref?.();
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timerId);
  });
}

export function withLock(
  matchId,
  fn,
  { timeoutMs = TICK_OPERATION_TIMEOUT_MS } = {}
) {
  const previous = locks.get(matchId) || Promise.resolve();
  const lockToken = ++lockSeq;

  let resolveGate;
  const gate = new Promise((resolve) => {
    resolveGate = resolve;
  });

  const releaseIfCurrent = () => {
    if (activeLockTokens.get(matchId) === lockToken) {
      activeLockTokens.delete(matchId);
    }
    if (locks.get(matchId) === gate) {
      locks.delete(matchId);
    }
    resolveGate();
  };

  // Register tail synchronously before awaiting previous so concurrent callers serialize cleanly
  locks.set(matchId, gate);

  return previous
    .catch(() => {})
    .then(async () => {
      activeLockTokens.set(matchId, lockToken);
      const operation = Promise.resolve().then(fn);

      // A timeout rejects the caller, but it cannot cancel a Mongoose operation
      // that is already in flight. Keep the match gate held until that operation
      // actually settles so a late write cannot overlap the next tick.
      operation.then(releaseIfCurrent, releaseIfCurrent);
      try {
        return await withTimeout(
          operation,
          timeoutMs,
          `simulator lock (${matchId})`
        );
      } catch (err) {
        if (err?.message?.includes('timed out')) {
          console.warn(
            `Simulator operation timed out for ${matchId}; retaining its lock until the operation settles`
          );
        }
        throw err;
      }
    });
}

function createInitialInnings(firstBattingIndex = 0) {
  const firstBowlingIndex = firstBattingIndex === 0 ? 1 : 0;
  return [
    {
      battingTeamIndex: firstBattingIndex,
      bowlingTeamIndex: firstBowlingIndex,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      extras: { wides: 0, noballs: 0 },
      strikerIndex: 0,
      nonStrikerIndex: 1,
      nextBatterIndex: 2,
      bowlerIndex: 10,
      lastBowlerIndex: -1,
    },
    {
      battingTeamIndex: firstBowlingIndex,
      bowlingTeamIndex: firstBattingIndex,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      extras: { wides: 0, noballs: 0 },
      strikerIndex: 0,
      nonStrikerIndex: 1,
      nextBatterIndex: 2,
      bowlerIndex: 10,
      lastBowlerIndex: -1,
    },
  ];
}

function pickRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function pickNoBallRuns() {
  const r = Math.random();
  if (r < 0.3) return 0;
  if (r < 0.6) return 1;
  if (r < 0.78) return 2;
  if (r < 0.92) return 4;
  return 6;
}

function rollDelivery() {
  const r = Math.random();

  // ~4% wide (extra run, not a legal delivery)
  if (r < 0.04) {
    return {
      runsOffBat: 0,
      extraRuns: 1,
      extraType: 'wide',
      isLegal: false,
      isWicket: false,
      dismissalType: null,
      description: 'WIDE',
    };
  }

  // ~3% no-ball (extra run + possible bat runs, not a legal delivery)
  if (r < 0.07) {
    const runsOffBat = pickNoBallRuns();
    return {
      runsOffBat,
      extraRuns: 1,
      extraType: 'noball',
      isLegal: false,
      isWicket: false,
      dismissalType: null,
      description: runsOffBat === 0 ? 'NO BALL' : `NO BALL + ${runsOffBat}`,
    };
  }

  // ~93% legal delivery
  const lr = Math.random();
  if (lr < 0.28) {
    return { runsOffBat: 0, extraRuns: 0, extraType: 'none', isLegal: true, isWicket: false, dismissalType: null, description: 'dot ball' };
  }
  if (lr < 0.58) {
    return { runsOffBat: 1, extraRuns: 0, extraType: 'none', isLegal: true, isWicket: false, dismissalType: null, description: '1 run' };
  }
  if (lr < 0.70) {
    return { runsOffBat: 2, extraRuns: 0, extraType: 'none', isLegal: true, isWicket: false, dismissalType: null, description: '2 runs' };
  }
  if (lr < 0.72) {
    return { runsOffBat: 3, extraRuns: 0, extraType: 'none', isLegal: true, isWicket: false, dismissalType: null, description: '3 runs' };
  }
  if (lr < 0.86) {
    return { runsOffBat: 4, extraRuns: 0, extraType: 'none', isLegal: true, isWicket: false, dismissalType: null, description: 'FOUR' };
  }
  if (lr < 0.94) {
    return { runsOffBat: 6, extraRuns: 0, extraType: 'none', isLegal: true, isWicket: false, dismissalType: null, description: 'SIX' };
  }

  const dismissalType = pickRandom(DISMISSAL_TYPES);
  return {
    runsOffBat: 0,
    extraRuns: 0,
    extraType: 'none',
    isLegal: true,
    isWicket: true,
    dismissalType,
    description: `WICKET (${dismissalType})`,
  };
}

function chooseNextBowler(currentBowlerIndex, lastBowlerIndex) {
  const candidates = BOWLER_INDICES.filter(
    (idx) => idx !== currentBowlerIndex && idx !== lastBowlerIndex
  );
  if (candidates.length > 0) {
    return pickRandom(candidates);
  }
  const fallback = BOWLER_INDICES.filter((idx) => idx !== currentBowlerIndex);
  return pickRandom(fallback);
}

function notifyListeners(listeners, payload) {
  for (const handler of listeners) {
    Promise.resolve()
      .then(() => handler(payload))
      .catch((err) => {
        console.error('Simulator listener error:', err.message);
      });
  }
}

export function onBallBowled(handler) {
  if (typeof handler === 'function') {
    ballListeners.push(handler);
  }
}

export function onOverCompleted(handler) {
  if (typeof handler === 'function') {
    overListeners.push(handler);
  }
}

async function ensureSecondaryMatch(cfg) {
  let doc = await Match.findOne({ id: cfg.id });
  let newlySeeded = false;

  const targetMaxReviews =
    cfg.drsEnabled === false ? 0 : (cfg.maxReviewsPerInnings ?? 2);

  if (!doc) {
    try {
      doc = await Match.create({
        id: cfg.id,
        title: cfg.title,
        leagueName: cfg.leagueName || '',
        format: cfg.format,
        ballType: cfg.ballType,
        category: cfg.category === 'women' ? 'women' : 'men',
        oversPerInnings: cfg.oversPerInnings,
        status: 'live',
        cycle: 1,
        currentInnings: 1,
        target: null,
        result: '',
        tossText: cfg.tossText,
        teams: cfg.teams,
        innings: createInitialInnings(0),
        drs: createDefaultDrs(cfg.drsEnabled !== false, targetMaxReviews),
        lastSeq: 0,
        lastBallAt: null,
      });
      newlySeeded = true;
    } catch (err) {
      if (err?.code === 11000) {
        doc = await Match.findOne({ id: cfg.id });
      } else {
        throw err;
      }
    }
  } else {
    // Auto-sync existing DB docs on boot across all dynamic DRS quotas (0 / 1 / 2 / 3)
    let dirty = false;
    if (!doc.leagueName && cfg.leagueName) {
      doc.leagueName = cfg.leagueName;
      dirty = true;
    }

    const targetEnabled = cfg.drsEnabled !== false && targetMaxReviews > 0;
    const rawDrs = doc.drs;
    const dbMaxRaw = rawDrs?.maxReviewsPerInnings;
    const dbEnabled = rawDrs?.enabled !== false && dbMaxRaw !== 0;
    const dbMax =
      typeof dbMaxRaw === 'number' && Number.isFinite(dbMaxRaw)
        ? Math.floor(dbMaxRaw)
        : dbEnabled
          ? 2
          : 0;

    if (!rawDrs || dbEnabled !== targetEnabled || dbMax !== targetMaxReviews) {
      if (!targetEnabled) {
        doc.drs = createDefaultDrs(false, 0);
      } else {
        const normalized = resolveMatchDrs(doc);
        const maxReviews = Math.min(5, Math.floor(targetMaxReviews));
        doc.drs = {
          ...normalized,
          enabled: true,
          maxReviewsPerInnings: maxReviews,
          battingRemaining: !dbEnabled
            ? maxReviews
            : Math.max(0, Math.min(maxReviews, normalized.battingRemaining)),
          bowlingRemaining: !dbEnabled
            ? maxReviews
            : Math.max(0, Math.min(maxReviews, normalized.bowlingRemaining)),
        };
      }
      doc.markModified('drs');
      dirty = true;
    }

    if (dirty) {
      await doc.save();
    }
  }

  // Seed opening balls once using deterministic fallback commentary (zero Groq calls)
  if (newlySeeded && doc && doc.lastSeq === 0 && cfg.openingBalls > 0) {
    for (let i = 0; i < cfg.openingBalls; i += 1) {
      await bowlNextBall(cfg.id, { skipListeners: true });
    }
  }

  return doc;
}

function createSeededRandom(seedText) {
  let state = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    state ^= seedText.charCodeAt(i);
    state = Math.imul(state, 16777619);
  }
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministically synthesize opening deliveries starting from 0/0 (0.0) so that
 * completed-match Ball documents reconcile 1:1 with the final scoreboard totals.
 */
function generateOpeningDeliveries(spec, innIdx, innSpec) {
  const targetLegal = innSpec.startLegalBalls;
  const targetWickets = innSpec.startWickets;
  const targetWides = innSpec.startExtras?.wides ?? 0;
  const targetNoballs = innSpec.startExtras?.noballs ?? 0;
  const targetBatRuns = innSpec.startRuns - targetWides - targetNoballs;
  const rand = createSeededRandom(`${spec.id}-inn-${innIdx + 1}`);

  // Pick evenly distributed wicket slots, leaving the opening ball and final 2 balls wicket-free
  const wicketSlots = new Set();
  if (targetWickets > 0) {
    const span = Math.max(1, targetLegal - 3);
    for (let w = 0; w < targetWickets; w += 1) {
      let idx = 1 + Math.floor(((w + 0.55) / targetWickets) * span);
      idx = Math.max(1, Math.min(targetLegal - 3, idx));
      while (wicketSlots.has(idx) && idx < targetLegal - 2) idx += 1;
      while (wicketSlots.has(idx) && idx > 1) idx -= 1;
      wicketSlots.add(idx);
    }
  }

  // Distribute exact bat runs across non-wicket legal balls with realistic cricket scoring weights
  const legalRuns = new Array(targetLegal).fill(0);
  const scoringSlots = [];
  for (let i = 0; i < targetLegal; i += 1) {
    if (!wicketSlots.has(i)) {
      scoringSlots.push(i);
    }
  }

  let remainingRuns = Math.max(0, targetBatRuns);
  let cursor = 0;
  const maxAllowed = scoringSlots.length * 6;
  if (remainingRuns > maxAllowed) {
    throw new Error(`Impossible opening score target for ${spec.id} inn ${innIdx + 1}`);
  }

  const runPalette =
    targetBatRuns / Math.max(1, targetLegal) >= 1.15
      ? [4, 2, 1, 6, 1, 2, 4, 1, 0, 1, 2, 4, 1, 0]
      : [1, 0, 2, 0, 4, 0, 1, 0, 0, 1, 0, 2, 0, 4];

  // Pass 1: realistic clusters (0/1/2/4/6) without exceeding remaining runs or cap of 6 per ball
  let guard = 0;
  while (remainingRuns > 0 && guard < targetLegal * 40) {
    guard += 1;
    const slotIdx = scoringSlots[cursor % scoringSlots.length];
    cursor += 1 + Math.floor(rand() * 3);
    const headroom = 6 - legalRuns[slotIdx];
    if (headroom <= 0) continue;

    const preferred = runPalette[Math.floor(rand() * runPalette.length)];
    if (preferred === 0 && remainingRuns < scoringSlots.length * 2) continue;
    const delta = Math.min(headroom, remainingRuns, preferred || 1);
    legalRuns[slotIdx] += delta;
    remainingRuns -= delta;
  }

  // Pass 2: deterministic fill for any leftover runs
  for (let i = 0; i < scoringSlots.length && remainingRuns > 0; i += 1) {
    const slotIdx = scoringSlots[i];
    const add = Math.min(6 - legalRuns[slotIdx], remainingRuns);
    legalRuns[slotIdx] += add;
    remainingRuns -= add;
  }

  // Map each prefix over to a valid rotating bowler without back-to-back overs
  const prefixOvers = Math.ceil(targetLegal / 6);
  const firstTailBowler = innSpec.deliveries[0]?.bowlerIdx;
  const overBowlers = [];
  let prevBowler = -1;
  for (let ov = 0; ov < prefixOvers; ov += 1) {
    const isLastPrefixOver = ov === prefixOvers - 1;
    const candidates = BOWLER_INDICES.filter(
      (idx) => idx !== prevBowler && (!isLastPrefixOver || idx !== firstTailBowler)
    );
    const chosen = candidates[ov % candidates.length] ?? BOWLER_INDICES[0];
    overBowlers.push(chosen);
    prevBowler = chosen;
  }

  // Build extra delivery positions spread across non-final overs
  const extrasAtLegal = new Map();
  const totalExtras = targetWides + targetNoballs;
  const extraQueue = [];
  for (let i = 0; i < targetWides; i += 1) extraQueue.push('wide');
  for (let i = 0; i < targetNoballs; i += 1) extraQueue.push('noball');

  for (let i = 0; i < extraQueue.length; i += 1) {
    const slot = Math.min(
      Math.max(1, targetLegal - 6),
      Math.floor(((i + 0.5) / Math.max(1, totalExtras)) * Math.max(2, targetLegal - 6))
    );
    const list = extrasAtLegal.get(slot) || [];
    list.push(extraQueue[i]);
    extrasAtLegal.set(slot, list);
  }

  const deliveries = [];
  for (let i = 0; i < targetLegal; i += 1) {
    const bowlerIdx = overBowlers[Math.floor(i / 6)];
    const pendingExtras = extrasAtLegal.get(i);
    if (pendingExtras) {
      for (const extraType of pendingExtras) {
        deliveries.push({
          runsOffBat: 0,
          extraType,
          extraRuns: 1,
          bowlerIdx,
        });
      }
    }

    if (wicketSlots.has(i)) {
      deliveries.push({
        runsOffBat: 0,
        isWicket: true,
        dismissalType: DISMISSAL_TYPES[(i + innIdx) % DISMISSAL_TYPES.length],
        bowlerIdx,
      });
    } else {
      deliveries.push({
        runsOffBat: legalRuns[i],
        bowlerIdx,
      });
    }
  }

  return deliveries;
}

function buildCompletedMatchPayload(spec) {
  const baseTimeMs = Date.now() - spec.hoursAgo * 60 * 60 * 1000;
  let seq = 0;
  let drsState = createDefaultDrs(spec.drsEnabled, spec.maxReviewsPerInnings);
  const inningsDocs = [];
  const ballDocs = [];
  let lastTimestamp = new Date(baseTimeMs);

  for (let innIdx = 0; innIdx < spec.inningsSpecs.length; innIdx += 1) {
    const innSpec = spec.inningsSpecs[innIdx];
    const inningsNumber = innIdx + 1;
    const battingTeam = spec.teams[innSpec.battingTeamIndex];
    const bowlingTeam = spec.teams[innSpec.bowlingTeamIndex];

    // Reset per-innings DRS quota at the start of innings 2 while preserving innings 1 history
    if (inningsNumber === 2 && drsState.enabled) {
      drsState = {
        ...drsState,
        battingRemaining: drsState.maxReviewsPerInnings,
        bowlingRemaining: drsState.maxReviewsPerInnings,
      };
    }

    // Start every archived innings from 0/0 (0.0) so Ball docs reconcile 1:1 with Match totals
    const openingDeliveries = generateOpeningDeliveries(spec, innIdx, innSpec);
    const fullDeliveries = [...openingDeliveries, ...innSpec.deliveries];

    let runs = 0;
    let wickets = 0;
    let legalBalls = 0;
    let wides = 0;
    let noballs = 0;
    let strikerIndex = 0;
    let nonStrikerIndex = 1;
    let nextBatterIndex = 2;
    let lastBowlerIndex = innSpec.bowlerIndex;

    for (let i = 0; i < fullDeliveries.length; i += 1) {
      const d = fullDeliveries[i];
      const extraType = d.extraType || 'none';
      const extraRuns = d.extraRuns || 0;
      const runsOffBat = d.runsOffBat || 0;
      const isLegal = extraType === 'none';
      const isWicket = Boolean(d.isWicket);
      const dismissalType = isWicket ? d.dismissalType || 'caught' : null;
      const over = Math.floor(legalBalls / 6) + 1;
      const bowlerIndex = d.bowlerIdx;
      const batter = battingTeam.players[strikerIndex];
      const nonStriker = battingTeam.players[nonStrikerIndex];
      const bowler = bowlingTeam.players[bowlerIndex];

      let ballInOver;
      let overLabel;
      if (isLegal) {
        legalBalls += 1;
        ballInOver = ((legalBalls - 1) % 6) + 1;
        overLabel = formatOvers(legalBalls);
      } else {
        ballInOver = legalBalls % 6;
        overLabel = `${formatOvers(legalBalls)} ${extraType === 'wide' ? 'wd' : 'nb'}`;
      }

      seq += 1;
      const totalRuns = runsOffBat + extraRuns;
      runs += totalRuns;
      if (extraType === 'wide') wides += extraRuns;
      if (extraType === 'noball') noballs += extraRuns;

      let drsNote = '';
      const ts = new Date(baseTimeMs + seq * 10000);
      lastTimestamp = ts;

      if (d.review && drsState.enabled) {
        const reviewTeam = d.review.takenByRole === 'batting' ? battingTeam : bowlingTeam;
        drsState = applyDrsOutcome(drsState, {
          innings: inningsNumber,
          over,
          ballInOver,
          overLabel,
          seq,
          batter,
          bowler,
          takenByRole: d.review.takenByRole,
          takenByTeam: reviewTeam.name,
          takenByShort: reviewTeam.shortName,
          outcome: d.review.outcome,
          beforeStatement: d.review.beforeStatement,
          afterStatement: d.review.afterStatement,
          createdAt: ts,
        }).drs;
        drsNote =
          d.review.outcome === 'successful'
            ? `DRS overturn! ${reviewTeam.shortName} review successful and retained.`
            : `DRS upheld! ${reviewTeam.shortName} loses a review.`;
      }

      if (isWicket) {
        wickets += 1;
        if (wickets < 10 && nextBatterIndex < battingTeam.players.length) {
          strikerIndex = nextBatterIndex;
          nextBatterIndex += 1;
        }
      } else if (runsOffBat % 2 === 1) {
        [strikerIndex, nonStrikerIndex] = [nonStrikerIndex, strikerIndex];
      }

      const overCompleted = isLegal && legalBalls % 6 === 0;
      const isLastBallOfInnings = i === fullDeliveries.length - 1;
      const inningsCompleted = isLastBallOfInnings;
      const matchCompleted = isLastBallOfInnings && inningsNumber === 2;

      const scoreAfter = {
        runs,
        wickets,
        legalBalls,
        overs: formatOvers(legalBalls),
        runRate: calcRunRate(runs, legalBalls),
      };

      const description = isWicket
        ? `WICKET (${dismissalType})${d.review ? ' · DRS' : ''}`
        : extraType === 'wide'
          ? 'WIDE'
          : extraType === 'noball'
            ? runsOffBat > 0
              ? `NO BALL + ${runsOffBat}`
              : 'NO BALL'
            : runsOffBat === 6
              ? 'SIX'
              : runsOffBat === 4
                ? 'FOUR'
                : runsOffBat === 0
                  ? d.review
                    ? d.review.outcome === 'successful'
                      ? 'DRS NOT OUT (overturned)'
                      : 'dot ball · DRS upheld'
                    : 'dot ball'
                  : `${runsOffBat} ${runsOffBat === 1 ? 'run' : 'runs'}`;

      const ballDoc = {
        matchId: spec.id,
        cycle: 1,
        seq,
        innings: inningsNumber,
        over,
        ballInOver,
        overLabel,
        batter,
        nonStriker,
        bowler,
        runsOffBat,
        extraRuns,
        extraType,
        runs: totalRuns,
        isLegal,
        isWicket,
        dismissalType,
        description,
        commentary: '',
        commentarySource: 'fallback',
        scoreAfter,
        overCompleted,
        inningsCompleted,
        matchCompleted,
        timestamp: ts,
      };
      const baseLine = buildFallbackCommentary(ballDoc);
      ballDoc.commentary = drsNote ? `${drsNote} ${baseLine}` : baseLine;
      ballDocs.push(ballDoc);

      if (overCompleted) {
        [strikerIndex, nonStrikerIndex] = [nonStrikerIndex, strikerIndex];
        lastBowlerIndex = bowlerIndex;
      }
    }

    inningsDocs.push({
      battingTeamIndex: innSpec.battingTeamIndex,
      bowlingTeamIndex: innSpec.bowlingTeamIndex,
      runs,
      wickets,
      legalBalls,
      extras: { wides, noballs },
      strikerIndex,
      nonStrikerIndex,
      nextBatterIndex,
      bowlerIndex: lastBowlerIndex,
      lastBowlerIndex: -1,
    });
  }

  const matchDoc = {
    id: spec.id,
    title: spec.title,
    leagueName: spec.leagueName,
    format: spec.format,
    ballType: spec.ballType,
    category: spec.category,
    oversPerInnings: spec.oversPerInnings,
    status: 'completed',
    cycle: 1,
    currentInnings: 2,
    target: spec.target,
    result: spec.result,
    tossText: spec.tossText,
    teams: spec.teams,
    innings: inningsDocs,
    drs: drsState,
    inningsSummaries: [],
    lastSeq: seq,
    lastBallAt: lastTimestamp,
  };
  const stats = buildMatchStats(matchDoc, ballDocs);
  matchDoc.inningsSummaries = [
    buildDeterministicInningsSummary(stats, 1),
    buildDeterministicInningsSummary(stats, 2),
  ];

  return {
    matchDoc,
    ballDocs,
  };
}

export async function seedCompletedMatches() {
  for (const spec of COMPLETED_MATCH_SPECS) {
    try {
      const { matchDoc, ballDocs } = buildCompletedMatchPayload(spec);
      const expectedCount = ballDocs.length;
      const existing = await Match.findOne({ id: spec.id }).lean();

      if (existing) {
        const [existingBallCount, firstBall, latestBall] = await Promise.all([
          Ball.countDocuments({ matchId: spec.id }),
          Ball.findOne({ matchId: spec.id }).sort({ seq: 1 }).select('seq').lean(),
          Ball.findOne({ matchId: spec.id }).sort({ seq: -1 }).select('seq').lean(),
        ]);

        const expectedInn1 = matchDoc.innings[0];
        const expectedInn2 = matchDoc.innings[1];
        const existingInn1 = existing.innings?.[0];
        const existingInn2 = existing.innings?.[1];
        const summaryMatches =
          existing.lastSeq === expectedCount &&
          existing.target === matchDoc.target &&
          existing.result === matchDoc.result &&
          existingInn1?.runs === expectedInn1.runs &&
          existingInn1?.wickets === expectedInn1.wickets &&
          existingInn1?.legalBalls === expectedInn1.legalBalls &&
          existingInn2?.runs === expectedInn2.runs &&
          existingInn2?.wickets === expectedInn2.wickets &&
          existingInn2?.legalBalls === expectedInn2.legalBalls &&
          Array.isArray(existing.inningsSummaries) &&
          existing.inningsSummaries.length === 2;

        const isCompleteArchive =
          existingBallCount === expectedCount &&
          firstBall?.seq === 1 &&
          latestBall?.seq === expectedCount &&
          summaryMatches;

        if (isCompleteArchive) {
          continue;
        }

        // Repair partial or legacy archives (e.g., old 14–19 ball mid-innings seeds)
        await Ball.deleteMany({ matchId: spec.id });
        await Ball.insertMany(ballDocs, { ordered: true });
        await Match.replaceOne({ id: spec.id }, matchDoc, { upsert: true });
        console.log(
          `Repaired completed match archive ${spec.id} (${expectedCount} balls)`
        );
        continue;
      }

      try {
        await Match.create(matchDoc);
      } catch (err) {
        if (err?.code !== 11000) throw err;
      }
      const ballCount = await Ball.countDocuments({ matchId: spec.id });
      if (ballCount !== expectedCount) {
        await Ball.deleteMany({ matchId: spec.id });
        await Ball.insertMany(ballDocs, { ordered: true });
      }
    } catch (err) {
      console.error(`Failed to seed completed match ${spec.id}:`, err.message);
    }
  }
}

export async function ensureDemoMatch() {
  let demoDoc = await Match.findOne({ id: DEMO_MATCH_ID });
  if (!demoDoc) {
    try {
      demoDoc = await Match.create({
        id: DEMO_MATCH_ID,
        title: 'Mumbai Mavericks vs Chennai Chargers',
        leagueName: 'Krikbuzz Premier League',
        format: 'T20',
        ballType: 'white',
        category: 'men',
        oversPerInnings: 20,
        status: 'live',
        cycle: 1,
        currentInnings: 1,
        target: null,
        result: '',
        tossText: 'Mumbai Mavericks won the toss and elected to bat',
        teams: DEFAULT_TEAMS,
        innings: createInitialInnings(0),
        drs: createDefaultDrs(true, 2),
        lastSeq: 0,
        lastBallAt: null,
      });
    } catch (err) {
      if (err?.code === 11000) {
        demoDoc = await Match.findOne({ id: DEMO_MATCH_ID });
      } else {
        throw err;
      }
    }
  } else if (!demoDoc.leagueName) {
    demoDoc.leagueName = 'Krikbuzz Premier League';
    await demoDoc.save();
  }

  for (const cfg of EXTRA_MATCH_CONFIGS) {
    try {
      await ensureSecondaryMatch(cfg);
    } catch (err) {
      console.error(`Failed to seed match ${cfg.id}:`, err.message);
    }
  }

  await seedCompletedMatches();

  return demoDoc;
}

export async function getMatchSummary(matchId) {
  const doc = await Match.findOne({ id: matchId }).lean();
  return computeMatchSummary(doc);
}

/**
 * Bowl one simulated ball (or reset a completed match into its next cycle).
 * Protected by a per-match mutex to prevent duplicate seq numbers or lost updates.
 */
export async function bowlNextBall(
  matchId = DEMO_MATCH_ID,
  { fromTimer = false, skipListeners = false } = {}
) {
  return withLock(matchId, async () => {
    const match = await Match.findOne({ id: matchId });
    if (!match) {
      return null;
    }

    // Archived completed matches never advance or reset in the simulator
    if (matchId.startsWith('completed-')) {
      return { reset: false, ball: null, match: computeMatchSummary(match) };
    }

    // Brief innings break between innings 1 & 2 (~6s / 2 auto ticks); admin /simulate starts immediately
    if (match.status === 'innings_break') {
      const remaining = inningsBreakTicks.get(matchId) ?? 0;
      if (fromTimer && remaining > 1) {
        inningsBreakTicks.set(matchId, remaining - 1);
        return {
          reset: false,
          breakTick: true,
          ball: null,
          match: computeMatchSummary(match),
        };
      }
      inningsBreakTicks.delete(matchId);
      match.status = 'live';
    }

    // Normalize DRS subdocument for legacy MongoDB docs created before DRS existed
    let drsState = resolveMatchDrs(match);
    let drsChanged = !match.drs;

    // Cycle reset: keep lastSeq untouched so existing client replay cursors remain valid
    if (match.status === 'completed') {
      inningsBreakTicks.delete(matchId);
      match.cycle += 1;
      match.status = 'live';
      match.currentInnings = 1;
      match.target = null;
      match.result = '';
      const nextBattingIndex = (match.innings[0]?.battingTeamIndex ?? 0) === 0 ? 1 : 0;
      const battingTeamName = match.teams[nextBattingIndex]?.name || 'Home';
      match.tossText = `${battingTeamName} won the toss and elected to bat`;
      match.innings = createInitialInnings(nextBattingIndex);
      match.drs = createDefaultDrs(drsState.enabled, drsState.maxReviewsPerInnings);
      match.inningsSummaries = [];
      match.markModified('innings');
      match.markModified('drs');
      match.markModified('inningsSummaries');
      await match.save();

      const summary = computeMatchSummary(match);
      broadcastEvent(matchId, { type: 'match_reset', match: summary });

      // Non-blocking cleanup keeps MongoDB M0 comfortably below 512 MB
      const pruneCutoff = match.lastSeq - MAX_RETAINED_BALLS;
      if (pruneCutoff > 0) {
        Ball.deleteMany({ matchId, seq: { $lte: pruneCutoff } }).catch((err) => {
          console.error(`Failed to prune old balls (${matchId}):`, err.message);
        });
      }

      return { reset: true, ball: null, match: summary };
    }

    const inningsNumber = match.currentInnings;
    const inn = match.innings[inningsNumber - 1];
    const battingTeam = match.teams[inn.battingTeamIndex];
    const bowlingTeam = match.teams[inn.bowlingTeamIndex];

    const batter = battingTeam.players[inn.strikerIndex];
    const nonStriker = battingTeam.players[inn.nonStrikerIndex];
    const bowler = bowlingTeam.players[inn.bowlerIndex];

    // Capture 1-indexed over before advancing legalBalls
    const over = Math.floor(inn.legalBalls / 6) + 1;
    const outcome = rollDelivery();

    let ballInOver;
    let overLabel;
    if (outcome.isLegal) {
      inn.legalBalls += 1;
      ballInOver = ((inn.legalBalls - 1) % 6) + 1;
      overLabel = formatOvers(inn.legalBalls);
    } else {
      // Wides and no-balls never advance legalBalls or over progress
      ballInOver = inn.legalBalls % 6;
      const suffix = outcome.extraType === 'wide' ? 'wd' : 'nb';
      overLabel = `${formatOvers(inn.legalBalls)} ${suffix}`;
    }

    match.lastSeq += 1;
    const seq = match.lastSeq;
    const now = new Date();
    match.lastBallAt = now;

    // Evaluate DRS BEFORE mutating batter/bowler/innings totals so scorecard stays 100% consistent.
    // Restrict batting DRS strictly to reviewable dismissals (LBW / Caught) and preserve original dismissal.
    let drsNote = '';
    if (
      drsState.enabled &&
      isReviewableBattingDismissal(outcome) &&
      drsState.battingRemaining > 0 &&
      Math.random() < 0.35
    ) {
      const appealType = outcome.dismissalType;
      const isSuccessful = Math.random() < 0.45;
      const beforeStatement = getBattingReviewBeforeStatement(appealType);
      const afterStatement = isSuccessful
        ? appealType === 'lbw'
          ? 'Overturned — Not Out (Ball-tracking missing leg stump)'
          : 'Overturned — Not Out (UltraEdge flat line, no edge)'
        : appealType === 'lbw'
          ? 'Decision Upheld — Out (Three reds on Hawk-Eye)'
          : 'Decision Upheld — Out (Clear spike on UltraEdge)';

      if (isSuccessful) {
        outcome.isWicket = false;
        outcome.dismissalType = null;
        outcome.runsOffBat = 0;
        outcome.description = 'DRS NOT OUT (overturned)';
        drsNote = `DRS overturn! ${battingTeam.shortName} review successful and retained.`;
      } else {
        // Preserve original on-field dismissal type untouched on upheld review
        outcome.description = `WICKET (${appealType}) · DRS upheld`;
        drsNote = `DRS upheld! ${battingTeam.shortName} loses a review.`;
      }

      drsState = applyDrsOutcome(drsState, {
        innings: inningsNumber,
        over,
        ballInOver,
        overLabel,
        seq,
        batter,
        bowler,
        takenByRole: 'batting',
        takenByTeam: battingTeam.name,
        takenByShort: battingTeam.shortName,
        outcome: isSuccessful ? 'successful' : 'unsuccessful',
        beforeStatement,
        afterStatement,
        createdAt: now,
      }).drs;
      drsChanged = true;
    } else if (
      drsState.enabled &&
      !outcome.isWicket &&
      outcome.isLegal &&
      outcome.extraType === 'none' &&
      outcome.runsOffBat === 0 &&
      drsState.bowlingRemaining > 0 &&
      Math.random() < 0.1
    ) {
      const appealType = Math.random() < 0.5 ? 'lbw' : 'caught';
      const isSuccessful = Math.random() < 0.4;
      const beforeStatement =
        appealType === 'lbw' ? 'Not Out — LBW appeal' : 'Not Out — Caught Behind appeal';
      const afterStatement = isSuccessful
        ? appealType === 'lbw'
          ? 'Overturned — Out (Three reds on ball-tracking)'
          : 'Overturned — Out (UltraEdge spike on glove)'
        : appealType === 'lbw'
          ? 'Decision Upheld — Not Out (Impact outside off stump)'
          : 'Decision Upheld — Not Out (Daylight between bat and ball)';

      if (isSuccessful) {
        outcome.isWicket = true;
        outcome.dismissalType = appealType;
        outcome.runsOffBat = 0;
        outcome.description = `WICKET (${appealType}) · DRS overturn`;
        drsNote = `DRS overturn! ${bowlingTeam.shortName} review successful and retained.`;
      } else {
        outcome.description = 'dot ball · DRS upheld';
        drsNote = `DRS upheld! ${bowlingTeam.shortName} loses a review.`;
      }

      drsState = applyDrsOutcome(drsState, {
        innings: inningsNumber,
        over,
        ballInOver,
        overLabel,
        seq,
        batter,
        bowler,
        takenByRole: 'bowling',
        takenByTeam: bowlingTeam.name,
        takenByShort: bowlingTeam.shortName,
        outcome: isSuccessful ? 'successful' : 'unsuccessful',
        beforeStatement,
        afterStatement,
        createdAt: now,
      }).drs;
      drsChanged = true;
    }

    const totalRuns = outcome.runsOffBat + outcome.extraRuns;
    inn.runs += totalRuns;
    if (outcome.extraType === 'wide') {
      inn.extras.wides += outcome.extraRuns;
    } else if (outcome.extraType === 'noball') {
      inn.extras.noballs += outcome.extraRuns;
    }

    if (outcome.isWicket) {
      inn.wickets += 1;
      if (inn.wickets < 10) {
        inn.strikerIndex = inn.nextBatterIndex;
        inn.nextBatterIndex += 1;
      }
    } else if (outcome.runsOffBat % 2 === 1) {
      [inn.strikerIndex, inn.nonStrikerIndex] = [inn.nonStrikerIndex, inn.strikerIndex];
    }

    const scoreAfter = {
      runs: inn.runs,
      wickets: inn.wickets,
      legalBalls: inn.legalBalls,
      overs: formatOvers(inn.legalBalls),
      runRate: calcRunRate(inn.runs, inn.legalBalls),
    };

    const overCompleted = outcome.isLegal && inn.legalBalls % 6 === 0;
    if (overCompleted) {
      [inn.strikerIndex, inn.nonStrikerIndex] = [inn.nonStrikerIndex, inn.strikerIndex];
      const previousBowler = inn.bowlerIndex;
      inn.bowlerIndex = chooseNextBowler(previousBowler, inn.lastBowlerIndex);
      inn.lastBowlerIndex = previousBowler;
    }

    let inningsCompleted = false;
    let matchCompleted = false;
    const maxBalls = match.oversPerInnings * 6;

    if (inningsNumber === 1) {
      if (inn.legalBalls >= maxBalls || inn.wickets >= 10) {
        inningsCompleted = true;
        match.target = inn.runs + 1;
        match.currentInnings = 2;
        match.status = 'innings_break';
        inningsBreakTicks.set(matchId, INNINGS_BREAK_TICKS);
        // Reset per-innings DRS quotas while preserving Innings 1 review history
        if (drsState.enabled) {
          drsState = {
            ...drsState,
            battingRemaining: drsState.maxReviewsPerInnings,
            bowlingRemaining: drsState.maxReviewsPerInnings,
          };
          drsChanged = true;
        }
      }
    } else if (
      inn.runs >= match.target ||
      inn.legalBalls >= maxBalls ||
      inn.wickets >= 10
    ) {
      inningsCompleted = true;
      matchCompleted = true;
      match.status = 'completed';

      const firstInningsRuns = match.innings[0].runs;
      if (inn.runs >= match.target) {
        const wicketsLeft = 10 - inn.wickets;
        match.result = `${battingTeam.name} won by ${wicketsLeft} ${
          wicketsLeft === 1 ? 'wicket' : 'wickets'
        }`;
      } else if (inn.runs === firstInningsRuns) {
        match.result = 'Match tied';
      } else {
        const runsMargin = firstInningsRuns - inn.runs;
        match.result = `${bowlingTeam.name} won by ${runsMargin} ${
          runsMargin === 1 ? 'run' : 'runs'
        }`;
      }
    }

    // Persist Ball FIRST, then updated Match state.
    // Reconcile lastSeq if a previous partial write left a duplicate seq behind, and retry
    // match.save() once on transient failure so the simulator cannot stall permanently on E11000.
    const ballPayload = {
      matchId,
      cycle: match.cycle,
      seq,
      innings: inningsNumber,
      over,
      ballInOver,
      overLabel,
      batter,
      nonStriker,
      bowler,
      runsOffBat: outcome.runsOffBat,
      extraRuns: outcome.extraRuns,
      extraType: outcome.extraType,
      runs: totalRuns,
      isLegal: outcome.isLegal,
      isWicket: outcome.isWicket,
      dismissalType: outcome.dismissalType,
      description: outcome.description,
      commentary: '',
      commentarySource: null,
      scoreAfter,
      overCompleted,
      inningsCompleted,
      matchCompleted,
      timestamp: now,
    };
    if (skipListeners) {
      const baseCommentary = buildFallbackCommentary(ballPayload);
      ballPayload.commentary = drsNote ? `${drsNote} ${baseCommentary}` : baseCommentary;
      ballPayload.commentarySource = 'fallback';
    }

    let ballDoc;
    try {
      ballDoc = await Ball.create(ballPayload);
    } catch (err) {
      if (err?.code === 11000) {
        const latestBall = await Ball.findOne({ matchId })
          .sort({ seq: -1 })
          .select('seq')
          .lean();
        const reconciledBase = Math.max(match.lastSeq, latestBall?.seq ?? 0);
        const nextSeq = reconciledBase + 1;
        await Match.updateOne(
          { id: matchId, lastSeq: { $lt: reconciledBase } },
          { $set: { lastSeq: reconciledBase } }
        );
        match.lastSeq = nextSeq;
        ballPayload.seq = nextSeq;
        console.warn(
          `Simulator reconciled lastSeq for ${matchId} to ${reconciledBase} after E11000; retrying once with seq ${nextSeq}`
        );
        ballDoc = await Ball.create(ballPayload);
      } else {
        throw err;
      }
    }

    if (drsChanged) {
      match.drs = drsState;
      match.markModified('drs');
    }

    // AUD-05: Immediately compute & persist a deterministic 3-highlight innings summary
    // synchronously with the innings-ending save so rapid cycle resets can never lose it.
    let pendingDeterministicSummary = null;
    if (!Array.isArray(match.inningsSummaries)) {
      match.inningsSummaries = [];
    }
    if (
      inningsCompleted &&
      !match.inningsSummaries.some((s) => s.innings === inningsNumber)
    ) {
      const cycleBalls = await Ball.find({ matchId, cycle: match.cycle })
        .sort({ seq: 1 })
        .lean();
      const stats = buildMatchStats(match, cycleBalls);
      const deterministicSummary = buildDeterministicInningsSummary(
        stats,
        inningsNumber
      );
      match.inningsSummaries.push(deterministicSummary);
      match.markModified('inningsSummaries');
      pendingDeterministicSummary = serializeInningsSummary(deterministicSummary);
    }

    match.markModified('innings');
    try {
      await match.save();
    } catch (saveErr) {
      console.warn(
        `Retrying match.save() for ${matchId} after transient failure:`,
        saveErr?.message || 'Unknown error'
      );
      await match.save();
    }

    const serializedBall = serializeBall(ballDoc);
    const summary = computeMatchSummary(match);

    if (!skipListeners) {
      broadcastBall(matchId, serializedBall, summary);

      if (pendingDeterministicSummary) {
        broadcastEvent(matchId, {
          type: 'innings_summary',
          matchId,
          summary: pendingDeterministicSummary,
        });
      }

      // Fire M4/M6 hooks strictly asynchronously so live ball fan-out is never delayed.
      // Include inningsCompleted / matchCompleted so partial mid-over endings still settle.
      notifyListeners(ballListeners, { matchId, ball: serializedBall, match: summary });
      if (overCompleted || inningsCompleted || matchCompleted) {
        notifyListeners(overListeners, {
          matchId,
          cycle: match.cycle,
          innings: inningsNumber,
          over,
          ball: serializedBall,
          match: summary,
        });
      }

      // Optional async Groq enrichment: upgrades the already-persisted deterministic summary
      // ONLY if validation passes and the match is still on the same cycle.
      if (inningsCompleted) {
        void enrichInningsSummaryWithGroq({
          matchId,
          cycle: match.cycle,
          inningsNumber,
        });
      }
    }

    return { reset: false, ball: serializedBall, match: summary };
  });
}

async function enrichInningsSummaryWithGroq({
  matchId,
  cycle,
  inningsNumber,
}) {
  try {
    const currentMatch = await Match.findOne({ id: matchId }).lean();
    if (!currentMatch || currentMatch.cycle !== cycle) {
      return;
    }
    const existing = Array.isArray(currentMatch.inningsSummaries)
      ? currentMatch.inningsSummaries.find((s) => s.innings === inningsNumber)
      : null;
    if (existing?.source === 'groq') {
      return;
    }

    const cycleBalls = await Ball.find({ matchId, cycle }).sort({ seq: 1 }).lean();
    const enriched = await generateInningsSummary(
      currentMatch,
      cycleBalls,
      inningsNumber
    );

    if (enriched.source !== 'groq') {
      return;
    }

    const updateRes = await Match.updateOne(
      {
        id: matchId,
        cycle,
        'inningsSummaries.innings': inningsNumber,
      },
      { $set: { 'inningsSummaries.$': enriched } }
    );

    if (updateRes.modifiedCount > 0) {
      broadcastEvent(matchId, {
        type: 'innings_summary',
        matchId,
        summary: serializeInningsSummary(enriched),
      });
    }
  } catch (err) {
    console.error(
      `Failed to enrich innings summary (${matchId} inn ${inningsNumber}):`,
      err?.message || 'Unknown error'
    );
  }
}

function runMatchTick(matchId) {
  if (inFlightMatches.has(matchId)) {
    if (matchId === DEMO_MATCH_ID) {
      const elapsedMs = demoInFlightStartedAt
        ? Date.now() - demoInFlightStartedAt
        : 0;
      if (elapsedMs > DEMO_STUCK_LOCK_MS) {
        console.warn(
          `Demo tick still in flight after ${elapsedMs}ms; queuing single catch-up tick`
        );
      }
      // Coalesce overlapping demo ticks into one immediate catch-up tick after current write settles
      demoTickQueued = true;
    }
    return Promise.resolve();
  }
  inFlightMatches.add(matchId);
  if (matchId === DEMO_MATCH_ID) {
    demoInFlightStartedAt = Date.now();
  }
  return bowlNextBall(matchId, { fromTimer: true })
    .catch((err) => {
      console.error(`Simulator tick error (${matchId}):`, err.message);
    })
    .finally(() => {
      inFlightMatches.delete(matchId);
      if (matchId === DEMO_MATCH_ID) {
        demoInFlightStartedAt = 0;
        if (demoTickQueued && simulatorTimer) {
          demoTickQueued = false;
          setImmediate(() => {
            if (simulatorTimer) {
              void runMatchTick(DEMO_MATCH_ID);
            }
          });
        }
      }
    });
}

export function startSimulator() {
  if (simulatorTimer) {
    return;
  }
  demoTickQueued = false;

  simulatorTimer = setInterval(() => {
    // Give `demo` its own non-starvable execution path so slow secondary matches
    // can never delay its <= 3s live delivery cadence
    void runMatchTick(DEMO_MATCH_ID);

    const activeSecondaryIds = SECONDARY_MATCH_IDS.filter(
      (id) => getRoomSize(id) > 0
    );
    if (activeSecondaryIds.length > 0) {
      void Promise.allSettled(activeSecondaryIds.map((id) => runMatchTick(id)));
    }
  }, TICK_INTERVAL_MS);
}

export function stopSimulator() {
  demoTickQueued = false;
  if (simulatorTimer) {
    clearInterval(simulatorTimer);
    simulatorTimer = null;
  }
}
