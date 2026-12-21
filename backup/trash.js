/* ==========================================================================
   js/backup/trash.js — кошик (ТЗ 24.6, рішення П7).

   • «Видалити» в картці клієнта, замовлення чи задачі — запис іде в кошик: поля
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
   • Етап 2, крок 1: задачі — теж у кошик (24.6). Задача видаляється й
     відновлюється сама по собі: разом із клієнтом чи замовленням, до якого
     прив’язана, вона в кошик не йде (прив’язка лише показує, що їх видалено).
   • Етап 5, крок 3 (зміна до ТЗ 24.6 від 18.12.2026, Е5-30 — Б): записи Бази
     знань — сторінка, картка методики, методичка (колекція knowledge) — теж у
     кошик на 30 днів і повертаються одним кліком. Файл методички на Google
     Диску CRM не чіпає ні під час видалення, ні через 30 днів. Цитати,
     шаблони, правила й довідка «Марта і ролі» в кошик не йдуть.
   Етап 5, крок 4 (Е5-39): у вікні «Видалити замовлення?» — рядки про премії,
   які буде знято (NG.prem.affected); кнопки «Видалити» / «Скасувати».
   Оновлено: 19.12.2026 · Етап 5, крок 4
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const C = () => NG.clients;
  const O = () => NG.orders;
  const DAYS = 30;
  const DAY_MS = 86400000;
  // Колекції з кошиком (knowledge — База знань, етап 5, крок 3)
  const COLLECTIONS = ['clients', 'orders', 'tasks', 'knowledge'];
  const KB = () => NG.knowledge;

  const me = () => NG.session.state.person;
  const ageMs = (r) => Date.now() - (Date.parse(r.deletedAt) || Date.now());
  /** Лежить у кошику довше 30 днів — час видалити назавжди. */
  const expired = (r) => !!(r && r.deletedAt) && ageMs(r) >= DAYS * DAY_MS;
  /** Скільки днів ще лежатиме в кошику. */
  const daysLeft = (r) => Math.max(0, Math.ceil((DAYS * DAY_MS - ageMs(r)) / DAY_MS));
  const daysText = (n) => `${n} ${U.plural(n, ['день', 'дні', 'днів'])}`;
  const personName = (p) => (NG.dict.people[p] || {}).name || '';

  /** Що лежить у кошику: клієнти (з замовленнями, видаленими разом із ними), окремо видалені замовлення, задачі й записи Бази знань. */
  function items() {
    const clients = NG.store.list('clients', { deleted: true }).filter((c) => c.deletedAt && !expired(c));
    const inTrash = new Set(clients.map((c) => c.id));
    const orders = NG.store.list('orders', { deleted: true }).filter((o) => o.deletedAt && !expired(o));
    const out = clients.map((c) => ({ kind: 'client', rec: c, orders: orders.filter((o) => o.deletedWith === c.id) }));
    orders.forEach((o) => { if (!(o.deletedWith && inTrash.has(o.deletedWith))) out.push({ kind: 'order', rec: o }); });
    NG.store.list('tasks', { deleted: true }).filter((t) => t.deletedAt && !expired(t)).forEach((t) => out.push({ kind: 'task', rec: t }));
    NG.store.list('knowledge', { deleted: true }).filter((r) => r.deletedAt && !expired(r)).forEach((r) => out.push({ kind: 'kb', rec: r }));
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
    // Від замовлення залежить невиплачена премія — попередити в тому самому вікні (Е5-39)
    const hit = NG.prem ? NG.prem.affected(o, null) : [];
    const ok = await NG.ui.confirm({
      title: 'Видалити замовлення?',
      text: `«${O().title(o)}» піде в кошик. У кошику — ${DAYS} днів: звідти замовлення можна повернути (Налаштування → Копії).`,
      body: hit.length ? NG.ui.h('div', { class: 'prem-warn' }, hit.map((r) => NG.ui.h('p', { dataset: { id: r.id } }, NG.prem.warnLine(r)))) : null,
      confirmText: 'Видалити', cancelText: 'Скасувати', danger: true
    });
    if (!ok) return false;
    mark('orders', o);
    NG.router.go('orders');
    NG.ui.toast(`Замовлення видалено в кошик на ${DAYS} днів`, { action: { label: 'Відновити', onClick: () => restore('order', o.id) } });
    return true;
  }

  async function deleteTask(t) {
    const ok = await NG.ui.confirm({
      title: 'Видалити задачу?',
      text: `«${t.title}» піде в кошик. У кошику — ${DAYS} днів: звідти задачу можна повернути (Налаштування → Копії).`,
      confirmText: 'Видалити', danger: true
    });
    if (!ok) return false;
    mark('tasks', t);
    NG.router.go('tasks');
    NG.ui.toast(`Задачу видалено в кошик на ${DAYS} днів`, { action: { label: 'Відновити', onClick: () => restore('task', t.id) } });
    return true;
  }

  /** Запис Бази знань (сторінка, методика, методичка) — у кошик (Е5-30 — Б); файл методички на Диску лишається. */
  async function deleteKb(r) {
    const what = { page: 'сторінку', method: 'методику', manual: 'методичку' }[r.kind] || 'запис';
    const ok = await NG.ui.confirm({
      title: `Видалити ${what}?`,
      text: `${r.title}. Запис лежатиме в кошику ${DAYS} днів — його можна повернути одним кліком.` +
        (r.kind === 'manual' ? ' Сам файл лишиться на Google Диску — якщо він не потрібен, видали його там.' : ''),
      confirmText: 'Видалити', danger: true
    });
    if (!ok) return false;
    mark('knowledge', r);
    NG.ui.toast(`${U.cap(what)} видалено в кошик на ${DAYS} днів`, { action: { label: 'Відновити', onClick: () => restore('kb', r.id) } });
    return true;
  }

  // ---------- Відновити ----------
  /** Клієнт — разом із замовленнями, видаленими разом із ним (П7). */
  function restoreClient(c) {
    NG.store.list('orders', { deleted: true }).filter((o) => o.deletedAt && o.deletedWith === c.id).forEach((o) => unmark('orders', o));
    if (c.deletedAt) unmark('clients', c);
  }

  /** Відновити з кошика одним кліком (24.6). kind — client | order | task | kb (запис Бази знань). */
  function restore(kind, id) {
    if (kind === 'kb') {
      const r = NG.store.get('knowledge', id);
      if (!r || !r.deletedAt) return false;
      unmark('knowledge', r);
      const what = { page: 'Сторінку', method: 'Методику', manual: 'Методичку' }[r.kind] || 'Запис';
      NG.ui.toast(`${what} відновлено`, { type: 'success', action: { label: 'Відкрити', onClick: () => { location.hash = KB().href(r); } } });
      return true;
    }
    if (kind === 'task') {
      const t = NG.store.get('tasks', id);
      if (!t || !t.deletedAt) return false;
      unmark('tasks', t);
      NG.ui.toast('Задачу відновлено', { type: 'success', action: { label: 'Відкрити', onClick: () => NG.router.go('tasks', id) } });
      return true;
    }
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
      for (const name of ['tasks', 'orders', 'clients', 'knowledge']) {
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

  NG.trash = { DAYS, COLLECTIONS, expired, daysLeft, daysText, items, count, note, deleteClient, deleteOrder, deleteTask, deleteKb, restore, purgeExpired, init };
})(window.NG);
