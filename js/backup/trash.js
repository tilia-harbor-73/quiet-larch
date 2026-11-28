/* ==========================================================================
   js/backup/trash.js — кошик (ТЗ 24.6, рішення П7).

   • «Видалити» в картці клієнта чи замовлення — запис іде в кошик: поля
     deletedAt (коли), deletedBy (хто), deletedWith (id клієнта, якщо
     замовлення видалено разом із ним). Видалене зникає зі списків, пошуку
     й підрахунків, але лишається в базі.
   • Клієнт видаляється разом з усіма своїми замовленнями й відновлюється
     разом із ними (П7). Замовлення, клієнт якого теж у кошику, відновлюється
     разом із клієнтом.
   • «Відновити» — одним кліком (Налаштування → Копії → Кошик або в самій
     картці). В історії змін — «видалив у кошик» / «відновив з кошика» (1.5).
   • Через 30 днів запис видаляється назавжди, коли хтось відкриває CRM
     (ТЗ 3.9). «Видалити назавжди» й «Очистити кошик» немає — їх немає в ТЗ.
   Оновлено: 28.11.2026 · Етап 1, крок 5
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const C = () => NG.clients;
  const O = () => NG.orders;
  const DAYS = 30;
  const DAY_MS = 86400000;
  // Колекції з кошиком (задачі — з етапу 2)
  const COLLECTIONS = ['clients', 'orders'];

  const me = () => NG.session.state.person;
  const ageMs = (r) => Date.now() - (Date.parse(r.deletedAt) || Date.now());
  /** Лежить у кошику довше 30 днів — час видалити назавжди. */
  const expired = (r) => !!(r && r.deletedAt) && ageMs(r) >= DAYS * DAY_MS;
  /** Скільки днів ще лежатиме в кошику. */
  const daysLeft = (r) => Math.max(0, Math.ceil((DAYS * DAY_MS - ageMs(r)) / DAY_MS));
  const daysText = (n) => `${n} ${U.plural(n, ['день', 'дні', 'днів'])}`;
  const personName = (p) => (NG.dict.people[p] || {}).name || '';

  /** Що лежить у кошику: клієнти (з замовленнями, видаленими разом із ними) і окремо видалені замовлення. */
  function items() {
    const clients = NG.store.list('clients', { deleted: true }).filter((c) => c.deletedAt && !expired(c));
    const inTrash = new Set(clients.map((c) => c.id));
    const orders = NG.store.list('orders', { deleted: true }).filter((o) => o.deletedAt && !expired(o));
    const out = clients.map((c) => ({ kind: 'client', rec: c, orders: orders.filter((o) => o.deletedWith === c.id) }));
    orders.forEach((o) => { if (!(o.deletedWith && inTrash.has(o.deletedWith))) out.push({ kind: 'order', rec: o }); });
    return out.sort((a, b) => String(b.rec.deletedAt).localeCompare(String(a.rec.deletedAt)));
  }
  const count = () => items().length;

  function mark(name, r, withClient) {
    const at = new Date().toISOString();
    return NG.store.update(name, r.id, { deletedAt: at, deletedBy: me(), deletedWith: withClient || null },
      NG.store.entry('trash', null, withClient ? { withClient: true } : null));
  }
  function unmark(name, r) {
    return NG.store.update(name, r.id, { deletedAt: null, deletedBy: null, deletedWith: null }, NG.store.entry('untrash'));
  }

  // ---------- Видалити ----------
  async function deleteClient(c) {
    const orders = NG.store.list('orders').filter((o) => o.clientId === c.id);
    const active = orders.filter((o) => C().IN_WORK.includes(o.status)).length;
    const n = orders.length;
    const ok = await NG.ui.confirm({
      title: 'Видалити клієнта?',
      text: `${C().fullName(c)} піде в кошик` +
        (n ? ` разом з ${n} ${U.plural(n, ['замовленням', 'замовленнями', 'замовленнями'])}` + (active ? ` (з них в роботі — ${active})` : '') : '') +
        `. У кошику — ${DAYS} днів: звідти клієнта${n ? ' разом із замовленнями' : ''} можна повернути (Налаштування → Копії).`,
      confirmText: 'Видалити', danger: true
    });
    if (!ok) return false;
    orders.forEach((o) => mark('orders', o, c.id));
    mark('clients', c);
    NG.router.go('clients');
    NG.ui.toast(`Клієнта видалено в кошик на ${DAYS} днів`, { action: { label: 'Відновити', onClick: () => restore('client', c.id) } });
    return true;
  }

  async function deleteOrder(o) {
    const ok = await NG.ui.confirm({
      title: 'Видалити замовлення?',
      text: `«${O().title(o)}» піде в кошик. У кошику — ${DAYS} днів: звідти замовлення можна повернути (Налаштування → Копії).`,
      confirmText: 'Видалити', danger: true
    });
    if (!ok) return false;
    mark('orders', o);
    NG.router.go('orders');
    NG.ui.toast(`Замовлення видалено в кошик на ${DAYS} днів`, { action: { label: 'Відновити', onClick: () => restore('order', o.id) } });
    return true;
  }

  // ---------- Відновити ----------
  /** Клієнт — разом із замовленнями, видаленими разом із ним (П7). */
  function restoreClient(c) {
    NG.store.list('orders', { deleted: true }).filter((o) => o.deletedAt && o.deletedWith === c.id).forEach((o) => unmark('orders', o));
    if (c.deletedAt) unmark('clients', c);
  }

  /** Відновити з кошика одним кліком (24.6). kind — client | order. */
  function restore(kind, id) {
    if (kind === 'client') {
      const c = NG.store.get('clients', id);
      if (!c || !c.deletedAt) return false;
      restoreClient(c);
      NG.ui.toast('Клієнта відновлено', { type: 'success', action: { label: 'Відкрити', onClick: () => NG.router.go('clients', id) } });
      return true;
    }
    const o = NG.store.get('orders', id);
    if (!o || !o.deletedAt) return false;
    const c = o.clientId ? NG.store.get('clients', o.clientId) : null;
    const withClient = !!(c && c.deletedAt);
    if (withClient) restoreClient(c);
    const cur = NG.store.get('orders', id);
    if (cur && cur.deletedAt) unmark('orders', cur);
    NG.ui.toast(withClient ? 'Замовлення відновлено разом із клієнтом' : 'Замовлення відновлено',
      { type: 'success', action: { label: 'Відкрити', onClick: () => NG.router.go('orders', id) } });
    return true;
  }

  /** «Видалив Марко 28.11.2026 · ще 30 днів» */
  function note(r) {
    return `видалив ${personName(r.deletedBy) || 'хтось'} ${U.dateShort(U.kyivDay(r.deletedAt))} · ще ${daysText(daysLeft(r))}`;
  }

  // ---------- Через 30 днів — назавжди (3.9) ----------
  let purgedDay = null;
  let timer = null;
  async function purgeExpired() {
    if (!COLLECTIONS.every((n) => NG.store.synced(n))) return 0;
    const day = U.today();
    if (purgedDay === day) return 0;
    purgedDay = day;
    let n = 0;
    try {
      for (const name of ['orders', 'clients']) {
        const ids = NG.store.list(name, { deleted: true }).filter(expired).map((r) => r.id);
        if (ids.length) { await NG.store.removeHard(name, ids); n += ids.length; }
      }
    } catch (e) {
      console.error('кошик', e);
      purgedDay = null;
    }
    return n;
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(purgeExpired, 3000); }

  function init() {
    COLLECTIONS.forEach((n) => NG.store.on(n, schedule));
    document.addEventListener('ng:daychange', schedule);
  }

  NG.trash = { DAYS, COLLECTIONS, expired, daysLeft, daysText, items, count, note, deleteClient, deleteOrder, restore, purgeExpired, init };
})(window.NG);
