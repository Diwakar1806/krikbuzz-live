// Auth contracts (server/routes/auth.js)
export type UserRole = 'fan' | 'admin';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export interface MeResponse {
  user: AuthUser;
}

export interface SignupPayload {
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

// Match & score contracts (server/utils/scorecard.js)
export type MatchStatus = 'live' | 'innings_break' | 'completed';
export type BallType = 'red' | 'white' | 'pink';
export type MatchCategory = 'men' | 'women';

export interface TeamInfo {
  name: string;
  shortName: string;
  players: string[];
}

export interface ExtrasSummary {
  wides: number;
  noballs: number;
  total: number;
}

export interface InningsSummary {
  battingTeam: string;
  bowlingTeam: string;
  shortName: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  extras: ExtrasSummary;
}

export interface DrsReviewEvent {
  reviewNumber: number;
  innings: 1 | 2;
  over: number;
  ballInOver: number;
  overLabel: string;
  seq: number;
  batter: string;
  bowler: string;
  takenByRole: 'batting' | 'bowling';
  takenByTeam: string;
  takenByShort: string;
  outcome: 'successful' | 'unsuccessful';
  retained: boolean;
  beforeStatement: string;
  afterStatement: string;
  createdAt: string;
}

export interface MatchDrsState {
  enabled: boolean;
  maxReviewsPerInnings: number;
  battingRemaining: number;
  bowlingRemaining: number;
  reviews: DrsReviewEvent[];
}

export interface AiInningsSummary {
  innings: 1 | 2;
  teamName: string;
  scoreSummary: string;
  highlights: string[];
  source: 'groq' | 'local';
  generatedAt: string;
}

export interface MatchSummary {
  id: string;
  title: string;
  format: string;
  ballType?: BallType;
  category?: MatchCategory;
  oversPerInnings: number;
  status: MatchStatus;
  cycle: number;
  currentInnings: 1 | 2;
  target: number | null;
  result: string;
  tossText: string;
  teams: TeamInfo[];
  lastSeq: number;
  lastBallAt: string | null;
  striker: string;
  nonStriker: string;
  bowler: string;
  innings: InningsSummary[];
  drs?: MatchDrsState;
  inningsSummaries?: AiInningsSummary[];
}

// Ball contracts (server/utils/scorecard.js serializeBall)
export type ExtraType = 'none' | 'wide' | 'noball';
export type DismissalType = 'caught' | 'bowled' | 'lbw' | 'runout' | null;

export interface BallScoreAfter {
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
}

export interface Ball {
  matchId: string;
  cycle: number;
  seq: number;
  innings: 1 | 2;
  over: number;
  ballInOver: number;
  overLabel: string;
  batter: string;
  nonStriker: string;
  bowler: string;
  runsOffBat: number;
  extraRuns: number;
  extraType: ExtraType;
  runs: number;
  isLegal: boolean;
  isWicket: boolean;
  dismissalType: DismissalType;
  description: string;
  commentary: string;
  commentarySource?: AiSource | null;
  scoreAfter: BallScoreAfter;
  overCompleted: boolean;
  inningsCompleted: boolean;
  matchCompleted: boolean;
  timestamp: string;
}

// Scorecard contracts (server/utils/matchStats.js buildMatchStats)
export interface ChaseInfo {
  target: number;
  runsNeeded: number;
  ballsRemaining: number;
  requiredRunRate: number | null;
}

export interface BatterRow {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissal: string | null;
  currentlyBatting: boolean;
}

export interface BowlerRow {
  name: string;
  legalBalls: number;
  overs: string;
  runsConceded: number;
  wickets: number;
  wides: number;
  noballs: number;
  economy: number;
}

export interface OverBreakdown {
  over: number;
  runs: number;
  wickets: number;
  legalBalls: number;
  extras: number;
  summary: string;
}

export interface FallOfWicket {
  wicketNumber: number;
  batter: string;
  dismissal: string;
  bowler: string;
  overLabel: string;
  score: string;
  seq: number;
}

export interface TopScorer {
  name: string;
  team: string;
  innings: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
}

export interface TopWicketTaker {
  name: string;
  team: string;
  innings: number;
  wickets: number;
  runsConceded: number;
  overs: string;
  economy: number;
}

export interface InningsScorecard {
  inningsNumber: number;
  battingTeam: string;
  bowlingTeam: string;
  shortName: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  extras: ExtrasSummary;
  fours: number;
  sixes: number;
  batting: BatterRow[];
  bowling: BowlerRow[];
  oversBreakdown: OverBreakdown[];
  fallOfWickets: FallOfWicket[];
  topBatter: BatterRow | null;
  topBowler: BowlerRow | null;
}

export interface CompactRecentBall {
  seq: number;
  innings: 1 | 2;
  over: number;
  overLabel: string;
  batter: string;
  bowler: string;
  runs: number;
  runsOffBat: number;
  extraType: ExtraType;
  isWicket: boolean;
  dismissalType: DismissalType;
  description: string;
  scoreAfter: BallScoreAfter;
}

export interface MatchScorecard {
  id: string;
  title: string;
  format: string;
  ballType?: BallType;
  oversPerInnings: number;
  status: MatchStatus;
  cycle: number;
  currentInnings: 1 | 2;
  tossText: string;
  result: string;
  target: number | null;
  lastSeq: number;
  teams: TeamInfo[];
  striker: string;
  nonStriker: string;
  bowler: string;
  chase: ChaseInfo | null;
  innings: InningsScorecard[];
  topScorer: TopScorer | null;
  topWicketTaker: TopWicketTaker | null;
  recentBalls: CompactRecentBall[];
}

// Predictions & Leaderboard contracts (M4)
export type PredictionBucket = '0-5' | '6-10' | '11+';

export interface Prediction {
  id: string;
  matchId: string;
  cycle: number;
  innings: 1 | 2;
  over: number;
  bucket: PredictionBucket;
  settled: boolean;
  actualRuns?: number | null;
  actualBucket?: PredictionBucket | null;
  points: number;
  settledAt?: string | null;
  createdAt: string;
}

export interface MyPredictionsResponse {
  predictions: Prediction[];
  totalPoints: number;
  totalCount?: number;
}

export interface CreatePredictionPayload {
  innings: 1 | 2;
  over: number;
  bucket: PredictionBucket;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  points: number;
  exactHits: number;
  adjacentHits: number;
  totalPredictions: number;
}

// Chat contracts (M5)
export interface ChatMessage {
  id: string;
  matchId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  text: string;
  createdAt: string;
}

export interface SendChatResponse {
  message: ChatMessage;
}

// AI contracts (M6)
export type AiSource = 'groq' | 'fallback' | 'guardrail';

export interface AskResponse {
  answer: string;
  source: AiSource;
  grounded: boolean;
}

// Health contract
export interface HealthResponse {
  status: string;
}

// WebSocket protocol (server/services/wsHub.js & event broadcasters)
export interface WsBallMessage extends Ball {
  type: 'ball';
  // Live broadcasts attach `score`; replayed balls from MongoDB omit it
  score?: MatchSummary;
}

export interface WsReplayDoneMessage {
  type: 'replay_done';
  matchId: string;
  lastSeq: number;
}

export interface WsSnapshotMessage {
  type: 'snapshot';
  match: MatchSummary | null;
  lastSeq: number;
}

export interface WsCommentaryMessage {
  type: 'commentary';
  matchId: string;
  seq: number;
  commentary: string;
  source: AiSource;
}

export interface WsChatMessage {
  type: 'chat';
  message: ChatMessage;
}

export interface WsOverScoredMessage {
  type: 'over_scored';
  matchId: string;
  cycle: number;
  innings: 1 | 2;
  over: number;
  actualRuns: number;
  actualBucket: PredictionBucket;
  scoredCount: number;
}

export interface WsMatchResetMessage {
  type: 'match_reset';
  match: MatchSummary;
}

export interface WsInningsSummaryMessage {
  type: 'innings_summary';
  matchId: string;
  summary: AiInningsSummary;
}

export type WsServerMessage =
  | WsBallMessage
  | WsReplayDoneMessage
  | WsSnapshotMessage
  | WsCommentaryMessage
  | WsChatMessage
  | WsOverScoredMessage
  | WsMatchResetMessage
  | WsInningsSummaryMessage;

// UI helper types
export type ConnectionState =
  | 'connecting'
  | 'replaying'
  | 'live'
  | 'reconnecting'
  | 'offline';

export type AppTab = 'live' | 'scorecard' | 'predict' | 'chat' | 'ask';
