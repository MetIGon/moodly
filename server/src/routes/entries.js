import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import { clampMood, isValidISODate, isFutureDate, isoDate } from '../lib.js';
import {
  isUniqueError,
  resolveFactorIds,
  sanitizeNote,
  sanitizePhotoLabel,
  sanitizePhotoUrl,
  serializeEntry,
  setEntryFactors,
} from '../entry-helpers.js';

export const entriesRouter = Router();
export const checkinRouter = Router();
entriesRouter.use(requireAuth);
checkinRouter.use(requireAuth);

function getOwnedEntry(userId, id) {
  return db.prepare('SELECT * FROM entries WHERE id = ? AND user_id = ?').get(Number(id), userId);
}

function attachedFactorIds(entryId) {
  return db
    .prepare('SELECT factor_id FROM entry_factors WHERE entry_id = ?')
    .all(entryId)
    .map((row) => row.factor_id);
}

function findFactorId(userId, raw) {
  if (raw === undefined || raw === null || raw === '') return null;
  const text = String(raw);
  if (/^\d+$/.test(text)) {
    const row = db
      .prepare('SELECT id FROM factors WHERE id = ? AND (user_id IS NULL OR user_id = ?)')
      .get(Number(text), userId);
    if (row) return row.id;
  }
  const row = db
    .prepare(
      `SELECT id FROM factors
       WHERE lower(slug) = lower(?) AND (user_id IS NULL OR user_id = ?)
       ORDER BY user_id IS NULL LIMIT 1`
    )
    .get(text, userId);
  return row ? row.id : null;
}

// GET /api/entries?mood=&factor=&from=&to=&q=&kind=&limit=&offset=
entriesRouter.get('/', (req, res) => {
  const userId = req.user.id;
  const where = ['e.user_id = ?'];
  const params = [userId];

  if (req.query.mood) {
    const mood = clampMood(req.query.mood);
    if (mood) {
      where.push('e.mood = ?');
      params.push(mood);
    }
  }
  if (req.query.kind && ['checkin', 'note'].includes(String(req.query.kind))) {
    where.push('e.kind = ?');
    params.push(String(req.query.kind));
  }
  if (req.query.from) {
    if (!isValidISODate(String(req.query.from))) {
      return res.status(400).json({ error: 'Начало периода — в формате ГГГГ-ММ-ДД.' });
    }
    where.push('e.date >= ?');
    params.push(String(req.query.from));
  }
  if (req.query.to) {
    if (!isValidISODate(String(req.query.to))) {
      return res.status(400).json({ error: 'Конец периода — в формате ГГГГ-ММ-ДД.' });
    }
    where.push('e.date <= ?');
    params.push(String(req.query.to));
  }
  if (req.query.factor) {
    const factorId = findFactorId(userId, req.query.factor);
    if (!factorId) return res.json({ items: [], total: 0, limit: 50, offset: 0 });
    where.push('EXISTS (SELECT 1 FROM entry_factors ef WHERE ef.entry_id = e.id AND ef.factor_id = ?)');
    params.push(factorId);
  }
  if (req.query.q) {
    const needle = String(req.query.q).trim().slice(0, 80);
    if (needle) {
      // ci_contains регистрируется в db.js: SQLite LIKE не умеет регистронезависимый поиск по кириллице
      where.push(`(ci_contains(e.note, ?) = 1 OR EXISTS (
        SELECT 1 FROM entry_factors efq
        JOIN factors fq ON fq.id = efq.factor_id
        WHERE efq.entry_id = e.id AND ci_contains(fq.label, ?) = 1
      ))`);
      params.push(needle, needle);
    }
  }

  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
  const offset = Math.max(Number(req.query.offset) || 0, 0);
  const whereSql = where.join(' AND ');

  const total = db.prepare(`SELECT COUNT(*) AS c FROM entries e WHERE ${whereSql}`).get(...params).c;
  const rows = db
    .prepare(`SELECT e.* FROM entries e WHERE ${whereSql} ORDER BY e.date DESC, e.created_at DESC, e.id DESC LIMIT ? OFFSET ?`)
    .all(...params, limit, offset);

  return res.json({ items: rows.map(serializeEntry), total, limit, offset });
});

