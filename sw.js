/* ==========================================================================
   sw.js — «помічник у фоні» (service worker) застосунку NewGen (ТЗ 1.8).

   Що робить:
   • зберігає копію файлів сайту → CRM відкривається швидко й без інтернету;
   • нову версію бере, лише коли ВСІ її файли на місці й збігаються з
     контрольними сумами нижче (захист від неповного завантаження на GitHub);
     тоді сторінка показує плашку «Є нова версія · Оновити»;
   • бібліотеку Firebase з jsDelivr — теж зберігає (адреси з номером версії
     не змінюються), шрифти Google — оновлює у фоні.
   Дані CRM помічник не чіпає: запити до Google і Firebase йдуть у мережу.

   Блок між позначками нижче генерує скрипт instrumenty/make-sw.js: він рахує
   sha256 кожного файлу сайту. Будь-яка зміна файлу → новий sw.js → браузер
   помічає нову версію. Вручну цей блок не правити.
   Оновлено: 28.11.2026 · Етап 1, крок 6 (автоматичний блок — instrumenty/make-sw.js)
   ========================================================================== */
'use strict';

// ---- АВТОМАТИЧНИЙ БЛОК (instrumenty/make-sw.js) ----
const VERSION = '2026.12.10-4';
const BUILD = '3a07f50d6361';
const FILES = {
  'css/base.css': '04de3451001c99b7',
  'css/calendar.css': '7e58b7cabda062ef',
  'css/clients.css': '044f03be7e5be044',
  'css/components.css': 'e6bd8829d7a54c8b',
  'css/copies.css': 'd6d33f6e0ca42415',
  'css/expenses.css': '221204648b30e594',
  'css/finance.css': '629cffbc45ee4db8',
  'css/forms.css': '68d4e989540e2aa0',
  'css/home.css': '1f54a2a2cd7ea7f2',
  'css/kasa.css': '8f9af8ed5c67c9a5',
  'css/layout.css': '01a06b1614ae9a15',
  'css/order-work.css': 'c2503ae9c1c02c61',
  'css/orders.css': 'a95dfedde45b7b7d',
  'css/price.css': 'a68c24e327877890',
  'css/tasks.css': 'db5ae4f25e07bc3b',
  'icons/apple-touch-icon.png': 'a0253179ca938ac3',
  'icons/icon-192.png': 'b8aeabad102b0394',
  'icons/icon-512.png': 'ea594dee9e605ffc',
  'icons/icon-maskable-512.png': '1fe217c64cfa2d7f',
  'icons/icon.svg': 'fba4f098f7cdc55b',
  'index.html': '8401eab0eba9852a',
  'js/alerts.js': '0418cd6099a0c02c',
  'js/app.js': '482fd8c42ff131e8',
  'js/auth-screens.js': 'ff77b657ebaa4d55',
  'js/backup/backup.js': '9bb7e0b8113582ce',
  'js/backup/google.js': 'f7a0f8c8d07b2cab',
  'js/backup/restore.js': '983025ef2b68274b',
  'js/backup/sheet.js': '78f15eb8ca9c7ce0',
  'js/backup/trash.js': 'c714eb841cbd4824',
  'js/calendar/events.js': '04fa059a7ef387ae',
  'js/calendar/reminders.js': '347815a5856771b4',
  'js/clients/form.js': 'b305e1e781e35f7a',
  'js/clients/model.js': 'd097146e019deaf0',
  'js/clients/rollover.js': 'e6af485a71dab185',
  'js/core/dict.js': 'e055dd5d82f0a0e7',
  'js/core/fb.js': '541f320b50182d7f',
  'js/core/form.js': '71d2db89bfd7d485',
  'js/core/history.js': '9c657c2df674f30e',
  'js/core/icons.js': 'cd6d409e558351a8',
  'js/core/session.js': '6503be98767c4f77',
  'js/core/store.js': '313b631b10977f89',
  'js/core/ui.js': 'b24c3e41432705e3',
  'js/core/utils.js': '9bc58c51047f805e',
  'js/firebase-config.js': 'e9a0afae14c7ab96',
  'js/home/model.js': '64de70ecba8dbe15',
  'js/look.js': 'b4add8f5c387ee07',
  'js/money/expenses.js': '74f4f76d278b61b5',
  'js/money/kasa.js': 'c9429de51cb897ce',
  'js/money/order.js': '6645dadd019a27ac',
  'js/money/rates.js': '94009f09070d96b8',
  'js/money/receipts.js': 'fae6d670bbfd3256',
  'js/money/wallets.js': 'e97ba1f174e22d18',
  'js/notify.js': '14973ee88bef823e',
  'js/orders/form-hist.js': '56ce974840e73abb',
  'js/orders/form-money.js': '924c9f56f39e3787',
  'js/orders/form-price.js': '8db420858925ff15',
  'js/orders/form-split.js': 'e1688a6228e46d71',
  'js/orders/form-work.js': 'ef83c70ca31a6d34',
  'js/orders/form.js': '5c7f0fc244ba79c6',
  'js/orders/model.js': '20d26fa6611589a1',
  'js/orders/urgent.js': 'a017f11b810b8d9a',
  'js/orders/waits.js': '128154498981574c',
  'js/orders/work.js': '31a6c17abbb05218',
  'js/pages/calendar.js': '7e029aa8cfd72e9b',
  'js/pages/client-card.js': 'e22360120d00b32f',
  'js/pages/clients.js': 'a036ecce03bc0b70',
  'js/pages/copies.js': 'd82b01690bf333cc',
  'js/pages/expense-form.js': 'cf8c8c3bfabe43ca',
  'js/pages/finance-expenses.js': '55e55d6eb532a6d3',
  'js/pages/finance-forms.js': '7ac7c9b28bf0e6c5',
  'js/pages/finance-kasa.js': '3ce69df12815eefd',
  'js/pages/finance.js': '1a459b0c8b9e8698',
  'js/pages/home-settings.js': 'b1fbfed74bf4e442',
  'js/pages/home.js': 'bdc43a2d9fd30a8b',
  'js/pages/later.js': '3acb31f3548e4b1f',
  'js/pages/order-card.js': '40be70858d1e7b56',
  'js/pages/order-pay.js': 'a2b392d29b081e06',
  'js/pages/order-refund.js': '62828b674d9bc9e0',
  'js/pages/order-split.js': 'c691ece0a6a5986b',
  'js/pages/order-term.js': 'ab488c70e68cc5ab',
  'js/pages/order-waits.js': 'a9ed3db088c82ac9',
  'js/pages/order-work.js': 'f763cc8b8e774a22',
  'js/pages/orders.js': '7e209987dc438ce9',
  'js/pages/price.js': '3e8185ce7a090205',
  'js/pages/settings-cash.js': '5f3057e6885f0ef7',
  'js/pages/settings-markups.js': '7ab1f49724dec1ea',
  'js/pages/settings-price.js': 'e5af4f49ad3dae28',
  'js/pages/settings-reminders.js': 'aeef741b9cd50677',
  'js/pages/settings-split.js': '0c04ed2dc964944d',
  'js/pages/settings.js': '7ca751e7587010d8',
  'js/pages/task-card.js': '056d67866b526fc4',
  'js/pages/tasks.js': 'eb7883767c0c2926',
  'js/price/calc.js': '889ea5e13f37be6c',
  'js/price/model.js': '7235a02c5f700dcb',
  'js/price/period.js': '445839af2bcaee1b',
  'js/price/split.js': 'c39e6a17018c77e5',
  'js/price/start.js': 'fb263d2521993b56',
  'js/pwa.js': '60b0a3b275bf2c6c',
  'js/router.js': '40705de3cdd7b113',
  'js/search.js': 'ef15ef02f9c2939f',
  'js/shell.js': 'f9b9e7425c034f62',
  'js/tasks/actions.js': '8806baccc44668fb',
  'js/tasks/form.js': '892cc2f6284a30f4',
  'js/tasks/model.js': 'd6eb990e44e7b35d',
  'manifest.json': 'bdfb9b4064a61657'
};
const CDN = [
  'https://cdn.jsdelivr.net/npm/firebase@12.19.0/firebase-app-compat.js',
  'https://cdn.jsdelivr.net/npm/firebase@12.19.0/firebase-auth-compat.js',
  'https://cdn.jsdelivr.net/npm/firebase@12.19.0/firebase-firestore-compat.js'
];
// ---- КІНЕЦЬ АВТОМАТИЧНОГО БЛОКУ ----

