
# number-our-days
A daily reminder of the gift of time. Psalm 90:12.
const PREFIX = 'number-our-days-';
const CACHE = PREFIX + 'v2';
const ASSETS = ['./', './index.html', './styles.css', './app.js', './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
  event.respondWith(fetch(event.request).catch(async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(event.request)) ||
      (event.request.mode === 'navigate' && await cache.match('./index.html')) ||
      Response.error();
  }));
});

{
  "name": "Number Our Days",
  "short_name": "Our Days",
  "description": "A daily reminder to number our days and receive today as a gift.",
  "start_url": "./",
  "scope": "./",
  "display": "standalone",
  "background_color": "#f6f0e3",
  "theme_color": "#536b57",
  "icons": [
    { "src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any maskable" },
    { "src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable" }
  ]
}

(() => {
  'use strict';

  const STORAGE_KEY = 'numberOurDays.settings.v1';
  const DAY_MS = 86400000;
  const form = document.querySelector('#settings-form');
  const setup = document.querySelector('.setup');
  const reflection = document.querySelector('#reflection');
  const birthDateInput = document.querySelector('#birth-date');
  const lifespanInput = document.querySelector('#lifespan');
  let activeSettings = null;
  let lastDay;

  function parseDate(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return null;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return date.getFullYear() === Number(match[1]) && date.getMonth() === Number(match[2]) - 1 && date.getDate() === Number(match[3]) ? date : null;
  }

  function atLocalMidnight(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function addCalendarYears(date, years) {
    const target = new Date(date.getFullYear() + years, date.getMonth(), date.getDate());
    if (date.getMonth() === 1 && date.getDate() === 29 && target.getMonth() !== 1) {
      return new Date(date.getFullYear() + years, 1, 28);
    }
    return target;
  }

  function calendarDaysBetween(start, end) {
    const startUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
    const endUtc = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
    return Math.round((endUtc - startUtc) / DAY_MS);
  }

  function render(settings) {
    const birthDate = parseDate(settings.birthDate);
    const lifespan = Number(settings.lifespan);
    if (!birthDate || !Number.isInteger(lifespan) || lifespan < 1 || lifespan > 150) return false;

    const today = atLocalMidnight(new Date());
    if (birthDate > today) return false;
    activeSettings = settings;
    lastDay = today.getTime();
    const target = addCalendarYears(birthDate, lifespan);
    const totalDays = Math.max(1, calendarDaysBetween(birthDate, target));
    const livedDays = Math.max(0, calendarDaysBetween(birthDate, today));
    const remaining = calendarDaysBetween(today, target);
    const beyondTarget = remaining < 0;
    const progress = Math.min(100, Math.max(0, (livedDays / totalDays) * 100));

    document.querySelector('#days-remaining').textContent = Math.abs(remaining).toLocaleString();
    document.querySelector('#countdown-label').textContent = beyondTarget ? 'Days beyond the assumed horizon' : 'Days remaining in this assumption';
    document.querySelector('#target-date').textContent = `${beyondTarget ? 'Assumed horizon was' : 'Assumed horizon'} ${target.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}`;
    document.querySelector('#gift-message').hidden = !beyondTarget;
    document.querySelector('#days-lived').textContent = livedDays.toLocaleString();
    document.querySelector('#progress-percent').textContent = progress.toFixed(1).replace('.0', '');
    document.querySelector('#progress-fill').style.width = `${progress}%`;
    document.querySelector('.progress-track').setAttribute('aria-valuenow', String(Math.round(progress)));
    document.querySelector('.progress-track').setAttribute('aria-valuetext', `${progress.toFixed(1)} percent of assumed lifespan`);
    setup.hidden = true;
    reflection.hidden = false;
    return true;
  }

  function loadSettings() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { return null; }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const settings = { birthDate: birthDateInput.value, lifespan: Number(lifespanInput.value) };
    const birthDate = parseDate(settings.birthDate);
    if (!birthDate || birthDate > atLocalMidnight(new Date())) {
      birthDateInput.setCustomValidity('Enter a birth date that is today or earlier.');
      birthDateInput.reportValidity();
      return;
    }
    birthDateInput.setCustomValidity('');
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch { /* Still show the calculation. */ }
    render(settings);
    document.querySelector('#countdown-heading').focus();
  });

  birthDateInput.addEventListener('input', () => birthDateInput.setCustomValidity(''));
  document.querySelector('#edit-settings').addEventListener('click', () => {
    reflection.hidden = true;
    setup.hidden = false;
    birthDateInput.focus();
  });

  const saved = loadSettings();
  if (saved) {
    birthDateInput.value = saved.birthDate || '';
    lifespanInput.value = saved.lifespan || 80;
    render(saved);
  }

  function refreshDay() {
    if (!reflection.hidden && activeSettings && atLocalMidnight(new Date()).getTime() !== lastDay) {
      render(activeSettings);
    }
  }
  window.setInterval(refreshDay, 1000);
  document.addEventListener('visibilitychange', refreshDay);
  window.addEventListener('pageshow', refreshDay);

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js').catch(() => {}));
  }
})();

