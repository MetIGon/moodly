// Смоук-тест API Moodly: запускает сервер отдельно и проверяет основные сценарии.
// Использование: node scripts/smoke.mjs [базовый URL, по умолчанию http://localhost:3000/api]
import assert from 'node:assert/strict';

const BASE = (process.argv[2] || process.env.SMOKE_BASE || 'http://localhost:3000/api').replace(/\/$/, '');

let passed = 0;
function ok(condition, message) {
  assert.ok(condition, message);
  passed += 1;
}
function eq(actual, expected, message) {
  assert.deepEqual(actual, expected, message);
  passed += 1;
}

async function call(method, path, { token, body, raw = false } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const type = res.headers.get('content-type') || '';
  let data;
  if (raw) data = await res.text();
  else if (type.includes('json')) data = await res.json();
  else data = await res.text();
  return { status: res.status, data, headers: res.headers };
}

function localISO(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
function addDays(iso, amount) {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + amount);
  return localISO(d);
}

const today = localISO();
const yesterday = addDays(today, -1);
const dayBefore = addDays(today, -2);
const smokeEmail = `smoke-${Date.now()}@moodly.app`;
const smokePassword = 'smoke1234';
const newPassword = 'smoke5678';
let smokeToken = '';
let smokeUserId = 0;

async function step(name, fn) {
  try {
    await fn();
    console.log(`  ✓ ${name}`);
  } catch (error) {
    console.error(`  ✗ ${name}`);
    throw error;
  }
}

console.log(`Смоук-тест Moodly API: ${BASE}\n`);

// ---------- 1. Здоровье сервиса ----------
await step('health отвечает ok', async () => {
  const r = await call('GET', '/health');
  eq(r.status, 200, 'health status');
  ok(r.data.ok === true && r.data.service === 'moodly', 'health payload');
});

// ---------- 2. Демо-аккаунт и данные ----------
let demo;
await step('вход в демо-аккаунт', async () => {
  const r = await call('POST', '/auth/login', { body: { email: 'demo@moodly.app', password: 'demo1234' } });
  eq(r.status, 200, 'login status');
  ok(r.data.token && r.data.user.name === 'Аня', 'demo user');
  eq(r.data.user.goal, 'habit', 'demo goal');
  eq(r.data.user.onboarded, true, 'demo onboarded');
  demo = r.data;
});

await step('неверный пароль → 401', async () => {
  const r = await call('POST', '/auth/login', { body: { email: 'demo@moodly.app', password: 'wrong-pass' } });
  eq(r.status, 401, 'wrong password status');
  ok(typeof r.data.error === 'string' && r.data.error.length > 0, 'error message');
});

await step('демо-дневник: ≥30 дней и ≥37 записей', async () => {
  const all = await call('GET', '/entries?limit=200', { token: demo.token });
  eq(all.status, 200, 'entries status');
  ok(all.data.total >= 37, `ожидалось ≥37 записей, получено ${all.data.total}`);
  const dates = new Set(all.data.items.map((e) => e.date));
  ok(dates.size >= 30, `ожидалось ≥30 разных дат, получено ${dates.size}`);
  const moods = new Set(all.data.items.map((e) => e.mood));
  ok(moods.size >= 4, 'настроения разнообразны');
  ok(all.data.items.some((e) => e.kind === 'note' && e.note.length > 0), 'есть заметки с текстом');
  ok(all.data.items.some((e) => e.kind === 'checkin'), 'есть чек-ины');
  ok(all.data.items.some((e) => e.factors.length > 0), 'есть записи с факторами');
});

let demoFactors = [];
await step('демо: кастомный тег «Кофе» присутствует', async () => {
  const r = await call('GET', '/factors', { token: demo.token });
  eq(r.status, 200, 'factors status');
  ok(r.data.factors.length >= 21, `ожидалось ≥21 фактор, получено ${r.data.factors.length}`);
  ok(r.data.factors.some((f) => f.custom === true), 'есть свой тег');
  ok(r.data.factors.some((f) => f.label.toLowerCase().includes('кофе')), 'тег Кофе');
  demoFactors = r.data.factors;
});

