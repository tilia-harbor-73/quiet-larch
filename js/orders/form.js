/* ==========================================================================
   js/orders/form.js — форма «Нове замовлення» / «Редагувати замовлення»:
   спільна частина 8.2 + поля під тип (8.3–8.5, js/orders/form-work.js).
   • Хто привів — з картки клієнта, можна змінити.
   • Особистий клієнт Марка — «хто виконує» заблоковане на Марку (1.9, тест 28.7),
     «Згода з правилами» не показується (рішення К3-4).
   • Ціна, знижка (сума + «за що», К3-2) і поділ — js/orders/form-money.js (на етапі 1 —
     вручну, 27.1); «До сплати» = ціна − знижка, вниз до цілого (26.2).
     У повних пакетах бакалаврської й магістерської — окремо теорія й емпірика (8.4, К4-2).
   • Кожна зміна — в історії (1.5); ручна зміна ціни чи поділу (і в частинах) в уже
     створеному замовленні — сповіщення партнерові (1.5, 5.2, рішення П2 і К3-1).
   Етап 3, крок 2: дата запису — за замовчуванням сьогодні (26.7); період запису
   й ранній тариф — під датами (13.2, 13.2а); у строках частин — лише доступні
   (13.8–13.11, Е3-19); дедлайн CRM ставить за обраним строком — від дати теми
   й методички (поки її немає — від дати запису), емпірика повного пакета — від
   здачі теорії чи отримання даних; змінений вручну дедлайн CRM не чіпає (Е3-5).
   Етап 3, крок 3: ціну ставить CRM (js/orders/form-price.js, js/price/calc.js):
   у полі ціни — пораховане з націнками, під ним — як порахувано й варіанти строку
   з цінами (13.20); ручна ціна — з поясненням і сповіщенням партнерові, і в новому
   замовленні (1.5, Е3-20); знімок розрахунку (calc) зберігається в замовленні (12.1).
   Перед терміновим замовленням — попередження «На ці 2 тижні вже треба здати N
   робіт» з «Беремо» / «Відмовитися» (8.8, 13.14, Е3-14, js/orders/urgent.js);
   після відмови — довший строк або «не відбулось». Посеред роботи строк у формі
   заблоковано — «Змінити строк» у картці (13.13, js/pages/order-term.js).
   Етап 3, крок 4: поділ ставить CRM (js/orders/form-split.js, js/price/split.js):
   у полях поділу — частки Марка, Назіка й каси за 14.2–14.6 і 12.7, під ними —
   як поділено; «Виконують удвох або роботу передали» — хто виконує теорію й
   емпіріку (Е3-6), «хто зробив» add-ons; ручний поділ — з поясненням і
   сповіщенням партнерові (1.5, 14.7). Історія змін і сповіщення винесено в
   js/orders/form-hist.js (файл став завеликим).
   Етап 4, крок 2 (за переглядом, «1 — А»): під «Хто порекомендував» —
   підказка, що в замовленні це лише для поділу доходу (14.3), а купон і
   рейтинг за рекомендацію CRM рахує за карткою клієнта (11.4); якщо в картці
   клієнта записано інше — окремий рядок про це. Поведінка форми не змінилась.
   Етап 4, крок 3: знижку ставить CRM (js/orders/form-discount.js, js/price/discount.js):
   у полі «Знижка» — сума за рівнем, амбасадором, другом і раннім записом у межах
   15% (11.2, 11.3, 11.5, 11.6, 11.7), під ціною — як порахована; ручна знижка — з
   поясненням і сповіщенням партнерові (Е4-14); під періодом запису — «Бонус за
   ранній запис» (js/orders/form-work.js); у варіантах строку — до сплати зі
   знижкою (Е4-23). Знімок discCalc і поля discountWhy, earlyBonus, free — у
   замовленні.
   Етап 4, крок 3 (порція 2): нове замовлення проблемного клієнта — «За
   передоплатою» (сума за 16.9) або «За згодою обох» з галочкою «[партнер]
   погодився» (11.8, Е4-10; js/orders/problem-terms.js): без вибору нове
   замовлення не зберігається; вибір — в історії (поле problemTerms) і
   сповіщенням партнерові.
   Правка за переглядом (2026.12.12-9): «Варіанти строку з цінами» перемальовуються
   одразу, коли знижку вписують чи стирають руками або натискають «Взяти знижку
   CRM» — «до сплати зі знижкою» рахується з тієї знижки, що в полях (Е4-23).
   Етап 4, крок 4: блок «Бонуси клієнта» (js/orders/form-bonus.js) — під «Бонусом
   за ранній запис» (курсова чи диплом) або під терміновістю (наукова): правки
   керівника золотому, add-on за семестр, купон. Подаровані add-ons — у полі free,
   купон — у полі coupon { id, kind }; ціна, знижка, «До сплати», поділ і варіанти
   строку перераховуються разом із ними. Купон увімкнено без жодного add-on —
   не зберігається.
   Етап 5, крок 1: «Версія правил» — усі версії з бази (js/texts/rules.js), від
   найновішої. Нова згода — версія, чинна на «Дату згоди»: змінили дату —
   версія йде за нею, доки її не обрали вручну («Вирішив будівник» д).
   У замовленні зі згодою — записана версія (навіть якщо її вже немає в базі:
   тоді вона лишається у списку з підписом з id). Поки правил у базі немає —
   одна версія «від 29.10.2026» і підказка завантажити стартовий вміст.
   Етап 5, крок 2: поле «Посилання на гугл-опитувальник» (formUrl, Е5-2, 26.5) —
   у курсовій чи дипломі, коли гугл-опитувальник є в замовленні (входить у
   пакет, взятий add-on або безкоштовний за бонусом); його бере шаблон 4.
   Порожнє дозволено, інакше — https://…; опитувальник прибрали — поле
   ховається, значення не стирається.
   Етап 5, крок 2а: «Тип» — третя кнопка «Гугл-опитувальник під ключ» (Е5-23):
   блок «Опитувальник» (js/orders/form-work.js), «Посилання на гугл-опитувальник»
   у ньому видно завжди; валюта — гривні; ціна — з «Прайсу» (js/price/calc.js),
   поділ «тому, хто робить» / «іншому» (js/price/split.js); знижки, бонусів, «Проблемний клієнт» і
   оцінки немає; під «Хто привів» — «На поділ цього замовлення не впливає».
   Поля знижки (discount, discountFor, discountWhy, discCalc, coupon, free,
   earlyBonus) у новий опитувальник не пишуться.
   Оновлено: 17.12.2026 · Етап 5, крок 2а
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

  const HS = () => NG.orderHist;
  const PART_KEYS = ['theory', 'empirics'];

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

    const referrer = F.picker({ items, value: v.referrerId || '', placeholder: 'Почни вводити ім’я клієнта', label: 'Хто порекомендував', onChange: () => drawRefNote() });
    const fRef = F.field({ label: 'Хто порекомендував', control: referrer, required: true, wide: true, className: 'field-referrer',
      hint: 'Тут — лише для поділу доходу цього замовлення (14.3). Купон і рейтинг за рекомендацію CRM рахує за карткою клієнта (11.4).' });
    const brought = F.segmented({ value: v.broughtBy || '', options: C().BROUGHT, label: 'Хто привів', onChange: (b) => { fRef.el.hidden = b !== 'client'; drawRefNote(); split.refresh(); } });
    // У замовленні й у картці клієнта «за рекомендацією» записано по-різному — кажемо про це (бонуси — за карткою, 11.4)
    const refNote = h('div', { class: 'field field-wide field-note ref-order-note', hidden: true, role: 'status' });
    function drawRefNote() {
      const c = client.value ? NG.store.get('clients', client.value) : null;
      const name = (id) => { const r = id ? NG.store.get('clients', id) : null; return r ? C().fullName(r) : 'клієнт (видалено)'; };
      let text = '';
      if (c && !c.personal && brought.value) {
        const here = brought.value === 'client';
        const card = c.broughtBy === 'client' && !!c.referrerId;
        if (here && !card) {
          text = `У картці клієнта — «${C().label(C().BROUGHT, c.broughtBy) || 'не вказано'}», тож рекомендацію не записано: купона й рейтингу за неї не буде. Рекомендація записується в картці клієнта («Хто привів» → «Інший клієнт»).`;
        } else if (here && card && referrer.value && referrer.value !== c.referrerId) {
          text = `У картці клієнта порекомендував інший — ${name(c.referrerId)}: купон і рейтинг за рекомендацію рахуються за карткою.`;
        } else if (!here && card) {
          text = `У картці клієнта — за рекомендацією: ${name(c.referrerId)}. Купон і рейтинг за рекомендацію рахуються за карткою; тут — лише поділ цього замовлення.`;
        }
      }
      refNote.textContent = text;
      refNote.hidden = !text;
    }
    const fBrought = F.field({ label: 'Хто привів', control: brought, required: true, wide: true, hint: 'Підставлено з картки клієнта; можна змінити.' });
    // Гугл-опитувальник (крок 2а): поділ від «хто привів» не залежить
    const broughtSurvey = h('div', { class: 'field-hint brought-survey', hidden: true }, 'На поділ цього замовлення не впливає.');
    fBrought.el.insertBefore(broughtSurvey, fBrought.el.querySelector('.field-error'));

    const execSeg = F.segmented({ value: v.executor || '', options: [{ id: 'marko', label: 'Марко' }, { id: 'nazik', label: 'Назік' }], label: 'Хто виконує', onChange: () => split.refresh() });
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
    let bonus = null; // бонуси клієнта (етап 4, крок 4) — нижче, після ціни
    const work = NG.orderWorkForm.build(v, {
      edit, client: () => NG.store.get('clients', client.value), recordDate: () => recordDate.value || U.today(),
      onChange: () => { armed = true; layout(); }, bonus: () => bonus
    });

    // --- Гроші: на все замовлення або по частинах (К4-2) ---
    const currency = F.segmented({
      value: v.currency || O().DEFAULT_CURRENCY[v.kind] || 'USD', label: 'Валюта',
      options: [{ id: 'USD', label: '$ долари' }, { id: 'UAH', label: 'грн гривні' }],
      onChange: () => { curTouched = true; recalcAll(); price.refresh(); }
    });
    const fCurrency = F.field({ label: 'Валюта', control: currency });
    const cur = () => currency.value;
    let disc = null; // знижка (етап 4, крок 3) — нижче, після ціни
    let terms = null; // нове замовлення проблемного клієнта (етап 4, крок 3, Е4-10) — нижче, після поділу
    const single = M().block({ values: v, currency: cur, onInput: () => { if (disc) disc.refresh(); split.refresh(); if (terms) terms.refresh(); } });
    const pv = (id) => (v.parts || {})[id] || {};
    const partBlocks = {};
    const partTerms = {};
    PART_KEYS.forEach((id) => {
      partBlocks[id] = M().block({ values: pv(id), prefix: id, currency: cur, onInput: () => { drawTotal(); if (disc) disc.refresh(); split.refresh(); if (terms) terms.refresh(); }, priceLabel: 'Ціна ' + (id === 'theory' ? 'теорії' : 'емпірики') });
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
    /** Строки частин повного пакета — лише доступні (13.8–13.11, 13.17); посеред роботи — заблоковані (13.13). */
    function drawPartTerms() {
      if (!(kind.value === 'course' && W().twoPart(work.level(), work.pkg()))) return;
      PART_KEYS.forEach((id) => {
        if (mid) {
          const t = partTerms[id].dataset.value || '';
          NG.ui.mount(partTerms[id], h('option', { value: t }, t ? W().termLabel(work.level(), work.pkg(), t) : 'не вказано'));
          partTerms[id].value = t;
          partTerms[id].disabled = true;
          partHints[id].textContent = MID_TEXT;
          return;
        }
        partTerms[id].disabled = false;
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
      partBlocks[id].splitGrid, partBlocks[id].splitHint, partBlocks[id].splitCalcEl);
    const priceParts = h('div', { class: 'price-parts' },
      partsCurBox,
      h('div', { class: 'field-hint' }, 'Повний пакет: у кожної частини свій строк, ціна, знижка, поділ і оплата (8.4). Ціну CRM ділить у пропорції theory only : empirica only (2/3 і 1/3); add-ons і презентація — разом з емпірикою. Поділ кожної частини CRM рахує сама (14.1).'),
      partSec('theory'), partSec('empirics'), totalEl);

    // --- Автоматична ціна (крок 3): js/orders/form-price.js ---
    const MID_TEXT = 'Посеред роботи строк змінюється кнопкою «Змінити строк» у картці замовлення (13.13).';
    const mid = edit && NG.orderTerm.midWork(o);
    const isTwo = () => kind.value === 'course' && W().twoPart(work.level(), work.pkg());
    function priceValues() {
      const x = work.values();
      if (isTwo()) x.parts = { theory: { term: partTerms.theory.value }, empirics: { term: partTerms.empirics.value } };
      x.deadline = deadline.value;
      return x;
    }
    const mixedOf = () => {
      const c = edit && o.calc;
      return c && c.ok && c.kind === 'course' && !c.two && (c.shares || []).length === 2 ? { theory: c.shares[0].term } : null;
    };
    const price = NG.orderPrice.controller({
      edit, o, two: isTwo, kind: () => kind.value, values: priceValues, currency: cur,
      sig: () => { const x = work.values(); return JSON.stringify([kind.value, x.level, x.pkg, x.recordDate, x.materialsAt, x.dueBy, x.clientId, x.term, PART_KEYS.map((id) => partTerms[id].value), x.addons, x.free, x.presentation, x.sciType, x.urgency, currency.value]); },
      opts: () => ({ client: curClient() || null, mixed: mixedOf(), semWho: bonus ? bonus.who() : '' }),
      single, parts: partBlocks, locked: () => mid, recalc: () => recalcAll(),
      discount: () => disc,
      pick: (t) => {
        armed = true;
        if (!isTwo()) { work.setTerm(t['']); return; }
        // Спершу теорія (від її дедлайну залежать строки емпірики), потім емпірика
        partTerms.theory.dataset.value = t.theory; layout();
        partTerms.empirics.dataset.value = t.empirics; layout();
      }
    });
    // --- Знижка (етап 4, крок 3): js/orders/form-discount.js ---
    function discValues() {
      const x = work.values();
      const out = Object.assign({}, x, { id: edit ? o.id : undefined, kind: kind.value, clientId: client.value || '', recordDate: recordDate.value || U.today(), currency: currency.value });
      if (isTwo()) out.parts = { theory: priceDisc(partBlocks.theory), empirics: priceDisc(partBlocks.empirics) };
      else Object.assign(out, priceDisc(single));
      return out;
    }
    disc = NG.orderDiscount.controller({
      edit, o, kind: () => kind.value, two: isTwo, values: discValues, price: () => price.snap(), client: () => curClient() || null,
      currency: cur, single, parts: partBlocks, recalc: () => { recalcAll(); split.refresh(); price.draw(); }
    });
    // --- Бонуси клієнта (етап 4, крок 4): js/orders/form-bonus.js ---
    bonus = NG.orderBonus.controller({
      edit, o, kind: () => kind.value, client: () => curClient() || null,
      values: () => Object.assign(work.values(), { id: edit ? o.id : undefined }),
      earlySend: () => work.earlySend(), price: () => price.snap(), discValues: () => discValues(),
      setAddon: (id, on) => work.setAddon(id, on), drawAddons: () => work.drawAddons(), onChange: () => layout()
    });
    // Варіанти строку — «до сплати зі знижкою» з полів (Е4-23): перемалювати після ручного введення знижки
    [single].concat(PART_KEYS.map((id) => partBlocks[id])).forEach((b) => b.discountInput.addEventListener('input', () => price.draw()));
    const priceSec = h('fieldset', { class: 'form-sec form-sec-price' }, h('legend', { class: 'form-legend' }, 'Ціна'), price.el.variants, priceSingle, priceParts, price.el.calc, price.el.why, disc.el.calc, disc.el.why);
    // --- Поділ (крок 4): js/orders/form-split.js ---
    const priceDisc = (b) => { const r = b.read(); const ok = (x) => (x == null || isNaN(x) ? null : x); return { price: ok(r.price), discount: ok(r.discount) }; };
    function splitValues() {
      const x = work.values();
      const pers = personal();
      const out = Object.assign({}, x, {
        id: edit ? o.id : undefined, kind: kind.value, clientId: client.value || '', broughtBy: brought.value,
        executor: pers ? 'marko' : execSeg.value, recordDate: recordDate.value || U.today(), currency: currency.value
      });
      if (isTwo()) out.parts = { theory: priceDisc(partBlocks.theory), empirics: priceDisc(partBlocks.empirics) };
      else Object.assign(out, priceDisc(single));
      return out;
    }
    const split = NG.orderSplit.controller({
      edit, o, kind: () => kind.value, two: isTwo, personal: () => personal(), executor: () => (personal() ? 'marko' : execSeg.value),
      values: splitValues, price: () => price.snap(), currency: cur, single, parts: partBlocks
    });
    const splitSingle = h('div', { class: 'split-single' }, single.splitGrid, single.splitHint, single.splitCalcEl);
    const splitSec = h('fieldset', { class: 'form-sec form-sec-split' }, h('legend', { class: 'form-legend' }, 'Поділ'), split.el.who, splitSingle, split.el.note, split.el.why);
    // --- Проблемний клієнт (11.8, 16.9, Е4-10): js/orders/problem-terms.js; сума передоплати — з «До сплати» форми ---
    terms = NG.problemTerms.controller({ edit, o, client: () => curClient() || null, values: () => splitValues() });
    function recalcAll() { single.recalc(); PART_KEYS.forEach((id) => partBlocks[id].recalc()); drawTotal(); if (terms) terms.refresh(); }
    const declinedBox = h('div', { class: 'callout urgent-declined', hidden: true });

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
    // Гугл-опитувальник (Е5-2): видно, коли опитувальник є в замовленні; посилання бере шаблон 4
    const formUrl = F.input({ name: 'formUrl', type: 'url', value: v.formUrl || '', maxlength: 500, placeholder: 'https://docs.google.com/forms/…' });
    const fForm = F.field({ label: 'Посилання на гугл-опитувальник', control: formUrl, wide: true, className: 'field-form-url', hint: 'Форма, яку клієнт копіює собі. Це посилання піде в шаблон 4.' });
    const hasForm = () => {
      if (kind.value === 'survey') return true; // гугл-опитувальник під ключ — поле видно завжди (крок 2а)
      if (kind.value !== 'course') return false;
      const wv = work.values();
      return W().hasAddon(wv, 'questionnaire') || !!(wv.free || {}).questionnaire;
    };

    const ra = v.rulesAgreed || null;
    const rulesBox = F.checkbox({ name: 'rulesAgreed', label: 'Клієнт погодився з правилами співпраці', checked: !!ra, hint: 'Написав «Погоджуюсь з правилами співпраці».' });
    const rulesDate = F.input({ type: 'date', name: 'rulesDate', value: ra ? ra.date : U.today() });
    // Версія правил (етап 5, крок 1): з бази; нова згода — чинна на дату згоди, доки не обрали вручну
    const RL = NG.rules;
    const rulesVersion = F.select({ name: 'rulesVersion', value: ra ? ra.version : RL.idOn(rulesDate.value), options: RL.options(ra ? ra.version : null) });
    let rulesManual = !!ra;
    rulesVersion.addEventListener('change', () => { rulesManual = true; });
    rulesDate.addEventListener('change', () => {
      if (rulesManual || !/^\d{4}-\d\d-\d\d$/.test(rulesDate.value)) return;
      rulesVersion.value = RL.idOn(rulesDate.value);
    });
    const fRulesDate = F.field({ label: 'Дата згоди', control: rulesDate, required: true });
    const rulesMore = h('div', { class: 'form-grid' }, fRulesDate.el, F.field({ label: 'Версія правил', control: rulesVersion, className: 'field-rules-version',
      hint: RL.ready() ? 'Нова версія діє для нових замовлень, для поточних — та, на яку клієнт погодився (23.2). Тексти — Налаштування → «Правила».'
        : 'Тексти правил ще не завантажено: Налаштування → Копії → «Завантажити стартовий вміст».' }).el);
    const rulesSec = h('fieldset', { class: 'form-sec' }, h('legend', { class: 'form-legend' }, 'Згода з правилами співпраці'), rulesBox, rulesMore);
    rulesBox.input.addEventListener('change', () => {
      rulesMore.hidden = !rulesBox.input.checked;
      if (rulesBox.input.checked && !rulesManual) rulesVersion.value = RL.idOn(rulesDate.value);
    });
    rulesMore.hidden = !rulesBox.input.checked;

    const curClient = () => NG.store.get('clients', client.value);
    const personal = () => { const c = curClient(); return !!(c && c.personal); };
    // «Оцінка й посилання» — у гугл-опитувальника лише «Посилання» (крок 2а)
    const linksLegend = h('legend', { class: 'form-legend' }, 'Оцінка й посилання');
    const linksGrid = h('div', { class: 'form-grid' }, fGrade.el, fDrive.el, fChat.el, fForm.el);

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
      drawRefNote();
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
      const survey = k === 'survey';
      priceSingle.hidden = two;
      priceParts.hidden = !two;
      splitSingle.hidden = two;
      splitSec.hidden = !k;
      fForm.el.hidden = !hasForm();
      // Гугл-опитувальник (крок 2а): посилання — у блоці «Опитувальник»; оцінки, знижки й бонусів немає
      if (survey && fForm.el.parentNode !== work.el.surveyForm) work.el.surveyForm.appendChild(fForm.el);
      if (!survey && fForm.el.parentNode !== linksGrid) linksGrid.appendChild(fForm.el);
      const fh = fForm.el.querySelector('.field-hint');
      if (fh) fh.textContent = survey ? 'Готова форма, яку клієнт копіює собі. Це посилання піде в шаблон 4.' : 'Форма, яку клієнт копіює собі. Це посилання піде в шаблон 4.';
      fGrade.el.hidden = survey;
      linksLegend.textContent = survey ? 'Посилання' : 'Оцінка й посилання';
      broughtSurvey.hidden = !survey;
      single.noDiscount(survey);
      disc.el.calc.hidden = survey;
      (two ? partsCurBox : singleCurBox).appendChild(fCurrency.el);
      setLabel(fDeadline, k === 'science' ? 'Дата здачі' : two ? 'Дедлайн емпірики й усієї роботи' : 'Дедлайн');
      setLabel(fTime, k === 'science' ? 'Година здачі' : 'Час дедлайну');
      drawPartTerms();
      autoDeadlines();
      recalcAll();
      price.refresh();
      // Бонуси клієнта — під «Бонусом за ранній запис» (курсова) або під терміновістю (наукова); подаровані add-ons міняють ціну
      const spot = k === 'science' ? work.el.urgency : work.el.early;
      if (spot.nextSibling !== bonus.el) spot.after(bonus.el);
      if (bonus.refresh()) price.refresh();
      disc.refresh();
      price.draw(); // варіанти строку — із сумою зі знижкою (Е4-23)
      split.refresh();
      terms.refresh(); // сума передоплати — з «До сплати», яку щойно поставили ціна й знижка (16.9)
    }

    fRef.el.hidden = brought.value !== 'client';
    // Нове замовлення з картки клієнта: «хто привів» — з картки
    if (!edit && v.clientId && !v.broughtBy) onClient(v.clientId); else drawPersonal();
    drawRefNote();

    const repeatText = !repeatFrom ? '' : v.kind === 'survey' ? `За зразком замовлення від ${U.dateShort(repeatFrom.recordDate)}: тип, хто виконує і хто привів.`
      : `За зразком замовлення від ${U.dateShort(repeatFrom.recordDate)}: тип${v.kind === 'course' ? ', рівень і пакет' : v.kind === 'science' ? ' і дисципліна' : ''}, хто виконує і хто привів. Дати, ціна, тема й оплата — нові.`;
    const form = h('form', { class: 'form', novalidate: true },
      repeatFrom ? h('div', { class: 'callout' }, NG.icon('refresh', { size: 'sm' }), h('span', null, repeatText)) : null,
      declinedBox,
      h('fieldset', { class: 'form-sec' },
        h('legend', { class: 'form-legend' }, 'Замовлення'),
        h('div', { class: 'form-grid' }, fKind.el, fClient.el, fBrought.el, fRef.el, refNote, fExec.el)),
      terms.el,
      work.el.course, work.el.science, work.el.req, work.el.survey,
      h('fieldset', { class: 'form-sec' },
        h('legend', { class: 'form-legend' }, 'Дати'),
        h('div', { class: 'form-grid form-grid-3' }, fRecord.el, fDeadline.el, fTime.el),
        h('div', { class: 'form-grid form-grid-3' }, work.el.courseDates), work.el.period, work.el.early),
      work.el.addons, work.el.output, work.el.stages, work.el.resp,
      priceSec, splitSec,
      h('fieldset', { class: 'form-sec form-sec-links' }, linksLegend, linksGrid),
      rulesSec,
      h('button', { type: 'submit', hidden: true, tabIndex: -1 }));
    work.setKind(kind.value);
    if (mid) work.lockTerm(MID_TEXT);
    layout();
    split.start(); // поділ — після того, як CRM поставила ціну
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
        driveUrl: normUrl(t(driveUrl)), chatUrl: normChat(t(chatUrl)), formUrl: readForm(t(formUrl)),
        rulesAgreed: pers ? (edit ? o.rulesAgreed || null : null)
          : rulesBox.input.checked ? { date: rulesDate.value, version: rulesVersion.value } : null
      }, money);
      // Поля іншого типу при зміні типу очищаються
      const empty = {
        level: '', pkg: '', topic: '', hypotheses: '', methods: [], supervisor: '', materialsAt: '', dueBy: '', term: '', addons: {}, stages: {}, respondents: null, earlyBonus: '', free: null, coupon: null,
        sciType: '', sciTypeNote: '', urgency: '', discipline: '', teacher: '', volume: null, reqFormat: '', reqLang: '', reqSources: null, taskUrl: '', output: null
      };
      Object.assign(d, empty, work.read(k));
      if (two) {
        d.parts = {};
        PART_KEYS.forEach((id) => { d.parts[id] = Object.assign(partBlocks[id].read(), { term: partTerms[id].value }); });
      }
      Object.assign(d, price.read()); // calc — знімок розрахунку CRM, priceWhy — чому ціна інша (крок 3)
      Object.assign(d, disc.read()); // discCalc — знімок знижки CRM, discountWhy — чому знижка інша (етап 4, крок 3)
      Object.assign(d, split.read()); // splitCalc — знімок поділу CRM, splitWhy, partExec, addonsBy (крок 4)
      Object.assign(d, terms.read()); // problemTerms — нове замовлення проблемного клієнта (11.8, Е4-10)
      if (k === 'survey') Object.assign(d, { discount: null, discountFor: '', discountWhy: '', discCalc: null, coupon: null, free: null, earlyBonus: '', presentation: false, grade: null });
      return d;
    }

    /** Посилання на опитувальник: '' — порожньо, null — не https://; поле сховане — лишається як було (не стирається). */
    function readForm(s) {
      if (fForm.el.hidden) return s && NG.rules.isUrl(s) ? s : (edit ? o.formUrl || '' : '');
      if (!s) return '';
      return NG.rules.isUrl(s) ? s : null;
    }
    /** failed — запит зберігають як «не відбулось»: умови для проблемного клієнта тоді не потрібні. */
    function validate(d, failed) {
      const all = [fKind, fClient, fBrought, fRef, fExec, fRecord, fGrade, fDrive, fChat, fForm, fRulesDate, price.field, disc.field, split.field, bonus.field]
        .concat(single.fields, partBlocks.theory.fields, partBlocks.empirics.fields, work.fields);
      all.forEach((f) => f.setError(''));
      const err = (f, text) => { f.setError(text); return false; };
      if (!d.kind) return err(fKind, 'Обери тип замовлення.');
      if (!d.clientId) return err(fClient, 'Обери клієнта.');
      if (!d.broughtBy) return err(fBrought, 'Обери, хто привів клієнта.');
      if (d.broughtBy === 'client' && !d.referrerId) return err(fRef, 'Обери, хто порекомендував.');
      if (d.broughtBy === 'client' && d.referrerId === d.clientId) return err(fRef, 'Клієнт не може порекомендувати сам себе.');
      if (!d.executor) return err(fExec, 'Обери, хто виконує.');
      if (!failed && !terms.validate(err)) return false;
      if (!work.validate(d.kind, d, err)) return false;
      if (!bonus.validate(err)) return false;
      if (!d.recordDate) return err(fRecord, 'Вкажи дату запису.');
      if (d.parts) {
        for (const id of PART_KEYS) { if (!partBlocks[id].validate(d.parts[id], err)) return false; }
      } else if (!single.validate(d, err)) return false;
      if (!price.validate(err)) return false;
      if (!disc.validate(err)) return false;
      if (!split.validate(err)) return false;
      if (d.grade) {
        const { got, max } = d.grade;
        if (got == null || max == null) return err(fGrade, 'Вкажи обидва числа: бали й максимум.');
        if (isNaN(got) || isNaN(max) || !(max > 0)) return err(fGrade, 'Бали й максимум — числа, максимум більший за 0.');
        if (got > max) return err(fGrade, 'Балів не може бути більше за максимум.');
      }
      if (d.driveUrl === null) return err(fDrive, 'Встав посилання на папку: https://drive.google.com/…');
      if (d.chatUrl === null) return err(fChat, 'Встав посилання на чат (https://t.me/…) або @нікнейм.');
      if (d.formUrl === null) return err(fForm, 'Це не схоже на посилання: воно має починатися з https://');
      if (d.rulesAgreed && !d.rulesAgreed.date) return err(fRulesDate, 'Вкажи дату згоди.');
      // Оплати вже записані — не можна непомітно перейти між «одна ціна» і «дві частини»
      if (edit && (o.payments || []).length && W().isTwoPart(o) !== !!d.parts) {
        NG.ui.toast('У замовленні вже є записи оплат. Щоб перейти ' + (d.parts ? 'на пакет із двома частинами' : 'з двох частин на один пакет') + ', спершу видали ці записи в картці, а потім запиши їх знову.', { type: 'error' });
        return false;
      }
      return true;
    }

    // ---------- Термінове замовлення (8.8, 13.14, Е3-14) ----------
    /** Після «Відмовитися»: обрати довший строк або зберегти запит як «не відбулось». */
    function showDeclined() {
      NG.ui.mount(declinedBox, NG.icon('alert', { size: 'sm' }),
        h('span', { class: 'callout-text' }, 'Від термінового замовлення відмовились: обери довший строк — або збережи запит як «не відбулось».'),
        h('span', { class: 'callout-actions' }, NG.ui.button({
          label: 'Не відбулось…', size: 'sm', className: 'btn-urgent-fail',
          onClick: async () => { const r = await NG.urgent.askFail(); if (r) save(null, { failed: r }); }
        })));
      declinedBox.hidden = false;
      if (declinedBox.scrollIntoView) declinedBox.scrollIntoView({ block: 'nearest' });
    }

    let busy = false;
    async function save(e, x) {
      if (e && e.preventDefault) e.preventDefault();
      if (busy) return;
      const failed = x && x.failed ? x.failed : null;
      const d = read();
      if (!validate(d, !!failed)) return;
      if (!failed) {
        const ws = NG.urgent.windows(Object.assign({ status: edit ? o.status : 'new' }, d), {});
        const was = edit ? NG.urgent.windows(o, {}) : [];
        if (ws.length && NG.urgent.key(ws) !== NG.urgent.key(was)) {
          busy = true;
          const ok = await NG.urgent.ask(ws, edit ? o.id : null);
          busy = false;
          if (!ok) { showDeclined(); return; }
        }
      }
      if (!edit) {
        const now = new Date().toISOString();
        if (d.parts) PART_KEYS.forEach((id) => { d.parts[id].payStatus = 'unpaid'; });
        // Гугл-опитувальник (крок 2а): поля знижки й бонусів не пишуться; полів курсової й наукової теж немає
        if (d.kind === 'survey') {
          ['discount', 'discountFor', 'discountWhy', 'discCalc', 'coupon', 'free', 'earlyBonus', 'presentation', 'grade', 'level', 'pkg', 'supervisor', 'materialsAt', 'dueBy', 'term', 'addons', 'stages', 'respondents',
            'sciType', 'sciTypeNote', 'urgency', 'discipline', 'teacher', 'volume', 'reqFormat', 'reqLang', 'reqSources', 'taskUrl', 'output', 'partExec', 'addonsBy', 'problemTerms'].forEach((f) => { delete d[f]; });
        }
        const data = Object.assign(d, {
          status: failed ? 'failed' : 'new', statusAt: now, cancelledAfterStart: false, failReason: failed ? failed.value : null, failNote: failed ? failed.note : '',
          payStatus: 'unpaid', payments: [], repeatOf: v.repeatOf || null
        });
        // Вибір для проблемного клієнта — в історії створення (1.5, Е4-10)
        const born = data.problemTerms ? [{ f: 'problemTerms', from: null, to: data.problemTerms }] : null;
        const id = NG.store.create('orders', data, NG.store.entry('create', born, v.repeatOf ? { repeatOf: v.repeatOf } : null));
        HS().notifyNew(Object.assign({ id }, data));
        if (!failed) NG.problemTerms.notify(Object.assign({ id }, data));
        m.close();
        NG.ui.toast(failed ? 'Запит збережено як «не відбулось».' : 'Замовлення створено.');
        NG.router.go('orders', id);
        return;
      }
      const flat = {};
      const FIELDS = HS().FIELDS;
      FIELDS.forEach((f) => { flat[f] = f.includes('.') ? NG.store.getPath(d, f) : d[f]; });
      const diff = NG.history.diff(o, flat, FIELDS);
      if (failed) {
        flat.status = 'failed';
        d.status = 'failed';
        if (o.status !== 'failed') diff.push({ f: 'status', from: o.status, to: 'failed' });
        d.failReason = failed.value; d.failNote = failed.note;
        if (failed.value !== o.failReason) diff.push({ f: 'failReason', from: o.failReason || null, to: failed.value });
        if (failed.note !== (o.failNote || '')) diff.push({ f: 'failNote', from: o.failNote || '', to: failed.note });
      }
      if (!diff.length) { m.close(); return; }
      const changes = HS().changesFor(o, d, diff);
      if (failed && o.status !== 'failed') changes.statusAt = new Date().toISOString();
      const shown = diff.filter((y) => !HS().SILENT(y.f));
      NG.store.update('orders', o.id, changes, shown.length ? NG.store.entry('edit', shown) : null);
      const after = NG.store.get('orders', o.id) || Object.assign({}, o, changes);
      HS().notifyPartner(after, diff, { priceWhy: o.priceWhy || '', splitWhy: o.splitWhy || '', discountWhy: o.discountWhy || '' });
      if (diff.some((y) => y.f === 'problemTerms')) NG.problemTerms.notify(after, o.problemTerms || null);
      m.close();
      NG.ui.toast(failed ? 'Запит позначено «не відбулось».' : 'Зміни збережено.');
    }

    form.addEventListener('submit', save);
    const m = NG.ui.modal({
      title: edit ? 'Редагувати замовлення' : 'Нове замовлення', className: 'modal-form', body: form,
      footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), NG.ui.button({ label: edit ? 'Зберегти' : 'Створити замовлення', variant: 'primary', onClick: save })]
    });
    return m;
  }

  // Для картки, «Чекаємо від клієнта» й «Змінити строк» — те саме, що й раніше (js/orders/form-hist.js)
  const H = NG.orderHist;
  NG.orderForm = { open, FIELDS: H.FIELDS, HIST_FIELDS: H.HIST_FIELDS, histFields: H.fieldsFor, changeLine: H.changeLine, splitText: H.splitText, changesFor: H.changesFor };
})(window.NG);
