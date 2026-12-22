import bcrypt from 'bcryptjs';
import { db, getMeta, setMeta, transaction } from './db.js';
import { addDays, isoDate } from './lib.js';

export const DEFAULT_FACTORS = [
  { slug: 'sleep', label: 'Сон', emoji: '😴' },
  { slug: 'work', label: 'Работа', emoji: '💼' },
  { slug: 'study', label: 'Учёба', emoji: '📚' },
  { slug: 'communication', label: 'Общение', emoji: '💬' },
  { slug: 'family', label: 'Семья', emoji: '🏡' },
  { slug: 'friends', label: 'Друзья', emoji: '🫶' },
  { slug: 'sport', label: 'Спорт', emoji: '🏃' },
  { slug: 'walk', label: 'Прогулка', emoji: '🌿' },
  { slug: 'rest', label: 'Отдых', emoji: '🛋️' },
  { slug: 'creativity', label: 'Творчество', emoji: '🎨' },
  { slug: 'music', label: 'Музыка', emoji: '🎧' },
  { slug: 'food', label: 'Еда', emoji: '🍎' },
  { slug: 'weather', label: 'Погода', emoji: '☀️' },
  { slug: 'money', label: 'Деньги', emoji: '💳' },
  { slug: 'plans', label: 'Планы', emoji: '🗓️' },
  { slug: 'home', label: 'Дом', emoji: '🕯️' },
  { slug: 'selfcare', label: 'Забота о себе', emoji: '🫧' },
  { slug: 'reading', label: 'Чтение', emoji: '📖' },
  { slug: 'games', label: 'Игры', emoji: '🎮' },
  { slug: 'travel', label: 'Путешествие', emoji: '🚂' },
];

const SEED_VERSION = '4';
const CRISIS_SAFE_NOTE =
  'Moodly — не медицинский инструмент. Если тяжело — позвони на линию психологической помощи.';

export function ensureDefaultFactors() {
  const exists = db.prepare('SELECT id FROM factors WHERE user_id IS NULL AND slug = ?');
  const insert = db.prepare(
    'INSERT INTO factors (slug, label, emoji, is_default, user_id, active, sort) VALUES (?, ?, ?, 1, NULL, 1, ?)'
  );
  DEFAULT_FACTORS.forEach((factor, index) => {
    if (!exists.get(factor.slug)) insert.run(factor.slug, factor.label, factor.emoji, index + 1);
  });
}

function factorIdBySlug(slug, userId) {
  const row =
    db.prepare('SELECT id FROM factors WHERE slug = ? AND (user_id IS NULL OR user_id = ?) ORDER BY user_id IS NULL LIMIT 1').get(slug, userId) ||
    db.prepare('SELECT id FROM factors WHERE slug = ? AND user_id IS NULL').get(slug);
  return row ? row.id : null;
}

function insertEntry(userId, entry) {
  const now = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO entries (user_id, kind, date, mood, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      userId,
      entry.kind || 'note',
      entry.date,
      entry.mood,
      entry.note || '',
      entry.createdAt || now,
      entry.createdAt || now
    );
  const entryId = Number(info.lastInsertRowid);
  const addFactor = db.prepare('INSERT OR IGNORE INTO entry_factors (entry_id, factor_id) VALUES (?, ?)');
  for (const slug of entry.factors || []) {
    const id = factorIdBySlug(slug, userId);
    if (id) addFactor.run(entryId, id);
  }
  return entryId;
}

// 30 уровней настроения за 30 дней до сегодня (сегодня оставлено свободным для демо чек-ина)
const DEMO_MOODS = [3, 4, 3, 2, 4, 5, 4, 3, 2, 3, 4, 5, 3, 2, 4, 3, 5, 4, 3, 2, 4, 5, 4, 3, 2, 3, 4, 5, 4, 3];

