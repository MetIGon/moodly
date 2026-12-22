import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { GOALS, publicUser } from '../lib.js';
import { signToken, requireAuth } from '../auth.js';

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

router.post('/register', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const name = String(req.body?.name || '').trim().slice(0, 60);
  const goal = GOALS.includes(req.body?.goal) ? req.body.goal : null;
  // Онбординг можно пропустить: клиент сообщает, что экраны уже показаны. Цель тоже означает пройденный онбординг.
  const onboarded = req.body?.onboarded === true || Boolean(goal);

  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ error: 'Проверь e-mail — кажется, в нём опечатка.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Пароль должен быть не короче 6 символов.' });
  }
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ error: 'Такой e-mail уже зарегистрирован. Попробуй войти.' });
  }

  const now = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO users (email, password_hash, name, goal, onboarded, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(email, bcrypt.hashSync(password, 10), name || email.split('@')[0], goal, onboarded ? 1 : 0, now, now);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(info.lastInsertRowid));
  return res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

router.post('/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Похоже, e-mail или пароль не совпадают. Попробуй ещё раз.' });
  }
  return res.json({ token: signToken(user), user: publicUser(user) });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

export default router;
