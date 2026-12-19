/* ==========================================================================
   js/price/start.js — «Завантажити стартовий вміст» (ТЗ 25, зміна П9).
   Стартовий вміст — файл .json у папці NewGen-CRM поза `sait` (на GitHub
   не потрапляє: чисел і текстів сервісу в публічному коді немає, ТЗ 3.6).
   Етап 3: прайс, націнки, поділ доходу, каса, передоплата (документи
   settings/price, markups, split, cash, prepay — опис у js/price/model.js).
   На етапі 5 той самий спосіб додасть шаблони, цитати й правила співпраці.

   Як працює (П9): обираєш файл → CRM перевіряє його, показує, що додасть,
   і просить підтвердити. Додається лише те, чого в базі ще немає: розділ,
   якого немає, — цілком; у розділ, що вже є, — лише нові поля. Те, що вже є,
   не змінюється (зміни — у Налаштуваннях, з історією). Тож файл можна
   завантажити ще раз — нічого не зламається.
   Формат файлу: { app: 'newgen-crm', kind: 'start-content', stage, version,
   settings: { price, markups, … } }.
   Етап 4, крок 1 (зміна П9 від 12.12.2026): ще один файл — «startovyi-vmist-
   etap-4.json»: рейтинг класності (settings/rating) і бонуси (settings/bonus) —
   опис у js/rating/model.js; та сама кнопка, те саме вікно «що додасть».
   Етап 5, крок 1 (зміна П9): третій файл — «startovyi-vmist-etap-5.json»:
   шаблони повідомлень (settings/templates, додаток А), цитати
   (settings/quotes, додаток Б), правила співпраці у двох версіях
   (settings/rules, додаток В), числа премій (settings/premiums, 20.1–20.4)
   і довідка «Марта і ролі» (settings/roles, 19.2) — опис у js/texts/
   templates.js, rules.js і в instrumenty/make-start-5.js. Свої шаблони,
   нікнейм, посилання й нові версії правил файл не чіпає: у розділ, що вже
   є, додаються лише нові поля.
   Етап 3, крок 1 (новий файл).
   Етап 5, крок 2а: «Гугл-опитувальник під ключ» — у файлі етапу 3 ще ціна послуги
   (price → base → survey, грн) і поділ (split → survey { exec, other }). Обидва
   необов’язкові (старий файл теж приймається); якщо є — перевіряються, поділ —
   разом 100%. У розділах етапу 3, що вже є, CRM додає й нові вкладені поля
   (price → base → survey), а не лише нові поля верхнього рівня; ціна, задана
   в Налаштуваннях (зміни прайсу), вважається наявною. У вікні — словами:
   «гугл-опитувальник під ключ: [ціна] грн», «… [exec]% / [other]%» (числа — з файлу). surveyMissing() —
   у базі є прайс чи поділ без цієї послуги (підказка в «Копіях»).
   Оновлено: 17.12.2026 · Етап 5, крок 2а
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const P = () => NG.price;
  const FILE = 'startovyi-vmist-etap-3.json';
  const FILE4 = 'startovyi-vmist-etap-4.json';
  const FILE5 = 'startovyi-vmist-etap-5.json';
  /** Розділи етапу 5: шаблони, цитати, правила, премії, довідка 19.2. */
  const TEXT_DOCS = ['templates', 'quotes', 'rules', 'premiums', 'roles'];
  const TEXT_TITLES = { templates: 'Шаблони повідомлень', quotes: 'Цитати', rules: 'Правила співпраці', premiums: 'Премії', roles: 'Довідка «Марта і ролі»' };
  /** Усі розділи стартового вмісту: етап 3 (прайс…), етап 4 (рейтинг, бонуси) і етап 5 (тексти, премії). */
  const ALL = () => P().DOCS.concat(NG.rating.DOCS, TEXT_DOCS);
  const MAX_BYTES = 2 * 1024 * 1024;
  let busy = false;

  // ---------- Що має бути у файлі ----------
  const NUM = 'num';
  const MD = 'md';
  const MD0 = 'md?';
  const STR = 'str';
  const LIST = 'list';
  const NUM0 = 'num?'; // необов’язкове число (поля, що з’явилися пізніше: ціна гугл-опитувальника, крок 2а)
  const MONTH = 'month';
  const map = (ids, v) => Object.fromEntries(ids.map((i) => [i, v]));
  const PREMIUM_KEYS = ['closed1', 'closed2', 'closed3', 'closed4', 'closed5', 'noLate', 'grades', 'regulars', 'referrals', 'brought', 'executed'];
  const pair2 = { n: NUM, sum: NUM };
  function shapes() {
    const LV = NG.work.LEVELS.map((x) => x.id);
    const PK = NG.work.PACKAGES.map((x) => x.id);
    const UR = P().URGENCY.map((x) => x.id);
    const pair = { marko: NUM, nazik: NUM };
    return {
      price: {
        base: { course: map(LV, map(PK, NUM)), addons: map(P().ADDONS.map((a) => a.id), NUM), science: map(UR, NUM), sciencePresentation: map(UR, NUM), survey: NUM0 },
        texts: { coursesNote: STR, scienceNote: STR, packages: 'packages' }
      },
      markups: {
        works: map(P().WORKS.map((w) => w.id), { due: MD, periods: { early: MD0, late: MD, later: MD, extreme: MD, very: MD }, veryEnd: MD }),
        periods: { early: { pct: NUM }, late: { pct: NUM }, later: { pct: NUM }, extreme: { pct: NUM }, very: { mult: NUM } },
        terms: { deadline: { pct: NUM }, season: { pct: NUM, months: NUM, monthsMaster: NUM }, month: { pct: NUM, months: NUM }, weeks2: { pct: NUM, days: NUM } },
        minDays: NUM, roundUsd: NUM, earlyDays: NUM, extremeDays: NUM
      },
      split: {
        course: { first: { exec: NUM, brought: NUM, other: NUM }, repeat: { exec: NUM, other: NUM, kasa: NUM } },
        science: { markoMarko: pair, kasaNazikMarko: NUM, kasaRepeat: NUM, ratio: map(UR, pair), roundNazik: NUM, nazikExec: { exec: NUM, brought: NUM, marko: NUM } },
        personal: pair, addons: { did: NUM, other: NUM }, respondents: pair, paidEdits: { did: NUM },
        survey: { optional: true, shape: { exec: NUM, other: NUM } }
      },
      cash: { reserveStart: NUM, reserveMonths: NUM, normal: { marko: NUM, nazik: NUM, blackDay: NUM }, economy: { marko: NUM, nazik: NUM, blackDay: NUM } },
      prepay: { science: { delays: NUM, unpaid: NUM }, course23: { delays: NUM, unpaid: NUM }, thesis: { delays: NUM, unpaid: NUM }, roundTo: NUM },
      // Етап 4 (js/rating/model.js)
      rating: {
        base: {
          start: NUM,
          events: map(['closedScience', 'closedCourse', 'closedThesis', 'paidOnTime', 'payDays', 'materialsOnTime', 'friendPaid', 'grade', 'debtPaid',
            'payLate', 'payLateMax', 'unpaid', 'unpaidDays', 'materialsLate', 'cancelled', 'changedReq', 'conflict'], NUM),
          levels: { gold: NUM, reliable: NUM, normal: NUM }
        },
        changes: LIST
      },
      bonus: {
        base: {
          discounts: { gold: NUM, ambassador: NUM, friend: NUM, early: NUM }, limit: NUM,
          coupon: { addons: NUM, respondentsAs: NUM, sciencePct: NUM, scienceMonths: NUM, courseUntil: MD }, ambassadorFriends: NUM
        },
        changes: LIST
      },
      // Етап 5 (js/texts/templates.js, rules.js; instrumenty/make-start-5.js)
      templates: { base: checkTemplates, changes: LIST },
      quotes: { items: checkQuotes },
      rules: { title: STR, versions: checkVersions },
      premiums: {
        base: { payoutMonth: MONTH, excellentPct: NUM, milestones: map(PREMIUM_KEYS, pair2), strong: { avgMonths: NUM, bronze: pair2, silver: pair2, gold: pair2 } },
        changes: LIST
      },
      roles: { title: STR, items: checkStrList }
    };
  }
  // ---------- Перевірки розділів етапу 5 (функція-взірець: (значення, де, помилки)) ----------
  function checkTemplates(v, where, errs) {
    if (!isObj(v) || !Array.isArray(v.groups) || !Array.isArray(v.order) || !isObj(v.items) || !v.order.length) { errs.push(where); return; }
    const gids = v.groups.map((g) => (isObj(g) ? g.id : null));
    if (gids.some((g) => !okStr(g)) || new Set(gids).size !== gids.length) errs.push(where + ' → groups');
    if (new Set(v.order).size !== v.order.length || v.order.some((id) => !v.items[id]) || Object.keys(v.items).some((id) => !v.order.includes(id))) errs.push(where + ' → order');
    Object.keys(v.items).forEach((id) => {
      const t = v.items[id];
      const w = where + ' → items → ' + id;
      if (!isObj(t) || !okStr(t.num) || !okStr(t.title) || !okStr(t.rec) || !gids.includes(t.group) || (t.note != null && typeof t.note !== 'string')) { errs.push(w); return; }
      if (!Array.isArray(t.parts) || !t.parts.length || t.parts.some((p) => !isObj(p) || typeof (p.label == null ? '' : p.label) !== 'string' || !okStr(p.marta) || !okStr(p.nazik))) errs.push(w + ' → parts');
    });
  }
  function checkQuotes(v, where, errs) {
    if (!isObj(v) || !Object.keys(v).length) { errs.push(where); return; }
    Object.keys(v).forEach((k) => {
      const q = v[k];
      if (!isObj(q) || typeof q.n !== 'number' || !okStr(q.text) || !okStr(q.author)) errs.push(where + ' → ' + k);
    });
  }
  function checkVersions(v, where, errs) {
    if (!isObj(v) || !Object.keys(v).length) { errs.push(where); return; }
    Object.keys(v).forEach((k) => {
      const x = v[k];
      if (!/^\d{4}-\d\d-\d\d$/.test(k) || !isObj(x) || x.date !== k || !okStr(x.text)) errs.push(where + ' → ' + k);
    });
  }
  function checkStrList(v, where, errs) { if (!Array.isArray(v) || !v.length || v.some((x) => !okStr(x))) errs.push(where); }
  // Відсотки, які разом мають давати 100
  const SUM100 = {
    split: ['course.first', 'course.repeat', 'science.markoMarko', 'science.nazikExec', 'personal', 'addons', 'respondents', 'paidEdits', 'survey']
  };

  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  function okMd(v) {
    if (typeof v !== 'string' || !/^\d\d-\d\d$/.test(v)) return false;
    const m = Number(v.slice(0, 2));
    const d = Number(v.slice(3));
    return m >= 1 && m <= 12 && d >= 1 && d <= [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  }
  const okStr = (v) => typeof v === 'string' && v.trim().length > 0;
  /** Перевірка значення за взірцем; помилки — шляхи «price → base → …». */
  function check(v, shape, path, errs) {
    const where = path.join(' → ');
    if (typeof shape === 'function') { shape(v, where, errs); return; }
    if (shape === MONTH) { if (!Number.isInteger(v) || v < 1 || v > 12) errs.push(where); return; }
    if (shape === NUM) { if (typeof v !== 'number' || !isFinite(v) || v < 0) errs.push(where); return; }
    if (shape === NUM0) { if (v !== undefined && (typeof v !== 'number' || !isFinite(v) || v <= 0)) errs.push(where); return; }
    if (isObj(shape) && shape.optional === true && isObj(shape.shape)) { if (v !== undefined) check(v, shape.shape, path, errs); return; }
    if (shape === MD) { if (!okMd(v)) errs.push(where); return; }
    if (shape === MD0) { if (v !== null && !okMd(v)) errs.push(where); return; }
    if (shape === STR) { if (!okStr(v)) errs.push(where); return; }
    if (shape === LIST) { if (!Array.isArray(v)) errs.push(where); return; }
    if (shape === 'packages') {
      if (!Array.isArray(v) || !v.length || v.some((p) => !isObj(p) || !okStr(p.title) || !okStr(p.text) || !Array.isArray(p.items) ||
        p.items.some((it) => !isObj(it) || !okStr(it.head) || !okStr(it.text)))) errs.push(where);
      return;
    }
    if (!isObj(v)) { errs.push(where); return; }
    Object.keys(shape).forEach((k) => check(v[k], shape[k], path.concat(k), errs));
  }
  const TITLE = (id) => P().DOC_TITLES[id] || NG.rating.DOC_TITLES[id] || TEXT_TITLES[id] || id;
  /** Назва з малої літери в тексті («довідка «Марта і ролі»»). */
  const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const IN_MONTH = ['січні', 'лютому', 'березні', 'квітні', 'травні', 'червні', 'липні', 'серпні', 'вересні', 'жовтні', 'листопаді', 'грудні'];

  /** Текст файлу → { stage, version, settings } або помилка з поясненням. */
  function parse(text) {
    let f = null;
    try { f = JSON.parse(text); } catch (e) { throw new Error('Це не файл стартового вмісту NewGen CRM (не вдалося прочитати).'); }
    if (!isObj(f) || f.app !== 'newgen-crm' || f.kind !== 'start-content' || !isObj(f.settings)) throw new Error('Це не файл стартового вмісту NewGen CRM.');
    const sh = shapes();
    const unknown = Object.keys(f.settings).filter((id) => !sh[id]);
    if (unknown.length) throw new Error(`У файлі є розділи, яких ця версія CRM ще не знає (${unknown.join(', ')}). Онови сторінку й спробуй ще раз.`);
    const errs = [];
    Object.keys(f.settings).forEach((id) => check(f.settings[id], sh[id], [id], errs));
    Object.keys(SUM100).forEach((id) => {
      if (!f.settings[id]) return;
      SUM100[id].forEach((pth) => {
        const o = NG.store.getPath(f.settings[id], pth);
        if (isObj(o) && Object.values(o).reduce((s, x) => s + (Number(x) || 0), 0) !== 100) errs.push(`${id} → ${pth.split('.').join(' → ')} (разом не 100%)`);
      });
    });
    // Рейтинг (Е4-15): межі рівнів — по зростанню, не більше 100%
    const lv = f.settings.rating && f.settings.rating.base && f.settings.rating.base.levels;
    if (lv && !(lv.normal < lv.reliable && lv.reliable < lv.gold && lv.gold <= 100)) errs.push('rating → base → levels (межі рівнів мають зростати й не перевищувати 100%)');
    if (errs.length) throw new Error('Файл пошкоджений: немає або неправильне значення ' + errs.slice(0, 3).map((x) => `«${x}»`).join(', ') + (errs.length > 3 ? ` і ще ${errs.length - 3}` : '') + '.');
    if (!Object.keys(f.settings).length) throw new Error('У файлі немає стартового вмісту.');
    return { stage: f.stage || '', version: String(f.version || ''), settings: f.settings };
  }

  // ---------- Що додасть ----------
  const META = ['id', 'createdAt', 'createdBy', 'updatedAt', 'updatedBy', 'deletedAt', 'history', 'loaded'];
  /**
   * Нові вкладені поля розділу етапу 3 (крок 2а): шляхи 'base.survey', яких у базі ще немає.
   * Ціна, задана в Налаштуваннях (зміни прайсу з таким полем), — уже є.
   */
  function deepNew(id, cur, data) {
    const out = [];
    const changed = id === 'price' ? new Set((cur.changes || []).map((c) => c && c.f).filter(Boolean)) : new Set();
    const walk = (c, d, path) => {
      Object.keys(d).forEach((k) => {
        const p = path.concat(k);
        const cv = isObj(c) ? c[k] : undefined;
        if (cv === undefined) {
          if (!(id === 'price' && p[0] === 'base' && changed.has(p.slice(1).join('.')))) out.push(p.join('.'));
          return;
        }
        if (isObj(d[k]) && isObj(cv)) walk(cv, d[k], p);
      });
    };
    Object.keys(data).forEach((k) => { if (!META.includes(k) && isObj(data[k]) && isObj(cur[k])) walk(cur[k], data[k], [k]); });
    return out;
  }

  /** [{ id, action: add | extend | same, keys, deep }] — у порядку розділів етапу. */
  function plan(file) {
    const order = ALL().concat(Object.keys(file.settings).filter((id) => !ALL().includes(id)));
    return order.filter((id) => file.settings[id]).map((id) => {
      const cur = NG.store.get(P().COL, id);
      const data = file.settings[id];
      if (!cur) return { id, action: 'add', data };
      const keys = Object.keys(data).filter((k) => !META.includes(k) && cur[k] === undefined);
      // У розділах етапу 3 — ще й нові вкладені поля (ціна гугл-опитувальника, крок 2а)
      const deep = P().DOCS.includes(id) ? deepNew(id, cur, data) : [];
      return keys.length || deep.length ? { id, action: 'extend', keys, deep, data } : { id, action: 'same', data };
    });
  }

  /** Що саме доповнить: слова для поля (гугл-опитувальник — «[ціна] грн», «[exec]% / [other]%» з файлу) або шлях. */
  function extendText(id, k, data) {
    if (id === 'price' && k === 'base.survey') return `гугл-опитувальник під ключ: ${U.money(data.base.survey, 'UAH')}`;
    if (id === 'split' && k === 'survey' && isObj(data.survey)) return `гугл-опитувальник під ключ: ${U.num(data.survey.exec)}% / ${U.num(data.survey.other)}%`;
    return k;
  }

  /** У базі є прайс чи поділ, а гугл-опитувальника під ключ у них ще немає (крок 2а). */
  function surveyMissing() {
    const pr = NG.store.get(P().COL, 'price');
    const sp = NG.store.get(P().COL, 'split');
    if (!pr && !sp) return false;
    const noPrice = pr && !pr.deletedAt && !(Number(((pr.base || {}).survey)) > 0) && !(pr.changes || []).some((c) => c && c.f === 'survey');
    const noSplit = sp && !sp.deletedAt && !P().surveySplit(sp);
    return !!(noPrice || noSplit);
  }

  /** Короткий опис розділу для вікна підтвердження. */
  function summary(id, d) {
    const leaves = (o) => (isObj(o) ? Object.values(o).reduce((s, x) => s + leaves(x), 0) : typeof o === 'number' ? 1 : 0);
    if (id === 'price') {
      const b = d.base;
      return `курсові й дипломи — ${leaves(b.course)} цін, add-ons — ${leaves(b.addons)}, наукові роботи — ${leaves(b.science)}, презентації до наукових — ${leaves(b.sciencePresentation)}` +
        (b.survey > 0 ? `, гугл-опитувальник під ключ — ${U.money(b.survey, 'UAH')}` : '') + '; що входить у пакети';
    }
    if (id === 'markups') {
      return `періоди запису для ${Object.keys(d.works).length} робіт, ${Object.keys(d.terms).length} варіанти строку, ранній тариф (${d.earlyDays} днів на тему й методичку), мінімальний строк ${P().daysText(d.minDays)}, округлення до ${d.roundUsd} USD`;
    }
    if (id === 'split') return 'курсові й дипломи, наукові роботи, add-ons, залучення респондентів, платні правки, особисті клієнти Марка' + (isObj(d.survey) ? `, гугл-опитувальник під ключ (${U.num(d.survey.exec)}% / ${U.num(d.survey.other)}%)` : '');
    if (id === 'cash') return `стартовий ліміт резерву ${U.money(d.reserveStart, 'UAH')}, звичайний і економний розподіл`;
    if (id === 'prepay') return 'передоплата для проблемних клієнтів: наукові, курсові 2–3 курсу, бакалаврські й магістерські';
    if (id === 'rating') {
      const b = d.base;
      return `кожен клієнт стартує з ${U.num(b.start)}%; ${Object.keys(b.events).length} чисел подій рейтингу; рівні: золотий від ${U.num(b.levels.gold)}%, надійний від ${U.num(b.levels.reliable)}%, звичайний від ${U.num(b.levels.normal)}%`;
    }
    if (id === 'bonus') {
      const b = d.base;
      return `знижки (золотий ${U.num(b.discounts.gold)}%, амбасадор ${U.num(b.discounts.ambassador)}%, друг ${U.num(b.discounts.friend)}%, ранній запис ${U.num(b.discounts.early)}%), разом не більше ${U.num(b.limit)}%, купони і їхні строки, амбасадор — від ${U.num(b.ambassadorFriends)} друзів`;
    }
    if (id === 'templates') {
      const n = d.base.order.length;
      return `${n} ${U.plural(n, ['шаблон', 'шаблони', 'шаблонів'])}, кожен у двох версіях — від Марти й від Назіка`;
    }
    if (id === 'quotes') {
      const n = Object.keys(d.items).length;
      return `${n} ${U.plural(n, ['цитата', 'цитати', 'цитат'])} з автором і джерелом`;
    }
    if (id === 'rules') {
      const ds = Object.keys(d.versions).sort().map((k) => 'від ' + U.dateShort(k));
      return (ds.length > 1 ? 'версії ' : 'версія ') + (ds.length > 1 ? ds.slice(0, -1).join(', ') + ' і ' + ds[ds.length - 1] : ds[0]);
    }
    if (id === 'premiums') {
      const n = Object.keys(d.base.milestones).length;
      return `${n} milestones і три рівні сильного місяця; виплата — у ${IN_MONTH[d.base.payoutMonth - 1]}`;
    }
    if (id === 'roles') {
      const n = d.items.length;
      return `${n} ${U.plural(n, ['пункт', 'пункти', 'пунктів'])} про те, хто що пише в чаті`;
    }
    return '';
  }

  function planRow(a) {
    const title = TITLE(a.id);
    if (a.action === 'same') {
      return h('li', { class: 'start-item is-same', dataset: { doc: a.id, action: a.action } },
        h('div', { class: 'start-item-head' }, NG.icon('check', { size: 'sm' }), h('strong', null, title), h('span', { class: 'muted' }, '— уже є, не змінюю')));
    }
    const what = a.action === 'add' ? 'додам' : 'доповню: ' + a.keys.concat(a.deep || []).map((k) => extendText(a.id, k, a.data)).join('; ');
    let details = null;
    if (a.action === 'add' && P().DOCS.includes(a.id) && NG.priceUi && NG.priceUi.preview) {
      const box = h('div', { class: 'start-preview' });
      details = h('details', { class: 'start-details' }, h('summary', null, 'Показати значення'), box);
      details.addEventListener('toggle', () => { if (details.open && !box.firstChild) NG.ui.mount(box, NG.priceUi.preview(a.id, a.data)); });
    }
    return h('li', { class: 'start-item is-' + a.action, dataset: { doc: a.id, action: a.action } },
      h('div', { class: 'start-item-head' }, NG.icon('plus', { size: 'sm' }), h('strong', null, title), h('span', null, '— ' + what)),
      a.action === 'add' ? h('div', { class: 'start-item-sub muted' }, summary(a.id, a.data)) : null,
      details);
  }

  // ---------- Запис ----------
  async function apply(file, name, steps) {
    const loaded = { file: name, version: file.version, stage: file.stage };
    const adds = steps.filter((a) => a.action === 'add').map((a) => ({ id: a.id, data: Object.assign({}, JSON.parse(JSON.stringify(a.data)), { loaded }) }));
    if (adds.length) await NG.store.createMissing(P().COL, adds);
    steps.filter((a) => a.action === 'extend').forEach((a) => {
      const ch = {};
      a.keys.forEach((k) => { ch[k] = JSON.parse(JSON.stringify(a.data[k])); });
      // Вкладені поля — шляхом через крапку: решта розділу не змінюється (крок 2а)
      (a.deep || []).forEach((k) => { ch[k] = JSON.parse(JSON.stringify(NG.store.getPath(a.data, k))); });
      NG.store.update(P().COL, a.id, ch, NG.store.entry('load', null, { file: name, version: file.version, keys: a.keys.concat(a.deep || []) }));
    });
  }

  async function waitSynced() {
    for (let i = 0; i < 40 && !NG.store.synced(P().COL); i++) await new Promise((r) => setTimeout(r, 250));
    return NG.store.synced(P().COL);
  }

  /** Вікно вибору файлу → File або null (закрили). */
  function choose() {
    return new Promise((resolve) => {
      const input = h('input', { type: 'file', accept: '.json,application/json', class: 'start-file', hidden: true });
      let done = false;
      const finish = (f) => { if (done) return; done = true; input.remove(); resolve(f || null); };
      input.addEventListener('change', () => finish(input.files && input.files[0]));
      input.addEventListener('cancel', () => finish(null));
      document.body.appendChild(input);
      input.click();
    });
  }

  /** Кнопка «Завантажити стартовий вміст». Повертає true, якщо щось додано. */
  async function run() {
    if (busy) return false;
    busy = true;
    try {
      const f = await choose();
      if (!f) return false;
      if (f.size > MAX_BYTES) throw new Error('Файл завеликий для стартового вмісту — перевір, що обрано правильний файл.');
      const file = parse(await f.text());
      if (!(await waitSynced())) throw new Error('Дані ще не завантажилися з бази. Перевір інтернет і спробуй за хвилину.');
      const steps = plan(file);
      const todo = steps.filter((a) => a.action !== 'same');
      const head = `Файл «${f.name}»` + (file.stage ? ` — етап ${file.stage}` : '') + (file.version ? `, версія від ${U.dateShort(file.version) || file.version}` : '') + '.';
      if (!todo.length) {
        await NG.ui.confirm({ title: 'Усе вже є', text: head + ' У CRM уже є все з цього файлу — нічого не додаю.', body: h('ul', { class: 'start-list' }, steps.map(planRow)), confirmText: 'Зрозуміло', cancelText: 'Закрити' });
        return false;
      }
      const ok = await NG.ui.confirm({
        title: 'Завантажити стартовий вміст?',
        text: head + ' CRM додасть лише те, чого ще немає; те, що вже є, не змінить.',
        body: h('div', { class: 'start-body' }, h('ul', { class: 'start-list' }, steps.map(planRow)),
          h('p', { class: 'muted start-note' }, todo.some((a) => TEXT_DOCS.includes(a.id))
            ? 'Потім тексти шаблонів змінюються в Налаштуваннях → «Шаблони», правила — у «Правилах».'
            : todo.some((a) => NG.rating.DOCS.includes(a.id))
              ? 'Потім числа рейтингу й бонусів змінюються в Налаштуваннях → «Рейтинг», з історією змін.'
              : 'Потім ціни змінюються в Налаштуваннях → «Прайс», з історією змін.')),
        confirmText: 'Додати', cancelText: 'Не зараз'
      });
      if (!ok) return false;
      await apply(file, f.name, todo);
      NG.ui.toast('Стартовий вміст додано: ' + todo.map((a) => lc(TITLE(a.id))).join(', ') + '.', { type: 'success', duration: 6000 });
      return true;
    } catch (e) {
      console.warn('стартовий вміст', e);
      NG.ui.toast(e && e.code ? `Не вдалося зберегти: потрібен інтернет (${e.code}).` : (e.message || 'Не вдалося завантажити файл.'), { type: 'error', duration: 12000 });
      return false;
    } finally {
      busy = false;
    }
  }

  /** Що вже завантажено: [{ id, title, at, by }] (at — '' , якщо ще немає). */
  function status() {
    return ALL().map((id) => {
      const d = NG.store.get(P().COL, id);
      return { id, title: TITLE(id), at: d ? d.createdAt || '' : '', by: d ? d.createdBy || '' : '', file: d && d.loaded ? d.loaded.file : '' };
    });
  }

  /** Чи завантажено все (етапи 3, 4 і 5; з кроку 2а етапу 5 — і ціна й поділ гугл-опитувальника). */
  const complete = () => ALL().every((id) => { const d = NG.store.get(P().COL, id); return !!d && !d.deletedAt; }) && !surveyMissing();

  NG.startContent = { FILE, FILE4, FILE5, TEXT_DOCS, TEXT_TITLES, run, parse, plan, apply, status, summary, complete, surveyMissing, get busy() { return busy; } };
})(window.NG);
