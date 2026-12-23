/* ==========================================================================
   js/pages/finance-expenses.js — «Фінанси» → «Витрати» (#/finance/vytraty;
   ТЗ 17; рішення Е3-29…Е3-34) і блок «Витрати» в картці замовлення (14.6).
   Етап 5, крок 5: «Звіт» (17.3) переїхав в «Аналітику» (Е5-8) — секції звіту
   тепер у js/pages/analytics-report.js; посилання «Звіт за … →» у «Витратах»
   веде на #/analytics/zvit?p=m&d=РРРР-ММ.
   • У «Витратах» — місяць (‹ ›) і список витрат з посиланням на звіт.
   • Список витрат місяця: клік — вікно витрати (js/pages/expense-form.js);
     без чека — позначка (Е3-29); «Перенести чеки на Диск» — на пристрої,
     де підключено Диск бізнес-акаунта (Е3-12).
   • Картка замовлення: витрати, прив’язані до нього; прямі — «повернеться
     … з оплати замовлення» / «повернуто з оплати» (14.6, 16.4).
   Етап 3, крок 6 (новий файл).
   Оновлено: 21.12.2026 · Етап 5, крок 5 («Звіт» — в «Аналітиці»)
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const O = () => NG.orders;
  const W = () => NG.work;
  const X = () => NG.expenses;
  const RC = () => NG.receipts;
  const PM = () => NG.payments;
  const WL = () => NG.wallets;
  const EF = () => NG.expenseForm;
  const who = (p) => (p === 'kasa' ? 'каса' : (NG.dict.people[p] || {}).name || '');
  let month = null;

  function section(title, body, opts) {
    const o = opts || {};
    return h('section', { class: 'fsec' + (o.className ? ' ' + o.className : '') },
      h('h2', { class: 'fsec-title' }, title, o.note ? h('span', { class: 'csec-note' }, o.note) : null, o.action || null), body);
  }

  // ---------- Рядок витрати ----------
  /** Що з прямою витратою: { wait } — повернеться з оплати, { back, short } — повернуто. */
  function directState(e, o) {
    if (!o || e.cat !== 'direct') return null;
    const b = PM().allocation(o).find((x) => (x.exps || []).some((y) => y.id === e.id));
    if (!b) return { wait: true };
    const it = b.exps.find((y) => y.id === e.id);
    return b.reason ? { wait: true } : { back: true, short: it.short || 0 };
  }
  function photoTag(e) {
    if (!e.photo) return h('span', { class: 'exp-nophoto', title: 'Фото чека немає — можна додати пізніше' }, 'без чека');
    return h('button', {
      type: 'button', class: 'exp-photo-btn' + (e.photo.state === 'pending' ? ' is-pending' : ''),
      title: e.photo.state === 'drive' ? 'Чек на Диску' : 'Чек ще не на Диску — переглянути', 'aria-label': 'Фото чека',
      onClick: (ev) => { ev.stopPropagation(); RC().view(e.photo); }
    }, NG.icon('receipt', { size: 'sm' }));
  }
  function row(e, opts) {
    const o = e.orderId ? NG.store.get('orders', e.orderId) : null;
    const st = directState(e, o);
    const inOrder = opts && opts.inOrder;
    const bindEl = inOrder ? null : e.orderId
      ? (o && !o.deletedAt ? h('a', { href: '#/orders/' + o.id, class: 'exp-order', onClick: (ev) => ev.stopPropagation() }, O().title(o) + (e.part ? (e.part === 'theory' ? ' · теорія' : ' · емпіріка') : ''))
        : h('span', { class: 'muted' }, o ? 'замовлення в кошику' : 'замовлення не знайдено'))
      : h('span', { class: 'muted' }, 'загальна');
    const stEl = st ? h('span', { class: 'exp-state' + (st.back ? ' is-back' : ' is-wait') },
      st.back ? `повернуто ${EF().dat(e.payer)} з оплати замовлення` + (st.short > 0.004 ? ` (не вистачило ${U.money(st.short, e.currency)})` : '')
        : `повернеться ${EF().dat(e.payer)} з оплати замовлення`) : null;
    return h('div', {
      class: 'exp-row', role: 'listitem', tabIndex: 0, dataset: { id: e.id, cat: e.cat },
      onClick: () => EF().open(e), onKeydown: (ev) => { if (ev.key === 'Enter') EF().open(e); }
    },
    h('span', { class: 'exp-date mono' }, U.dateShort(e.date)),
    h('span', { class: 'exp-main' },
      h('span', { class: 'exp-line' }, h('span', { class: 'exp-tag', dataset: { cat: e.cat } }, X().catLabel(e.cat)), e.what ? h('span', { class: 'exp-what' }, e.what) : null),
      h('span', { class: 'exp-sub' }, bindEl, stEl)),
    h('span', { class: 'exp-payer', title: 'Заплатив: ' + who(e.payer) }, e.payer === 'kasa' ? h('span', { class: 'exp-kasa' }, NG.icon('wallet', { size: 'sm' }), 'каса') : NG.ui.avatar(e.payer, { size: 'sm', title: 'Заплатив ' + who(e.payer) })),
    h('strong', { class: 'exp-sum mono' }, U.money(e.amount, e.currency)),
    photoTag(e));
  }

  // ---------- Сторінка ----------
  function monthNav(draw) {
    const cur = X().thisMonth();
    return h('div', { class: 'exp-month' },
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Попередній місяць', onClick: () => { month = X().shiftMonth(month, -1); draw(); } }, NG.icon('chevronLeft', { size: 'sm' })),
      h('strong', { class: 'exp-month-name' }, X().monthName(month)),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Наступний місяць', disabled: month >= cur, onClick: () => { month = X().shiftMonth(month, 1); draw(); } }, NG.icon('chevronRight', { size: 'sm' })),
      month !== cur ? h('button', { type: 'button', class: 'link-btn', onClick: () => { month = cur; draw(); } }, 'Цей місяць') : null);
  }
  /** Місяць із адреси (?m=РРРР-ММ) або поточний — щоразу, коли відкривають вкладку. */
  function startMonth(route) {
    const want = route && route.params && /^\d{4}-\d{2}$/.test(route.params.m || '') ? route.params.m : null;
    return want || X().thisMonth();
  }
  function render(container, route, tabs) {
    month = startMonth(route);
    function draw() {
      const rep = X().report(month);
      const waiting = RC().pending().length;
      const moveBtn = waiting && RC().canHere()
        ? NG.ui.button({ label: `Перенести чеки на Диск (${waiting})`, icon: 'cloud', className: 'btn-quiet btn-receipts', onClick: () => RC().flushNow() }) : null;
      NG.ui.mount(container, h('div', { class: 'finance finance-exp' },
        h('header', { class: 'page-head finance-head' },
          h('div', null, h('h1', { class: 'page-title' }, 'Фінанси'), h('p', { class: 'page-sub' }, 'Витрати: що, скільки, хто заплатив і звідки платимо (17). Гривні й долари — окремо.')),
          h('div', { class: 'finance-actions' }, moveBtn,
            NG.ui.button({ label: 'Записати витрату', icon: 'plus', variant: 'primary', className: 'btn-new-expense', onClick: () => EF().open(null, { onSaved: (v) => { if (X().monthOf(v.date) !== month) { month = X().monthOf(v.date); draw(); } } }) }))),
        tabs,
        monthNav(draw),
        waiting && !RC().canHere() ? h('p', { class: 'muted exp-wait-note' }, `Фото чеків, що чекають на перенесення на Диск: ${waiting}. Перенесе пристрій, де підключено Диск бізнес-акаунта (комп’ютер Марка), — щойно там відкриють CRM.`) : null,
        section('Витрати', rep.list.length
          ? h('div', { class: 'exp-list', role: 'list' }, rep.list.slice().reverse().map((e) => row(e)))
          : h('p', { class: 'muted fin-empty' }, 'За цей місяць витрат ще немає.'),
        { className: 'fsec-exp-list', note: rep.list.length ? `${rep.list.length} · без чека ${rep.noPhoto}` : '',
          action: h('a', { class: 'link-btn exp-to-report', href: '#/analytics/zvit?p=m&d=' + month }, 'Звіт за ' + X().monthName(month).toLowerCase() + ' →') })));
    }
    draw();
    const offs = [X().COL, 'orders', WL().COL].map((n) => NG.store.on(n, draw));
    const onR = () => draw();
    document.addEventListener('ng:receipts', onR);
    document.addEventListener('ng:drive', onR);
    return () => { offs.forEach((f) => f()); document.removeEventListener('ng:receipts', onR); document.removeEventListener('ng:drive', onR); };
  }

  // ---------- Картка замовлення (14.6) ----------
  function orderBlock(o) {
    const list = X().ofOrder(o.id);
    const direct = list.filter((e) => e.cat === 'direct');
    const sum = {};
    direct.forEach((e) => { sum[e.currency] = (sum[e.currency] || 0) + Number(e.amount); });
    return h('section', { class: 'csec csec-expenses' },
      h('h2', { class: 'csec-title' }, 'Витрати', h('span', { class: 'csec-note' }, 'прямі — від суми до поділу, 14.6'),
        NG.ui.button({ label: 'Витрата', icon: 'plus', size: 'sm', className: 'btn-quiet btn-order-expense', onClick: () => EF().open(null, { orderId: o.id, cat: 'direct' }) })),
      list.length
        ? h('div', null, h('div', { class: 'exp-list exp-list-order', role: 'list' }, list.map((e) => row(e, { inOrder: true }))),
          direct.length ? h('p', { class: 'muted exp-order-note' }, `Прямі витрати разом: ${Object.keys(sum).map((c) => U.money(sum[c], c)).join(' · ')} — віднімаються від суми до поділу; тому, хто заплатив, повертаються з оплати замовлення (16.4).`) : null)
        : h('p', { class: 'muted' }, 'Немає. Респонденти, платні статті, друк — «+ Витрата».'));
  }

  NG.expensesUi = { render, orderBlock, row, directState, get month() { return month; }, set month(v) { month = v; } };
})(window.NG);
