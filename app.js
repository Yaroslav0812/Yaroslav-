'use strict';

/* ===== Дані ===== */
const DEFAULT_APPS = [
  { id: 'tiktok', name: 'TikTok', emoji: '🎵' },
  { id: 'instagram', name: 'Instagram', emoji: '📸' },
  { id: 'youtube', name: 'YouTube', emoji: '▶️' },
  { id: 'telegram', name: 'Telegram', emoji: '✈️' },
  { id: 'games', name: 'ігри', emoji: '🎮' },
  { id: 'phone', name: 'телефон', emoji: '📱' },
];
const TIMES = [30, 60, 90, 120, 180, 240];
const QUOTES = [
  'Дисципліна — це вибирати між тим, чого хочеш зараз, і тим, чого хочеш найбільше.',
  'Нудьга мине за 5 хвилин. Результат залишиться.',
  'Кожна хвилина без скролу — це хвилина для себе.',
  'Ти сильніший за алгоритм.',
  'Маленькі перемоги щодня = велика перемога.',
  'Зроби зараз одну корисну річ. Будь-яку.',
  'Не думай про весь час. Протримайся ще 10 хвилин.',
  'Випий води, розімнись, подихай. Ти молодець.',
];
const POINTS_PER_LEVEL = 50;
const STORE_KEY = 'focus-app-v1';

/* ===== Стан ===== */
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    if (s && typeof s === 'object') return s;
  } catch (e) { /* ignore */ }
  return null;
}
const state = Object.assign({
  active: null,          // { appName, emoji, minutes, start, end }
  pendingFinish: null,   // те саме, коли час вийшов і чекаємо відповіді
  history: [],           // { appName, emoji, minutes, start, ended, ok }
  points: 0,
  customApps: [],
  offer: null,
}, load() || {});

function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
}

/* ===== Допоміжні ===== */
const $ = (id) => document.getElementById(id);
const allApps = () => DEFAULT_APPS.concat(state.customApps);
const rand = (arr) => arr[Math.floor(Math.random() * arr.length)];
const reward = (min) => Math.round(min / 10);
const dayKey = (t) => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };

function fmtDuration(min) {
  const h = Math.floor(min / 60), m = min % 60;
  const hWord = (n) => {
    const a = n % 10, b = n % 100;
    if (a === 1 && b !== 11) return 'годину';
    if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return 'години';
    return 'годин';
  };
  if (h && m) return h + ' год ' + m + ' хв';
  if (h) return h + ' ' + hWord(h);
  return m + ' хвилин';
}
function fmtClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h + ':' + String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
}
function fmtTime(t) {
  return new Date(t).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
}

let toastTimer;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

/* ===== Пропозиція ===== */
function newOffer() {
  const app = rand(allApps());
  let minutes = rand(TIMES);
  if (state.offer && state.offer.appName === app.name && state.offer.minutes === minutes) minutes = rand(TIMES);
  state.offer = { appName: app.name, emoji: app.emoji, minutes };
  save();
  renderOffer();
}
function renderOffer() {
  const o = state.offer;
  $('offer-emoji').textContent = o.emoji;
  $('offer-app').textContent = o.appName;
  $('offer-time').textContent = fmtDuration(o.minutes);
  $('offer-reward').textContent = 'Нагорода: +' + reward(o.minutes) + ' ⭐';
}

/* ===== Свій вибір ===== */
let pickedApp = DEFAULT_APPS[0];
let pickedTime = 60;

function renderChips() {
  const appBox = $('app-chips');
  appBox.innerHTML = '';
  allApps().forEach((a) => {
    const b = document.createElement('button');
    b.className = 'chip' + (a.name === pickedApp.name ? ' on' : '');
    b.textContent = a.emoji + ' ' + a.name;
    b.onclick = () => { pickedApp = a; renderChips(); };
    appBox.appendChild(b);
  });
  const timeBox = $('time-chips');
  timeBox.innerHTML = '';
  TIMES.forEach((t) => {
    const b = document.createElement('button');
    b.className = 'chip' + (t === pickedTime ? ' on' : '');
    b.textContent = t < 60 ? t + ' хв' : (t / 60) + ' год';
    b.onclick = () => { pickedTime = t; renderChips(); };
    timeBox.appendChild(b);
  });
}

