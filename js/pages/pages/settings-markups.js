/* ==========================================================================
   js/pages/settings-markups.js — Налаштування → «Націнки» (ТЗ 25.1, 13.2,
   13.2а, 13.4, 13.5–13.11): періоди запису й «Здача до» кожної роботи
   (початки періодів, кінець дуже екстреного — він же день, з якого
   починається ранній запис на наступний рік), відсотки періодів і множник
   дуже екстреного, варіанти строку з націнками, мінімальний строк, строк в
   екстрений період, строк на тему й методичку (ранній тариф), округлення.
   Націнки спільні для обох (документ settings/markups); кожна зміна — в
   історії документа (хто, що, коли). Зміни діють одразу: період запису,
   ранній тариф і доступні строки CRM рахує за новими значеннями.
   Поки стартового вмісту немає — кнопка «Завантажити стартовий вміст».
   Розрахунки — js/price/period.js; перегляд — розділ «Прайс».
   Етап 3, крок 2 (новий файл).
   Оновлено: 07.12.2026 · Етап 3, крок 2
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const P = () => NG.price;
  const PD = () => NG.period;
  const COL = 'settings';
  const DOC = 'markups';

  // ---------- Поля ----------
  // kind: md — день і місяць; pct — відсоток; mult — множник; months — місяці (можна 4,5); days, usd — ціле число
  const PERIOD_COLS = [
    { k: 'due', label: 'Здача до' },
    { k: 'periods.early', label: 'Ранній з' },
    { k: 'periods.late', label: 'Запізнілий з' },
    { k: 'periods.later', label: 'Пізній з' },
    { k: 'periods.extreme', label: 'Екстрений з' },
    { k: 'periods.very', label: 'Дуже екстрений з' },
    { k: 'veryEnd', label: 'Дуже екстрений до' }
  ];
  function fields() {
    const out = [];
    P().WORKS.forEach((w) => PERIOD_COLS.forEach((c) => out.push({ f: `works.${w.id}.${c.k}`, kind: 'md', label: `${U.cap(w.label)} — ${c.label.toLowerCase()}` })));
    P().PERIODS.forEach((p) => out.push(p.id === 'very'
      ? { f: 'periods.very.mult', kind: 'mult', label: 'Дуже екстрений період — множник ціни' }
      : { f: `periods.${p.id}.pct`, kind: 'pct', label: `${U.cap(p.label)} період — націнка` }));
    out.push(
      { f: 'terms.deadline.pct', kind: 'pct', label: 'Строк «до звичайного дедлайну» — націнка' },
      { f: 'terms.season.pct', kind: 'pct', label: 'Строк «за сезон» — націнка' },
      { f: 'terms.season.months', kind: 'months', label: 'Сезон — місяців' },
      { f: 'terms.season.monthsMaster', kind: 'months', label: 'Сезон магістерської — місяців' },
      { f: 'terms.month.pct', kind: 'pct', label: 'Строк «за місяць» — націнка' },
      { f: 'terms.month.months', kind: 'months', label: 'Строк «за місяць» — місяців' },
      { f: 'terms.weeks2.pct', kind: 'pct', label: 'Строк «за 2 тижні» — націнка' },
      { f: 'terms.weeks2.days', kind: 'days', label: 'Строк «за 2 тижні» — днів' },
      { f: 'minDays', kind: 'days', label: 'Мінімальний строк кожної частини — днів' },
      { f: 'extremeDays', kind: 'days', label: 'Строк в екстрений і дуже екстрений період — днів' },
      { f: 'earlyDays', kind: 'days', label: 'Ранній тариф: тема й методичка — за скільки днів' },
      { f: 'roundUsd', kind: 'usd', label: 'Округлення ціни вгору — до USD' });
    return out;
  }
  const field = (f) => fields().find((x) => x.f === f) || { f, kind: 'pct', label: f };

  /** Значення → текст у полі. */
  function show(kind, v) {
    if (v == null) return '';
    if (kind === 'md') return P().mdShort(v);
    return String(v).replace('.', ',');
  }
  /** Текст поля → значення або null (неправильно). */
  function parse(kind, text) {
    const t = String(text == null ? '' : text).trim().replace(/\s+/g, '').replace(',', '.');
    if (kind === 'md') {
      const m = /^(\d{1,2})[./](\d{1,2})$/.exec(t);
      if (!m) return null;
      const d = Number(m[1]);
      const mo = Number(m[2]);
      if (mo < 1 || mo > 12 || d < 1) return null;
      const last = new Date(Date.UTC(2027, mo, 0)).getUTCDate(); // у лютому — до 28 (рік без 29 лютого)
      if (d > last) return null;
      return `${U.pad(mo)}-${U.pad(d)}`;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
    const n = Number(t);
    if (kind === 'pct') return n <= 1000 ? n : null;
    if (kind === 'mult') return n > 0 && n <= 10 ? n : null;
    if (kind === 'months') return n > 0 && n <= 24 && Number.isInteger(n * 2) ? n : null;
    if (kind === 'days') return Number.isInteger(n) && n > 0 && n <= 365 ? n : null;
    if (kind === 'usd') return Number.isInteger(n) && n > 0 && n <= 1000 ? n : null;
    return null;
  }
  const HINT = {
    md: 'День і місяць, напр., 1.06 (у лютому — до 28).',
    pct: 'Відсоток — число від 0, напр., 10 або 12,5.',
    mult: 'Множник — число більше нуля, напр., 2.',
    months: 'Місяці — ціле число або з половиною, напр., 3 чи 4,5.',
    days: 'Днів — ціле число більше нуля, напр., 14.',
    usd: 'Ціле число доларів, напр., 5.'
  };
  /** Як показати значення в історії й підтвердженні. */
  function fmt(kind, v) {
    if (v == null) return '—';
    if (kind === 'md') return P().mdShort(v);
    if (kind === 'pct') return U.num(v) + '%';
    if (kind === 'mult') return '× ' + U.num(v);
    if (kind === 'months') return P().monthsText(v);
    if (kind === 'days') return `${v} ${U.plural(v, ['день', 'дні', 'днів'])}`;
    if (kind === 'usd') return v + ' USD';
    return String(v);
  }

  // ---------- Перевірка періодів (13.2): по черзі, разом не більше року ----------
  /** Помилка для роботи з новими значеннями або ''. */
  function workError(m, id) {
    const w = m.works[id];
    const c = PD().cycle(id, `2027-${w.due}`, m);
    const s = c.starts;
    const chain = [s.early, s.late, s.later, s.extreme, s.very].filter(Boolean);
    const ok = chain.every((d, i) => i === 0 || d > chain[i - 1]) && s.very <= c.end && chain[0] > c.prev && c.due >= c.from && c.due <= c.end && U.daysBetween(c.from, c.end) < 366;
    if (ok) return '';
    const label = (P().WORKS.find((x) => x.id === id) || {}).label || id;
    return `${U.cap(label)}: періоди мають іти по черзі (ранній → запізнілий → пізній → екстрений → дуже екстрений) і разом займати не більше року; «Здача до» — у межах цих періодів.`;
  }

  // ---------- Збереження ----------
  /** Записати зміни: list — [{ f, to }]. → кількість змін. */
  function save(list) {
    const cur = PD().markups();
    if (!cur) return 0;
    const items = list.filter((x) => P().get(cur, x.f) !== x.to);
    if (!items.length) return 0;
    const changes = {};
    items.forEach((x) => { changes[x.f] = x.to; });
    NG.store.update(COL, DOC, changes, NG.store.entry('markups', items.map((x) => ({ f: x.f, from: P().get(cur, x.f) == null ? null : P().get(cur, x.f), to: x.to }))));
    return items.length;
  }

  // ---------- Історія змін ----------
  function historyList() {
    const d = P().doc(DOC);
    const list = ((d && d.history) || []).slice().reverse();
    if (!list.length) return h('p', { class: 'muted' }, 'Змін ще не було.');
    const who = (p) => (NG.dict.people[p] ? NG.dict.people[p].name : p === 'auto' ? 'CRM' : '');
    return h('ol', { class: 'price-history' }, list.map((e) => {
      let what;
      if (e.type === 'markups') {
        what = [h('div', null, 'Націнки змінено:'),
          h('ul', null, (e.changes || []).map((c) => { const x = field(c.f); return h('li', { dataset: { f: c.f } }, `${x.label}: ${fmt(x.kind, c.from)} → ${fmt(x.kind, c.to)}`); }))];
      } else if (e.type === 'create') what = h('div', null, 'Стартовий вміст завантажено.');
      else if (e.type === 'load') what = h('div', null, 'Доповнено зі стартового вмісту' + (e.file ? ` (файл «${e.file}»)` : '') + '.');
      else if (e.type === 'restore') what = h('div', null, 'Відновлено з копії' + (e.fromAt ? ` від ${U.dateTimeShort(e.fromAt)}` : '') + '.');
      else what = h('div', null, 'Зміна');
      return h('li', { class: 'price-history-item', dataset: { type: e.type } },
        h('div', { class: 'price-history-when muted' }, [U.dateTimeShort(e.at), who(e.by)].filter(Boolean).join(' · ')), what);
    }));
  }

  // ---------- Екран ----------
  function row(title, desc, control, key, wide) {
    return h('div', { class: 'set-row' + (wide ? ' set-row-wide' : ''), dataset: key ? { block: key } : null },
      h('div', { class: 'set-text' }, h('div', { class: 'set-title' }, title), desc ? h('div', { class: 'set-desc' }, desc) : null),
      h('div', { class: 'set-control' }, control));
  }

  function render() {
    const box = h('div', { class: 'set-list price-set markups-set' });
    const draft = new Map(); // поле → введений текст (лише змінені)
    let saving = false;

    function input(f, aria) {
      const x = field(f);
      const saved = P().get(PD().markups(), f);
      const val = draft.has(f) ? draft.get(f) : show(x.kind, saved);
      const parsed = parse(x.kind, val);
      const changed = draft.has(f) && parsed !== saved;
      const bad = draft.has(f) && parsed == null;
      const inp = h('input', {
        class: 'input input-price input-mk input-mk-' + x.kind + (changed ? ' is-changed' : '') + (bad ? ' is-invalid' : ''), type: 'text',
        inputmode: x.kind === 'md' ? 'decimal' : 'decimal', autocomplete: 'off', name: 'm-' + f, value: val,
        'aria-label': aria || x.label, 'aria-invalid': bad ? 'true' : 'false', title: HINT[x.kind], dataset: { f }
      });
      inp.addEventListener('input', () => {
        if (inp.value === show(x.kind, saved)) draft.delete(f); else draft.set(f, inp.value);
        const p = parse(x.kind, inp.value);
        inp.classList.toggle('is-changed', draft.has(f) && p !== saved);
        inp.classList.toggle('is-invalid', draft.has(f) && p == null);
        inp.setAttribute('aria-invalid', draft.has(f) && p == null ? 'true' : 'false');
        bar();
      });
      return inp;
    }

    // Рядок збереження
    const barEl = h('div', { class: 'price-save', hidden: true, role: 'region', 'aria-label': 'Зберегти націнки' });
    function pending() {
      const m = PD().markups();
      const out = [];
      const bad = [];
      draft.forEach((text, f) => {
        const x = field(f);
        const to = parse(x.kind, text);
        if (to == null) { bad.push(x); return; }
        if (to !== P().get(m, f)) out.push({ f, to, was: P().get(m, f) });
      });
      // Перевірка періодів із новими значеннями
      const next = JSON.parse(JSON.stringify(m));
      out.forEach((x) => NG.store.setPath(next, x.f, x.to));
      const errs = bad.length ? [] : P().WORKS.map((w) => workError(next, w.id)).filter(Boolean);
      return { list: out, bad, errs };
    }
    function bar() {
      const p = pending();
      barEl.hidden = !draft.size;
      if (!draft.size) { barEl.replaceChildren(); return; }
      NG.ui.mount(barEl,
        h('div', { class: 'price-save-text' },
          p.bad.length ? h('strong', { class: 'text-hot' }, `${p.bad[0].label}: ${HINT[p.bad[0].kind]} `) : null,
          p.errs.length ? h('strong', { class: 'text-hot mk-err' }, p.errs[0] + ' ') : null,
          'Зміни діють одразу: період запису, ранній тариф і доступні строки CRM рахуватиме за новими значеннями.'),
        h('div', { class: 'price-save-actions' },
          NG.ui.button({ label: 'Скасувати зміни', size: 'sm', className: 'btn-price-reset', onClick: () => { draft.clear(); draw(true); } }),
          NG.ui.button({ label: 'Зберегти', variant: 'primary', size: 'sm', className: 'btn-price-save', disabled: !!p.bad.length || !!p.errs.length || !p.list.length || saving, onClick: doSave })));
    }

    async function doSave() {
      const p = pending();
      if (p.bad.length || p.errs.length || !p.list.length || saving) return;
      const ok = await NG.ui.confirm({
        title: 'Змінити націнки?',
        text: 'Націнки спільні для вас обох. Період запису, ранній тариф і доступні строки CRM рахуватиме за новими значеннями.',
        body: h('ul', { class: 'price-confirm' }, p.list.map((x) => { const f = field(x.f); return h('li', { dataset: { f: x.f } }, `${f.label}: ${fmt(f.kind, x.was)} → ${fmt(f.kind, x.to)}`); })),
        confirmText: 'Змінити націнки', cancelText: 'Не зараз'
      });
      if (!ok) return;
      saving = true;
      const count = save(p.list.map((x) => ({ f: x.f, to: x.to })));
      draft.clear();
      saving = false;
      draw(true);
      if (count) NG.ui.toast(`Націнки змінено (${count} ${U.plural(count, ['значення', 'значення', 'значень'])}).`, { type: 'success', duration: 5000 });
    }

    function periodsTable() {
      const head = h('tr', null, h('th', { scope: 'col' }, 'Робота'), PERIOD_COLS.map((c, i) => h('th', { scope: 'col', class: 'num' },
        i >= 1 && i <= 5 ? h('span', { class: 'season-head' }, NG.priceUi.dot(P().PERIODS[i - 1].id), c.label) : c.label)));
      const body = P().WORKS.map((w) => h('tr', { dataset: { work: w.id } }, h('th', { scope: 'row' }, w.label),
        PERIOD_COLS.map((c) => {
          const f = `works.${w.id}.${c.k}`;
          if (c.k === 'periods.early' && P().get(PD().markups(), f) == null) return h('td', { class: 'num muted' }, 'від вступу');
          return h('td', { class: 'num' }, input(f, `${U.cap(w.label)}: ${c.label.toLowerCase()}`));
        })));
      return h('div', { class: 'ptable-wrap' }, h('table', { class: 'ptable ptable-edit ptable-markups' }, h('thead', null, head), h('tbody', null, body)));
    }
    function grid(items) {
      return h('div', { class: 'price-fields' }, items.map((x) => h('label', { class: 'price-field' }, h('span', { class: 'price-field-label' }, x.label), input(x.f))));
    }

    function content() {
      if (!P().ready() || (!NG.store.synced(COL) && !P().has(DOC))) {
        return h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую…'));
      }
      if (!PD().markups()) return [NG.priceUi.emptyState('Періоди запису, націнки й строки потрапляють у CRM із файлу стартового вмісту «' + NG.startContent.FILE + '» (папка NewGen-CRM → startovyi-vmist). Його можна завантажити з комп’ютера.')];
      const periods = grid(P().PERIODS.map((p) => ({ f: p.id === 'very' ? 'periods.very.mult' : `periods.${p.id}.pct`, label: p.id === 'very' ? 'Дуже екстрений, множник' : `${U.cap(p.label)}, %` })));
      const terms = grid([
        { f: 'terms.deadline.pct', label: 'До звичайного дедлайну, %' },
        { f: 'terms.season.pct', label: 'За сезон, %' },
        { f: 'terms.season.months', label: 'Сезон, місяців' },
        { f: 'terms.season.monthsMaster', label: 'Сезон магістерської, місяців' },
        { f: 'terms.month.pct', label: 'За місяць, %' },
        { f: 'terms.month.months', label: '«За місяць» — місяців' },
        { f: 'terms.weeks2.pct', label: 'За 2 тижні, %' },
        { f: 'terms.weeks2.days', label: '«За 2 тижні» — днів' }
      ]);
      const other = grid([
        { f: 'minDays', label: 'Мінімальний строк частини, днів' },
        { f: 'extremeDays', label: 'Строк в екстрений період, днів' },
        { f: 'earlyDays', label: 'Тема й методичка — за днів' },
        { f: 'roundUsd', label: 'Округлення вгору, USD' }
      ]);
      return [
        h('p', { class: 'rem-intro' }, 'Націнки за запис і строк — лише для курсових і дипломів; спільні для вас обох. Зміни діють одразу, а в історії видно, хто, що й коли змінив.'),
        row('Періоди запису', 'З якого дня діє кожен період (13.2), день «Здача до» і кінець дуже екстреного періоду; наступного дня починається ранній запис на наступний рік (13.4). Емпірика магістерської — ранній «від вступу» (13.3).', periodsTable(), 'periods', true),
        row('Націнка за період', 'Відсоток до ціни пакета; у дуже екстрений період ціна множиться (13.2, 13.4).', periods, 'pct'),
        row('Строк виконання', 'Націнки й тривалість варіантів строку (13.6). Магістерська — «за 4,5 місяця» замість сезону.', terms, 'terms'),
        row('Інше', 'Найкоротший строк кожної частини (13.10), строк в екстрений період (13.11), за скільки днів після запису мають прийти тема й методичка для раннього тарифу (13.2а), округлення ціни (13.7).', other, 'other'),
        barEl,
        row('Історія змін', 'Усі зміни націнок — від найновішої.', historyList(), 'history')
      ];
    }

    /** force — після власних дій; інакше, поки є незбережені зміни, не перемальовуємо. */
    function draw(force) {
      if (draft.size && force !== true) return;
      const act = box.contains(document.activeElement) && document.activeElement.name ? document.activeElement.name : null;
      NG.ui.mount(box, content());
      bar();
      if (act) { const el = box.querySelector(`[name="${act}"]`); if (el) el.focus(); }
    }
    draw(true);
    const off = NG.store.on(COL, () => draw());
    box._destroy = off;
    return box;
  }

  NG.markupsSettings = { render, fields, field, parse, show, fmt, workError, save, historyList };
})(window.NG);