const FACTOR_SETS = {
  high: [
    ['walk', 'communication', 'coffee'],
    ['sport', 'friends'],
    ['creativity', 'music'],
    ['friends', 'walk', 'food'],
    ['sport', 'walk'],
    ['communication', 'family', 'rest', 'coffee'],
  ],
  mid: [
    ['work', 'sleep'],
    ['study', 'plans'],
    ['home', 'food'],
    ['reading', 'rest', 'coffee'],
    ['work', 'communication'],
    ['selfcare', 'music'],
  ],
  low: [
    ['work', 'sleep'],
    ['weather', 'home'],
    ['work', 'plans'],
    ['sleep', 'weather'],
    ['study', 'work'],
  ],
};

// Тёплые заметки к чек-инам по смещению дня от сегодня
const CHECKIN_NOTES = {
  '-1': 'Долго гуляла после работы. Ветер, листья, тишина — стало легче.',
  '-2': 'Много задач, мало воздуха. Напомнила себе дышать.',
  '-4': 'Созвон, который откладывала неделю. Оказалось не так страшно.',
  '-6': 'Не выспалась, всё раздражало. Вечером просто легла пораньше.',
  '-8': 'Мама позвонила просто так. Поболтали про всякое.',
  '-10': 'Пробежка утром — и день как будто ровнее.',
  '-12': 'Сделала маленький шаг по проекту. Хоть что-то.',
  '-15': 'Пекла хлеб. Пахло домом.',
  '-18': 'Встретились с Лизой, смеялись до слёз.',
  '-21': 'Дождь весь день. Читала под пледом — и это было хорошо.',
  '-25': 'Тяжело. Ничего не хотелось. Просто был. И это тоже день.',
};

const EXTRA_NOTES = [
  { offset: -3, mood: 4, factors: ['walk', 'music'], note: 'Вечером прошлась по набережной. Вода, огни, тишина — люблю такие паузы.' },
  { offset: -6, mood: 4, factors: ['creativity', 'home'], note: 'Нарисовала набросок, который давно жил в голове. Пусть будет.' },
  { offset: -9, mood: 3, factors: ['work', 'food'], note: 'Обычный день. Полезный обед, немного усталости — и ладно.' },
  { offset: -13, mood: 5, factors: ['friends', 'music', 'food'], note: 'Ужин с друзьями, много смеха и любимые песни. Сегодня было тепло.' },
  { offset: -17, mood: 2, factors: ['weather', 'work', 'sleep'], note: 'С утра всё валилось из рук. К вечеру стало спокойнее.' },
  { offset: -22, mood: 4, factors: ['sport', 'walk'], note: 'Сходила на тренировку, потом долго гуляла. Тело говорит спасибо.' },
  { offset: -27, mood: 3, factors: ['reading', 'rest', 'home'], note: 'Плед, чай и недочитанная книга. Медленный вечер.' },
  { offset: -29, mood: 4, factors: ['family', 'food'], note: 'Семейный обед. Было шумно и по-домашнему.' },
];

const GUEST_NOTES = [
  { offset: -1, mood: 4, factors: ['walk', 'music'], note: 'Прошёлся после работы. Стало спокойнее.' },
  { offset: -3, mood: 3, factors: ['work', 'sleep'], note: 'Середина недели. Держусь.' },
  { offset: -5, mood: 5, factors: ['friends', 'sport'], note: 'Играли в футбол с ребятами. Отличный вечер.' },
  { offset: -8, mood: 2, factors: ['work', 'weather'], note: 'Серый день и много дедлайнов.' },
];