await step('демо: аналитика наполнена (динамика, топ факторов, календарь)', async () => {
  const r = await call('GET', `/analytics?today=${today}`, { token: demo.token });
  eq(r.status, 200, 'analytics status');
  eq(r.data.week.length, 7, '7 дней недели');
  ok(r.data.monthDays.length >= 28, 'дни месяца');
  ok(r.data.totals.totalEntries >= 37, 'всего записей');
  ok(r.data.totals.totalCheckins >= 29, 'чек-инов ≥29');
  ok(r.data.topGood.length >= 1 || r.data.topBad.length >= 1, 'есть топ факторов');
  ok(r.data.factorUsage.length >= 3, 'использование факторов');
  ok(r.data.moodCounts.length === 5 && r.data.moodCounts.some((c) => c > 0), 'распределение настроений');
  ok(r.data.totals.avgMoodAll >= 1 && r.data.totals.avgMoodAll <= 5, 'среднее настроение');
});

await step('демо: фильтры дневника (настроение, фактор, период, поиск)', async () => {
  const byMood = await call('GET', '/entries?mood=4&limit=100', { token: demo.token });
  ok(byMood.data.items.length > 0 && byMood.data.items.every((e) => e.mood === 4), 'фильтр по настроению');
  const factor = demoFactors.find((f) => f.custom);
  const byFactor = await call('GET', `/entries?factor=${encodeURIComponent(factor.slug)}&limit=100`, { token: demo.token });
  ok(byFactor.data.items.length > 0, 'фильтр по фактору');
  ok(byFactor.data.items.every((e) => e.factors.some((f) => f.id === factor.id)), 'все записи с фактором');
  const byPeriod = await call('GET', `/entries?from=${addDays(today, -6)}&to=${today}&limit=200`, { token: demo.token });
  ok(byPeriod.data.items.every((e) => e.date >= addDays(today, -6) && e.date <= today), 'фильтр по периоду');
  const sample = byPeriod.data.items.concat(byMood.data.items).find((e) => e.note && e.note.trim().length > 3);
  if (sample) {
    const word = sample.note.trim().split(/\s+/)[0].replace(/[^\p{L}\p{N}]/gu, '').slice(0, 6);
    if (word.length >= 3) {
      const bySearch = await call('GET', `/entries?q=${encodeURIComponent(word)}&limit=100`, { token: demo.token });
      ok(bySearch.data.items.length > 0, 'поиск по заметкам');
      ok(bySearch.data.items.every((e) => e.note.toLowerCase().includes(word.toLowerCase())), 'результаты поиска совпадают');
    }
  }
  const badDate = await call('GET', '/entries?from=2026-13-99', { token: demo.token });
  eq(badDate.status, 400, 'некорректная дата → 400');
});

await step('демо: уведомления и push-ключ', async () => {
  const n = await call('GET', `/notifications?today=${today}`, { token: demo.token });
  eq(n.status, 200, 'notifications status');
  ok(Array.isArray(n.data.items), 'items array');
  ok(n.data.items.some((item) => item.kind === 'checkin' || item.kind === 'done'), 'напоминание о чек-ине или отметка «сделано»');
  const key = await call('GET', '/push/key', { token: demo.token });
  eq(key.status, 200, 'push key status');
  ok(typeof key.data.publicKey === 'string' && key.data.publicKey.length > 40, 'VAPID public key');
});

await step('демо: экспорт CSV', async () => {
  const r = await call('GET', '/me/export.csv', { token: demo.token, raw: true });
  eq(r.status, 200, 'export status');
  ok((r.headers.get('content-type') || '').includes('text/csv'), 'content-type csv');
  ok(r.data.includes('Дата'), 'заголовок CSV');
  ok(r.data.split('\r\n').filter(Boolean).length >= 38, 'строки CSV');
});

await step('демо: доступ к админке запрещён', async () => {
  const r = await call('GET', '/admin/stats', { token: demo.token });
  eq(r.status, 403, 'non-admin → 403');
});

// ---------- 3. Новый пользователь: полный жизненный цикл ----------
await step('регистрация нового пользователя', async () => {
  const r = await call('POST', '/auth/register', {
    body: { email: smokeEmail, password: smokePassword, name: 'Смоук Тест', goal: 'understand' },
  });
  eq(r.status, 201, 'register status');
  ok(r.data.token, 'token');
  smokeToken = r.data.token;
  smokeUserId = r.data.user.id;
  eq(r.data.user.onboarded, true, 'goal → onboarded');
  eq(r.data.user.goal, 'understand', 'goal сохранена');
});

