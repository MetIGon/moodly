import type { Goal, Mood } from '../types';

export interface MoodMeta {
  value: Mood;
  label: string;
  hint: string;
  color: string;
}

/** Шкала от приглушённого Sage к тёплому Peach (по брендбуку) */
export const MOODS: MoodMeta[] = [
  { value: 1, label: 'Тяжело', hint: 'Бывает. Ты справляешься.', color: '#8FA9A2' },
  { value: 2, label: 'Так себе', hint: 'Не самый лёгкий день.', color: '#B4BFAE' },
  { value: 3, label: 'Нормально', hint: 'Ровно — и это хорошо.', color: '#D8CBAE' },
  { value: 4, label: 'Хорошо', hint: 'Приятный день.', color: '#F3C1A2' },
  { value: 5, label: 'Отлично', hint: 'Тёплый, светлый день.', color: '#FF9E7D' },
];

export function moodColor(mood: number): string {
  return MOODS[Math.min(Math.max(Math.round(mood), 1), 5) - 1].color;
}

export function moodMeta(mood: number): MoodMeta {
  return MOODS[Math.min(Math.max(Math.round(mood), 1), 5) - 1];
}

export function moodLabel(mood: number): string {
  return moodMeta(mood).label;
}

export function isMood(value: unknown): value is Mood {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5;
}

export interface GoalMeta {
  value: Goal;
  label: string;
  short: string;
  text: string;
  emoji: string;
}

export const GOALS: GoalMeta[] = [
  {
    value: 'understand',
    label: 'Лучше понимать себя',
    short: 'Понимать себя',
    text: 'Замечать, что влияет на настроение и что помогает.',
    emoji: '🧭',
  },
  {
    value: 'habit',
    label: 'Выстроить привычку',
    short: 'Привычка',
    text: 'Короткий ежедневный ритуал заботы о себе.',
    emoji: '🌱',
  },
  {
    value: 'track',
    label: 'Отслеживать динамику',
    short: 'Динамика',
    text: 'Видеть недели и месяцы целиком, без оценок.',
    emoji: '📈',
  },
];

export function goalMeta(goal: Goal | null | undefined): GoalMeta | null {
  if (!goal) return null;
  return GOALS.find((g) => g.value === goal) || null;
}

export interface AvatarColorMeta {
  key: string;
  label: string;
  bg: string;
  fg: string;
}

export const AVATAR_COLORS: AvatarColorMeta[] = [
  { key: 'lavender', label: 'Лаванда', bg: '#8E7CC3', fg: '#F7F1E8' },
  { key: 'peach', label: 'Персик', bg: '#FF9E7D', fg: '#3B2F4A' },
  { key: 'sage', label: 'Шалфей', bg: '#7FB6A4', fg: '#3B2F4A' },
  { key: 'mist', label: 'Дымка', bg: '#D9D2E9', fg: '#3B2F4A' },
  { key: 'plum', label: 'Слива', bg: '#4A3B5E', fg: '#F7F1E8' },
];

export function avatarMeta(key: string | undefined): AvatarColorMeta {
  return AVATAR_COLORS.find((c) => c.key === key) || AVATAR_COLORS[0];
}

export function initials(name: string, email: string): string {
  const source = (name || '').trim() || (email || '').split('@')[0] || 'M';
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

/** Телефон линии психологической помощи — заглушка, заказчик подставляет свой */
export const CRISIS_PHONE = (import.meta.env.VITE_CRISIS_PHONE as string | undefined) || '8 800 000 00 00';
export const CRISIS_PHONE_HREF = `tel:${CRISIS_PHONE.replace(/[^\d+]/g, '')}`;
export const CRISIS_TEXT = 'Если тебе тяжело — позвони на линию психологической помощи';
