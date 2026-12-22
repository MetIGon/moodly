const MONTHS_NOM = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
];

const MONTHS_GEN = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

export const WEEKDAYS_SHORT = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];

export function isoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayISO(): string {
  return isoDate(new Date());
}

/** Локальная дата (YYYY-MM-DD) из ISO-метки времени — например, даты регистрации */
export function localISODate(timestamp?: string | null): string | null {
  if (!timestamp) return null;
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return null;
  return isoDate(date);
}

export function parseISO(iso: string): Date {
  return new Date(`${iso}T00:00:00`);
}

export function addDays(iso: string, amount: number): string {
  const date = parseISO(iso);
  date.setDate(date.getDate() + amount);
  return isoDate(date);
}

export function startOfWeek(iso: string): string {
  const date = parseISO(iso);
  const offset = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - offset);
  return isoDate(date);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** Индекс дня недели с понедельника: 0 = пн ... 6 = вс */
export function weekdayIndex(iso: string): number {
  return (parseISO(iso).getDay() + 6) % 7;
}

export function formatDayMonth(iso: string): string {
  const date = parseISO(iso);
  return `${date.getDate()} ${MONTHS_GEN[date.getMonth()]}`;
}

export function formatCardDate(iso: string): string {
  const today = todayISO();
  if (iso === today) return 'Сегодня';
  if (iso === addDays(today, -1)) return 'Вчера';
  const date = parseISO(iso);
  return `${date.getDate()} ${MONTHS_GEN[date.getMonth()]}, ${WEEKDAYS_SHORT[weekdayIndex(iso)]}`;
}

export function formatLong(iso: string): string {
  const date = parseISO(iso);
  return `${date.getDate()} ${MONTHS_GEN[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatDateWithWeekday(iso: string): string {
  return `${formatDayMonth(iso)}, ${WEEKDAYS_SHORT[weekdayIndex(iso)]}`;
}

export function formatDateTime(isoDateTime: string): string {
  const d = new Date(isoDateTime);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${MONTHS_GEN[d.getMonth()]} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes()
  ).padStart(2, '0')}`;
}

export function monthTitle(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  return `${MONTHS_NOM[(m || 1) - 1]} ${y}`;
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function greeting(date: Date = new Date()): string {
  const h = date.getHours();
  if (h >= 5 && h < 12) return 'Доброе утро';
  if (h >= 12 && h < 18) return 'Добрый день';
  if (h >= 18 && h < 23) return 'Добрый вечер';
  return 'Тёплой ночи';
}

export function plural(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n);
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export function daysWord(n: number): string {
  return plural(n, 'день', 'дня', 'дней');
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = parseISO(fromIso).getTime();
  const b = parseISO(toIso).getTime();
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

export function isFutureISO(iso: string): boolean {
  return iso > todayISO();
}
