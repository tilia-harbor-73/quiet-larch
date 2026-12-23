/* ==========================================================================
   js/pages/finance.js — розділ «Фінанси» (#/finance, ТЗ 1.10, 16):
   • «Гаманці» (16.1): у Марка, у Назіка і спільна каса — гривні й долари
     окремо; у гаманці людини — чиї це гроші: його, партнера, для каси, не
     розподілено (як у прикладі 16.5: «У Марка 2 600 грн: 1 800 — його,
     500 — Назіка, 300 — для каси»);
   • «Хто кому винен» (16.5, 26.1 — балансом) з кнопкою «Передав»;
   • «Не розподілено» (16.3): отримані гроші замовлень, які ще не оплачені
     повністю (чи без поділу);
   • «Рух грошей»: оплати (хто взяв, курс), поділ після повної оплати (16.4,
     16.8), повернення клієнтам (14.6), «Передав», стартові залишки;
   • «Стартові залишки» (рішення Е3-2) і «Записати передачу».
   Етап 3, крок 6: вкладки «Готівка» (#/finance) і «Витрати» (#/finance/vytraty,
   js/pages/finance-expenses.js); у русі грошей — витрати (фільтр «Витрати»)
   і «на прямі витрати» в поділі (14.6, 16.4).
   Етап 3, крок 7: вкладка «Каса» (#/finance/kasa, js/pages/finance-kasa.js);
   у гаманці каси — з них каса, резерв і чорний день (рішення Е3-35); у русі
   грошей — закриття місяця й обмін валют (16.7, 15.4).
   Правка за переглядом кроку 7: звіт за місяць (17.3) — окрема вкладка «Звіт»
   (#/finance/zvit, js/pages/finance-expenses.js), у «Витратах» — лише список.
   Етап 5, крок 5: «Звіт» переїхав в «Аналітику» (Е5-8) — вкладки «Готівка»,
   «Каса», «Витрати»; стара адреса #/finance/zvit[?m=РРРР-ММ] одразу відкриває
   «Аналітика» → «Звіт» за цей місяць (replaceState).
   Етап 3, крок 5 (новий файл).
   Оновлено: 21.12.2026 · Етап 5, крок 5
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const O = () => NG.orders;
  const W = () => NG.work;
  const WL = () => NG.wallets;
  const FF = () => NG.financeForms;
  const PAGE = 50;
  const KIND_LABEL = { start: 'Стартові залишки', pay: 'Оплата', split: 'Поділ після оплати', refund: 'Повернення клієнту', expense: 'Витрата', exchange: 'Обмін валют', close: 'Закриття місяця', transfer: 'Передав' };
  const FILTERS = [
    { id: 'all', label: 'Усе' }, { id: 'pay', label: 'Оплати' }, { id: 'split', label: 'Поділ' },
    { id: 'transfer', label: 'Передав' }, { id: 'refund', label: 'Повернення' }, { id: 'expense', label: 'Витрати' }, { id: 'close', label: 'Каса' }
  ];
  const TABS = [{ id: '', label: 'Готівка' }, { id: 'kasa', label: 'Каса' }, { id: 'vytraty', label: 'Витрати' }];
  /** Вкладки розділу «Фінанси» (1.10): «Готівка», «Каса», «Витрати» («Звіт» — в «Аналітиці», Е5-8). */
  function tabsEl(cur) {
    return h('div', { class: 'tabs fin-tabs', role: 'tablist', 'aria-label': 'Розділи фінансів' }, TABS.map((t) => h('a', {
      class: 'tab-link' + (t.id === cur ? ' is-active' : ''), href: '#/finance' + (t.id ? '/' + t.id : ''), role: 'tab', 'aria-selected': t.id === cur ? 'true' : 'false', dataset: { tab: t.id || 'cash' }
    }, t.label)));
  }
  const dat = (p) => (p === 'marko' ? 'Марку' : p === 'nazik' ? 'Назіку' : 'касі');
  const who = (p) => (p === 'kasa' ? 'каса' : (NG.dict.people[p] || {}).name || '');
  const whoGen = (p) => (p === 'marko' ? 'Марка' : p === 'nazik' ? 'Назіка' : 'каси');
  const mm = (v, cur) => (v < 0 ? '−' + U.money(-v, cur) : U.money(v, cur));
  const has = (v) => Math.round(Number(v) * 100) !== 0;
  let filter = 'all';
  let shown = PAGE;

  function section(title, body, opts) {
    const o = opts || {};
    return h('section', { class: 'fsec' + (o.className ? ' ' + o.className : '') },
      h('h2', { class: 'fsec-title' }, title, o.note ? h('span', { class: 'csec-note' }, o.note) : null, o.action || null), body);
  }

  // ---------- Гаманці (16.1) ----------
  function personCard(p, s) {
    const lines = (cur) => {
      const x = s[cur][p];
      const rows = [
        ['його', x.own, 'own'],
        [whoGen(NG.dict.people[p].partner), x.partner, 'partner'],
        [x.kasa >= 0 ? 'для каси' : 'каса винна йому', Math.abs(x.kasa), 'kasa'],
        ['не розподілено', x.free, 'free']
      ].filter((r) => r[2] === 'own' || has(r[1]));
      return h('div', { class: 'wallet-cur', dataset: { cur } },
        h('div', { class: 'wallet-total mono' }, mm(x.total, cur)),
        has(x.total) || rows.length > 1 ? h('div', { class: 'wallet-lines' }, rows.map((r) => h('div', { class: 'wallet-line', dataset: { k: r[2] } }, h('span', { class: 'muted' }, r[0]), h('span', { class: 'mono' }, mm(r[1], cur))))) : null);
    };
    return h('article', { class: 'wallet', dataset: { who: p } },
      h('header', { class: 'wallet-head' }, NG.ui.avatar(p, { size: 'sm' }), h('span', null, 'У ' + whoGen(p))),
      h('div', { class: 'wallet-curs' }, lines('UAH'), lines('USD')));
  }
  function kasaCard(s) {
    const st = WL().startDoc();
    const cur = (c) => {
      const x = s[c].kasa;
      return h('div', { class: 'wallet-cur', dataset: { cur: c } },
        h('div', { class: 'wallet-total mono' }, mm(x.total, c)),
        has(x.toCome) ? h('div', { class: 'wallet-lines' }, h('div', { class: 'wallet-line', dataset: { k: 'toCome' } },
          h('span', { class: 'muted' }, x.toCome > 0 ? 'ще мають передати в касу' : 'каса має віддати'), h('span', { class: 'mono' }, mm(Math.abs(x.toCome), c)))) : null);
    };
    // З них: каса, резерв, чорний день (рішення Е3-35; js/money/kasa.js)
    const p = NG.kasa && NG.kasa.ready() ? NG.kasa.pots() : null;
    const two = (x) => ['UAH', 'USD'].filter((c) => has(x[c])).map((c) => mm(x[c], c)).join(', ') || '0';
    return h('article', { class: 'wallet wallet-kasa', dataset: { who: 'kasa' } },
      h('header', { class: 'wallet-head' }, NG.icon('wallet', { size: 'sm' }), h('span', null, 'Спільна каса')),
      h('div', { class: 'wallet-curs' }, cur('UAH'), cur('USD')),
      p || st ? h('a', { class: 'wallet-note muted', href: '#/finance/kasa' }, p
        ? `Каса ${two(p.kasa)} · резерв ${two(p.reserve)} · чорний день ${two(p.blackDay)} →`
        : `Резерв ${two(st.reserve || {})} · чорний день ${two(st.blackDay || {})} →`) : null);
  }

  // ---------- Хто кому винен (16.5) ----------
  function debtsBlock(s) {
    if (!s.debts.length) return h('p', { class: 'muted fin-empty' }, 'Усі розрахунки закрито: ніхто нікому нічого не винен.');
    return h('div', { class: 'debts', role: 'list' }, s.debts.map((d) => h('div', { class: 'debt', role: 'listitem', dataset: { from: d.from, to: d.to, cur: d.cur } },
      h('span', { class: 'debt-who' }, d.from === 'kasa' ? NG.icon('wallet', { size: 'sm' }) : NG.ui.avatar(d.from, { size: 'sm' }),
        h('span', null, `${who(d.from)[0].toUpperCase() + who(d.from).slice(1)} → ${FF().toName(d.to)}`)),
      h('strong', { class: 'mono debt-sum' }, U.money(d.amount, d.cur)),
      NG.ui.button({ label: 'Передав', size: 'sm', variant: 'primary', className: 'btn-transfer', onClick: () => FF().openTransfer(d) }))));
  }

  // ---------- Не розподілено (16.3) ----------
  function freeBlock() {
    const list = WL().undistributed();
    if (!list.length) return h('p', { class: 'muted fin-empty' }, 'Немає: усі отримані гроші поділено.');
    return h('div', { class: 'free-list', role: 'list' }, list.map((x) => {
      const part = x.k === 'theory' ? ' · теорія' : x.k === 'empirics' ? ' · емпірика' : '';
      const why = x.reason === 'nosplit' ? 'поділу немає — вкажи його в замовленні'
        : x.left != null && x.left > 0 ? `чекаємо повної оплати: ще ${U.money(x.left, x.order.currency)}` : 'постав статус оплати «оплачено», щоб поділити';
      return h('a', { class: 'free-row', role: 'listitem', href: '#/orders/' + x.order.id, dataset: { id: x.order.id } },
        h('span', { class: 'free-main' }, h('span', { class: 'free-title' }, O().title(x.order) + part), h('span', { class: 'muted' }, why)),
        h('span', { class: 'free-sum' }, NG.ui.avatar(x.holder, { size: 'sm', title: 'Гроші в ' + whoGen(x.holder) }), h('span', { class: 'mono' }, U.money(x.amount, x.cur)),
          x.prepay ? h('span', { class: 'tag-prepay' }, 'передоплата') : null));
    }));
  }

  // ---------- Рух грошей ----------
  function orderLink(m) {
    const o = m.orderId ? NG.store.get('orders', m.orderId) : null;
    if (!o) return null;
    const part = m.k === 'theory' ? ' · теорія' : m.k === 'empirics' ? ' · емпірика' : '';
    return h('a', { href: '#/orders/' + o.id, class: 'move-order' }, O().title(o) + part);
  }
  function moveText(m) {
    if (m.kind === 'start') {
      const st = m.doc;
      const c = (o) => ['UAH', 'USD'].filter((k) => Number((o || {})[k])).map((k) => U.money(Number(o[k]), k)).join(', ') || '0';
      return `Марко ${c(st.cash && st.cash.marko)}, Назік ${c(st.cash && st.cash.nazik)}, каса ${c(st.kasa)}`;
    }
    if (m.kind === 'pay') {
      const rate = m.rate ? ` (= ${U.money(m.eq, m.ocur)}, курс ${NG.rates.text(m.rate)})` : '';
      return [orderLink(m), ` — ${U.money(m.amount, m.cur)}${rate}, гроші взяв ${who(m.holder)}${m.prepay ? ' · передоплата' : ''}`];
    }
    if (m.kind === 'split') {
      const a = m.alloc;
      const parts = ['marko', 'nazik', 'cash'].filter((k) => has(a[k])).map((k) => `${k === 'cash' ? 'каса' : who(k)} ${mm(a[k], m.cur)}`).join(', ');
      const back = m.back ? ['marko', 'nazik', 'kasa'].filter((k) => has(m.back[k])).map((k) => `${dat(k)} ${U.money(m.back[k], m.cur)}`).join(', ') : '';
      return [orderLink(m), ` — з ${U.money(m.amount, m.cur)} у ${whoGen(m.holder)}: ${parts}${back ? ' · на прямі витрати: ' + back : ''}`];
    }
    if (m.kind === 'expense') {
      const X = NG.expenses;
      const lead = `${X.catLabel(m.cat)}${m.note ? ' — ' + m.note : ''}: ${U.money(m.amount, m.cur)}, заплатив ${who(m.holder)} (${m.src === 'order' ? 'повернеться з оплати замовлення' : 'з каси'})`;
      return m.orderId ? [lead, ' · ', orderLink(m)] : lead;
    }
    if (m.kind === 'refund') return [orderLink(m), ` — ${U.money(m.amount, m.cur)} ${m.why === 'error' ? '(помилка виконавця, 14.6)' : '(скасування)'}, віддав: ${who(m.from)}${m.note ? ' · ' + m.note : ''}`];
    if (m.kind === 'transfer') return `${who(m.from)[0].toUpperCase() + who(m.from).slice(1)} → ${FF().toName(m.to)}: ${U.money(m.amount, m.cur)}${m.note ? ' · ' + m.note : ''}`;
    if (m.kind === 'exchange') { const x = m.doc; return `${U.cap(NG.kasa.potLabel(x.pot))}: ${U.money(x.amount, x.from)} → ${U.money(x.toAmount, x.to)} (курс ${NG.rates.text(x.rate)})`; }
    if (m.kind === 'close') {
      const cl = m.doc;
      const v = (p) => ['UAH', 'USD'].filter((c) => has(((cl.cur || {})[c] || {})[p])).map((c) => U.money(cl.cur[c][p], c)).join(', ') || '0';
      return h('a', { href: '#/finance/kasa', class: 'move-order' }, `${U.cap(NG.kasa.monthWord(cl.month, true))}, ${NG.kasa.modeLabel(cl.mode)} розподіл: Марко бере ${v('marko')}, Назік — ${v('nazik')} (каса винна їм, поки не взяли)`);
    }
    return '';
  }
  async function undo(m) {
    const ok = await NG.ui.confirm({ title: 'Скасувати «Передав»?', danger: true, confirmText: 'Скасувати запис', text: `${moveText(m)} (${U.dateShort(m.date)}). Борг повернеться; запис лишиться в історії бази.` });
    if (ok) WL().undoTransfer(m.doc);
  }
  function movesBlock(draw) {
    const all = WL().moves().slice().reverse().filter((m) => filter === 'all' || m.kind === filter || (filter === 'pay' && m.kind === 'start') || (filter === 'close' && m.kind === 'exchange'));
    const list = all.slice(0, shown);
    const seg = h('div', { class: 'segmented move-filter', role: 'radiogroup', 'aria-label': 'Що показати' }, FILTERS.map((f) => h('button', {
      type: 'button', role: 'radio', class: f.id === filter ? 'is-active' : '', dataset: { value: f.id }, 'aria-checked': f.id === filter ? 'true' : 'false',
      onClick: () => { filter = f.id; shown = PAGE; draw(); }
    }, f.label)));
    let month = '';
    const rows = [];
    list.forEach((m) => {
      const mo = String(m.date || '').slice(0, 7);
      if (mo !== month) { month = mo; rows.push(h('div', { class: 'move-month' }, mo ? U.cap(new Date(mo + '-15T12:00:00Z').toLocaleDateString('uk-UA', { month: 'long', year: 'numeric', timeZone: 'UTC' })) : 'Без дати')); }
      rows.push(h('div', { class: 'move', dataset: { kind: m.kind } },
        h('span', { class: 'move-date mono' }, U.dateShort(m.date)),
        h('span', { class: 'move-kind' }, KIND_LABEL[m.kind]),
        h('span', { class: 'move-text' }, moveText(m)),
        m.kind === 'transfer' ? h('button', { type: 'button', class: 'tag-x', title: 'Скасувати запис «Передав»', 'aria-label': 'Скасувати запис «Передав»', onClick: () => undo(m) }, NG.icon('x', { size: 'sm' })) : null));
    });
    return h('div', null, seg,
      rows.length ? h('div', { class: 'moves' }, rows) : h('p', { class: 'muted fin-empty' }, 'Ще нічого немає.'),
      all.length > shown ? NG.ui.button({ label: `Показати ще (${all.length - shown})`, size: 'sm', className: 'btn-quiet', onClick: () => { shown += PAGE; draw(); } }) : null);
  }

  // ---------- Сторінка ----------
  function render(container, route) {
    if (route && route.sub === 'vytraty') return NG.expensesUi.render(container, route, tabsEl('vytraty'));
    if (route && route.sub === 'zvit') {
      // Стара адреса «Звіту» (Е5-8): одразу «Аналітика» → «Звіт» за цей місяць, без запису в історії браузера
      const m = /^\d{4}-\d{2}$/.test((route.params || {}).m || '') ? route.params.m : NG.expenses.thisMonth();
      history.replaceState(null, '', '#/analytics/zvit?p=m&d=' + m);
      Promise.resolve().then(() => NG.router.rerender());
      return null;
    }
    if (route && route.sub === 'kasa') return NG.kasaUi.render(container, route, tabsEl('kasa'));
    function draw() {
      const ready = NG.store.loaded('orders') && NG.store.loaded(WL().COL);
      const s = WL().summary();
      const st = WL().startDoc();
      NG.ui.mount(container, h('div', { class: 'finance' },
        h('header', { class: 'page-head finance-head' },
          h('div', null, h('h1', { class: 'page-title' }, 'Фінанси'), h('p', { class: 'page-sub' }, 'Готівка й розрахунки: у кого які гроші і хто кому винен. Гривні й долари — окремо.')),
          h('div', { class: 'finance-actions' },
            NG.ui.button({ label: 'Записати передачу', icon: 'arrow', className: 'btn-quiet btn-new-transfer', onClick: () => FF().openTransfer() }),
            NG.ui.button({ label: 'Стартові залишки', icon: 'pencil', className: 'btn-start', onClick: () => FF().openStart() }))),
        tabsEl(''),
        !st && ready ? h('div', { class: 'callout callout-start' }, NG.icon('info', { size: 'sm' }),
          h('span', { class: 'callout-text' }, 'Стартові залишки ще не внесено: один раз впиши, скільки готівки зараз у кожного й чия вона, у касі, резерві й чорному дні, і хто кому винен.'),
          h('span', { class: 'callout-actions' }, NG.ui.button({ label: 'Внести', size: 'sm', variant: 'primary', onClick: () => FF().openStart() }))) : null,
        section('Гаманці', h('div', { class: 'wallets' }, personCard('marko', s), personCard('nazik', s), kasaCard(s)), { note: '16.1' }),
        section('Хто кому винен', debtsBlock(s), { note: 'балансом, 16.5, 26.1', className: 'fsec-debts' }),
        section('Не розподілено', freeBlock(), { note: 'поділ — після повної оплати, 16.3', className: 'fsec-free' }),
        section('Рух грошей', movesBlock(draw), { className: 'fsec-moves' })));
    }
    draw();
    const offs = ['orders', 'clients', WL().COL, 'settings', 'expenses'].map((n) => NG.store.on(n, draw));
    return () => offs.forEach((f) => f());
  }

  NG.router.register('finance', { render });
  NG.financeUi = { render, tabsEl };
})(window.NG);
