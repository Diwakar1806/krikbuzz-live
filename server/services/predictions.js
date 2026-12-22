import Ball from '../models/Ball.js';
import Prediction from '../models/Prediction.js';
import { runsToBucket, scorePrediction } from '../utils/predictions.js';
import { broadcastEvent } from './wsHub.js';

/**
 * Settle all unsettled predictions for a completed over.
 * Matches the callback payload emitted by simulator.onOverCompleted:
 * { matchId, cycle, innings, over, ball, match }.
 */
export async function scoreCompletedOver(payload) {
  try {
    const { matchId, cycle, innings, over } = payload || {};
    if (!matchId || !cycle || !innings || !over) {
      return;
    }

    const pending = await Prediction.find({
      matchId,
      cycle,
      innings,
      over,
      settled: false,
    }).lean();

    // Fast no-op when no fans predicted this over
    if (pending.length === 0) {
      return;
    }

    // Sum every delivery in the over including wides and no-balls
    const balls = await Ball.find({ matchId, cycle, innings, over })
      .select('runs')
      .lean();
    const actualRuns = balls.reduce((sum, b) => sum + (b.runs || 0), 0);
    const actualBucket = runsToBucket(actualRuns);
    const settledAt = new Date();

    // Bulk idempotent update: conditional settled:false filter prevents double-scoring on retries
    const ops = pending.map((pred) => {
      const points = scorePrediction(pred.bucket, actualBucket);
      return {
        updateOne: {
          filter: { _id: pred._id, settled: false },
          update: {
            $set: {
              settled: true,
              actualRuns,
              actualBucket,
              points,
              settledAt,
            },
          },
        },
      };
    });

    const bulkResult = await Prediction.bulkWrite(ops, { ordered: false });
    const scoredCount = bulkResult.modifiedCount ?? 0;

    if (scoredCount > 0) {
      broadcastEvent(matchId, {
        type: 'over_scored',
        matchId,
        cycle,
        innings,
        over,
        actualRuns,
        actualBucket,
        scoredCount,
      });
    }
  } catch (err) {
    console.error('scoreCompletedOver error:', err.message);
  }
}

/**
 * Aggregate ranked fan leaderboard across all cycles so demo resets never wipe points.
 */
export async function getLeaderboard(matchId) {
  const rows = await Prediction.aggregate([
    { $match: { matchId, settled: true } },
    { $sort: { settledAt: 1, _id: 1 } },
    {
      $group: {
        _id: '$userId',
        name: { $last: '$userName' },
        points: { $sum: '$points' },
        exactHits: {
          $sum: { $cond: [{ $eq: ['$points', 10] }, 1, 0] },
        },
        adjacentHits: {
          $sum: { $cond: [{ $eq: ['$points', 3] }, 1, 0] },
        },
        totalPredictions: { $sum: 1 },
      },
    },
    { $sort: { points: -1, exactHits: -1, name: 1 } },
    { $limit: 100 },
  ]);

  // Standard tie-aware competition ranking (1, 1, 3)
  let currentRank = 0;
  return rows.map((row, idx) => {
    const prev = rows[idx - 1];
    if (!prev || prev.points !== row.points || prev.exactHits !== row.exactHits) {
      currentRank = idx + 1;
    }
    return {
      rank: currentRank,
      userId: row._id.toString(),
      name: row.name,
      points: row.points,
      exactHits: row.exactHits,
      adjacentHits: row.adjacentHits,
      totalPredictions: row.totalPredictions,
    };
  });
}
