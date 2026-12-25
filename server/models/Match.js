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

const reviewEventSchema = new mongoose.Schema(
  {
    reviewNumber: { type: Number, required: true },
    innings: { type: Number, enum: [1, 2], required: true },
    over: { type: Number, required: true },
    ballInOver: { type: Number, required: true },
    overLabel: { type: String, required: true },
    seq: { type: Number, required: true },
    batter: { type: String, required: true },
    bowler: { type: String, required: true },
    takenByRole: { type: String, enum: ['batting', 'bowling'], required: true },
    takenByTeam: { type: String, required: true },
    takenByShort: { type: String, required: true },
    outcome: { type: String, enum: ['successful', 'unsuccessful'], required: true },
    retained: { type: Boolean, required: true },
    beforeStatement: { type: String, required: true },
    afterStatement: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const drsSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean, default: true },
    maxReviewsPerInnings: { type: Number, default: 2, min: 0, max: 5 },
    battingRemaining: { type: Number, default: 2 },
    bowlingRemaining: { type: Number, default: 2 },
    reviews: { type: [reviewEventSchema], default: [] },
  },
  { _id: false }
);

const inningsSummaryHighlightSchema = new mongoose.Schema(
  {
    innings: { type: Number, enum: [1, 2], required: true },
    teamName: { type: String, required: true, trim: true },
    scoreSummary: { type: String, required: true, trim: true },
    highlights: { type: [String], required: true, default: [] },
    source: { type: String, enum: ['groq', 'local'], default: 'local' },
    generatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    leagueName: { type: String, default: '', trim: true },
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
    drs: {
      type: drsSchema,
      default: () => ({
        enabled: true,
        maxReviewsPerInnings: 2,
        battingRemaining: 2,
        bowlingRemaining: 2,
        reviews: [],
      }),
    },
    inningsSummaries: { type: [inningsSummaryHighlightSchema], default: [] },
    // Strictly increasing integer per matchId across all cycles for replay cursors
    lastSeq: { type: Number, default: 0 },
    lastBallAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const Match = mongoose.model('Match', matchSchema);

export default Match;
