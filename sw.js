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
const VERSION = '2026.12.21-3';
const BUILD = 'd4f1bedec75a';
const FILES = {
  'css/analytics.css': 'e4904fbad18eba4d',
  'css/base.css': '04de3451001c99b7',
  'css/calendar.css': '7e58b7cabda062ef',
  'css/clients.css': 'e57327a4a692343f',
  'css/components.css': 'e6bd8829d7a54c8b',
  'css/copies.css': 'd6d33f6e0ca42415',
  'css/expenses.css': '6d5afaa73dd1a683',
  'css/finance.css': '02df9f8d4aa84e18',
  'css/forms.css': '68d4e989540e2aa0',
  'css/home.css': '937bc2fd09c363cc',
  'css/kasa.css': '8f9af8ed5c67c9a5',
  'css/knowledge.css': 'e047eef627de8406',
  'css/layout.css': '01a06b1614ae9a15',
  'css/order-work.css': '8e70400eb1a8c5e4',
  'css/orders.css': '9814a631b189a47d',
  'css/premiums.css': '9ab109e26decb428',
  'css/price.css': 'a68c24e327877890',
  'css/rating.css': '8cb438d52a2ceaa7',
  'css/referral.css': 'db4031a8214e7366',
  'css/tasks.css': 'db5ae4f25e07bc3b',
  'css/texts.css': '02052fe3950d764b',
  'icons/apple-touch-icon.png': 'a0253179ca938ac3',
  'icons/icon-192.png': 'b8aeabad102b0394',
  'icons/icon-512.png': 'ea594dee9e605ffc',
  'icons/icon-maskable-512.png': '1fe217c64cfa2d7f',
  'icons/icon.svg': 'fba4f098f7cdc55b',
  'index.html': 'e22660c9ab862179',
  'js/alerts.js': 'b517dfc9fce5e612',
  'js/analytics/model.js': 'e44e4174102c4a39',
  'js/app.js': 'ef01f6c9710e9c2e',
  'js/auth-screens.js': 'ff77b657ebaa4d55',
  'js/backup/backup.js': 'ba72d05d5c4e95a5',
  'js/backup/google.js': 'f7a0f8c8d07b2cab',
  'js/backup/restore.js': '06bbcf54920fcf55',
  'js/backup/sheet.js': '042349efb5883022',
  'js/backup/trash.js': 'cd7fd4626ae2fda7',
  'js/calendar/events.js': '04fa059a7ef387ae',
  'js/calendar/reminders.js': '347815a5856771b4',
  'js/clients/form.js': 'fbbbf8ebe3f44cb3',
  'js/clients/model.js': 'f57be072d5f8ddfa',
  'js/clients/rollover.js': 'e6af485a71dab185',
  'js/core/dict.js': '1c80865aa5cfbd00',
  'js/core/fb.js': '541f320b50182d7f',
  'js/core/form.js': '20dae12898a91590',
  'js/core/history.js': '07ff4e60b2210a1c',
  'js/core/icons.js': '775ea5354c494159',
  'js/core/session.js': '6503be98767c4f77',
  'js/core/store.js': '6bffb43ba3bcdffc',
  'js/core/ui.js': 'b24c3e41432705e3',
  'js/core/utils.js': '9bc58c51047f805e',
  'js/firebase-config.js': 'e9a0afae14c7ab96',
  'js/home/model.js': '9142e05ed143c607',
  'js/knowledge/files.js': 'f6655c40b7ed03bd',
  'js/knowledge/model.js': '656c94a7992c9501',
  'js/look.js': 'b4add8f5c387ee07',
  'js/money/expenses.js': '2ef3099277abee3d',
  'js/money/kasa.js': 'e626367e88c95c79',
  'js/money/order.js': '434ee8b82aac74a6',
  'js/money/premiums.js': 'c13fb380e3b396df',
  'js/money/rates.js': '94009f09070d96b8',
  'js/money/receipts.js': 'fae6d670bbfd3256',
  'js/money/wallets.js': '9c7ebc48f8ea748f',
  'js/notify.js': '14973ee88bef823e',
  'js/orders/form-bonus.js': 'd2c72fcfe473c777',
  'js/orders/form-discount.js': '6b8708459679d67c',
  'js/orders/form-hist.js': 'e804273638db55d1',
  'js/orders/form-money.js': 'fc9294b8fab24c43',
  'js/orders/form-price.js': 'ed598f8538f2ede1',
  'js/orders/form-split.js': 'dc6e512f7b24b806',
  'js/orders/form-work.js': '26adcb11385a2d0b',
  'js/orders/form.js': 'f4ba77c15cb52991',
  'js/orders/model.js': '482669f50e10fecc',
  'js/orders/problem-terms.js': '5f3f625d44f8dceb',
  'js/orders/urgent.js': 'a017f11b810b8d9a',
  'js/orders/waits.js': '128154498981574c',
  'js/orders/work.js': 'c70d8f9825f64317',
  'js/pages/analytics-clients.js': '9fdaf3dff5661633',
  'js/pages/analytics-income.js': '42606856c1b23397',
  'js/pages/analytics-money.js': '6da3d2cfd2426fc2',
  'js/pages/analytics-report.js': '33983daece22ce4f',
  'js/pages/analytics-works.js': '747fe1129bb62a39',
  'js/pages/analytics.js': '1390452e6d11a916',
  'js/pages/calendar.js': '7e029aa8cfd72e9b',
  'js/pages/client-card.js': '1673118f57f49361',
  'js/pages/client-rating.js': '7df5722ee60ae222',
  'js/pages/clients.js': '491932b04563d956',
  'js/pages/copies.js': 'ce4c599c86de540e',
  'js/pages/expense-form.js': 'cf8c8c3bfabe43ca',
  'js/pages/finance-expenses.js': 'b3d8f51ed41a569d',
  'js/pages/finance-forms.js': '7ac7c9b28bf0e6c5',
  'js/pages/finance-kasa.js': 'ea5c9f4e84b69f4a',
  'js/pages/finance.js': '575559ab62775198',
  'js/pages/home-bonus.js': 'bc51db22e2280375',
  'js/pages/home-settings.js': 'c81fbccdcc998144',
  'js/pages/home.js': 'e134499a4a4a4e3e',
  'js/pages/knowledge-manuals.js': '36c4eef02d074964',
  'js/pages/knowledge-methods.js': 'fb6710d7682af151',
  'js/pages/knowledge-pages.js': '1bcb12c10884add3',
  'js/pages/knowledge-premiums.js': 'ce426498671b3d75',
  'js/pages/knowledge-texts.js': 'a7643152e7c52bd3',
  'js/pages/knowledge.js': '0e9207fabca09868',
  'js/pages/later.js': '3acb31f3548e4b1f',
  'js/pages/order-card.js': '83f74d5776b5765d',
  'js/pages/order-pay.js': 'd9e58b67ead1df8f',
  'js/pages/order-refund.js': '7940d4e160ca527e',
  'js/pages/order-split.js': '26b6fc20abd0a131',
  'js/pages/order-term.js': '46748bf16f15f3ca',
  'js/pages/order-waits.js': 'a9ed3db088c82ac9',
  'js/pages/order-work.js': '224b4367a23c0d5c',
  'js/pages/orders.js': 'e6f88c0ca69c92b9',
  'js/pages/price.js': 'df38bd3be6386232',
  'js/pages/referral.js': '9dd138ca3573653c',
  'js/pages/settings-cash.js': '5f3057e6885f0ef7',
  'js/pages/settings-markups.js': '7ab1f49724dec1ea',
  'js/pages/settings-premiums.js': '444809cc999604af',
  'js/pages/settings-price.js': '2784f728918f2b5f',
  'js/pages/settings-quotes.js': 'b500942fa213b8a5',
  'js/pages/settings-rating.js': '1335b4820423c195',
  'js/pages/settings-reminders.js': 'aeef741b9cd50677',
  'js/pages/settings-rules.js': 'd4d4bebe3d191422',
  'js/pages/settings-split.js': '2c1a9f0969e9e128',
  'js/pages/settings-templates.js': '2a0f487a0d8e37f1',
  'js/pages/settings.js': '90317192d64f3be4',
  'js/pages/task-card.js': '056d67866b526fc4',
  'js/pages/tasks.js': 'eb7883767c0c2926',
  'js/pages/templates-window.js': '31ee7709f6eb08e6',
  'js/price/bonus.js': '1c67088185a7198c',
  'js/price/calc.js': '027752275691a268',
  'js/price/discount.js': '6856647b4d213ae2',
  'js/price/model.js': '9dc3dcdba56d490a',
  'js/price/period.js': '445839af2bcaee1b',
  'js/price/split.js': '95c2be4f415e7ab7',
  'js/price/start.js': '0b77ea208959a104',
  'js/pwa.js': '252fe8a893774d16',
  'js/rating/auto.js': 'f4feccde6fcd99af',
  'js/rating/model.js': '0f7602299bbb919f',
  'js/rating/referral.js': 'a03f0900532d4745',
  'js/router.js': '40705de3cdd7b113',
  'js/search.js': 'ef15ef02f9c2939f',
  'js/shell.js': 'f9b9e7425c034f62',
  'js/tasks/actions.js': '8806baccc44668fb',
  'js/tasks/form.js': '892cc2f6284a30f4',
  'js/tasks/model.js': 'd6eb990e44e7b35d',
  'js/texts/fill.js': '7878e3347b452d58',
  'js/texts/premiums.js': 'b05fe849a99e1a2c',
  'js/texts/quotes.js': '84af9584cff8429b',
  'js/texts/rules.js': '66c2ff82f7bd917a',
  'js/texts/templates.js': 'f03a6ccb3829786d',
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
