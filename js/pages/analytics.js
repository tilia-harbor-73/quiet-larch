/* ==========================================================================
   js/pages/analytics.js — розділ «Аналітика» (#/analytics; ТЗ 18.1, 18.2,
   17.3, 1.10; завдання кроку 5 етапу 5, розділ 4): назва, вкладки, рядок
   періоду, адреса; спільні частини вкладок (NG.an) — секція, таблиця, клітинки
   з дефісом замість порожнього, перемикач «грн / $», кругова діаграма.
   Вкладки й адреси (період — у параметрах: ?p=m&d=2026-12 | p=s&d=2026-07-01 |
   p=y&d=2026):
   • «Дохід» — #/analytics (js/pages/analytics-income.js);
   • «Роботи» — #/analytics/roboty (js/pages/analytics-works.js);
   • «Клієнти» — #/analytics/kliienty (js/pages/analytics-clients.js);
   • «Гроші» — #/analytics/hroshi (js/pages/analytics-money.js);
   • «Звіт» — #/analytics/zvit (js/pages/analytics-report.js; 17.3, Е5-8).
   Невідома вкладка — «Дохід». Без періоду в адресі — поточний місяць, семестр
   чи рік того виду, який на цьому пристрої дивилися останнім (першого разу —
   місяць). Перемальовується, коли змінюються замовлення, клієнти, гроші,
   витрати чи налаштування, і на ng:daychange. У базу нічого не пише (26.9).
   Порожнє значення — дефіс «-» у таблицях і слова в показниках; довгого
   тире як заповнювача немає (завдання 2.4).
   Етап 5, крок 5 (новий файл).
   Оновлено: 21.12.2026 · Етап 5, крок 5
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const A = () => NG.analytics;
  const CURS = ['UAH', 'USD'];
  const has = (v) => Math.round(Number(v) * 100) !== 0;
  const SVG = 'http://www.w3.org/2000/svg';

  const TABS = [
    { id: '', key: 'income', label: 'Дохід', mod: () => NG.anIncome },
    { id: 'roboty', key: 'works', label: 'Роботи', mod: () => NG.anWorks },
    { id: 'kliienty', key: 'clients', label: 'Клієнти', mod: () => NG.anClients },
    { id: 'hroshi', key: 'money', label: 'Гроші', mod: () => NG.anMoney },
    { id: 'zvit', key: 'report', label: 'Звіт', mod: () => NG.anReport }
  ];

  // ---------- Спільне для вкладок ----------
  /** Секція з лінією під нею (як «Звіт» і «Фінанси»): назва, примітка, дія праворуч. */
  function section(title, note, body, opts) {
    const o = opts || {};
    return h('section', { class: 'fsec an-sec' + (o.className ? ' ' + o.className : ''), dataset: o.key ? { sec: o.key } : null },
      h('h2', { class: 'fsec-title' }, title, note ? h('span', { class: 'csec-note' }, note) : null, o.action || null), body);
  }
  /** Сума або дефіс «-» (порожнє в таблицях, 2.4). */
  const money = (v, cur) => (has(v) ? U.money(v, cur) : '-');
  /** Кількість або дефіс. */
  const count = (n) => (n ? String(n) : '-');
  /** Сума зі знаком: «+440 грн», «−300 грн». */
  const signed = (v, cur) => (!has(v) ? '-' : v > 0 ? '+' + U.money(v, cur) : '−' + U.money(-v, cur));
  /** Речення під таблицею. */
  const note = (text, cls) => h('p', { class: 'muted an-note' + (cls ? ' ' + cls : '') }, text);
  /**
   * Таблиця в .table-scroll: head — назви колонок (перша — без вирівнювання праворуч), rows —
   * [{ label, cells: [текст | вузол], cls, data, onClick }].
   */
  function table(head, rows, opts) {
    const o = opts || {};
    const tr = (r) => h('tr', {
      class: [r.cls || '', r.onClick ? 'is-link' : ''].join(' ').trim() || null, dataset: r.data || null,
      tabIndex: r.onClick ? 0 : null, onClick: r.onClick || null,
      onKeydown: r.onClick ? (e) => { if (e.key === 'Enter') r.onClick(); } : null
    }, h('th', { scope: 'row' }, r.label), r.cells.map((c, i) => h('td', { class: (o.left || []).includes(i) ? '' : 'num mono' }, c)));
    return h('div', { class: 'table-scroll an-scroll' + (o.wrap ? ' ' + o.wrap : '') },
      h('table', { class: 'exp-table an-table' + (o.cls ? ' ' + o.cls : '') },
        h('thead', null, h('tr', null, head.map((x, i) => h('th', { scope: 'col', class: i && !(o.left || []).includes(i - 1) ? 'num' : '' }, x)))),
        h('tbody', null, rows.map(tr))));
  }
  /** Перемикач «грн / $» графіків (один на всю «Аналітику», пам'ятається на пристрої). */
  function curSeg(draw) {
    const cur = A().chartCur();
    return h('div', { class: 'segmented an-cur-seg', role: 'radiogroup', 'aria-label': 'Валюта графіка' }, [['UAH', 'грн'], ['USD', '$']].map(([c, l]) => h('button', {
      type: 'button', role: 'radio', class: c === cur ? 'is-active' : '', 'aria-checked': c === cur ? 'true' : 'false', dataset: { value: c },
      onClick: () => { A().setChartCur(c); draw(); }
    }, l)));
  }

  // ---------- Кругова діаграма (2.4; як «Розподіл витрат» в особистій CRM Марка) ----------
  function svg(tag, attrs) {
    const el = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach((k) => el.setAttribute(k, attrs[k]));
    return el;
  }
  /** Кольори для частин: «Привів Марко» й «Привів Назік» — їхні; решта — палітра CRM без них, у сталому порядку. */
  function colorsFor(ids, people) {
    const cm = NG.look.colorOf('marko');
    const cn = NG.look.colorOf('nazik');
    const free = NG.dict.palette.map((c) => c.id).filter((id) => !people || (id !== cm && id !== cn));
    const out = {};
    let i = 0;
    ids.forEach((id) => {
      if (people && id === 'marko') out[id] = 'var(--c-marko)';
      else if (people && id === 'nazik') out[id] = 'var(--c-nazik)';
      else { out[id] = `var(--pal-${free[i % free.length]})`; i++; }
    });
    return out;
  }
  const pctText = (v) => v.toLocaleString('uk-UA', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
  /**
   * Кільце з частинами й список поруч (на телефоні — під кільцем). items — [{ id, label, value, text, color }];
   * center — { big, small }. Нульові частини не показуються; немає жодної — null.
   */
  function pie(items, center, opts) {
    const o = opts || {};
    const parts = items.filter((x) => x.value > 0).sort((a, b) => b.value - a.value);
    if (!parts.length) return null;
    const total = parts.reduce((a, x) => a + x.value, 0);
    const ring = svg('svg', { viewBox: '0 0 120 120', class: 'an-ring', 'aria-hidden': 'true', focusable: 'false' });
    // Кільце — частини як дуги (зовнішній радіус 58, внутрішній 40), між частинами — тонкий проміжок
    const R = 58;
    const r = 40;
    const pt = (rad, a) => `${(60 + rad * Math.sin(a)).toFixed(3)} ${(60 - rad * Math.cos(a)).toFixed(3)}`;
    const arc = (a0, a1) => {
      const big = a1 - a0 > Math.PI ? 1 : 0;
      return `M ${pt(R, a0)} A ${R} ${R} 0 ${big} 1 ${pt(R, a1)} L ${pt(r, a1)} A ${r} ${r} 0 ${big} 0 ${pt(r, a0)} Z`;
    };
    ring.appendChild(svg('path', { class: 'an-ring-track', d: `${arc(0, Math.PI)} ${arc(Math.PI, 2 * Math.PI)}` }));
    const gap = parts.length > 1 ? 0.025 : 0;
    let a = 0;
    parts.forEach((x) => {
      const len = x.value / total * 2 * Math.PI;
      const seg = svg('path', {
        class: 'an-ring-seg', 'data-id': x.id,
        d: parts.length === 1 ? `${arc(0, Math.PI)} ${arc(Math.PI, 2 * Math.PI)}` : arc(a + gap / 2, a + Math.max(gap / 2 + 0.002, len - gap / 2))
      });
      seg.style.fill = x.color;
      ring.appendChild(seg);
      a += len;
    });
    const long = String(center.big).length > 7;
    return h('div', { class: 'an-pie' + (o.cls ? ' ' + o.cls : ''), dataset: o.key ? { pie: o.key } : null },
      h('div', { class: 'an-ring-box' }, ring,
        h('div', { class: 'an-ring-center' }, h('strong', { class: 'an-ring-big' + (long ? ' is-long' : '') }, center.big), h('span', { class: 'an-ring-small' }, center.small))),
      h('ul', { class: 'an-pie-list' }, parts.map((x) => h('li', { class: 'an-pie-item', dataset: { id: x.id } },
        h('span', { class: 'an-dot', style: { background: x.color }, 'aria-hidden': 'true' }),
        h('span', { class: 'an-pie-name' }, x.label),
        h('span', { class: 'an-pie-val mono' }, x.text),
        h('span', { class: 'an-pie-pct mono' }, pctText(x.value / total * 100))))));
  }

  // ---------- Адреса й період ----------
  const href = (tabId, p) => '#/analytics' + (tabId ? '/' + tabId : '') + '?' + A().query(p);

  function periodRow(p, tab, extra) {
    const go = (q) => { location.hash = href(tab.id, q); };
    const kinds = h('div', { class: 'segmented an-kind', role: 'radiogroup', 'aria-label': 'Період' }, A().KINDS.map((k) => h('button', {
      type: 'button', role: 'radio', class: k.id === p.kind ? 'is-active' : '', 'aria-checked': k.id === p.kind ? 'true' : 'false', dataset: { kind: k.id },
      onClick: () => { if (k.id !== p.kind) go(A().switchKind(p, k.id)); }
    }, k.label)));
    const kind = A().KINDS.find((k) => k.id === p.kind);
    const nav = h('div', { class: 'an-nav' },
      h('button', { type: 'button', class: 'icon-btn an-prev', 'aria-label': 'Попередній період', onClick: () => go(A().shift(p, -1)) }, NG.icon('chevronLeft', { size: 'sm' })),
      h('span', { class: 'an-name' }, h('strong', { class: 'an-title' }, p.title), p.dates ? h('span', { class: 'muted an-dates mono' }, p.dates) : null),
      h('button', { type: 'button', class: 'icon-btn an-next', 'aria-label': 'Наступний період', disabled: !A().canNext(p), onClick: () => go(A().shift(p, 1)) }, NG.icon('chevronRight', { size: 'sm' })),
      !A().isCurrent(p) ? h('a', { class: 'link-btn an-this', href: href(tab.id, A().current(p.kind)) }, kind.this) : null);
    return h('div', { class: 'an-period' }, kinds, nav, extra ? h('div', { class: 'an-extra' }, extra) : null);
  }

  // ---------- Розділ ----------
  function render(container, route) {
    const tab = TABS.find((t) => t.id === (route.sub || '')) || TABS[0];
    const p = A().fromParams(route.params) || A().current(A().lastKind());
    A().rememberKind(p.kind);
    const ctx = {
      p, tab,
      /** Відкрити місяць m на цій самій вкладці. */
      openMonth: (m) => { location.hash = href(tab.id, A().make('m', m + '-01')); },
      draw: null
    };
    let alive = true;
    function draw() {
      // Курс НБУ «Звіту» може прийти вже після переходу на іншу сторінку — тоді нічого не малюємо
      if (!alive) return;
      const ready = NG.store.loaded('orders') && NG.store.loaded('money');
      const tabs = h('div', { class: 'tabs an-tabs', role: 'tablist', 'aria-label': 'Розділи аналітики' }, TABS.map((t) => h('a', {
        class: 'tab-link' + (t === tab ? ' is-active' : ''), href: href(t.id, p), role: 'tab', dataset: { tab: t.key }, 'aria-selected': t === tab ? 'true' : 'false'
      }, t.label)));
      let body;
      let extra = null;
      let empty = null;
      if (!ready) body = h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую…'));
      else {
        const R = A().calc(p);
        const mod = tab.mod();
        if (mod.extra) extra = mod.extra(R, ctx);
        empty = R.empty ? h('p', { class: 'an-empty' }, 'За цей період даних ще немає.') : null;
        body = mod.render(R, ctx);
      }
      NG.ui.mount(container, h('div', { class: 'finance analytics', dataset: { tab: tab.key, period: p.kind, q: p.kind + ':' + p.d } },
        h('header', { class: 'page-head' },
          h('h1', { class: 'page-title' }, 'Аналітика'),
          h('p', { class: 'page-sub' }, 'Як іде бізнес: дохід, роботи, клієнти й гроші за обраний період. Гривні й долари — окремо.')),
        tabs, periodRow(p, tab, extra), empty, h('div', { class: 'an-body' }, body)));
      // Активна вкладка — у полі зору (на телефоні смуга прокручується вбік)
      const a = tabs.querySelector('.is-active');
      if (a && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft = Math.max(0, a.offsetLeft - 16);
    }
    ctx.draw = draw;
    draw();
    const offs = ['orders', 'clients', 'money', 'expenses', 'settings'].map((n) => NG.store.on(n, draw));
    const onDay = () => draw();
    document.addEventListener('ng:daychange', onDay);
    document.addEventListener('ng:look', onDay);
    return () => { alive = false; offs.forEach((f) => f()); document.removeEventListener('ng:daychange', onDay); document.removeEventListener('ng:look', onDay); };
  }

  NG.router.register('analytics', { render });
  NG.an = { TABS, section, money, count, signed, note, table, curSeg, pie, colorsFor, pctText, href };
  NG.analyticsUi = { render };
})(window.NG);