entriesRouter.get('/:id', (req, res) => {
  const row = getOwnedEntry(req.user.id, req.params.id);
  if (!row) return res.status(404).json({ error: 'Запись не найдена — возможно, она уже удалена.' });
  return res.json({ entry: serializeEntry(row) });
});

entriesRouter.post('/', (req, res) => {
  const b = req.body || {};
  const userId = req.user.id;
  const mood = clampMood(b.mood);
  if (!mood) return res.status(400).json({ error: 'Выбери настроение — один из пяти уровней.' });

  let date = isoDate();
  if (b.date !== undefined && b.date !== null && b.date !== '') {
    if (!isValidISODate(String(b.date))) return res.status(400).json({ error: 'Дата выглядит необычно — проверь формат.' });
    date = String(b.date);
    if (isFutureDate(date)) {
      return res.status(400).json({ error: 'Дата не может быть в будущем — выбери сегодня или прошлый день.' });
    }
  }
  const photoUrl = sanitizePhotoUrl(b.photoUrl);
  if (photoUrl === undefined) return res.status(400).json({ error: 'Ссылка на фото должна начинаться с http:// или https://' });

  const kind = b.kind === 'checkin' ? 'checkin' : 'note';
  const note = sanitizeNote(b.note);
  const photoLabel = photoUrl ? sanitizePhotoLabel(b.photoLabel) : null;
  const factorIds = resolveFactorIds(userId, b.factorIds);
  const now = new Date().toISOString();

  try {
    let info;
    db.exec('BEGIN');
    try {
      info = db
        .prepare(
          `INSERT INTO entries (user_id, kind, date, mood, note, photo_url, photo_label, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(userId, kind, date, mood, note, photoUrl, photoLabel, now, now);
      const id = Number(info.lastInsertRowid);
      setEntryFactors(id, factorIds);
      db.exec('COMMIT');
      const row = db.prepare('SELECT * FROM entries WHERE id = ?').get(id);
      return res.status(201).json({ entry: serializeEntry(row) });
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  } catch (error) {
    if (isUniqueError(error)) {
      return res.status(409).json({ error: 'На этот день уже есть чек-ин. Открой его — и сможешь изменить.' });
    }
    throw error;
  }
});

entriesRouter.patch('/:id', (req, res) => {
  const userId = req.user.id;
  const existing = getOwnedEntry(userId, req.params.id);
  if (!existing) return res.status(404).json({ error: 'Запись не найдена — возможно, она уже удалена.' });
  const b = req.body || {};

  const next = {
    mood: existing.mood,
    date: existing.date,
    note: existing.note || '',
    photoUrl: existing.photo_url || null,
    photoLabel: existing.photo_label || null,
  };

  if (b.mood !== undefined) {
    const mood = clampMood(b.mood);
    if (!mood) return res.status(400).json({ error: 'Выбери настроение — один из пяти уровней.' });
    next.mood = mood;
  }
  if (b.date !== undefined) {
    if (!isValidISODate(String(b.date))) return res.status(400).json({ error: 'Дата выглядит необычно — проверь формат.' });
    if (isFutureDate(String(b.date))) {
      return res.status(400).json({ error: 'Дата не может быть в будущем — выбери сегодня или прошлый день.' });
    }
    if (String(b.date) !== existing.date) next.date = String(b.date);
  }
  if (b.note !== undefined) next.note = sanitizeNote(b.note);
  if (b.photoUrl !== undefined) {
    const photoUrl = sanitizePhotoUrl(b.photoUrl);
    if (photoUrl === undefined) return res.status(400).json({ error: 'Ссылка на фото должна начинаться с http:// или https://' });
    next.photoUrl = photoUrl;
  }
  if (b.photoLabel !== undefined) next.photoLabel = sanitizePhotoLabel(b.photoLabel);
  // Без ссылки на фото подпись не нужна — не оставляем «осиротевшую» подпись
  if (!next.photoUrl) next.photoLabel = null;
  const factorIds =
    b.factorIds !== undefined ? resolveFactorIds(userId, b.factorIds, attachedFactorIds(existing.id)) : null;
  const now = new Date().toISOString();

  try {
    db.exec('BEGIN');
    try {
      db.prepare(
        `UPDATE entries SET mood = ?, date = ?, note = ?, photo_url = ?, photo_label = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`
      ).run(next.mood, next.date, next.note, next.photoUrl, next.photoLabel, now, existing.id, userId);
      if (factorIds) setEntryFactors(existing.id, factorIds);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  } catch (error) {
    if (isUniqueError(error)) {
      return res.status(409).json({ error: 'На эту дату уже есть чек-ин. Выбери другой день.' });
    }
    throw error;
  }

  const row = db.prepare('SELECT * FROM entries WHERE id = ?').get(existing.id);
  return res.json({ entry: serializeEntry(row) });
});

entriesRouter.delete('/:id', (req, res) => {
  const existing = getOwnedEntry(req.user.id, req.params.id);
  if (!existing) return res.status(404).json({ error: 'Запись не найдена — возможно, она уже удалена.' });
  db.prepare('DELETE FROM entries WHERE id = ? AND user_id = ?').run(existing.id, req.user.id);
  return res.json({ ok: true });
});

// ---------- Чек-ин дня (один на дату, повторное сохранение обновляет) ----------

checkinRouter.get('/today', (req, res) => {
  const date = isValidISODate(String(req.query.date || '')) ? String(req.query.date) : isoDate();
  const row = db
    .prepare("SELECT * FROM entries WHERE user_id = ? AND date = ? AND kind = 'checkin'")
    .get(req.user.id, date);
  return res.json({ entry: serializeEntry(row), date });
});

checkinRouter.post('/', (req, res) => {
  const userId = req.user.id;
  const b = req.body || {};
  const mood = clampMood(b.mood);
  if (!mood) return res.status(400).json({ error: 'Выбери настроение — один из пяти уровней.' });
  let date = isoDate();
  if (b.date !== undefined && b.date !== null && b.date !== '') {
    if (!isValidISODate(String(b.date))) return res.status(400).json({ error: 'Дата выглядит необычно — проверь формат.' });
    date = String(b.date);
    if (isFutureDate(date)) {
      return res.status(400).json({ error: 'Дата не может быть в будущем — выбери сегодня или прошлый день.' });
    }
  }
  const note = sanitizeNote(b.note);
  const now = new Date().toISOString();

  const existing = db
    .prepare("SELECT * FROM entries WHERE user_id = ? AND date = ? AND kind = 'checkin'")
    .get(userId, date);
  const factorIds = resolveFactorIds(userId, b.factorIds, existing ? attachedFactorIds(existing.id) : []);

  let entryId;
  let created = false;
  db.exec('BEGIN');
  try {
    if (existing) {
      entryId = existing.id;
      db.prepare('UPDATE entries SET mood = ?, note = ?, updated_at = ? WHERE id = ?').run(mood, note, now, entryId);
    } else {
      const info = db
        .prepare(
          `INSERT INTO entries (user_id, kind, date, mood, note, created_at, updated_at)
           VALUES (?, 'checkin', ?, ?, ?, ?, ?)`
        )
        .run(userId, date, mood, note, now, now);
      entryId = Number(info.lastInsertRowid);
      created = true;
    }
    setEntryFactors(entryId, factorIds);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  const row = db.prepare('SELECT * FROM entries WHERE id = ?').get(entryId);
  return res.status(created ? 201 : 200).json({ entry: serializeEntry(row), created, updated: Boolean(existing) });
});
