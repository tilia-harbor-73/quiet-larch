/* ==========================================================================
   js/pages/order-term.js — строк і ціна в картці замовлення (ТЗ 13.13, 13.20;
   рішення Е3-15, Е3-21):
   • «Змінити строк» посеред роботи (статус «в роботі», «чекаємо від клієнта»,
     «правки» або вже є виконаний етап). Зроблене (за «Етапами») рахується за
     попереднім строком, решта — за новим; у курсовій 2–3 курсу all-inclusive чи
     standart (один дедлайн) — частки theory only : empirica only. Новий строк і
     дедлайн — від дня зміни (Е3-21; емпірика повного пакета, поки теорію не здано, —
     від дедлайну теорії); лише доступні строки. Нова ціна — з поясненням в історії
     змін і сповіщенням партнерові (Е3-15). Строк «за 2 тижні» — попередження про
     термінове (Е3-14).
   • «Варіанти строку з цінами» (13.20) — для замовлень зі статусом «нове» чи
     «погоджено»: те, що CRM назвала б клієнту (шаблони повідомлень — етап 5).
   Етап 3, крок 3 (новий файл).
   Етап 3, крок 4: разом із новою ціною CRM ділить її заново (14, js/price/split.js);
   «повторне» — як у поділі під час запису (Е3-9); якщо поділ був ручним — CRM ставить
   свій, інший можна вписати в «Редагувати».
   Етап 4, крок 3: у варіантах строку й у «Змінити строк» — ще й «до сплати зі
   знижкою» (Е4-23): знижка рахується від ціни з прайсу, тож від строку не
   залежить — береться та, що в замовленні (13.15).
   Етап 5, крок 2: у «Змінити строк», коли CRM показала нову ціну й дедлайн, —
   посилання «Повідомлення клієнту — шаблон 15а»: вікно шаблонів одразу на 15а
   з частиною, новим дедлайном, поточною й новою сумою до сплати (зі знижкою,
   якщо вона є); першим — «Швидше», якщо новий дедлайн раніший, інакше
   «Повільніше». Нічого не зберігає: після закриття — знову «Змінити строк»
   (клієнт має спершу підтвердити).
   Оновлено: 17.12.2026 · Етап 5, крок 2
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const F = NG.form;
  const O = () => NG.orders;
  const W = () => NG.work;
  const PD = () => NG.period;
  const PR = () => NG.pricing;

  const IN_WORK = ['in_work', 'waiting', 'revisions'];
  const PART_NAMES = { '': 'Робота', theory: 'Теорія', empirics: 'Емпірика' };

  /** Посеред роботи (13.13): статус «в роботі», «чекаємо від клієнта», «правки» або виконаний етап — поки не здано. */
  function midWork(o) {
    if (!o || o.kind !== 'course' || !o.level || !o.pkg || !O().TO_SUBMIT.includes(o.status)) return false;
    return IN_WORK.includes(o.status) || W().stagesOf(o).some((s) => !s.tied && s.on && s.done);
  }
  /** Частини, строк яких ще можна змінити: '' — уся робота; у повних пакетах — ще не здані. */
  function openParts(o) {
    if (!W().isTwoPart(o)) return [''];
    return W().PARTS.map((p) => p.id).filter((p) => !W().partDone(o, p));
  }
  const can = (o) => midWork(o) && openParts(o).length > 0;

  const curTerm = (o, p) => (p ? W().partOf(o, p).term || '' : o.term || '');
  const curDl = (o, p) => (p === 'theory' ? W().partDeadline(o, 'theory') : o.deadline || '');
  const termName = (o, id) => (id ? PD().termName(id, o.level, o.pkg) : 'не вказано');
  const priceNow = (o) => (W().isTwoPart(o) ? O().priceOf(o).price : o.price);

  /** Замовлення з новою ціною c (копія o): ціна, у повних пакетах — ціни частин, і знімок calc. */
  function withPrice(o, c) {
    const d = JSON.parse(JSON.stringify(o));
    if (W().isTwoPart(o)) W().PARTS.forEach((x) => { d.parts = d.parts || {}; d.parts[x.id] = Object.assign({}, d.parts[x.id] || {}, { price: c.parts[x.id] }); });
    else d.price = c.total;
    d.calc = JSON.parse(JSON.stringify(c));
    return d;
  }
  /** Знижка замовлення для «до сплати зі знижкою» (Е4-23): { amount } або { parts }; null — знижки немає. */
  function discOf(o) {
    const n = (x) => Number(x) || 0;
    if (W().isTwoPart(o)) {
      const p = { theory: n(W().partOf(o, 'theory').discount), empirics: n(W().partOf(o, 'empirics').discount) };
      return p.theory + p.empirics > 0 ? { parts: p } : null;
    }
    return n(o.discount) > 0 ? { amount: n(o.discount) } : null;
  }
  /** Поділ нової ціни (14; «повторне» — як під час запису, Е3-9) або null. */
  function splitFor(o, d) {
    if (!NG.split || !NG.split.ready()) return null;
    const r = NG.split.calc(d, o.splitCalc && o.splitCalc.ok ? { repeat: o.splitCalc.repeat } : {});
    return r && r.ok ? r : null;
  }

  /** Вікно «Змінити строк». */
  function open(o0) {
    const o = NG.store.get('orders', o0.id) || o0;
    if (!can(o)) return;
    const client = O().clientOf(o);
    const two = W().isTwoPart(o);
    const today = U.today();
    const doneTheory = !!((o.stages || {}).theory || {}).done;
    const parts = openParts(o);
    const sel = {};
    const dl = {};
    const hints = {};
    const dlTouched = {};

    /** Від якого дня рахується новий строк (Е3-21). */
    function startFor(p) {
      if (p !== 'empirics' || doneTheory) return { day: today, from: 'дня зміни' };
      const th = (sel.theory && sel.theory.value && dl.theory && dl.theory.value) || curDl(o, 'theory');
      return th && th > today ? { day: th, from: 'дедлайну теорії' } : { day: today, from: 'дня зміни' };
    }
    /** Значення замовлення з новими датами (для строків емпірики — новий дедлайн теорії). */
    function vNow() {
      const v = JSON.parse(JSON.stringify(o));
      if (two && sel.theory && sel.theory.value && dl.theory && dl.theory.value) {
        v.stages = v.stages || {};
        v.stages.theory = Object.assign({}, v.stages.theory || {}, { deadline: dl.theory.value });
      }
      return v;
    }
    const listFor = (p) => PD().terms(vNow(), p, { client, start: startFor(p) });

    const rows = parts.map((p) => {
      sel[p] = h('select', { class: 'input select', name: 'newTerm' + (p ? '-' + p : '') });
      dl[p] = F.input({ type: 'date', name: 'newDeadline' + (p ? '-' + p : '') });
      hints[p] = h('div', { class: 'field-hint term-hint' });
      sel[p].addEventListener('change', () => { dlTouched[p] = false; redraw(); });
      dl[p].addEventListener('input', () => { dlTouched[p] = true; redraw(); });
      const fSel = F.field({ label: two ? `${PART_NAMES[p]}: новий строк` : 'Новий строк', control: sel[p] });
      fSel.el.insertBefore(hints[p], fSel.el.querySelector('.field-error'));
      const fDl = F.field({ label: p === 'theory' ? 'Дедлайн теорії' : two ? 'Дедлайн емпірики й усієї роботи' : 'Новий дедлайн', control: dl[p], hint: 'CRM пропонує за новим строком; можна змінити.' });
      return { p, fSel, fDl, el: h('div', { class: 'term-change-part', dataset: { part: p || 'all' } },
        h('div', { class: 'term-change-now muted' }, `${two ? PART_NAMES[p] + ' — зараз' : 'Зараз'}: ${termName(o, curTerm(o, p))}` + (curDl(o, p) ? `, дедлайн ${U.dateShort(curDl(o, p))}` : '')),
        h('div', { class: 'form-grid' }, fSel.el, fDl.el)) };
    });
    const done = two ? W().PARTS.map((x) => x.id).filter((x) => W().partDone(o, x)) : [];
    const doneNote = two && done.length ? h('div', { class: 'field-hint' }, `${done.map((x) => PART_NAMES[x]).join(', ')} — уже здано, рахується за попереднім строком (13.13).`)
      : !two && doneTheory ? h('div', { class: 'field-hint' }, 'Теорію вже зроблено (етап «теорія») — вона рахується за попереднім строком, решта — за новим (13.13).') : null;
    const priceBox = h('div', { class: 'term-change-price', 'aria-live': 'polite' });

    let calc = null;
    function next() { const n = {}; parts.forEach((p) => { if (sel[p].value) n[p] = sel[p].value; }); return n; }
    function newCalc() {
      const n = next();
      if (!Object.keys(n).length) return null;
      let c = o.calc && o.calc.ok && o.calc.kind === 'course' ? PR().rebase(o.calc, n, { theory: doneTheory, empirics: two && W().partDone(o, 'empirics') }) : null;
      if (!c) {
        // Без знімка розрахунку (старе замовлення) — за поточним прайсом і націнками
        const v = Object.assign({}, o, two ? { parts: { theory: { term: n.theory || curTerm(o, 'theory') }, empirics: { term: n.empirics || curTerm(o, 'empirics') } } } : { term: n[''] });
        c = PR().calc(v, { client, mixed: !two && doneTheory && o.term && n[''] !== o.term ? { theory: o.term } : null });
      }
      return c && c.ok ? c : null;
    }
    /** Пояснення для історії змін і сповіщення. */
    function explainText(c) {
      const n = next();
      const bits = parts.filter((p) => n[p] && n[p] !== curTerm(o, p)).map((p) => `${two ? PART_NAMES[p] + ': ' : ''}строк «${termName(o, curTerm(o, p))}» → «${termName(o, n[p])}»`);
      if (!two && doneTheory && c && c.shares && c.shares.length === 2) bits.push('теорію вже зроблено — вона за попереднім строком, решта — за новим');
      if (two && done.length) bits.push(`${done.map((x) => PART_NAMES[x].toLowerCase()).join(', ')} — за попереднім строком`);
      const was = priceNow(o);
      if (c) bits.push(`ціна ${was != null ? U.money(was, o.currency) : '—'} → ${U.money(c.total, c.cur)}`);
      return bits.join('; ');
    }

    /** Числа обраного варіанта для шаблону 15а: частина, новий дедлайн, нова сума до сплати, швидше чи повільніше. */
    function termInfo(c) {
      const keys = Object.keys(next());
      const part = !two || keys.length > 1 ? 'робота' : keys[0] === 'theory' ? 'теорія' : 'емпірика';
      const k = two ? (keys.includes('empirics') ? 'empirics' : keys[0]) : '';
      const due = (dl[k] && dl[k].value) || '';
      const dsc = discOf(o);
      const sum = dsc && NG.discount ? NG.discount.payable(c, dsc) : c.total;
      const was = curDl(o, k);
      return { part, due, sum, faster: !!(due && was && due < was) };
    }
    function redraw() {
      parts.forEach((p) => {
        const r = listFor(p);
        const keep = sel[p].value;
        NG.ui.mount(sel[p], h('option', { value: '' }, two ? 'без змін' : 'обери новий строк'),
          r.list.filter((t) => t.id !== curTerm(o, p) || r.only2).map((t) => h('option', { value: t.id }, t.pct ? `${t.label} · +${U.num(t.pct)}%` : t.label)));
        sel[p].value = r.list.some((t) => t.id === keep) ? keep : '';
        const t = r.list.find((x) => x.id === sel[p].value);
        if (t && !dlTouched[p]) dl[p].value = t.deadline || '';
        if (!sel[p].value && !dlTouched[p]) dl[p].value = '';
        hints[p].textContent = r.note || (r.start ? `Лише доступні строки: від ${r.start.from} (${U.dateShort(r.start.day)}) до ${p === 'empirics' ? 'здачі всієї роботи' : '«Здача до»'} ${W().dueLabel(r.due)} (Е3-21).` : '');
      });
      calc = newCalc();
      const lines = [];
      if (!Object.keys(next()).length) lines.push(h('div', { class: 'muted' }, 'Обери новий строк — CRM порахує нову ціну.'));
      else if (!calc) lines.push(h('div', { class: 'muted' }, 'Нову ціну CRM порахувати не може — її можна вписати в «Редагувати».'));
      else {
        const was = priceNow(o);
        lines.push(h('div', { class: 'price-calc-head' }, h('span', { class: 'muted' }, 'Нова ціна:'), ' ',
          h('span', { class: 'mono term-change-was' }, was != null ? U.money(was, o.currency) : '—'), ' → ', h('strong', { class: 'mono term-change-new' }, U.money(calc.total, calc.cur))));
        PR().explain(calc).forEach((x) => lines.push(h('div', { class: 'price-calc-line', dataset: { k: x.k } }, x.text)));
        const dsc = discOf(o);
        if (dsc && NG.discount) {
          lines.push(h('div', { class: 'price-calc-line term-change-pay', dataset: { k: 'pay' } },
            `До сплати зі знижкою: ${U.money(NG.discount.payable(calc, dsc), calc.cur)} — знижка від ціни з прайсу, від строку не залежить (13.15).`));
        }
        if (o.priceWhy) lines.push(h('div', { class: 'price-calc-warn' }, NG.icon('alert', { size: 'sm' }), h('span', null, `Зараз ціна вписана вручну (${o.priceWhy}). Після зміни строку CRM поставить свою; іншу ціну можна вписати в «Редагувати».`)));
        // Повідомлення клієнту з новими числами — шаблон 15а (етап 5, крок 2); нічого не зберігає
        const c0 = O().clientOf(o);
        if (NG.tplWindow && c0 && !c0.personal) {
          lines.push(h('button', { type: 'button', class: 'link-btn term-change-tpl', onClick: () => NG.tplWindow.open({ order: o, tpl: 't15a', term: termInfo(calc) }) },
            NG.icon('messageSquare', { size: 'sm' }), 'Повідомлення клієнту — шаблон 15а'));
        }
        // Поділ нової ціни (крок 4)
        const sr = splitFor(o, withPrice(o, calc));
        if (sr) {
          const txt = Object.keys(sr.blocks).filter((k) => sr.blocks[k]).map((k) => (k ? PART_NAMES[k].toLowerCase() + ' — ' : '') + NG.split.splitText(sr.blocks[k].split, sr.cur)).join('; ');
          lines.push(h('div', { class: 'price-calc-line term-change-split', dataset: { k: 'split' } }, `Новий поділ: ${txt}.`));
          if (o.splitWhy) lines.push(h('div', { class: 'price-calc-warn' }, NG.icon('alert', { size: 'sm' }), h('span', null, `Зараз поділ вписаний вручну (${o.splitWhy}). Після зміни строку CRM поділить нову ціну сама; інший поділ можна вписати в «Редагувати».`)));
        }
      }
      NG.ui.mount(priceBox, lines);
    }

    async function save() {
      rows.forEach((r) => { r.fSel.setError(''); r.fDl.setError(''); });
      const n = next();
      const changedParts = parts.filter((p) => n[p] && n[p] !== curTerm(o, p));
      if (!changedParts.length) { rows[0].fSel.setError('Обери новий строк.'); return; }
      for (const r of rows) {
        if (n[r.p] && !dl[r.p].value) { r.fDl.setError('Вкажи дедлайн.'); return; }
      }
      // Новий строк «за 2 тижні» — попередження про термінове (Е3-14)
      const v = JSON.parse(JSON.stringify(o));
      changedParts.forEach((p) => {
        if (p) { v.parts = v.parts || {}; v.parts[p] = Object.assign({}, v.parts[p] || {}, { term: n[p] }); } else v.term = n[''];
        if (p === 'theory') { v.stages = v.stages || {}; v.stages.theory = Object.assign({}, v.stages.theory || {}, { deadline: dl.theory.value }); } else v.deadline = dl[p].value;
      });
      const ws = NG.urgent.windows(v, {}).filter((w) => changedParts.includes(w.part) && n[w.part] === 'weeks2')
        .map((w) => Object.assign(w, { from: startFor(w.part).day }));
      if (ws.length && !(await NG.urgent.ask(ws, o.id))) return;
      // Що записати
      const d = JSON.parse(JSON.stringify(o));
      const diff = [];
      changedParts.forEach((p) => {
        const f = p ? `parts.${p}.term` : 'term';
        diff.push({ f, from: curTerm(o, p), to: n[p] });
        if (p) d.parts[p].term = n[p]; else d.term = n[''];
        const fd = p === 'theory' ? 'stages.theory.deadline' : 'deadline';
        if (dl[p].value !== curDl(o, p)) {
          diff.push({ f: fd, from: curDl(o, p), to: dl[p].value });
          if (p === 'theory') { d.stages = d.stages || {}; d.stages.theory = Object.assign({}, d.stages.theory || {}, { deadline: dl.theory.value }); } else d.deadline = dl[p].value;
        }
      });
      if (calc) {
        if (two) {
          W().PARTS.forEach((x) => {
            const pv = calc.parts[x.id];
            if (W().partOf(o, x.id).price !== pv) { diff.push({ f: `parts.${x.id}.price`, from: W().partOf(o, x.id).price == null ? null : W().partOf(o, x.id).price, to: pv }); d.parts[x.id].price = pv; }
          });
        } else if (o.price !== calc.total) { diff.push({ f: 'price', from: o.price == null ? null : o.price, to: calc.total }); d.price = calc.total; }
        d.calc = JSON.parse(JSON.stringify(calc));
        diff.push({ f: 'calc', from: null, to: null });
        if (o.priceWhy) { diff.push({ f: 'priceWhy', from: o.priceWhy, to: '' }); d.priceWhy = ''; }
        // Нова ціна — новий поділ (крок 4, 14)
        const sr = splitFor(o, d);
        if (sr) {
          Object.keys(sr.blocks).forEach((k) => {
            const b = sr.blocks[k];
            if (!b) return;
            const was = k ? W().partOf(o, k).split || null : o.split || null;
            if (NG.split.equal(was, b.split)) return;
            diff.push({ f: k ? `parts.${k}.split` : 'split', from: was, to: b.split });
            if (k) d.parts[k].split = b.split; else d.split = b.split;
          });
          d.splitCalc = JSON.parse(JSON.stringify(sr));
          diff.push({ f: 'splitCalc', from: null, to: null });
          if (o.splitWhy) { diff.push({ f: 'splitWhy', from: o.splitWhy, to: '' }); d.splitWhy = ''; }
        }
      }
      const why = explainText(calc);
      const changes = NG.orderForm.changesFor(o, d, diff);
      const shown = diff.filter((x) => x.f !== 'calc' && x.f !== 'splitCalc');
      NG.store.update('orders', o.id, changes, NG.store.entry('term-change', shown, { reason: why }));
      // Сповіщення партнерові (Е3-15)
      const me = NG.session.state.person;
      const pp = NG.dict.people[me];
      if (pp) NG.notify.send(pp.partner, { type: 'term-change', orderId: o.id, title: `${pp.name} змінив строк у замовленні`, text: `${O().title(o)}. ${U.cap(why)}.` });
      m.close();
      NG.ui.toast('Строк змінено.');
    }

    const m = NG.ui.modal({
      title: 'Змінити строк', className: 'modal-form modal-term-change',
      text: 'Клієнт хоче швидше чи поспіх уже не потрібен (13.13): зроблене рахується за попереднім строком, решта — за новим.',
      body: h('form', { class: 'form', novalidate: true, onSubmit: (e) => { e.preventDefault(); save(); } },
        doneNote, rows.map((r) => r.el), priceBox, h('button', { type: 'submit', hidden: true, tabIndex: -1 })),
      footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), NG.ui.button({ label: 'Змінити строк', variant: 'primary', className: 'btn-term-save', onClick: save })]
    });
    redraw();
    return m;
  }

  // ---------- Варіанти строку з цінами в картці (13.20) ----------
  function variantsBlock(o) {
    if (!o || o.kind !== 'course' || !['new', 'agreed'].includes(o.status) || !PD().ready()) return null;
    const client = O().clientOf(o);
    const list = PR().variants(o, { client });
    if (!list.length) return null;
    const dsc = discOf(o);
    const two = W().isTwoPart(o);
    const isOn = (x) => (two ? W().partOf(o, 'theory').term === x.terms.theory && W().partOf(o, 'empirics').term === x.terms.empirics : o.term === x.terms['']);
    return h('section', { class: 'csec csec-variants' },
      h('h2', { class: 'csec-title' }, 'Варіанти строку з цінами', h('span', { class: 'csec-note' }, '13.20')),
      h('ul', { class: 'variant-list' }, list.map((x) => h('li', { class: 'variant-row' + (isOn(x) ? ' is-on' : ''), dataset: { key: x.key } },
        h('span', { class: 'variant-label' }, x.label, isOn(x) ? h('span', { class: 'muted' }, ' · обрано') : null),
        h('span', { class: 'variant-price mono' }, U.money(x.work, 'USD')),
        x.total !== x.work ? h('span', { class: 'variant-total muted' }, `разом з add-ons ${U.money(x.total, 'USD')}`) : null,
        dsc && NG.discount && x.calc ? h('span', { class: 'variant-pay' }, `до сплати зі знижкою ${U.money(NG.discount.payable(x.calc, dsc), 'USD')}`) : null))),
      h('div', { class: 'field-hint' }, two ? 'Три варіанти з однаковою швидкістю обох частин. Інше поєднання — у «Редагувати»; ціну надсилаєте окремо.'
        : 'Лише строки, доступні клієнтові (13.8).'));
  }

  NG.orderTerm = { midWork, openParts, can, open, variantsBlock };
})(window.NG);
