import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import {
  addDays,
  computeStreak,
  daysInMonth,
  isValidISODate,
  isValidMonth,
  isoDate,
  round1,
  startOfWeek,
} from '../lib.js';

const router = Router();
router.use(requireAuth);

// GET /api/analytics?today=YYYY-MM-DD&weekStart=YYYY-MM-DD&month=YYYY-MM
router.get('/analytics', (req, res) => {
  const userId = req.user.id;
  const today = isValidISODate(String(req.query.today || '')) ? String(req.query.today) : isoDate();
  const weekStart = isValidISODate(String(req.query.weekStart || ''))
    ? String(req.query.weekStart)
    : startOfWeek(today);
  const monthKey = isValidMonth(String(req.query.month || '')) ? String(req.query.month) : today.slice(0, 7);
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));

  const entries = db
    .prepare('SELECT id, kind, date, mood FROM entries WHERE user_id = ? ORDER BY date, id')
    .all(userId);

  const factorRows = db
    .prepare(
      `SELECT ef.entry_id, f.id, f.label, f.emoji, f.slug
       FROM entry_factors ef
       JOIN entries e ON e.id = ef.entry_id
       JOIN factors f ON f.id = ef.factor_id
       WHERE e.user_id = ?`
    )
    .all(userId);

  const entryFactors = new Map();
  for (const row of factorRows) {
    const list = entryFactors.get(row.entry_id) || [];
    list.push({ id: row.id, label: row.label, emoji: row.emoji, slug: row.slug });
    entryFactors.set(row.entry_id, list);
  }

  const byDate = new Map();
  for (const entry of entries) {
    const list = byDate.get(entry.date) || [];
    list.push(entry);
    byDate.set(entry.date, list);
  }

  const moodForDate = (date) => {
    const list = byDate.get(date);
    if (!list || !list.length) return null;
    return round1(list.reduce((sum, e) => sum + e.mood, 0) / list.length);
  };

  const totalEntries = entries.length;
  const totalCheckins = entries.filter((e) => e.kind === 'checkin').length;
  const activeDays = byDate.size;
  const avgMoodAll = totalEntries
    ? round1(entries.reduce((sum, e) => sum + e.mood, 0) / totalEntries)
    : null;

  // Неделя: 7 дней от weekStart
  const week = [];
  for (let i = 0; i < 7; i += 1) {
    const date = addDays(weekStart, i);
    const dayEntries = byDate.get(date) || [];
    const slugs = new Set();
    for (const entry of dayEntries) {
      for (const factor of entryFactors.get(entry.id) || []) slugs.add(factor.slug);
    }
    week.push({
      date,
      mood: moodForDate(date),
      factors: [...slugs],
      hasCheckin: dayEntries.some((e) => e.kind === 'checkin'),
      isToday: date === today,
    });
  }

  // Месяц: все дни календарного месяца
  const totalDays = daysInMonth(year, month);
  const days = [];
  for (let d = 1; d <= totalDays; d += 1) {
    const date = `${monthKey}-${String(d).padStart(2, '0')}`;
    days.push({ date, day: d, mood: moodForDate(date), isToday: date === today, hasCheckin: (byDate.get(date) || []).some((e) => e.kind === 'checkin') });
  }

  // Streak по чек-инам
  const checkinDates = entries.filter((e) => e.kind === 'checkin').map((e) => e.date);
  const streak = computeStreak(checkinDates, today);

  // Топ факторов за последние 60 дней
  const windowStart = addDays(today, -59);
  const recent = entries.filter((e) => e.date >= windowStart);
  const recentAvg = recent.length ? recent.reduce((sum, e) => sum + e.mood, 0) / recent.length : 0;

  const statMap = new Map();
  for (const entry of recent) {
    for (const factor of entryFactors.get(entry.id) || []) {
      let stat = statMap.get(factor.id);
      if (!stat) {
        stat = { id: factor.id, label: factor.label, emoji: factor.emoji, slug: factor.slug, count: 0, sum: 0 };
        statMap.set(factor.id, stat);
      }
      stat.count += 1;
      stat.sum += entry.mood;
    }
  }

  const factorStats = [...statMap.values()]
    .map((stat) => {
      const avg = stat.sum / stat.count;
      return {
        id: stat.id,
        label: stat.label,
        emoji: stat.emoji,
        slug: stat.slug,
        count: stat.count,
        avg: round1(avg),
        delta: round1(avg - recentAvg),
      };
    })
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  const topGood = factorStats
    .filter((s) => s.count >= 2 && s.delta >= 0.1)
    .sort((a, b) => b.delta - a.delta || b.count - a.count)
    .slice(0, 3);
  const topBad = factorStats
    .filter((s) => s.count >= 2 && s.delta <= -0.1)
    .sort((a, b) => a.delta - b.delta || b.count - a.count)
    .slice(0, 3);
  const factorUsage = factorStats;

  // Распределение настроений за 30 дней
  const last30Start = addDays(today, -29);
  const moodCounts = [0, 0, 0, 0, 0];
  for (const entry of entries) {
    if (entry.date >= last30Start) moodCounts[entry.mood - 1] += 1;
  }

  const weekMoods = week.map((d) => d.mood).filter((m) => m !== null);
  const weekAvg = weekMoods.length ? round1(weekMoods.reduce((a, b) => a + b, 0) / weekMoods.length) : null;

  return res.json({
    today,
    weekStart,
    month: monthKey,
    streak,
    totals: { totalEntries, totalCheckins, activeDays, avgMoodAll },
    week,
    weekAvg,
    weekFilled: weekMoods.length,
    monthDays: days,
    topGood,
    topBad,
    factorUsage,
    moodCounts,
  });
});

export default router;
