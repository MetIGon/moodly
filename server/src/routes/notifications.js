import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import { addDays, computeStreak, daysWord, isoDate, isValidISODate, startOfWeek } from '../lib.js';

const router = Router();
router.use(requireAuth);

// GET /api/notifications?today=YYYY-MM-DD — внутриприложенческие уведомления
router.get('/notifications', (req, res) => {
  const userId = req.user.id;
  const today = isValidISODate(String(req.query.today || '')) ? String(req.query.today) : isoDate();

  const checkinDates = db
    .prepare("SELECT date FROM entries WHERE user_id = ? AND kind = 'checkin'")
    .all(userId)
    .map((r) => r.date);
  const streak = computeStreak(checkinDates, today);
  const todayCheckin = db
    .prepare("SELECT id FROM entries WHERE user_id = ? AND date = ? AND kind = 'checkin'")
    .get(userId, today);

  const items = [];

  if (!todayCheckin) {
    items.push({
      id: `checkin-${today}`,
      kind: 'checkin',
      title: 'Время чек-ина',
      text: 'Удели 10 секунд себе — как ты сегодня?',
      action: '/checkin',
      actionLabel: 'Отметить',
    });
    if (streak > 0) {
      items.push({
        id: `streak-${today}`,
        kind: 'streak',
        title: `${streak} ${daysWord(streak)} подряд`,
        text: 'Твоя серия заботы о себе ждёт продолжения. Один тап — и готово.',
        action: '/checkin',
        actionLabel: 'Продолжить',
      });
    }
  } else {
    items.push({
      id: `done-${today}`,
      kind: 'done',
      title: 'Сегодня уже отмечено',
      text: 'Спасибо, что заглянул(а) к себе. Если хочется — можно дописать мысль в дневник.',
      action: '/diary/new',
      actionLabel: 'Записать мысль',
    });
  }

  const weekStart = startOfWeek(today);
  const weekCount = db
    .prepare('SELECT COUNT(DISTINCT date) AS c FROM entries WHERE user_id = ? AND date >= ? AND date <= ?')
    .get(userId, weekStart, addDays(weekStart, 6)).c;
  if (weekCount >= 3) {
    items.push({
      id: `weekly-${weekStart}`,
      kind: 'weekly',
      title: 'Итоги недели готовы',
      text: 'Посмотри, что влияло на твои дни на этой неделе.',
      action: '/analytics',
      actionLabel: 'Открыть аналитику',
    });
  }

  if (streak >= 3) {
    items.push({
      id: `streak-note-${today}`,
      kind: 'streak',
      title: `${streak} ${daysWord(streak)} заботы о себе`,
      text: 'Можно оглянуться назад и заметить, что поддерживало тебя эти дни.',
      action: '/analytics',
      actionLabel: 'Посмотреть',
    });
  }

  return res.json({ today, items });
});

export default router;