await step('повторная регистрация того же e-mail → 409', async () => {
  const r = await call('POST', '/auth/register', { body: { email: smokeEmail, password: smokePassword } });
  eq(r.status, 409, 'duplicate email');
});

await step('регистрация без цели → onboarded=false', async () => {
  const email = `smoke2-${Date.now()}@moodly.app`;
  const r = await call('POST', '/auth/register', { body: { email, password: smokePassword } });
  eq(r.status, 201, 'register without goal');
  eq(r.data.user.onboarded, false, 'onboarded false');
  const onboard = await call('PATCH', '/me', { token: r.data.token, body: { goal: 'track', onboarded: true } });
  eq(onboard.status, 200, 'onboarding patch');
  eq(onboard.data.user.onboarded, true, 'onboarded true');
  eq(onboard.data.user.goal, 'track', 'goal updated');
  const del = await call('DELETE', '/me', { token: r.data.token, body: { password: smokePassword } });
  eq(del.status, 200, 'cleanup second user');
});

await step('регистрация после пропущенного онбординга → onboarded=true', async () => {
  const email = `smoke3-${Date.now()}@moodly.app`;
  const r = await call('POST', '/auth/register', {
    body: { email, password: smokePassword, name: 'Пропустил онбординг', onboarded: true },
  });
  eq(r.status, 201, 'register with onboarded flag');
  eq(r.data.user.onboarded, true, 'onboarded true без цели');
  eq(r.data.user.goal, null, 'goal remains empty');
  const del = await call('DELETE', '/me', { token: r.data.token, body: { password: smokePassword } });
  eq(del.status, 200, 'cleanup skipped-onboarding user');
});

let customFactorId = 0;
let customFactorSlug = '';
await step('создание своего тега', async () => {
  const r = await call('POST', '/factors', { token: smokeToken, body: { label: 'Смоук-тест' } });
  eq(r.status, 201, 'create factor');
  ok(r.data.factor.custom === true, 'custom flag');
  customFactorId = r.data.factor.id;
  customFactorSlug = r.data.factor.slug;
  const dup = await call('POST', '/factors', { token: smokeToken, body: { label: 'смоук-тест' } });
  eq(dup.status, 409, 'duplicate custom tag → 409');
  const short = await call('POST', '/factors', { token: smokeToken, body: { label: 'x' } });
  eq(short.status, 400, 'too short label → 400');
});

let noteEntryId = 0;
await step('создание заметки с факторами и фото-ссылкой', async () => {
  const r = await call('POST', '/entries', {
    token: smokeToken,
    body: {
      kind: 'note',
      date: today,
      mood: 4,
      note: 'Пробная запись про прогулку',
      factorIds: [customFactorId, demoFactors[0].id],
      photoUrl: 'https://example.com/photo.jpg',
      photoLabel: 'Прогулка',
    },
  });
  eq(r.status, 201, 'create note');
  noteEntryId = r.data.entry.id;
  eq(r.data.entry.factors.length, 2, '2 фактора');
  eq(r.data.entry.photoUrl, 'https://example.com/photo.jpg', 'photo url');
  eq(r.data.entry.photoLabel, 'Прогулка', 'photo label');
  const badPhoto = await call('POST', '/entries', { token: smokeToken, body: { mood: 3, photoUrl: 'javascript:alert(1)' } });
  eq(badPhoto.status, 400, 'невалидная ссылка на фото → 400');
  const badMood = await call('POST', '/entries', { token: smokeToken, body: { mood: 9 } });
  eq(badMood.status, 400, 'невалидное настроение → 400');
});