/* ===== Челендж ===== */
function startChallenge(appName, emoji, minutes) {
  const now = Date.now();
  state.active = { appName, emoji, minutes, start: now, end: now + minutes * 60000 };
  save();
  askNotifications();
  toast('Поїхали! Без ' + appName + ' до ' + fmtTime(state.active.end));
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function finishChallenge(ok) {
  const c = state.pendingFinish || state.active;
  if (!c) return;
  const ended = ok ? c.end : Date.now();
  state.history.unshift({ appName: c.appName, emoji: c.emoji, minutes: c.minutes, start: c.start, ended, ok });
  state.history = state.history.slice(0, 300);
  if (ok) state.points += reward(c.minutes);
  state.active = null;
  state.pendingFinish = null;
  newOffer();
  save();
  toast(ok ? 'Красава! +' + reward(c.minutes) + ' ⭐' : 'Нічого, наступного разу вийде 💪');
  render();
}

function tick() {
  const a = state.active;
  if (!a) return;
  const left = a.end - Date.now();
  if (left <= 0) {
    state.pendingFinish = a;
    state.active = null;
    save();
    notify('Час вийшов! 🏁', 'Ти протримався без ' + a.appName + '? Відкрий додаток і забери бали.');
    render();
    return;
  }
  $('countdown').textContent = fmtClock(left);
  const total = a.end - a.start;
  const circ = 2 * Math.PI * 52;
  const fg = $('ring-fg');
  fg.style.strokeDasharray = circ;
  fg.style.strokeDashoffset = circ * (left / total);
}

/* ===== Сповіщення ===== */
function askNotifications() {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {});
  }
}
function notify(title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  if (navigator.serviceWorker && navigator.serviceWorker.ready) {
    navigator.serviceWorker.ready
      .then((reg) => reg.showNotification(title, { body, icon: 'icons/icon-192.png' }))
      .catch(() => { try { new Notification(title, { body }); } catch (e) { /* ignore */ } });
  } else {
    try { new Notification(title, { body }); } catch (e) { /* ignore */ }
  }
}

/* ===== Статистика ===== */
function streaks() {
  const days = new Set(state.history.filter((h) => h.ok).map((h) => dayKey(h.ended)));
  // поточна серія: від сьогодні (або вчора, якщо сьогодні ще нічого) назад
  let cur = 0;
  const d = new Date();
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  while (days.has(dayKey(d))) { cur++; d.setDate(d.getDate() - 1); }
  // найкраща серія
  const sorted = [...days].map((k) => { const [y, m, dd] = k.split('-').map(Number); return new Date(y, m - 1, dd).getTime(); }).sort((a, b) => a - b);
  let best = 0, run = 0, prev = null;
  sorted.forEach((t) => {
    run = prev !== null && Math.round((t - prev) / 86400000) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  });
  return { cur, best };
}
function hoursOn(key) {
  return state.history.filter((h) => h.ok && dayKey(h.ended) === key).reduce((s, h) => s + h.minutes, 0) / 60;
}
const round1 = (n) => Math.round(n * 10) / 10;

