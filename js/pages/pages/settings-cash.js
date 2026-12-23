/* ==========================================================================
   js/pages/settings-cash.js — Налаштування → «Каса» (ТЗ 25.1):
   • Каса (15): стартовий ліміт резерву (5 000 грн), за скільки закритих
     місяців рахувати ліміт (3), пропорції звичайного (15.4) і економного
     (15.5) розподілу — Марку, Назіку, у чорний день; решта — на витрати;
   • Передоплата (16.9, 16.10): відсотки для проблемних клієнтів — наукові,
     курсові 2–3 курсу, бакалаврські й магістерські; «затримки чи конфлікт» і
     «не оплатив попередню роботу»; крок округлення (5 грн чи $).
   Обидва документи (settings/cash, settings/prepay) спільні для вас обох;
   кожна зміна — в історії (хто, що, коли). Нові відсотки — для нових
   закриттів і нових замовлень: закриті місяці й уже пораховане не змінюються.
   Поки стартового вмісту немає — кнопка «Завантажити стартовий вміст».
   Розрахунки — js/money/kasa.js (каса) і js/money/order.js (передоплата).
   Етап 3, крок 7 (новий файл).
   Правка за переглядом кроку 7: таблиця «Як виходить» — у .table-scroll, на
   телефоні «грн» один раз над нею (сторінка не ширшає).
   Оновлено: 10.12.2026 · Етап 3, крок 7 (правка за переглядом: таблиця на телефоні)
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const P = () => NG.price;
  const COL = 'settings';

  // ---------- Поля ----------
  // kind: pct — відсоток 0–100; money — гривні, більше за 0; months — ціле 1–24; step — ціле 1–1000
  const FIELDS = [
    { d: 'cash', f: 'reserveStart', kind: 'money', label: 'Стартовий ліміт резерву' },
    { d: 'cash', f: 'reserveMonths', kind: 'months', label: 'Ліміт — витрати каси за скільки закритих місяців' },
    { d: 'cash', f: 'normal.marko', kind: 'pct', label: 'Звичайний розподіл — Марку' },
    { d: 'cash', f: 'normal.nazik', kind: 'pct', label: 'Звичайний розподіл — Назіку' },
    { d: 'cash', f: 'normal.blackDay', kind: 'pct', label: 'Звичайний розподіл — у чорний день' },
    { d: 'cash', f: 'economy.marko', kind: 'pct', label: 'Економний розподіл — Марку' },
    { d: 'cash', f: 'economy.nazik', kind: 'pct', label: 'Економний розподіл — Назіку' },
    { d: 'cash', f: 'economy.blackDay', kind: 'pct', label: 'Економний розподіл — у чорний день' },
    { d: 'prepay', f: 'science.delays', kind: 'pct', label: 'Передоплата: наукова, затримки чи конфлікт' },
    { d: 'prepay', f: 'science.unpaid', kind: 'pct', label: 'Передоплата: наукова, не оплатив попередню роботу' },
    { d: 'prepay', f: 'course23.delays', kind: 'pct', label: 'Передоплата: курсова 2–3 курсу, затримки чи конфлікт' },
    { d: 'prepay', f: 'course23.unpaid', kind: 'pct', label: 'Передоплата: курсова 2–3 курсу, не оплатив попередню роботу' },
    { d: 'prepay', f: 'thesis.delays', kind: 'pct', label: 'Передоплата: бакалаврська, магістерська, затримки чи конфлікт' },
    { d: 'prepay', f: 'thesis.unpaid', kind: 'pct', label: 'Передоплата: бакалаврська, магістерська, не оплатив попередню роботу' },
    { d: 'prepay', f: 'roundTo', kind: 'step', label: 'Передоплата — округлення вгору до (грн чи $)' }
  ];
  const keyOf = (x) => x.d + ':' + x.f;
  const field = (k) => FIELDS.find((x) => keyOf(x) === k) || null;
  const fieldOf = (d, f) => FIELDS.find((x) => x.d === d && x.f === f) || { d, f, kind: 'pct', label: f };
  const MODES = [{ id: 'normal', label: 'Звичайний розподіл', note: 'резерв заповнений (15.4)' }, { id: 'economy', label: 'Економний розподіл', note: 'поки резерв нижчий за ліміт (15.5)' }];

  const show = (v) => (v == null ? '' : String(v).replace('.', ','));
  function parse(kind, text) {
    const t = String(text == null ? '' : text).trim().replace(/\s+/g, '').replace(',', '.');
    if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
    const n = Number(t);
    if (kind === 'pct') return n <= 100 ? n : null;
    if (kind === 'money') return n > 0 ? n : null;
    if (kind === 'months') return Number.isInteger(n) && n >= 1 && n <= 24 ? n : null;
    if (kind === 'step') return Number.isInteger(n) && n >= 1 && n <= 1000 ? n : null;
    return null;
  }
  const HINT = {
    pct: 'Відсоток від 0 до 100, напр., 20 або 12,5.',
    money: 'Сума в гривнях більше за 0, напр., 5000.',
    months: 'Ціле число місяців від 1 до 24, напр., 3.',
    step: 'Ціле число від 1, напр., 5.'
  };
  function fmt(kind, v) {
    if (v == null) return '—';
    if (kind === 'pct') return U.num(v) + '%';
    if (kind === 'money') return U.money(v, 'UAH');
    if (kind === 'months') return `${v} ${U.plural(v, ['місяць', 'місяці', 'місяців'])}`;
    return String(v);
  }
  /** Помилки розподілу: Марко + Назік + чорний день — від понад 0 до 100% (решта — на витрати). */
  function sumErrors(cash) {
    return MODES.map((m) => {
      const p = (cash || {})[m.id] || {};
      const s = Math.round(((Number(p.marko) || 0) + (Number(p.nazik) || 0) + (Number(p.blackDay) || 0)) * 100) / 100;
      return s > 0 && s <= 100 ? '' : `${m.label}: Марко, Назік і чорний день разом — від понад 0 до 100%, зараз ${U.num(s)}%.`;
    }).filter(Boolean);
  }

  // ---------- Збереження ----------
  /** Записати зміни: list — [{ d, f, to }]. → кількість змін. */
  function save(list) {
    let count = 0;
    ['cash', 'prepay'].forEach((d) => {
      const cur = P().doc(d);
      if (!cur) return;
      const items = list.filter((x) => x.d === d && P().get(cur, x.f) !== x.to);
      if (!items.length) return;
      const changes = {};
      items.forEach((x) => { changes[x.f] = x.to; });
      NG.store.update(COL, d, changes, NG.store.entry(d, items.map((x) => ({ f: x.f, from: P().get(cur, x.f) == null ? null : P().get(cur, x.f), to: x.to }))));
      count += items.length;
    });
    return count;
  }

  // ---------- Історія змін ----------
  function historyList(d) {
    const doc = P().doc(d);
    const list = ((doc && doc.history) || []).slice().reverse();
    if (!list.length) return h('p', { class: 'muted' }, 'Змін ще не було.');
    const who = (p) => (NG.dict.people[p] ? NG.dict.people[p].name : p === 'auto' ? 'CRM' : '');
    return h('ol', { class: 'price-history' }, list.map((e) => {
      let what;
      if (e.type === d) {
        what = [h('div', null, d === 'cash' ? 'Касу змінено:' : 'Передоплату змінено:'),
          h('ul', null, (e.changes || []).map((c) => { const x = fieldOf(d, c.f); return h('li', { dataset: { f: c.f } }, `${x.label}: ${fmt(x.kind, c.from)} → ${fmt(x.kind, c.to)}`); }))];
      } else if (e.type === 'create') what = h('div', null, 'Стартовий вміст завантажено.');
      else if (e.type === 'load') what = h('div', null, 'Доповнено зі стартового вмісту' + (e.file ? ` (файл «${e.file}»)` : '') + '.');
      else if (e.type === 'restore') what = h('div', null, 'Відновлено з копії' + (e.fromAt ? ` від ${U.dateTimeShort(e.fromAt)}` : '') + '.');
      else what = h('div', null, 'Зміна');
      return h('li', { class: 'price-history-item', dataset: { type: e.type } },
        h('div', { class: 'price-history-when muted' }, [U.dateTimeShort(e.at), who(e.by)].filter(Boolean).join(' · ')), what);
    }));
  }

  // ---------- Екран ----------
  function row(title, desc, control, key) {
    return h('div', { class: 'set-row', dataset: key ? { block: key } : null },
      h('div', { class: 'set-text' }, h('div', { class: 'set-title' }, title), desc ? h('div', { class: 'set-desc' }, desc) : null),
      h('div', { class: 'set-control' }, control));
  }

  function render() {
    const box = h('div', { class: 'set-list price-set cash-set' });
    const draft = new Map(); // 'cash:normal.marko' → введений текст (лише змінені)
    let saving = false;
    let previewBox = null;

    /** Значення документа d з урахуванням чернетки (лише правильні). */
    function next(d) {
      const m = JSON.parse(JSON.stringify(P().doc(d) || {}));
      draft.forEach((text, k) => { const x = field(k); if (x.d !== d) return; const v = parse(x.kind, text); if (v != null) NG.store.setPath(m, x.f, v); });
      return m;
    }
    function restText(mode) {
      const p = (next('cash') || {})[mode] || {};
      return U.num(100 - (Number(p.marko) || 0) - (Number(p.nazik) || 0) - (Number(p.blackDay) || 0)) + '%';
    }

    function input(d, f, short) {
      const x = fieldOf(d, f);
      const k = keyOf(x);
      const saved = P().get(P().doc(d), f);
      const val = draft.has(k) ? draft.get(k) : show(saved);
      const parsed = parse(x.kind, val);
      const changed = draft.has(k) && parsed !== saved;
      const bad = draft.has(k) && parsed == null;
      const inp = h('input', {
        class: 'input input-price input-sp input-cash-' + x.kind + (changed ? ' is-changed' : '') + (bad ? ' is-invalid' : ''), type: 'text',
        inputmode: 'decimal', autocomplete: 'off', name: 'c-' + d + '-' + f, value: val,
        'aria-label': x.label, 'aria-invalid': bad ? 'true' : 'false', title: HINT[x.kind], dataset: { d, f }
      });
      inp.addEventListener('input', () => {
        if (inp.value === show(saved)) draft.delete(k); else draft.set(k, inp.value);
        const p = parse(x.kind, inp.value);
        inp.classList.toggle('is-changed', draft.has(k) && p !== saved);
        inp.classList.toggle('is-invalid', draft.has(k) && p == null);
        inp.setAttribute('aria-invalid', draft.has(k) && p == null ? 'true' : 'false');
        box.querySelectorAll('[data-rest]').forEach((el) => { el.textContent = restText(el.dataset.rest); });
        bar();
        drawPreview();
      });
      return h('label', { class: 'price-field' }, h('span', { class: 'price-field-label' }, short), inp);
    }
    const grid = (d, items) => h('div', { class: 'price-fields' }, items.map(([f, short]) => input(d, f, short)));
    const modeGrid = (mode) => h('div', null,
      h('div', { class: 'split-set-sub' }, MODES.find((m) => m.id === mode).label + ' — ' + MODES.find((m) => m.id === mode).note),
      h('div', { class: 'price-fields' },
        input('cash', mode + '.marko', 'Марку, %'), input('cash', mode + '.nazik', 'Назіку, %'), input('cash', mode + '.blackDay', 'У чорний день, %'),
        h('div', { class: 'price-field cash-rest' }, h('span', { class: 'price-field-label' }, 'На витрати (решта)'), h('span', { class: 'mono cash-rest-val', dataset: { rest: mode } }, restText(mode)))));

    // Рядок збереження
    const barEl = h('div', { class: 'price-save', hidden: true, role: 'region', 'aria-label': 'Зберегти касу й передоплату' });
    function pending() {
      const out = [];
      const bad = [];
      draft.forEach((text, k) => {
        const x = field(k);
        const to = parse(x.kind, text);
        if (to == null) { bad.push(x); return; }
        const was = P().get(P().doc(x.d), x.f);
        if (to !== was) out.push({ d: x.d, f: x.f, to, was });
      });
      const errs = bad.length ? [] : sumErrors(next('cash'));
      return { list: out, bad, errs };
    }
    function bar() {
      const p = pending();
      barEl.hidden = !draft.size;
      if (!draft.size) { barEl.replaceChildren(); return; }
      NG.ui.mount(barEl,
        h('div', { class: 'price-save-text' },
          p.bad.length ? h('strong', { class: 'text-hot' }, `${p.bad[0].label}: ${HINT[p.bad[0].kind]} `) : null,
          p.errs.length ? h('strong', { class: 'text-hot sp-err' }, p.errs[0] + ' ') : null,
          'Нові значення — для наступних закриттів і нових замовлень; закриті місяці й уже порахована передоплата не змінюються.'),
        h('div', { class: 'price-save-actions' },
          NG.ui.button({ label: 'Скасувати зміни', size: 'sm', className: 'btn-price-reset', onClick: () => { draft.clear(); draw(true); } }),
          NG.ui.button({ label: 'Зберегти', variant: 'primary', size: 'sm', className: 'btn-price-save', disabled: !!p.bad.length || !!p.errs.length || !p.list.length || saving, onClick: doSave })));
    }

    async function doSave() {
      const p = pending();
      if (p.bad.length || p.errs.length || !p.list.length || saving) return;
      const ok = await NG.ui.confirm({
        title: 'Змінити налаштування каси?',
        text: 'Каса й передоплата спільні для вас обох. Нові значення — для наступних закриттів місяця й нових замовлень.',
        body: h('ul', { class: 'price-confirm' }, p.list.map((x) => { const f = fieldOf(x.d, x.f); return h('li', { dataset: { f: x.f } }, `${f.label}: ${fmt(f.kind, x.was)} → ${fmt(f.kind, x.to)}`); })),
        confirmText: 'Змінити', cancelText: 'Не зараз'
      });
      if (!ok) return;
      saving = true;
      const count = save(p.list.map((x) => ({ d: x.d, f: x.f, to: x.to })));
      draft.clear();
      saving = false;
      draw(true);
      if (count) NG.ui.toast(`Збережено (${count} ${U.plural(count, ['значення', 'значення', 'значень'])}).`, { type: 'success', duration: 5000 });
    }

    /** Як виходить: приклад 15.6 (у касу прийшло 1 200 грн) з тими відсотками, що в полях. */
    function drawPreview() {
      if (!previewBox) return;
      const cash = next('cash');
      if (sumErrors(cash).length) { NG.ui.mount(previewBox, h('p', { class: 'muted' }, 'Таблиця з’явиться, коли відсотки будуть правильні.')); return; }
      const I = 1200;
      const rows = [];
      // «1 500 грн» → «1 500» + <span class="cur"> грн</span>: на телефоні «грн» сховано (є над таблицею)
      const uah = (v, sign) => { const t = (sign || '') + U.money(v, 'UAH'); const i = t.lastIndexOf(' грн'); return i > 0 ? [t.slice(0, i), h('span', { class: 'cur' }, t.slice(i))] : t; };
      MODES.forEach((m) => [400, 800, 1500].forEach((E) => {
        const x = NG.kasa.distribute(I, E, cash[m.id], 1e9, 1e9);
        rows.push(h('tr', { dataset: { mode: m.id, e: String(E) } },
          h('td', null, m.id === 'normal' ? 'звичайний' : 'економний'), h('td', { class: 'num mono' }, uah(E)),
          ['marko', 'nazik', 'blackDay'].map((k) => h('td', { class: 'num mono' }, uah(x[k]))),
          h('td', { class: 'num mono' }, uah(Math.abs(x.reserve), x.reserve > 0 ? '+' : x.reserve < 0 ? '−' : ''))));
      }));
      NG.ui.mount(previewBox,
        h('p', { class: 'muted' }, 'Приклад 15.6: за місяць у касу прийшло 1 200 грн. У звичайному розподілі залишок понад ліміт резерву ще й переходить у чорний день (15.4).'),
        h('p', { class: 'muted cash-preview-cap' }, 'Суми — у гривнях.'),
        h('div', { class: 'table-scroll' }, h('table', { class: 'exp-table cash-preview' },
          h('thead', null, h('tr', null, ['Розподіл', 'Витрати', 'Марко', 'Назік', 'Чорний день', 'Резерв'].map((x, i) => h('th', { scope: 'col', class: i ? 'num' : '' }, x)))),
          h('tbody', null, rows))));
    }

    function content() {
      if (!P().ready() || (!NG.store.synced(COL) && !P().has('cash'))) {
        return h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую…'));
      }
      if (!P().doc('cash') || !P().doc('cash').normal || !P().doc('prepay')) return [NG.priceUi.emptyState('Налаштування каси й передоплати потрапляють у CRM із файлу стартового вмісту «' + NG.startContent.FILE + '» (папка NewGen-CRM → startovyi-vmist). Його можна завантажити з комп’ютера.')];
      previewBox = h('div', { class: 'cash-preview-box price-preview' });
      return [
        h('p', { class: 'rem-intro' }, 'Каса й передоплата спільні для вас обох. Наприкінці місяця CRM ділить касу за цими відсотками: звичайний розподіл — коли резерв заповнений, економний — поки ні (15.4, 15.5); решта — на витрати каси, залишок — у резерв.'),
        row('Резерв', 'Ліміт резерву = витрати каси за останні закриті місяці; поки їх менше — стартовий ліміт (15.3, Е3-36). Резерв один, у гривнях: долари — за курсом НБУ дня закриття (Е3-10).',
          grid('cash', [['reserveStart', 'Стартовий ліміт, грн'], ['reserveMonths', 'Ліміт за, місяців']]), 'reserve'),
        row('Розподіл каси', 'Скільки отримують Марко, Назік і чорний день. Якщо витрат більше, ніж «на витрати», — спершу покриваються вони, а залишок ділиться в тій самій пропорції.',
          h('div', null, modeGrid('normal'), modeGrid('economy')), 'modes'),
        row('Як виходить', null, previewBox, 'preview'),
        row('Передоплата', 'Лише від проблемних клієнтів (16.9): відсоток від повної суми замовлення разом із націнками й add-ons, округлення вгору (16.10).', h('div', null,
          h('div', { class: 'split-set-sub' }, 'Проблемний через затримки чи конфлікт'),
          grid('prepay', [['science.delays', 'Наукова, %'], ['course23.delays', 'Курсова 2–3 курсу, %'], ['thesis.delays', 'Бакалаврська, магістерська, %']]),
          h('div', { class: 'split-set-sub' }, 'Не оплатив попередню роботу'),
          grid('prepay', [['science.unpaid', 'Наукова, %'], ['course23.unpaid', 'Курсова 2–3 курсу, %'], ['thesis.unpaid', 'Бакалаврська, магістерська, %']]),
          h('div', { class: 'split-set-sub' }, 'Округлення'),
          grid('prepay', [['roundTo', 'Вгору до, грн чи $']])), 'prepay'),
        barEl,
        row('Історія змін: каса', null, historyList('cash'), 'history-cash'),
        row('Історія змін: передоплата', null, historyList('prepay'), 'history-prepay')
      ];
    }

    /** force — після власних дій; інакше, поки є незбережені зміни, не перемальовуємо. */
    function draw(force) {
      if (draft.size && force !== true) return;
      const act = box.contains(document.activeElement) && document.activeElement.name ? document.activeElement.name : null;
      NG.ui.mount(box, content());
      bar();
      drawPreview();
      if (act) { const el = box.querySelector(`[name="${act}"]`); if (el) el.focus(); }
    }
    draw(true);
    const off = NG.store.on(COL, () => draw());
    box._destroy = off;
    return box;
  }

  NG.cashSettings = { render, FIELDS, parse, fmt, sumErrors, save, historyList };
})(window.NG);
