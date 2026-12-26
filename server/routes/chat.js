import { Router } from 'express';
import Match from '../models/Match.js';
import ChatMessage from '../models/ChatMessage.js';
import { requireAuth } from '../middleware/auth.js';
import { createUserRateLimiter } from '../middleware/rateLimit.js';
import { moderateMessage } from '../services/moderation.js';
import { broadcastEvent } from '../services/wsHub.js';

const router = Router();
const chatLimiter = createUserRateLimiter({ max: 5, windowMs: 10_000 });
const ZERO_WIDTH_PATTERN = /[\u200B-\u200D\u2060\uFEFF]/g;

function serializeMessage(doc) {
  return {
    id: doc._id.toString(),
    matchId: doc.matchId,
    userId: doc.userId.toString(),
    userName: doc.userName,
    userRole: doc.userRole,
    text: doc.text,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : new Date(doc.createdAt).toISOString(),
  };
}

router.get('/:id/chat', async (req, res) => {
  try {
    const { id } = req.params;
    const exists = await Match.exists({ id });
    if (!exists) {
      return res.status(404).json({ error: 'Match not found' });
    }

    const rawLimit = req.query.limit;
    let limit = 50;
    if (rawLimit !== undefined && rawLimit !== '') {
      if (typeof rawLimit !== 'string' || !/^\d+$/.test(rawLimit)) {
        return res.status(400).json({ error: 'Invalid limit parameter' });
      }
      const parsedLimit = Number(rawLimit);
      if (!Number.isSafeInteger(parsedLimit) || parsedLimit <= 0 || parsedLimit > 100) {
        return res.status(400).json({ error: 'Invalid limit parameter' });
      }
      limit = parsedLimit;
    }

    const latest = await ChatMessage.find({ matchId: id })
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit)
      .lean();

    const messages = latest.reverse().map(serializeMessage);
    return res.status(200).json({ messages });
  } catch (err) {
    console.error('GET /api/matches/:id/chat error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Rate limiter runs BEFORE validation and Groq moderation to protect API quota from bursts
router.post('/:id/chat', requireAuth, chatLimiter, async (req, res) => {
  try {
    const { id } = req.params;
    const exists = await Match.exists({ id });
    if (!exists) {
      return res.status(404).json({ error: 'Match not found' });
    }

    const text =
      typeof req.body?.text === 'string'
        ? req.body.text.replace(ZERO_WIDTH_PATTERN, '').trim()
        : '';
    if (text.length < 1 || text.length > 300) {
      return res.status(400).json({
        error: 'Message text must be between 1 and 300 characters',
      });
    }

    const verdict = await moderateMessage(text);
    if (verdict.unavailable) {
      return res.status(503).json({
        error:
          'Chat moderation is temporarily busy reviewing this message. Please rephrase or try again shortly.',
      });
    }
    if (!verdict.allowed) {
      return res.status(422).json({
        error: 'Message blocked by moderation',
        reason: verdict.reason,
      });
    }

    const doc = await ChatMessage.create({
      matchId: id,
      userId: req.user.id,
      userName: req.user.name,
      userRole: req.user.role,
      text,
    });

    const message = serializeMessage(doc);
    broadcastEvent(id, { type: 'chat', message });

    return res.status(201).json({ message });
  } catch (err) {
    console.error('POST /api/matches/:id/chat error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