:root {
  color-scheme: light;
  --cream: #f6f0e3;
  --paper: #fffcf5;
  --ink: #263229;
  --muted: #647067;
  --sage: #536b57;
  --sage-light: #d8e0d3;
  --line: #d9d3c4;
  --shadow: 0 18px 50px rgba(54, 65, 53, .09);
}

* { box-sizing: border-box; }
html { font-size: 100%; }
body {
  margin: 0;
  min-height: 100vh;
  background:
    radial-gradient(circle at 15% 0%, rgba(255,255,255,.8), transparent 38rem),
    var(--cream);
  color: var(--ink);
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  line-height: 1.55;
}

.skip-link { position: absolute; left: 1rem; top: -5rem; padding: .75rem 1rem; background: var(--ink); color: white; z-index: 10; }
.skip-link:focus { top: 1rem; }
main { width: min(100% - 2rem, 48rem); margin: 0 auto; padding: clamp(2rem, 8vw, 5.5rem) 0 2rem; }
.hero { text-align: center; margin-bottom: 2rem; }
.mark { width: 3.1rem; height: 3.1rem; margin: 0 auto 1.25rem; border: 1px solid var(--sage); border-radius: 50%; display: grid; place-items: center; color: var(--sage); font: 600 1.45rem Georgia, serif; }
.eyebrow, .section-label { margin: 0 0 .4rem; color: var(--sage); font-size: .75rem; font-weight: 750; letter-spacing: .14em; text-transform: uppercase; }
h1, h2, p { margin-top: 0; }
h1 { margin-bottom: 1.3rem; font: 500 clamp(2.5rem, 9vw, 4.8rem)/.98 Georgia, "Times New Roman", serif; letter-spacing: -.04em; }
blockquote { margin: 0 auto; max-width: 37rem; color: var(--muted); }
blockquote p { margin-bottom: .25rem; font: italic 1.1rem/1.55 Georgia, serif; }
cite { font-size: .82rem; font-style: normal; letter-spacing: .08em; text-transform: uppercase; }
.card { background: rgba(255,252,245,.92); border: 1px solid var(--line); border-radius: 1.25rem; box-shadow: var(--shadow); padding: clamp(1.25rem, 5vw, 2rem); }
.setup { display: grid; gap: 1.5rem; align-items: start; }
.setup h2, .progress-card h2 { margin-bottom: .25rem; font: 500 1.65rem/1.2 Georgia, serif; }
.supporting { margin: 0; color: var(--muted); font-size: .9rem; }
form { display: grid; gap: .6rem; }
label { margin-top: .3rem; font-size: .86rem; font-weight: 700; }
input { width: 100%; min-height: 3rem; border: 1px solid #9ba59b; border-radius: .65rem; padding: .65rem .8rem; background: white; color: var(--ink); font: inherit; }
input:focus, button:focus-visible { outline: 3px solid rgba(83,107,87,.3); outline-offset: 2px; }
.input-suffix { position: relative; }
.input-suffix input { padding-right: 4.5rem; }
.input-suffix span { position: absolute; right: .85rem; top: .78rem; color: var(--muted); }
button { min-height: 3rem; border: 0; border-radius: .7rem; margin-top: .6rem; padding: .7rem 1rem; background: var(--sage); color: white; font: 700 .95rem/1 inherit; cursor: pointer; }
button:hover { background: #405545; }
.reflection { display: grid; gap: 1rem; }
.countdown-card { text-align: center; padding-block: clamp(2rem, 8vw, 3.5rem); }
.count { margin: .4rem 0 .5rem; font: 500 clamp(4rem, 17vw, 7.5rem)/.9 Georgia, serif; letter-spacing: -.06em; font-variant-numeric: tabular-nums; }
.count-unit { display: block; margin-top: .75rem; color: var(--muted); font: 500 1rem/1.2 system-ui, sans-serif; letter-spacing: .08em; text-transform: uppercase; }
.target-date, .gift-message { margin: 1.2rem 0 0; color: var(--muted); }
.gift-message { color: var(--sage); font-weight: 750; }
.progress-heading { display: flex; gap: 1rem; align-items: end; justify-content: space-between; }
.progress-heading > p { margin: 0 0 .25rem; color: var(--muted); font-size: .85rem; white-space: nowrap; }
.progress-track { height: .75rem; margin-top: 1.25rem; overflow: hidden; background: var(--sage-light); border-radius: 999px; }
.progress-fill { width: 0; height: 100%; background: var(--sage); border-radius: inherit; transition: width .5s ease; }
.daily-note { margin: 1rem auto 0; text-align: center; color: var(--ink); font: italic 1.05rem/1.5 Georgia, serif; }
.text-button { justify-self: center; min-height: 2.75rem; margin: 0; background: transparent; color: var(--sage); text-decoration: underline; text-underline-offset: .25rem; }
.text-button:hover { background: rgba(83,107,87,.08); }
footer { padding: 1rem 1rem 2.5rem; text-align: center; color: var(--muted); font-size: .8rem; letter-spacing: .08em; text-transform: uppercase; }
[hidden] { display: none !important; }

@media (min-width: 42rem) {
  .setup { grid-template-columns: 1fr 1fr; }
}
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { scroll-behavior: auto !important; transition: none !important; } }
@media (prefers-contrast: more) { :root { --muted: #465048; --line: #6e776f; } }

<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#536b57">
  <meta name="description" content="A gentle daily reminder to number our days and receive today as a gift.">
  <link rel="manifest" href="manifest.webmanifest">
  <link rel="icon" href="icons/icon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="icons/icon-192.png">
  <link rel="stylesheet" href="styles.css">
  <title>Number Our Days</title>
</head>
<body>
  <a class="skip-link" href="#main">Skip to main content</a>
  <main id="main">
    <header class="hero">
      <div class="mark" aria-hidden="true">N</div>
      <p class="eyebrow">A daily practice</p>
      <h1>Number Our Days</h1>
      <blockquote>
        <p>“Teach us to number our days, that we may gain a heart of wisdom.”</p>
        <cite>Psalm 90:12</cite>
      </blockquote>
    </header>

    <section class="card setup" aria-labelledby="settings-heading">
      <div>
        <p class="section-label">Your reflection</p>
        <h2 id="settings-heading">Set your horizon</h2>
        <p class="supporting">Your details stay only on this device.</p>
      </div>
      <form id="settings-form">
        <label for="birth-date">Date of birth</label>
        <input id="birth-date" name="birthDate" type="date" required autocomplete="bday">
        <label for="lifespan">Assumed lifespan</label>
        <div class="input-suffix">
          <input id="lifespan" name="lifespan" type="number" min="1" max="150" step="1" value="80" required inputmode="numeric">
          <span>years</span>
        </div>
        <button type="submit">Show my days</button>
      </form>
    </section>

    <section id="reflection" class="reflection" aria-labelledby="countdown-heading" hidden>
      <div class="card countdown-card">
        <p class="section-label" id="countdown-label">Days remaining in this assumption</p>
        <h2 id="countdown-heading" class="count" tabindex="-1"><span id="days-remaining">0</span><span class="count-unit">days</span></h2>
        <p id="target-date" class="target-date"></p>
        <p id="gift-message" class="gift-message" hidden>Every additional day is a gift.</p>
      </div>

      <div class="card progress-card">
        <div class="progress-heading">
          <div>
            <p class="section-label">Life progress</p>
            <h2><span id="progress-percent">0</span>% of this horizon</h2>
          </div>
          <p><span id="days-lived">0</span> days lived</p>
        </div>
        <div class="progress-track" role="progressbar" aria-label="Life progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
          <div id="progress-fill" class="progress-fill"></div>
        </div>
      </div>

      <p class="daily-note">An assumption, not a promise. Today is a gift.</p>
      <button id="edit-settings" class="text-button" type="button">Change my details</button>
    </section>
  </main>
  <footer>Return tomorrow. Receive the day.</footer>
  <script src="app.js" defer></script>
</body>
</html>
