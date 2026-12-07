/* ==========================================================================
   js/orders/form-money.js — гроші у формі замовлення: ціна, знижка (сума +
   «за що», рішення К3-2), «До сплати» (26.2) і поділ Марко / Назік / каса.
   На етапі 1 — вручну (27.1). Один блок — на все замовлення; у повних пакетах
   бакалаврської й магістерської — свій блок у кожній частині (8.4, К4-2).
   Етап 3, крок 3: ціну ставить CRM (js/orders/form-price.js) — блок віддає поле
   ціни (priceInput) і setPrice(); поділ поки вручну (крок 4).
   Оновлено: 07.12.2026 · Етап 3, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const F = NG.form;
  const U = NG.utils;
  const O = () => NG.orders;

  const amountIn = (v) => (v == null || v === '' ? '' : String(v).replace('.', ','));

  /**
   * Блок грошей. o.values — { price, discount, discountFor, split }; o.prefix — '' для
   * замовлення, 'theory' / 'empirics' для частини (імена полів: theoryPrice…);
   * o.currency() — поточна валюта; o.onInput — після кожної зміни.
   * → { priceEl, splitEl, read(), validate(err), recalc(), toPay() }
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

    function toPay() {
      const p = O().parseAmount(price.value);
      const d = O().parseAmount(discount.value);
      return p != null && !isNaN(p) && (d == null || !isNaN(d)) ? O().toPayOne({ price: p, discount: d }) : null;
    }

    function recalc() {
      const cur = o.currency();
      const pay = toPay();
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
      if (o.onInput) o.onInput();
    }
    [price, discount, sMarko, sNazik, sCash].forEach((x) => x.addEventListener('input', recalc));

    function read() {
      const t = (el) => el.value.trim().replace(/\s+/g, ' ');
      const parts = { marko: O().parseAmount(sMarko.value), nazik: O().parseAmount(sNazik.value), cash: O().parseAmount(sCash.value) };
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
      if (d.discount && !d.discountFor) return err(fDiscountFor, 'Напиши, за що знижка.');
      const sf = { marko: fSM, nazik: fSN, cash: fSC };
      if (d.split) for (const k of Object.keys(sf)) { if (d.split[k] != null && isNaN(d.split[k])) return err(sf[k], 'Частка — число, напр., 121,60.'); }
      return true;
    }

    /** Поставити ціну (CRM): без події input — щоб не вважалось ручною зміною. */
    function setPrice(x) {
      price.value = amountIn(x);
      recalc();
    }

    return {
      fields, toPay, recalc, read, validate, priceInput: price, priceField: fPrice, setPrice,
      priceGrid: h('div', { class: 'form-grid' }, fPrice.el, o.currencyField || null, fDiscount.el, fDiscountFor.el),
      toPayEl,
      splitGrid: h('div', { class: 'form-grid form-grid-3' }, fSM.el, fSN.el, fSC.el),
      splitHint
    };
  }

  NG.orderMoney = { block, amountIn };
})(window.NG);
