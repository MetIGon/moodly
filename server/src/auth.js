import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { db, getMeta, setMeta } from './db.js';

let cachedSecret = process.env.JWT_SECRET || null;

export function getSecret() {
  if (cachedSecret) return cachedSecret;
  let secret = getMeta('jwt_secret');
  if (!secret) {
    secret = crypto.randomBytes(48).toString('hex');
    setMeta('jwt_secret', secret);
  }
  cachedSecret = secret;
  return secret;
}

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, getSecret(), { expiresIn: '30d' });
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) return res.status(401).json({ error: 'Нужно войти в аккаунт.' });
  try {
    const payload = jwt.verify(token, getSecret());
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub);
    if (!user) return res.status(401).json({ error: 'Сессия истекла — войди снова.' });
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ error: 'Сессия истекла — войди снова.' });
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Это раздел для администратора.' });
  }
  return next();
}

export function asyncH(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}
