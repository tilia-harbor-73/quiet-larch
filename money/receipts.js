/* ==========================================================================
   js/money/receipts.js — фото чека витрати (ТЗ 17.1; рішення Е3-12, Е3-29).

   • Фото (чи скриншот) додають з будь-якого пристрою; воно необов’язкове —
     можна додати пізніше (Е3-29). CRM стискає його (JPEG, до 1600 px,
     ≈ до 550 КБ) і тимчасово кладе в базу — окремий запис у колекції
     receipts (документ Firestore — до 1 МБ). Цю колекцію CRM не читає
     цілком: лише один запис, коли фото відкривають чи переносять (26.9).
   • Пристрій, де підключено Диск бізнес-акаунта (комп’ютер Марка, К5-4),
     сам переносить фото на Диск — у папку «NewGen CRM» → «Чеки» (рішення
     Е3-12): поки ключ доступу до Диска діє (≈ година) — щохвилини й після
     щоденної копії; інакше — кнопкою «Перенести чеки на Диск» (вікно
     Google відкривається лише після натискання). Після перенесення у
     витраті — посилання на файл, а тимчасовий запис видаляється.
   • Файл на Диску бачать обоє: папка бізнес-акаунта відкрита Марку й
     Назіку (26.10, П8).
   Етап 3, крок 6 (новий файл).
   Оновлено: 08.12.2026 · Етап 3, крок 6
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const G = () => NG.google;
  const BK = () => NG.backup;
  const COL = 'receipts';
  const FOLDER = 'Чеки';
  const MAX_BYTES = 550 * 1024;
  const STEPS = [[1600, 0.8], [1600, 0.68], [1400, 0.6], [1200, 0.55], [1000, 0.5], [800, 0.45]];
  const me = () => NG.session.state.person || '';
  const db = () => NG.fb.api.db;
  let busy = null;
  let started = false;

  // ---------- Стиснути фото ----------
  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Не вдалося відкрити фото. Спробуй інше фото чи скриншот (JPEG або PNG).')); };
      img.src = url;
    });
  }
  const toBlob = (canvas, q) => new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', q));
  function toDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(new Error('Не вдалося прочитати фото.'));
      r.readAsDataURL(blob);
    });
  }
  /** Файл фото → { dataUrl (JPEG), bytes, w, h }. Не фото — помилка з текстом для людини. */
  async function compress(file) {
    if (!file || !/^image\//.test(file.type || '')) throw new Error('Це не фото. Обери фото чи скриншот чека.');
    const img = await loadImage(file);
    const W0 = img.naturalWidth || img.width;
    const H0 = img.naturalHeight || img.height;
    if (!W0 || !H0) throw new Error('Не вдалося відкрити фото. Спробуй інше.');
    let best = null;
    for (const [side, q] of STEPS) {
      const k = Math.min(1, side / Math.max(W0, H0));
      const w = Math.max(1, Math.round(W0 * k));
      const hh = Math.max(1, Math.round(H0 * k));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = hh;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff'; // прозорий скриншот — на білому
      ctx.fillRect(0, 0, w, hh);
      ctx.drawImage(img, 0, 0, w, hh);
      const blob = await toBlob(canvas, q);
      if (!blob) continue;
      best = { blob, w, h: hh };
      if (blob.size <= MAX_BYTES) break;
    }
    if (!best || best.blob.size > MAX_BYTES * 1.4) throw new Error('Фото завелике навіть після стиснення. Зроби скриншот чека й додай його.');
    return { dataUrl: await toDataUrl(best.blob), bytes: best.blob.size, w: best.w, h: best.h };
  }

  // ---------- Тимчасово в базі ----------
  /** Покласти стиснене фото в базу → номер запису (rid). Без інтернету — запис чекає й надішлеться сам. */
  function put(c) {
    const ref = db().collection(COL).doc();
    let p;
    try {
      p = ref.set({ data: c.dataUrl, mime: 'image/jpeg', bytes: c.bytes, w: c.w, h: c.h, at: new Date().toISOString(), by: me() });
    } catch (e) {
      console.error(e);
      throw new Error('База не прийняла фото чека. Спробуй менше фото чи скриншот.');
    }
    p.catch((e) => { console.error(e); NG.ui.toast('Фото чека не збереглося в базі' + (e && e.code ? ` (${e.code})` : '') + '. Додай його ще раз у витраті.', { type: 'error' }); });
    return ref.id;
  }
  /** Фото з бази (data URL) або null. */
  async function load(rid) {
    const d = await db().collection(COL).doc(rid).get();
    return d.exists ? (d.data() || {}).data || null : null;
  }
  async function drop(rid) {
    try { await db().collection(COL).doc(rid).delete(); } catch (e) { console.warn('чек', e); }
  }
  /** Фото замінили чи прибрали: тимчасовий запис — видалити; файл на Диску — у кошик Диска, якщо тут є доступ. */
  async function dropOld(photo) {
    if (!photo) return;
    if (photo.state === 'pending' && photo.rid) await drop(photo.rid);
    if (photo.state === 'drive' && photo.fileId && BK().connectedHere() && G().token()) {
      try { await G().api('PATCH', `${G().DRIVE}/files/${encodeURIComponent(photo.fileId)}?fields=id`, { json: { trashed: true }, allow404: true }); } catch (e) { console.warn('чек на Диску', e); }
    }
  }

  // ---------- Перенести на Диск (Е3-12) ----------
  const pending = () => NG.store.list('expenses').filter((e) => e.photo && e.photo.state === 'pending' && e.photo.rid);
  /** Тут можна переносити: Диск бізнес-акаунта підключено на цьому пристрої. */
  const canHere = () => !!(BK() && BK().connectedHere());
  function fileName(e) {
    const what = String(e.what || '').replace(/[\\/:*?"<>|\n\r]+/g, ' ').trim().slice(0, 60);
    return `Чек ${e.date || U.today()} · ${U.money(e.amount, e.currency)} · ${NG.expenses.catLabel(e.cat)}${what ? ' · ' + what : ''}.jpg`;
  }
  async function upload(name, folder, dataUrl, props) {
    const mime = (/^data:([^;]+);/.exec(dataUrl) || [])[1] || 'image/jpeg';
    const b64 = String(dataUrl).slice(String(dataUrl).indexOf(',') + 1);
    const meta = { name, parents: [folder], mimeType: mime, appProperties: props, description: 'Чек витрати NewGen CRM.' };
    const boundary = 'ng' + U.uid();
    const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
      `--${boundary}\r\nContent-Type: ${mime}\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64}\r\n--${boundary}--`;
    return G().api('POST', `${G().UPLOAD}/files?uploadType=multipart&fields=id`, { headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body });
  }
  /** Перенести всі фото, що чекають, на Диск (лише там, де є доступ). → скільки перенесено. */
  function flush() {
    if (busy) return busy;
    if (!canHere() || !G().token() || !pending().length) return Promise.resolve(0);
    busy = (async () => {
      let n = 0;
      const folder = await BK().subFolder('receipts', FOLDER);
      for (const e0 of pending()) {
        const e = NG.store.get('expenses', e0.id);
        if (!e || e.deletedAt || !e.photo || e.photo.state !== 'pending') continue;
        const rid = e.photo.rid;
        const snap = await db().collection(COL).doc(rid).get();
        if (!snap.exists) continue; // ще не дійшло до бази або вже переносить інший пристрій
        const d = snap.data() || {};
        if (!d.data) continue;
        const name = fileName(e);
        const r = await upload(name, folder, d.data, { ngRole: 'receipt', ngExpense: e.id });
        const photo = { state: 'drive', fileId: r.id, url: `https://drive.google.com/file/d/${r.id}/view`, name, bytes: d.bytes || null, at: new Date().toISOString(), by: me() || 'auto' };
        await NG.store.update('expenses', e.id, { photo }, NG.store.entry('receipt-drive'));
        await drop(rid);
        n += 1;
      }
      return n;
    })().catch((e) => { console.warn('чеки на Диск', e); if (!e.silent) NG.ui.toast('Чеки не перенеслися на Диск: ' + e.message, { type: 'error' }); return 0; })
      .finally(() => { busy = null; document.dispatchEvent(new CustomEvent('ng:receipts')); });
    document.dispatchEvent(new CustomEvent('ng:receipts'));
    return busy;
  }
  /** Кнопка «Перенести чеки на Диск» (з натискання — може знадобитися вікно Google). */
  async function flushNow() {
    if (!(await BK().ensureAccess())) return 0;
    const n = await flush();
    if (n) NG.ui.toast(`Перенесено на Диск: ${n} ${U.plural(n, ['чек', 'чеки', 'чеків'])}.`, { type: 'success' });
    return n;
  }

  // ---------- Переглянути ----------
  /** Відкрити фото: на Диску — посилання; ще в базі — вікно з фото. */
  async function view(photo) {
    if (!photo) return;
    if (photo.state === 'drive' && photo.url) { window.open(photo.url, '_blank', 'noopener'); return; }
    if (photo.state !== 'pending' || !photo.rid) return;
    const box = h('div', { class: 'receipt-view' }, h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую фото…')));
    const m = NG.ui.modal({ title: 'Фото чека', className: 'modal-receipt', text: 'Ще не на Диску: перенесе пристрій, де підключено Диск бізнес-акаунта.', body: box, footer: [NG.ui.button({ label: 'Закрити', onClick: () => m.close() })] });
    try {
      const data = await load(photo.rid);
      NG.ui.mount(box, data ? h('img', { class: 'receipt-img', src: data, alt: 'Фото чека' }) : h('p', { class: 'muted' }, 'Фото ще не дійшло до бази (його надіслав пристрій без інтернету?) або вже переноситься на Диск. Спробуй трохи згодом.'));
    } catch (e) {
      NG.ui.mount(box, h('p', { class: 'muted' }, 'Не вдалося завантажити фото: ' + (e.message || e)));
    }
  }

  // ---------- Запуск ----------
  function tick() { if (canHere() && G().token() && pending().length) flush(); }
  function start() {
    if (started) return;
    started = true;
    let soon = null;
    NG.store.on('expenses', () => { clearTimeout(soon); soon = setTimeout(tick, 1500); });
    document.addEventListener('ng:drive', () => setTimeout(tick, 500));
    setInterval(tick, 60 * 1000);
    setTimeout(tick, 4000);
  }

  NG.receipts = { COL, FOLDER, MAX_BYTES, compress, put, load, dropOld, pending, canHere, fileName, flush, flushNow, view, start, get busy() { return !!busy; } };
})(window.NG);
