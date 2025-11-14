import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import promClient from 'prom-client';
import * as Sentry from '@sentry/node';
import { SecurityHeadersMiddleware } from './security_headers.js';
import { init_pool, close_pool, conn_cursor } from './db.js';
import { APP_ORIGIN, CORS_ORIGINS, SENTRY_DSN, SENTRY_ENV, UPLOADS_ENABLED, PUSH_ENABLED } from './config.js';

import { router as authRouter } from './routes/auth.js';
import { router as usersRouter } from './routes/users.js';
import { router as roomsRouter } from './routes/rooms.js';
import { router as messagesRouter } from './routes/messages.js';
import { router as searchRouter } from './routes/search.js';
import { router as reactionsRouter } from './routes/reactions.js';
import { router as receiptsRouter } from './routes/receipts.js';
import { attachWebsocketServer } from './routes/websocket.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (SENTRY_DSN) {
  Sentry.init({ dsn: SENTRY_DSN, environment: SENTRY_ENV });
}

const REQ_COUNT = new promClient.Counter({ name: 'http_requests_total', help: 'Total HTTP requests', labelNames: ['method','path','status'] });
const REQ_LAT = new promClient.Histogram({ name: 'http_request_latency_seconds', help: 'Latency', labelNames: ['method','path'] });

const app = express();

app.get('/', (req, res) => { res.json({ name: 'PyChatX Backend', status: 'ok' }); });
app.get('/favicon.ico', (req, res) => res.status(204).end());

app.use(SecurityHeadersMiddleware);
app.use(cors({
  origin: CORS_ORIGINS.length ? CORS_ORIGINS : [APP_ORIGIN],
  credentials: true,
  methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
  allowedHeaders: ['*'],
}));

app.use(async (req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const dur = (Date.now() - start) / 1000;
    REQ_COUNT.labels(req.method, req.path, String(res.statusCode)).inc();
    REQ_LAT.labels(req.method, req.path).observe(dur);
  });
  next();
});

app.get('/metrics', async (req, res) => {
  res.setHeader('Content-Type', promClient.register.contentType);
  res.end(await promClient.register.metrics());
});

// Routers
app.use(authRouter);
app.use(usersRouter);
app.use(roomsRouter);
app.use(messagesRouter);
app.use(searchRouter);
app.use(reactionsRouter);
app.use(receiptsRouter);

// Optional routers
if (UPLOADS_ENABLED) {
  const { router: uploadsRouter } = await import('./routes/uploads.js');
  app.use(uploadsRouter);
}
if (PUSH_ENABLED) {
  try {
    const { router: pushRouter } = await import('./routes/push.js');
    app.use(pushRouter);
  } catch {}
}

app.get('/health', (req, res) => res.json({ ok: true }));

// Error handler
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json(err.detail ? { detail: err.detail } : { error: 'Internal Server Error' });
});

const PORT = process.env.PORT ? Number(process.env.PORT) : 8000;

const server = app.listen(PORT, async () => {
  await init_pool();
  const sqlPath = path.join(__dirname, 'sql', 'bootstrap.sql');
  if (fs.existsSync(sqlPath)) {
    try {
      const sql = fs.readFileSync(sqlPath, 'utf-8');
      const { conn, cur } = await conn_cursor();
      try { await cur.execute(sql); await conn.commit(); } finally { await cur.close(); }
    } catch (e) { console.error('Bootstrap SQL failed:', e); }
  }
  console.log(`PyChatX Node backend running on :${PORT}`);
});

attachWebsocketServer(server);

process.on('SIGINT', async () => { await close_pool(); process.exit(0); });
process.on('SIGTERM', async () => { await close_pool(); process.exit(0); });
