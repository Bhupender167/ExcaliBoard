import 'dotenv/config';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { Server } from 'socket.io';
import { connectDatabase } from './config/db.js';
import authRoutes from './routes/auth.js';
import drawingsRoutes from './routes/drawings.js';
import roomsRoutes from './routes/rooms.js';
import { setupCollaborationSockets } from './socket/collaboration.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4000);
const CLIENT_URLS = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((u) => u.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const ALLOWED_ORIGINS = Array.from(
  new Set([...CLIENT_URLS, 'http://localhost:5173', 'http://127.0.0.1:5173'])
);

const ALLOW_VERCEL_PREVIEWS = process.env.ALLOW_VERCEL_PREVIEWS === 'true';

function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  if (ALLOW_VERCEL_PREVIEWS && /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) return true;
  return false;
}

async function bootstrap() {
  await connectDatabase();

  const app = express();
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );
  app.use(
    cors({
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`Origin ${origin} not allowed by CORS`));
        }
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '15mb' }));
  app.use(cookieParser());
  app.use(morgan('dev'));

  const healthHandler = (_req: express.Request, res: express.Response) => {
    res.json({
      ok: true,
      status: 'healthy',
      service: 'excaliboard-server',
      timestamp: new Date().toISOString(),
    });
  };
  app.get('/health', healthHandler);
  app.get('/healthz', healthHandler);
  app.get('/api/health', healthHandler);

  app.use('/api/auth', authRoutes);
  app.use('/api/drawings', drawingsRoutes);
  app.use('/api/rooms', roomsRoutes);

  // Serve built client when co-hosted; otherwise return API status on /
  const clientDist = path.resolve(__dirname, '../../client/dist');
  const indexHtml = path.join(clientDist, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        next();
        return;
      }
      res.sendFile(indexHtml);
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({ ok: true, service: 'excaliboard-server', health: '/api/health' });
    });
  }

  const server = http.createServer(app);
  const io = new Server(server, {
    path: '/socket.io',
    cors: {
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`Origin ${origin} not allowed by CORS`));
        }
      },
      credentials: true,
    },
  });

  setupCollaborationSockets(io);

  server.listen(PORT, () => {
    console.log(`[server] ExcaliBoard API & Socket.IO listening on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
