export const MOOD_LABELS = ['Тяжело', 'Так себе', 'Нормально', 'Хорошо', 'Отлично'];
export const GOALS = ['understand', 'habit', 'track'];

export function isoDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidISODate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00`);
  return !Number.isNaN(parsed.getTime()) && isoDate(parsed) === value;
}

export function addDays(iso, amount) {
  const date = new Date(`${iso}T00:00:00`);
  date.setDate(date.getDate() + amount);
  return isoDate(date);
}

export function startOfWeek(iso) {
  const date = new Date(`${iso}T00:00:00`);
  const offset = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - offset);
  return isoDate(date);
}

export function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

export function isValidMonth(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}$/.test(value)) return false;
  const month = Number(value.slice(5, 7));
  return month >= 1 && month <= 12;
}

/** Дата не должна быть в будущем; +1 день — запас на разницу часовых поясов клиента и сервера */
export function isFutureDate(value) {
  return String(value) > addDays(isoDate(), 1);
}

export function clampMood(value) {
  const mood = Number(value);
  return Number.isInteger(mood) && mood >= 1 && mood <= 5 ? mood : null;
}

export function round1(value) {
  return Math.round(value * 10) / 10;
}

export function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    avatarColor: row.avatar_color,
    goal: row.goal,
    role: row.role,
    onboarded: Boolean(row.onboarded),
    theme: row.theme,
    reminderTime: row.reminder_time,
    remindersEnabled: Boolean(row.reminders_enabled),
    dnd: Boolean(row.dnd),
    timezone: row.timezone,
    startDate: String(row.created_at).slice(0, 10),
    createdAt: row.created_at,
  };
}

export function csvCell(value) {
  let text = value == null ? '' : String(value);
  // Защита от формул в Excel / Google Таблицах: ячейки, начинающиеся с = + - @ (или таба/CR), экранируем апострофом
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",;\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function toCsv(header, rows) {
  const lines = [header.map(csvCell).join(',')];
  for (const row of rows) lines.push(row.map(csvCell).join(','));
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function moodLabel(mood) {
  return MOOD_LABELS[mood - 1] || '';
}

export function computeStreak(checkinDates, today) {
  const set = new Set(checkinDates);
  let cursor = today;
  if (!set.has(cursor)) cursor = addDays(cursor, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function pluralRu(n, one, few, many) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export function daysWord(n) {
  return pluralRu(n, 'день', 'дня', 'дней');
}
