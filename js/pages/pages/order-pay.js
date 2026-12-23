/* ==========================================================================
   js/pages/order-pay.js — гроші в картці замовлення (ТЗ 16.2–16.4, 16.8–16.10,
   14.6, 26.2, 26.3; рішення К3-3, Е3-25…Е3-27):
   • вікно «Записати оплату»: хто взяв гроші (16.3), оплата в іншій валюті за
     курсом НБУ на день оплати — CRM підтягує курс, його можна виправити;
     показує суму до сплати в цій валюті (вниз до цілого, 26.2) і записує
     обидві суми й курс (16.2); позначка «передоплата» (16.9);
   • рядки оплат, «Розподіл грошей» (не розподілено → поділено після повної
     оплати, 16.3, 16.4, 16.8), передоплата (16.9–16.10): рядок — лише поки
     робота не почалась, у рахунок передоплати — усі отримані гроші (Е3-28).
   Повернення клієнту й скасування з оплатою за зроблене — js/pages/order-refund.js.
   Підказка про суму оплат (поза ТЗ, за згодою Марка, 05.11.2026) — тепер з
   урахуванням курсу.
   Етап 3, крок 5 (новий файл; вікно оплати й підказка перенесені з
   js/pages/order-card.js; правка Е3-28 — 08.12.2026).
   Етап 3, крок 6: у «Розподілі грошей» — прямі витрати (14.6, 16.4).
   Етап 4, крок 3: замовлення проблемного клієнта «за згодою обох» (11.8, Е4-10) —
   рядка «Передоплата» немає; якщо передоплату вже записали — видно, скільки
   отримано, без «ще …» і «Записати передоплату».
   Правка за переглядом (2026.12.12-9, уточнення 1а): «за згодою обох» — у рядку
   «Передоплата» лише сума оплат із позначкою «передоплата» («Отримано передоплату $40»),
   а не всі гроші замовлення.
   Оновлено: 12.12.2026 · Етап 4, крок 3 (правка за переглядом)
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const F = NG.form;
  const O = () => NG.orders;
  const W = () => NG.work;
  const PM = () => NG.payments;
  const R = () => NG.rates;
  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  const partName = (p) => (p === 'theory' ? 'теорії' : p === 'empirics' ? 'емпірики' : '');
  const pname = (p) => (p === 'kasa' ? 'каса' : (NG.dict.people[p] || {}).name || '');
  const fresh = (o) => NG.store.get('orders', o.id) || o;
  const CUR_OPTS = [{ id: 'USD', label: '$ долари' }, { id: 'UAH', label: 'грн гривні' }];
  const PEOPLE_OPTS = () => ['marko', 'nazik'].map((p) => ({ id: p, label: NG.dict.people[p].name }));
  const amountIn = (v) => (v == null || v === '' ? '' : String(v).replace('.', ','));

  // ---------- Підказка про суму оплат (поза ТЗ, за згодою Марка) ----------
  /**
   * Що сказати про суму оплат: null — нічого; інакше { text, warn }. extra — нова оплата
   * ({ amount, currency, eq }), яку ще записують; status — обраний статус оплати.
   */
  function payHint(o, extra, status, part) {
    const pay = PM().due(o, part);
    if (pay == null) return null;
    const cur = o.currency;
    const list = (part == null ? (o.payments || []) : PM().paymentsOf(o, part)).concat(extra ? [extra] : []);
    if (!list.length) return null;
    if (extra && extra.currency !== cur && extra.eq == null) return { text: 'Впиши курс — тоді CRM звірить суму з «До сплати».', warn: false };
    if (list.some((p) => p.currency !== cur && p.eq == null)) return { text: 'Є оплата в іншій валюті без курсу: звірити з «До сплати» CRM не може.', warn: false };
    const got = r2(PM().paidEq(o, part) + (extra ? Number(extra.eq) || 0 : 0));
    const diff = r2(pay - got);
    const lead = extra ? `Разом з цією оплатою — ${U.money(got, cur)}` : `Оплачено ${U.money(got, cur)}`;
    if (diff > 0) {
      return status === 'paid'
        ? { text: `${lead}, а до сплати ${U.money(pay, cur)}: бракує ${U.money(diff, cur)}, хоча статус «оплачено». Перевір суму.`, warn: true }
        : { text: `${lead} з ${U.money(pay, cur)}: до сплати ще ${U.money(diff, cur)}.`, warn: false };
    }
    if (diff < 0) return { text: `${lead} — це на ${U.money(-diff, cur)} більше, ніж «До сплати» (${U.money(pay, cur)}). Перевір суму.`, warn: true };
    return status === 'paid' ? { text: `${lead}: оплачено повністю.`, warn: false }
      : { text: `${lead}: оплачено повністю — можна поставити статус «оплачено».`, warn: false };
  }
  function hintEl(x) {
    return x ? h('div', { class: 'pay-hint' + (x.warn ? ' is-warn' : '') }, x.warn ? NG.icon('alert', { size: 'sm' }) : null, h('span', null, x.text)) : null;
  }

  // ---------- Статус оплати (К3-3) ----------
  function setPayStatus(o, to, part) {
    const from = O().payStatusOf(o, part);
    if (to === from) return;
    const f = part ? `parts.${part}.payStatus` : 'payStatus';
    NG.store.update('orders', o.id, { [f]: to }, NG.store.entry('pay-status', [{ f, from, to }], part ? { part } : null));
  }

  // ---------- Вікно «Записати оплату» (К3-3, 16.2, 16.3, 16.9, 26.3) ----------
  /** opts.prepay — записуємо передоплату (у повних пакетах — у теорію). */
  function openPayment(oIn, partIn, opts) {
    const op = opts || {};
    const o = fresh(oIn);
    const part = partIn || (op.prepay && W().isTwoPart(o) ? 'theory' : undefined);
    const ocur = o.currency || 'USD';
    const pay = PM().due(o, part);
    const leftV = PM().left(o, part);
    const pp = PM().prepay(o);
    const amount = F.input({ name: 'payAmount', inputmode: 'decimal', placeholder: pay != null ? String(op.prepay && pp && pp.amount ? pp.amount : leftV != null && leftV > 0 ? leftV : pay) : 'напр., 152', 'data-autofocus': '' });
    if (op.prepay && pp && pp.amount) amount.value = amountIn(Math.max(0, r2(pp.amount - pp.got)));
    const currency = F.segmented({ value: ocur, options: CUR_OPTS, label: 'Валюта', onChange: () => { rateLoad(); guess(); } });
    const date = F.input({ type: 'date', name: 'payDate', value: U.today() });
    date.addEventListener('change', () => { rateLoad(); guess(); });
    const taker = F.segmented({ value: PM().takerDefault(o), options: PEOPLE_OPTS(), label: 'Хто взяв гроші' });
    const status = F.segmented({ value: '', options: O().PAY.filter((x) => x.id !== 'unpaid'), label: 'Статус оплати', onChange: () => { if (toPaid) toPaid.hidden = status.value !== 'paid'; hint(); } });
    const prepayBox = pp && (pp.show || op.prepay) ? F.checkbox({ name: 'payPrepay', label: 'Це передоплата (16.9)', checked: !!op.prepay || ((!part || part === 'theory') && !(o.payments || []).length && ['new', 'agreed'].includes(o.status)) }) : null;

    // Курс НБУ (26.3): лише якщо валюта оплати не та, що в замовленні
    const rate = F.input({ name: 'payRate', inputmode: 'decimal', placeholder: 'напр., 44,85' });
    const rateNote = h('div', { class: 'field-hint rate-note' });
    const rateBtn = NG.ui.button({ label: 'Курс НБУ', icon: 'refresh', size: 'sm', className: 'btn-quiet rate-btn', onClick: () => rateLoad(true) });
    const dueLine = h('div', { class: 'rate-due' });
    const fRate = F.field({ label: 'Курс НБУ, грн за $1', control: h('div', { class: 'rate-row' }, rate, rateBtn), required: true });
    const rateBox = h('div', { class: 'rate-box' }, fRate.el, rateNote, dueLine);
    let nbu = null;      // курс від НБУ на обрану дату
    let manual = false;  // курс виправили вручну
    let ask = 0;
    rate.addEventListener('input', () => { manual = true; guess(); });
    async function rateLoad(force) {
      const other = currency.value !== ocur;
      rateBox.hidden = !other;
      if (!other) { guess(); return; }
      const d = date.value;
      if (!d) return;
      if (manual && !force) { guess(); return; }
      const my = ++ask;
      rateNote.textContent = 'Отримую курс НБУ на ' + U.dateShort(d) + '…';
      rateNote.classList.remove('is-error');
      try {
        const v = await R().get(d);
        if (my !== ask) return;
        nbu = { date: d, rate: v };
        manual = false;
        rate.value = R().text(v);
        rateNote.textContent = `Курс НБУ на ${U.dateShort(d)}: ${R().text(v)} грн за $1. Можна виправити вручну.`;
      } catch (e) {
        if (my !== ask) return;
        nbu = null;
        rateNote.textContent = e.message;
        rateNote.classList.add('is-error');
      }
      guess();
    }
    const rateVal = () => (currency.value === ocur ? null : R().parse(rate.value));
    /** Еквівалент нової оплати у валюті замовлення. */
    function eqNow(a) {
      if (a == null || isNaN(a)) return null;
      if (currency.value === ocur) return a;
      const rv = rateVal();
      return rv > 0 ? PM().eqFor(a, currency.value, ocur, rv, leftV) : null;
    }
    function dueText() {
      if (currency.value === ocur) { NG.ui.mount(dueLine, null); return; }
      const rv = rateVal();
      const base = op.prepay && pp && pp.amount ? Math.max(0, r2(pp.amount - pp.got)) : leftV;
      if (!(rv > 0) || base == null || !(base > 0)) { NG.ui.mount(dueLine, null); return; }
      const raw = PM().convertRaw(base, ocur, currency.value, rv);
      const d = PM().convertDue(base, ocur, currency.value, rv);
      const how = ocur === 'USD' ? `${U.money(base, 'USD')} × ${R().text(rv)} = ${U.num(raw)}` : `${U.money(base, 'UAH')} ÷ ${R().text(rv)} = ${U.num(raw)}`;
      NG.ui.mount(dueLine, h('span', null, `${op.prepay ? 'Передоплата' : 'До сплати'} в ${currency.value === 'UAH' ? 'гривнях' : 'доларах'}: `,
        h('strong', { class: 'mono rate-due-sum' }, U.money(d, currency.value)), h('span', { class: 'muted' }, ` (${how} → вниз до цілого, 26.2) `),
        h('button', { type: 'button', class: 'link-btn rate-fill', onClick: () => { amount.value = String(d); guess(); } }, 'Вписати')));
    }

    const other = part ? (part === 'theory' ? 'empirics' : 'theory') : null;
    const lastPart = !part || O().payStatusOf(o, other) === 'paid';
    const hintBox = h('div', { class: 'pay-hint-box' });
    function hint() {
      const a = O().parseAmount(amount.value);
      NG.ui.mount(hintBox, a == null || isNaN(a) || !(a > 0) ? null : hintEl(payHint(o, { amount: a, currency: currency.value, eq: eqNow(a), part }, status.value, part)));
    }
    function guess() {
      dueText();
      const a = O().parseAmount(amount.value);
      if (a != null && !isNaN(a)) {
        const eq = eqNow(a);
        status.value = eq == null ? 'partial' : PM().guessStatus(o, part, eq) === 'paid' ? 'paid' : 'partial';
        if (toPaid) toPaid.hidden = status.value !== 'paid';
      }
      hint();
    }
    amount.addEventListener('input', guess);
    const fA = F.field({ label: 'Сума', control: amount, required: true });
    const fD = F.field({ label: 'Дата оплати', control: date, required: true });
    const fS = F.field({ label: 'Статус оплати після цього', control: status, required: true, hint: 'CRM підказує за сумою; перевір.' });
    const fT = F.field({ label: 'Хто взяв гроші', control: taker, required: true, hint: 'Від клієнтів «Марти» гроші забирає Назік, від особистих клієнтів Марка — Марко (16.3).' });
    const toPaid = o.status === 'submitted' && lastPart ? F.checkbox({ label: 'Перевести замовлення в статус «оплачено»', checked: true }) : null;
    if (toPaid) toPaid.hidden = true;
    rateBox.hidden = true;

    const save = () => {
      [fA, fD, fS, fT, fRate].forEach((f) => f.setError(''));
      const a = O().parseAmount(amount.value);
      if (a == null || isNaN(a) || !(a > 0)) { fA.setError('Сума — число більше за 0, напр., 152 або 152,50.'); return; }
      if (!date.value) { fD.setError('Вкажи дату оплати.'); return; }
      const rv = rateVal();
      if (currency.value !== ocur && !(rv > 0)) { fRate.setError('Впиши курс: скільки гривень за $1, напр., 44,85.'); return; }
      if (!status.value) { fS.setError('Обери статус оплати.'); return; }
      if (!taker.value) { fT.setError('Обери, хто взяв гроші.'); return; }
      const me = NG.session.state.person;
      const p = Object.assign({ id: U.uid(), amount: a, currency: currency.value, date: date.value, by: me, at: new Date().toISOString(), taker: taker.value }, part ? { part } : {});
      if (currency.value !== ocur) {
        p.rate = rv;
        p.rateSrc = nbu && nbu.date === date.value && Math.abs(nbu.rate - rv) < 1e-9 ? 'nbu' : 'manual';
        p.eq = eqNow(a);
      }
      if (prepayBox && prepayBox.input.checked) p.prepay = true;
      const changes = {};
      const diff = [];
      const f = part ? `parts.${part}.payStatus` : 'payStatus';
      const from = O().payStatusOf(o, part);
      if (status.value !== from) { changes[f] = status.value; diff.push({ f, from, to: status.value }); }
      if (toPaid && status.value === 'paid' && toPaid.input.checked) {
        changes.status = 'paid'; changes.statusAt = p.at;
        diff.push({ f: 'status', from: o.status, to: 'paid' });
      }
      const short = Object.assign({ amount: p.amount, currency: p.currency, date: p.date, taker: p.taker }, part ? { part } : {}, p.rate ? { rate: p.rate, eq: p.eq, ocur } : {}, p.prepay ? { prepay: true } : {});
      NG.store.update('orders', o.id, changes, NG.store.entry('payment-add', diff.length ? diff : null, { payment: short }), { union: { payments: [p] } });
      m.close();
      NG.ui.toast(p.prepay ? 'Передоплату записано.' : 'Оплату записано.');
    };
    if (amount.value) guess(); // передоплата: сума вже вписана — CRM одразу підказує статус оплати
    const head = pay != null ? `До сплати — ${U.money(pay, ocur)}` + (leftV != null && leftV !== pay ? `, ще не оплачено ${U.money(leftV, ocur)}` : '') + '.' : 'Ціну ще не вказано.';
    const m = NG.ui.modal({
      title: op.prepay ? 'Записати передоплату' : part ? 'Записати оплату ' + partName(part) : 'Записати оплату', className: 'modal-form modal-narrow modal-pay',
      text: head + (op.prepay && pp && pp.amount ? ` Передоплата — ${U.money(pp.amount, ocur)} (${pp.pct}%, 16.9).` : ''),
      body: h('form', { class: 'form', novalidate: true, onSubmit: (e) => { e.preventDefault(); save(); } },
        h('div', { class: 'form-grid' }, fA.el, F.field({ label: 'Валюта', control: currency }).el, fD.el), rateBox, fT.el, hintBox, fS.el, prepayBox, toPaid,
        h('button', { type: 'submit', hidden: true, tabIndex: -1 })),
      footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), NG.ui.button({ label: 'Записати', variant: 'primary', onClick: save })]
    });
    amount.focus();
  }

  async function removePayment(o, p) {
    const ok = await NG.ui.confirm({
      title: 'Видалити запис оплати?', danger: true, confirmText: 'Видалити',
      text: `${U.money(p.amount, p.currency)} від ${U.dateShort(p.date)}. Запис про це лишиться в історії змін; статус оплати зміни сам, якщо треба.`
    });
    if (!ok) return;
    const cur = fresh(o);
    NG.store.update('orders', o.id, { payments: (cur.payments || []).filter((x) => x.id !== p.id) },
      NG.store.entry('payment-remove', null, { payment: Object.assign({ amount: p.amount, currency: p.currency, date: p.date }, p.part ? { part: p.part } : {}) }));
  }

  // ---------- Рядки в картці ----------
  function payRow(o, p) {
    const taker = PM().takerOf(p, o);
    const other = p.currency !== o.currency;
    return h('div', { class: 'pay-row' + (p.prepay ? ' is-prepay' : '') },
      h('span', { class: 'mono pay-amount' }, U.money(p.amount, p.currency)),
      other ? h('span', { class: 'pay-eq muted' }, p.eq != null ? `= ${U.money(p.eq, o.currency)}, курс ${R().text(p.rate)}${p.rateSrc === 'manual' ? ' (вручну)' : ' НБУ'}` : 'без курсу') : null,
      h('span', { class: 'muted' }, U.dateShort(p.date)),
      p.prepay ? h('span', { class: 'tag-prepay' }, 'передоплата') : null,
      h('span', { class: 'pay-by', title: 'Гроші взяв ' + pname(taker) }, NG.ui.avatar(taker, { size: 'sm', title: 'Гроші взяв ' + pname(taker) })),
      h('button', { type: 'button', class: 'tag-x', 'aria-label': 'Видалити запис оплати', title: 'Видалити запис оплати', onClick: () => removePayment(o, p) }, NG.icon('x', { size: 'sm' })));
  }

  /** Розподіл грошей блоку (16.3, 16.4): «не розподілено — у Назіка 80 $» або «поділено: …» (з прямими витратами, 14.6). */
  const dat = (p) => (p === 'marko' ? 'Марку' : p === 'nazik' ? 'Назіку' : 'касі');
  function allocText(o, k) {
    const b = PM().allocation(o).find((x) => x.k === (k || ''));
    if (!b || !b.groups.length) return null;
    const sp = (a, cur) => ['marko', 'nazik', 'cash'].filter((x) => Math.round(a[x] * 100)).map((x) => `${x === 'cash' ? 'каса' : pname(x)} ${NG.split.money(a[x], cur)}`).join(', ');
    const bk = (a, cur) => ['marko', 'nazik', 'kasa'].filter((x) => Math.round((a[x] || 0) * 100)).map((x) => `${dat(x)} ${NG.split.money(a[x], cur)}`).join(', ');
    if (b.reason) {
      const where = b.groups.map((g) => `у ${g.holder === 'marko' ? 'Марка' : 'Назіка'} ${U.money(g.amount, g.cur)}`).join(', ');
      const why = b.reason === 'unpaid' ? 'поділ — після повної оплати (16.3)' : 'поділу немає — вкажи його в «Редагувати»';
      const ex = (b.exps || []).length ? ` · прямі витрати (${b.exps.map((e) => U.money(e.amount, e.cur)).join(', ')}) повернуться тим, хто заплатив, коли гроші поділять (14.6)` : '';
      return h('span', { class: 'alloc alloc-free' }, h('span', { class: 'alloc-tag' }, 'не розподілено'), ` ${where} · ${why}${ex}`);
    }
    const short = (b.exps || []).filter((e) => e.short > 0.004);
    return h('span', { class: 'alloc alloc-done' }, b.groups.map((g) => h('div', null, `з ${U.money(g.amount, g.cur)} у ${g.holder === 'marko' ? 'Марка' : 'Назіка'}: ${sp(g.alloc, g.cur)}`,
      g.back ? h('span', { class: 'alloc-back' }, ` · на прямі витрати: ${bk(g.back, g.cur)}`) : null)),
    short.length ? h('div', { class: 'warn-line' }, 'Грошей замовлення не вистачило, щоб повернути прямі витрати: ' + short.map((e) => `${dat(e.payer)} ще ${U.money(e.short, e.cur)}`).join(', ') + '.') : null);
  }

  /** Передоплата (16.9, 16.10). */
  function prepayRow(o, kv) {
    const pp = PM().prepay(o);
    if (!pp || !pp.show) return null; // Е3-28: лише до початку роботи (або передоплату вже отримано)
    if (o.status === 'cancelled' || o.status === 'failed') return null;
    if (pp.agreed) return kv('Передоплата', h('span', { class: 'prepay-line is-done' }, `Отримано передоплату ${U.money(pp.gotPrepay, pp.cur)}. Замовлення — за згодою обох, передоплата не потрібна (11.8).`));
    if (pp.unknown) return kv('Передоплата', h('span', { class: 'prepay-line' }, 'Клієнт проблемний: обери в його картці, чому (затримки чи конфлікт / не оплатив попередню роботу) — CRM порахує передоплату (16.9, Е3-13).'));
    if (pp.amount == null) return kv('Передоплата', h('span', { class: 'prepay-line muted' }, pp.noPrice ? 'CRM порахує, коли буде ціна.' : 'CRM порахує, коли в ній буде стартовий вміст.'));
    const why = (PM().PREPAY_WHY.find((x) => x.id === pp.why) || {}).label;
    return kv('Передоплата', h('div', { class: 'prepay-line' + (pp.done ? ' is-done' : ' is-wait') },
      h('strong', { class: 'mono prepay-sum' }, U.money(pp.amount, pp.cur)),
      h('span', { class: 'muted' }, ` — ${pp.pct}% (${PM().CAT_LABEL[pp.cat]}; проблемний: ${why}), вгору до 5 (16.9, 16.10). `),
      pp.done ? h('span', { class: 'prepay-state' }, 'Отримано.') : h('span', { class: 'prepay-state' }, pp.got > 0 ? `Отримано ${U.money(pp.got, pp.cur)} — ще ${U.money(r2(pp.amount - pp.got), pp.cur)}.` : 'Ще не отримано.'),
      pp.byParts ? h('div', { class: 'muted' }, 'Кожну наступну частину клієнт отримує після оплати попередньої (16.9).') : null,
      pp.done ? null : NG.ui.button({ label: 'Записати передоплату', icon: 'plus', size: 'sm', className: 'btn-prepay', onClick: () => openPayment(o, null, { prepay: true }) })));
  }

  /** Повернення клієнту й оплата за зроблене при скасуванні. */
  function rows(o, k, kv) {
    const a = allocText(o, k);
    return a ? kv('Розподіл грошей', a) : null;
  }
  /** Тиха кнопка «Повернути клієнту» під оплатами (помилка виконавця, зайва оплата) — коли вже є гроші й рядка повернень ще немає. */
  // ---------- Історія ----------
  const short = (x) => `${U.money(x.amount, x.currency)}` + (x.rate ? ` (= ${U.money(x.eq, x.ocur || 'USD')}, курс ${R().text(x.rate)})` : '');
  const HIST = {
    'payment-add': (e) => `записав ${e.payment.prepay ? 'передоплату' : 'оплату'} ${short(e.payment)} від ${U.dateShort(e.payment.date)}`
      + (e.payment.part ? ` (${W().label(W().PARTS, e.payment.part).toLowerCase()})` : '') + (e.payment.taker ? ` · гроші взяв ${pname(e.payment.taker)}` : ''),
    'refund-add': (e) => `записав повернення клієнту ${U.money(e.refund.amount, e.refund.currency)} від ${U.dateShort(e.refund.date)} (${e.refund.why === 'error' ? 'помилка виконавця' : 'скасування'}, віддав: ${pname(e.refund.from)})`,
    'refund-remove': (e) => `видалив запис повернення ${U.money(e.refund.amount, e.refund.currency)} від ${U.dateShort(e.refund.date)}`,
    'cancel-cost': () => 'змінив оплату за зроблене (скасування, 14.6)'
  };
  const HIST_FIELDS = {
    cancelCost: { label: 'Оплата за зроблене', fmt: (v) => (v == null ? '—' : U.num(v)) },
    cancelWhy: { label: 'Чому сума за зроблене інша' }
  };

  NG.orderPay = { payHint, hintEl, setPayStatus, openPayment, removePayment, payRow, allocText, prepayRow, rows, HIST, HIST_FIELDS, pname, CUR_OPTS, PEOPLE_OPTS };
})(window.NG);
