import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db, transaction } from '../db.js';
import { GOALS, MOOD_LABELS, csvCell, publicUser, toCsv } from '../lib.js';
import { requireAuth } from '../auth.js';
import { serializeEntry } from '../entry-helpers.js';

const router = Router();
router.use(requireAuth);

const AVATAR_COLORS = ['lavender', 'peach', 'sage', 'mist', 'plum'];
const THEMES = ['light', 'dark', 'system'];
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

// Клиент при старте обновляет профиль через GET /api/me (см. AuthContext).
router.get('/me', (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.patch('/me', (req, res) => {
  const body = req.body || {};
  const sets = [];
  const params = [];

  if (body.name !== undefined) {
    sets.push('name = ?');
    params.push(String(body.name).trim().slice(0, 60));
  }
  if (body.avatarColor !== undefined) {
    if (!AVATAR_COLORS.includes(body.avatarColor)) {
      return res.status(400).json({ error: 'Такого цвета аватара нет.' });
    }
    sets.push('avatar_color = ?');
    params.push(body.avatarColor);
  }
  if (body.goal !== undefined) {
    if (body.goal !== null && !GOALS.includes(body.goal)) {
      return res.status(400).json({ error: 'Неизвестная цель. Выбери одну из трёх.' });
    }
    sets.push('goal = ?');
    params.push(body.goal);
  }
  if (body.theme !== undefined) {
    if (!THEMES.includes(body.theme)) return res.status(400).json({ error: 'Такой темы нет.' });
    sets.push('theme = ?');
    params.push(body.theme);
  }
  if (body.reminderTime !== undefined) {
    if (!TIME_RE.test(String(body.reminderTime))) {
      return res.status(400).json({ error: 'Время напоминания — в формате ЧЧ:ММ.' });
    }
    sets.push('reminder_time = ?');
    params.push(String(body.reminderTime));
  }
  if (body.remindersEnabled !== undefined) {
    sets.push('reminders_enabled = ?');
    params.push(body.remindersEnabled ? 1 : 0);
  }
  if (body.dnd !== undefined) {
    sets.push('dnd = ?');
    params.push(body.dnd ? 1 : 0);
  }
  if (body.onboarded !== undefined) {
    sets.push('onboarded = ?');
    params.push(body.onboarded ? 1 : 0);
  }
  if (body.timezone !== undefined) {
    const tz = Number(body.timezone);
    if (!Number.isFinite(tz) || tz < -840 || tz > 840) {
      return res.status(400).json({ error: 'Некорректный часовой пояс.' });
    }
    sets.push('timezone = ?');
    params.push(Math.round(tz));
  }

  if (!sets.length) return res.json({ user: publicUser(req.user) });

  sets.push('updated_at = ?');
  params.push(new Date().toISOString(), req.user.id);
  db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).run(...params);
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  return res.json({ user: publicUser(updated) });
});

router.post('/me/password', (req, res) => {
  const current = String(req.body?.currentPassword || '');
  const next = String(req.body?.newPassword || '');
  if (!bcrypt.compareSync(current, req.user.password_hash)) {
    return res.status(400).json({ error: 'Текущий пароль не подошёл.' });
  }
  if (next.length < 6) {
    return res.status(400).json({ error: 'Новый пароль должен быть не короче 6 символов.' });
  }
  db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
    bcrypt.hashSync(next, 10),
    new Date().toISOString(),
    req.user.id
  );
  return res.json({ ok: true });
});

router.delete('/me', (req, res) => {
  const password = String(req.body?.password || '');
  if (!bcrypt.compareSync(password, req.user.password_hash)) {
    return res.status(400).json({ error: 'Пароль не подошёл — аккаунт не удалён.' });
  }
  if (req.user.role === 'admin') {
    const admins = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'admin'").get().c;
    if (admins <= 1) {
      return res.status(400).json({ error: 'Нельзя удалить единственного администратора.' });
    }
  }
  transaction(() => {
    db.prepare('DELETE FROM push_subscriptions WHERE user_id = ?').run(req.user.id);
    db.prepare('DELETE FROM entries WHERE user_id = ?').run(req.user.id);
    db.prepare('DELETE FROM factors WHERE user_id = ?').run(req.user.id);
    db.prepare('DELETE FROM users WHERE id = ?').run(req.user.id);
  });
  return res.json({ ok: true });
});

router.get('/me/export.csv', (req, res) => {
  const rows = db
    .prepare('SELECT * FROM entries WHERE user_id = ? ORDER BY date DESC, id DESC')
    .all(req.user.id)
    .map(serializeEntry);

  const header = ['Дата', 'Тип', 'Настроение', 'Уровень', 'Факторы', 'Заметка', 'Ссылка на фото'];
  const data = rows.map((entry) => [
    entry.date,
    entry.kind === 'checkin' ? 'Чек-ин' : 'Заметка',
    entry.mood,
    MOOD_LABELS[entry.mood - 1],
    entry.factors.map((f) => f.label).join('; '),
    entry.note,
    entry.photoUrl || '',
  ]);
  const csv = toCsv(header, data);
  const filename = `moodly-diary-${new Date().toISOString().slice(0, 10)}.csv`;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${csvCell(filename)}"`);
  res.send(csv);
});

export default router;
