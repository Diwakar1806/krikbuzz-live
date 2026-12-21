import mongoose from 'mongoose';
import { BUCKETS } from '../utils/predictions.js';

const predictionSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    cycle: { type: Number, required: true, default: 1 },
    innings: { type: Number, enum: [1, 2], required: true },
    // 1-indexed over number (over 1 covers 0.1-0.6), matching Ball.over
    over: { type: Number, required: true, min: 1 },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // Snapshot for leaderboard display without exposing user emails
    userName: { type: String, required: true, trim: true },
    bucket: { type: String, enum: BUCKETS, required: true },
    settled: { type: Boolean, default: false },
    actualRuns: { type: Number, default: null },
    actualBucket: { type: String, enum: [...BUCKETS, null], default: null },
    points: { type: Number, default: 0 },
    settledAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Prevent duplicate predictions per fan for the same over in a match cycle
predictionSchema.index(
  { matchId: 1, cycle: 1, innings: 1, over: 1, userId: 1 },
  { unique: true }
);
predictionSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1, settled: 1 });
predictionSchema.index({ matchId: 1, settled: 1 });

const Prediction = mongoose.model('Prediction', predictionSchema);

export default Prediction;
