/* ==========================================================================
   js/pages/orders.js — розділ «Замовлення» (ТЗ 8.1, 8.7):
   • «Поточні»: до здачі (за дедлайном), здано (спершу неоплачені),
     відкладено — унизу, приглушені (рішення К3-5);
   • «Не відбулись» — запити, що не стали замовленнями, з причиною;
   • «Архів» — закриті й скасовані (з позначкою «до / після початку роботи»).
   «Горить» (2.8): дедлайн у найближчі 48 годин, прострочене, не оплачено (К3-6).
   Лічильник біля «Замовлень» у меню — скільки в роботі (рішення П4).
   Картка замовлення — js/pages/order-card.js (адреса #/orders/<id>).
   Крок 4: назва — рівень і пакет (тип наукової); у повних пакетах, поки теорію
   не здано, у рядку — дедлайн теорії; статус оплати — за частинами.
   Етап 2, крок 3: посилання зі щорічного нагадування (#/orders?remind=…&due=…)
   відкриває «Не відбулись» лише з тими, хто питав про цю роботу з цією
   «Здача до» і ще не записався (рішення Е2-13), з плашкою «Показати всі».
   Етап 4, крок 1: біля золотого клієнта — позначка «золотий» (11.3: у сесію
   його роботу берете першою; рішення Е4-6).
   Етап 4, крок 5 (телефон, 2.10): ім’я клієнта — окремим елементом
   (.order-client-name): «…» обрізає ім’я, а позначки «особистий» і «золотий»
   лишаються видно.
   Етап 5, крок 5: параметр tab в адресі обирає вкладку (#/orders?tab=failed —
   «Список запитів, що не відбулись →» з «Аналітики»); без параметра — як раніше.
   Оновлено: 21.12.2026 · Етап 5, крок 5
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const O = () => NG.orders;
  const C = () => NG.clients;
  const TAB_KEY = 'orders.tab';
  const TABS = [
    { id: 'current', label: 'Поточні' },
    { id: 'failed', label: 'Не відбулись' },
    { id: 'archive', label: 'Архів' }
  ];

  // ---------- Дрібні частини (їх бере й картка клієнта) ----------
  function statusChip(o) {
    return h('span', { class: 'ostatus ostatus-' + (o.status || 'new') }, O().statusText(o));
  }

  function hotChips(list) {
    return list.map((x) => h('span', { class: 'chip-hot chip-sm', dataset: { hot: x.id } }, x.text));
  }

  function deadlineText(o) {
    if (!o.deadline) return null;
    return U.dateShort(o.deadline) + (o.deadlineTime ? ', ' + o.deadlineTime : '');
  }
  /** Для списку: найближчий дедлайн; у повних пакетах — «теорія 12.12», поки теорію не здано. */
  function nextDeadlineText(o) {
    const d = O().nextDeadline(o);
    if (!d.date) return null;
    return (d.part === 'theory' ? 'теорія ' : '') + U.dateShort(d.date) + (d.time ? ', ' + d.time : '');
  }

  function payLine(o) {
    const pay = O().toPay(o);
    const st = O().payStatusOf(o);
    return [
      h('span', { class: 'mono' }, pay == null ? '—' : U.money(pay, o.currency)),
      h('span', { class: 'order-pay order-pay-' + st }, O().label(O().PAY, st))
    ];
  }

  /** Рядок замовлення. opts.inClient — у картці клієнта (замість імені — тип). */
  function row(o, opts) {
    const op = opts || {};
    const now = op.now == null ? Date.now() : op.now;
    const hot = O().hot(o, now);
    const c = O().clientOf(o);
    const main = op.inClient
      ? [h('span', { class: 'order-client' }, NG.work.workLabel(o)),
        h('span', { class: 'order-sub' }, [o.topic ? '«' + o.topic + '»' : '', 'записано ' + U.dateShort(o.recordDate)].filter(Boolean).join(' · '))]
      // Ім’я — окремо: обрізається «…» воно, а позначки «особистий» / «золотий» лишаються видно (етап 4, крок 5)
      : [h('span', { class: 'order-client' }, h('span', { class: 'order-client-name' }, O().clientName(o)), c && c.personal ? h('span', { class: 'tag-personal', title: 'Особистий клієнт Марка' }, 'особистий') : null,
          c && !c.personal ? NG.ratingUi.goldMark(c.id, op.rx) : null),
        h('span', { class: 'order-sub' }, NG.work.workLabel(o) + ' · записано ' + U.dateShort(o.recordDate))];
    const dl = nextDeadlineText(o);
    return h('a', {
      class: 'order-row' + (hot.length ? ' is-hot' : '') + (o.status === 'postponed' ? ' is-dim' : ''),
      href: '#/orders/' + o.id, dataset: { id: o.id }
    },
    h('span', { class: 'order-exec' }, NG.dict.people[o.executor] ? NG.ui.avatar(o.executor, { title: 'Виконує ' + NG.dict.people[o.executor].name }) : null),
    h('span', { class: 'order-main' }, main),
    h('span', { class: 'order-status' }, statusChip(o)),
    h('span', { class: 'order-dl' },
      h('span', { class: 'mono' + (dl ? '' : ' muted') }, dl || 'без дедлайну'),
      hot.length ? h('span', { class: 'order-hot' }, hotChips(hot)) : null),
    h('span', { class: 'order-money' }, payLine(o)));
  }

  // ---------- Лічильник у меню (П4) ----------
  function updateNav() {
    const n = NG.store.loaded('orders') ? O().inWorkCount() : 0;
    document.querySelectorAll('[data-count="orders"]').forEach((el) => {
      el.textContent = n ? String(n) : '';
      el.title = n ? `${n} в роботі` : '';
    });
  }
  NG.store.on('orders', updateNav);
  NG.router.onRender(updateNav);

  // ---------- Сторінка ----------
  function group(title, list, now, note) {
    if (!list.length) return null;
    return h('section', { class: 'order-group' },
      h('h2', { class: 'order-group-title' }, title, h('span', { class: 'order-group-count mono' }, String(list.length)), note ? h('span', { class: 'csec-note' }, note) : null),
      h('div', { class: 'order-list', role: 'list' }, list.map((o) => row(o, { now, rx: rxOf() }))));
  }
  /** Контекст рейтингу на одне малювання списку (позначка «золотий», Е4-6). */
  let rxMemo = null;
  function rxOf() {
    if (!NG.rating || !NG.rating.ready()) return null;
    if (!rxMemo || rxMemo.at !== Math.floor(Date.now() / 300)) rxMemo = { at: Math.floor(Date.now() / 300), x: NG.rating.context() };
    return rxMemo.x;
  }

  function renderList(container, route) {
    let tab = TABS.some((t) => t.id === U.ls.get(TAB_KEY)) ? U.ls.get(TAB_KEY) : 'current';
    // Список щорічного нагадування (Е2-13): хто питав і ще не записався
    const rp = (route && route.params) || {};
    let remind = rp.remind && NG.reminders.byId(rp.remind) && /^\d{4}-\d\d-\d\d$/.test(rp.due || '') ? { id: rp.remind, due: rp.due } : null;
    if (remind) tab = 'failed';
    // Вкладка з адреси (#/orders?tab=failed — посилання з «Аналітики», етап 5, крок 5); без параметра — як раніше
    else if (TABS.some((t) => t.id === rp.tab)) tab = rp.tab;
    const clearRemind = () => { remind = null; history.replaceState(null, '', '#/orders'); };
    const subEl = h('p', { class: 'page-sub' });
    const tabsEl = h('div', { class: 'tabs order-tabs', role: 'tablist', 'aria-label': 'Списки замовлень' });
    const listEl = h('div', { class: 'orders-body' });

    function draw() {
      const now = Date.now();
      const all = NG.store.list('orders');
      const by = { current: [], failed: [], archive: [] };
      all.forEach((o) => by[O().tabOf(o)].push(o));
      const hotN = by.current.filter((o) => O().hot(o, now).length).length;
      const work = all.filter(O().inWork).length;
      subEl.textContent = NG.store.loaded('orders') ? [`${work} в роботі`, hotN ? `${hotN} ${U.plural(hotN, ['горить', 'горять', 'горять'])}` : ''].filter(Boolean).join(' · ') : 'Завантажую…';

      NG.ui.mount(tabsEl, TABS.map((t) => h('button', {
        type: 'button', role: 'tab', class: 'tab-link' + (t.id === tab ? ' is-active' : ''), 'aria-selected': t.id === tab ? 'true' : 'false', dataset: { tab: t.id },
        onClick: () => { tab = t.id; U.ls.set(TAB_KEY, tab); if (remind) clearRemind(); draw(); }
      }, t.label, h('span', { class: 'tab-count mono' }, String(by[t.id].length)))));

      if (!NG.store.loaded('orders')) {
        NG.ui.mount(listEl, h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую замовлення…')));
        return;
      }
      let list = by[tab];
      let banner = null;
      if (remind && tab === 'failed') {
        const r = NG.reminders.byId(remind.id);
        const l = NG.reminders.failedList(remind.id, remind.due);
        const ids = new Set(l.requests.map((o) => o.id));
        list = list.filter((o) => ids.has(o.id));
        const n = l.clients.length;
        banner = h('div', { class: 'callout callout-remind' }, NG.icon('repeat'),
          h('span', { class: 'callout-text' }, `${r.title} · питали й ще не записались — ${n} ${U.plural(n, ['клієнт', 'клієнти', 'клієнтів'])}.`,
            h('span', { class: 'remind-note' }, `${r.work}; «Здача до» — ${NG.work.dueLabel(remind.due)}.`)),
          NG.ui.button({ label: 'Показати всі', size: 'sm', className: 'btn-remind-all', onClick: () => { clearRemind(); draw(); } }));
        if (!list.length) {
          NG.ui.mount(listEl, banner, h('div', { class: 'empty' }, h('div', { class: 'empty-title' }, 'Нікого немає'),
            h('p', { class: 'muted' }, 'Усі, хто питав про цю роботу, уже записались — або запитів не було.')));
          return;
        }
      }
      if (!list.length) {
        const err = NG.store.error('orders');
        const empty = {
          current: ['Поточних замовлень немає', 'Нове — кнопка «Замовлення» вгорі. Реальні дані вносимо після кроку 5 (копії й кошик).'],
          failed: ['Запитів, що не відбулись, немає', 'Сюди потрапляють запити, які не стали замовленнями, — з причиною, щоб до них можна було повернутися.'],
          archive: ['Архів порожній', 'Сюди потрапляють закриті й скасовані замовлення.']
        }[tab];
        NG.ui.mount(listEl, h('div', { class: 'empty' },
          h('div', { class: 'empty-title' }, err ? 'Не вдалося завантажити замовлення' : empty[0]),
          h('p', { class: 'muted' }, err ? 'Перевір інтернет і онови сторінку.' : empty[1])));
        return;
      }
      if (tab === 'current') {
        const g = { toSubmit: [], done: [], postponed: [] };
        list.forEach((o) => g[O().groupOf(o)].push(o));
        NG.ui.mount(listEl,
          group('До здачі', g.toSubmit.sort(O().byDeadline), now, 'за дедлайном'),
          group('Здано', g.done.sort(O().byDone), now, 'спершу неоплачені'),
          group('Відкладено', g.postponed.sort(O().byDeadline), now));
        return;
      }
      const sorted = list.slice().sort(tab === 'failed' ? O().byRecordDesc : O().byStatusAtDesc);
      NG.ui.mount(listEl, banner, h('div', { class: 'order-list', role: 'list' }, sorted.map((o) => row(o, { now, rx: rxOf() }))));
    }

    const head = h('header', { class: 'page-head page-head-row' },
      h('div', null, h('h1', { class: 'page-title' }, 'Замовлення'), subEl),
      NG.ui.button({ label: 'Замовлення', icon: 'plus', variant: 'primary', className: 'btn-add', onClick: () => NG.orderForm.open() }));
    NG.ui.mount(container, head, tabsEl, listEl);
    draw();

    const offO = NG.store.on('orders', draw);
    const offC = NG.store.on('clients', draw);
    const timer = setInterval(draw, 5 * 60 * 1000); // «горить» залежить від часу
    document.addEventListener('ng:daychange', draw);
    return () => { offO(); offC(); clearInterval(timer); document.removeEventListener('ng:daychange', draw); };
  }

  function render(container, route) {
    if (route.sub) return NG.orderCard.render(container, route.sub);
    return renderList(container, route);
  }

  NG.router.register('orders', { render });
  NG.ordersUi = { row, statusChip, hotChips, deadlineText, nextDeadlineText, payLine, updateNav };
})(window.NG);
