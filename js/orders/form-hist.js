/* ==========================================================================
   js/orders/form-hist.js — для форми замовлення (js/orders/form.js): які поля
   пишуться в історію змін і як їх показати (1.5), що записати в базу при
   редагуванні (вкладені поля через крапку) і сповіщення партнерові про ручну
   зміну ціни чи поділу (1.5, 5.2, 14.7; рішення К3-1, Е3-20).
   Етап 3, крок 4: винесено з js/orders/form.js (файл став завеликим), поведінка
   та сама; додано поділ — splitWhy, splitCalc (знімок, у історії не показується),
   partExec (хто виконує теорію й емпіріку, Е3-6), addonsBy (хто зробив add-ons);
   ручний поділ — сповіщення з поясненням, і в новому замовленні теж.
   Етап 3, крок 4 (новий файл).
   Етап 4, крок 3: знижку ставить CRM — нові поля discountWhy (чому знижка інша),
   discCalc (знімок, в історії не показується), earlyBonus (бонус за ранній
   запис), free (подаровані add-ons). Знижка, яку поставила CRM (без пояснення ні
   до, ні після), — не ручна зміна; ручна — сповіщення «вручну змінив знижку» з
   тим, що порахувала CRM, і поясненням (Е4-14). Поки CRM знижку не рахує — як і
   досі: будь-яка зміна знижки — ручна.
   Етап 4, крок 3 (порція 2): поле problemTerms — нове замовлення проблемного
   клієнта «за передоплатою» чи «за згодою обох» (11.8, Е4-10); сповіщення про
   нього — js/orders/problem-terms.js.
   Етап 4, крок 4: поле coupon — «Купон» («за друга [ім'я]» / «немає»); у free —
   причини «золотий клієнт», «за семестр», «купон». Сповіщення партнерові про
   купон чи безкоштовний add-on немає (у 5.2 ТЗ його немає).
   Етап 5, крок 2: поле formUrl — «Посилання на гугл-опитувальник» (Е5-2).
   Етап 5, крок 2а: поле hypotheses — «Гіпотези» (гугл-опитувальник під ключ);
   fieldsFor(o) — підписи для історії замовлення: в опитувальнику «Тема роботи
   клієнта» і «Психодіагностичні методики».
   Оновлено: 17.12.2026 · Етап 5, крок 2а
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const O = () => NG.orders;
  const C = () => NG.clients;
  const W = () => NG.work;

  const STAGE_KEYS = ['plan', 'theory', 'questionnaire', 'collection', 'waitTable', 'empirics', 'revisions'];
  const PART_KEYS = ['theory', 'empirics'];
  // Поля форми, зміни яких пишуться в історію (вкладені — через крапку, рішення кроку 4)
  const FIELDS = ['kind', 'clientId', 'broughtBy', 'referrerId', 'executor', 'recordDate', 'deadline', 'deadlineTime',
    'price', 'currency', 'discount', 'discountFor', 'discountWhy', 'discCalc', 'split', 'splitWhy', 'splitCalc', 'partExec', 'addonsBy', 'priceWhy', 'calc', 'presentation', 'grade', 'driveUrl', 'chatUrl', 'formUrl', 'rulesAgreed',
    'level', 'pkg', 'topic', 'hypotheses', 'methods', 'supervisor', 'materialsAt', 'dueBy', 'term', 'addons', 'earlyBonus', 'free', 'coupon', 'problemTerms']
    .concat(...STAGE_KEYS.map((s) => ['mode', 'deadline', 'done', 'doneBy'].map((k) => `stages.${s}.${k}`)))
    .concat(['respondents.goal', 'respondents.got', 'respondents.note'])
    .concat(...PART_KEYS.map((p) => ['price', 'discount', 'discountFor', 'split', 'term'].map((k) => `parts.${p}.${k}`)))
    .concat(['sciType', 'sciTypeNote', 'urgency', 'discipline', 'teacher', 'volume', 'reqFormat', 'reqLang', 'reqSources', 'taskUrl', 'output']);
  // Ручна зміна цих полів → сповіщення партнерові (ціна, знижка чи поділ)
  const PRICE = ['price', 'currency', 'priceWhy'].concat(PART_KEYS.map((p) => `parts.${p}.price`));
  const DISC = ['discount', 'discountWhy'].concat(PART_KEYS.map((p) => `parts.${p}.discount`));
  const SPLIT = ['split', 'splitWhy'].concat(PART_KEYS.map((p) => `parts.${p}.split`));
  const WHY = ['priceWhy', 'splitWhy', 'discountWhy'];
  const EARLY_LABEL = { '': 'ще не обрано', pct: '−5%', send: 'безкоштовне позапланове надсилання частин' };
  const FREE_WHY = { early: 'ранній запис', gold: 'золотий клієнт', semester: 'за семестр', coupon: 'купон' };
  /** Купон: «за друга [ім'я]» (id купона — 'kp_<id друга>'). */
  const couponText = (v) => { if (!v || !v.id) return 'немає'; const f = NG.bonus ? NG.bonus.friendOfId(v.id) : null; return 'за друга ' + (f ? C().fullName(f) : 'клієнт (видалено)'); };

  const yesNo = (v) => (v ? 'так' : 'ні');
  const nameOf = (id) => { const c = NG.store.get('clients', id); return c ? C().fullName(c) : 'клієнт (видалено)'; };
  const part = (v) => (v == null || v === '' ? '—' : U.num(v));
  const splitText = (s) => `Марко ${part(s.marko)} · Назік ${part(s.nazik)} · каса ${part(s.cash)}`;
  const person = (v) => (NG.dict.people[v] || {}).name || v;
  const DOER = { questionnaire: 'гугл-опитувальник', extraSend: 'позапланове надсилання частин', revisions: 'правки керівника', presentation: 'презентація' };
  const lab = (list, v) => W().label(list, v) || v;
  const termText = (v) => W().label(W().TERMS, v) || v;

  const HIST_FIELDS = {
    kind: { label: 'Тип', fmt: (v) => O().kindLabel(v) },
    clientId: { label: 'Клієнт', fmt: nameOf },
    broughtBy: { label: 'Хто привів', fmt: (v) => C().label(C().BROUGHT, v) },
    referrerId: { label: 'Хто порекомендував', fmt: nameOf },
    executor: { label: 'Хто виконує', fmt: (v) => (NG.dict.people[v] || {}).name || v },
    recordDate: { label: 'Дата запису', fmt: U.dateShort },
    deadline: { label: 'Дедлайн', fmt: U.dateShort },
    deadlineTime: { label: 'Час дедлайну' },
    price: { label: 'Ціна', fmt: (v) => U.num(v) },
    currency: { label: 'Валюта', fmt: (v) => (v === 'USD' ? 'долари' : 'гривні') },
    discount: { label: 'Знижка', fmt: (v) => U.num(v) },
    discountFor: { label: 'Знижка — за що' },
    discountWhy: { label: 'Чому знижка інша, ніж порахувала CRM' },
    earlyBonus: { label: 'Бонус за ранній запис', fmt: (v) => EARLY_LABEL[v] || v },
    problemTerms: { label: 'Проблемний клієнт — нове замовлення', fmt: (v) => NG.problemTerms.histText(v) },
    coupon: { label: 'Купон', fmt: couponText, empty: 'немає' },
    free: { label: 'Безкоштовні add-ons', fmt: (v) => Object.keys(v || {}).map((k) => `${(W().ADDONS.find((a) => a.id === k) || {}).label || k} — ${FREE_WHY[v[k]] || v[k]}`).join(', ') || 'немає' },
    split: { label: 'Поділ', fmt: splitText },
    splitWhy: { label: 'Чому поділ інший, ніж порахувала CRM' },
    partExec: { label: 'Хто виконує частини', fmt: (v) => (v && v.theory ? `теорія — ${person(v.theory)}, емпірика — ${person(v.empirics)}` : 'один виконавець') },
    addonsBy: { label: 'Хто зробив add-ons', fmt: (v) => Object.keys(v || {}).map((k) => `${DOER[k] || k} — ${person(v[k])}`).join(', ') || '—' },
    priceWhy: { label: 'Чому ціна інша, ніж порахувала CRM' },
    presentation: { label: 'Презентація', fmt: yesNo },
    grade: { label: 'Оцінка', fmt: (v) => `${part(v.got)} з ${part(v.max)}` },
    driveUrl: { label: 'Папка на Google Диску' },
    chatUrl: { label: 'Чат у Telegram' },
    formUrl: { label: 'Посилання на гугл-опитувальник' },
    rulesAgreed: { label: 'Згода з правилами', fmt: (v) => `${U.dateShort(v.date)}, версія ${O().ruleLabel(v.version)}` },
    status: { label: 'Статус', fmt: (v) => O().label(O().STATUSES, v) },
    cancelledAfterStart: { label: 'Скасовано', fmt: (v) => (v ? 'після початку роботи' : 'до початку роботи') },
    failReason: { label: 'Чому не відбулось', fmt: (v) => O().label(O().FAIL_REASONS, v) },
    failNote: { label: 'Причина' },
    payStatus: { label: 'Статус оплати', fmt: (v) => O().label(O().PAY, v) },
    // Крок 4: курсова чи диплом (8.3, 8.4)
    level: { label: 'Рівень', fmt: (v) => lab(W().LEVELS, v) },
    pkg: { label: 'Пакет', fmt: (v) => lab(W().PACKAGES, v) },
    topic: { label: 'Тема' },
    hypotheses: { label: 'Гіпотези' },
    methods: { label: 'Методики', fmt: (v) => v.join(', ') },
    supervisor: { label: 'Науковий керівник' },
    materialsAt: { label: 'Тема й методичка отримані', fmt: U.dateShort },
    dueBy: { label: 'Здача до', fmt: (v) => W().dueLabel(v) },
    term: { label: 'Строк', fmt: termText },
    addons: { label: 'Add-ons', fmt: (v) => W().ADDONS.filter((a) => v[a.id]).map((a) => a.label).join(', ') || 'немає' },
    'respondents.goal': { label: 'Респонденти — ціль' },
    'respondents.got': { label: 'Респонденти — зібрано' },
    'respondents.note': { label: 'Респонденти — де поширювали' },
    // Наукова (8.5)
    sciType: { label: 'Тип наукової', fmt: (v) => lab(W().SCI_TYPES, v) },
    sciTypeNote: { label: 'Що саме' },
    urgency: { label: 'Терміновість', fmt: (v) => lab(W().URGENCY, v) },
    discipline: { label: 'Дисципліна' },
    teacher: { label: 'Викладач' },
    volume: { label: 'Обсяг', fmt: (v) => W().volumeText(v) },
    reqFormat: { label: 'Оформлення' },
    reqLang: { label: 'Мова' },
    reqSources: { label: 'Кількість джерел' },
    taskUrl: { label: 'Файл із завданням' },
    output: { label: 'Що на виході', fmt: (v) => ['text', 'theses'].filter((k) => v[k]).map((k) => W().label(W().OUTPUTS, k)).join(', ') || '—' }
  };
  STAGE_KEYS.forEach((s) => {
    const n = `Етап «${W().stageLabel(s)}»`;
    HIST_FIELDS[`stages.${s}.mode`] = { label: n, fmt: (v) => (v === 'on' ? 'увімкнено вручну' : v === 'off' ? 'вимкнено вручну' : 'за пакетом') };
    HIST_FIELDS[`stages.${s}.deadline`] = { label: n + ' — дедлайн', fmt: U.dateShort };
    HIST_FIELDS[`stages.${s}.done`] = { label: n + ' — виконано', fmt: U.dateShort };
  });
  PART_KEYS.forEach((p) => {
    const n = W().label(W().PARTS, p);
    HIST_FIELDS[`parts.${p}.price`] = { label: n + ' — ціна', fmt: (v) => U.num(v) };
    HIST_FIELDS[`parts.${p}.discount`] = { label: n + ' — знижка', fmt: (v) => U.num(v) };
    HIST_FIELDS[`parts.${p}.discountFor`] = { label: n + ' — знижка за що' };
    HIST_FIELDS[`parts.${p}.split`] = { label: n + ' — поділ', fmt: splitText };
    HIST_FIELDS[`parts.${p}.term`] = { label: n + ' — строк', fmt: termText };
    HIST_FIELDS[`parts.${p}.payStatus`] = { label: n + ' — статус оплати', fmt: (v) => O().label(O().PAY, v) };
  });
  // Хто позначив етап виконаним і знімки розрахунку ціни й поділу — службові поля, в історії не показуємо (видно в картці)
  const SILENT = (f) => /\.doneBy$/.test(f) || f === 'calc' || f === 'splitCalc' || f === 'discCalc';

  /** Рядок зміни для сповіщення: «Ціна: 160 → 180». */
  function changeLine(c) {
    const def = HIST_FIELDS[c.f] || { label: c.f };
    const v = (x) => (x == null || x === '' ? def.empty || 'порожньо' : def.fmt ? def.fmt(x) : String(x));
    return `${def.label}: ${v(c.from)} → ${v(c.to)}`;
  }

  // ---------- Сповіщення партнерові (К3-1) ----------
  /**
   * Ручна зміна ціни чи поділу (1.5, 14.7, К3-1). З етапу 3 ціну й поділ ставить CRM:
   * її власні перерахунки (змінили пакет, строк, дати, виконавця) — не ручна зміна;
   * ручна — коли ціна чи поділ інші, ніж порахувала CRM (є пояснення), були такими
   * або в замовленні немає розрахунку CRM. Валюта — завжди вручну. Знижка (етап 4, крок 3) — так само:
   * поставлена CRM (є знімок discCalc, пояснення немає ні до, ні після) — не ручна зміна.
   * o — замовлення після зміни; prev — { priceWhy, splitWhy, discountWhy } до зміни.
   */
  function notifyPartner(o, diff, prev) {
    const me = NG.session.state.person;
    const p = NG.dict.people[me];
    if (!p) return;
    const pw = typeof prev === 'string' ? { priceWhy: prev } : prev || {};
    const crmPrice = !!(o.calc && o.calc.ok) && !o.priceWhy && !pw.priceWhy;
    const crmSplit = !!(o.splitCalc && o.splitCalc.ok) && !o.splitWhy && !pw.splitWhy;
    const crmDisc = !!(o.discCalc && o.discCalc.ok) && !o.discountWhy && !pw.discountWhy;
    const priceCh = diff.filter((x) => PRICE.includes(x.f) && !(crmPrice && /(^|\.)price$/.test(x.f)));
    const discCh = crmDisc ? [] : diff.filter((x) => DISC.includes(x.f));
    const splitCh = crmSplit ? [] : diff.filter((x) => SPLIT.includes(x.f));
    if (!priceCh.length && !discCh.length && !splitCh.length) return;
    const what = joinWhat([priceCh.length ? 'ціну' : '', discCh.length ? 'знижку' : '', splitCh.length ? 'поділ' : '']);
    const lines = priceCh.concat(discCh, splitCh).filter((x) => !WHY.includes(x.f)).map(changeLine);
    const crm = o.priceWhy && o.calc && o.calc.ok ? ` CRM порахувала ${crmText(o)}.` : '';
    const crmD = discCh.length && o.discountWhy && o.discCalc && o.discCalc.ok ? ` CRM порахувала знижку ${discCrmText(o)}.` : '';
    const crmS = o.splitWhy && o.splitCalc && o.splitCalc.ok ? ` CRM поділила: ${splitCrmText(o)}.` : '';
    NG.notify.send(p.partner, {
      type: 'price-change', orderId: o.id,
      title: `${p.name} вручну змінив ${what} в замовленні`,
      text: `${O().title(o)}. ${lines.join('; ')}${lines.length ? '.' : ''}${crm}` + (o.priceWhy ? ` Чому ціна інша: ${o.priceWhy}.` : '') +
        (discCh.length ? crmD + (o.discountWhy ? ` Чому знижка інша: ${o.discountWhy}.` : '') : '') +
        (splitCh.length ? crmS + (o.splitWhy ? ` Чому поділ інший: ${o.splitWhy}.` : '') : ''),
      changes: priceCh.concat(discCh, splitCh)
    });
  }
  /** «ціну», «ціну й поділ», «ціну, знижку й поділ». */
  function joinWhat(list) {
    const a = list.filter(Boolean);
    return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' й ' + a[a.length - 1];
  }
  /** Знижка CRM із знімка: «−$8» або «−$12 + −$5,50» (теорія + емпірика). */
  function discCrmText(o) {
    const d = o.discCalc;
    if (!d || !d.ok) return '';
    const m = (x) => (x > 0 ? '−' + U.money(x, d.cur) : '0');
    return d.parts ? `${m(d.parts.theory)} + ${m(d.parts.empirics)}` : m(d.amount);
  }
  /** Поділ CRM із знімка: «Марко $144, Назік $16» (у повних пакетах — теорія; емпірика). */
  function splitCrmText(o) {
    const r = o.splitCalc;
    if (!r || !r.ok) return '';
    const S = NG.split;
    return Object.keys(r.blocks || {}).filter((k) => r.blocks[k]).map((k) => (k ? (k === 'theory' ? 'теорія — ' : 'емпірика — ') : '') + S.splitText(r.blocks[k].split, r.cur)).join('; ');
  }
  /** Поділ у замовленні словами (для сповіщення). */
  function splitNowText(o) {
    if (o.parts) return ['theory', 'empirics'].map((k) => (o.parts[k] && o.parts[k].split ? (k === 'theory' ? 'теорія — ' : 'емпірика — ') + splitText(o.parts[k].split) : '')).filter(Boolean).join('; ');
    return o.split ? splitText(o.split) : '—';
  }
  /** Ціна CRM із знімка: «$195» або «$220 + $132» (теорія + емпірика). */
  function crmText(o) {
    const c = o.calc;
    if (!c || !c.ok) return '';
    return c.parts ? `${U.money(c.parts.theory, c.cur)} + ${U.money(c.parts.empirics, c.cur)}` : U.money(c.total, c.cur);
  }
  /** Нове замовлення з ціною чи поділом, іншими, ніж порахувала CRM, — сповіщення партнерові (Е3-20; так само поділ, 14.7). */
  function notifyNew(o) {
    const me = NG.session.state.person;
    const p = NG.dict.people[me];
    if (!p || (!o.priceWhy && !o.splitWhy && !o.discountWhy)) return;
    const what = joinWhat([o.priceWhy ? 'ціну' : '', o.discountWhy ? 'знижку' : '', o.splitWhy ? 'поділ' : '']);
    const bits = [];
    if (o.priceWhy) {
      const price = o.parts ? `${U.money(o.parts.theory.price, o.currency)} + ${U.money(o.parts.empirics.price, o.currency)}` : U.money(o.price, o.currency);
      bits.push(`Ціна ${price || '—'}` + (o.calc && o.calc.ok ? ` — CRM порахувала ${crmText(o)}` : '') + `. Чому ціна інша: ${o.priceWhy}.`);
    }
    if (o.discountWhy) {
      const dm = (x) => (Number(x) > 0 ? '−' + U.money(x, o.currency) : '0');
      const dv = o.parts ? `${dm(o.parts.theory.discount)} + ${dm(o.parts.empirics.discount)}` : dm(o.discount);
      bits.push(`Знижка ${dv}` + (o.discCalc && o.discCalc.ok ? ` — CRM порахувала ${discCrmText(o)}` : '') + `. Чому знижка інша: ${o.discountWhy}.`);
    }
    if (o.splitWhy) bits.push(`Поділ: ${splitNowText(o)}` + (o.splitCalc && o.splitCalc.ok ? ` — CRM поділила: ${splitCrmText(o)}` : '') + `. Чому поділ інший: ${o.splitWhy}.`);
    NG.notify.send(p.partner, {
      type: 'price-change', orderId: o.id,
      title: `${p.name} вписав ${what} вручну в новому замовленні`,
      text: `${O().title(o)}. ` + bits.join(' ')
    });
  }

  /**
   * Що записати в базу при редагуванні: вкладені поля — через крапку, щоб не затерти
   * сусідні (напр., статус оплати частини); якщо вкладеного об’єкта ще немає — цілим.
   */
  function changesFor(prev, d, diff) {
    const out = {};
    const val = (path) => { const x = NG.store.getPath(d, path); return x === undefined ? null : x; }; // Firestore не приймає undefined
    diff.forEach((x) => {
      if (!x.f.includes('.')) { out[x.f] = d[x.f]; return; }
      const ks = x.f.split('.');
      let path = '';
      let cur = prev;
      for (let i = 0; i < ks.length; i++) {
        path = path ? path + '.' + ks[i] : ks[i];
        if (i === ks.length - 1) { out[path] = val(path); return; }
        cur = cur ? cur[ks[i]] : undefined;
        if (cur === undefined) continue; // Firestore створить проміжний об’єкт сам
        if (cur === null || typeof cur !== 'object' || Array.isArray(cur)) { out[path] = val(path); return; }
      }
    });
    // Якщо записуємо цілий об’єкт, його вкладені ключі вже не потрібні
    Object.keys(out).forEach((k) => { if (Object.keys(out).some((p) => p !== k && k.startsWith(p + '.'))) delete out[k]; });
    return out;
  }

  /** Підписи полів історії для замовлення o: у гугл-опитувальника — свої назви теми й методик (крок 2а). */
  function fieldsFor(o) {
    if (!o || o.kind !== 'survey') return HIST_FIELDS;
    return Object.assign({}, HIST_FIELDS, {
      topic: { label: 'Тема роботи клієнта' },
      methods: { label: 'Психодіагностичні методики', fmt: HIST_FIELDS.methods.fmt }
    });
  }

  NG.orderHist = { STAGE_KEYS, PART_KEYS, FIELDS, HIST_FIELDS, SILENT, fieldsFor, changeLine, splitText, changesFor, notifyPartner, notifyNew };
})(window.NG);
