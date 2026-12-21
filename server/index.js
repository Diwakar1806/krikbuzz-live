import http from 'node:http';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { WebSocketServer } from 'ws';
import bcrypt from 'bcryptjs';
import User from './models/User.js';
import authRouter from './routes/auth.js';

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

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  ws.on('error', (err) => {
    console.error('WebSocket client error:', err.message);
  });
});

wss.on('error', (err) => {
  console.error('WebSocket server error:', err.message);
});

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

  server.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

function shutdown(signal) {
  console.log(`${signal} received, shutting down gracefully`);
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
