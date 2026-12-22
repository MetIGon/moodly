import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';
import { seed } from './seed.js';
import { initPush, startScheduler } from './push.js';
import authRoutes from './routes/auth.js';
import meRoutes from './routes/me.js';
import factorsRoutes from './routes/factors.js';
import { entriesRouter, checkinRouter } from './routes/entries.js';
import analyticsRoutes from './routes/analytics.js';
import notificationsRoutes from './routes/notifications.js';
import pushRoutes from './routes/push.js';
import adminRoutes from './routes/admin.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.disable('x-powered-by');
app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true }));
app.use(express.json({ limit: '512kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'moodly', time: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api', meRoutes);
app.use('/api', factorsRoutes);
app.use('/api/entries', entriesRouter);
app.use('/api/checkin', checkinRouter);
app.use('/api', analyticsRoutes);
app.use('/api', notificationsRoutes);
app.use('/api', pushRoutes);
app.use('/api/admin', adminRoutes);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Такого адреса в API нет.' });
});

// Продакшен-раздача собранного фронтенда (Railway / Docker / локальный preview)
const clientDist = process.env.CLIENT_DIST
  ? path.resolve(process.env.CLIENT_DIST)
  : path.join(here, '..', '..', 'client', 'dist');

if (fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(
    express.static(clientDist, {
      index: false,
      setHeaders(res, filePath) {
        if (/(sw\.js|manifest\.webmanifest|index\.html)$/.test(filePath)) {
          res.setHeader('Cache-Control', 'no-cache');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    })
  );
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(clientDist, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.json({ name: 'Moodly API', hint: 'Фронтенд запускается отдельно: npm run dev:client' });
  });
}

app.use((error, _req, res, _next) => {
  if (error?.type === 'entity.too.large' || error?.status === 413 || error?.statusCode === 413) {
    return res.status(413).json({ error: 'Слишком большой запрос. Сократи заметку или ссылку и попробуй ещё раз.' });
  }
  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Не получилось прочитать данные запроса.' });
  }
  console.error('[moodly] ошибка сервера:', error);
  return res.status(500).json({ error: 'Что-то пошло не так на нашей стороне. Попробуй ещё раз чуть позже.' });
});

// Подготовка данных и напоминаний
seed();
initPush();
startScheduler();

const port = Number(process.env.PORT) || 3000;
app.listen(port, '0.0.0.0', () => {
  console.log(`Moodly API слушает порт ${port}`);
  if (fs.existsSync(path.join(clientDist, 'index.html'))) {
    console.log(`Фронтенд раздаётся из ${clientDist}`);
  }
});

export { app, db };
