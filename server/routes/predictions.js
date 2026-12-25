import { Router } from 'express';
import mongoose from 'mongoose';
import Match from '../models/Match.js';
import Ball from '../models/Ball.js';
import Prediction from '../models/Prediction.js';
import { requireAuth } from '../middleware/auth.js';
import { isValidBucket } from '../utils/predictions.js';
import { getLeaderboard } from '../services/predictions.js';

const router = Router();
const MAX_MY_PREDICTIONS = 200;

function serializePrediction(doc) {
  return {
    id: doc._id.toString(),
    matchId: doc.matchId,
    cycle: doc.cycle,
    innings: doc.innings,
    over: doc.over,
    bucket: doc.bucket,
    settled: Boolean(doc.settled),
    actualRuns: doc.actualRuns ?? null,
    actualBucket: doc.actualBucket ?? null,
    points: doc.points ?? 0,
    settledAt: doc.settledAt instanceof Date ? doc.settledAt.toISOString() : doc.settledAt ?? null,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt ?? null,
  };
}

router.post('/:id/predictions', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const match = await Match.findOne({ id }).lean();
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }

    if (match.status === 'completed') {
      return res.status(409).json({
        error: 'Match completed; wait for the next cycle to predict',
      });
    }

    const rawInnings = req.body?.innings;
    const rawOver = req.body?.over;
    const bucket = typeof req.body?.bucket === 'string' ? req.body.bucket.trim() : '';

    if (
      typeof rawInnings !== 'number' ||
      !Number.isInteger(rawInnings) ||
      (rawInnings !== 1 && rawInnings !== 2)
    ) {
      return res.status(400).json({ error: 'Innings must be 1 or 2' });
    }
    if (
      typeof rawOver !== 'number' ||
      !Number.isInteger(rawOver) ||
      rawOver < 1 ||
      rawOver > match.oversPerInnings
    ) {
      return res.status(400).json({
        error: `Over must be an integer between 1 and ${match.oversPerInnings}`,
      });
    }
    const innings = rawInnings;
    const over = rawOver;
    if (!isValidBucket(bucket)) {
      return res.status(400).json({
        error: 'Bucket must be one of: 0-5, 6-10, 11+',
      });
    }

    // Strict server-side over lock: reject past innings, completed overs,
    // and any over where even an illegal ball (wide/no-ball) has already been bowled
    if (innings < match.currentInnings) {
      return res.status(409).json({
        error: 'Innings already finished; over is locked',
      });
    }

    if (innings === match.currentInnings) {
      const completedOvers = Math.floor(
        (match.innings[innings - 1]?.legalBalls || 0) / 6
      );
      if (over <= completedOvers) {
        return res.status(409).json({
          error: 'Over has already finished and is locked',
        });
      }

      const overStarted = await Ball.exists({
        matchId: id,
        cycle: match.cycle,
        innings,
        over,
      });
      if (overStarted) {
        return res.status(409).json({
          error: 'Over has already started and is locked',
        });
      }
    }

    const prediction = await Prediction.create({
      matchId: id,
      cycle: match.cycle,
      innings,
      over,
      userId: req.user.id,
      userName: req.user.name,
      bucket,
    });

    // Narrow TOCTOU guard: re-check both match lifecycle (cycle reset / innings transition)
    // and whether the simulator bowled ball 1 concurrently during Prediction.create
    const [latestMatch, startedConcurrently] = await Promise.all([
      Match.findOne({ id }).select('cycle currentInnings status').lean(),
      innings === match.currentInnings
        ? Ball.exists({ matchId: id, cycle: match.cycle, innings, over })
        : Promise.resolve(false),
    ]);

    if (
      !latestMatch ||
      latestMatch.cycle !== match.cycle ||
      latestMatch.currentInnings !== match.currentInnings ||
      latestMatch.status !== match.status
    ) {
      await Prediction.deleteOne({ _id: prediction._id, settled: false });
      return res.status(409).json({
        error: 'Match state changed while placing prediction; please retry for the current over.',
      });
    }

    if (startedConcurrently) {
      await Prediction.deleteOne({ _id: prediction._id, settled: false });
      return res.status(409).json({
        error: 'Over has already started and is locked',
      });
    }

    return res.status(201).json({
      prediction: serializePrediction(prediction),
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        error: 'You already submitted a prediction for this over',
      });
    }
    console.error('POST /api/matches/:id/predictions error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id/predictions/me', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const exists = await Match.exists({ id });
    if (!exists) {
      return res.status(404).json({ error: 'Match not found' });
    }

    if (!mongoose.isValidObjectId(req.user.id)) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
    const userObjectId = new mongoose.Types.ObjectId(req.user.id);

    // Cap returned list for UI/bandwidth safety while aggregating true totals across all cycles
    const [docs, summaryAgg] = await Promise.all([
      Prediction.find({ matchId: id, userId: userObjectId })
        .sort({ createdAt: -1, _id: -1 })
        .limit(MAX_MY_PREDICTIONS)
        .lean(),
      Prediction.aggregate([
        { $match: { matchId: id, userId: userObjectId } },
        {
          $group: {
            _id: null,
            totalCount: { $sum: 1 },
            totalPoints: {
              $sum: {
                $cond: [{ $eq: ['$settled', true] }, { $ifNull: ['$points', 0] }, 0],
              },
            },
          },
        },
      ]),
    ]);
    const totalPoints = summaryAgg[0]?.totalPoints ?? 0;
    const totalCount = summaryAgg[0]?.totalCount ?? 0;

    return res.status(200).json({
      predictions: docs.map(serializePrediction),
      totalPoints,
      totalCount,
    });
  } catch (err) {
    console.error('GET /api/matches/:id/predictions/me error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id/leaderboard', async (req, res) => {
  try {
    const { id } = req.params;
    const exists = await Match.exists({ id });
    if (!exists) {
      return res.status(404).json({ error: 'Match not found' });
    }

    const leaderboard = await getLeaderboard(id);
    return res.status(200).json({ leaderboard });
  } catch (err) {
    console.error('GET /api/matches/:id/leaderboard error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
