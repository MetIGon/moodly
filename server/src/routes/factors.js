import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';

const router = Router();
router.use(requireAuth);

function factorDto(row) {
  return {
    id: row.id,
    slug: row.slug,
    label: row.label,
    emoji: row.emoji,
    custom: Boolean(row.user_id),
    isDefault: Boolean(row.is_default),
  };
}

router.get('/factors', (req, res) => {
  const rows = db
    .prepare(
      `SELECT * FROM factors
       WHERE active = 1 AND (user_id IS NULL OR user_id = ?)
       ORDER BY CASE WHEN user_id IS NULL THEN 0 ELSE 1 END, sort, id`
    )
    .all(req.user.id);
  res.json({ factors: rows.map(factorDto) });
});

router.post('/factors', (req, res) => {
  const label = String(req.body?.label || '').trim().replace(/\s+/g, ' ').slice(0, 24);
  const emoji = String(req.body?.emoji || '✨').trim().slice(0, 8) || '✨';
  if (label.length < 2) {
    return res.status(400).json({ error: 'Название тега — хотя бы 2 символа.' });
  }
  const wanted = label.toLocaleLowerCase('ru');
  const existing = db
    .prepare('SELECT label FROM factors WHERE active = 1 AND (user_id IS NULL OR user_id = ?)')
    .all(req.user.id)
    .some((row) => String(row.label).trim().toLocaleLowerCase('ru') === wanted);
  if (existing) {
    return res.status(409).json({ error: 'Такой тег уже есть — просто выбери его.' });
  }
  const slug = `custom-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`;
  const info = db
    .prepare('INSERT INTO factors (slug, label, emoji, is_default, user_id, active, sort) VALUES (?, ?, ?, 0, ?, 1, 500)')
    .run(slug, label, emoji, req.user.id);
  const row = db.prepare('SELECT * FROM factors WHERE id = ?').get(Number(info.lastInsertRowid));
  return res.status(201).json({ factor: factorDto(row) });
});

export default router;