export function seed() {
  ensureDefaultFactors();

  if (getMeta('seed_version') === SEED_VERSION) return false;

  const now = new Date().toISOString();
  const today = isoDate();

  transaction(() => {
    // --- Демо-пользователь Аня: пройден онбординг, 30 чек-инов + 8 заметок = 38 записей ---
    let demo = db.prepare('SELECT id FROM users WHERE email = ?').get('demo@moodly.app');
    if (!demo) {
      const info = db
        .prepare(
          `INSERT INTO users (email, password_hash, name, avatar_color, goal, role, onboarded, theme, reminder_time, reminders_enabled, dnd, timezone, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'user', 1, 'light', '21:00', 1, 0, 180, ?, ?)`
        )
        .run('demo@moodly.app', bcrypt.hashSync('demo1234', 10), 'Аня', 'lavender', 'habit', addDays(today, -45) + 'T09:00:00.000Z', now);
      demo = { id: Number(info.lastInsertRowid) };
    }

    const demoCount = db.prepare('SELECT COUNT(*) AS c FROM entries WHERE user_id = ?').get(demo.id).c;
    if (demoCount === 0) {
      // Кастомный тег пользователя
      if (!db.prepare('SELECT id FROM factors WHERE user_id = ? AND label = ?').get(demo.id, 'Кофе')) {
        db.prepare('INSERT INTO factors (slug, label, emoji, is_default, user_id, active, sort) VALUES (?, ?, ?, 0, ?, 1, 500)').run(
          'coffee',
          'Кофе',
          '☕',
          demo.id
        );
      }

      DEMO_MOODS.forEach((mood, index) => {
        const offset = -(DEMO_MOODS.length - index);
        const date = addDays(today, offset);
        const category = mood >= 4 ? 'high' : mood === 3 ? 'mid' : 'low';
        const sets = FACTOR_SETS[category];
        const factors = sets[index % sets.length];
        insertEntry(demo.id, {
          kind: 'checkin',
          date,
          mood,
          factors,
          note: CHECKIN_NOTES[String(offset)] || '',
          createdAt: `${date}T20:15:00.000Z`,
        });
      });

      EXTRA_NOTES.forEach((item) => {
        const date = addDays(today, item.offset);
        insertEntry(demo.id, {
          kind: 'note',
          date,
          mood: item.mood,
          factors: item.factors,
          note: item.note,
          createdAt: `${date}T12:30:00.000Z`,
        });
      });
    }

    // --- Второй пользователь: Максим, 8 записей за 12 дней ---
    let guest = db.prepare('SELECT id FROM users WHERE email = ?').get('max@moodly.app');
    if (!guest) {
      const info = db
        .prepare(
          `INSERT INTO users (email, password_hash, name, avatar_color, goal, role, onboarded, theme, reminder_time, reminders_enabled, dnd, timezone, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'user', 1, 'light', '20:30', 1, 0, 180, ?, ?)`
        )
        .run('max@moodly.app', bcrypt.hashSync('demo1234', 10), 'Максим', 'sage', 'understand', addDays(today, -20) + 'T09:00:00.000Z', now);
      guest = { id: Number(info.lastInsertRowid) };
    }
    const guestCount = db.prepare('SELECT COUNT(*) AS c FROM entries WHERE user_id = ?').get(guest.id).c;
    if (guestCount === 0) {
      GUEST_NOTES.forEach((item) => {
        const date = addDays(today, item.offset);
        insertEntry(guest.id, {
          kind: 'checkin',
          date,
          mood: item.mood,
          factors: item.factors,
          note: item.note,
          createdAt: `${date}T20:30:00.000Z`,
        });
      });
    }

    // --- Администратор: доступ к справочнику факторов и анонимной статистике ---
    let admin = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@moodly.app');
    if (!admin) {
      db.prepare(
        `INSERT INTO users (email, password_hash, name, avatar_color, goal, role, onboarded, theme, reminder_time, reminders_enabled, dnd, timezone, created_at, updated_at)
         VALUES (?, ?, ?, ?, NULL, 'admin', 1, 'light', '21:00', 0, 0, 180, ?, ?)`
      ).run('admin@moodly.app', bcrypt.hashSync('admin1234', 10), 'Администратор', 'plum', now, now);
    }
  });

  setMeta('seed_version', SEED_VERSION);
  return true;
}

const isDirectRun = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('seed.js');
if (isDirectRun) {
  const created = seed();
  console.log(created ? 'Демо-данные загружены.' : 'Демо-данные уже на месте.');
  console.log('demo@moodly.app / demo1234 · max@moodly.app / demo1234 · admin@moodly.app / admin1234');
  console.log(CRISIS_SAFE_NOTE);
}