const APP_CACHE = 'ng-app-' + VERSION + '-' + BUILD;
const CDN_CACHE = 'ng-cdn';
const FONT_CACHE = 'ng-fonts';
const BASE = new URL('./', self.location).href;
const BASE_PATH = new URL(BASE).pathname;

/** Перші 16 символів sha256 (hex) — як у FILES. */
async function hash16(buf) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
  let s = '';
  for (let i = 0; i < 8; i++) s += d[i].toString(16).padStart(2, '0');
  return s;
}

async function tell(msg) {
  try {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    list.forEach((c) => c.postMessage(msg));
  } catch (e) { /* немає відкритих вкладок */ }
}

/** Той самий файл (та сама сума) з попередньої версії — щоб не завантажувати вдруге. */
async function fromOld(path, hash) {
  const keys = await caches.keys();
  for (const key of keys) {
    if (!key.startsWith('ng-app-') || key === APP_CACHE) continue;
    const r = await (await caches.open(key)).match(BASE + path);
    if (r && r.headers.get('X-NG-Hash') === hash) return r;
  }
  return null;
}

async function install() {
  const cache = await caches.open(APP_CACHE);
  const problems = [];
  await Promise.all(Object.keys(FILES).map(async (path) => {
    const hash = FILES[path];
    try {
      let res = await fromOld(path, hash);
      if (!res) {
        // ?v=… і cache: 'reload' — повз кеш браузера й CDN, щоб узяти саме нову версію файлу
        const r = await fetch(BASE + path + '?v=' + hash, { cache: 'reload' });
        if (!r.ok) { problems.push({ path, why: r.status === 404 ? 'missing' : 'http', status: r.status }); return; }
        const buf = await r.arrayBuffer();
        if (await hash16(buf) !== hash) { problems.push({ path, why: 'different' }); return; }
        res = new Response(buf, { status: 200, headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream', 'X-NG-Hash': hash } });
      }
      await cache.put(BASE + path, res);
    } catch (e) {
      problems.push({ path, why: 'network' });
    }
  }));
  if (problems.length) {
    await caches.delete(APP_CACHE);
    await tell({ type: 'ng-sw-failed', version: VERSION, offline: problems.every((p) => p.why === 'network'), problems });
    throw new Error('NewGen ' + VERSION + ': не всі файли нової версії на місці');
  }
  // Бібліотека Firebase — не обов’язково зараз (довантажиться при першому запиті)
  try {
    const c = await caches.open(CDN_CACHE);
    await Promise.all(CDN.map(async (url) => {
      try {
        if (await c.match(url)) return;
        const r = await fetch(url, { mode: 'cors', credentials: 'omit' });
        if (r.ok) await c.put(url, r);
      } catch (e) { /* спробуємо при наступному запиті */ }
    }));
  } catch (e) { /* не критично */ }
  await tell({ type: 'ng-sw-installed', version: VERSION });
}

self.addEventListener('install', (event) => { event.waitUntil(install()); });

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('ng-app-') && k !== APP_CACHE).map((k) => caches.delete(k)));
    try {
      const c = await caches.open(CDN_CACHE);
      const reqs = await c.keys();
      await Promise.all(reqs.filter((r) => !CDN.includes(r.url)).map((r) => c.delete(r)));
    } catch (e) { /* не критично */ }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  const d = event.data || {};
  const reply = (msg) => { if (event.ports && event.ports[0]) event.ports[0].postMessage(msg); };
  if (d.type === 'skipWaiting') self.skipWaiting();
  else if (d.type === 'version') reply({ version: VERSION });
  else if (d.type === 'files') reply({ version: VERSION, files: FILES });
});

