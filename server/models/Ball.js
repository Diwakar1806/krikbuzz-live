import mongoose from 'mongoose';

const scoreAfterSchema = new mongoose.Schema(
  {
    runs: { type: Number, required: true },
    wickets: { type: Number, required: true },
    legalBalls: { type: Number, required: true },
    overs: { type: String, required: true },
    runRate: { type: Number, required: true },
  },
  { _id: false }
);

const ballSchema = new mongoose.Schema({
  matchId: { type: String, required: true, index: true },
  cycle: { type: Number, required: true, default: 1 },
  seq: { type: Number, required: true },
  innings: { type: Number, enum: [1, 2], required: true },
  // 1-indexed over number (over 1 covers 0.1-0.6; aligns with M4 predictions)
  over: { type: Number, required: true },
  ballInOver: { type: Number, required: true },
  overLabel: { type: String, required: true },
  batter: { type: String, required: true },
  nonStriker: { type: String, required: true },
  bowler: { type: String, required: true },
  runsOffBat: { type: Number, required: true, default: 0 },
  extraRuns: { type: Number, required: true, default: 0 },
  extraType: {
    type: String,
    enum: ['none', 'wide', 'noball'],
    default: 'none',
  },
  runs: { type: Number, required: true },
  isLegal: { type: Boolean, required: true },
  isWicket: { type: Boolean, required: true, default: false },
  dismissalType: {
    type: String,
    enum: ['caught', 'bowled', 'lbw', 'runout', null],
    default: null,
  },
  description: { type: String, default: '' },
  // Populated asynchronously later in M6 so live ball delivery never waits on the LLM
  commentary: { type: String, default: '' },
  commentarySource: {
    type: String,
    enum: ['groq', 'fallback', null],
    default: null,
  },
  scoreAfter: { type: scoreAfterSchema, required: true },
  overCompleted: { type: Boolean, default: false },
  inningsCompleted: { type: Boolean, default: false },
  matchCompleted: { type: Boolean, default: false },
  timestamp: { type: Date, default: Date.now },
});

// Guarantee strictly unique sequence numbers per match
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1 });

const Ball = mongoose.model('Ball', ballSchema);

export default Ball;