function renderStats() {
  const level = Math.floor(state.points / POINTS_PER_LEVEL) + 1;
  const into = state.points % POINTS_PER_LEVEL;
  const st = streaks();
  $('points').textContent = state.points;
  $('streak').textContent = st.cur;
  $('level').textContent = level;
  $('level2').textContent = level;
  $('today-hours').textContent = round1(hoursOn(dayKey(Date.now())));
  $('level-bar').style.width = (into / POINTS_PER_LEVEL * 100) + '%';
  $('level-hint').textContent = 'До наступного рівня: ' + (POINTS_PER_LEVEL - into) + ' ⭐';

  const done = state.history.filter((h) => h.ok);
  $('s-done').textContent = done.length;
  $('s-fail').textContent = state.history.length - done.length;
  $('s-hours').textContent = round1(done.reduce((s, h) => s + h.minutes, 0) / 60);
  $('s-best').textContent = st.best;

  // тиждень
  const week = $('week');
  week.innerHTML = '';
  const vals = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    vals.push({ d, v: hoursOn(dayKey(d)), today: i === 0 });
  }
  const max = Math.max(1, ...vals.map((x) => x.v));
  vals.forEach((x) => {
    const col = document.createElement('div');
    col.className = 'col' + (x.today ? ' today' : '');
    const v = document.createElement('div'); v.className = 'v'; v.textContent = x.v ? round1(x.v) : '';
    const b = document.createElement('div'); b.className = 'b'; b.style.height = (x.v / max * 100) + '%';
    const l = document.createElement('small'); l.textContent = x.d.toLocaleDateString('uk-UA', { weekday: 'short' });
    col.append(v, b, l);
    week.appendChild(col);
  });

  // історія
  const ul = $('history');
  ul.innerHTML = '';
  state.history.slice(0, 30).forEach((h) => {
    const li = document.createElement('li');
    const left = document.createElement('span');
    left.textContent = h.emoji + ' ' + h.appName + ' · ' + fmtDuration(h.minutes) + ' · ' +
      new Date(h.start).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' });
    const right = document.createElement('span');
    right.className = h.ok ? 'ok' : 'bad';
    right.textContent = h.ok ? '+' + reward(h.minutes) + ' ⭐' : 'зірвано';
    li.append(left, right);
    ul.appendChild(li);
  });
  $('history-empty').classList.toggle('hidden', state.history.length > 0);
}

/* ===== Рендер ===== */
let timer = null;
let quoteTimer = null;
function render() {
  const a = state.active, p = state.pendingFinish;
  $('offer').classList.toggle('hidden', !!(a || p));
  $('custom').classList.toggle('hidden', !!(a || p));
  $('active').classList.toggle('hidden', !a);
  $('finish').classList.toggle('hidden', !p);

  clearInterval(timer); clearInterval(quoteTimer);
  if (a) {
    $('active-app').textContent = a.appName;
    $('active-emoji').textContent = a.emoji;
    $('active-until').textContent = 'до ' + fmtTime(a.end);
    $('quote').textContent = rand(QUOTES);
    tick();
    timer = setInterval(tick, 1000);
    quoteTimer = setInterval(() => { $('quote').textContent = rand(QUOTES); }, 20000);
  }
  if (p) $('finish-app').textContent = p.appName;
  renderStats();
}

/* ===== Події ===== */
$('accept').onclick = () => startChallenge(state.offer.appName, state.offer.emoji, state.offer.minutes);
$('reroll').onclick = newOffer;
$('start-custom').onclick = () => startChallenge(pickedApp.name, pickedApp.emoji, pickedTime);
$('give-up').onclick = () => { if (confirm('Точно здаєшся? Бали за цей виклик не нарахуються.')) finishChallenge(false); };
$('honest-yes').onclick = () => finishChallenge(true);
$('honest-no').onclick = () => finishChallenge(false);
$('reset').onclick = () => {
  if (!confirm('Видалити всю історію і бали?')) return;
  state.history = []; state.points = 0; state.active = null; state.pendingFinish = null;
  newOffer(); save(); render(); toast('Дані скинуто');
};
$('add-app').onsubmit = (e) => {
  e.preventDefault();
  const name = $('new-app').value.trim();
  if (!name) return;
  if (allApps().some((a) => a.name.toLowerCase() === name.toLowerCase())) { toast('Такий вже є'); return; }
  const app = { id: 'c' + Date.now(), name, emoji: '⭐' };
  state.customApps.push(app);
  pickedApp = app;
  $('new-app').value = '';
  save(); renderChips();
};
document.querySelectorAll('.bottom button').forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll('.bottom button').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + btn.dataset.tab));
    window.scrollTo({ top: 0 });
  };
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

/* ===== Старт ===== */
if (!state.offer) newOffer(); else renderOffer();
renderChips();
render();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
