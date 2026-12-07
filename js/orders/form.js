/* ==========================================================================
   js/orders/form.js — форма «Нове замовлення» / «Редагувати замовлення»:
   спільна частина 8.2 + поля під тип (8.3–8.5, js/orders/form-work.js).
   • Хто привів — з картки клієнта, можна змінити.
   • Особистий клієнт Марка — «хто виконує» заблоковане на Марку (1.9, тест 28.7),
     «Згода з правилами» не показується (рішення К3-4).
   • Ціна, знижка (сума + «за що», К3-2) і поділ на етапі 1 вписуються вручну (27.1),
     js/orders/form-money.js; «До сплати» = ціна − знижка, вниз до цілого (26.2).
     У повних пакетах бакалаврської й магістерської — окремо теорія й емпірика (8.4, К4-2).
   • Кожна зміна — в історії (1.5); ручна зміна ціни чи поділу (і в частинах) в уже
     створеному замовленні — сповіщення партнерові (1.5, 5.2, рішення П2 і К3-1).
   Етап 3, крок 2: дата запису — за замовчуванням сьогодні (26.7); період запису
   й ранній тариф — під датами (13.2, 13.2а); у строках частин — лише доступні
   (13.8–13.11, Е3-19); дедлайн CRM ставить за обраним строком — від дати теми
   й методички (поки її немає — від дати запису), емпірика повного пакета — від
   здачі теорії чи отримання даних; змінений вручну дедлайн CRM не чіпає (Е3-5).
   Оновлено: 07.12.2026 · Етап 3, крок 2
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const F = NG.form;
  const U = NG.utils;
  const O = () => NG.orders;
  const C = () => NG.clients;
  const W = () => NG.work;
  const M = () => NG.orderMoney;

  const STAGE_KEYS = ['plan', 'theory', 'questionnaire', 'collection', 'waitTable', 'empirics', 'revisions'];
  const PART_KEYS = ['theory', 'empirics'];
  // Поля форми, зміни яких пишуться в історію (вкладені — через крапку, рішення кроку 4)
  const FIELDS = ['kind', 'clientId', 'broughtBy', 'referrerId', 'executor', 'recordDate', 'deadline', 'deadlineTime',
    'price', 'currency', 'discount', 'discountFor', 'split', 'presentation', 'grade', 'driveUrl', 'chatUrl', 'rulesAgreed',
    'level', 'pkg', 'topic', 'methods', 'supervisor', 'materialsAt', 'dueBy', 'term', 'addons']
    .concat(...STAGE_KEYS.map((s) => ['mode', 'deadline', 'done', 'doneBy'].map((k) => `stages.${s}.${k}`)))
    .concat(['respondents.goal', 'respondents.got', 'respondents.note'])
    .concat(...PART_KEYS.map((p) => ['price', 'discount', 'discountFor', 'split', 'term'].map((k) => `parts.${p}.${k}`)))
    .concat(['sciType', 'sciTypeNote', 'urgency', 'discipline', 'teacher', 'volume', 'reqFormat', 'reqLang', 'reqSources', 'taskUrl', 'output']);
  // Ручна зміна цих полів → сповіщення партнерові (ціна чи поділ)
  const PRICE = ['price', 'currency', 'discount'].concat(...PART_KEYS.map((p) => [`parts.${p}.price`, `parts.${p}.discount`]));
  const SPLIT = ['split'].concat(PART_KEYS.map((p) => `parts.${p}.split`));

  const yesNo = (v) => (v ? 'так' : 'ні');
  const nameOf = (id) => { const c = NG.store.get('clients', id); return c ? C().fullName(c) : 'клієнт (видалено)'; };
  const part = (v) => (v == null || v === '' ? '—' : U.num(v));
  const splitText = (s) => `Марко ${part(s.marko)} · Назік ${part(s.nazik)} · каса ${part(s.cash)}`;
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
    split: { label: 'Поділ', fmt: splitText },
    presentation: { label: 'Презентація', fmt: yesNo },
    grade: { label: 'Оцінка', fmt: (v) => `${part(v.got)} з ${part(v.max)}` },
    driveUrl: { label: 'Папка на Google Диску' },
    chatUrl: { label: 'Чат у Telegram' },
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
  // Хто позначив етап виконаним — службове поле, в історії не показуємо (видно в картці)
  const SILENT = (f) => /\.doneBy$/.test(f);

  /** Рядок зміни для сповіщення: «Ціна: 160 → 180». */
  function changeLine(c) {
    const def = HIST_FIELDS[c.f] || { label: c.f };
    const v = (x) => (x == null || x === '' ? 'порожньо' : def.fmt ? def.fmt(x) : String(x));
    return `${def.label}: ${v(c.from)} → ${v(c.to)}`;
  }

  // ---------- Посилання ----------
  const normUrl = (s) => NG.orderWorkForm.normUrl(s);
  /** Чат у Telegram: посилання (t.me/…) або @нікнейм. */
  function normChat(s) {
    if (!s) return '';
    if (/^https?:\/\/\S+$/i.test(s)) return s;
    if (/^(t\.me|telegram\.me)\/\S+$/i.test(s)) return 'https://' + s;
    if (/^@[A-Za-z0-9_]{3,}$/.test(s)) return s;
    return null;
  }

  // ---------- Сповіщення партнерові (К3-1) ----------
  function notifyPartner(o, diff) {
    const me = NG.session.state.person;
    const p = NG.dict.people[me];
    if (!p) return;
    const price = diff.some((x) => PRICE.includes(x.f));
    const split = diff.some((x) => SPLIT.includes(x.f));
    if (!price && !split) return;
    const what = price && split ? 'ціну й поділ' : price ? 'ціну' : 'поділ';
    const lines = diff.filter((x) => PRICE.includes(x.f) || SPLIT.includes(x.f)).map(changeLine);
    NG.notify.send(p.partner, {
      type: 'price-change', orderId: o.id,
      title: `${p.name} вручну змінив ${what} в замовленні`,
      text: `${O().title(o)}. ${lines.join('; ')}.`,
      changes: diff.filter((x) => PRICE.includes(x.f) || SPLIT.includes(x.f))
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

  /**
   * Відкрити форму. o — наявне замовлення (редагування) або null (нове);
   * preset — для нового: { clientId, kind, executor, broughtBy, referrerId, repeatOf, level, pkg, sciType, discipline }.
   */
  function open(o, preset) {
    const edit = !!o;
    const v = o || preset || {};
    const clients = NG.store.list('clients');
    const items = clients.map((x) => ({
      id: x.id, label: C().fullName(x),
      sub: [x.personal ? 'особистий' : '', C().courseLabel(x.course), x.group].filter(Boolean).join(' · ')
    })).sort((a, b) => a.label.localeCompare(b.label, 'uk'));
    const repeatFrom = !edit && v.repeatOf ? NG.store.get('orders', v.repeatOf) : null;

    // --- Замовлення ---
    let curTouched = edit;
    const kind = F.segmented({
      value: v.kind || '', options: O().KINDS.map((k) => ({ id: k.id, label: k.label })), label: 'Тип',
      onChange: (k) => { if (!curTouched) currency.value = O().DEFAULT_CURRENCY[k] || 'USD'; work.setKind(k); layout(); }
    });
    const fKind = F.field({ label: 'Тип', control: kind, required: true, wide: true });

    const client = F.picker({ items, value: v.clientId || '', placeholder: 'Почни вводити ім’я клієнта', label: 'Клієнт', onChange: onClient });
    const fClient = F.field({ label: 'Клієнт', control: client, required: true, wide: true, hint: 'Якщо клієнта ще немає в CRM — спершу додай його в «Клієнтах».' });

    const referrer = F.picker({ items, value: v.referrerId || '', placeholder: 'Почни вводити ім’я клієнта', label: 'Хто порекомендував' });
    const fRef = F.field({ label: 'Хто порекомендував', control: referrer, required: true, wide: true });
    const brought = F.segmented({ value: v.broughtBy || '', options: C().BROUGHT, label: 'Хто привів', onChange: (b) => { fRef.el.hidden = b !== 'client'; } });
    const fBrought = F.field({ label: 'Хто привів', control: brought, required: true, wide: true, hint: 'Підставлено з картки клієнта; можна змінити.' });

    const execSeg = F.segmented({ value: v.executor || '', options: [{ id: 'marko', label: 'Марко' }, { id: 'nazik', label: 'Назік' }], label: 'Хто виконує' });
    const execBox = h('div', { class: 'exec-box' });
    const fExec = F.field({ label: 'Хто виконує', control: execBox, required: true, wide: true });

    // --- Дати ---
    const recordDate = F.input({ type: 'date', name: 'recordDate', value: v.recordDate || U.today() });
    const deadline = F.input({ type: 'date', name: 'deadline', value: v.deadline || '' });
    const deadlineTime = F.input({ type: 'time', name: 'deadlineTime', value: v.deadlineTime || '' });
    const fRecord = F.field({ label: 'Дата запису', control: recordDate, required: true, hint: 'За замовчуванням — сьогодні.' });
    const fDeadline = F.field({ label: 'Дедлайн', control: deadline });
    const deadlineHint = h('div', { class: 'field-hint deadline-hint' });
    fDeadline.el.insertBefore(deadlineHint, fDeadline.el.querySelector('.field-error'));
    const fTime = F.field({ label: 'Час дедлайну', control: deadlineTime, hint: 'Необов’язково.' });
    // Дедлайн за строком (Е3-5): у редагуванні CRM нічого не міняє, доки людина не змінить строк чи дати
    let armed = !edit;
    recordDate.addEventListener('input', () => { armed = true; work.refreshDue(); layout(); });
    deadline.addEventListener('input', () => autoDeadlines());

    // --- Поля під тип (8.3–8.5) ---
    const work = NG.orderWorkForm.build(v, {
      edit, client: () => NG.store.get('clients', client.value), recordDate: () => recordDate.value || U.today(),
      onChange: () => { armed = true; layout(); }
    });

    // --- Гроші: на все замовлення або по частинах (К4-2) ---
    const currency = F.segmented({
      value: v.currency || O().DEFAULT_CURRENCY[v.kind] || 'USD', label: 'Валюта',
      options: [{ id: 'USD', label: '$ долари' }, { id: 'UAH', label: 'грн гривні' }],
      onChange: () => { curTouched = true; recalcAll(); }
    });
    const fCurrency = F.field({ label: 'Валюта', control: currency });
    const cur = () => currency.value;
    const single = M().block({ values: v, currency: cur, priceHint: 'На етапі 1 — вручну; автоматичний розрахунок — на етапі 3.' });
    const pv = (id) => (v.parts || {})[id] || {};
    const partBlocks = {};
    const partTerms = {};
    PART_KEYS.forEach((id) => {
      partBlocks[id] = M().block({ values: pv(id), prefix: id, currency: cur, onInput: drawTotal, priceLabel: 'Ціна ' + (id === 'theory' ? 'теорії' : 'емпірики') });
      partTerms[id] = h('select', { class: 'input select', name: id + 'Term' });
      partTerms[id].dataset.value = pv(id).term || '';
      partTerms[id].addEventListener('change', () => { partTerms[id].dataset.value = partTerms[id].value; armed = true; layout(); });
    });
    const partHints = { theory: h('div', { class: 'field-hint term-hint' }), empirics: h('div', { class: 'field-hint term-hint' }) };
    const partDlHints = { theory: h('div', { class: 'field-hint deadline-hint' }), empirics: h('div', { class: 'field-hint deadline-hint' }) };
    const totalEl = h('div', { class: 'topay topay-total' });
    function drawTotal() {
      const a = PART_KEYS.map((id) => partBlocks[id].toPay());
      const sum = a.every((x) => x == null) ? null : a.reduce((s, x) => s + (x || 0), 0);
      NG.ui.mount(totalEl, h('span', { class: 'muted' }, 'До сплати разом: '), h('strong', { class: 'mono' }, sum == null ? '—' : U.money(sum, cur())));
    }
    /** Строки частин повного пакета — лише доступні (13.8–13.11, 13.17). */
    function drawPartTerms() {
      if (!(kind.value === 'course' && W().twoPart(work.level(), work.pkg()))) return;
      PART_KEYS.forEach((id) => {
        const r = work.fillTerms(partTerms[id], id);
        partHints[id].textContent = work.termNote(r, partTerms[id], id);
      });
    }

    // ---------- Дедлайн за строком (Е3-5) ----------
    const autoLast = {};
    /** Що пропонує CRM: { order, theory } → { date, why } (order — дедлайн замовлення, у повних пакетах — емпірики). */
    function proposals() {
      if (kind.value !== 'course') return {};
      const pick = (part, termId) => {
        if (!termId) return null;
        const r = work.termsOf(part);
        const t = r.list.find((x) => x.id === termId);
        if (!t || !t.deadline) return null;
        const why = t.id === 'deadline' ? `${t.label} — ${part === 'empirics' ? 'здача всієї роботи' : '«Здача до»'}`
          : `${t.label} від ${r.start.from} (${U.dateShort(r.start.day)})`;
        return { date: t.deadline, why };
      };
      if (!W().twoPart(work.level(), work.pkg())) return { order: pick('', work.term()) };
      return { theory: pick('theory', partTerms.theory.value), order: pick('empirics', partTerms.empirics.value) };
    }
    function autoDeadlines() {
      const two = kind.value === 'course' && W().twoPart(work.level(), work.pkg());
      const pr = proposals();
      const targets = {
        order: { get: () => deadline.value, set: (d) => { deadline.value = d; }, hint: two ? partDlHints.empirics : deadlineHint },
        theory: { get: () => work.stageDeadline('theory'), set: (d) => work.setStageDeadline('theory', d), hint: partDlHints.theory }
      };
      deadlineHint.textContent = '';
      Object.keys(targets).forEach((k) => {
        const x = targets[k];
        const p = pr[k];
        if (!p) { x.hint.textContent = ''; return; }
        const cur = x.get();
        if (!armed) { if (cur === p.date) autoLast[k] = cur; } else if (!cur || cur === autoLast[k]) {
          if (cur !== p.date) x.set(p.date);
          autoLast[k] = p.date;
        }
        x.hint.textContent = x.get() === p.date ? `CRM поставила за строком: ${p.why}. Можна змінити.`
          : `За строком CRM пропонує ${U.dateShort(p.date)} (${p.why}).`;
      });
      if (two && pr.order) deadlineHint.textContent = partDlHints.empirics.textContent;
    }
    const singleCurBox = h('div', { class: 'cur-slot' });
    const partsCurBox = h('div', { class: 'form-grid cur-slot' });
    const priceSingle = h('div', { class: 'price-single' }, single.priceGrid, single.toPayEl);
    single.priceGrid.insertBefore(singleCurBox, single.priceGrid.children[1] || null);
    function partTermField(id) {
      const f = F.field({ label: 'Строк', control: partTerms[id], hint: id === 'theory' ? 'Дедлайн теорії — в етапі «теорія».' : 'Дедлайн емпірики — дедлайн замовлення.' });
      const er = f.el.querySelector('.field-error');
      f.el.insertBefore(partHints[id], er);
      f.el.insertBefore(partDlHints[id], er);
      return f.el;
    }
    const partSec = (id) => h('div', { class: 'part-form', dataset: { part: id } },
      h('h3', { class: 'part-form-title' }, W().label(W().PARTS, id)),
      h('div', { class: 'form-grid' }, partTermField(id)),
      partBlocks[id].priceGrid, partBlocks[id].toPayEl,
      h('div', { class: 'part-form-sub' }, 'Поділ ' + (id === 'theory' ? 'теорії' : 'емпірики')),
      partBlocks[id].splitGrid, partBlocks[id].splitHint);
    const priceParts = h('div', { class: 'price-parts' },
      partsCurBox,
      h('div', { class: 'field-hint' }, 'Повний пакет: у кожної частини свій строк, ціна, знижка, поділ і оплата (8.4). Ціни частин CRM порахує сама на наступному кроці етапу 3 (2/3 і 1/3).'),
      partSec('theory'), partSec('empirics'), totalEl);
    const priceSec = h('fieldset', { class: 'form-sec' }, h('legend', { class: 'form-legend' }, 'Ціна'), priceSingle, priceParts);
    const splitSec = h('fieldset', { class: 'form-sec' }, h('legend', { class: 'form-legend' }, 'Поділ'), single.splitGrid, single.splitHint);
    function recalcAll() { single.recalc(); PART_KEYS.forEach((id) => partBlocks[id].recalc()); drawTotal(); }

    // --- Інше ---
    const g = v.grade || {};
    const amountIn = M().amountIn;
    const gradeGot = F.input({ name: 'gradeGot', inputmode: 'decimal', value: amountIn(g.got), class: 'input input-num', 'aria-label': 'Бали' });
    const gradeMax = F.input({ name: 'gradeMax', inputmode: 'decimal', value: amountIn(g.max), class: 'input input-num', 'aria-label': 'Максимум' });
    const gradePct = h('span', { class: 'grade-pct mono' });
    const fGrade = F.field({ label: 'Оцінка, яку отримав клієнт', control: h('div', { class: 'range' }, gradeGot, h('span', null, 'з'), gradeMax, gradePct), hint: 'Бали й максимум, напр., 14 з 15 — CRM порахує відсоток.' });
    const drawGrade = () => {
      const gg = O().parseAmount(gradeGot.value);
      const gm = O().parseAmount(gradeMax.value);
      gradePct.textContent = gg != null && gm > 0 && !isNaN(gg) ? U.num(O().gradePct({ grade: { got: gg, max: gm } }), 1) + '%' : '';
    };
    [gradeGot, gradeMax].forEach((x) => x.addEventListener('input', drawGrade));
    const driveUrl = F.input({ name: 'driveUrl', type: 'url', value: v.driveUrl || '', maxlength: 500, placeholder: 'https://drive.google.com/…' });
    const chatUrl = F.input({ name: 'chatUrl', value: v.chatUrl || '', maxlength: 300, placeholder: 'https://t.me/…' });
    const fDrive = F.field({ label: 'Папка на Google Диску', control: driveUrl, wide: true });
    const fChat = F.field({ label: 'Чат у Telegram', control: chatUrl, wide: true });

    const ra = v.rulesAgreed || null;
    const rulesBox = F.checkbox({ name: 'rulesAgreed', label: 'Клієнт погодився з правилами співпраці', checked: !!ra, hint: 'Написав «Погоджуюсь з правилами співпраці».' });
    const rulesDate = F.input({ type: 'date', name: 'rulesDate', value: ra ? ra.date : U.today() });
    const rulesVersion = F.select({ name: 'rulesVersion', value: ra ? ra.version : O().RULES_VERSIONS[0].id, options: O().RULES_VERSIONS });
    const fRulesDate = F.field({ label: 'Дата згоди', control: rulesDate, required: true });
    const rulesMore = h('div', { class: 'form-grid' }, fRulesDate.el, F.field({ label: 'Версія правил', control: rulesVersion, hint: 'Тексти правил і нові версії — на етапі 5.' }).el);
    const rulesSec = h('fieldset', { class: 'form-sec' }, h('legend', { class: 'form-legend' }, 'Згода з правилами співпраці'), rulesBox, rulesMore);
    rulesBox.input.addEventListener('change', () => { rulesMore.hidden = !rulesBox.input.checked; });
    rulesMore.hidden = !rulesBox.input.checked;

    const curClient = () => NG.store.get('clients', client.value);
    const personal = () => { const c = curClient(); return !!(c && c.personal); };

    function drawPersonal() {
      if (personal()) {
        NG.ui.mount(execBox, h('div', { class: 'locked-line' },
          NG.ui.avatar('marko', { size: 'sm' }), h('strong', null, 'Марко'),
          h('span', { class: 'muted' }, '— особистий клієнт Марка: роботи виконує лише Марко')));
      } else NG.ui.mount(execBox, execSeg);
      rulesSec.hidden = personal();
      chatHint.textContent = personal() ? 'Особистий чат із клієнтом.' : 'Група «Назік, Марта і клієнт».';
    }
    const chatHint = h('div', { class: 'field-hint' });
    fChat.el.insertBefore(chatHint, fChat.el.querySelector('.field-error'));

    function onClient(id) {
      const c = NG.store.get('clients', id);
      if (!edit && c) {
        brought.value = c.broughtBy || '';
        referrer.value = c.broughtBy === 'client' ? c.referrerId || '' : '';
        fRef.el.hidden = brought.value !== 'client';
      }
      drawPersonal();
      armed = true;
      work.refreshDue(); // «Здача до» залежить від курсу клієнта (13.3, 13.4а); період — від особистого клієнта (1.9)
      layout();
    }

    const setLabel = (f, text) => { const l = f.el.querySelector('.field-label'); if (l && l.firstChild) l.firstChild.textContent = text; };
    /** Що видно залежно від типу й пакета. */
    function layout() {
      const k = kind.value;
      const two = k === 'course' && W().twoPart(work.level(), work.pkg());
      priceSingle.hidden = two;
      priceParts.hidden = !two;
      splitSec.hidden = two;
      (two ? partsCurBox : singleCurBox).appendChild(fCurrency.el);
      setLabel(fDeadline, k === 'science' ? 'Дата здачі' : two ? 'Дедлайн емпірики й усієї роботи' : 'Дедлайн');
      setLabel(fTime, k === 'science' ? 'Година здачі' : 'Час дедлайну');
      drawPartTerms();
      autoDeadlines();
      recalcAll();
    }

    fRef.el.hidden = brought.value !== 'client';
    // Нове замовлення з картки клієнта: «хто привів» — з картки
    if (!edit && v.clientId && !v.broughtBy) onClient(v.clientId); else drawPersonal();

    const repeatText = !repeatFrom ? '' : `За зразком замовлення від ${U.dateShort(repeatFrom.recordDate)}: тип${v.kind === 'course' ? ', рівень і пакет' : v.kind === 'science' ? ' і дисципліна' : ''}, хто виконує і хто привів. Дати, ціна, тема й оплата — нові.`;
    const form = h('form', { class: 'form', novalidate: true },
      repeatFrom ? h('div', { class: 'callout' }, NG.icon('refresh', { size: 'sm' }), h('span', null, repeatText)) : null,
      h('fieldset', { class: 'form-sec' },
        h('legend', { class: 'form-legend' }, 'Замовлення'),
        h('div', { class: 'form-grid' }, fKind.el, fClient.el, fBrought.el, fRef.el, fExec.el)),
      work.el.course, work.el.science, work.el.req,
      h('fieldset', { class: 'form-sec' },
        h('legend', { class: 'form-legend' }, 'Дати'),
        h('div', { class: 'form-grid form-grid-3' }, fRecord.el, fDeadline.el, fTime.el),
        h('div', { class: 'form-grid form-grid-3' }, work.el.courseDates), work.el.period),
      work.el.addons, work.el.output, work.el.stages, work.el.resp,
      priceSec, splitSec,
      h('fieldset', { class: 'form-sec' },
        h('legend', { class: 'form-legend' }, 'Оцінка й посилання'),
        h('div', { class: 'form-grid' }, fGrade.el, fDrive.el, fChat.el)),
      rulesSec,
      h('button', { type: 'submit', hidden: true, tabIndex: -1 }));
    work.setKind(kind.value);
    layout();
    drawGrade();

    // ---------- Збереження ----------
    function read() {
      const t = (el) => el.value.trim().replace(/\s+/g, ' ');
      const pers = personal();
      const gg = O().parseAmount(gradeGot.value);
      const gm = O().parseAmount(gradeMax.value);
      const k = kind.value;
      const two = k === 'course' && W().twoPart(work.level(), work.pkg());
      const money = two ? { price: null, discount: null, discountFor: '', split: null } : single.read();
      const d = Object.assign({
        kind: k, clientId: client.value || '',
        broughtBy: brought.value, referrerId: brought.value === 'client' ? referrer.value || null : null,
        executor: pers ? 'marko' : execSeg.value,
        recordDate: recordDate.value, deadline: deadline.value, deadlineTime: deadline.value ? deadlineTime.value : '',
        currency: currency.value,
        grade: gg == null && gm == null ? null : { got: gg, max: gm },
        driveUrl: normUrl(t(driveUrl)), chatUrl: normChat(t(chatUrl)),
        rulesAgreed: pers ? (edit ? o.rulesAgreed || null : null)
          : rulesBox.input.checked ? { date: rulesDate.value, version: rulesVersion.value } : null
      }, money);
      // Поля іншого типу при зміні типу очищаються
      const empty = {
        level: '', pkg: '', topic: '', methods: [], supervisor: '', materialsAt: '', dueBy: '', term: '', addons: {}, stages: {}, respondents: null,
        sciType: '', sciTypeNote: '', urgency: '', discipline: '', teacher: '', volume: null, reqFormat: '', reqLang: '', reqSources: null, taskUrl: '', output: null
      };
      Object.assign(d, empty, work.read(k));
      if (two) {
        d.parts = {};
        PART_KEYS.forEach((id) => { d.parts[id] = Object.assign(partBlocks[id].read(), { term: partTerms[id].value }); });
      }
      return d;
    }

    function validate(d) {
      const all = [fKind, fClient, fBrought, fRef, fExec, fRecord, fGrade, fDrive, fChat, fRulesDate]
        .concat(single.fields, partBlocks.theory.fields, partBlocks.empirics.fields, work.fields);
      all.forEach((f) => f.setError(''));
      const err = (f, text) => { f.setError(text); return false; };
      if (!d.kind) return err(fKind, 'Обери тип замовлення.');
      if (!d.clientId) return err(fClient, 'Обери клієнта.');
      if (!d.broughtBy) return err(fBrought, 'Обери, хто привів клієнта.');
      if (d.broughtBy === 'client' && !d.referrerId) return err(fRef, 'Обери, хто порекомендував.');
      if (d.broughtBy === 'client' && d.referrerId === d.clientId) return err(fRef, 'Клієнт не може порекомендувати сам себе.');
      if (!d.executor) return err(fExec, 'Обери, хто виконує.');
      if (!work.validate(d.kind, d, err)) return false;
      if (!d.recordDate) return err(fRecord, 'Вкажи дату запису.');
      if (d.parts) {
        for (const id of PART_KEYS) { if (!partBlocks[id].validate(d.parts[id], err)) return false; }
      } else if (!single.validate(d, err)) return false;
      if (d.grade) {
        const { got, max } = d.grade;
        if (got == null || max == null) return err(fGrade, 'Вкажи обидва числа: бали й максимум.');
        if (isNaN(got) || isNaN(max) || !(max > 0)) return err(fGrade, 'Бали й максимум — числа, максимум більший за 0.');
        if (got > max) return err(fGrade, 'Балів не може бути більше за максимум.');
      }
      if (d.driveUrl === null) return err(fDrive, 'Встав посилання на папку: https://drive.google.com/…');
      if (d.chatUrl === null) return err(fChat, 'Встав посилання на чат (https://t.me/…) або @нікнейм.');
      if (d.rulesAgreed && !d.rulesAgreed.date) return err(fRulesDate, 'Вкажи дату згоди.');
      // Оплати вже записані — не можна непомітно перейти між «одна ціна» і «дві частини»
      if (edit && (o.payments || []).length && W().isTwoPart(o) !== !!d.parts) {
        NG.ui.toast('У замовленні вже є записи оплат. Щоб перейти ' + (d.parts ? 'на пакет із двома частинами' : 'з двох частин на один пакет') + ', спершу видали ці записи в картці, а потім запиши їх знову.', { type: 'error' });
        return false;
      }
      return true;
    }

    function save(e) {
      if (e) e.preventDefault();
      const d = read();
      if (!validate(d)) return;
      if (!edit) {
        const now = new Date().toISOString();
        if (d.parts) PART_KEYS.forEach((id) => { d.parts[id].payStatus = 'unpaid'; });
        const data = Object.assign(d, {
          status: 'new', statusAt: now, cancelledAfterStart: false, failReason: null, failNote: '',
          payStatus: 'unpaid', payments: [], repeatOf: v.repeatOf || null
        });
        const id = NG.store.create('orders', data, NG.store.entry('create', null, v.repeatOf ? { repeatOf: v.repeatOf } : null));
        m.close();
        NG.ui.toast('Замовлення створено.');
        NG.router.go('orders', id);
        return;
      }
      const flat = {};
      FIELDS.forEach((f) => { flat[f] = f.includes('.') ? NG.store.getPath(d, f) : d[f]; });
      const diff = NG.history.diff(o, flat, FIELDS);
      if (!diff.length) { m.close(); return; }
      const changes = changesFor(o, d, diff);
      const shown = diff.filter((x) => !SILENT(x.f));
      NG.store.update('orders', o.id, changes, shown.length ? NG.store.entry('edit', shown) : null);
      const after = NG.store.get('orders', o.id) || Object.assign({}, o, changes);
      notifyPartner(after, diff);
      m.close();
      NG.ui.toast('Зміни збережено.');
    }

    form.addEventListener('submit', save);
    const m = NG.ui.modal({
      title: edit ? 'Редагувати замовлення' : 'Нове замовлення', className: 'modal-form', body: form,
      footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), NG.ui.button({ label: edit ? 'Зберегти' : 'Створити замовлення', variant: 'primary', onClick: save })]
    });
    return m;
  }

  NG.orderForm = { open, FIELDS, HIST_FIELDS, changeLine, splitText, changesFor };
})(window.NG);
