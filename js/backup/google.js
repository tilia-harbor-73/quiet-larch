/* ==========================================================================
   js/backup/google.js — доступ до Google Диска бізнес-акаунта (рішення П8).

   • Вікно Google (Google Identity Services) дає «ключ доступу» з дозволом
     drive.file: CRM бачить на Диску лише файли, які створила сама.
     Цей самий дозвіл дає й створити Google Таблицю (Sheets API).
   • Ключ діє близько години. Сервера в CRM немає, тож поновити його можна
     лише вікном Google, а браузер відкриває його тільки після натискання
     кнопки (рішення К5-1: плашка «Зробити копію» — один клік).
   • Ключ і позначка «Диск підключено на цьому пристрої» зберігаються лише
     на цьому пристрої (localStorage); у базу й код не потрапляють.
   • Адреса бізнес-акаунта в код не потрапляє: CRM запам’ятовує її в базі
     (meta/backup) під час першого підключення — js/backup/backup.js.
   Номер вебклієнта Google — js/firebase-config.js (googleClientId, не секрет).
   Оновлено: 28.11.2026 · Етап 1, крок 5
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const SCOPE = 'https://www.googleapis.com/auth/drive.file';
  const GIS = 'https://accounts.google.com/gsi/client';
  const DRIVE = 'https://www.googleapis.com/drive/v3';
  const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
  const SHEETS = 'https://sheets.googleapis.com/v4';
  let gisPromise = null;
  let client = null;
  let pending = null;

  const clientId = () => (NG.FIREBASE && NG.FIREBASE.googleClientId) || '';
  const configured = () => /\.apps\.googleusercontent\.com$/.test(clientId());
  function err(code, text) { const e = new Error(text || code); e.code = code; e.silent = !text; return e; }

  // ---------- Бібліотека вікна Google ----------
  function loadGis() {
    if (window.google && window.google.accounts && window.google.accounts.oauth2) return Promise.resolve();
    if (gisPromise) return gisPromise;
    gisPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = GIS;
      s.async = true;
      s.onload = () => (window.google && window.google.accounts && window.google.accounts.oauth2
        ? resolve() : reject(err('gis', 'Не вдалося завантажити вікно Google. Онови сторінку й спробуй ще раз.')));
      s.onerror = () => { s.remove(); reject(err('gis', 'Не вдалося завантажити вікно Google. Перевір інтернет або вимкни блокувальник реклами для цього сайту.')); };
      document.head.appendChild(s);
    });
    gisPromise.catch(() => { gisPromise = null; });
    return gisPromise;
  }

  // ---------- Ключ доступу (на цьому пристрої) ----------
  function saved() {
    const t = U.ls.get('drive.token', null);
    return t && t.token && t.exp > Date.now() + 60 * 1000 ? t : null;
  }
  const token = () => { const t = saved(); return t ? t.token : null; };
  function dropToken() { U.ls.set('drive.token', null); document.dispatchEvent(new CustomEvent('ng:drive')); }

  /** Диск підключено на цьому пристрої: { email, at } або null. */
  const device = () => U.ls.get('drive.device', null);
  function setDevice(email) {
    U.ls.set('drive.device', email ? { email, at: new Date().toISOString() } : null);
    document.dispatchEvent(new CustomEvent('ng:drive'));
  }

  function onToken(r) {
    const p = pending;
    pending = null;
    if (!p) return;
    if (!r || r.error || !r.access_token) {
      p.reject(err('denied', r && r.error === 'access_denied' ? null : 'Google не дав доступу до Диска' + (r && r.error ? ` (${r.error})` : '') + '. Спробуй ще раз.'));
      return;
    }
    const oauth = window.google.accounts.oauth2;
    if (oauth.hasGrantedAllScopes && !oauth.hasGrantedAllScopes(r, SCOPE)) {
      p.reject(err('scope', 'Google не дав доступу до Диска. Натисни ще раз і у вікні Google дозволь CRM створювати файли на Диску (постав галочку).'));
      return;
    }
    U.ls.set('drive.token', { token: r.access_token, exp: Date.now() + (Number(r.expires_in) || 3600) * 1000 });
    document.dispatchEvent(new CustomEvent('ng:drive'));
    p.resolve(r.access_token);
  }

  function onError(e) {
    const p = pending;
    pending = null;
    if (!p) return;
    const type = e && e.type;
    if (type === 'popup_failed_to_open') p.reject(err('popup', 'Браузер заблокував вікно Google. Дозволь спливні вікна для цього сайту (значок праворуч в адресному рядку) і натисни ще раз.'));
    else if (type === 'popup_closed') p.reject(err('closed', null));
    else p.reject(err('gis', 'Вікно Google не відповіло. Спробуй ще раз.'));
  }

  /**
   * Вікно Google → ключ доступу. Викликати з натискання кнопки — інакше браузер заблокує вікно.
   * hint — пошта бізнес-акаунта: якщо в браузері вже є вхід у нього, вікно лише блимне.
   */
  async function requestToken(hint) {
    if (!configured()) throw err('config', 'У js/firebase-config.js не вписано googleClientId.');
    await loadGis();
    if (pending) pending.reject(err('closed', null));
    return new Promise((resolve, reject) => {
      pending = { resolve, reject };
      if (!client) {
        client = window.google.accounts.oauth2.initTokenClient({
          client_id: clientId(), scope: SCOPE, callback: onToken, error_callback: onError
        });
      }
      const o = { prompt: hint ? '' : 'select_account' };
      if (hint) o.login_hint = hint;
      client.requestAccessToken(o);
    });
  }

  /** Відкликати дозвіл (якщо підключили не той акаунт). */
  function revoke(t) {
    try { if (t && window.google && window.google.accounts) window.google.accounts.oauth2.revoke(t, () => {}); } catch (e) { /* не критично */ }
  }

  // ---------- Запити до Google Диска й Таблиць ----------
  async function api(method, url, opts) {
    const o = opts || {};
    const t = token();
    if (!t) throw err('no-token', 'Доступ до Google Диска на цьому пристрої сплив. Натисни «Зробити копію зараз».');
    const headers = Object.assign({ Authorization: 'Bearer ' + t }, o.json ? { 'Content-Type': 'application/json; charset=UTF-8' } : {}, o.headers || {});
    let res;
    try {
      res = await fetch(url, { method, headers, body: o.json ? JSON.stringify(o.json) : o.body });
    } catch (e) {
      throw err('network', 'Немає зв’язку з Google. Перевір інтернет і спробуй ще раз.');
    }
    if (res.status === 401) { dropToken(); throw err('no-token', 'Доступ до Google Диска на цьому пристрої сплив. Натисни «Зробити копію зараз».'); }
    if (res.status === 404 && o.allow404) return null;
    if (!res.ok) {
      let msg = '';
      let reason = '';
      try {
        const j = await res.json();
        msg = (j.error && j.error.message) || '';
        reason = JSON.stringify((j.error && (j.error.errors || j.error.details || j.error.status)) || '');
      } catch (e) { /* не JSON */ }
      const all = msg + ' ' + reason;
      const sheets = url.indexOf(SHEETS) === 0;
      if (res.status === 403 && /accessNotConfigured|SERVICE_DISABLED|has not been used|is disabled/i.test(all)) {
        throw err('api-disabled', `У Google Cloud не ввімкнено ${sheets ? 'Google Sheets API' : 'Google Drive API'} (проєкт tilia-harbor → APIs & Services → Library → Enable).`);
      }
      if (res.status === 403 && /insufficient/i.test(all)) throw err('scope', 'Google не дав доступу до Диска. Натисни «Зробити копію зараз» і у вікні Google дозволь CRM створювати файли на Диску.');
      if (res.status === 403 && /storageQuota|quotaExceeded/i.test(all)) throw err('quota', 'На Google Диску бізнес-акаунта закінчилося місце.');
      if (res.status === 429 || /rateLimit/i.test(all)) throw err('rate', 'Google просить трохи зачекати. Спробуй за хвилину.');
      throw err('http', `Google відповів помилкою ${res.status}${msg ? ': ' + msg : ''}.`);
    }
    if (o.raw) return res;
    if (res.status === 204) return null;
    const text = await res.text();
    if (!text) return null;
    try { return JSON.parse(text); } catch (e) { return text; }
  }

  /** Пошта акаунта, до чийого Диска є доступ (малими літерами). */
  async function whoami() {
    const r = await api('GET', `${DRIVE}/about?fields=${encodeURIComponent('user(emailAddress)')}`);
    return String((r && r.user && r.user.emailAddress) || '').toLowerCase();
  }

  NG.google = { SCOPE, DRIVE, UPLOAD, SHEETS, configured, loadGis, requestToken, token, dropToken, device, setDevice, revoke, api, whoami };
})(window.NG);