await step('чтение, редактирование заметки', async () => {
  const get = await call('GET', `/entries/${noteEntryId}`, { token: smokeToken });
  eq(get.status, 200, 'get entry');
  eq(get.data.entry.note, 'Пробная запись про прогулку', 'note text');
  const patch = await call('PATCH', `/entries/${noteEntryId}`, {
    token: smokeToken,
    body: { mood: 5, note: 'Обновлённая запись', factorIds: [customFactorId] },
  });
  eq(patch.status, 200, 'patch entry');
  eq(patch.data.entry.mood, 5, 'mood updated');
  eq(patch.data.entry.factors.length, 1, 'factors updated');
  const clearPhoto = await call('PATCH', `/entries/${noteEntryId}`, { token: smokeToken, body: { photoUrl: '' } });
  eq(clearPhoto.status, 200, 'clear photo url');
  eq(clearPhoto.data.entry.photoUrl, null, 'photo url cleared');
  eq(clearPhoto.data.entry.photoLabel, null, 'подпись к фото очищена вместе со ссылкой');
});

await step('фильтры и поиск по своим записям', async () => {
  const byMood = await call('GET', '/entries?mood=5', { token: smokeToken });
  ok(byMood.data.items.some((e) => e.id === noteEntryId), 'mood filter');
  const byFactor = await call('GET', `/entries?factor=${encodeURIComponent(customFactorSlug)}`, { token: smokeToken });
  ok(byFactor.data.items.some((e) => e.id === noteEntryId), 'factor filter by slug');
  const byFactorId = await call('GET', `/entries?factor=${customFactorId}`, { token: smokeToken });
  ok(byFactorId.data.items.some((e) => e.id === noteEntryId), 'factor filter by id');
  const unknownFactor = await call('GET', '/entries?factor=no-such-tag', { token: smokeToken });
  eq(unknownFactor.data.total, 0, 'неизвестный фактор → пусто');
  const bySearch = await call('GET', '/entries?q=Обновлённая', { token: smokeToken });
  ok(bySearch.data.items.some((e) => e.id === noteEntryId), 'search');
  const bySearchLower = await call('GET', `/entries?q=${encodeURIComponent('обновлённая запись')}`, { token: smokeToken });
  ok(bySearchLower.data.items.some((e) => e.id === noteEntryId), 'поиск по заметке без учёта регистра (кириллица)');
  const byFactorSearch = await call('GET', `/entries?q=${encodeURIComponent('смоук-тест')}`, { token: smokeToken });
  ok(byFactorSearch.data.items.some((e) => e.id === noteEntryId), 'поиск по названию фактора без учёта регистра');
  const none = await call('GET', '/entries?q=неттакогослова', { token: smokeToken });
  eq(none.data.total, 0, 'empty search');
});

await step('будущие даты отклоняются API', async () => {
  const future = addDays(today, 5);
  const note = await call('POST', '/entries', { token: smokeToken, body: { date: future, mood: 3, note: 'из будущего' } });
  eq(note.status, 400, 'заметка будущей датой → 400');
  const checkin = await call('POST', '/checkin', { token: smokeToken, body: { date: addDays(today, 10), mood: 4 } });
  eq(checkin.status, 400, 'чек-ин будущей датой → 400');
  const patch = await call('PATCH', `/entries/${noteEntryId}`, { token: smokeToken, body: { date: addDays(today, 3) } });
  eq(patch.status, 400, 'перенос записи в будущее → 400');
});

await step('слишком большое тело запроса → 413', async () => {
  const r = await call('POST', '/entries', { token: smokeToken, body: { mood: 3, note: 'я'.repeat(600000) } });
  eq(r.status, 413, 'oversized body → 413');
  ok(typeof r.data.error === 'string' && r.data.error.length > 0, 'friendly 413 message');
});

await step('чек-ин: создание, повторное сохранение (upsert), запрет дубля', async () => {
  const before = await call('GET', `/checkin/today?date=${today}`, { token: smokeToken });
  eq(before.data.entry, null, 'до чек-ина пусто');
  const create = await call('POST', '/checkin', {
    token: smokeToken,
    body: { date: today, mood: 3, note: 'Первый чек-ин', factorIds: [demoFactors[0].id] },
  });
  eq(create.status, 201, 'checkin created');
  eq(create.data.created, true, 'created flag');
  eq(create.data.entry.kind, 'checkin', 'kind checkin');
  const update = await call('POST', '/checkin', { token: smokeToken, body: { date: today, mood: 4, note: 'Обновлённый чек-ин' } });
  eq(update.status, 200, 'checkin updated');
  eq(update.data.updated, true, 'updated flag');
  eq(update.data.entry.mood, 4, 'mood upserted');
  eq(update.data.entry.id, create.data.entry.id, 'тот же id');
  const after = await call('GET', `/checkin/today?date=${today}`, { token: smokeToken });
  eq(after.data.entry.mood, 4, 'today checkin');
  const dup = await call('POST', '/entries', { token: smokeToken, body: { kind: 'checkin', date: today, mood: 2 } });
  eq(dup.status, 409, 'дубль чек-ина → 409');
});

