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
   Оновлено: 05.11.2026 · Етап 1, крок 3 (автоматичний блок — instrumenty/make-sw.js)
   ========================================================================== */
'use strict';

// ---- АВТОМАТИЧНИЙ БЛОК (instrumenty/make-sw.js) ----
const VERSION = '2026.11.05-4';
const BUILD = '1556f1b3e61d';
const FILES = {
  'css/base.css': '4c041eda5a3a1513',
  'css/clients.css': '1a59a6a706690621',
  'css/components.css': '26e6ad6a553b83ff',
  'css/forms.css': '7a179bdb52b1b0cf',
  'css/layout.css': '57e00f938f706500',
  'css/order-work.css': 'c19b3e64c0dd4ea7',
  'css/orders.css': 'e332539ab27b48ef',
  'icons/apple-touch-icon.png': 'a0253179ca938ac3',
  'icons/icon-192.png': 'b8aeabad102b0394',
  'icons/icon-512.png': 'ea594dee9e605ffc',
  'icons/icon-maskable-512.png': '1fe217c64cfa2d7f',
  'icons/icon.svg': 'fba4f098f7cdc55b',
  'index.html': 'bd8c2970d185c2dc',
  'js/app.js': '5c0a64da062b351e',
  'js/auth-screens.js': 'ff77b657ebaa4d55',
  'js/clients/form.js': '10e52db2b347ceb7',
  'js/clients/model.js': '855ab1813614cb8a',
  'js/clients/rollover.js': '0dffe4a2ce92c403',
  'js/core/dict.js': 'c877f7aae3d795fc',
  'js/core/fb.js': '6f072d98d8f737af',
  'js/core/form.js': '71d2db89bfd7d485',
  'js/core/history.js': '9c657c2df674f30e',
  'js/core/icons.js': 'a29912cf702ec778',
  'js/core/session.js': '6503be98767c4f77',
  'js/core/store.js': '4fc52a12ed539f51',
  'js/core/ui.js': 'b24c3e41432705e3',
  'js/core/utils.js': '9bc58c51047f805e',
  'js/firebase-config.js': '41548494439653a1',
  'js/look.js': 'b4add8f5c387ee07',
  'js/notify.js': 'cb13224537770efd',
  'js/orders/form-money.js': '098da8310f4a0dc4',
  'js/orders/form-work.js': 'f8d58ad83821c97a',
  'js/orders/form.js': 'a3edc70e354fe4ce',
  'js/orders/model.js': '4219dc69896ad7ef',
  'js/orders/work.js': '341d0da5ff2b707d',
  'js/pages/client-card.js': 'c05ebe255a61627b',
  'js/pages/clients.js': '23e99be342ba5faa',
  'js/pages/later.js': '3acb31f3548e4b1f',
  'js/pages/order-card.js': '6272ccb545a49d06',
  'js/pages/order-work.js': 'f2500cbad6df1464',
  'js/pages/orders.js': '9447796642bbd0ed',
  'js/pages/settings.js': 'a84300dc19525533',
  'js/pwa.js': '352b1bb85512345d',
  'js/router.js': '40705de3cdd7b113',
  'js/search.js': 'ef15ef02f9c2939f',
  'js/shell.js': 'dd5cae0061120899',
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
