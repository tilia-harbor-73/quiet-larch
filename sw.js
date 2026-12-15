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
const VERSION = '2026.12.13-2';
const BUILD = 'cd21289a04e5';
const FILES = {
  'css/base.css': '04de3451001c99b7',
  'css/calendar.css': '7e58b7cabda062ef',
  'css/clients.css': '044f03be7e5be044',
  'css/components.css': 'e6bd8829d7a54c8b',
  'css/copies.css': 'd6d33f6e0ca42415',
  'css/expenses.css': '6d5afaa73dd1a683',
  'css/finance.css': '02df9f8d4aa84e18',
  'css/forms.css': '68d4e989540e2aa0',
  'css/home.css': '1f54a2a2cd7ea7f2',
  'css/kasa.css': '8f9af8ed5c67c9a5',
  'css/layout.css': '01a06b1614ae9a15',
  'css/order-work.css': '1b3ab65970757fee',
  'css/orders.css': 'a95dfedde45b7b7d',
  'css/price.css': 'a68c24e327877890',
  'css/rating.css': '3bb3cdbf65f2deef',
  'css/referral.css': 'f97628721341e0bb',
  'css/tasks.css': 'db5ae4f25e07bc3b',
  'icons/apple-touch-icon.png': 'a0253179ca938ac3',
  'icons/icon-192.png': 'b8aeabad102b0394',
  'icons/icon-512.png': 'ea594dee9e605ffc',
  'icons/icon-maskable-512.png': '1fe217c64cfa2d7f',
  'icons/icon.svg': 'fba4f098f7cdc55b',
  'index.html': '38d731ef83f0dcba',
  'js/alerts.js': '5a0f4c0e6abf5402',
  'js/app.js': '8a02501772d964eb',
  'js/auth-screens.js': 'ff77b657ebaa4d55',
  'js/backup/backup.js': '9bb7e0b8113582ce',
  'js/backup/google.js': 'f7a0f8c8d07b2cab',
  'js/backup/restore.js': 'cdb06ccd2cfede21',
  'js/backup/sheet.js': 'd7cc7b9522c58fad',
  'js/backup/trash.js': 'c714eb841cbd4824',
  'js/calendar/events.js': '04fa059a7ef387ae',
  'js/calendar/reminders.js': '347815a5856771b4',
  'js/clients/form.js': 'fbbbf8ebe3f44cb3',
  'js/clients/model.js': '4d567d4dad545c15',
  'js/clients/rollover.js': 'e6af485a71dab185',
  'js/core/dict.js': '75aef2b2f6c7dd56',
  'js/core/fb.js': '541f320b50182d7f',
  'js/core/form.js': '71d2db89bfd7d485',
  'js/core/history.js': '07ff4e60b2210a1c',
  'js/core/icons.js': '132a9a15f2f87b3d',
  'js/core/session.js': '6503be98767c4f77',
  'js/core/store.js': '313b631b10977f89',
  'js/core/ui.js': 'b24c3e41432705e3',
  'js/core/utils.js': '9bc58c51047f805e',
  'js/firebase-config.js': 'e9a0afae14c7ab96',
  'js/home/model.js': '64de70ecba8dbe15',
  'js/look.js': 'b4add8f5c387ee07',
  'js/money/expenses.js': '74f4f76d278b61b5',
  'js/money/kasa.js': 'c9429de51cb897ce',
  'js/money/order.js': '9d4e3a46f5ba7a95',
  'js/money/rates.js': '94009f09070d96b8',
  'js/money/receipts.js': 'fae6d670bbfd3256',
  'js/money/wallets.js': 'e97ba1f174e22d18',
  'js/notify.js': '14973ee88bef823e',
  'js/orders/form-bonus.js': 'd2c72fcfe473c777',
  'js/orders/form-discount.js': '6b8708459679d67c',
  'js/orders/form-hist.js': '9b27bb5395c30e6b',
  'js/orders/form-money.js': '8195552bfdde7f14',
  'js/orders/form-price.js': 'ed598f8538f2ede1',
  'js/orders/form-split.js': '15612f5f72afc43b',
  'js/orders/form-work.js': '238509339427f4f6',
  'js/orders/form.js': 'a0b215e29e1b0570',
  'js/orders/model.js': '20d26fa6611589a1',
  'js/orders/problem-terms.js': '7da2c06b0c0f0462',
  'js/orders/urgent.js': 'a017f11b810b8d9a',
  'js/orders/waits.js': '128154498981574c',
  'js/orders/work.js': '31a6c17abbb05218',
  'js/pages/calendar.js': '7e029aa8cfd72e9b',
  'js/pages/client-card.js': '306182306e898df0',
  'js/pages/client-rating.js': '7df5722ee60ae222',
  'js/pages/clients.js': '51ffada7b14d50a8',
  'js/pages/copies.js': '027cd2014dc76d62',
  'js/pages/expense-form.js': 'cf8c8c3bfabe43ca',
  'js/pages/finance-expenses.js': '55e55d6eb532a6d3',
  'js/pages/finance-forms.js': '7ac7c9b28bf0e6c5',
  'js/pages/finance-kasa.js': '3ce69df12815eefd',
  'js/pages/finance.js': '1a459b0c8b9e8698',
  'js/pages/home-settings.js': 'b1fbfed74bf4e442',
  'js/pages/home.js': '597bfb5635b706f9',
  'js/pages/later.js': '3acb31f3548e4b1f',
  'js/pages/order-card.js': 'e82e77d6229e0bba',
  'js/pages/order-pay.js': 'd9e58b67ead1df8f',
  'js/pages/order-refund.js': '62828b674d9bc9e0',
  'js/pages/order-split.js': 'c691ece0a6a5986b',
  'js/pages/order-term.js': 'f0b552fa324281a1',
  'js/pages/order-waits.js': 'a9ed3db088c82ac9',
  'js/pages/order-work.js': 'bbdea8876866cdd2',
  'js/pages/orders.js': '0bd5deb8a46973e6',
  'js/pages/price.js': '3e8185ce7a090205',
  'js/pages/referral.js': '9dd138ca3573653c',
  'js/pages/settings-cash.js': '5f3057e6885f0ef7',
  'js/pages/settings-markups.js': '7ab1f49724dec1ea',
  'js/pages/settings-price.js': 'e5af4f49ad3dae28',
  'js/pages/settings-rating.js': '21dc086382cda667',
  'js/pages/settings-reminders.js': 'aeef741b9cd50677',
  'js/pages/settings-split.js': '0c04ed2dc964944d',
  'js/pages/settings.js': '6a22d63a2908d9a9',
  'js/pages/task-card.js': '056d67866b526fc4',
  'js/pages/tasks.js': 'eb7883767c0c2926',
  'js/price/bonus.js': '1c67088185a7198c',
  'js/price/calc.js': 'd95f71548ca3096c',
  'js/price/discount.js': '9fb2ebe0d915495f',
  'js/price/model.js': '7235a02c5f700dcb',
  'js/price/period.js': '445839af2bcaee1b',
  'js/price/split.js': '9de0ed63b6e1d186',
  'js/price/start.js': '90fcc839ad5ba5f1',
  'js/pwa.js': '335b19eb2c4d7e7c',
  'js/rating/auto.js': 'f4feccde6fcd99af',
  'js/rating/model.js': 'c420e7d94106766d',
  'js/rating/referral.js': 'feb9c5477b70042b',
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