await step('перенос чек-ина на занятую дату → 409', async () => {
  const second = await call('POST', '/checkin', { token: smokeToken, body: { date: yesterday, mood: 2 } });
  eq(second.status, 201, 'второй чек-ин');
  const move = await call('PATCH', `/entries/${second.data.entry.id}`, { token: smokeToken, body: { date: today } });
  eq(move.status, 409, 'перенос на занятую дату');
  const extraNote = await call('POST', '/entries', { token: smokeToken, body: { kind: 'note', date: yesterday, mood: 5, note: 'Ещё заметка' } });
  eq(extraNote.status, 201, 'вторая запись на дату');
});

await step('аналитика нового пользователя', async () => {
  const r = await call('GET', `/analytics?today=${today}`, { token: smokeToken });
  eq(r.status, 200, 'analytics status');
  eq(r.data.streak, 2, 'streak 2 дня (сегодня и вчера)');
  eq(r.data.totals.totalEntries, 4, 'всего 4 записи');
  eq(r.data.totals.totalCheckins, 2, '2 чек-ина');
  const mondayOffset = (new Date(`${today}T00:00:00`).getDay() + 6) % 7;
  const inSameWeek = yesterday >= addDays(today, -mondayOffset);
  eq(r.data.weekFilled >= (inSameWeek ? 2 : 1), true, 'заполнено дней текущей недели (в понедельник вчера уже прошлая неделя)');
  const monthDay = r.data.monthDays.find((d) => d.date === today);
  ok(monthDay && monthDay.mood === 4.5, 'среднее за день 4.5 (чек-ин 4 + заметка 5)');
  const otherMonth = await call('GET', '/analytics?month=2024-02', { token: smokeToken });
  eq(otherMonth.data.monthDays.length, 29, 'февраль 2024 — 29 дней');
});

await step('уведомления: после чек-ина напоминание меняется на «сделано»', async () => {
  const r = await call('GET', `/notifications?today=${today}`, { token: smokeToken });
  ok(r.data.items.some((i) => i.kind === 'done'), 'done item');
  ok(!r.data.items.some((i) => i.id === `checkin-${today}`), 'нет напоминания о чек-ине');
  const tomorrow = await call('GET', `/notifications?today=${addDays(today, 1)}`, { token: smokeToken });
  ok(tomorrow.data.items.some((i) => i.id === `checkin-${addDays(today, 1)}`), 'на завтра есть напоминание');
});

await step('обновление профиля и валидация', async () => {
  const r = await call('PATCH', '/me', {
    token: smokeToken,
    body: { name: 'Смоук Обновлённый', theme: 'dark', reminderTime: '20:30', dnd: true, avatarColor: 'peach', timezone: 300 },
  });
  eq(r.status, 200, 'patch me');
  eq(r.data.user.name, 'Смоук Обновлённый', 'name');
  eq(r.data.user.theme, 'dark', 'theme');
  eq(r.data.user.reminderTime, '20:30', 'reminder time');
  eq(r.data.user.dnd, true, 'dnd');
  eq(r.data.user.avatarColor, 'peach', 'avatar color');
  eq(r.data.user.timezone, 300, 'timezone');
  eq((await call('PATCH', '/me', { token: smokeToken, body: { reminderTime: '25:99' } })).status, 400, 'bad time');
  eq((await call('PATCH', '/me', { token: smokeToken, body: { avatarColor: 'rainbow' } })).status, 400, 'bad color');
  eq((await call('PATCH', '/me', { token: smokeToken, body: { theme: 'neon' } })).status, 400, 'bad theme');
  eq((await call('PATCH', '/me', { token: smokeToken, body: { goal: 'nonsense' } })).status, 400, 'bad goal');
  const off = await call('PATCH', '/me', { token: smokeToken, body: { remindersEnabled: false } });
  eq(off.data.user.remindersEnabled, false, 'reminders off');
  await call('PATCH', '/me', { token: smokeToken, body: { remindersEnabled: true, dnd: false } });
});

