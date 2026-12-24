import mongoose from 'mongoose';

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    shortName: { type: String, required: true, trim: true },
    players: { type: [String], required: true, default: [] },
  },
  { _id: false }
);

const inningsSchema = new mongoose.Schema(
  {
    battingTeamIndex: { type: Number, required: true },
    bowlingTeamIndex: { type: Number, required: true },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    extras: {
      wides: { type: Number, default: 0 },
      noballs: { type: Number, default: 0 },
    },
    strikerIndex: { type: Number, default: 0 },
    nonStrikerIndex: { type: Number, default: 1 },
    nextBatterIndex: { type: Number, default: 2 },
    bowlerIndex: { type: Number, default: 10 },
    lastBowlerIndex: { type: Number, default: -1 },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    format: { type: String, default: 'T20' },
    ballType: { type: String, enum: ['red', 'white', 'pink'] },
    category: { type: String, enum: ['men', 'women'], default: 'men' },
    oversPerInnings: { type: Number, default: 20 },
    status: {
      type: String,
      enum: ['live', 'innings_break', 'completed'],
      default: 'live',
    },
    // Increments each time the demo match loops; lastSeq NEVER resets
    cycle: { type: Number, default: 1 },
    currentInnings: { type: Number, enum: [1, 2], default: 1 },
    target: { type: Number, default: null },
    result: { type: String, default: '' },
    tossText: { type: String, default: '' },
    teams: { type: [teamSchema], required: true, default: [] },
    innings: { type: [inningsSchema], required: true, default: [] },
    // Strictly increasing integer per matchId across all cycles for replay cursors
    lastSeq: { type: Number, default: 0 },
    lastBallAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const Match = mongoose.model('Match', matchSchema);

export default Match;
