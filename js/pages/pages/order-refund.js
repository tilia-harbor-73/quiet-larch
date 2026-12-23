/* ==========================================================================
   js/pages/order-refund.js — повернення клієнту й скасування в картці
   замовлення (ТЗ 14.6, 16.10, 26.11; рішення Е3-25…Е3-27):
   • «Повернути клієнту»: через скасування чи зайву оплату — з грошей
     замовлення, у того, хто їх тримає; через помилку виконавця — зі спільної
     каси (14.6, 15.2; якщо віддав Марко чи Назік — каса винна йому);
   • вікно скасування: до початку роботи — передоплата повертається повністю
     (16.10); після — оплата за зроблене: зроблені теорія й емпіріка — за
     цінами theory only / empirica only з націнками замовлення (Е3-25),
     оплачену частину повного пакета не перераховуємо (Е3-26), наукова — 0 і
     сума вручну (Е3-27); якщо сума інша, ніж у CRM, — з поясненням; ділиться
     за формулою (14.6);
   • рядки «Оплата за зроблене» й «Повернення клієнту» в «Гроші».
   Етап 3, крок 5 (новий файл; винесено з js/pages/order-pay.js, щоб файли
   лишалися невеликими).
   Етап 5, крок 2а: гугл-опитувальник під ключ — як наукова: CRM ставить 0, суму
   «за зроблене» вписують вручну.
   Оновлено: 17.12.2026 · Етап 5, крок 2а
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
  const OP = () => NG.orderPay;
  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  const pname = (p) => OP().pname(p);
  const fresh = (o) => NG.store.get('orders', o.id) || o;
  const CUR_OPTS = [{ id: 'USD', label: '$ долари' }, { id: 'UAH', label: 'грн гривні' }];
  const PEOPLE_OPTS = () => ['marko', 'nazik'].map((p) => ({ id: p, label: NG.dict.people[p].name }));
  const amountIn = (v) => (v == null || v === '' ? '' : String(v).replace('.', ','));

  // ---------- Повернення клієнту (14.6, 16.10) ----------
  const WHY = [
    { id: 'cancel', label: 'скасування чи зайва оплата', note: 'з грошей замовлення' },
    { id: 'error', label: 'помилка виконавця', note: 'зі спільної каси (14.6)' }
  ];
  /** Скільки повернути через скасування (у валюті оплат): лише якщо всі оплати в одній валюті. */
  function refundGuess(o) {
    const pays = (o.payments || []).filter((p) => p && Number(p.amount) > 0);
    if (!pays.length) return null;
    const cur = pays[0].currency;
    if (pays.some((p) => p.currency !== cur)) return null;
    const got = r2(pays.reduce((s, p) => s + Number(p.amount), 0) - PM().refundsOf(o, undefined, 'cancel').filter((r) => r.currency === cur).reduce((s, r) => s + Number(r.amount), 0));
    const need = PM().due(o) || 0;
    if (cur === o.currency) return { cur, amount: Math.max(0, r2(got - need)) };
    if (need === 0) return { cur, amount: Math.max(0, got) };
    return null;
  }
  function openRefund(oIn, opts) {
    const o = fresh(oIn);
    const op = opts || {};
    const g = refundGuess(o);
    const why = F.segmented({ value: op.why || (O().ARCHIVE.includes(o.status) && o.status === 'cancelled' ? 'cancel' : ''), options: WHY.map((x) => ({ id: x.id, label: x.label })), label: 'Чому повертаємо', onChange: () => drawFrom() });
    const amount = F.input({ name: 'refundAmount', inputmode: 'decimal', value: g && op.why !== 'error' && g.amount > 0 ? amountIn(g.amount) : '', 'data-autofocus': '' });
    const currency = F.segmented({ value: g ? g.cur : o.currency || 'USD', options: CUR_OPTS, label: 'Валюта повернення' });
    const date = F.input({ type: 'date', name: 'refundDate', value: U.today() });
    const from = F.segmented({ value: '', options: [], label: 'Хто віддав гроші' });
    const fromBox = h('div');
    const note = F.textarea({ rows: 2, maxlength: 500, name: 'refundNote' });
    const fW = F.field({ label: 'Чому повертаємо', control: why, required: true });
    const fA = F.field({ label: 'Сума', control: amount, required: true });
    const fF = F.field({ label: 'Хто віддав гроші', control: fromBox, required: true });
    function drawFrom() {
      const err = why.value === 'error';
      const opts2 = err ? [{ id: 'kasa', label: 'каса' }].concat(PEOPLE_OPTS()) : PEOPLE_OPTS();
      const taker = ((o.payments || []).slice().reverse().find((p) => p && p.taker) || {}).taker || PM().takerDefault(o);
      const f2 = F.segmented({ value: err ? 'kasa' : taker, options: opts2, label: 'Хто віддав гроші' });
      from.ref = f2;
      NG.ui.mount(fromBox, f2, h('div', { class: 'field-hint' }, err
        ? 'Повернення через помилку виконавця оплачує спільна каса (14.6, 15.2). Якщо гроші віддав Марко чи Назік, каса буде винна йому.'
        : 'Повернення через скасування — з грошей цього замовлення, у того, хто їх тримає (16.10).'));
    }
    drawFrom();
    const save = () => {
      [fW, fA, fF].forEach((f) => f.setError(''));
      if (!why.value) { fW.setError('Обери, чому повертаємо.'); return; }
      const a = O().parseAmount(amount.value);
      if (a == null || isNaN(a) || !(a > 0)) { fA.setError('Сума — число більше за 0.'); return; }
      const fr = from.ref && from.ref.value;
      if (!fr) { fF.setError('Обери, хто віддав гроші.'); return; }
      const me = NG.session.state.person;
      const r = { id: U.uid(), amount: a, currency: currency.value, date: date.value || U.today(), why: why.value, from: fr, note: note.value.trim(), by: me, at: new Date().toISOString() };
      if (r.currency !== o.currency) {
        // Еквівалент — за курсом оплат у цій валюті (повертаємо ті гроші, які прийшли)
        const same = (o.payments || []).filter((p) => p && p.currency === r.currency && p.eq != null);
        const amt = same.reduce((s, p) => s + Number(p.amount), 0);
        const eq = same.reduce((s, p) => s + Number(p.eq), 0);
        r.eq = amt > 0 ? r2(a * eq / amt) : null;
      }
      if (W().isTwoPart(o)) {
        const ps = (o.payments || []).filter((p) => p && p.currency === r.currency);
        const last = ps.length ? ps[ps.length - 1] : null;
        if (last && last.part) r.part = last.part;
      }
      NG.store.update('orders', o.id, {}, NG.store.entry('refund-add', null, { refund: { amount: r.amount, currency: r.currency, date: r.date, why: r.why, from: r.from } }), { union: { refunds: [r] } });
      m.close();
      NG.ui.toast('Повернення записано.');
    };
    const m = NG.ui.modal({
      title: 'Повернути клієнту', className: 'modal-form modal-narrow modal-refund',
      text: g && g.amount > 0 ? `CRM підказує: повернути ${U.money(g.amount, g.cur)} (отримано більше, ніж треба заплатити).` : 'Запиши, скільки грошей віддали клієнтові.',
      body: h('form', { class: 'form', novalidate: true, onSubmit: (e) => { e.preventDefault(); save(); } },
        fW.el, h('div', { class: 'form-grid' }, fA.el, F.field({ label: 'Валюта', control: currency }).el, F.field({ label: 'Дата', control: date }).el),
        fF.el, F.field({ label: 'Примітка', control: note }).el, h('button', { type: 'submit', hidden: true, tabIndex: -1 })),
      footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), NG.ui.button({ label: 'Записати', variant: 'primary', onClick: save })]
    });
  }
  async function removeRefund(o, r) {
    const ok = await NG.ui.confirm({ title: 'Видалити запис повернення?', danger: true, confirmText: 'Видалити', text: `${U.money(r.amount, r.currency)} від ${U.dateShort(r.date)}. Запис про це лишиться в історії змін.` });
    if (!ok) return;
    const cur = fresh(o);
    NG.store.update('orders', o.id, { refunds: (cur.refunds || []).filter((x) => x.id !== r.id) }, NG.store.entry('refund-remove', null, { refund: { amount: r.amount, currency: r.currency, date: r.date, why: r.why } }));
  }

  // ---------- Скасування (16.10, 14.6, 26.11, Е3-25…Е3-27) ----------
  const PIECE = { theory: 'Теорія', empirics: 'Емпіріка' };
  /** Рядки «як порахувано» оплати за зроблене. */
  function costLines(o, cc, cur) {
    if (cc.survey) return ['Гугл-опитувальник під ключ: частин і пакетів немає — CRM ставить 0; якщо клієнт щось платить, впиши суму вручну з поясненням (Е3-27).'];
    if (cc.science) return ['Наукова робота: частин і пакетів немає — CRM ставить 0; якщо клієнт щось платить, впиши суму вручну з поясненням (Е3-27).'];
    const pk = { theory: 'theory only', empirics: 'empirica only' };
    return cc.items.map((x) => {
      if (x.kept) return `${PIECE[x.k]}: уже оплачено як частину пакета — ${U.money(x.amount, cur)}, не перераховується (Е3-26)`;
      if (x.notDone) return `${PIECE[x.k]}: ще не зроблено — 0`;
      if (x.noList) return `${PIECE[x.k]}: у прайсі немає ціни ${pk[x.k]} — впиши суму вручну`;
      if (x.plain) return `${PIECE[x.k]}: ціна ${pk[x.k]} ${U.money(x.list, cur)} (націнки замовлення невідомі — ціну вписували вручну)`;
      if (x.f === 1) return `${PIECE[x.k]}: ціна ${pk[x.k]} ${U.money(x.list, cur)}`;
      return `${PIECE[x.k]}: ${pk[x.k]} ${U.money(x.list, cur)} × ${U.num(x.f, 4)} (націнки замовлення) → ${U.money(x.amount, cur)} (вгору до 5 USD, 13.7)`;
    });
  }

  /**
   * Вікно «Скасувати замовлення?»: коли скасували (до / після початку роботи) і, якщо після, —
   * оплата за зроблене. → { after, cost } або null (передумали).
   */
  function cancelAsk(oIn) {
    const o = fresh(oIn);
    return new Promise((resolve) => {
      let result = null;
      const cur = o.currency || 'USD';
      const two = W().isTwoPart(o);
      const pcs = PM().pieces(o);
      const guess = PM().doneGuess(o);
      const checks = {};
      const sumIn = {};
      const box = h('div', { class: 'cancel-cost' });
      const beforeBox = h('div', { class: 'cancel-before' });
      const why = F.textarea({ rows: 2, maxlength: 500, name: 'cancelWhy' });
      const fWhy = F.field({ label: 'Чому сума інша, ніж у CRM', control: why, required: true });
      const seg = F.segmented({ value: o.status === 'cancelled' ? (o.cancelledAfterStart ? 'after' : 'before') : '', label: 'Коли скасували', options: [{ id: 'before', label: 'до початку роботи' }, { id: 'after', label: 'після початку роботи' }], onChange: draw });
      const fSeg = F.field({ label: 'Коли скасували', control: seg, required: true });
      const prevCost = o.cancelCost && o.cancelCost.v ? o.cancelCost : null;
      let cc = null;
      const keys = () => (two ? ['theory', 'empirics'] : ['']);
      function doneNow() {
        const d = {};
        pcs.forEach((k) => { d[k] = checks[k] ? checks[k].input.checked : false; });
        return d;
      }
      function crmSums() {
        const s = {};
        if (two) ['theory', 'empirics'].forEach((k) => { s[k] = cc.parts && cc.parts[k] ? cc.parts[k].amount || 0 : 0; });
        else s[''] = cc.sum;
        return s;
      }
      function readSums() {
        const s = {};
        let bad = false;
        keys().forEach((k) => {
          const inp = sumIn[k];
          if (!inp || inp.disabled) { s[k] = crmSums()[k]; return; }
          const v = O().parseAmount(inp.value);
          if (v == null || isNaN(v)) bad = true; else s[k] = v;
        });
        return bad ? null : s;
      }
      function differs() {
        const s = readSums();
        if (!s) return false;
        const c = crmSums();
        return keys().some((k) => r2(s[k]) !== r2(c[k]));
      }
      function recalc(keepInputs) {
        cc = PM().cancelCalc(o, doneNow());
        const c = crmSums();
        keys().forEach((k) => { if (sumIn[k] && !keepInputs && !sumIn[k].disabled) sumIn[k].value = amountIn(c[k]); });
        NG.ui.mount(box.querySelector('.cancel-how'), costLines(o, cc, cur).map((t) => h('div', { class: 'price-calc-line' }, t)));
        fWhy.el.hidden = !differs();
        paidNote();
      }
      function paidNote() {
        const s = readSums();
        const total = s ? r2(keys().reduce((a, k) => a + (s[k] || 0), 0)) : null;
        const got = PM().paidEq(o);
        const el = box.querySelector('.cancel-paid');
        if (!el) return;
        if (!(got > 0) || total == null) { NG.ui.mount(el, null); return; }
        const back = r2(got - total);
        NG.ui.mount(el, back > 0 ? `Отримано ${U.money(got, cur)} — після скасування повернути клієнту ${U.money(back, cur)} (16.10): «Повернути клієнту» в картці.`
          : back < 0 ? `Отримано ${U.money(got, cur)} — клієнт ще має заплатити ${U.money(-back, cur)}.` : `Отримано ${U.money(got, cur)} — рівно стільки, скільки за зроблене.`);
      }
      function draw() {
        const after = seg.value === 'after';
        box.hidden = !after;
        beforeBox.hidden = seg.value !== 'before';
        const got = PM().paidEq(o);
        NG.ui.mount(beforeBox, got > 0 ? h('div', { class: 'pay-hint' }, `Отримано ${U.money(got, cur)} — до початку роботи передоплата повертається повністю (16.10): «Повернути клієнту» в картці.`) : null);
        if (after && !box.firstChild) build();
      }
      function build() {
        const kids = [];
        if (pcs.length) {
          kids.push(h('div', { class: 'field-label' }, 'Що вже зроблено'));
          pcs.forEach((k) => {
            const kept = two && O().payStatusOf(o, k) === 'paid';
            const was = prevCost && prevCost.done ? !!prevCost.done[k] : guess[k];
            checks[k] = F.checkbox({ name: 'cancelDone-' + k, label: PIECE[k], checked: kept || was, hint: kept ? 'оплачено як частину пакета' : k === 'theory' ? 'етап «теорія»' : 'етап «емпіріка»' });
            checks[k].input.disabled = kept;
            checks[k].input.addEventListener('change', () => recalc(false));
            kids.push(checks[k]);
          });
        }
        kids.push(h('div', { class: 'field-label' }, 'Як порахувано'), h('div', { class: 'price-calc cancel-how' }));
        keys().forEach((k) => {
          const inp = F.input({ name: k ? 'cancelSum' + (k === 'theory' ? 'Theory' : 'Empirics') : 'cancelSum', inputmode: 'decimal' });
          if (two && O().payStatusOf(o, k) === 'paid') inp.disabled = true;
          inp.addEventListener('input', () => { fWhy.el.hidden = !differs(); paidNote(); });
          sumIn[k] = inp;
          kids.push(F.field({ label: k ? `${PIECE[k]}: оплата за зроблене` : 'Оплата за зроблене', control: inp, hint: k ? null : `у валюті замовлення (${cur === 'USD' ? '$' : 'грн'}); ділиться за формулою (14.6)` }).el);
        });
        kids.push(fWhy.el, h('div', { class: 'pay-hint cancel-paid' }));
        NG.ui.mount(box, kids);
        recalc(false);
        if (prevCost) {
          keys().forEach((k) => {
            const v = k ? (prevCost.parts && prevCost.parts[k] ? prevCost.parts[k].sum : null) : prevCost.sum;
            if (sumIn[k] && !sumIn[k].disabled && v != null) sumIn[k].value = amountIn(v);
          });
          why.value = prevCost.why || '';
          fWhy.el.hidden = !differs();
          paidNote();
        }
      }
      const ok = NG.ui.button({
        label: 'Скасувати замовлення', variant: 'danger', onClick: () => {
          if (!seg.value) { fSeg.setError('Обери варіант.'); return; }
          if (seg.value === 'before') { result = { after: false, cost: null }; m.close(); return; }
          const s = readSums();
          if (!s) { NG.ui.toast('Сума — число, напр., 100 або 100,50.', { type: 'error' }); return; }
          const diff = differs();
          if (diff && !why.value.trim()) { fWhy.setError('Напиши, чому сума інша.'); return; }
          const done = doneNow();
          const sp = PM().cancelSplit(o, s, done);
          const cost = { v: 1, crm: r2(cc.sum), sum: r2(keys().reduce((a, k) => a + (s[k] || 0), 0)), why: diff ? why.value.trim() : '', done, items: cc.items.map((x) => ({ k: x.k, amount: x.amount || 0, list: x.list || null, f: x.f || null, kept: !!x.kept })), at: new Date().toISOString(), by: NG.session.state.person };
          if (two) {
            cost.parts = {};
            ['theory', 'empirics'].forEach((k) => {
              const kept = O().payStatusOf(o, k) === 'paid';
              cost.parts[k] = { sum: r2(s[k] || 0), kept, split: kept ? (W().partOf(o, k).split || null) : (sp.ok ? sp.parts[k] : null) };
            });
            cost.split = null;
          } else { cost.parts = null; cost.split = sp.ok ? sp.split : null; }
          result = { after: true, cost };
          m.close();
        }
      });
      const m = NG.ui.modal({
        title: o.status === 'cancelled' ? 'Оплата за зроблене' : 'Скасувати замовлення?', className: 'modal-cancel',
        text: 'Скасоване замовлення піде в «Архів». До початку роботи передоплата повертається повністю; після — клієнт оплачує зроблені частини за цінами пакетів з тими самими націнками (14.6, 26.11).',
        body: h('div', { class: 'form' }, fSeg.el, beforeBox, box),
        footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), ok],
        onClose: () => resolve(result)
      });
      draw();
    });
  }

  function refundRows(o, kv) {
    const list = (o.refunds || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const out = [];
    if (o.status === 'cancelled') {
      const cc = o.cancelCost && o.cancelCost.v ? o.cancelCost : null;
      if (o.cancelledAfterStart) {
        out.push(kv('Оплата за зроблене', h('div', { class: 'cancel-line' },
          cc ? h('strong', { class: 'mono cancel-sum' }, U.money(cc.sum, o.currency)) : h('span', { class: 'muted' }, 'ще не пораховано'),
          cc && cc.why ? h('div', { class: 'price-manual' }, `CRM порахувала ${U.money(cc.crm, o.currency)}. `, h('span', { class: 'muted' }, 'Чому інша: '), cc.why) : null,
          cc && !cc.why ? h('span', { class: 'muted' }, ' — скасовано після початку роботи (14.6, 26.11)') : null,
          NG.ui.button({ label: cc ? 'Змінити' : 'Порахувати', size: 'sm', className: 'btn-quiet btn-cancel-cost', onClick: () => editCancel(o) }))));
      }
    }
    const g = refundGuess(o);
    const canBack = g && g.amount > 0 && (o.status === 'cancelled' || PM().paidEq(o) > (PM().due(o) || 0));
    if (list.length || canBack) {
      out.push(kv('Повернення клієнту', h('div', { class: 'pay-list refund-list' },
        list.length ? list.map((r) => h('div', { class: 'pay-row refund-row' },
          h('span', { class: 'mono pay-amount' }, '−' + U.money(r.amount, r.currency)),
          h('span', { class: 'muted' }, U.dateShort(r.date)),
          h('span', { class: 'refund-why' }, r.why === 'error' ? 'помилка виконавця' : 'скасування'),
          h('span', { class: 'muted' }, 'віддав: ' + pname(r.from)),
          r.note ? h('span', { class: 'muted' }, '· ' + r.note) : null,
          h('button', { type: 'button', class: 'tag-x', 'aria-label': 'Видалити запис повернення', title: 'Видалити запис повернення', onClick: () => removeRefund(o, r) }, NG.icon('x', { size: 'sm' })))) : null,
        canBack ? h('div', { class: 'pay-hint' }, `Повернути клієнту ${U.money(g.amount, g.cur)} (16.10).`) : null,
        NG.ui.button({ label: 'Повернути клієнту', icon: 'undo', size: 'sm', className: 'btn-quiet btn-refund', onClick: () => openRefund(o) }))));
    }
    return out;
  }

  /** Змінити оплату за зроблене в уже скасованому замовленні. */
  async function editCancel(oIn) {
    const o = fresh(oIn);
    const r = await cancelAsk(o);
    if (!r) return;
    const diff = [];
    const changes = {};
    if (r.after !== !!o.cancelledAfterStart) { changes.cancelledAfterStart = r.after; diff.push({ f: 'cancelledAfterStart', from: !!o.cancelledAfterStart, to: r.after }); }
    const prev = o.cancelCost && o.cancelCost.v ? o.cancelCost.sum : null;
    if (r.after) {
      changes.cancelCost = r.cost;
      if (prev !== r.cost.sum) diff.push({ f: 'cancelCost', from: prev, to: r.cost.sum });
      if ((o.cancelCost && o.cancelCost.why || '') !== r.cost.why) diff.push({ f: 'cancelWhy', from: (o.cancelCost && o.cancelCost.why) || '', to: r.cost.why });
    } else if (o.cancelCost) { changes.cancelCost = null; diff.push({ f: 'cancelCost', from: prev, to: null }); }
    if (!Object.keys(changes).length) return;
    NG.store.update('orders', o.id, changes, NG.store.entry('cancel-cost', diff.length ? diff : null));
  }

  /** Рядки грошей для картки (блок k: '' — замовлення, theory / empirics — частина). */
  function refundButton(o) {
    if (!(PM().paidEq(o) > 0) || (o.refunds || []).length) return null;
    const g = refundGuess(o);
    if (g && g.amount > 0 && (o.status === 'cancelled' || PM().paidEq(o) > (PM().due(o) || 0))) return null;
    return NG.ui.button({ label: 'Повернути клієнту', icon: 'undo', size: 'sm', className: 'btn-quiet btn-refund', onClick: () => openRefund(o) });
  }

  NG.orderRefund = { refundGuess, openRefund, removeRefund, cancelAsk, editCancel, refundRows, refundButton };
})(window.NG);