await step('push: подписка, тест без подписки, отписка', async () => {
  const noSub = await call('POST', '/push/test', { token: smokeToken });
  eq(noSub.status, 400, 'test без подписки → 400');
  const bad = await call('POST', '/push/subscribe', { token: smokeToken, body: { subscription: { endpoint: 'x' } } });
  eq(bad.status, 400, 'неполная подписка → 400');
  const sub = await call('POST', '/push/subscribe', {
    token: smokeToken,
    body: {
      subscription: { endpoint: 'https://push.example.test/smoke-endpoint', keys: { p256dh: 'BOrq', auth: 'auth' } },
      timezone: 180,
    },
  });
  eq(sub.status, 200, 'subscribe');
  eq(sub.data.subscribed, true, 'subscribed flag');
  const unsub = await call('POST', '/push/unsubscribe', { token: smokeToken, body: {} });
  eq(unsub.status, 200, 'unsubscribe');
});

await step('смена пароля', async () => {
  const wrong = await call('POST', '/me/password', { token: smokeToken, body: { currentPassword: 'nope', newPassword } });
  eq(wrong.status, 400, 'неверный текущий пароль → 400');
  const short = await call('POST', '/me/password', { token: smokeToken, body: { currentPassword: smokePassword, newPassword: '123' } });
  eq(short.status, 400, 'короткий новый пароль → 400');
  const good = await call('POST', '/me/password', { token: smokeToken, body: { currentPassword: smokePassword, newPassword } });
  eq(good.status, 200, 'password changed');
  const oldLogin = await call('POST', '/auth/login', { body: { email: smokeEmail, password: smokePassword } });
  eq(oldLogin.status, 401, 'старый пароль не работает');
  const newLogin = await call('POST', '/auth/login', { body: { email: smokeEmail, password: newPassword } });
  eq(newLogin.status, 200, 'новый пароль работает');
  smokeToken = newLogin.data.token;
});

await step('удаление записей', async () => {
  const del = await call('DELETE', `/entries/${noteEntryId}`, { token: smokeToken });
  eq(del.status, 200, 'delete entry');
  eq((await call('GET', `/entries/${noteEntryId}`, { token: smokeToken })).status, 404, 'удалённая запись → 404');
  eq((await call('DELETE', `/entries/999999`, { token: smokeToken })).status, 404, 'чужая/несуществующая запись → 404');
});

await step('CSV-экспорт экранирует формулы из заметок', async () => {
  const note = await call('POST', '/entries', {
    token: smokeToken,
    body: { date: yesterday, mood: 4, note: '=HYPERLINK("http://example.test","клик")' },
  });
  eq(note.status, 201, 'create formula-like note');
  const csv = await call('GET', '/me/export.csv', { token: smokeToken, raw: true });
  eq(csv.status, 200, 'user export csv');
  ok(csv.data.includes(`'=HYPERLINK`), 'формула экранирована апострофом');
});

await step('чужой доступ к записи запрещён', async () => {
  const someDemoEntry = await call('GET', '/entries?limit=1', { token: demo.token });
  const id = someDemoEntry.data.items[0].id;
  eq((await call('GET', `/entries/${id}`, { token: smokeToken })).status, 404, 'нельзя читать чужую запись');
  eq((await call('PATCH', `/entries/${id}`, { token: smokeToken, body: { mood: 1 } })).status, 404, 'нельзя менять чужую запись');
  eq((await call('DELETE', `/entries/${id}`, { token: smokeToken })).status, 404, 'нельзя удалить чужую запись');
});

await step('удаление аккаунта с подтверждением пароля', async () => {
  const wrong = await call('DELETE', '/me', { token: smokeToken, body: { password: 'wrong' } });
  eq(wrong.status, 400, 'неверный пароль → 400');
  const okDel = await call('DELETE', '/me', { token: smokeToken, body: { password: newPassword } });
  eq(okDel.status, 200, 'account deleted');
  const me = await call('GET', '/me', { token: smokeToken });
  eq(me.status, 401, 'токен удалённого пользователя не работает');
});

