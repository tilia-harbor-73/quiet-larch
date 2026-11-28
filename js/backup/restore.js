/* ==========================================================================
   js/backup/restore.js — «Відновити з копії» (ТЗ 24.4–24.5).

   • Обираєш копію (дата й час, хто зробив) — CRM завантажує її технічний
     файл і показує, скільки в ній замовлень і клієнтів і скільки зараз
     (задачі — з етапу 2), і просить підтвердити.
   • Перед відновленням CRM зберігає поточний стан окремою копією
     «перед відновленням» — тож відновлення можна скасувати (24.5):
     «Скасувати відновлення» відновлює саме її.
   • Клієнти й замовлення (разом із кошиком) стають точно такими, як у
     копії: записи з копії записуються цілком, а ті, яких у копії немає, —
     видаляються. Вигляд, «Хто ти?» і сповіщення не змінюються.
   • В історії змін кожного запису — «відновлено з копії від …» (1.5).
   • Інший пристрій бачить мітку meta/sync.resetId і один раз перечитує
     дані з бази (js/core/store.js → resync).
   • Таблиця на Диску — лише для перегляду: відновлення йде з технічного
     файлу, зміни в таблиці в CRM не потрапляють (24.7).
   Оновлено: 28.11.2026 · Етап 1, крок 5
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const G = () => NG.google;
  const BK = () => NG.backup;
  let busy = false;

  function err(code, text) { const e = new Error(text || code); e.code = code; e.silent = !text; return e; }
  const person = (p) => (NG.dict.people[p] || {}).name || '';

  /** «28.11.2026, 14:05 · Марко» */
  function copyLabel(c) { return [U.dateTimeShort(c.madeAt), person(c.by)].filter(Boolean).join(' · '); }

  async function download(copy) {
    const d = await G().api('GET', `${G().DRIVE}/files/${encodeURIComponent(copy.id)}?alt=media`);
    const dump = typeof d === 'string' ? JSON.parse(d) : d;
    if (!dump || dump.app !== BK().APP || !dump.data || typeof dump.data !== 'object') throw err('bad', 'Це не копія NewGen CRM або файл пошкоджений.');
    if (Number(dump.format) > BK().FORMAT) throw err('newer', 'Копію зроблено новішою версією CRM. Онови сторінку й спробуй ще раз.');
    BK().COLLECTIONS.forEach((n) => {
      const arr = dump.data[n] || [];
      if (!Array.isArray(arr) || arr.some((r) => !r || typeof r !== 'object' || !r.id)) throw err('bad', 'Копія пошкоджена: розділ «' + n + '».');
    });
    return dump;
  }

  function nowData() {
    const data = {};
    BK().COLLECTIONS.forEach((n) => { data[n] = NG.store.list(n, { deleted: true }).filter((r) => !NG.trash.expired(r)); });
    return data;
  }

  /** Таблиця «У копії / Зараз» (24.4). */
  function compare(dump) {
    const a = BK().countsOf(dump.data);
    const b = BK().countsOf(nowData());
    const row = (label, x, y) => h('tr', null, h('th', { scope: 'row' }, label), h('td', { class: 'mono' }, x), h('td', { class: 'mono' + (x !== y ? ' is-diff' : '') }, y));
    return h('table', { class: 'restore-compare' },
      h('thead', null, h('tr', null, h('th', null, ''), h('th', { scope: 'col' }, 'У копії'), h('th', { scope: 'col' }, 'Зараз'))),
      h('tbody', null,
        row('Замовлень', String(a.orders), String(b.orders)),
        row('Клієнтів', String(a.clients), String(b.clients)),
        row('У кошику', String(a.trash), String(b.trash)),
        h('tr', null, h('th', { scope: 'row' }, 'Задач'), h('td', { class: 'muted', colspan: '2' }, 'з’являться на етапі 2'))));
  }

  /** Записати дані копії в базу: усе з копії — цілком, чого в копії немає — видалити. */
  async function apply(dump) {
    const hist = NG.store.entry('restore', null, { fromDay: dump.day || '', fromAt: dump.madeAt || '' });
    for (const n of BK().COLLECTIONS) {
      const recs = dump.data[n] || [];
      const keep = new Set(recs.map((r) => r.id));
      await NG.store.putAll(n, recs, hist);
      const extra = NG.store.list(n, { deleted: true }).filter((r) => !keep.has(r.id)).map((r) => r.id);
      await NG.store.removeHard(n, extra);
    }
  }

  /**
   * Відновити з копії (опції: undo — це «Скасувати відновлення»).
   * Викликати з натискання кнопки (може знадобитися вікно Google).
   */
  async function restore(copy, opts) {
    const o = opts || {};
    if (busy) return false;
    if (!(await BK().ensureAccess())) return false;
    busy = true;
    let wait = null;
    try {
      const dump = await download(copy);
      const ok = await NG.ui.confirm({
        title: o.undo ? 'Скасувати відновлення?' : 'Відновити дані з копії?',
        text: o.undo
          ? `Дані повернуться до стану перед відновленням (${copyLabel(copy)}).`
          : `Копія від ${copyLabel(copy)}. Клієнти й замовлення (і кошик) стануть такими, як у копії; те, чого в копії немає, зникне.`,
        body: h('div', { class: 'restore-body' }, compare(dump),
          h('p', { class: 'muted restore-note' }, 'Перед цим CRM збереже поточний стан окремою копією на Диску, тож це можна буде скасувати.')),
        confirmText: o.undo ? 'Скасувати відновлення' : 'Відновити',
        cancelText: 'Не зараз',
        danger: true
      });
      if (!ok) return false;
      wait = NG.ui.modal({ title: 'Відновлюю…', text: 'Зберігаю поточний стан на Диск і записую дані з копії. Не закривай сторінку.', className: 'modal-wait' });
      // 24.5: спершу — поточний стан
      const before = await BK().makeCopy('before-restore');
      const resetId = U.uid();
      BK().hold(true);
      await apply(dump);
      await BK().saveMeta('sync', {
        resetId, resetAt: new Date().toISOString(), by: NG.session.state.person,
        fromDay: dump.day || '', fromAt: dump.madeAt || '', fromKind: dump.kind || '', undo: o.undo || false,
        undoJsonId: before.jsonId, undoAt: before.madeAt
      });
      BK().hold(false, resetId);
      NG.store.resync();
      wait.close();
      wait = null;
      NG.ui.toast(o.undo ? 'Відновлення скасовано: дані — як перед ним' : `Дані відновлено з копії від ${U.dateTimeShort(dump.madeAt)}`, { type: 'success', duration: 8000 });
      document.dispatchEvent(new CustomEvent('ng:backup'));
      return true;
    } catch (e) {
      console.warn('відновлення', e);
      if (!e.silent) NG.ui.toast('Не вдалося відновити: ' + e.message, { type: 'error', duration: 12000 });
      return false;
    } finally {
      busy = false;
      BK().hold(false);
      if (wait) wait.close();
    }
  }

  /** «Скасувати відновлення» — відновити копію «перед відновленням» (24.5). */
  async function undo() {
    const s = BK().meta.sync || {};
    if (!s.undoJsonId) return false;
    if (!(await BK().ensureAccess())) return false;
    let copy = null;
    try {
      copy = (await BK().listCopies()).find((c) => c.id === s.undoJsonId);
    } catch (e) {
      if (!e.silent) NG.ui.toast(e.message, { type: 'error' });
      return false;
    }
    if (!copy) { NG.ui.toast('Копії «перед відновленням» на Диску вже немає (зберігаються лише 30 останніх копій).', { type: 'error' }); return false; }
    return restore(copy, { undo: true });
  }

  NG.restore = { restore, undo, download, copyLabel, get busy() { return busy; } };
})(window.NG);
