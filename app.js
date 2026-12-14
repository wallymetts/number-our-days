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