// ---------- 4. Второй пользователь и админ ----------
await step('второй пользователь (Максим) существует', async () => {
  const r = await call('POST', '/auth/login', { body: { email: 'max@moodly.app', password: 'demo1234' } });
  eq(r.status, 200, 'max login');
  const entries = await call('GET', '/entries', { token: r.data.token });
  ok(entries.data.total >= 4, 'у Максима есть записи');
});

await step('админ: статистика, справочник факторов, выгрузка', async () => {
  const login = await call('POST', '/auth/login', { body: { email: 'admin@moodly.app', password: 'admin1234' } });
  eq(login.status, 200, 'admin login');
  eq(login.data.user.role, 'admin', 'admin role');
  const token = login.data.token;
  const stats = await call('GET', '/admin/stats', { token });
  eq(stats.status, 200, 'admin stats');
  ok(stats.data.totals.users >= 2, 'users ≥2');
  ok(stats.data.totals.entries >= 41, 'entries ≥41');
  ok(stats.data.totals.avgMood >= 1 && stats.data.totals.avgMood <= 5, 'avg mood');
  eq(stats.data.moodCounts.length, 5, 'mood counts');
  ok(stats.data.moodCounts.reduce((a, b) => a + b, 0) === stats.data.totals.entries, 'сумма moodCounts = entries');
  ok(stats.data.factors.length >= 20, 'факторы в справочнике');
  ok(stats.data.factors.every((f) => !('note' in f) && !('email' in f)), 'без личных данных');
  ok(Array.isArray(stats.data.daily) && stats.data.daily.length >= 1, 'daily');

  const add = await call('POST', '/admin/factors', { token, body: { label: 'Смоук-фактор', emoji: '🧪' } });
  eq(add.status, 201, 'admin add factor');
  const id = add.data.factor.id;
  eq((await call('POST', '/admin/factors', { token, body: { label: 'смоук-фактор' } })).status, 409, 'дубль в справочнике');
  eq((await call('PATCH', `/admin/factors/${id}`, { token, body: { label: 'Сон' } })).status, 409, 'переименование в существующий фактор → 409');
  eq((await call('PATCH', `/admin/factors/${id}`, { token, body: { label: 'смоук-фактор 2' } })).status, 200, 'переименование в свой уникальный фактор → 200');
  eq((await call('PATCH', `/admin/factors/${id}`, { token, body: { label: 'Смоук-фактор 2', emoji: '🔬' } })).status, 200, 'admin edit factor');
  const off = await call('PATCH', `/admin/factors/${id}`, { token, body: { active: false } });
  eq(off.status, 200, 'admin disable factor');
  const offDel = await call('DELETE', `/admin/factors/${id}`, { token });
  eq(offDel.status, 200, 'admin soft delete');
  const after = await call('GET', '/admin/stats', { token });
  const row = after.data.factors.find((f) => f.id === id);
  ok(row && row.label === 'Смоук-фактор 2' && row.active === false, 'фактор обновлён и выключен');
  // выключенный общий фактор не попадает в /factors у пользователей
  const userFactors = await call('GET', '/factors', { token: demo.token });
  ok(!userFactors.data.factors.some((f) => f.id === id), 'выключенный фактор скрыт из подсказок');

  const csv = await call('GET', '/admin/export.csv', { token, raw: true });
  eq(csv.status, 200, 'admin csv');
  ok(csv.data.includes('Показатель') && csv.data.includes('Смоук-фактор 2'), 'csv content');
  ok(!csv.data.includes('@moodly.app'), 'в выгрузке нет e-mail');
  ok(!csv.data.includes('Пробная запись'), 'в выгрузке нет заметок');
});

await step('без токена API отвечает 401', async () => {
  eq((await call('GET', '/entries')).status, 401, 'entries 401');
  eq((await call('GET', '/me')).status, 401, 'me 401');
  eq((await call('GET', '/admin/stats')).status, 401, 'admin 401');
  eq((await call('GET', '/nope')).status, 401, 'неизвестный путь без токена → 401');
  eq((await call('GET', '/nope', { token: demo.token })).status, 404, 'неизвестный путь с токеном → 404');
});

console.log(`\nГотово: ${passed} проверок пройдено.`);
