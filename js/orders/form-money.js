/* ==========================================================================
   js/orders/form-money.js — гроші у формі замовлення: ціна, знижка (сума +
   «за що», рішення К3-2), «До сплати» (26.2) і поділ Марко / Назік / каса.
   На етапі 1 — вручну (27.1). Один блок — на все замовлення; у повних пакетах
   бакалаврської й магістерської — свій блок у кожній частині (8.4, К4-2).
   Етап 3, крок 3: ціну ставить CRM (js/orders/form-price.js) — блок віддає поле
   ціни (priceInput) і setPrice().
   Етап 3, крок 4: поділ ставить CRM (js/orders/form-split.js, js/price/split.js) —
   блок віддає поля поділу (splitInputs) і setSplit(); під ними — місце для
   «як поділено» (splitCalcEl).
   Етап 4, крок 3: знижку ставить CRM (js/orders/form-discount.js, js/price/discount.js) —
   блок віддає поле знижки (discountInput), setDiscount(), setDiscountFor() і
   showFor(): поле «За що знижка» видно, лише коли CRM знижку не рахує (стартового
   вмісту етапу 4 ще немає або старе замовлення з ручною знижкою) — тоді, як і досі,
   «за що» обов’язкове; коли рахує — склад знижки пише CRM, а для іншої суми є
   «Чому знижка інша» (Е4-14).
   Етап 5, крок 2а: noDiscount(on) — у гугл-опитувальника під ключ знижки немає:
   поля «Знижка» й «За що знижка» сховані й порожні, «До сплати» = ціна.
   Оновлено: 17.12.2026 · Етап 5, крок 2а
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const F = NG.form;
  const U = NG.utils;
  const O = () => NG.orders;

  const amountIn = (v) => (v == null || v === '' ? '' : String(v).replace('.', ',').replace(/^-/, '−'));
  /** Частка поділу: як сума, але може бути від’ємною (каса оплачує знижку на наукову, 14.6). */
  function parseShare(s) {
    const t = String(s == null ? '' : s).replace(/[\s  ]/g, '').replace(/^[−–]/, '-');
    if (/^-\d/.test(t)) { const x = O().parseAmount(t.slice(1)); return x == null || isNaN(x) ? NaN : -x; }
    return O().parseAmount(t);
  }

  /**
   * Блок грошей. o.values — { price, discount, discountFor, split }; o.prefix — '' для
   * замовлення, 'theory' / 'empirics' для частини (імена полів: theoryPrice…);
   * o.currency() — поточна валюта; o.onInput — після кожної зміни.
   * → { priceGrid, splitGrid, splitHint, splitCalcEl, splitInputs, read(), validate(err),
   *     recalc(), toPay(), setPrice(), setSplit() }
   */
  function block(o) {
    const v = o.values || {};
    const n = (x) => (o.prefix ? o.prefix + x.charAt(0).toUpperCase() + x.slice(1) : x);
    const price = F.input({ name: n('price'), inputmode: 'decimal', value: amountIn(v.price), placeholder: o.pricePlaceholder || 'напр., 160' });
    const discount = F.input({ name: n('discount'), inputmode: 'decimal', value: amountIn(v.discount), placeholder: '0' });
    const discountFor = F.input({ name: n('discountFor'), value: v.discountFor || '', maxlength: 200, placeholder: 'напр., ранній запис' });
    const toPayEl = h('div', { class: 'topay' });
    const fPrice = F.field({ label: o.priceLabel || 'Ціна', control: price, hint: o.priceHint || null });
    const fDiscount = F.field({ label: 'Знижка (сума)', control: discount });
    const fDiscountFor = F.field({ label: 'За що знижка', control: discountFor });

    const sp = v.split || {};
    const sMarko = F.input({ name: n('splitMarko'), inputmode: 'decimal', value: amountIn(sp.marko), placeholder: '0' });
    const sNazik = F.input({ name: n('splitNazik'), inputmode: 'decimal', value: amountIn(sp.nazik), placeholder: '0' });
    const sCash = F.input({ name: n('splitCash'), inputmode: 'decimal', value: amountIn(sp.cash), placeholder: '0' });
    const fSM = F.field({ label: 'Марко', control: sMarko });
    const fSN = F.field({ label: 'Назік', control: sNazik });
    const fSC = F.field({ label: 'Каса', control: sCash });
    // У частинах — свій клас: .split-hint лишається підказкою поділу всього замовлення
    const splitHint = h('div', { class: 'field-hint ' + (o.prefix ? 'split-hint-part' : 'split-hint') });
    let noDisc = false; // гугл-опитувальник: знижки немає (крок 2а)
    let forOn = true;

    function toPay() {
      const p = O().parseAmount(price.value);
      const d = O().parseAmount(discount.value);
      return p != null && !isNaN(p) && (d == null || !isNaN(d)) ? O().toPayOne({ price: p, discount: d }) : null;
    }

    /** «До сплати» і підказка під поділом (без o.onInput). */
    function draw() {
      const cur = o.currency();
      const pay = toPay();
      NG.ui.mount(toPayEl, h('span', { class: 'muted' }, 'До сплати: '), h('strong', { class: 'mono' }, pay == null ? '—' : U.money(pay, cur)),
        h('span', { class: 'muted' }, noDisc ? ' — ціна, вниз до цілого; знижок на цю послугу немає' : ' — ціна мінус знижка, вниз до цілого'));
      const parts = [sMarko, sNazik, sCash].map((x) => parseShare(x.value));
      const any = parts.some((x) => x != null);
      const bad = parts.some((x) => x != null && isNaN(x));
      const sum = O().round2(parts.reduce((a, x) => a + (x && !isNaN(x) ? x : 0), 0));
      splitHint.classList.toggle('is-warn', any && !bad && pay != null && sum !== pay);
      splitHint.textContent = !any ? `Частки у валюті замовлення (${cur === 'USD' ? 'долари' : 'гривні'}). Можна заповнити пізніше.`
        : bad ? 'Частка — число, напр., 121,60.'
          : `Разом ${U.money(sum, cur)}` + (pay == null ? '' : sum === pay ? ' — збігається з «До сплати».' : ` — не збігається з «До сплати» (${U.money(pay, cur)}).`);
    }
    function recalc() {
      draw();
      if (o.onInput) o.onInput();
    }
    [price, discount, sMarko, sNazik, sCash].forEach((x) => x.addEventListener('input', recalc));

    function read() {
      const t = (el) => el.value.trim().replace(/\s+/g, ' ');
      const parts = { marko: parseShare(sMarko.value), nazik: parseShare(sNazik.value), cash: parseShare(sCash.value) };
      const anySplit = Object.keys(parts).some((k) => parts[k] != null);
      const disc = O().parseAmount(discount.value);
      return {
        price: O().parseAmount(price.value),
        discount: disc === 0 ? null : disc, discountFor: disc ? t(discountFor) : '',
        split: anySplit ? parts : null
      };
    }

    const fields = [fPrice, fDiscount, fDiscountFor, fSM, fSN, fSC];
    /** Перевірка: d — read(); err(field, text) → false. */
    function validate(d, err) {
      if (d.price != null && isNaN(d.price)) return err(fPrice, 'Ціна — число, напр., 160 або 152,50.');
      if (d.discount != null && isNaN(d.discount)) return err(fDiscount, 'Знижка — число, напр., 8.');
      if (d.discount && d.price == null) return err(fPrice, 'Спершу вкажи ціну.');
      if (d.discount && d.discount > d.price) return err(fDiscount, 'Знижка більша за ціну.');
      if (d.discount && !d.discountFor && !fDiscountFor.el.hidden) return err(fDiscountFor, 'Напиши, за що знижка.');
      const sf = { marko: fSM, nazik: fSN, cash: fSC };
      if (d.split) for (const k of Object.keys(sf)) { if (d.split[k] != null && isNaN(d.split[k])) return err(sf[k], 'Частка — число, напр., 121,60.'); }
      return true;
    }

    /** Поставити ціну (CRM): без події input — щоб не вважалось ручною зміною. */
    function setPrice(x) {
      price.value = amountIn(x);
      recalc();
    }
    /** Поставити знижку (CRM): без події input — щоб не вважалась ручною; без o.onInput. */
    function setDiscount(x) {
      discount.value = x == null || x === 0 ? '' : amountIn(x);
      draw();
    }
    /** «За що знижка» (склад від CRM або порожньо при ручній знижці). */
    function setDiscountFor(t) { discountFor.value = t || ''; }
    /** Чи показувати поле «За що знижка» (лише коли CRM знижку не рахує). */
    function showFor(on) { forOn = !!on; fDiscountFor.el.hidden = !on || noDisc; if (!on || noDisc) fDiscountFor.setError(''); }
    /** Без знижки (гугл-опитувальник під ключ, крок 2а): поля сховані й порожні; on = false — знову видно. */
    function noDiscount(on) {
      const was = noDisc;
      noDisc = !!on;
      fDiscount.el.hidden = noDisc;
      fDiscountFor.el.hidden = noDisc || !forOn;
      if (noDisc) {
        fDiscount.setError(''); fDiscountFor.setError('');
        if (discount.value || discountFor.value) { discount.value = ''; discountFor.value = ''; }
      }
      if (was !== noDisc) draw();
    }
    /** Поставити поділ (CRM): s — { marko, nazik, cash } або null (очистити); без o.onInput. */
    function setSplit(s) {
      sMarko.value = s ? amountIn(s.marko) : '';
      sNazik.value = s ? amountIn(s.nazik) : '';
      sCash.value = s ? amountIn(s.cash) : '';
      draw();
    }
    /** Поділ у полях: { marko, nazik, cash } (null — порожньо, NaN — не число). */
    const splitNow = () => ({ marko: parseShare(sMarko.value), nazik: parseShare(sNazik.value), cash: parseShare(sCash.value) });
    // «Як поділено» — під полями поділу (заповнює js/orders/form-split.js)
    const splitCalcEl = h('div', { class: 'split-calc', 'aria-live': 'polite' });

    return {
      fields, toPay, recalc, read, validate, priceInput: price, priceField: fPrice, setPrice,
      discountInput: discount, discountField: fDiscount, setDiscount, setDiscountFor, showFor, noDiscount,
      splitInputs: { marko: sMarko, nazik: sNazik, cash: sCash }, setSplit, splitNow, splitCalcEl,
      priceGrid: h('div', { class: 'form-grid' }, fPrice.el, o.currencyField || null, fDiscount.el, fDiscountFor.el),
      toPayEl,
      splitGrid: h('div', { class: 'form-grid form-grid-3' }, fSM.el, fSN.el, fSC.el),
      splitHint
    };
  }

  NG.orderMoney = { block, amountIn, parseShare };
})(window.NG);
