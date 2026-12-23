/* ==========================================================================
   js/pages/finance-forms.js — вікна розділу «Фінанси»:
   • «Передав» (ТЗ 16.5): хто кому віддав гроші, скільки, у якій валюті;
     сума — за замовчуванням увесь борг, можна менше;
   • «Стартові залишки» (поза ТЗ, рішення Е3-2: Марко доручив вибір
     будівникові) — один раз вписати, скільки готівки зараз у кожного й
     чия вона, у касі, резерві й чорному дні, і хто кому винен; порожнє = 0.
     Далі CRM рахує сама. Виправити можна тим самим вікном — зміна потрапляє
     в історію запису.
   Етап 3, крок 7: каса, резерв і чорний день — усі в гаманці каси (рішення
   Е3-35); «Каса» — гроші, ще не поділені: вони діляться при закритті місяця,
   з якого внесено залишки (рішення Е3-37); старі заощадження — у «Резерв».
   Резерв — і в доларах (Е3-10: долари — за курсом НБУ дня закриття).
   Етап 3, крок 5 (новий файл).
   Оновлено: 10.12.2026 · Етап 3, крок 7
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const F = NG.form;
  const WL = () => NG.wallets;
  const O = () => NG.orders;
  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  const amountIn = (v) => (v == null || v === '' || !Number(v) ? '' : String(v).replace('.', ','));
  const WHO = [{ id: 'marko', label: 'Марко' }, { id: 'nazik', label: 'Назік' }, { id: 'kasa', label: 'каса' }];
  const whoName = (p) => (WHO.find((x) => x.id === p) || {}).label || '';
  const toName = (p) => (p === 'marko' ? 'Марку' : p === 'nazik' ? 'Назіку' : 'в касу');

  // ---------- «Передав» (16.5) ----------
  /** d — { from, to, cur, amount } (рядок «Хто кому винен») або нічого — вибрати самому. */
  function openTransfer(d) {
    const x = d || {};
    const from = F.segmented({ value: x.from || '', options: WHO, label: 'Хто віддав', onChange: lead });
    const to = F.segmented({ value: x.to || '', options: WHO, label: 'Кому', onChange: lead });
    const currency = F.segmented({ value: x.cur || 'UAH', options: [{ id: 'UAH', label: 'грн гривні' }, { id: 'USD', label: '$ долари' }], label: 'Валюта', onChange: lead });
    const amount = F.input({ name: 'transferAmount', inputmode: 'decimal', value: amountIn(x.amount), 'data-autofocus': '' });
    const date = F.input({ type: 'date', name: 'transferDate', value: U.today() });
    const note = F.input({ name: 'transferNote', maxlength: 300, placeholder: 'необов’язково' });
    const fFrom = F.field({ label: 'Хто віддав', control: from, required: true });
    const fTo = F.field({ label: 'Кому', control: to, required: true });
    const fA = F.field({ label: 'Сума', control: amount, required: true });
    const leadEl = h('div', { class: 'pay-hint transfer-lead' });
    function lead() {
      const s = WL().summary();
      const debt = s.debts.find((y) => y.from === from.value && y.to === to.value && y.cur === currency.value);
      NG.ui.mount(leadEl, from.value && to.value && from.value !== to.value
        ? (debt ? `${whoName(from.value)} винен ${toName(to.value).replace('в касу', 'касі')} ${U.money(debt.amount, debt.cur)}.` : `${whoName(from.value)} зараз нічого не винен ${toName(to.value).replace('в касу', 'касі')} у цій валюті — передача буде наперед.`)
        : null);
    }
    lead();
    const save = () => {
      [fFrom, fTo, fA].forEach((f) => f.setError(''));
      if (!from.value) { fFrom.setError('Обери, хто віддав.'); return; }
      if (!to.value || to.value === from.value) { fTo.setError('Обери, кому (не того самого).'); return; }
      const a = O().parseAmount(amount.value);
      if (a == null || isNaN(a) || !(a > 0)) { fA.setError('Сума — число більше за 0.'); return; }
      WL().transfer(from.value, to.value, a, currency.value, date.value || U.today(), note.value.trim());
      m.close();
      NG.ui.toast(`Записано: ${whoName(from.value)} → ${toName(to.value)} ${U.money(a, currency.value)}.`);
    };
    const m = NG.ui.modal({
      title: 'Передав', className: 'modal-form modal-narrow modal-transfer',
      text: 'Запиши, що гроші віддано (16.5): борг зменшиться на цю суму.',
      body: h('form', { class: 'form', novalidate: true, onSubmit: (e) => { e.preventDefault(); save(); } },
        fFrom.el, fTo.el, leadEl,
        h('div', { class: 'form-grid' }, fA.el, F.field({ label: 'Валюта', control: currency }).el, F.field({ label: 'Дата', control: date }).el),
        F.field({ label: 'Примітка', control: note }).el, h('button', { type: 'submit', hidden: true, tabIndex: -1 })),
      footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), NG.ui.button({ label: 'Передав', variant: 'primary', onClick: save })]
    });
  }

  // ---------- «Стартові залишки» (Е3-2) ----------
  const ROWS = [
    { k: 'cash.marko', label: 'Готівка в Марка', hint: 'усього, разом із чужими' },
    { k: 'owes.markoToNazik', label: 'з неї — Назіка', hint: 'Марко винен Назіку' },
    { k: 'owes.markoToKasa', label: 'з неї — для каси', hint: 'Марко має передати в касу' },
    { k: 'cash.nazik', label: 'Готівка в Назіка', hint: 'усього, разом із чужими' },
    { k: 'owes.nazikToMarko', label: 'з неї — Марка', hint: 'Назік винен Марку' },
    { k: 'owes.nazikToKasa', label: 'з неї — для каси', hint: 'Назік має передати в касу' },
    { k: 'kasa', label: 'Каса', hint: 'ще не поділено — поділиться при закритті місяця (Е3-37)' },
    { k: 'reserve', label: 'Резерв', hint: 'запас на витрати, заощадження каси (15.3)' },
    { k: 'blackDay', label: 'Чорний день', hint: 'подушка безпеки (15.3)' }
  ];
  const get = (o, k) => k.split('.').reduce((a, x) => (a == null ? undefined : a[x]), o);

  function openStart() {
    const st = WL().startDoc();
    const date = F.input({ type: 'date', name: 'startDate', value: (st && st.date) || U.today() });
    const inputs = {};
    const err = h('div', { class: 'field-error', role: 'alert', hidden: true });
    const table = h('table', { class: 'start-table' },
      h('thead', null, h('tr', null, h('th', null, ''), h('th', { scope: 'col' }, 'грн'), h('th', { scope: 'col' }, '$'))),
      h('tbody', null, ROWS.map((r) => {
        const cell = (cur) => {
          if (r.uahOnly && cur === 'USD') return h('td', { class: 'muted' }, '—');
          const inp = F.input({ name: `start-${r.k.replace('.', '-')}-${cur}`, inputmode: 'decimal', placeholder: '0', value: amountIn(st ? get(st, r.k + '.' + cur) : ''), 'aria-label': `${r.label}, ${cur === 'UAH' ? 'грн' : '$'}` });
          inputs[r.k + '.' + cur] = inp;
          return h('td', null, inp);
        };
        return h('tr', { class: r.k.includes('owes') ? 'is-sub' : '' }, h('th', { scope: 'row' }, h('div', null, r.label), h('div', { class: 'muted start-hint' }, r.hint)), cell('UAH'), cell('USD'));
      })));
    const save = async () => {
      err.hidden = true;
      const v = { date: date.value || U.today(), cash: { marko: {}, nazik: {} }, owes: { markoToNazik: {}, markoToKasa: {}, nazikToMarko: {}, nazikToKasa: {} }, kasa: {}, reserve: {}, blackDay: {} };
      let bad = '';
      Object.keys(inputs).forEach((key) => {
        const raw = inputs[key].value;
        const n = O().parseAmount(raw);
        if (n != null && isNaN(n)) { bad = bad || key; return; }
        const parts = key.split('.');
        let o = v;
        parts.slice(0, -1).forEach((p) => { o[p] = o[p] || {}; o = o[p]; });
        o[parts[parts.length - 1]] = n == null ? 0 : r2(n);
      });
      if (bad) { err.textContent = 'Суми — числа, напр., 1200 або 1200,50; порожнє — 0.'; err.hidden = false; inputs[bad].focus(); return; }
      const changed = await WL().saveStart(v);
      m.close();
      NG.ui.toast(changed ? 'Стартові залишки збережено.' : 'Нічого не змінилося.');
    };
    const m = NG.ui.modal({
      title: 'Стартові залишки', className: 'modal-form modal-start',
      text: 'Один раз: скільки грошей зараз у кожного й чиї вони, у касі, резерві й чорному дні (усі три — у гаманці каси), і хто кому винен. Порожнє — 0. Далі CRM рахує сама: з оплат замовлень, витрат, «Передав» і закриття місяця.',
      body: h('form', { class: 'form', novalidate: true, onSubmit: (e) => { e.preventDefault(); save(); } },
        F.field({ label: 'Станом на', control: date }).el, h('div', { class: 'start-wrap' }, table), err,
        st ? h('p', { class: 'muted' }, 'Уже внесено' + (st.updatedBy && NG.dict.people[st.updatedBy] ? ' (' + NG.dict.people[st.updatedBy].name + ', ' + U.dateTimeShort(st.updatedAt) + ')' : '') + '. Зміна потрапить в історію.') : null,
        h('button', { type: 'submit', hidden: true, tabIndex: -1 })),
      footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), NG.ui.button({ label: 'Зберегти', variant: 'primary', onClick: save })]
    });
  }

  NG.financeForms = { openTransfer, openStart, whoName, toName };
})(window.NG);
