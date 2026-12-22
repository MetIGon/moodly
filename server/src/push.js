import webpush from 'web-push';
import { db, getMeta, setMeta } from './db.js';
import { isoDate } from './lib.js';

let vapid = null;

export function initPush() {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    vapid = {
      publicKey: process.env.VAPID_PUBLIC_KEY,
      privateKey: process.env.VAPID_PRIVATE_KEY,
    };
  } else {
    const stored = getMeta('vapid');
    if (stored) {
      vapid = JSON.parse(stored);
    } else {
      vapid = webpush.generateVAPIDKeys();
      setMeta('vapid', JSON.stringify(vapid));
    }
  }
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:hello@moodly.app',
    vapid.publicKey,
    vapid.privateKey
  );
  return vapid;
}

export function getPublicKey() {
  if (!vapid) initPush();
  return vapid.publicKey;
}

export function pushConfigured() {
  return Boolean(vapid);
}

export async function sendPushToUser(userId, payload) {
  const subs = db.prepare('SELECT * FROM push_subscriptions WHERE user_id = ?').all(userId);
  let sent = 0;
  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        JSON.stringify(payload),
        { TTL: 3600, urgency: 'normal' }
      );
      sent += 1;
    } catch (error) {
      const status = error?.statusCode;
      if (status === 404 || status === 410) {
        db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(sub.id);
      } else {
        console.warn('[push] не удалось доставить:', status || error?.message);
      }
    }
  }
  return sent;
}

function localParts(timezoneMinutes) {
  const now = new Date();
  const shifted = new Date(now.getTime() + timezoneMinutes * 60_000);
  const hh = String(shifted.getUTCHours()).padStart(2, '0');
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
  const date = `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}-${String(
    shifted.getUTCDate()
  ).padStart(2, '0')}`;
  return { time: `${hh}:${mm}`, minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(), date };
}

function toMinutes(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export async function runReminderTick() {
  const users = db
    .prepare(
      `SELECT id, reminder_time, timezone, last_push_date FROM users
       WHERE reminders_enabled = 1 AND dnd = 0 AND role = 'user'`
    )
    .all();

  for (const user of users) {
    const subs = db.prepare('SELECT id FROM push_subscriptions WHERE user_id = ? LIMIT 1').get(user.id);
    if (!subs) continue;

    const local = localParts(user.timezone || 0);
    if (user.last_push_date === local.date) continue;

    // Если сегодня уже есть чек-ин — не беспокоим и помечаем день обработанным.
    const checkedIn = db
      .prepare("SELECT 1 AS ok FROM entries WHERE user_id = ? AND date = ? AND kind = 'checkin' LIMIT 1")
      .get(user.id, local.date);
    if (checkedIn) {
      db.prepare('UPDATE users SET last_push_date = ? WHERE id = ?').run(local.date, user.id);
      continue;
    }

    const target = toMinutes(user.reminder_time);
    const diff = local.minutes - target;
    // Одно мягкое напоминание в день: окно 2 минуты, без повторов и догоняющих тревог.
    if (diff >= 0 && diff <= 2) {
      await sendPushToUser(user.id, {
        title: 'Moodly',
        body: 'Удели 10 секунд себе — как ты сегодня?',
        url: '/checkin',
        tag: 'moodly-daily',
        kind: 'reminder',
      });
      db.prepare('UPDATE users SET last_push_date = ? WHERE id = ?').run(local.date, user.id);
    }
  }
}

export function startScheduler() {
  runReminderTick().catch((e) => console.warn('[push] tick error', e?.message));
  const timer = setInterval(() => {
    runReminderTick().catch((e) => console.warn('[push] tick error', e?.message));
  }, 45_000);
  if (typeof timer.unref === 'function') timer.unref();
  return timer;
}

export function todayFallback() {
  return isoDate();
}
