/* ==========================================================================
   js/pages/settings-split.js — Налаштування → «Поділ» (ТЗ 25.1, 14, 12.7):
   відсотки поділу курсових і дипломів (перше замовлення; повторне, за
   рекомендацією, клієнт прийшов сам), особисті клієнти Марка, add-ons,
   залучення респондентів, платні правки; наукові — привів і виконує Марко,
   у касу (привів Назік / повторні), пропорції Марко : Назік за терміновістю
   (8 : 3, 5 : 2, 2 : 1), крок округлення частки Назіка (5 грн), виконує Назік.
   Поділ спільний для обох (документ settings/split); кожна зміна — в історії
   (хто, що, коли). Нові відсотки діють для нових розрахунків: поділ, уже
   порахований у замовленнях, не змінюється (Е3-9), доки в замовленні не змінять
   ціну, виконавця чи клієнта.
   Поки стартового вмісту немає — кнопка «Завантажити стартовий вміст».
   Розрахунок — js/price/split.js; перегляд — розділ «Прайс».
   Етап 3, крок 4 (новий файл).
   Етап 5, крок 2а: рядок «Гугл-опитувальник під ключ» — «Тому, хто робить, %» і
   «Іншому, %» (settings/split.survey); разом має бути 100; поки чисел немає й
   їх не вписали — ця сума не перевіряється (решту поділу можна зберігати).
   Оновлено: 17.12.2026 · Етап 5, крок 2а
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const P = () => NG.price;
  const COL = 'settings';
  const DOC = 'split';

  // ---------- Поля ----------
  // kind: pct — відсоток 0–100; ratio — ціле 1–100 (частина пропорції); step — ціле 1–1000 (грн)
  const FIELDS = [
    { f: 'course.first.exec', kind: 'pct', label: 'Курсові, перше замовлення — виконавцю' },
    { f: 'course.first.brought', kind: 'pct', label: 'Курсові, перше замовлення — тому, хто привів' },
    { f: 'course.first.other', kind: 'pct', label: 'Курсові, перше замовлення — тому, хто не виконує' },
    { f: 'course.repeat.exec', kind: 'pct', label: 'Курсові, повторне / за рекомендацією / прийшов сам — виконавцю' },
    { f: 'course.repeat.other', kind: 'pct', label: 'Курсові, повторне / за рекомендацією / прийшов сам — тому, хто не виконує' },
    { f: 'course.repeat.kasa', kind: 'pct', label: 'Курсові, повторне / за рекомендацією / прийшов сам — у касу' },
    { f: 'personal.marko', kind: 'pct', label: 'Особисті клієнти Марка — Марку' },
    { f: 'personal.nazik', kind: 'pct', label: 'Особисті клієнти Марка — Назіку' },
    { f: 'addons.did', kind: 'pct', label: 'Add-ons — тому, хто зробив' },
    { f: 'addons.other', kind: 'pct', label: 'Add-ons — іншому' },
    { f: 'respondents.marko', kind: 'pct', label: 'Залучення респондентів — Марку' },
    { f: 'respondents.nazik', kind: 'pct', label: 'Залучення респондентів — Назіку' },
    { f: 'paidEdits.did', kind: 'pct', label: 'Платні правки — тому, хто правив' },
    { f: 'science.markoMarko.marko', kind: 'pct', label: 'Наукові, привів і виконує Марко — Марку' },
    { f: 'science.markoMarko.nazik', kind: 'pct', label: 'Наукові, привів і виконує Марко — Назіку' },
    { f: 'science.kasaNazikMarko', kind: 'pct', label: 'Наукові, привів Назік, виконує Марко — у касу' },
    { f: 'science.kasaRepeat', kind: 'pct', label: 'Наукові, повторні / за рекомендацією / прийшов сам, виконує Марко — у касу' },
    { f: 'science.ratio.normal.marko', kind: 'ratio', label: 'Наукові, звичайно — частина Марка' },
    { f: 'science.ratio.normal.nazik', kind: 'ratio', label: 'Наукові, звичайно — частина Назіка' },
    { f: 'science.ratio.urgent.marko', kind: 'ratio', label: 'Наукові, терміново — частина Марка' },
    { f: 'science.ratio.urgent.nazik', kind: 'ratio', label: 'Наукові, терміново — частина Назіка' },
    { f: 'science.ratio.very.marko', kind: 'ratio', label: 'Наукові, дуже терміново — частина Марка' },
    { f: 'science.ratio.very.nazik', kind: 'ratio', label: 'Наукові, дуже терміново — частина Назіка' },
    { f: 'science.roundNazik', kind: 'step', label: 'Наукові — частка Назіка до найближчих, грн' },
    { f: 'science.nazikExec.exec', kind: 'pct', label: 'Наукові, виконує Назік — Назіку' },
    { f: 'science.nazikExec.brought', kind: 'pct', label: 'Наукові, виконує Назік — тому, хто привів (з повторних тощо — у касу)' },
    { f: 'science.nazikExec.marko', kind: 'pct', label: 'Наукові, виконує Назік — Марку' },
    { f: 'survey.exec', kind: 'pct', label: 'Гугл-опитувальник під ключ — тому, хто робить' },
    { f: 'survey.other', kind: 'pct', label: 'Гугл-опитувальник під ключ — іншому' }
  ];
  const field = (f) => FIELDS.find((x) => x.f === f) || { f, kind: 'pct', label: f };
  // Групи, що разом мають давати 100%
  const SUMS = [
    { fs: ['course.first.exec', 'course.first.brought', 'course.first.other'], label: 'Курсові, перше замовлення' },
    { fs: ['course.repeat.exec', 'course.repeat.other', 'course.repeat.kasa'], label: 'Курсові, повторне, за рекомендацією, прийшов сам' },
    { fs: ['personal.marko', 'personal.nazik'], label: 'Особисті клієнти Марка' },
    { fs: ['addons.did', 'addons.other'], label: 'Add-ons' },
    { fs: ['respondents.marko', 'respondents.nazik'], label: 'Залучення респондентів' },
    { fs: ['science.markoMarko.marko', 'science.markoMarko.nazik'], label: 'Наукові, привів і виконує Марко' },
    { fs: ['science.nazikExec.exec', 'science.nazikExec.brought', 'science.nazikExec.marko'], label: 'Наукові, виконує Назік' },
    // Гугл-опитувальник (крок 2а): поки чисел у базі немає й їх не вписали — не перевіряємо
    { fs: ['survey.exec', 'survey.other'], label: 'Гугл-опитувальник під ключ', optional: true }
  ];

  const show = (kind, v) => (v == null ? '' : String(v).replace('.', ','));
  function parse(kind, text) {
    const t = String(text == null ? '' : text).trim().replace(/\s+/g, '').replace(',', '.');
    if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
    const n = Number(t);
    if (kind === 'pct') return n <= 100 ? n : null;
    if (kind === 'ratio') return Number.isInteger(n) && n >= 1 && n <= 100 ? n : null;
    if (kind === 'step') return Number.isInteger(n) && n >= 1 && n <= 1000 ? n : null;
    return null;
  }
  const HINT = {
    pct: 'Відсоток від 0 до 100, напр., 80 або 12,5.',
    ratio: 'Частина пропорції — ціле число від 1, напр., 8.',
    step: 'Ціле число гривень від 1, напр., 5.'
  };
  function fmt(kind, v) {
    if (v == null) return '—';
    if (kind === 'pct') return U.num(v) + '%';
    if (kind === 'step') return U.money(v, 'UAH');
    return String(v);
  }
  /** Помилки сум 100% для значень m: [текст]. */
  function sumErrors(m) {
    return SUMS.map((g) => {
      if (g.optional && g.fs.every((f) => P().get(m, f) == null)) return '';
      const s = Math.round(g.fs.reduce((a, f) => a + (Number(P().get(m, f)) || 0), 0) * 100) / 100;
      return s === 100 ? '' : `${g.label}: разом має бути 100%, зараз ${U.num(s)}%.`;
    }).filter(Boolean);
  }

  // ---------- Збереження ----------
  /** Записати зміни: list — [{ f, to }]. → кількість змін. */
  function save(list) {
    const cur = P().doc(DOC);
    if (!cur) return 0;
    const items = list.filter((x) => P().get(cur, x.f) !== x.to);
    if (!items.length) return 0;
    const changes = {};
    items.forEach((x) => { changes[x.f] = x.to; });
    NG.store.update(COL, DOC, changes, NG.store.entry('split', items.map((x) => ({ f: x.f, from: P().get(cur, x.f) == null ? null : P().get(cur, x.f), to: x.to }))));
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
      if (e.type === 'split') {
        what = [h('div', null, 'Поділ змінено:'),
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
  function row(title, desc, control, key) {
    return h('div', { class: 'set-row', dataset: key ? { block: key } : null },
      h('div', { class: 'set-text' }, h('div', { class: 'set-title' }, title), desc ? h('div', { class: 'set-desc' }, desc) : null),
      h('div', { class: 'set-control' }, control));
  }

  function render() {
    const box = h('div', { class: 'set-list price-set split-set' });
    const draft = new Map(); // поле → введений текст (лише змінені)
    let saving = false;
    let previewBox = null;

    /** Значення з урахуванням чернетки (лише правильні). */
    function next() {
      const m = JSON.parse(JSON.stringify(P().doc(DOC) || {}));
      draft.forEach((text, f) => { const x = parse(field(f).kind, text); if (x != null) NG.store.setPath(m, f, x); });
      return m;
    }

    function input(f, short) {
      const x = field(f);
      const saved = P().get(P().doc(DOC), f);
      const val = draft.has(f) ? draft.get(f) : show(x.kind, saved);
      const parsed = parse(x.kind, val);
      const changed = draft.has(f) && parsed !== saved;
      const bad = draft.has(f) && parsed == null;
      const inp = h('input', {
        class: 'input input-price input-sp input-sp-' + x.kind + (changed ? ' is-changed' : '') + (bad ? ' is-invalid' : ''), type: 'text',
        inputmode: 'decimal', autocomplete: 'off', name: 's-' + f, value: val,
        'aria-label': x.label, 'aria-invalid': bad ? 'true' : 'false', title: HINT[x.kind], dataset: { f }
      });
      inp.addEventListener('input', () => {
        if (inp.value === show(x.kind, saved)) draft.delete(f); else draft.set(f, inp.value);
        const p = parse(x.kind, inp.value);
        inp.classList.toggle('is-changed', draft.has(f) && p !== saved);
        inp.classList.toggle('is-invalid', draft.has(f) && p == null);
        inp.setAttribute('aria-invalid', draft.has(f) && p == null ? 'true' : 'false');
        bar();
        drawPreview();
      });
      return h('label', { class: 'price-field' }, h('span', { class: 'price-field-label' }, short), inp);
    }
    const grid = (items) => h('div', { class: 'price-fields' }, items.map(([f, short]) => input(f, short)));

    // Рядок збереження
    const barEl = h('div', { class: 'price-save', hidden: true, role: 'region', 'aria-label': 'Зберегти поділ' });
    function pending() {
      const m = P().doc(DOC);
      const out = [];
      const bad = [];
      draft.forEach((text, f) => {
        const x = field(f);
        const to = parse(x.kind, text);
        if (to == null) { bad.push(x); return; }
        if (to !== P().get(m, f)) out.push({ f, to, was: P().get(m, f) });
      });
      const errs = bad.length ? [] : sumErrors(next());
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
          'Нові відсотки — для нових розрахунків; поділ, уже порахований у замовленнях, не змінюється (Е3-9).'),
        h('div', { class: 'price-save-actions' },
          NG.ui.button({ label: 'Скасувати зміни', size: 'sm', className: 'btn-price-reset', onClick: () => { draft.clear(); draw(true); } }),
          NG.ui.button({ label: 'Зберегти', variant: 'primary', size: 'sm', className: 'btn-price-save', disabled: !!p.bad.length || !!p.errs.length || !p.list.length || saving, onClick: doSave })));
    }

    async function doSave() {
      const p = pending();
      if (p.bad.length || p.errs.length || !p.list.length || saving) return;
      const ok = await NG.ui.confirm({
        title: 'Змінити поділ?',
        text: 'Поділ спільний для вас обох. Нові відсотки — для нових розрахунків; поділ, уже порахований у замовленнях, лишається (Е3-9).',
        body: h('ul', { class: 'price-confirm' }, p.list.map((x) => { const f = field(x.f); return h('li', { dataset: { f: x.f } }, `${f.label}: ${fmt(f.kind, x.was)} → ${fmt(f.kind, x.to)}`); })),
        confirmText: 'Змінити поділ', cancelText: 'Не зараз'
      });
      if (!ok) return;
      saving = true;
      const count = save(p.list.map((x) => ({ f: x.f, to: x.to })));
      draft.clear();
      saving = false;
      draw(true);
      if (count) NG.ui.toast(`Поділ змінено (${count} ${U.plural(count, ['значення', 'значення', 'значень'])}).`, { type: 'success', duration: 5000 });
    }

    /** Як виходить з новими значеннями: таблиця 14.2 і наукові з прайсу. */
    function drawPreview() {
      if (!previewBox) return;
      const m = next();
      const base = P().current();
      const parts = [];
      if (!sumErrors(m).length) parts.push(NG.priceUi.splitBlock(m));
      if (base && !sumErrors(m).length) parts.push(NG.priceUi.scienceTables(base, m));
      NG.ui.mount(previewBox, parts.length ? parts : h('p', { class: 'muted' }, 'Таблиця з’явиться, коли суми будуть по 100%.'));
    }

    function content() {
      if (!P().ready() || (!NG.store.synced(COL) && !P().has(DOC))) {
        return h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую…'));
      }
      if (!P().doc(DOC) || !P().doc(DOC).course) return [NG.priceUi.emptyState('Відсотки поділу потрапляють у CRM із файлу стартового вмісту «' + NG.startContent.FILE + '» (папка NewGen-CRM → startovyi-vmist). Його можна завантажити з комп’ютера.')];
      previewBox = h('div', { class: 'split-preview price-preview' });
      const out = [
        h('p', { class: 'rem-intro' }, 'Поділ доходу спільний для вас обох. CRM ділить «До сплати» кожного замовлення (у повних пакетах — кожної частини) за цими відсотками; суми — до копійки, різниця від округлення — виконавцю (26.1). У замовленні поділ можна змінити вручну, з поясненням.'),
        row('Курсові й дипломи', 'Перше замовлення клієнта, якого привів Марко чи Назік, і повторне, за рекомендацією або клієнт прийшов сам (14.1–14.4). Знижки зменшують ціну до поділу.', h('div', null,
          h('div', { class: 'split-set-sub' }, 'Перше замовлення'),
          grid([['course.first.exec', 'Виконавцю, %'], ['course.first.brought', 'Тому, хто привів, %'], ['course.first.other', 'Тому, хто не виконує, %']]),
          h('div', { class: 'split-set-sub' }, 'Повторне, за рекомендацією, прийшов сам'),
          grid([['course.repeat.exec', 'Виконавцю, %'], ['course.repeat.other', 'Тому, хто не виконує, %'], ['course.repeat.kasa', 'У касу, %']])), 'course'),
        row('Особисті клієнти Марка', 'Усе замовлення, разом з add-ons, зокрема й повторні (1.9).', grid([['personal.marko', 'Марку, %'], ['personal.nazik', 'Назіку, %']]), 'personal'),
        row('Add-ons', 'Гугл-опитувальник, позапланове надсилання частин, презентація; залучення респондентів; платні правки керівника — іншому решта (14.6).', grid([
          ['addons.did', 'Тому, хто зробив, %'], ['addons.other', 'Іншому, %'], ['respondents.marko', 'Респонденти — Марку, %'], ['respondents.nazik', 'Респонденти — Назіку, %'], ['paidEdits.did', 'Платні правки — тому, хто правив, %']]), 'addons'),
        row('Наукові роботи', 'Виконує Марко: якщо клієнта привів Назік чи замовлення повторне (за рекомендацією, прийшов сам) — спершу каса, решта — за пропорцією терміновості, частка Назіка округлюється (12.7, 14.5). Знижки на наукові — зі спільної каси.', h('div', null,
          h('div', { class: 'split-set-sub' }, 'Привів і виконує Марко'),
          grid([['science.markoMarko.marko', 'Марку, %'], ['science.markoMarko.nazik', 'Назіку, %']]),
          h('div', { class: 'split-set-sub' }, 'Виконує Марко — у касу'),
          grid([['science.kasaNazikMarko', 'Привів Назік, %'], ['science.kasaRepeat', 'Повторні, за рекомендацією, прийшов сам, %']]),
          h('div', { class: 'split-set-sub' }, 'Пропорція Марко : Назік і округлення'),
          grid([['science.ratio.normal.marko', 'Звичайно — Марко'], ['science.ratio.normal.nazik', 'Звичайно — Назік'], ['science.ratio.urgent.marko', 'Терміново — Марко'], ['science.ratio.urgent.nazik', 'Терміново — Назік'],
            ['science.ratio.very.marko', 'Дуже терміново — Марко'], ['science.ratio.very.nazik', 'Дуже терміново — Назік'], ['science.roundNazik', 'Частка Назіка — до, грн']]),
          h('div', { class: 'split-set-sub' }, 'Виконує Назік'),
          grid([['science.nazikExec.exec', 'Назіку, %'], ['science.nazikExec.brought', 'Тому, хто привів, %'], ['science.nazikExec.marko', 'Марку, %']])), 'science'),
        row('Гугл-опитувальник під ключ', 'Окрема послуга: «До сплати» — тому, хто робить, і іншому; у касу — нічого. Хто привів клієнта і яке це замовлення за рахунком — не важить; особистий клієнт Марка — те саме (робить Марко). Разом — 100%.',
          grid([['survey.exec', 'Тому, хто робить, %'], ['survey.other', 'Іншому, %']]), 'survey'),
        barEl,
        row('Як виходить', 'Таблиця 14.2 і поділ наукових за поточним прайсом — з тими відсотками, що в полях.', previewBox, 'preview'),
        row('Історія змін', 'Усі зміни поділу — від найновішої.', historyList(), 'history')
      ];
      return out;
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

  NG.splitSettings = { render, FIELDS, SUMS, field, parse, show, fmt, sumErrors, save, historyList };
})(window.NG);