// ---------- Відповіді на запити ----------
async function appFile(req, path) {
  const hit = await (await caches.open(APP_CACHE)).match(BASE + path);
  return hit || fetch(req); // збережену копію браузер міг видалити — тоді з мережі
}

async function cdnFile(req) {
  const c = await caches.open(CDN_CACHE);
  const hit = await c.match(req.url);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok && (r.type === 'cors' || r.type === 'basic')) c.put(req.url, r.clone()).catch(() => {});
  return r;
}

async function fontFile(event, req) {
  const c = await caches.open(FONT_CACHE);
  const hit = await c.match(req);
  const net = fetch(req).then((r) => {
    if (r.ok || r.type === 'opaque') c.put(req, r.clone()).catch(() => {});
    return r;
  }).catch(() => null);
  if (hit) { event.waitUntil(net); return hit; }
  return (await net) || Response.error();
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (!url.pathname.startsWith(BASE_PATH) || url.searchParams.has('fresh')) return;
    let path = decodeURIComponent(url.pathname.slice(BASE_PATH.length));
    if (req.mode === 'navigate' && path === '') path = 'index.html';
    if (!Object.prototype.hasOwnProperty.call(FILES, path)) return; // README тощо — з мережі
    event.respondWith(appFile(req, path));
    return;
  }
  if (CDN.includes(url.href)) { event.respondWith(cdnFile(req)); return; }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') event.respondWith(fontFile(event, req));
});
