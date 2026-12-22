import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, requireAdmin } from '../auth.js';
import { MOOD_LABELS, addDays, csvCell, isoDate, round1, toCsv } from '../lib.js';

const router = Router();
router.use(requireAuth, requireAdmin);

function buildStats(today) {
  const totals = db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM users WHERE role = 'user') AS users,
         (SELECT COUNT(*) FROM users WHERE role = 'user' AND onboarded = 1) AS onboarded,
         (SELECT COUNT(*) FROM entries) AS entries,
         (SELECT COUNT(*) FROM entries WHERE kind = 'checkin') AS checkins,
         (SELECT ROUND(AVG(mood), 1) FROM entries) AS avgMood`
    )
    .get();

  const active7 = db
    .prepare(
      `SELECT COUNT(DISTINCT e.user_id) AS c FROM entries e
       JOIN users u ON u.id = e.user_id
       WHERE u.role = 'user' AND e.date >= ?`
    )
    .get(addDays(today, -6)).c;

  const moodRows = db.prepare('SELECT mood, COUNT(*) AS c FROM entries GROUP BY mood').all();
  const moodCounts = [0, 0, 0, 0, 0];
  for (const row of moodRows) moodCounts[row.mood - 1] = row.c;

  const factors = db
    .prepare(
      `SELECT f.id, f.label, f.emoji, f.slug, f.is_default AS isDefault, f.active,
              CASE WHEN f.user_id IS NOT NULL THEN 1 ELSE 0 END AS custom,
              COUNT(ef.entry_id) AS uses, AVG(e.mood) AS avgMood
       FROM factors f
       LEFT JOIN entry_factors ef ON ef.factor_id = f.id
       LEFT JOIN entries e ON e.id = ef.entry_id
       GROUP BY f.id
       ORDER BY f.is_default DESC, uses DESC, f.sort, f.id`
    )
    .all()
    .map((f) => ({
      id: f.id,
      slug: f.slug,
      label: f.label,
      emoji: f.emoji,
      isDefault: Boolean(f.isDefault),
      active: Boolean(f.active),
      custom: Boolean(f.custom),
      uses: f.uses,
      avgMood: f.avgMood == null ? null : round1(f.avgMood),
    }));

  const daily = db
    .prepare(
      `SELECT date, COUNT(*) AS count, ROUND(AVG(mood), 1) AS avgMood
       FROM entries WHERE date >= ? AND date <= ?
       GROUP BY date ORDER BY date`
    )
    .all(addDays(today, -13), today);

  return { totals: { ...totals, active7 }, moodCounts, factors, daily };
}

// GET /api/admin/stats — только агрегированная анонимная статистика, без личных текстов
router.get('/stats', (req, res) => {
  const today = isoDate();
  res.json(buildStats(today));
});

// GET /api/admin/export.csv — выгрузка агрегированных данных (без заметок и e-mail)
router.get('/export.csv', (req, res) => {
  const stats = buildStats(isoDate());
  const rows = [];
  stats.moodCounts.forEach((count, index) => {
    rows.push(['Настроение', `${index + 1} · ${MOOD_LABELS[index]}`, count, '']);
  });
  rows.push(['Пользователи', 'Всего', stats.totals.users, '']);
  rows.push(['Пользователи', 'Прошли онбординг', stats.totals.onboarded, '']);
  rows.push(['Пользователи', 'Активны за 7 дней', stats.totals.active7, '']);
  rows.push(['Записи', 'Всего записей', stats.totals.entries, stats.totals.avgMood ?? '']);
  rows.push(['Записи', 'Чек-инов', stats.totals.checkins, '']);
  for (const f of stats.factors) {
    rows.push(['Фактор', `${f.label}${f.custom ? ' (свой тег)' : ''}`, f.uses, f.avgMood ?? '']);
  }
  const csv = toCsv(['Показатель', 'Значение', 'Количество', 'Среднее настроение'], rows);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="moodly-aggregated.csv"');
  res.send(csv);
});

const EMOJI_FALLBACK = '🏷️';

router.post('/factors', (req, res) => {
  const label = String(req.body?.label || '').trim().replace(/\s+/g, ' ').slice(0, 24);
  const emoji = String(req.body?.emoji || EMOJI_FALLBACK).trim().slice(0, 8) || EMOJI_FALLBACK;
  if (label.length < 2) return res.status(400).json({ error: 'Название фактора — хотя бы 2 символа.' });
  const duplicate = db
    .prepare('SELECT label FROM factors WHERE user_id IS NULL')
    .all()
    .some((row) => String(row.label).trim().toLocaleLowerCase('ru') === label.toLocaleLowerCase('ru'));
  if (duplicate) {
    return res.status(409).json({ error: 'Такой фактор уже есть в справочнике.' });
  }
  const slug = `ref-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`;
  const info = db
    .prepare('INSERT INTO factors (slug, label, emoji, is_default, user_id, active, sort) VALUES (?, ?, ?, 1, NULL, 1, 50)')
    .run(slug, label, emoji);
  const row = db.prepare('SELECT * FROM factors WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({
    factor: {
      id: row.id,
      slug: row.slug,
      label: row.label,
      emoji: row.emoji,
      isDefault: true,
      active: true,
      custom: false,
      uses: 0,
      avgMood: null,
    },
  });
});

router.patch('/factors/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM factors WHERE id = ?').get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Фактор не найден.' });
  const next = { label: row.label, emoji: row.emoji, active: row.active };
  if (req.body?.label !== undefined) {
    const label = String(req.body.label).trim().replace(/\s+/g, ' ').slice(0, 24);
    if (label.length < 2) return res.status(400).json({ error: 'Название фактора — хотя бы 2 символа.' });
    const lowered = label.toLocaleLowerCase('ru');
    const duplicate = db
      .prepare('SELECT id, label FROM factors WHERE user_id IS NULL AND id != ?')
      .all(row.id)
      .some((other) => String(other.label).trim().toLocaleLowerCase('ru') === lowered);
    if (duplicate) return res.status(409).json({ error: 'Такой фактор уже есть в справочнике.' });
    next.label = label;
  }
  if (req.body?.emoji !== undefined) next.emoji = String(req.body.emoji).trim().slice(0, 8) || row.emoji;
  if (req.body?.active !== undefined) next.active = req.body.active ? 1 : 0;
  db.prepare('UPDATE factors SET label = ?, emoji = ?, active = ? WHERE id = ?').run(next.label, next.emoji, next.active, row.id);
  res.json({ ok: true });
});

router.delete('/factors/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM factors WHERE id = ?').get(Number(req.params.id));
  if (!row) return res.status(404).json({ error: 'Фактор не найден.' });
  // Мягкое отключение: исторические записи сохраняют свои теги
  db.prepare('UPDATE factors SET active = 0 WHERE id = ?').run(row.id);
  res.json({ ok: true });
});

export { csvCell };
export default router;
