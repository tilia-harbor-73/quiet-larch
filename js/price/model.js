/* ==========================================================================
   js/price/model.js — прайс, націнки, поділ доходу, каса й передоплата як
   дані (ТЗ 12–16, 25): лише розрахунки, без екранів. Екрани — розділ «Прайс»
   (js/pages/price.js) і Налаштування → «Прайс» (js/pages/settings-price.js).

   Числа в публічному коді не пишемо (рішення плану етапу 3): вони приходять
   у базу з файлу стартового вмісту (js/price/start.js, зміна П9) і далі
   змінюються в Налаштуваннях. Документи колекції settings (спільні для обох):
   • price — base { course { c2|c3|bachelor|master: { all, standart, theory,
     empirics } } (USD, 12.2), addons { questionnaire, extraSend, revisions,
     presentation (базова ціна презентації, 12.5а), respondents } (USD, 12.5),
     science { normal, urgent, very } (грн, 12.6), sciencePresentation
     { normal, urgent, very } (грн, 12.6) }; texts { coursesNote (12.3),
     packages (12.4: [{ title, text, items [{ head, text }] }]), scienceNote
     (12.8) }; changes — зміни цін [{ id, from (дата, з якої діє), f (поле,
     напр. 'course.c3.standart'), was, to, by, at }] (через arrayUnion — одночасні
     зміни Марка й Назіка не затирають одна одну).
     Ціна на дату запису (12.1): base + усі зміни з from ≤ дати, по черзі.
     Нова ціна діє для замовлень із датою запису від дня зміни (план етапу 3).
   • markups — works { course23|bachTheory|bachEmp|mastTheory|mastEmp: { due
     ('ММ-ДД'), periods { early (null — «від вступу»), late, later, extreme,
     very: 'ММ-ДД' — початок періоду }, veryEnd } } (13.2, 13.4); periods
     { early|late|later|extreme: { pct }, very: { mult } }; terms { deadline,
     season (+ months, monthsMaster), month (+ months), weeks2 (+ days) }
     (13.6); minDays (13.10), roundUsd (13.7), earlyDays (13.2а), extremeDays
     (13.11). Розрахунок періоду й ціни — кроки 2–3 етапу 3.
   • split — course { first { exec, brought, other }, repeat { exec, other,
     kasa } } (14.1–14.4); science { markoMarko { marko, nazik }, kasaNazikMarko,
     kasaRepeat, ratio { normal|urgent|very: { marko, nazik } }, roundNazik,
     nazikExec { exec, brought, marko } } (12.7, 14.5); personal { marko,
     nazik } (1.9); addons { did, other }, respondents { marko, nazik },
     paidEdits { did } (14.6). Розрахунок поділу — крок 4.
   • cash — reserveStart (грн), reserveMonths, normal / economy { marko,
     nazik, blackDay } (решта — на витрати; якщо витрати більші — залишок
     ділиться в тій самій пропорції, 15.4–15.5). Крок 7.
   • prepay — science / course23 / thesis { delays, unpaid } (%), roundTo
     (16.9–16.10). Крок 5.
   Етап 3, крок 1 (новий файл).
   Етап 5, крок 2а: «Гугл-опитувальник під ключ» (зміна до ТЗ від 16.12.2026,
   розділ 12) — у price.base ще й survey (ціна послуги, грн; зміни — як у всіх
   цін, поле 'survey'); у split — survey { exec, other } (% тому, хто робить, і
   іншому; каса — 0). Обидва числа — з файлу стартового вмісту етапу 3; поки їх
   немає, ціну й поділ вписують вручну (або задають у Налаштуваннях).
   Оновлено: 17.12.2026 · Етап 5, крок 2а
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const W = () => NG.work;
  const S = () => NG.store;
  const COL = 'settings';
  const DOCS = ['price', 'markups', 'split', 'cash', 'prepay'];
  const DOC_TITLES = { price: 'Прайс', markups: 'Націнки', split: 'Поділ доходу', cash: 'Каса', prepay: 'Передоплата' };

  const doc = (id) => S().get(COL, id);
  const has = (id) => !!(doc(id) && !doc(id).deletedAt);
  const ready = () => S().loaded(COL);
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const get = (o, f) => S().getPath(o || {}, f);

  // ---------- Назви (ТЗ 12.5, 12.6, 13.2, 2.9) ----------
  // Add-ons — у порядку таблиці 12.5
  const ADDONS = [
    { id: 'questionnaire', label: 'Створення готового гугл-опитувальника', short: 'Гугл-опитувальник' },
    { id: 'extraSend', label: 'Позапланове надсилання частин роботи', short: 'Позапланове надсилання частин' },
    { id: 'revisions', label: 'Внесення правок від наукового керівника (за всі правки одразу)', short: 'Правки керівника' },
    { id: 'presentation', label: 'Презентація', short: 'Презентація' },
    { id: 'respondents', label: 'Залучення респондентів', short: 'Залучення респондентів' }
  ];
  // Терміновість наукових — як у таблиці 12.6
  const URGENCY = [
    { id: 'normal', label: 'звичайно', note: 'день очікування' },
    { id: 'urgent', label: 'терміново', note: 'за ніч' },
    { id: 'very', label: 'дуже терміново', note: 'кидає все і робить' }
  ];
  // Періоди запису (13.2) і їхні фіксовані кольори (2.9; css/base.css — --season-*)
  const PERIODS = [
    { id: 'early', label: 'ранній', color: 'зелений' },
    { id: 'late', label: 'запізнілий', color: 'жовтий' },
    { id: 'later', label: 'пізній', color: 'помаранчевий' },
    { id: 'extreme', label: 'екстрений', color: 'червоний' },
    { id: 'very', label: 'дуже екстрений', color: 'темно-бордовий' }
  ];
  // Роботи таблиці 13.2
  const WORKS = [
    { id: 'course23', label: 'курсова 2–3 курсу' },
    { id: 'bachTheory', label: 'бакалаврська theory only (курсова 4 курсу)' },
    { id: 'bachEmp', label: 'бакалаврська empirica only' },
    { id: 'mastTheory', label: 'магістерська theory only (курсова магістратури)' },
    { id: 'mastEmp', label: 'магістерська empirica only' }
  ];
  // Строки (13.6) — ті самі коди, що й у замовленні (js/orders/work.js)
  const TERMS = ['deadline', 'season', 'month', 'weeks2'];

  /** Поля прайсу, які змінюються в Налаштуваннях: { f, group, cur, label }. */
  function fields() {
    const out = [];
    W().LEVELS.forEach((l) => W().PACKAGES.forEach((p) => out.push({ f: `course.${l.id}.${p.id}`, group: 'course', cur: 'USD', label: `${U.cap(l.label)} ${p.label}` })));
    ADDONS.forEach((a) => out.push({ f: `addons.${a.id}`, group: 'addons', cur: 'USD', label: a.short }));
    URGENCY.forEach((u) => out.push({ f: `science.${u.id}`, group: 'science', cur: 'UAH', label: `Наукова, ${u.label}` }));
    URGENCY.forEach((u) => out.push({ f: `sciencePresentation.${u.id}`, group: 'sciencePresentation', cur: 'UAH', label: `Презентація до наукової, ${u.label}` }));
    out.push({ f: 'survey', group: 'survey', cur: 'UAH', label: 'Гугл-опитувальник під ключ' });
    return out;
  }
  const field = (f) => fields().find((x) => x.f === f) || { f, label: f, cur: '' };

  // ---------- Прайс на дату (12.1) ----------
  /** Зміни цін за порядком: дата, з якої діє, потім час зміни. */
  function changes() {
    const d = doc('price');
    return ((d && d.changes) || []).filter((c) => c && c.f && c.from)
      .slice().sort((a, b) => a.from.localeCompare(b.from) || String(a.at || '').localeCompare(String(b.at || '')));
  }
  /** Прайс, що діє для замовлення з датою запису day ('РРРР-ММ-ДД'); null — прайс ще не завантажено. */
  function at(day) {
    const d = doc('price');
    if (!d || !d.base) return null;
    const v = clone(d.base);
    const upto = day || U.today();
    changes().forEach((c) => { if (c.from <= upto) S().setPath(v, c.f, c.to); });
    return v;
  }
  const current = () => at(U.today());
  /** Ціна гугл-опитувальника під ключ на дату запису (грн) або null — у прайсі її ще немає (крок 2а). */
  function surveyAt(day) {
    const v = at(day);
    const x = v ? Number(v.survey) : NaN;
    return x > 0 ? x : null;
  }
  /** Поділ гугл-опитувальника: { exec, other } (%) або null — у базі ще немає (крок 2а). */
  function surveySplit(splitDoc) {
    const s = (splitDoc || doc('split') || {}).survey;
    return s && typeof s === 'object' && Number(s.exec) + Number(s.other) === 100 ? { exec: Number(s.exec), other: Number(s.other) } : null;
  }
  /** Остання дата, з якої щось змінилося (або '' — ціни як у стартовому вмісті). */
  function lastChange() {
    const list = changes().filter((c) => c.from <= U.today());
    return list.length ? list[list.length - 1].from : '';
  }

  /** '170', '170,5' → 170.5; не число, нуль чи більше двох знаків після коми — null. */
  function parseMoney(s) {
    const t = String(s == null ? '' : s).trim().replace(/\s+/g, '').replace(',', '.');
    if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
    const n = Number(t);
    return n > 0 ? n : null;
  }

  /**
   * Нові ціни (Налаштування → «Прайс»): list — [{ f, to }]. Діють для замовлень
   * із датою запису від сьогодні; старі замовлення — за старими цінами (12.1).
   * Повертає кількість змінених цін.
   */
  function setPrices(list) {
    const cur = current();
    if (!cur) return 0;
    const day = U.today();
    const me = NG.session.state.person;
    const now = new Date().toISOString();
    const items = list.filter((x) => x && x.f && typeof x.to === 'number' && get(cur, x.f) !== x.to)
      .map((x) => ({ id: U.uid(), from: day, f: x.f, was: get(cur, x.f) == null ? null : get(cur, x.f), to: x.to, by: me, at: now }));
    if (!items.length) return 0;
    S().update(COL, 'price', {}, S().entry('price', items.map((x) => ({ f: x.f, from: x.was, to: x.to })), { since: day }), { union: { changes: items } });
    return items.length;
  }

  // ---------- Націнки (13.2, 13.6) — для показу ----------
  const MONTHS_GEN = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
  /** '05-01' → '1 травня'. */
  const mdLong = (md) => (/^\d\d-\d\d$/.test(md || '') ? `${Number(md.slice(3))} ${MONTHS_GEN[Number(md.slice(0, 2)) - 1]}` : '');
  /** '06-01' → '1.06' (як у таблиці 13.2). */
  const mdShort = (md) => (/^\d\d-\d\d$/.test(md || '') ? `${Number(md.slice(3))}.${md.slice(0, 2)}` : '');
  /** День перед 'ММ-ДД' (у році без 29 лютого): '03-01' → '02-28'. */
  function mdBefore(md) {
    const t = new Date(Date.UTC(2027, Number(md.slice(0, 2)) - 1, Number(md.slice(3)) - 1));
    return `${U.pad(t.getUTCMonth() + 1)}-${U.pad(t.getUTCDate())}`;
  }
  /** Межі періоду для таблиці: '1.06 – 30.11', '1.12 – кінець лютого', 'від вступу до 30.06'. */
  function periodRange(work, pid) {
    const ids = PERIODS.map((p) => p.id);
    const i = ids.indexOf(pid);
    const start = work.periods[pid];
    const end = pid === 'very' ? work.veryEnd : mdBefore(work.periods[ids[i + 1]]);
    const endText = end === '02-28' ? 'кінець лютого' : mdShort(end);
    if (!start) return `від вступу до ${endText}`;
    return `${mdShort(start)} – ${endText}`;
  }
  /** 'Здача до' роботи: '1 травня'; емпірика магістерської — від року вступу (13.3). */
  const dueText = (id, work) => mdLong(work.due) + (id === 'mastEmp' ? ' наступного року після вступу' : '');
  /** Націнка періоду: '0%', '+10%', '× 2'. */
  function periodValue(m, pid) {
    const p = ((m || {}).periods || {})[pid] || {};
    if (p.mult != null) return '× ' + U.num(p.mult);
    if (p.pct == null) return '';
    return (p.pct > 0 ? '+' : '') + U.num(p.pct) + '%';
  }
  const pctText = (n) => (n > 0 ? '+' : '') + U.num(n) + '%';
  /** 14 → '2 тижні', 10 → '10 днів'. */
  function daysText(n) {
    if (n % 7 === 0) { const w = n / 7; return `${w} ${U.plural(w, ['тиждень', 'тижні', 'тижнів'])}`; }
    return `${n} ${U.plural(n, ['день', 'дні', 'днів'])}`;
  }
  /** 3 → '3 місяці', 4.5 → '4,5 місяця', 1 → 'місяць'. */
  function monthsText(n) {
    if (n === 1) return 'місяць';
    if (n % 1) return `${U.num(n)} місяця`;
    return `${n} ${U.plural(n, ['місяць', 'місяці', 'місяців'])}`;
  }

  // ---------- Поділ (12.6, 12.7, 14.2) — для показу ----------
  /**
   * Наукова робота з прайсу, виконує Марко (12.7): repeat — повторна, за
   * рекомендацією або клієнт прийшов сам (у касу 15%), інакше — привів Назік
   * (10%). Каса — рівно свій відсоток, частка Назіка — до найближчих 5 грн,
   * Марко отримує решту. → { kasa, marko, nazik } або null.
   * splitDoc — поділ (за замовчуванням — з бази; у вікні стартового вмісту — з файлу).
   */
  function scienceMarko(price, urgency, repeat, splitDoc) {
    const sp = (splitDoc || doc('split') || {}).science;
    if (!sp || !(price > 0) || !sp.ratio || !sp.ratio[urgency]) return null;
    const kasa = Math.round(price * (repeat ? sp.kasaRepeat : sp.kasaNazikMarko)) / 100;
    const rest = price - kasa;
    const r = sp.ratio[urgency];
    const step = sp.roundNazik || 1;
    const nazik = Math.round((rest * r.nazik / (r.marko + r.nazik)) / step) * step;
    return { kasa, marko: Math.round((rest - nazik) * 100) / 100, nazik };
  }
  /** Таблиця 14.2 із відсотків поділу: [{ brought, exec, marko, nazik, kasa }]. */
  function courseTable(sp) {
    const c = (sp || {}).course;
    if (!c || !c.first || !c.repeat) return [];
    const f = c.first;
    const r = c.repeat;
    const row = (brought, exec) => {
      const v = { marko: 0, nazik: 0, kasa: 0 };
      v[exec] += f.exec;
      v[brought] += f.brought;
      v[exec === 'marko' ? 'nazik' : 'marko'] += f.other;
      return Object.assign({ brought, exec }, v);
    };
    return [row('marko', 'marko'), row('nazik', 'marko'), row('marko', 'nazik'), row('nazik', 'nazik'),
      { brought: 'repeat', exec: 'marko', marko: r.exec, nazik: r.other, kasa: r.kasa },
      { brought: 'repeat', exec: 'nazik', marko: r.other, nazik: r.exec, kasa: r.kasa }];
  }

  // ---------- Каса (15.4–15.5) — для показу ----------
  /** Частка «на витрати» в розподілі: 100 − Марко − Назік − чорний день. */
  const cashRest = (p) => (p ? 100 - (p.marko || 0) - (p.nazik || 0) - (p.blackDay || 0) : 0);

  /** Чи завантажено все для етапу 3 (усі п’ять документів). */
  const complete = () => DOCS.every(has);

  NG.price = {
    COL, DOCS, DOC_TITLES, ADDONS, URGENCY, PERIODS, WORKS, TERMS,
    doc, has, ready, complete, fields, field, changes, at, current, surveyAt, surveySplit, lastChange, parseMoney, setPrices,
    mdLong, mdShort, periodRange, dueText, periodValue, pctText, daysText, monthsText,
    scienceMarko, courseTable, cashRest, get
  };
})(window.NG);
