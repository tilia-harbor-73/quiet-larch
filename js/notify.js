/* ==========================================================================
   js/notify.js — дзвіночок сповіщень у верхній панелі (ТЗ 2.4, 5.1).
   Кожен бачить свої сповіщення; нові підсвічені, а коли список закрили —
   позначаються прочитаними. Клік на сповіщення відкриває замовлення.

   На етапі 1 сповіщень лише два (рішення П2):
   • «партнер вручну змінив ціну чи поділ у замовленні» — з кроку 3
     (лише зміна в уже створеному замовленні — рішення К3-1);
   • «щоденна копія не зробилася» — з кроку 5 (js/backup/backup.js,
     рішення К5-3); клік відкриває Налаштування → Копії.
   Решта сповіщень 5.2 — на етапі 2.

   Сповіщення — колекція notifications: { to: marko | nazik, by (хто —
   marko | nazik | auto), type, title, text, orderId або href, at, readAt }.
   Для сповіщення «обом» пишеться по одному запису кожному, щоб у кожного
   була своя позначка «прочитано».
   Оновлено: 28.11.2026 · Етап 1, крок 5
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const MAX = 50;          // у списку — 50 останніх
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
    ids.forEach((id) => {
      const n = NG.store.get('notifications', id);
      if (n && !n.readAt) NG.store.update('notifications', id, { readAt: at });
    });
  }

  function item(n, close) {
    const body = [
      h('div', { class: 'notif-head' },
        NG.dict.people[n.by] ? NG.ui.avatar(n.by, { size: 'sm' }) : null,
        h('span', { class: 'notif-title' }, n.title),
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

  NG.store.on('notifications', updateBadges);
  NG.session.on((st, what) => { if (what === 'phase' || what === 'people') updateBadges(); });

  NG.notify = { createBell, unread, mine, send };
})(window.NG);
