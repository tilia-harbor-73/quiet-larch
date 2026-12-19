/* ==========================================================================
   js/search.js — пошук (Ctrl K або ⌘ K, ТЗ 2.4).
   Шукає клієнтів — за ім’ям, прізвищем, групою, Telegram, телефоном,
   поштою, темою роботи (ТЗ 9.6) — і замовлення: за клієнтом, типом,
   рівнем і пакетом, типом наукової, дисципліною, темою, статусом (з кроку 4 —
   js/orders/model.js, matches). Спершу поточні замовлення.
   ↑ ↓ — вибір, Enter — відкрити, Escape — закрити.
   Оновлено: 05.11.2026 · Етап 1, крок 4
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const MAX = 6;       // клієнтів
  const MAX_O = 6;     // замовлень
  let m = null;

  function open() {
    if (m) return;
    const input = h('input', {
      type: 'search', class: 'search-input', placeholder: 'Пошук: клієнт, тема, замовлення',
      'aria-label': 'Пошук', autocomplete: 'off', spellcheck: 'false'
    });
    const result = h('div', { class: 'search-result', role: 'listbox', 'aria-label': 'Знайдено' });
    let items = [];
    let active = 0;

    function go(it) {
      m.close();
      if (it.type === 'order') NG.router.go('orders', it.o.id); else NG.router.go('clients', it.c.id);
    }

    function mark() {
      result.querySelectorAll('.search-item').forEach((el, i) => {
        el.classList.toggle('is-active', i === active);
        el.setAttribute('aria-selected', i === active ? 'true' : 'false');
        if (i === active) el.scrollIntoView({ block: 'nearest' });
      });
    }

    function btn(it, i, ...children) {
      return h('button', {
        type: 'button', role: 'option', class: 'search-item' + (i === active ? ' is-active' : ''), 'aria-selected': i === active ? 'true' : 'false', dataset: { type: it.type },
        onClick: () => go(it), onMousemove: () => { if (active !== i) { active = i; mark(); } }
      }, children);
    }

    function draw() {
      const q = input.value.trim();
      if (!q) {
        NG.ui.mount(result, h('div', { class: 'empty-small' }, NG.icon('search', { size: 'lg' }),
          h('div', null, 'Ім’я, прізвище, група, Telegram, телефон чи пошта клієнта; тип чи статус замовлення.')));
        items = [];
        return;
      }
      const C = NG.clients;
      const O = NG.orders;
      const idx = C.ordersIndex();
      const found = NG.store.list('clients').filter((c) => C.matches(c, q, idx.get(c.id) || []))
        .sort((a, b) => C.sortKey(a).localeCompare(C.sortKey(b), 'uk'));
      const rank = (o) => (O.tabOf(o) === 'current' ? 0 : 1);
      const foundO = NG.store.list('orders').filter((o) => O.matches(o, q))
        .sort((a, b) => rank(a) - rank(b) || O.byRecordDesc(a, b));
      const cl = found.slice(0, MAX).map((c) => ({ type: 'client', c }));
      const ol = foundO.slice(0, MAX_O).map((o) => ({ type: 'order', o }));
      items = cl.concat(ol);
      active = 0;
      if (!items.length) {
        NG.ui.mount(result, h('div', { class: 'empty-small' }, h('div', null, 'Нічого не знайдено.')));
        return;
      }
      let i = -1;
      NG.ui.mount(result,
        cl.length ? h('div', { class: 'search-group' }, 'Клієнти') : null,
        cl.map((it) => { i++; const c = it.c; return btn(it, i, NG.clientsUi.clientAvatar(c, 'sm'),
          h('span', { class: 'search-item-main' }, h('span', { class: 'search-item-title' }, C.fullName(c)),
            h('span', { class: 'search-item-sub' }, [C.courseLabel(c.course), c.group, c.telegram, c.phone].filter(Boolean).join(' · ')))); }),
        found.length > MAX ? h('div', { class: 'search-more' }, `Ще ${found.length - MAX} — уточни пошук або відкрий «Клієнти».`) : null,
        ol.length ? h('div', { class: 'search-group' }, 'Замовлення') : null,
        ol.map((it) => { i++; const o = it.o; return btn(it, i,
          h('span', { class: 'search-ico' }, NG.icon('orders', { size: 'sm' })),
          h('span', { class: 'search-item-main' }, h('span', { class: 'search-item-title' }, O.title(o)),
            h('span', { class: 'search-item-sub' }, [O.statusText(o), o.deadline ? 'дедлайн ' + NG.utils.dateShort(o.deadline) : '', 'записано ' + NG.utils.dateShort(o.recordDate)].filter(Boolean).join(' · ')))); }),
        foundO.length > MAX_O ? h('div', { class: 'search-more' }, `Ще ${foundO.length - MAX_O} — уточни пошук.`) : null);
    }

    input.addEventListener('input', draw);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); active = (active + 1) % items.length; mark(); }
      else if (e.key === 'ArrowUp' && items.length) { e.preventDefault(); active = (active - 1 + items.length) % items.length; mark(); }
      else if (e.key === 'Enter' && items[active]) { e.preventDefault(); go(items[active]); }
    });

    m = NG.ui.modal({
      title: 'Пошук', className: 'modal-search',
      body: h('div', { class: 'search-box' }, h('label', { class: 'search-line' }, NG.icon('search'), input), result),
      onClose: () => { m = null; }
    });
    draw();
    input.focus();
  }

  function init() {
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K' || e.key === 'л' || e.key === 'Л')) {
        if (NG.session.state.phase !== 'ready') return;
        e.preventDefault();
        if (m) m.close(); else open();
      }
    });
  }

  NG.search = { init, open };
})(window.NG);
