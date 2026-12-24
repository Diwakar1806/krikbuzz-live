import { Router } from 'express';
import Match from '../models/Match.js';
import Ball from '../models/Ball.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { computeMatchSummary, serializeBall } from '../utils/scorecard.js';
import { bowlNextBall } from '../services/simulator.js';

const router = Router();
const MAX_LIMIT = 1000;
const MATCH_ORDER = [
  'demo',
  'test-red',
  'dn-test-pink',
  'womens-t20',
  'challenger-t20',
  'domestic-t20',
  'completed-kpl-1',
  'completed-wtc-1',
  'completed-wpl-1',
  'completed-odi-w-1',
];

function matchSortRank(id) {
  const idx = MATCH_ORDER.indexOf(id);
  return idx === -1 ? MATCH_ORDER.length : idx;
}

router.get('/', async (req, res) => {
  try {
    const matches = await Match.find().lean();
    matches.sort(
      (a, b) =>
        matchSortRank(a.id) - matchSortRank(b.id) || a.id.localeCompare(b.id)
    );
    return res.status(200).json({ matches: matches.map(computeMatchSummary) });
  } catch (err) {
    console.error('GET /api/matches error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const match = await Match.findOne({ id: req.params.id }).lean();
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }
    return res.status(200).json({ match: computeMatchSummary(match) });
  } catch (err) {
    console.error('GET /api/matches/:id error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id/balls', async (req, res) => {
  try {
    const { id } = req.params;
    const exists = await Match.exists({ id });
    if (!exists) {
      return res.status(404).json({ error: 'Match not found' });
    }

    const rawSince = req.query.since;
    const hasSince = rawSince !== undefined && rawSince !== '';
    let since = 0;

    if (hasSince) {
      if (typeof rawSince !== 'string' || !/^\d+$/.test(rawSince)) {
        return res.status(400).json({ error: 'Invalid since parameter' });
      }
      since = Number(rawSince);
      if (!Number.isSafeInteger(since) || since < 0) {
        return res.status(400).json({ error: 'Invalid since parameter' });
      }
    }

    const rawLimit = req.query.limit;
    let limit = null;
    if (rawLimit !== undefined && rawLimit !== '') {
      if (typeof rawLimit !== 'string' || !/^\d+$/.test(rawLimit)) {
        return res.status(400).json({ error: 'Invalid limit parameter' });
      }
      const parsedLimit = Number(rawLimit);
      if (!Number.isSafeInteger(parsedLimit) || parsedLimit <= 0) {
        return res.status(400).json({ error: 'Invalid limit parameter' });
      }
      limit = Math.min(parsedLimit, MAX_LIMIT);
    }

    let docs;
    if (!hasSince && limit !== null) {
      // Return the most recent `limit` balls ordered ascending by seq
      const latest = await Ball.find({ matchId: id })
        .sort({ seq: -1 })
        .limit(limit)
        .lean();
      docs = latest.reverse();
    } else {
      const query = Ball.find({ matchId: id, seq: { $gt: since } }).sort({ seq: 1 });
      if (limit !== null) {
        query.limit(limit);
      }
      docs = await query.lean();
    }

    return res.status(200).json({ balls: docs.map(serializeBall) });
  } catch (err) {
    console.error('GET /api/matches/:id/balls error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/simulate', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const exists = await Match.exists({ id });
    if (!exists) {
      return res.status(404).json({ error: 'Match not found' });
    }

    const result = await bowlNextBall(id);
    if (!result) {
      return res.status(404).json({ error: 'Match not found' });
    }

    return res.status(200).json({ ball: result.ball, match: result.match });
  } catch (err) {
    console.error('POST /api/matches/:id/simulate error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
