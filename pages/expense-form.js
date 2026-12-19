/* ==========================================================================
   js/pages/expense-form.js — вікно «Записати витрату» / «Витрата» (ТЗ 17.1,
   17.2, 14.6; рішення Е3-11, Е3-12, Е3-29…Е3-31, Е3-34).
   • Дата, сума, валюта, категорія (17.2 — з прикладами), звідки платимо
     (за категорією, 17.2), хто заплатив (Марко, Назік або з каси; особисті —
     лише сам), прив’язка (замовлення або «загальна»), «Що саме» (Е3-30),
     фото чека (необов’язкове, Е3-29; Е3-12 — js/money/receipts.js).
   • Пряма витрата — завжди до замовлення; у повному пакеті бакалаврської чи
     магістерської — частина (спершу емпіріка, Е3-31); не у валюті
     замовлення — курс НБУ на день витрати, можна виправити (Е3-11, 26.3).
     Якщо замовлення вже оплачене й поділене — CRM попереджає, що перерахує
     поділ (Е3-34).
   • Відкрита витрата: змінити (з історією змін, 1.5), замінити чи прибрати
     фото, «Скасувати запис» (помилково записана).
   Етап 3, крок 6 (новий файл).
   Оновлено: 08.12.2026 · Етап 3, крок 6
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const F = NG.form;
  const O = () => NG.orders;
  const W = () => NG.work;
  const X = () => NG.expenses;
  const R = () => NG.rates;
  const RC = () => NG.receipts;
  const PM = () => NG.payments;
  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  const amountIn = (v) => (v == null || v === '' ? '' : String(v).replace('.', ','));
  const CUR_OPTS = [{ id: 'UAH', label: 'грн гривні' }, { id: 'USD', label: '$ долари' }];
  const dat = (p) => (p === 'marko' ? 'Марку' : p === 'nazik' ? 'Назіку' : 'касі');

  /** Замовлення для вибору (без кошика й «не відбулось»), найновіші спершу. */
  function orderItems() {
    return NG.store.list('orders').filter((o) => o.status !== 'failed')
      .sort((a, b) => String(b.recordDate || '').localeCompare(String(a.recordDate || '')))
      .map((o) => ({ id: o.id, label: O().clientName(o) || 'Клієнт не знайдений', sub: W().workLabel(o) + ' · ' + U.dateShort(o.recordDate) }));
  }

  /**
   * Відкрити вікно. eIn — наявна витрата (змінити) або null (нова); preset — { orderId, cat, onSaved(v) }.
   */
  function open(eIn, preset) {
    const e = eIn ? (NG.store.get(X().COL, eIn.id) || eIn) : null;
    const p = preset || {};
    const me = NG.session.state.person || 'marko';
    let catV = e ? e.cat : (p.cat || '');
    let photoNew = null;   // нове фото { dataUrl, bytes, w, h }
    let photoDrop = false; // прибрати наявне

    const date = F.input({ type: 'date', name: 'expDate', value: e ? e.date : U.today() });
    const amount = F.input({ name: 'expAmount', inputmode: 'decimal', placeholder: 'напр., 300', value: e ? amountIn(e.amount) : '', 'data-autofocus': '' });
    const currency = F.segmented({ value: e ? e.currency : 'UAH', options: CUR_OPTS, label: 'Валюта', onChange: () => refresh(true) });
    // Категорія (17.2): кнопки з прикладами
    const catBox = h('div', { class: 'exp-cats', role: 'radiogroup', 'aria-label': 'Категорія' });
    function drawCats() {
      NG.ui.mount(catBox, X().CATS.map((c) => h('button', {
        type: 'button', role: 'radio', class: 'exp-cat' + (c.id === catV ? ' is-active' : ''), dataset: { value: c.id }, 'aria-checked': c.id === catV ? 'true' : 'false',
        onClick: () => { catV = c.id; drawCats(); refresh(true); }
      }, h('span', { class: 'exp-cat-name' }, U.cap(c.label)), h('span', { class: 'exp-cat-ex' }, c.examples))));
    }
    drawCats();
    const srcLine = h('div', { class: 'exp-src' });
    const payer = F.segmented({ value: e ? e.payer : me, options: X().PAYERS, label: 'Хто заплатив', onChange: () => refresh() });
    const bind = F.segmented({ value: (e ? e.orderId : p.orderId) ? 'order' : 'general', options: [{ id: 'general', label: 'загальна' }, { id: 'order', label: 'замовлення' }], label: 'Прив’язка', onChange: () => refresh(true) });
    const orderPick = F.picker({ items: orderItems(), value: e ? e.orderId : (p.orderId || ''), placeholder: 'Почни вводити ім’я клієнта', label: 'Замовлення', onChange: () => refresh(true) });
    const part = F.segmented({ value: e && e.part === 'theory' ? 'theory' : 'empirics', options: [{ id: 'empirics', label: 'емпіріка' }, { id: 'theory', label: 'теорія' }], label: 'Від якої частини', onChange: () => refresh() });
    const what = F.input({ name: 'expWhat', maxlength: 200, placeholder: 'напр., Telegram Premium, грудень', value: e ? e.what || '' : '' });

    // Курс НБУ (Е3-11): пряма витрата не у валюті замовлення
    const rate = F.input({ name: 'expRate', inputmode: 'decimal', placeholder: 'напр., 44,85', value: e && e.rate ? R().text(e.rate) : '' });
    const rateNote = h('div', { class: 'field-hint rate-note' });
    const eqLine = h('div', { class: 'rate-due' });
    const fRate = F.field({ label: 'Курс НБУ на день витрати, грн за $1', control: h('div', { class: 'rate-row' }, rate,
      NG.ui.button({ label: 'Курс НБУ', icon: 'refresh', size: 'sm', className: 'btn-quiet rate-btn', onClick: () => rateLoad(true) })), required: true });
    const rateBox = h('div', { class: 'rate-box' }, fRate.el, rateNote, eqLine);
    let nbu = e && e.rateSrc === 'nbu' ? { date: e.date, rate: e.rate } : null;
    let manual = !!(e && e.rateSrc === 'manual');
    let ask = 0;
    rate.addEventListener('input', () => { manual = true; eqText(); });
    date.addEventListener('change', () => refresh(true));

    // Фото чека (Е3-29, Е3-12)
    const file = h('input', { type: 'file', accept: 'image/*', class: 'exp-file', hidden: true, 'aria-label': 'Фото чека' });
    const photoBox = h('div', { class: 'exp-photo' });
    file.addEventListener('change', async () => {
      const f = file.files && file.files[0];
      file.value = '';
      if (!f) return;
      NG.ui.mount(photoBox, h('span', { class: 'muted' }, NG.icon('loader', { size: 'sm', className: 'spin' }), ' Стискаю фото…'));
      try {
        photoNew = await RC().compress(f);
        photoDrop = false;
      } catch (err) {
        NG.ui.toast(err.message, { type: 'error' });
      }
      drawPhoto();
    });
    function drawPhoto() {
      const old = e && e.photo && !photoDrop ? e.photo : null;
      const pick = (label) => NG.ui.button({ label, icon: 'camera', size: 'sm', className: 'btn-quiet exp-photo-add', onClick: () => file.click() });
      if (photoNew) {
        NG.ui.mount(photoBox, h('img', { class: 'exp-thumb', src: photoNew.dataUrl, alt: 'Фото чека' }),
          h('span', { class: 'muted' }, `${Math.round(photoNew.bytes / 1024)} КБ після стиснення`),
          pick('Інше фото'), h('button', { type: 'button', class: 'link-btn exp-photo-x', onClick: () => { photoNew = null; drawPhoto(); } }, 'Прибрати'));
        return;
      }
      if (old) {
        NG.ui.mount(photoBox, h('button', { type: 'button', class: 'link-btn exp-photo-open', onClick: () => RC().view(old) }, NG.icon('receipt', { size: 'sm' }),
          old.state === 'drive' ? ' Чек на Диску' : ' Чек (ще не на Диску — переглянути)'),
        pick('Замінити'), h('button', { type: 'button', class: 'link-btn exp-photo-x', onClick: () => { photoDrop = true; drawPhoto(); } }, 'Прибрати'));
        return;
      }
      NG.ui.mount(photoBox, pick('Додати фото чека'), h('span', { class: 'muted' }, 'необов’язково — можна додати пізніше'));
    }
    drawPhoto();

    const fA = F.field({ label: 'Сума', control: amount, required: true });
    const fD = F.field({ label: 'Дата', control: date, required: true });
    const fCat = F.field({ label: 'Категорія', control: catBox, required: true });
    const fPayer = F.field({ label: 'Хто заплатив', control: payer, required: true });
    const fBind = F.field({ label: 'Прив’язка', control: bind });
    const fOrder = F.field({ label: 'Замовлення', control: orderPick, required: true });
    const fPart = F.field({ label: 'Від якої частини віднімати', control: part, hint: 'Респонденти й друк — здебільшого емпіріка (Е3-31).' });
    const fWhat = F.field({ label: 'Що саме', control: what });
    const hintBox = h('div', { class: 'exp-hint-box' });

    const orderOf = () => (orderPick.value ? NG.store.get('orders', orderPick.value) : null);
    const needRate = () => { const o = orderOf(); return catV === 'direct' && o && currency.value !== o.currency; };
    const rateVal = () => R().parse(rate.value);
    /** Еквівалент у валюті замовлення (Е3-11). */
    function eqNow() {
      const o = orderOf();
      const a = O().parseAmount(amount.value);
      const rv = rateVal();
      if (!o || a == null || isNaN(a) || !(rv > 0)) return null;
      return currency.value === 'UAH' ? r2(a / rv) : r2(a * rv);
    }
    function eqText() {
      const o = orderOf();
      const eq = needRate() ? eqNow() : null;
      NG.ui.mount(eqLine, eq != null ? h('span', null, 'У валюті замовлення: ', h('strong', { class: 'mono exp-eq' }, U.money(eq, o.currency)), h('span', { class: 'muted' }, ' — віднімається від суми до поділу (Е3-11)')) : null);
      hintText();
    }
    async function rateLoad(force) {
      if (!needRate()) { eqText(); return; }
      const d = date.value;
      if (!d) return;
      if (manual && !force) { eqText(); return; }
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
      } catch (err) {
        if (my !== ask) return;
        nbu = null;
        rateNote.textContent = err.message;
        rateNote.classList.add('is-error');
      }
      eqText();
    }
    amount.addEventListener('input', eqText);

    /** Пояснення для прямої витрати (14.6, Е3-34). */
    function hintText() {
      const o = orderOf();
      if (catV !== 'direct' || !o) { NG.ui.mount(hintBox, null); return; }
      const k = W().isTwoPart(o) ? part.value : '';
      const b = PM().allocation(o).find((x) => x.k === k);
      const done = b && !b.reason && b.groups.length;
      const who = payer.value === 'kasa' ? 'каса отримає' : `${(NG.dict.people[payer.value] || {}).name || ''} отримає`;
      NG.ui.mount(hintBox, h('div', { class: 'pay-hint' + (done ? ' is-warn' : '') }, NG.icon(done ? 'alert' : 'info', { size: 'sm' }),
        h('span', null, done
          ? `Замовлення${k ? ' (' + (k === 'theory' ? 'теорія' : 'емпіріка') + ')' : ''} вже оплачене й поділене — CRM перерахує поділ: ${who} витрату з цих грошей, «Хто кому винен» зміниться (Е3-34).`
          : `Віднімається від суми замовлення до поділу (14.6): ${who} її з оплати замовлення, коли гроші поділять (16.4).`)));
    }

    function refresh(loadRate) {
      const c = X().cat(catV);
      NG.ui.mount(srcLine, c ? [h('span', { class: 'muted' }, 'Звідки платимо: '), h('strong', null, X().SRC[c.src]), h('span', { class: 'muted' }, ' (17.2)')] : null);
      const personal = catV === 'personal';
      // Особисті — лише Марко чи Назік (той, хто витратив)
      payer.querySelectorAll('button').forEach((b) => { b.hidden = personal && b.dataset.value === 'kasa'; });
      if (personal && payer.value === 'kasa') payer.value = me;
      const direct = catV === 'direct';
      if (direct && bind.value !== 'order') bind.value = 'order';
      fBind.el.hidden = direct;
      fOrder.el.hidden = !(direct || bind.value === 'order');
      const o = orderOf();
      fPart.el.hidden = !(direct && o && W().isTwoPart(o));
      rateBox.hidden = !needRate();
      if (loadRate) rateLoad(); else eqText();
    }
    refresh(!(e && e.rate));

    const save = async () => {
      [fA, fD, fCat, fPayer, fOrder, fRate].forEach((f) => f.setError(''));
      const a = O().parseAmount(amount.value);
      if (a == null || isNaN(a) || !(a > 0)) { fA.setError('Сума — число більше за 0, напр., 300 або 299,90.'); return; }
      if (!date.value) { fD.setError('Вкажи дату.'); return; }
      if (!catV) { fCat.setError('Обери категорію.'); return; }
      if (!payer.value) { fPayer.setError('Обери, хто заплатив.'); return; }
      const toOrder = catV === 'direct' || bind.value === 'order';
      const o = toOrder ? orderOf() : null;
      if (toOrder && !o) { fOrder.setError(catV === 'direct' ? 'Пряма витрата — завжди до замовлення (17.2): обери його.' : 'Обери замовлення або прив’язку «загальна».'); return; }
      const v = { date: date.value, amount: a, currency: currency.value, cat: catV, payer: payer.value, orderId: o ? o.id : '', what: what.value.trim().slice(0, 200) };
      if (catV === 'direct') {
        v.part = W().isTwoPart(o) ? part.value : '';
        if (needRate()) {
          const rv = rateVal();
          if (!(rv > 0)) { fRate.setError('Впиши курс: скільки гривень за $1, напр., 44,85.'); return; }
          v.rate = rv;
          v.rateSrc = nbu && nbu.date === date.value && Math.abs(nbu.rate - rv) < 1e-9 ? 'nbu' : 'manual';
          v.eq = eqNow();
        } else { v.rate = null; v.rateSrc = ''; v.eq = null; }
      }
      let oldPhoto = null;
      try {
        if (photoNew) {
          const rid = RC().put(photoNew);
          v.photo = { state: 'pending', rid, bytes: photoNew.bytes, at: new Date().toISOString(), by: me };
          oldPhoto = e ? e.photo : null;
        } else if (photoDrop) { v.photo = null; oldPhoto = e ? e.photo : null; } else v.photo = e ? e.photo || null : null;
      } catch (err) { NG.ui.toast(err.message, { type: 'error' }); return; }
      try {
        if (e) {
          const changed = await X().update(e, v);
          m.close();
          NG.ui.toast(changed ? 'Витрату змінено.' : 'Нічого не змінилося.');
        } else {
          X().create(v);
          m.close();
          NG.ui.toast(`Витрату записано: ${U.money(a, v.currency)}, ${X().catLabel(catV)}.`);
          if (p.onSaved) p.onSaved(v); // «Витрати»: показати місяць цієї витрати
        }
      } catch (err) { return; } // помилку вже показала база (js/core/store.js), вікно лишається
      if (oldPhoto) RC().dropOld(oldPhoto);
    };
    const remove = async () => {
      const ok = await NG.ui.confirm({
        title: 'Скасувати запис витрати?', danger: true, confirmText: 'Скасувати запис',
        text: `${U.money(e.amount, e.currency)}, ${X().catLabel(e.cat)}, ${U.dateShort(e.date)}. Витрата зникне зі списків і розрахунків (гроші повернуться, як були); запис лишиться в історії бази.`
      });
      if (!ok) return;
      await X().remove(e);
      if (e.photo && e.photo.state === 'pending') RC().dropOld(e.photo);
      m.close();
      NG.ui.toast('Запис витрати скасовано.');
    };
    const by = e ? (NG.dict.people[e.createdBy] || {}).name : '';
    const m = NG.ui.modal({
      title: e ? 'Витрата' : 'Записати витрату', className: 'modal-form modal-expense',
      text: e ? `Записав${by ? ' ' + by : ''} ${U.dateTimeShort(e.createdAt)}.` : 'Дата, сума, категорія, хто заплатив і звідки платимо (17.1). Фото чека — коли буде.',
      body: h('form', { class: 'form', novalidate: true, onSubmit: (ev) => { ev.preventDefault(); save(); } },
        h('div', { class: 'form-grid' }, fA.el, F.field({ label: 'Валюта', control: currency }).el, fD.el),
        fCat.el, srcLine, fPayer.el, fBind.el, fOrder.el, fPart.el, rateBox, hintBox, fWhat.el,
        F.field({ label: 'Фото чека', control: h('div', null, file, photoBox) }).el,
        e ? h('div', { class: 'exp-history' }, NG.history.block(e, { fields: HIST_FIELDS, types: HIST_TYPES })) : null,
        h('button', { type: 'submit', hidden: true, tabIndex: -1 })),
      footer: [
        e ? NG.ui.button({ label: 'Скасувати запис', icon: 'trash', className: 'btn-quiet btn-exp-remove', onClick: remove }) : null,
        NG.ui.button({ label: e ? 'Закрити' : 'Скасувати', onClick: () => m.close() }),
        NG.ui.button({ label: e ? 'Зберегти' : 'Записати', variant: 'primary', className: 'btn-exp-save', onClick: save })
      ].filter(Boolean)
    });
    if (!e) amount.focus();
  }

  // ---------- Історія змін витрати (1.5) ----------
  const HIST_FIELDS = {
    date: { label: 'Дата', fmt: (v) => U.dateShort(v) },
    amount: { label: 'Сума', fmt: (v) => (v == null ? '—' : U.num(v)) },
    currency: { label: 'Валюта' },
    cat: { label: 'Категорія', fmt: (v) => X().catLabel(v) || '—' },
    src: { label: 'Звідки платимо', fmt: (v) => X().SRC[v] || '—' },
    payer: { label: 'Хто заплатив', fmt: (v) => X().payerName(v) || '—' },
    orderId: { label: 'Прив’язка', fmt: (v) => { if (!v) return 'загальна'; const o = NG.store.get('orders', v); return o ? O().title(o) : 'замовлення'; } },
    part: { label: 'Частина', fmt: (v) => (v === 'theory' ? 'теорія' : v === 'empirics' ? 'емпіріка' : '—') },
    what: { label: 'Що саме' },
    rate: { label: 'Курс НБУ', fmt: (v) => (v ? R().text(v) : '—') },
    rateSrc: { label: 'Курс', fmt: (v) => (v === 'manual' ? 'вручну' : v === 'nbu' ? 'НБУ' : '—') },
    eq: { label: 'У валюті замовлення', fmt: (v) => (v == null ? '—' : U.num(v)) },
    photo: { label: 'Фото чека', fmt: (v) => (v === 'drive' ? 'на Диску' : v === 'pending' ? 'додано' : 'немає') }
  };
  const HIST_TYPES = {
    create: (x) => (x.expense ? `записав витрату ${U.money(x.expense.amount, x.expense.currency)} (${X().catLabel(x.expense.cat)})` : 'записав витрату'),
    'receipt-drive': () => 'фото чека перенесено на Диск («NewGen CRM» → «Чеки»)',
    delete: () => 'скасував запис витрати'
  };

  NG.expenseForm = { open, HIST_FIELDS, HIST_TYPES, dat };
})(window.NG);
