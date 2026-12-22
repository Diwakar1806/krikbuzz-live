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
import { initWsHub, shutdownWsHub } from './services/wsHub.js';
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

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRouter);
app.use('/api/matches', matchesRouter);
app.use('/api/matches', predictionsRouter);
app.use('/api/matches', chatRouter);
app.use('/api/matches', askRouter);

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

initWsHub(wss, { getMatchSummary });

async function seedAdmin() {
  const email = 'admin@krikbuzz.live';
  const existing = await User.findOne({ email }).lean();
  if (existing) {
    return;
  }

  const passwordHash = await bcrypt.hash('Admin@123', 10);
  await User.create({
    name: 'Admin',
    email,
    passwordHash,
    role: 'admin',
  });
  console.log('Seeded default admin user');
}

async function start() {
  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI environment variable is not set');
  }

  await mongoose.connect(MONGODB_URI);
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

function shutdown(signal) {
  console.log(`${signal} received, shutting down gracefully`);
  stopSimulator();
  shutdownWsHub();
  wss.close();
  server.close(async () => {
    await mongoose.connection.close();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
