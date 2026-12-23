/* ==========================================================================
   js/notify.js — дзвіночок сповіщень у верхній панелі (ТЗ 2.4, 5.1).
   Кожен бачить свої сповіщення; нові підсвічені, а коли список закрили —
   позначаються прочитаними. Клік на сповіщення відкриває замовлення
   (або задачу, Налаштування → Копії — за посиланням href).

   Етап 1 (рішення П2):
   • «партнер вручну змінив ціну чи поділ у замовленні» — з кроку 3
     (лише зміна в уже створеному замовленні — рішення К3-1);
   • «щоденна копія не зробилася» — з кроку 5 (js/backup/backup.js,
     рішення К5-3); клік відкриває Налаштування → Копії.
   Етап 2, крок 1 (5.2): «партнер поставив вам задачу або змінив вашу»
   (js/tasks/model.js). Серія змін тієї самої задачі за пів години —
   одне сповіщення, доповнене новими рядками (sendMerged), щоб дзвіночок
   не засипало.
   Етап 2, крок 2: сповіщення за часом — js/alerts.js (48 годин до дедлайну,
   клієнт затримує матеріали, оплата прострочена, «повернутися до»). Спільні
   (обом, поле shared) позначені «спільне»; від CRM — кружечок «A».

   Сповіщення — колекція notifications: { to: marko | nazik, by (хто —
   marko | nazik | auto), type, title, text, orderId або href, at, readAt, shared }.
   Для сповіщення «обом» пишеться по одному запису кожному, щоб у кожного
   була своя позначка «прочитано».
   Етап 5, крок 6: «прочитано» для всіх нових сповіщень — одним пакетом
   (NG.store.updateMany), а не окремим записом на кожне: коли нових було
   багато, сторінка після закриття списку могла на мить «завмерти».
   Оновлено: 22.12.2026 · Етап 5, крок 6
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const MAX = 50;          // у списку — 50 останніх
  const MERGE_MS = 30 * 60 * 1000; // серія змін одного запису за пів години — одне сповіщення
  const bells = new Set();
  let pop = null;

  const me = () => NG.session.state.person;

  /** Мої сповіщення, нові спершу. */
  function mine() {
    const p = me();
    if (!p) return [];
    return NG.store.list('notifications').filter((n) => n.to === p)
      .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  }
  function unread() { return mine().filter((n) => !n.readAt).length; }

  function updateBadges() {
    const n = unread();
    bells.forEach((b) => {
      const badge = b.querySelector('.bell-badge');
      badge.textContent = n > 9 ? '9+' : String(n);
      badge.hidden = n === 0;
      b.setAttribute('aria-label', n ? `Сповіщення: ${n} нових` : 'Сповіщення');
    });
  }

  function createBell() {
    const b = h('button', { type: 'button', class: 'icon-btn bell', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', onClick: () => open(b) },
      NG.icon('bell'), h('span', { class: 'bell-badge', hidden: true }));
    bells.add(b);
    updateBadges();
    return b;
  }

  function markRead(ids) {
    const at = new Date().toISOString();
    NG.store.updateMany('notifications', ids.filter((id) => { const n = NG.store.get('notifications', id); return n && !n.readAt; }).map((id) => ({ id, changes: { readAt: at } })));
  }

  function item(n, close) {
    const body = [
      h('div', { class: 'notif-head' },
        NG.dict.people[n.by] ? NG.ui.avatar(n.by, { size: 'sm' })
          : n.by === 'auto' ? h('span', { class: 'avatar avatar-sm avatar-auto', title: 'CRM, автоматично', 'aria-hidden': 'true' }, 'A') : null,
        h('span', { class: 'notif-title' }, n.title),
        n.shared ? h('span', { class: 'notif-shared', title: 'Спільне — прийшло обом' }, 'спільне') : null,
        h('time', { class: 'notif-time mono', datetime: n.at }, U.dateTimeShort(n.at))),
      n.text ? h('div', { class: 'notif-text' }, n.text) : null
    ];
    const cls = 'notif' + (n.readAt ? '' : ' is-unread');
    const href = n.orderId ? '#/orders/' + n.orderId : (n.href && /^#\//.test(n.href) ? n.href : null);
    if (!href) return h('div', { class: cls }, body);
    return h('a', { class: cls + ' notif-link', href, onClick: () => close() }, body);
  }

  function open(anchor) {
    if (pop) { pop.close(); return; }
    const list = mine().slice(0, MAX);
    const fresh = list.filter((n) => !n.readAt).map((n) => n.id);
    const close = () => pop && pop.close();
    pop = NG.ui.popover(anchor, h('div', { class: 'notif-pop' },
      h('div', { class: 'popover-head' }, 'Сповіщення'),
      list.length
        ? h('div', { class: 'notif-list' }, list.map((n) => item(n, close)))
        : h('div', { class: 'empty-small' }, NG.icon('bell', { size: 'lg' }), h('div', null, 'Сповіщень немає'))),
    { align: 'right', className: 'popover-notif', onClose: () => { pop = null; markRead(fresh); } });
  }

  /** Надіслати сповіщення: send('nazik', { type, title, text, orderId | href, by }). by — за замовчуванням я. */
  function send(to, data) {
    if (!NG.dict.people[to]) return null;
    return NG.store.create('notifications', Object.assign({ to, by: me(), at: new Date().toISOString(), readAt: null }, data));
  }

  /**
   * Надіслати або доповнити ще не прочитане сповіщення того самого типу про той самий
   * запис (key), яке я надіслав за останні пів години: sendMerged(to, { type, key, title,
   * lead, lines, href, … }). Текст — «lead. рядок; рядок.»
   */
  function sendMerged(to, data) {
    if (!NG.dict.people[to]) return null;
    const since = Date.now() - MERGE_MS;
    const lines = (data.lines || []).slice();
    const text = (ls) => [data.lead, ls.join('; ')].filter(Boolean).join('. ') + '.';
    const prev = NG.store.list('notifications').find((n) => n.to === to && n.type === data.type && n.key === data.key &&
      n.by === me() && !n.readAt && (Date.parse(n.at) || 0) >= since);
    if (!prev) {
      const rest = Object.assign({}, data);
      delete rest.lead;
      return send(to, Object.assign(rest, { lines, text: text(lines) }));
    }
    const merged = (prev.lines || []).slice();
    lines.forEach((l) => { if (!merged.includes(l)) merged.push(l); });
    NG.store.update('notifications', prev.id, { title: data.title, lines: merged, text: text(merged), at: new Date().toISOString() });
    return prev.id;
  }

  NG.store.on('notifications', updateBadges);
  NG.session.on((st, what) => { if (what === 'phase' || what === 'people') updateBadges(); });

  NG.notify = { createBell, unread, mine, send, sendMerged };
})(window.NG);
