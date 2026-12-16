/* ==========================================================================
   js/pages/settings-rating.js — Налаштування → «Рейтинг» (ТЗ 25.1: «Рейтинг:
   події й відсотки (10); бонуси: рівні, знижки, купони, ліміт 15% (11); строк
   дії купона — 6 місяців для наукових і дата кінця навчального року (31
   серпня) для курсових і дипломів (11.6, правило 4)»; рішення Е4-15).
   Числа спільні для обох; кожна зміна — в історії (хто, що, коли, з якої
   дати). Нове значення діє для подій і замовлень від дня зміни, раніші
   лишаються, як були (як прайс). Бонуси діятимуть у замовленнях з кроків 2–4
   етапу 4. Поки стартового вмісту етапу 4 немає — кнопка «Завантажити
   стартовий вміст». Розрахунки — js/rating/model.js.
   Етап 4, крок 1 (новий файл). Правка за переглядом: поле дати («31.08») —
   ширше, щоб на телефоні значення не обрізалось.
   Етап 4, крок 2: у «Бонусах» — купони, їхні строки й амбасадор уже діють
   у «Рефералці».
   Етап 4, крок 4 (порція 2): у «Бонусах» — межі семестрів для безкоштовного
   add-on за семестр («Весняний семестр — записи з», «Осінній семестр —
   записи з»; рішення «з» — Б): поки їх не змінили, показуються значення за
   замовчуванням (1 лютого й 1 липня), у базу нічого не пишеться; весняна
   дата має бути раніша за осінню; нова дата діє від дня зміни, як решта
   чисел. Опис рядка «Бонуси» — без «з наступних кроків етапу 4».
   Етап 4, крок 5: текст перевірки меж семестрів — «Весняний семестр має
   починатися раніше в році, ніж осінній: наприклад, 1 лютого й 1 липня.»
   (рішення Марка «1 — А», 15.12.2026); сама перевірка — без змін.
   Оновлено: 15.12.2026 · Етап 4, крок 5
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const R = () => NG.rating;
  const MONTHS = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];

  function row(title, desc, control, key) {
    return h('div', { class: 'set-row', dataset: key ? { block: key } : null },
      h('div', { class: 'set-text' }, h('div', { class: 'set-title' }, title), desc ? h('div', { class: 'set-desc' }, desc) : null),
      h('div', { class: 'set-control' }, control));
  }

  // ---------- Значення ↔ текст ----------
  /** '08-31' → '31.08'. */
  const mdText = (md) => (/^\d\d-\d\d$/.test(md || '') ? `${md.slice(3)}.${md.slice(0, 2)}` : '');
  /** '31.08' → '08-31' або null. */
  function parseMd(s) {
    const m = /^(\d{1,2})\.(\d{1,2})$/.exec(String(s || '').trim());
    if (!m) return null;
    const d = Number(m[1]);
    const mo = Number(m[2]);
    if (mo < 1 || mo > 12 || d < 1 || d > [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1]) return null;
    return `${U.pad(mo)}-${U.pad(d)}`;
  }
  const fmt = (x, v) => (v == null ? '' : x.kind === 'md' ? mdText(v) : String(v).replace('.', ','));
  /** Текст поля → значення або null (неправильне). */
  function parse(x, s) {
    if (x.kind === 'md') return parseMd(s);
    const t = String(s == null ? '' : s).trim().replace(/\s+/g, '').replace(',', '.');
    if (x.kind === 'pct') {
      if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
      const n = Number(t);
      return n <= 100 ? n : null;
    }
    if (!/^\d+$/.test(t)) return null;
    const n = Number(t);
    return n >= 1 && n <= 365 ? n : null;
  }
  /** Як показати значення: «+3%», «−2%», «14 днів», «6 місяців», «31 серпня». */
  function show(x, v) {
    if (v == null) return '—';
    if (x.kind === 'pct') return (x.sign > 0 ? '+' : x.sign < 0 ? R().MINUS : '') + U.num(v) + '%';
    if (x.kind === 'days') return `${v} ${U.plural(v, ['день', 'дні', 'днів'])}`;
    if (x.kind === 'months') return `${v} ${U.plural(v, ['місяць', 'місяці', 'місяців'])}`;
    if (x.kind === 'md') return /^\d\d-\d\d$/.test(v) ? `${Number(v.slice(3))} ${MONTHS[Number(v.slice(0, 2)) - 1]}` : v;
    return String(v);
  }
  const unit = (x) => (x.kind === 'pct' ? '%' : x.kind === 'days' ? 'дн.' : x.kind === 'months' ? 'міс.' : x.kind === 'md' ? 'дд.мм' : '');

  // ---------- Порожньо ----------
  function emptyState() {
    return h('div', { class: 'price-empty', dataset: { block: 'rating-empty' } },
      h('span', { class: 'later-icon' }, NG.icon('star', { size: 'lg' })),
      h('div', null,
        h('div', { class: 'later-title' }, 'Рейтинг і бонуси ще не завантажено'),
        h('p', { class: 'later-text' }, `Числа рейтингу класності й бонусів потрапляють у CRM із файлу стартового вмісту «${NG.startContent.FILE4}» (папка NewGen-CRM → startovyi-vmist). Його можна завантажити з комп’ютера.`),
        h('div', { class: 'price-empty-actions' },
          NG.ui.button({ label: 'Завантажити стартовий вміст', icon: 'fileUp', variant: 'primary', size: 'sm', className: 'btn-start-content', onClick: () => NG.startContent.run() }))));
  }

  // ---------- Історія ----------
  function historyList() {
    const all = [];
    R().DOCS.forEach((id) => {
      const d = R().doc(id);
      ((d && d.history) || []).forEach((e) => all.push({ e, id, d }));
    });
    all.sort((a, b) => String(b.e.at || '').localeCompare(String(a.e.at || '')));
    if (!all.length) return h('p', { class: 'muted' }, 'Змін ще не було.');
    const name = (p) => (NG.dict.people[p] || {}).name || '';
    return h('ol', { class: 'price-history rating-history' }, all.map(({ e, id, d }) => {
      let what;
      if (e.type === 'set') {
        what = [h('div', null, `${R().DOC_TITLES[id]}: нові значення — від ${U.dateShort(e.since)}:`),
          h('ul', null, (e.changes || []).map((c) => { const x = R().field(id, c.f); return h('li', { dataset: { f: c.f } }, `${x.label}: ${show(x, c.from)} → ${show(x, c.to)}`); }))];
      } else if (e.type === 'create') {
        what = h('div', null, `${R().DOC_TITLES[id]}: стартовий вміст завантажено` + (d.loaded && d.loaded.file ? ` (файл «${d.loaded.file}»)` : '') + '.');
      } else if (e.type === 'load') {
        what = h('div', null, `${R().DOC_TITLES[id]}: доповнено зі стартового вмісту` + (e.file ? ` (файл «${e.file}»)` : '') + '.');
      } else if (e.type === 'restore') {
        what = h('div', null, `${R().DOC_TITLES[id]}: відновлено з копії` + (e.fromAt ? ` від ${U.dateTimeShort(e.fromAt)}` : '') + '.');
      } else what = h('div', null, `${R().DOC_TITLES[id]}: зміна`);
      return h('li', { class: 'price-history-item', dataset: { type: e.type, doc: id } },
        h('div', { class: 'price-history-when muted' }, [U.dateTimeShort(e.at), name(e.by)].filter(Boolean).join(' · ')), what);
    }));
  }

  // ---------- Вкладка ----------
  function render() {
    const box = h('div', { class: 'set-list rating-set' });
    const draft = new Map(); // 'doc:f' → введений текст (лише змінені)
    let saving = false;
    const key = (x) => x.doc + ':' + x.f;
    // Значення, яке діє сьогодні; поля, яких у базі ще немає (межі семестрів), — за замовчуванням
    const saved = (x) => R().valueOf(R().current(x.doc), x.doc, x.f);

    function input(x) {
      const sv = saved(x);
      const val = draft.has(key(x)) ? draft.get(key(x)) : fmt(x, sv);
      const p = parse(x, val);
      const changed = draft.has(key(x)) && p !== sv;
      const bad = draft.has(key(x)) && p == null;
      const inp = h('input', {
        class: 'input input-price input-rating' + (x.kind === 'md' ? ' input-rating-md' : '') + (changed ? ' is-changed' : '') + (bad ? ' is-invalid' : ''), type: 'text', inputmode: x.kind === 'md' ? 'text' : 'decimal', autocomplete: 'off',
        name: 'r-' + key(x), value: val, 'aria-label': x.label, 'aria-invalid': bad ? 'true' : 'false', dataset: { f: x.f, doc: x.doc }
      });
      inp.addEventListener('input', () => {
        if (inp.value === fmt(x, sv)) draft.delete(key(x)); else draft.set(key(x), inp.value);
        const q = parse(x, inp.value);
        inp.classList.toggle('is-changed', draft.has(key(x)) && q !== sv);
        inp.classList.toggle('is-invalid', draft.has(key(x)) && q == null);
        inp.setAttribute('aria-invalid', draft.has(key(x)) && q == null ? 'true' : 'false');
        bar();
      });
      return h('span', { class: 'rating-input' },
        x.kind === 'pct' && x.sign ? h('span', { class: 'rating-sign mono', 'aria-hidden': 'true' }, x.sign > 0 ? '+' : R().MINUS) : null,
        inp, h('span', { class: 'rating-unit muted' }, unit(x)));
    }

    /** Таблиця полів: Подія / Значення (з поясненням). */
    function table(list, cls) {
      return h('div', { class: 'ptable-wrap' }, h('table', { class: 'ptable rtable ' + (cls || '') },
        h('tbody', null, list.map((x) => h('tr', { dataset: { f: x.f } },
          h('th', { scope: 'row' }, x.label, x.note ? h('span', { class: 'rtable-note muted' }, x.note) : null),
          h('td', { class: 'num' }, input(x)))))));
    }

    // Збереження
    const barEl = h('div', { class: 'price-save', hidden: true, role: 'region', 'aria-label': 'Зберегти нові значення' });
    function pending() {
      const out = [];
      let bad = 0;
      draft.forEach((text, k) => {
        const [docId, f] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)];
        const x = R().field(docId, f);
        const to = parse(x, text);
        if (to == null) { bad++; return; }
        if (to !== saved(x)) out.push({ x, to, was: saved(x) });
      });
      // Межі рівнів мають зростати (11.3), старт — 0–100
      const val = (f) => { const p = out.find((y) => y.x.doc === 'rating' && y.x.f === f); return p ? p.to : saved(R().field('rating', f)); };
      const levelsBad = !(val('levels.normal') < val('levels.reliable') && val('levels.reliable') < val('levels.gold'));
      // Межі семестрів: весняна дата раніша за осінню (етап 4, крок 4)
      const bval = (f) => { const p = out.find((y) => y.x.doc === 'bonus' && y.x.f === f); return p ? p.to : saved(R().field('bonus', f)); };
      const semBad = !(String(bval('semester.spring')) < String(bval('semester.autumn')));
      return { list: out, bad, levelsBad, semBad };
    }
    function bar() {
      const p = pending();
      barEl.hidden = !draft.size;
      if (!draft.size) { barEl.replaceChildren(); return; }
      NG.ui.mount(barEl,
        h('div', { class: 'price-save-text' },
          p.bad ? h('strong', { class: 'text-hot' }, 'Відсоток — число від 0 до 100 (до двох знаків після коми); дні, місяці й кількість — ціле число; дата — день і місяць, напр. 31.08. ') : null,
          p.levelsBad ? h('strong', { class: 'text-hot' }, 'Межі рівнів мають зростати: звичайний < надійний < золотий. ') : null,
          p.semBad ? h('strong', { class: 'text-hot sem-bad' }, 'Весняний семестр має починатися раніше в році, ніж осінній: наприклад, 1 лютого й 1 липня. ') : null,
          `Нові значення діятимуть від сьогодні (${U.dateShort(U.today())}): події рейтингу — з цього дня, раніші лишаються, як були.`),
        h('div', { class: 'price-save-actions' },
          NG.ui.button({ label: 'Скасувати зміни', size: 'sm', className: 'btn-rating-reset', onClick: () => { draft.clear(); draw(true); } }),
          NG.ui.button({ label: 'Зберегти', variant: 'primary', size: 'sm', className: 'btn-rating-save', disabled: !!p.bad || p.levelsBad || p.semBad || !p.list.length || saving, onClick: save })));
    }
    async function save() {
      const p = pending();
      if (p.bad || p.levelsBad || p.semBad || !p.list.length || saving) return;
      const day = U.today();
      const ok = await NG.ui.confirm({
        title: 'Змінити числа рейтингу й бонусів?',
        text: `Нові значення діятимуть від ${U.dateShort(day)}. Події рейтингу до цього дня лишаються, як були.`,
        body: h('ul', { class: 'price-confirm' }, p.list.map((y) => h('li', { dataset: { f: y.x.f } }, `${y.x.label}: ${show(y.x, y.was)} → ${show(y.x, y.to)}`))),
        confirmText: 'Змінити', cancelText: 'Не зараз'
      });
      if (!ok) return;
      saving = true;
      let n = 0;
      R().DOCS.forEach((d) => { n += R().setValues(d, p.list.filter((y) => y.x.doc === d).map((y) => ({ f: y.x.f, to: y.to }))); });
      draft.clear();
      saving = false;
      draw(true);
      if (n) NG.ui.toast(`Змінено ${n} ${U.plural(n, ['значення', 'значення', 'значень'])}: діють від ${U.dateShort(day)}.`, { type: 'success', duration: 6000 });
    }

    function content() {
      if (!NG.store.loaded(R().COL) || (!NG.store.synced(R().COL) && !R().ready())) {
        return h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую…'));
      }
      if (!R().ready() || !R().has('bonus')) return [emptyState()];
      const F = (doc, list) => list.map((f) => R().field(doc, f));
      const lv = R().current('rating').levels;
      const b = R().current('bonus');
      const levelsText = `золотий ${U.num(lv.gold)}–100% · надійний ${U.num(lv.reliable)}–${U.num(lv.gold - 1)}% · звичайний ${U.num(lv.normal)}–${U.num(lv.reliable - 1)}% · проблемний 0–${U.num(lv.normal - 1)}%`;
      const gives = h('ul', { class: 'rating-gives-list' }, R().LEVELS.map((l) => h('li', { dataset: { level: l.id } }, NG.ratingUi.levelChip(l.id), ' ', NG.ratingUi.gives(l.id))));
      return [
        h('p', { class: 'rem-intro' }, 'Числа рейтингу класності й бонусів спільні для вас обох. Нове значення діє від дня зміни: події рейтингу до цього дня лишаються, як були; в історії видно, хто, що й коли змінив.'),
        row('Старт', 'Рейтинг нового клієнта (10.1). Межі — від 0 до 100%.', table(F('rating', ['start'])), 'start'),
        row('Події, які CRM фіксує сама', 'За датами в замовленні: здача, оплата, отримання матеріалів (10.2). Оплата — для кожної частини повного пакета окремо.',
          table(F('rating', ['events.closedScience', 'events.closedCourse', 'events.closedThesis', 'events.paidOnTime', 'events.payDays', 'events.payLate', 'events.payLateMax',
            'events.unpaid', 'events.unpaidDays', 'events.debtPaid', 'events.materialsOnTime', 'events.materialsLate', 'events.friendPaid', 'events.grade', 'events.cancelled'])), 'auto'),
        row('Події, які ставлять вручну', 'Кнопка «Подія рейтингу» в картці клієнта, з причиною (10.2). «Проблемний», знятий вручну, піднімає рейтинг до межі рівня «звичайний» (9.4).',
          table(F('rating', ['events.changedReq', 'events.conflict'])), 'manual'),
        row('Рівні', h('span', null, 'За рейтингом класності (11.3): ', h('span', { class: 'rating-levels-text' }, levelsText), '. Позначка «проблемний» — завжди рівень «проблемний», доки її не знімуть вручну.'),
          h('div', null, table(F('rating', ['levels.gold', 'levels.reliable', 'levels.normal'])), gives), 'levels'),
        row('Бонуси', `Знижки, ліміт ${U.num(b.limit)}%, купони і їхні строки (11). Купони, їхні строки й амбасадор уже діють у «Рефералці» (числа — на день нарахування купона). Знижки, купони й безкоштовні add-ons у замовленні CRM підбирає сама (11.7).`,
          table(F('bonus', ['discounts.gold', 'discounts.ambassador', 'discounts.friend', 'discounts.early', 'limit', 'coupon.addons', 'coupon.respondentsAs', 'coupon.sciencePct',
            'coupon.scienceMonths', 'coupon.courseUntil', 'ambassadorFriends', 'semester.spring', 'semester.autumn'])), 'bonus'),
        barEl,
        row('Історія змін', 'Усі зміни — від найновішої.', historyList(), 'history')
      ];
    }

    function draw(force) {
      if (draft.size && force !== true) return;
      const act = box.contains(document.activeElement) && document.activeElement.name ? document.activeElement.name : null;
      NG.ui.mount(box, content());
      bar();
      if (act) { const el = box.querySelector(`[name="${act}"]`); if (el) el.focus(); }
    }
    draw(true);
    const off = NG.store.on(R().COL, () => draw());
    box._destroy = off;
    return box;
  }

  NG.ratingSettings = { render, parse, show };
})(window.NG);
