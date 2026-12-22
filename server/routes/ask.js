import { Router } from 'express';
import { createUserRateLimiter } from '../middleware/rateLimit.js';
import { getMatchScorecard, answerMatchQuestion } from '../services/ai.js';

const router = Router();
const ZERO_WIDTH_PATTERN = /[\u200B-\u200D\u2060\uFEFF]/g;
// Protects Groq quota on public /ask while comfortably allowing contract tests
const askLimiter = createUserRateLimiter({
  max: 12,
  windowMs: 60_000,
  label: 'questions',
});

router.get('/:id/scorecard', async (req, res) => {
  try {
    const scorecard = await getMatchScorecard(req.params.id);
    if (!scorecard) {
      return res.status(404).json({ error: 'Match not found' });
    }
    return res.status(200).json({ scorecard });
  } catch (err) {
    console.error('GET /api/matches/:id/scorecard error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/:id/ask', askLimiter, async (req, res) => {
  try {
    const question =
      typeof req.body?.question === 'string'
        ? req.body.question.replace(ZERO_WIDTH_PATTERN, '').trim()
        : '';
    if (!question || question.length > 400) {
      return res
        .status(400)
        .json({ error: 'Question must be between 1 and 400 characters' });
    }

    const result = await answerMatchQuestion(req.params.id, question);
    if (!result) {
      return res.status(404).json({ error: 'Match not found' });
    }

    return res.status(200).json({
      answer: result.answer,
      source: result.source,
      grounded: result.grounded,
    });
  } catch (err) {
    console.error('POST /api/matches/:id/ask error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
