import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import { getPublicKey, initPush, pushConfigured, sendPushToUser } from '../push.js';

const router = Router();
router.use(requireAuth);

router.get('/push/key', (_req, res) => {
  if (!pushConfigured()) initPush();
  res.json({ publicKey: getPublicKey() });
});

router.post('/push/subscribe', (req, res) => {
  const sub = req.body?.subscription;
  const endpoint = sub?.endpoint;
  const p256dh = sub?.keys?.p256dh;
  const auth = sub?.keys?.auth;
  if (!endpoint || !p256dh || !auth) {
    return res.status(400).json({ error: 'Подписка на уведомления неполная. Попробуй включить ещё раз.' });
  }
  const timezone = Math.max(-840, Math.min(840, Number(req.body?.timezone) || 0));
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, timezone, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(endpoint) DO UPDATE SET
       user_id = excluded.user_id,
       p256dh = excluded.p256dh,
       auth = excluded.auth,
       timezone = excluded.timezone`
  ).run(req.user.id, String(endpoint), String(p256dh), String(auth), Math.round(timezone), now);
  db.prepare('UPDATE users SET timezone = ?, updated_at = ? WHERE id = ?').run(Math.round(timezone), now, req.user.id);
  res.json({ ok: true, subscribed: true });
});

router.post('/push/unsubscribe', (req, res) => {
  const endpoint = String(req.body?.endpoint || '');
  if (endpoint) {
    db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?').run(endpoint, req.user.id);
  } else {
    db.prepare('DELETE FROM push_subscriptions WHERE user_id = ?').run(req.user.id);
  }
  res.json({ ok: true });
});

router.post('/push/test', async (req, res) => {
  const sent = await sendPushToUser(req.user.id, {
    title: 'Moodly',
    body: 'Удели 10 секунд себе — как ты сегодня?',
    url: '/checkin',
    tag: 'moodly-test',
    kind: 'reminder',
  });
  if (!sent) {
    return res.status(400).json({ error: 'Пока нет активной подписки на этом устройстве — включи уведомления.' });
  }
  return res.json({ ok: true, sent });
});

export default router;
