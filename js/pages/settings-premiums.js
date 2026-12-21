/* ==========================================================================
   js/pages/settings-premiums.js — Налаштування → «Премії» (ТЗ 25, 20.1–20.4;
   завдання кроку 4 етапу 5, розділ 8), адреса #/settings/premii, вкладка
   після «Рейтингу».
   • Milestones — 11 рядків у порядку 20.2: «діє», назва (змінюється разом із
     числом), «Скільки», «Премія, грн», «Кому»; відмінна оцінка, %.
   • Сильний місяць — «діє», три рівні («Закритих робіт від», «Премія кожному,
     грн»), середній чек — за скільки місяців.
   • Виплата — місяць виплати премій (червень).
   • «Зберегти премії» / «Скасувати зміни», підтвердження, помилки біля поля,
     «Історія змін: премії» (згорнута).
   Запис — змінами (settings/premiums.changes через arrayUnion, NG.premiums.save),
   base не змінюється: одночасні правки Марка й Назіка в різних полях не
   затирають одна одну. Нові числа — для нових нарахувань: уже нараховані
   премії лишаються з тими сумами, з якими їх нараховано (js/money/premiums.js).
   Етап 5, крок 4 (новий файл).
   Оновлено: 19.12.2026 · Етап 5, крок 4
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const F = NG.form;
  const P = () => NG.premiums;
  const COL = 'settings';
  const n0 = (v) => (v == null || v === '' || isNaN(Number(v)) ? 0 : Number(v));
  const get = (o, f) => NG.store.getPath(o || {}, f);

  // kind: count — ціле 1–10 000; sum — ціле 1–1 000 000; pct — 1–100; months — ціле 1–12
  const HINT = {
    count: 'Ціле число від 1, напр., 10.',
    sum: 'Сума в гривнях — ціле число від 1, напр., 500.',
    pct: 'Відсоток від 1 до 100, напр., 90.',
    months: 'Ціле число місяців від 1 до 12, напр., 3.'
  };
  const ERR_ORDER = 'Кожен наступний поріг закритих замовлень має бути більший за попередній.';
  const ERR_LEVELS = 'Срібний має бути більший за бронзовий, золотий — за срібний.';
  function parse(kind, text) {
    const t = String(text == null ? '' : text).trim().replace(/\s+/g, '').replace(',', '.');
    if (!/^\d+(\.\d+)?$/.test(t)) return null;
    const n = Number(t);
    if (kind === 'pct') return n >= 1 && n <= 100 ? n : null;
    if (!Number.isInteger(n)) return null;
    if (kind === 'count') return n >= 1 && n <= 10000 ? n : null;
    if (kind === 'sum') return n >= 1 && n <= 1000000 ? n : null;
    if (kind === 'months') return n >= 1 && n <= 12 ? n : null;
    return null;
  }
  const kindOf = (f) => (f === 'excellentPct' ? 'pct' : f === 'strong.avgMonths' ? 'months' : /\.sum$/.test(f) ? 'sum' : 'count');
  const show = (v) => (v == null ? '' : String(v).replace('.', ','));

  // ---------- Історія змін (8.9) ----------
  /** Значення, що діяли до моменту at (для назви в історії). */
  function valuesBefore(d, at) {
    const tmp = { base: d.base, changes: (d.changes || []).filter((c) => String(c.at || '') < String(at || '')) };
    return P().current(tmp) || {};
  }
  function changeText(c, before) {
    const f = String(c.f || '');
    const m = /^milestones\.(\w+)\.(n|sum|off)$/.exec(f);
    if (m) {
      const n = m[2] === 'n' ? n0(c.from) : n0(get(before, `milestones.${m[1]}.n`));
      const lbl = U.cap(P().milestoneLabel(m[1], n));
      if (m[2] === 'sum') return `${lbl}: премія ${U.num(n0(c.from))} → ${U.num(n0(c.to))} грн`;
      if (m[2] === 'n') return `${lbl}: поріг ${U.num(n0(c.from))} → ${U.num(n0(c.to))}`;
      return `${lbl}: ${c.to ? 'вимкнено' : 'увімкнено'}`;
    }
    const s = /^strong\.(bronze|silver|gold)\.(n|sum)$/.exec(f);
    if (s) {
      const l = P().levelLabel(s[1]);
      return s[2] === 'n' ? `Сильний місяць, ${l}: закритих робіт від ${U.num(n0(c.from))} → ${U.num(n0(c.to))}` : `Сильний місяць, ${l}: премія ${U.num(n0(c.from))} → ${U.num(n0(c.to))} грн`;
    }
    if (f === 'strong.off') return `Сильний місяць: ${c.to ? 'вимкнено' : 'увімкнено'}`;
    if (f === 'strong.avgMonths') return `Сильний місяць: середній чек — за ${U.num(n0(c.from))} → ${U.num(n0(c.to))} ${U.plural(n0(c.to), ['місяць', 'місяці', 'місяців'])}`;
    if (f === 'excellentPct') return `Відмінна оцінка: ${U.num(n0(c.from))} → ${U.num(n0(c.to))}%`;
    if (f === 'payoutMonth') return `Місяць виплати: ${P().monthNom(c.from)} → ${P().monthNom(c.to)}`;
    return f;
  }
  function historyList() {
    const d = P().doc();
    const list = ((d && d.history) || []).slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
    if (!list.length) return h('p', { class: 'muted' }, 'Змін ще не було.');
    const who = (p) => (NG.dict.people[p] ? NG.dict.people[p].name : p === 'auto' ? 'CRM' : '');
    return h('ol', { class: 'price-history prs-history' }, list.map((e) => {
      let what;
      if (e.type === 'premiums') {
        const before = valuesBefore(d, e.at);
        what = h('ul', null, (e.changes || []).map((c) => h('li', { dataset: { f: c.f } }, changeText(c, before))));
      } else if (e.type === 'create' || e.type === 'load') what = h('div', null, 'стартовий вміст');
      else if (e.type === 'restore') what = h('div', null, 'відновлення з копії' + (e.fromAt ? ` від ${U.dateTimeShort(e.fromAt)}` : ''));
      else what = h('div', null, 'зміна');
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
    const box = h('div', { class: 'set-list price-set prs-set' });
    const draft = new Map(); // поле → текст (числа), true/false (діє), число (місяць виплати)
    let histOpen = false;
    let saving = false;

    const saved = () => P().current() || {};
    /** Значення з урахуванням чернетки: числа — лише правильні; галочки «діє» — як у чернетці. */
    function next() {
      const v = JSON.parse(JSON.stringify(saved()));
      draft.forEach((val, f) => {
        if (/\.off$/.test(f)) NG.store.setPath(v, f, !!val);
        else if (f === 'payoutMonth') v.payoutMonth = Number(val);
        else { const x = parse(kindOf(f), val); if (x != null) NG.store.setPath(v, f, x); }
      });
      return v;
    }
    /** Помилки: { поле: текст } і загальні (порядок порогів, рівні). */
    function errors() {
      const out = { fields: {}, order: false, levels: false };
      draft.forEach((val, f) => { if (/\.off$/.test(f) || f === 'payoutMonth') return; if (parse(kindOf(f), val) == null) out.fields[f] = HINT[kindOf(f)]; });
      const v = next();
      const ms = v.milestones || {};
      const th = P().MILESTONES.filter((k) => /^closed\d$/.test(k) && ms[k] && !ms[k].off).map((k) => n0(ms[k].n));
      for (let i = 1; i < th.length; i++) if (th[i] <= th[i - 1]) out.order = true;
      const st = v.strong || {};
      const b = n0((st.bronze || {}).n);
      const s = n0((st.silver || {}).n);
      const g = n0((st.gold || {}).n);
      if (!(s > b && g > s)) out.levels = true;
      return out;
    }
    /** Що змінено: [{ f, was, to }]. */
    function pending() {
      const cur = saved();
      const out = [];
      draft.forEach((val, f) => {
        let to;
        if (/\.off$/.test(f)) to = !!val;
        else if (f === 'payoutMonth') to = Number(val);
        else { to = parse(kindOf(f), val); if (to == null) return; }
        const was = /\.off$/.test(f) ? !!get(cur, f) : get(cur, f);
        if (to !== was) out.push({ f, was: /\.off$/.test(f) ? !!was : was, to });
      });
      return out;
    }
    const hasErr = (e) => Object.keys(e.fields).length > 0 || e.order || e.levels;

    function numInput(f, label) {
      const cur = get(saved(), f);
      const val = draft.has(f) ? draft.get(f) : show(cur);
      const inp = h('input', {
        class: 'input input-price input-sp prs-input', type: 'text', inputmode: 'numeric', autocomplete: 'off', name: 'pr-' + f, value: val,
        'aria-label': label, title: HINT[kindOf(f)], dataset: { f }
      });
      const err = h('div', { class: 'prs-err text-hot', dataset: { err: f } });
      inp.addEventListener('input', () => {
        if (inp.value === show(cur)) draft.delete(f); else draft.set(f, inp.value);
        refresh();
      });
      return h('div', { class: 'prs-field', dataset: { f } }, inp, err);
    }
    function onBox(f, label) {
      const cur = !get(saved(), f);
      const cb = F.checkbox({ label, checked: draft.has(f) ? !draft.get(f) : cur, name: 'pr-' + f });
      cb.classList.add('prs-on');
      cb.dataset.f = f;
      cb.input.addEventListener('change', () => {
        const off = !cb.input.checked;
        if (off === !!get(saved(), f)) draft.delete(f); else draft.set(f, off);
        refresh();
      });
      return cb;
    }

    const barEl = h('div', { class: 'price-save prs-save', role: 'region', 'aria-label': 'Зберегти премії' });
    function refresh() {
      const e = errors();
      const list = pending();
      // помилки біля полів
      box.querySelectorAll('[data-err]').forEach((el) => { el.textContent = e.fields[el.dataset.err] || ''; });
      box.querySelectorAll('.prs-input').forEach((el) => {
        const bad = !!e.fields[el.dataset.f];
        el.classList.toggle('is-invalid', bad);
        el.setAttribute('aria-invalid', bad ? 'true' : 'false');
        el.classList.toggle('is-changed', draft.has(el.dataset.f) && !bad);
      });
      const ord = box.querySelector('[data-err="order"]');
      if (ord) ord.textContent = e.order ? ERR_ORDER : '';
      const lv = box.querySelector('[data-err="levels"]');
      if (lv) lv.textContent = e.levels ? ERR_LEVELS : '';
      // назви milestones — за числом у полі
      const v = next();
      box.querySelectorAll('[data-label]').forEach((el) => { el.textContent = U.cap(P().milestoneLabel(el.dataset.label, n0(get(v, `milestones.${el.dataset.label}.n`)))); });
      box.querySelectorAll('.prs-ms-row').forEach((el) => { el.classList.toggle('is-off', !!get(v, `milestones.${el.dataset.key}.off`)); });
      const sl = box.querySelector('.prs-strong');
      if (sl) sl.classList.toggle('is-off', !!get(v, 'strong.off'));
      NG.ui.mount(barEl,
        h('div', { class: 'price-save-text' }, 'Нові числа — для нових нарахувань; уже нараховані премії не змінюються.'),
        h('div', { class: 'price-save-actions' },
          NG.ui.button({ label: 'Скасувати зміни', size: 'sm', className: 'btn-price-reset btn-prs-reset', disabled: !draft.size, onClick: () => { draft.clear(); draw(true); } }),
          NG.ui.button({ label: 'Зберегти премії', variant: 'primary', size: 'sm', className: 'btn-price-save btn-prs-save', disabled: hasErr(e) || !list.length || saving, onClick: doSave })));
    }

    async function doSave() {
      const e = errors();
      const list = pending();
      if (hasErr(e) || !list.length || saving) return;
      const before = saved();
      const ok = await NG.ui.confirm({
        title: 'Змінити премії?',
        text: 'Премії спільні для вас обох. Нові числа — для нових нарахувань; уже нараховані премії не змінюються.',
        body: h('ul', { class: 'price-confirm' }, list.map((x) => h('li', { dataset: { f: x.f } }, changeText({ f: x.f, from: x.was, to: x.to }, before)))),
        confirmText: 'Змінити', cancelText: 'Скасувати'
      });
      if (!ok) return;
      saving = true;
      try {
        await P().save(list);
        draft.clear();
        NG.ui.toast('Премії збережено.', { type: 'success' });
      } catch (err) {
        NG.ui.toast('Не вдалося зберегти премії: ' + (err && err.message ? err.message : 'помилка') + '.', { type: 'error' });
      }
      saving = false;
      draw(true);
    }

    function content() {
      if (!NG.store.loaded(COL) || (!NG.store.synced(COL) && !P().ready())) {
        return h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую…'));
      }
      if (!P().ready()) return h('p', { class: 'rem-intro prs-empty' }, 'Премій ще немає. Вони приходять із файлу стартового вмісту: Налаштування → Копії → «Завантажити стартовий вміст».');
      const cur = saved();
      const ms = cur.milestones || {};
      const st = cur.strong || {};
      const msRows = P().MILESTONES.filter((k) => ms[k]).map((k) => h('div', { class: 'prs-ms-row' + (ms[k].off ? ' is-off' : ''), dataset: { key: k } },
        onBox(`milestones.${k}.off`, 'діє'),
        h('span', { class: 'prs-ms-name', dataset: { label: k } }, U.cap(P().milestoneLabel(k, n0(ms[k].n)))),
        h('label', { class: 'prs-cell' }, h('span', { class: 'prs-cell-label' }, 'Скільки'), numInput(`milestones.${k}.n`, 'Скільки: ' + P().milestoneLabel(k, n0(ms[k].n)))),
        h('label', { class: 'prs-cell' }, h('span', { class: 'prs-cell-label' }, 'Премія, грн'), numInput(`milestones.${k}.sum`, 'Премія, грн: ' + P().milestoneLabel(k, n0(ms[k].n)))),
        h('span', { class: 'prs-ms-whom muted' }, P().whom(k))));
      const lvRows = P().LEVELS.filter((l) => st[l.id]).map((l) => h('div', { class: 'prs-lv-row', dataset: { level: l.id } },
        h('span', { class: 'prs-ms-name' }, U.cap(l.label)),
        h('label', { class: 'prs-cell' }, h('span', { class: 'prs-cell-label' }, 'Закритих робіт від'), numInput(`strong.${l.id}.n`, `Закритих робіт від: ${l.label}`)),
        h('label', { class: 'prs-cell' }, h('span', { class: 'prs-cell-label' }, 'Премія кожному, грн'), numInput(`strong.${l.id}.sum`, `Премія кожному, грн: ${l.label}`))));
      const monthSel = F.select({ name: 'pr-payoutMonth', value: String(draft.has('payoutMonth') ? draft.get('payoutMonth') : cur.payoutMonth), options: P().MONTHS_NOM.map((m, i) => ({ id: String(i + 1), label: m })) });
      monthSel.setAttribute('aria-label', 'Місяць виплати премій');
      monthSel.addEventListener('change', () => {
        if (Number(monthSel.value) === Number(cur.payoutMonth)) draft.delete('payoutMonth'); else draft.set('payoutMonth', Number(monthSel.value));
        refresh();
      });
      const hist = h('details', { class: 'prs-hist', open: histOpen }, h('summary', null, 'Історія змін: премії'), historyList());
      hist.addEventListener('toggle', () => { histOpen = hist.open; });
      return [
        h('p', { class: 'rem-intro' }, 'Умови й суми премій. Зміни діють для нових нарахувань: уже нараховані премії лишаються з тими сумами, з якими їх нараховано.'),
        row('Milestones', 'Премія нараховується, щойно умову виконано (20.2). Вимкнений milestone не перевіряється й не показується на Головній.', h('div', { class: 'prs-ms' },
          msRows,
          h('div', { class: 'prs-err text-hot', dataset: { err: 'order' } }),
          h('label', { class: 'prs-cell prs-pct' }, h('span', { class: 'prs-cell-label' }, 'Відмінна оцінка — від'), numInput('excellentPct', 'Відмінна оцінка, % від максимуму'), h('span', { class: 'prs-unit' }, '% від максимуму'))), 'milestones'),
        row('Сильний місяць', 'За місяць закрито й оплачено N робіт, а дохід — не менший за N середніх чеків (20.4). Нараховується найвищий рівень, після кінця місяця.', h('div', { class: 'prs-strong' + (st.off ? ' is-off' : '') },
          onBox('strong.off', 'Сильний місяць діє'),
          lvRows,
          h('div', { class: 'prs-err text-hot', dataset: { err: 'levels' } }),
          h('label', { class: 'prs-cell prs-avg' }, h('span', { class: 'prs-cell-label' }, 'Середній чек — за останні'), numInput('strong.avgMonths', 'Середній чек — за скільки останніх місяців'), h('span', { class: 'prs-unit' }, 'місяці'))), 'strong'),
        row('Виплата', 'Премії додаються до розподілу під час закриття цього місяця — усі, нараховані до його кінця. Зміна місяця зсуває й виплату премій, які вже чекають.',
          h('label', { class: 'prs-cell prs-month' }, h('span', { class: 'prs-cell-label' }, 'Місяць виплати премій'), monthSel), 'payout'),
        barEl,
        row('Історія', null, hist, 'history')
      ];
    }

    /** force — після власних дій; інакше, поки є незбережені зміни, не перемальовуємо. */
    function draw(force) {
      if (draft.size && force !== true) return;
      const act = box.contains(document.activeElement) && document.activeElement.name ? document.activeElement.name : null;
      NG.ui.mount(box, content());
      if (P().ready()) refresh();
      if (act) { const el = box.querySelector(`[name="${act}"]`); if (el) el.focus(); }
    }
    draw(true);
    const off = NG.store.on(COL, () => draw());
    box._destroy = off;
    return box;
  }

  NG.premiumsSettings = { render, parse, changeText };
})(window.NG);
