export type Mood = 1 | 2 | 3 | 4 | 5;
export type Goal = 'understand' | 'habit' | 'track';
export type ThemePref = 'light' | 'dark' | 'system';
export type EntryKind = 'checkin' | 'note';

export interface Factor {
  id: number;
  slug: string;
  label: string;
  emoji: string;
  custom?: boolean;
}

export interface Entry {
  id: number;
  kind: EntryKind;
  date: string;
  mood: Mood;
  note: string;
  factors: Factor[];
  photoUrl: string | null;
  photoLabel: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: number;
  email: string;
  name: string;
  avatarColor: string;
  goal: Goal | null;
  role: 'user' | 'admin';
  onboarded: boolean;
  theme: ThemePref;
  reminderTime: string;
  remindersEnabled: boolean;
  dnd: boolean;
  timezone: number;
  startDate: string;
  createdAt: string;
}

export interface EntriesResponse {
  items: Entry[];
  total: number;
  limit: number;
  offset: number;
}

export interface CheckinToday {
  entry: Entry | null;
  date: string;
}

export interface WeekDay {
  date: string;
  mood: number | null;
  factors: string[];
  hasCheckin: boolean;
  isToday: boolean;
}

export interface MonthDay {
  date: string;
  day: number;
  mood: number | null;
  isToday: boolean;
  hasCheckin: boolean;
}

export interface FactorStat {
  id: number;
  label: string;
  emoji: string;
  slug?: string;
  count: number;
  avg: number;
  delta: number;
}

export interface Analytics {
  today: string;
  weekStart: string;
  month: string;
  streak: number;
  totals: {
    totalEntries: number;
    totalCheckins: number;
    activeDays: number;
    avgMoodAll: number | null;
  };
  week: WeekDay[];
  weekAvg: number | null;
  weekFilled: number;
  monthDays: MonthDay[];
  topGood: FactorStat[];
  topBad: FactorStat[];
  factorUsage: FactorStat[];
  moodCounts: number[];
}

export interface AppNotification {
  id: string;
  kind: string;
  title: string;
  text: string;
  action: string;
  actionLabel: string;
}

export interface AdminFactor {
  id: number;
  slug: string;
  label: string;
  emoji: string;
  isDefault: boolean;
  active: boolean;
  custom: boolean;
  uses: number;
  avgMood: number | null;
}

export interface AdminStats {
  totals: {
    users: number;
    onboarded: number;
    entries: number;
    checkins: number;
    avgMood: number | null;
    active7: number;
  };
  moodCounts: number[];
  factors: AdminFactor[];
  daily: Array<{ date: string; count: number; avgMood: number | null }>;
}
