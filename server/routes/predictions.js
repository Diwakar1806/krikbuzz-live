import { Router } from 'express';
import Match from '../models/Match.js';
import Ball from '../models/Ball.js';
import Prediction from '../models/Prediction.js';
import { requireAuth } from '../middleware/auth.js';
import { isValidBucket } from '../utils/predictions.js';
import { getLeaderboard } from '../services/predictions.js';

const router = Router();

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

    const innings = Number(req.body?.innings);
    const over = Number(req.body?.over);
    const bucket = typeof req.body?.bucket === 'string' ? req.body.bucket.trim() : '';

    if (!Number.isInteger(innings) || (innings !== 1 && innings !== 2)) {
      return res.status(400).json({ error: 'Innings must be 1 or 2' });
    }
    if (!Number.isInteger(over) || over < 1 || over > match.oversPerInnings) {
      return res.status(400).json({
        error: `Over must be an integer between 1 and ${match.oversPerInnings}`,
      });
    }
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

    return res.status(201).json({
      prediction: {
        id: prediction._id.toString(),
        matchId: prediction.matchId,
        cycle: prediction.cycle,
        innings: prediction.innings,
        over: prediction.over,
        bucket: prediction.bucket,
        settled: prediction.settled,
        points: prediction.points,
        createdAt: prediction.createdAt.toISOString(),
      },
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

    const docs = await Prediction.find({ matchId: id, userId: req.user.id })
      .sort({ createdAt: -1 })
      .lean();
    const totalPoints = docs.reduce(
      (sum, doc) => sum + (doc.settled ? doc.points || 0 : 0),
      0
    );

    return res.status(200).json({
      predictions: docs.map(serializePrediction),
      totalPoints,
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
