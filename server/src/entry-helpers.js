import { db } from './db.js';

export function serializeEntry(row) {
  if (!row) return null;
  const factors = db
    .prepare(
      `SELECT f.id, f.slug, f.label, f.emoji,
              CASE WHEN f.user_id IS NOT NULL THEN 1 ELSE 0 END AS custom
       FROM entry_factors ef
       JOIN factors f ON f.id = ef.factor_id
       WHERE ef.entry_id = ?
       ORDER BY f.sort, f.id`
    )
    .all(row.id)
    .map((f) => ({
      id: f.id,
      slug: f.slug,
      label: f.label,
      emoji: f.emoji,
      custom: Boolean(f.custom),
    }));
  return {
    id: row.id,
    kind: row.kind,
    date: row.date,
    mood: row.mood,
    note: row.note || '',
    factors,
    photoUrl: row.photo_url || null,
    photoLabel: row.photo_label || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Оставляет только существующие доступные пользователю факторы.
 * keepIds — факторы, уже прикреплённые к редактируемой записи: даже если админ отключил общий фактор,
 * при редактировании старой записи он не пропадёт молча.
 */
export function resolveFactorIds(userId, rawIds, keepIds = []) {
  if (!Array.isArray(rawIds)) return [];
  const ids = [...new Set(rawIds.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 15);
  if (!ids.length) return [];
  const placeholders = ids.map(() => '?').join(',');
  const keep = new Set((Array.isArray(keepIds) ? keepIds : []).map((id) => Number(id)));
  return db
    .prepare(
      `SELECT id, active FROM factors
       WHERE (user_id IS NULL OR user_id = ?) AND id IN (${placeholders})`
    )
    .all(userId, ...ids)
    .filter((row) => row.active === 1 || keep.has(row.id))
    .map((row) => row.id);
}

export function setEntryFactors(entryId, factorIds) {
  db.prepare('DELETE FROM entry_factors WHERE entry_id = ?').run(entryId);
  const insert = db.prepare('INSERT OR IGNORE INTO entry_factors (entry_id, factor_id) VALUES (?, ?)');
  for (const factorId of factorIds) insert.run(entryId, factorId);
}

export function sanitizeNote(value) {
  return String(value ?? '').slice(0, 5000);
}

export function sanitizePhotoUrl(value) {
  if (value === undefined || value === null || value === '') return null;
  const url = String(value).trim().slice(0, 500);
  if (!/^https?:\/\//i.test(url)) return undefined; // невалидно
  return url;
}

export function sanitizePhotoLabel(value) {
  if (value === undefined || value === null) return null;
  const label = String(value).trim().slice(0, 80);
  return label || null;
}

export function isUniqueError(error) {
  return /UNIQUE constraint failed/i.test(String(error?.message || ''));
}
