/* ==========================================================================
   js/orders/form.js — форма «Нове замовлення» / «Редагувати замовлення»:
   спільна частина 8.2 (поля курсової й наукової — крок 4).
   • Хто привів — з картки клієнта, можна змінити.
   • Особистий клієнт Марка — «хто виконує» заблоковане на Марку (1.9, тест 28.7),
     «Згода з правилами» не показується (рішення К3-4).
   • Ціна, знижка (сума + «за що», К3-2) і поділ на етапі 1 вписуються вручну (27.1);
     «До сплати» = ціна − знижка, округлення вниз до цілого (26.2).
   • Кожна зміна — в історії (1.5); ручна зміна ціни чи поділу в уже створеному
     замовленні — сповіщення партнерові (1.5, 5.2, рішення П2 і К3-1).
   Оновлено: 05.11.2026 · Етап 1, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const F = NG.form;
  const U = NG.utils;
  const O = () => NG.orders;
  const C = () => NG.clients;

  // Поля форми, зміни яких пишуться в історію
  const FIELDS = ['kind', 'clientId', 'broughtBy', 'referrerId', 'executor', 'recordDate', 'deadline', 'deadlineTime',
    'price', 'currency', 'discount', 'discountFor', 'split', 'presentation', 'grade', 'driveUrl', 'chatUrl', 'rulesAgreed'];
  // Ручна зміна цих полів → сповіщення партнерові (ціна чи поділ)
  const PRICE = ['price', 'currency', 'discount'];
  const SPLIT = ['split'];

  const yesNo = (v) => (v ? 'так' : 'ні');
  const nameOf = (id) => { const c = NG.store.get('clients', id); return c ? C().fullName(c) : 'клієнт (видалено)'; };
  const part = (v) => (v == null || v === '' ? '—' : U.num(v));
  const splitText = (s) => `Марко ${part(s.marko)} · Назік ${part(s.nazik)} · каса ${part(s.cash)}`;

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
    payStatus: { label: 'Статус оплати', fmt: (v) => O().label(O().PAY, v) }
  };

  /** Рядок зміни для сповіщення: «Ціна: 160 → 180». */
  function changeLine(c) {
    const def = HIST_FIELDS[c.f] || { label: c.f };
    const v = (x) => (x == null || x === '' ? 'порожньо' : def.fmt ? def.fmt(x) : String(x));
    return `${def.label}: ${v(c.from)} → ${v(c.to)}`;
  }

  // ---------- Посилання ----------
  /** Папка на Диску: потрібне повне посилання (https://…); drive.google.com/… — допишемо https://. */
  function normUrl(s) {
    if (!s) return '';
    if (/^https?:\/\/\S+$/i.test(s)) return s;
    if (/^(drive|docs)\.google\.com\/\S+$/i.test(s)) return 'https://' + s;
    return null;
  }
  /** Чат у Telegram: посилання (t.me/…) або @нікнейм. */
  function normChat(s) {
    if (!s) return '';
    if (/^https?:\/\/\S+$/i.test(s)) return s;
    if (/^(t\.me|telegram\.me)\/\S+$/i.test(s)) return 'https://' + s;
    if (/^@[A-Za-z0-9_]{3,}$/.test(s)) return s;
    return null;
  }
  const amountIn = (v) => (v == null || v === '' ? '' : String(v).replace('.', ','));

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
   * Відкрити форму. o — наявне замовлення (редагування) або null (нове);
   * preset — для нового: { clientId, kind, executor, broughtBy, referrerId, repeatOf }.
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
      onChange: (k) => { if (!curTouched) currency.value = O().DEFAULT_CURRENCY[k] || 'USD'; recalc(); }
    });
    const fKind = F.field({ label: 'Тип', control: kind, required: true, wide: true, hint: 'Рівень, пакет, тема й етапи курсової, а також поля наукової роботи з’являться на кроці 4.' });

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

    // --- Ціна ---
    const price = F.input({ name: 'price', inputmode: 'decimal', value: amountIn(v.price), placeholder: 'напр., 160' });
    const currency = F.segmented({
      value: v.currency || O().DEFAULT_CURRENCY[v.kind] || 'USD', label: 'Валюта',
      options: [{ id: 'USD', label: '$ долари' }, { id: 'UAH', label: 'грн гривні' }],
      onChange: () => { curTouched = true; recalc(); }
    });
    const discount = F.input({ name: 'discount', inputmode: 'decimal', value: amountIn(v.discount), placeholder: '0' });
    const discountFor = F.input({ name: 'discountFor', value: v.discountFor || '', maxlength: 200, placeholder: 'напр., ранній запис' });
    const toPayEl = h('div', { class: 'topay' });
    const fPrice = F.field({ label: 'Ціна', control: price, hint: 'На етапі 1 — вручну; автоматичний розрахунок — на етапі 3.' });
    const fDiscount = F.field({ label: 'Знижка (сума)', control: discount });
    const fDiscountFor = F.field({ label: 'За що знижка', control: discountFor });

    // --- Поділ ---
    const sp = v.split || {};
    const sMarko = F.input({ name: 'splitMarko', inputmode: 'decimal', value: amountIn(sp.marko), placeholder: '0' });
    const sNazik = F.input({ name: 'splitNazik', inputmode: 'decimal', value: amountIn(sp.nazik), placeholder: '0' });
    const sCash = F.input({ name: 'splitCash', inputmode: 'decimal', value: amountIn(sp.cash), placeholder: '0' });
    const fSM = F.field({ label: 'Марко', control: sMarko });
    const fSN = F.field({ label: 'Назік', control: sNazik });
    const fSC = F.field({ label: 'Каса', control: sCash });
    const splitHint = h('div', { class: 'field-hint split-hint' });

    // --- Інше ---
    const presentation = F.checkbox({ name: 'presentation', label: 'Презентація', checked: v.presentation, hint: 'Add-on, ціна на етапі 1 — у загальній ціні.' });
    const g = v.grade || {};
    const gradeGot = F.input({ name: 'gradeGot', inputmode: 'decimal', value: amountIn(g.got), class: 'input input-num', 'aria-label': 'Бали' });
    const gradeMax = F.input({ name: 'gradeMax', inputmode: 'decimal', value: amountIn(g.max), class: 'input input-num', 'aria-label': 'Максимум' });
    const gradePct = h('span', { class: 'grade-pct mono' });
    const fGrade = F.field({ label: 'Оцінка, яку отримав клієнт', control: h('div', { class: 'range' }, gradeGot, h('span', null, 'з'), gradeMax, gradePct), hint: 'Бали й максимум, напр., 14 з 15 — CRM порахує відсоток.' });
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
    }

    function recalc() {
      const p = O().parseAmount(price.value);
      const d = O().parseAmount(discount.value);
      const cur = currency.value;
      const pay = p != null && !isNaN(p) && (d == null || !isNaN(d)) ? O().toPay({ price: p, discount: d }) : null;
      NG.ui.mount(toPayEl, h('span', { class: 'muted' }, 'До сплати: '), h('strong', { class: 'mono' }, pay == null ? '—' : U.money(pay, cur)),
        h('span', { class: 'muted' }, ' — ціна мінус знижка, вниз до цілого'));
      const parts = [sMarko, sNazik, sCash].map((x) => O().parseAmount(x.value));
      const any = parts.some((x) => x != null);
      const bad = parts.some((x) => x != null && isNaN(x));
      const sum = O().round2(parts.reduce((a, x) => a + (x && !isNaN(x) ? x : 0), 0));
      splitHint.classList.toggle('is-warn', any && !bad && pay != null && sum !== pay);
      splitHint.textContent = !any ? `Частки у валюті замовлення (${cur === 'USD' ? 'долари' : 'гривні'}). Можна заповнити пізніше.`
        : bad ? 'Частка — число, напр., 121,60.'
          : `Разом ${U.money(sum, cur)}` + (pay == null ? '' : sum === pay ? ' — збігається з «До сплати».' : ` — не збігається з «До сплати» (${U.money(pay, cur)}).`);
      const gg = O().parseAmount(gradeGot.value);
      const gm = O().parseAmount(gradeMax.value);
      gradePct.textContent = gg != null && gm > 0 && !isNaN(gg) ? U.num(O().gradePct({ grade: { got: gg, max: gm } }), 1) + '%' : '';
    }
    [price, discount, sMarko, sNazik, sCash, gradeGot, gradeMax].forEach((x) => x.addEventListener('input', recalc));

    fRef.el.hidden = brought.value !== 'client';
    // Нове замовлення з картки клієнта: «хто привів» — з картки
    if (!edit && v.clientId && !v.broughtBy) onClient(v.clientId); else drawPersonal();
    recalc();

    const form = h('form', { class: 'form', novalidate: true },
      repeatFrom ? h('div', { class: 'callout' }, NG.icon('refresh', { size: 'sm' }),
        h('span', null, `За зразком замовлення від ${U.dateShort(repeatFrom.recordDate)}: тип, хто виконує і хто привів. Дати, ціна й оплата — нові.`)) : null,
      h('fieldset', { class: 'form-sec' },
        h('legend', { class: 'form-legend' }, 'Замовлення'),
        h('div', { class: 'form-grid' }, fKind.el, fClient.el, fBrought.el, fRef.el, fExec.el)),
      h('fieldset', { class: 'form-sec' },
        h('legend', { class: 'form-legend' }, 'Дати'),
        h('div', { class: 'form-grid form-grid-3' }, fRecord.el,
          F.field({ label: 'Дедлайн', control: deadline }).el,
          F.field({ label: 'Час дедлайну', control: deadlineTime, hint: 'Необов’язково.' }).el)),
      h('fieldset', { class: 'form-sec' },
        h('legend', { class: 'form-legend' }, 'Ціна'),
        h('div', { class: 'form-grid' }, fPrice.el, F.field({ label: 'Валюта', control: currency }).el, fDiscount.el, fDiscountFor.el),
        toPayEl),
      h('fieldset', { class: 'form-sec' },
        h('legend', { class: 'form-legend' }, 'Поділ'),
        h('div', { class: 'form-grid form-grid-3' }, fSM.el, fSN.el, fSC.el),
        splitHint),
      h('fieldset', { class: 'form-sec' },
        h('legend', { class: 'form-legend' }, 'Робота й посилання'),
        presentation,
        h('div', { class: 'form-grid' }, fGrade.el, fDrive.el, fChat.el)),
      rulesSec,
      h('button', { type: 'submit', hidden: true, tabIndex: -1 }));

    // ---------- Збереження ----------
    function read() {
      const t = (el) => el.value.trim().replace(/\s+/g, ' ');
      const pers = personal();
      const parts = { marko: O().parseAmount(sMarko.value), nazik: O().parseAmount(sNazik.value), cash: O().parseAmount(sCash.value) };
      const anySplit = Object.keys(parts).some((k) => parts[k] != null);
      const gg = O().parseAmount(gradeGot.value);
      const gm = O().parseAmount(gradeMax.value);
      const disc = O().parseAmount(discount.value);
      return {
        kind: kind.value, clientId: client.value || '',
        broughtBy: brought.value, referrerId: brought.value === 'client' ? referrer.value || null : null,
        executor: pers ? 'marko' : execSeg.value,
        recordDate: recordDate.value, deadline: deadline.value, deadlineTime: deadline.value ? deadlineTime.value : '',
        price: O().parseAmount(price.value), currency: currency.value,
        discount: disc === 0 ? null : disc, discountFor: disc ? t(discountFor) : '',
        split: anySplit ? parts : null,
        presentation: presentation.input.checked,
        grade: gg == null && gm == null ? null : { got: gg, max: gm },
        driveUrl: normUrl(t(driveUrl)), chatUrl: normChat(t(chatUrl)),
        rulesAgreed: pers ? (edit ? o.rulesAgreed || null : null)
          : rulesBox.input.checked ? { date: rulesDate.value, version: rulesVersion.value } : null
      };
    }

    function validate(d) {
      const all = [fKind, fClient, fBrought, fRef, fExec, fRecord, fPrice, fDiscount, fDiscountFor, fSM, fSN, fSC, fGrade, fDrive, fChat, fRulesDate];
      all.forEach((f) => f.setError(''));
      const err = (f, text) => { f.setError(text); return false; };
      if (!d.kind) return err(fKind, 'Обери тип замовлення.');
      if (!d.clientId) return err(fClient, 'Обери клієнта.');
      if (!d.broughtBy) return err(fBrought, 'Обери, хто привів клієнта.');
      if (d.broughtBy === 'client' && !d.referrerId) return err(fRef, 'Обери, хто порекомендував.');
      if (d.broughtBy === 'client' && d.referrerId === d.clientId) return err(fRef, 'Клієнт не може порекомендувати сам себе.');
      if (!d.executor) return err(fExec, 'Обери, хто виконує.');
      if (!d.recordDate) return err(fRecord, 'Вкажи дату запису.');
      if (d.price != null && isNaN(d.price)) return err(fPrice, 'Ціна — число, напр., 160 або 152,50.');
      if (d.discount != null && isNaN(d.discount)) return err(fDiscount, 'Знижка — число, напр., 8.');
      if (d.discount && d.price == null) return err(fPrice, 'Спершу вкажи ціну.');
      if (d.discount && d.discount > d.price) return err(fDiscount, 'Знижка більша за ціну.');
      if (d.discount && !d.discountFor) return err(fDiscountFor, 'Напиши, за що знижка.');
      const sf = { marko: fSM, nazik: fSN, cash: fSC };
      if (d.split) for (const k of Object.keys(sf)) { if (d.split[k] != null && isNaN(d.split[k])) return err(sf[k], 'Частка — число, напр., 121,60.'); }
      if (d.grade) {
        const { got, max } = d.grade;
        if (got == null || max == null) return err(fGrade, 'Вкажи обидва числа: бали й максимум.');
        if (isNaN(got) || isNaN(max) || !(max > 0)) return err(fGrade, 'Бали й максимум — числа, максимум більший за 0.');
        if (got > max) return err(fGrade, 'Балів не може бути більше за максимум.');
      }
      if (d.driveUrl === null) return err(fDrive, 'Встав посилання на папку: https://drive.google.com/…');
      if (d.chatUrl === null) return err(fChat, 'Встав посилання на чат (https://t.me/…) або @нікнейм.');
      if (d.rulesAgreed && !d.rulesAgreed.date) return err(fRulesDate, 'Вкажи дату згоди.');
      return true;
    }

    function save(e) {
      if (e) e.preventDefault();
      const d = read();
      if (!validate(d)) return;
      if (!edit) {
        const now = new Date().toISOString();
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
      const diff = NG.history.diff(o, d, FIELDS);
      if (!diff.length) { m.close(); return; }
      const changes = {};
      diff.forEach((x) => { changes[x.f] = d[x.f]; });
      NG.store.update('orders', o.id, changes, NG.store.entry('edit', diff));
      notifyPartner(Object.assign({}, o, changes), diff);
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

  NG.orderForm = { open, FIELDS, HIST_FIELDS, changeLine, splitText };
})(window.NG);
