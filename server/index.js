import http from 'node:http';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { WebSocketServer } from 'ws';
import bcrypt from 'bcryptjs';
import User from './models/User.js';
import authRouter from './routes/auth.js';
import matchesRouter from './routes/matches.js';
import predictionsRouter from './routes/predictions.js';
import chatRouter from './routes/chat.js';
import askRouter from './routes/ask.js';
import rulesRouter from './routes/rules.js';
import stadiumsRouter from './routes/stadiums.js';
import * as wsHub from './services/wsHub.js';
import { scoreCompletedOver } from './services/predictions.js';
import { generateAndBroadcastCommentary } from './services/ai.js';
import {
  ensureDemoMatch,
  getMatchSummary,
  onBallBowled,
  onOverCompleted,
  startSimulator,
  stopSimulator,
} from './services/simulator.js';

dotenv.config();

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI;

function parseAllowedOrigins() {
  const raw = process.env.CORS_ORIGINS;
  if (typeof raw === 'string' && raw.trim()) {
    return new Set(
      raw
        .split(',')
        .map((origin) => origin.trim().replace(/\/+$/, ''))
        .filter(Boolean)
    );
  }
  if (process.env.NODE_ENV !== 'production') {
    return new Set(['http://localhost:5173', 'http://localhost:4173']);
  }
  return new Set();
}

const allowedOrigins = parseAllowedOrigins();

const app = express();
// Honor Render's reverse proxy header so req.ip reflects the real client IP for rate limiting
app.set('trust proxy', 1);
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains'
    );
  }
  next();
});
app.use(
  cors({
    origin(origin, cb) {
      // Allow non-browser clients (curl, Postman, health checks) without an Origin header
      if (!origin) {
        return cb(null, true);
      }
      const normalized = origin.trim().replace(/\/+$/, '');
      return cb(null, allowedOrigins.has(normalized));
    },
    exposedHeaders: ['Retry-After'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    methods: ['GET', 'POST', 'OPTIONS'],
  })
);
app.use(express.json({ limit: '32kb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRouter);
app.use('/api/leagues', rulesRouter);
app.use('/api/rules', rulesRouter);
app.use('/api/stadiums', stadiumsRouter);
app.use('/api/matches', matchesRouter);
app.use('/api/matches', predictionsRouter);
app.use('/api/matches', chatRouter);
app.use('/api/matches', askRouter);

// Express 5-safe /api 404 handler (no legacy wildcard strings)
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// JSON error handler prevents HTML error pages and suppresses internal stack traces
app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Payload too large' });
  }
  console.error('Unhandled request error:', err?.message || 'Unknown error');
  return res.status(500).json({ error: 'Internal server error' });
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });

wsHub.initWsHub(wss, { getMatchSummary });

async function seedAdmin() {
  const email =
    typeof process.env.ADMIN_EMAIL === 'string' && process.env.ADMIN_EMAIL.trim()
      ? process.env.ADMIN_EMAIL.trim().toLowerCase()
      : 'admin@krikbuzz.live';
  const password =
    typeof process.env.ADMIN_PASSWORD === 'string' ? process.env.ADMIN_PASSWORD : '';

  if (!password || password.length < 8) {
    console.log(
      'Skipping admin seeding: ADMIN_PASSWORD is not set or shorter than 8 characters'
    );
    return;
  }

  const existing = await User.findOne({ email }).lean();
  if (existing) {
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await User.create({
    name: 'Admin',
    email,
    passwordHash,
    role: 'admin',
  });
  console.log(`Seeded admin user (${email})`);
}

mongoose.connection.on('error', (err) => {
  console.error('MongoDB connection error:', err?.message || 'Unknown error');
});
mongoose.connection.on('disconnected', () => {
  console.warn('MongoDB disconnected');
});

async function start() {
  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI environment variable is not set');
  }
  if (typeof process.env.JWT_SECRET !== 'string' || process.env.JWT_SECRET.trim().length < 16) {
    throw new Error('JWT_SECRET environment variable must be at least 16 characters');
  }

  await mongoose.connect(MONGODB_URI, {
    // Bound stalled socket operations so a timed-out simulator callback can
    // eventually settle and safely release its per-match gate.
    socketTimeoutMS: 20_000,
  });
  console.log('Connected to MongoDB');

  await seedAdmin();
  await ensureDemoMatch();
  onOverCompleted(scoreCompletedOver);
  onBallBowled(generateAndBroadcastCommentary);

  server.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
    startSimulator();
  });
}

let isShuttingDown = false;

function shutdown(signal) {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  console.log(`${signal} received, shutting down gracefully`);
  stopSimulator();
  wsHub.closeAll();

  const forceExitTimer = setTimeout(() => {
    console.error('Graceful shutdown timed out, forcing exit');
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref?.();

  server.close(async () => {
    try {
      await mongoose.connection.close();
    } catch (err) {
      console.error('Error closing MongoDB connection:', err?.message || 'Unknown error');
    } finally {
      clearTimeout(forceExitTimer);
      process.exit(0);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
