/* ==========================================================================
   js/pages/order-card.js — картка замовлення (#/orders/<id>): спільна
   частина 8.2, статуси 8.7 (скасування «до / після початку роботи»,
   «не відбулось» з причиною), «горить» 2.8, оплати (рішення К3-3),
   клік на клієнта — його картка (8.2, 9.1), історія змін 1.5.
   Поза ТЗ, за згодою Марка (05.11.2026): підказка, якщо оплачено не стільки,
   скільки «До сплати» (у вікні оплати й у картці), — нічого не блокує.
   Крок 4: блоки «Робота», «Етапи», «Респонденти» — js/pages/order-work.js;
   у повних пакетах гроші, статус оплати й оплати — окремо для теорії й
   емпірики (8.4, рішення К4-2); «Здача до» й «Тема й методичка» — збоку.
   Крок 5: «Видалити» — у кошик (24.6); замовлення в кошику — плашка з
   «Відновити»; в історії — кошик і відновлення з копії.
   Етап 2, крок 1: блок «Задачі» — задачі, прив’язані до замовлення, і
   «+ Задача» з уже підставленою прив’язкою (рішення етапу 2, п. 9 — А).
   Етап 2, крок 2: блок «Чекаємо від клієнта» (4.5, рішення Е2-1) —
   js/pages/order-waits.js; в історії — що чекали й коли отримали.
   Етап 3, крок 2: картка перемальовується й після зміни налаштувань (націнки).
   Етап 3, крок 3: у «Гроші» — як CRM порахувала ціну (знімок calc, 13.7, 13.17,
   12.5а) і ціна вручну з поясненням; блок «Варіанти строку з цінами» для нових
   і погоджених (13.20) і «Змінити строк» (13.13) — js/pages/order-term.js;
   в історії — зміна строку посеред роботи з поясненням.
   Оновлено: 07.12.2026 · Етап 3, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const F = NG.form;
  const O = () => NG.orders;
  const C = () => NG.clients;
  const UI = () => NG.ordersUi;
  const W = () => NG.work;
  const partName = (p) => (p === 'theory' ? 'теорії' : p === 'empirics' ? 'емпірики' : '');
  const waitWhat = (e) => NG.waits.whatLabel(e.wait && e.wait.what) || 'матеріали';

  const HIST_TYPES = {
    create: (e) => (e.repeatOf ? 'створив замовлення («Повторити замовлення»)' : 'створив замовлення'),
    edit: () => 'змінив',
    status: () => 'змінив статус',
    'pay-status': (e) => 'змінив статус оплати' + (e.part ? ' ' + partName(e.part) : ''),
    'payment-add': (e) => `записав оплату ${U.money(e.payment.amount, e.payment.currency)} від ${U.dateShort(e.payment.date)}` + (e.payment.part ? ` (${W().label(W().PARTS, e.payment.part).toLowerCase()})` : ''),
    'payment-remove': (e) => `видалив запис оплати ${U.money(e.payment.amount, e.payment.currency)} від ${U.dateShort(e.payment.date)}` + (e.payment.part ? ` (${W().label(W().PARTS, e.payment.part).toLowerCase()})` : ''),
    stage: (e) => {
      const c = (e.changes || [])[0] || {};
      const name = W().stageLabel(e.stage);
      return c.to ? `позначив етап «${name}» виконаним` : `зняв «виконано» з етапу «${name}»`;
    },
    respondents: () => 'змінив кількість респондентів',
    'term-change': () => 'змінив строк посеред роботи (13.13)',
    'wait-add': (e) => `почав чекати від клієнта: ${waitWhat(e)}`,
    'wait-edit': (e) => `змінив «чекаємо від клієнта»: ${waitWhat(e)}`,
    'wait-got': (e) => `позначив «отримано»: ${waitWhat(e)}`,
    'wait-ungot': (e) => `зняв «отримано»: ${waitWhat(e)}`,
    'wait-remove': (e) => `прибрав «чекаємо від клієнта»: ${waitWhat(e)}`,
    trash: (e) => (e.withClient ? 'видалив у кошик разом із клієнтом' : 'видалив у кошик'),
    untrash: () => 'відновив з кошика',
    restore: (e) => 'відновлено з копії' + (e.fromAt ? ` від ${U.dateTimeShort(e.fromAt)}` : '')
  };

  function section(title, body, opts) {
    const o = opts || {};
    return h('section', { class: 'csec' + (o.className ? ' ' + o.className : '') },
      h('h2', { class: 'csec-title' }, title, o.note ? h('span', { class: 'csec-note' }, o.note) : null, o.action || null),
      body);
  }
  function kv(label, value, empty) {
    return h('div', { class: 'kv' }, h('div', { class: 'kv-k' }, label), h('div', { class: 'kv-v' + (value ? '' : ' muted') }, value || empty || '—'));
  }
  function personLine(by, at) {
    const p = NG.dict.people[by];
    return h('span', { class: 'person-line' }, p ? NG.ui.avatar(by, { size: 'sm' }) : null, h('span', null, p ? p.name : 'CRM'), at ? h('span', { class: 'muted' }, '· ' + U.dateTimeShort(at)) : null);
  }

  /** Вікно з вибором (і, за потреби, текстом): ask({ title, text, options, note, confirm }) → { value, note } або null. */
  function ask(o) {
    return new Promise((resolve) => {
      let result = null;
      const seg = F.segmented({ value: '', options: o.options, label: o.label });
      const fSeg = F.field({ label: o.label, control: seg, required: true });
      const ta = o.note ? F.textarea({ rows: 2, maxlength: 500 }) : null;
      const fNote = ta ? F.field({ label: o.note, control: ta }) : null;
      const ok = NG.ui.button({
        label: o.confirm, variant: o.danger ? 'danger' : 'primary', onClick: () => {
          if (!seg.value) { fSeg.setError('Обери варіант.'); return; }
          if (ta && o.noteRequired && o.noteRequired(seg.value) && !ta.value.trim()) { fNote.setError('Напиши причину.'); return; }
          result = { value: seg.value, note: ta ? ta.value.trim() : '' };
          m.close();
        }
      });
      const m = NG.ui.modal({
        title: o.title, text: o.text, body: h('div', { class: 'form' }, fSeg.el, fNote ? fNote.el : null),
        footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), ok],
        onClose: () => resolve(result)
      });
    });
  }

  // ---------- Статус (8.7) ----------
  async function setStatus(o, to) {
    const same = to === o.status;
    if (same && to !== 'cancelled' && to !== 'failed') return;
    const changes = {};
    const diff = [];
    if (!same) {
      changes.status = to;
      changes.statusAt = new Date().toISOString();
      diff.push({ f: 'status', from: o.status, to });
    }
    if (to === 'cancelled') {
      const r = await ask({
        title: 'Скасувати замовлення?', confirm: 'Скасувати замовлення', danger: true, label: 'Коли скасували',
        text: 'Скасоване замовлення піде в «Архів». Чи вже почали роботу — важливо для статусів клієнта, а з етапів 3–4 — для оплати зробленого й рейтингу.',
        options: [{ id: 'before', label: 'до початку роботи' }, { id: 'after', label: 'після початку роботи' }]
      });
      if (!r) return;
      const after = r.value === 'after';
      if (!same || after !== !!o.cancelledAfterStart) {
        changes.cancelledAfterStart = after;
        diff.push({ f: 'cancelledAfterStart', from: same ? !!o.cancelledAfterStart : null, to: after });
      }
    } else if (to === 'failed') {
      const r = await ask({
        title: 'Запит не відбувся?', confirm: 'Позначити «не відбулось»', label: 'Чому', note: 'Пояснення',
        noteRequired: (v) => v === 'other',
        text: 'Запит, який не став замовленням, переходить у список «Не відбулись» — до нього можна буде повернутися.',
        options: O().FAIL_REASONS
      });
      if (!r) return;
      if (!same || r.value !== o.failReason) { changes.failReason = r.value; diff.push({ f: 'failReason', from: same ? o.failReason || null : null, to: r.value }); }
      if (r.note !== (o.failNote || '')) { changes.failNote = r.note; diff.push({ f: 'failNote', from: o.failNote || '', to: r.note }); }
    }
    if (to !== 'cancelled' && o.cancelledAfterStart) changes.cancelledAfterStart = false;
    if (to !== 'failed' && (o.failReason || o.failNote)) { changes.failReason = null; changes.failNote = ''; }
    if (!diff.length) return;
    NG.store.update('orders', o.id, changes, NG.store.entry('status', diff));
    NG.ui.toast('Статус: ' + O().statusText(Object.assign({}, o, changes)) + '.');
  }

  function openStatusMenu(anchor, o) {
    let pop = null;
    const item = (s) => h('button', {
      type: 'button', class: 'menu-item' + (s.id === o.status ? ' is-current' : ''), dataset: { status: s.id }, role: 'menuitemradio', 'aria-checked': s.id === o.status ? 'true' : 'false',
      onClick: () => { pop.close(); setStatus(o, s.id); }
    }, h('span', { class: 'ostatus-dot ostatus-' + s.id, 'aria-hidden': 'true' }), s.label, s.id === o.status ? NG.icon('check', { size: 'sm', className: 'menu-check' }) : null);
    pop = NG.ui.popover(anchor, h('div', { class: 'menu-list status-menu', role: 'menu' },
      O().FLOW.map(item), h('div', { class: 'menu-sep', role: 'separator' }), O().SIDE.map(item)), { align: 'left', className: 'popover-status' });
  }

  // ---------- Звірка оплат із «До сплати» (поза ТЗ, за згодою Марка) ----------
  /**
   * Що сказати про суму оплат: null — нічого; інакше { text, warn }.
   * extra — нова оплата, яку ще записують (у вікні оплати); status — статус оплати, який обрано.
   */
  function payHint(o, extra, status, part) {
    const pay = O().toPay(o, part);
    if (pay == null) return null;
    const cur = o.currency;
    const list = (o.payments || []).filter((p) => !part || p.part === part).concat(extra ? [extra] : []);
    if (!list.length) return null;
    const got = O().round2(list.filter((p) => p.currency === cur).reduce((a, p) => a + (Number(p.amount) || 0), 0));
    const other = list.some((p) => p.currency !== cur);
    if (extra && extra.currency !== cur) return { text: 'Валюта не та, що в замовленні: звірити з «До сплати» CRM зможе на етапі 3 (курс НБУ).', warn: false };
    if (!got && other) return { text: 'Оплата в іншій валюті: звірити з «До сплати» CRM зможе на етапі 3 (курс НБУ).', warn: false };
    const diff = O().round2(pay - got);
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

  // ---------- Оплата (К3-3) ----------
  /** Статус оплати замовлення або частини (part — theory | empirics, 8.4). */
  function setPayStatus(o, to, part) {
    const from = O().payStatusOf(o, part);
    if (to === from) return;
    const f = part ? `parts.${part}.payStatus` : 'payStatus';
    NG.store.update('orders', o.id, { [f]: to }, NG.store.entry('pay-status', [{ f, from, to }], part ? { part } : null));
  }

  function openPayment(o, part) {
    const pay = O().toPay(o, part);
    const amount = F.input({ name: 'payAmount', inputmode: 'decimal', placeholder: pay != null ? String(pay) : 'напр., 152', 'data-autofocus': '' });
    const currency = F.segmented({ value: o.currency || 'USD', options: [{ id: 'USD', label: '$ долари' }, { id: 'UAH', label: 'грн гривні' }], label: 'Валюта', onChange: guess });
    const date = F.input({ type: 'date', name: 'payDate', value: U.today() });
    const status = F.segmented({ value: '', options: O().PAY.filter((x) => x.id !== 'unpaid'), label: 'Статус оплати', onChange: () => { if (toPaid) toPaid.hidden = status.value !== 'paid'; hint(); } });
    // У повних пакетах замовлення «оплачено», коли оплачені обидві частини
    const other = part ? (part === 'theory' ? 'empirics' : 'theory') : null;
    const lastPart = !part || O().payStatusOf(o, other) === 'paid';
    const hintBox = h('div', { class: 'pay-hint-box' });
    function hint() {
      const a = O().parseAmount(amount.value);
      NG.ui.mount(hintBox, a == null || isNaN(a) || !(a > 0) ? null : hintEl(payHint(o, { amount: a, currency: currency.value, part }, status.value, part)));
    }
    const fA = F.field({ label: 'Сума', control: amount, required: true });
    const fD = F.field({ label: 'Дата оплати', control: date, required: true });
    const fS = F.field({ label: 'Статус оплати після цього', control: status, required: true, hint: 'CRM підказує за сумою; перевір.' });
    const toPaid = o.status === 'submitted' && lastPart ? F.checkbox({ label: 'Перевести замовлення в статус «оплачено»', checked: true }) : null;
    function guess() {
      const a = O().parseAmount(amount.value);
      if (a == null || isNaN(a)) return;
      const cur = currency.value;
      const sum = O().round2((O().paidSum(o, part)[cur] || 0) + a);
      status.value = pay != null && cur === o.currency && sum >= pay ? 'paid' : 'partial';
      if (toPaid) toPaid.hidden = status.value !== 'paid';
      hint();
    }
    amount.addEventListener('input', () => { guess(); hint(); });
    if (toPaid) toPaid.hidden = true;
    const save = () => {
      [fA, fD, fS].forEach((f) => f.setError(''));
      const a = O().parseAmount(amount.value);
      if (a == null || isNaN(a) || !(a > 0)) { fA.setError('Сума — число більше за 0, напр., 152 або 152,50.'); return; }
      if (!date.value) { fD.setError('Вкажи дату оплати.'); return; }
      if (!status.value) { fS.setError('Обери статус оплати.'); return; }
      const me = NG.session.state.person;
      const p = Object.assign({ id: U.uid(), amount: a, currency: currency.value, date: date.value, by: me, at: new Date().toISOString() }, part ? { part } : {});
      const changes = {};
      const diff = [];
      const f = part ? `parts.${part}.payStatus` : 'payStatus';
      const from = O().payStatusOf(o, part);
      if (status.value !== from) { changes[f] = status.value; diff.push({ f, from, to: status.value }); }
      if (toPaid && status.value === 'paid' && toPaid.input.checked) {
        changes.status = 'paid'; changes.statusAt = p.at;
        diff.push({ f: 'status', from: o.status, to: 'paid' });
      }
      NG.store.update('orders', o.id, changes, NG.store.entry('payment-add', diff.length ? diff : null, { payment: Object.assign({ amount: p.amount, currency: p.currency, date: p.date }, part ? { part } : {}) }), { union: { payments: [p] } });
      m.close();
      NG.ui.toast('Оплату записано.');
    };
    const m = NG.ui.modal({
      title: part ? 'Записати оплату ' + partName(part) : 'Записати оплату', className: 'modal-form modal-narrow',
      text: pay != null ? `До сплати — ${U.money(pay, o.currency)}. Хто взяв гроші, курс НБУ й поділ — на етапі 3.` : 'Хто взяв гроші, курс НБУ й поділ — на етапі 3.',
      body: h('form', { class: 'form', novalidate: true, onSubmit: (e) => { e.preventDefault(); save(); } },
        h('div', { class: 'form-grid' }, fA.el, F.field({ label: 'Валюта', control: currency }).el, fD.el), hintBox, fS.el, toPaid,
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
    const cur = NG.store.get('orders', o.id) || o;
    NG.store.update('orders', o.id, { payments: (cur.payments || []).filter((x) => x.id !== p.id) },
      NG.store.entry('payment-remove', null, { payment: Object.assign({ amount: p.amount, currency: p.currency, date: p.date }, p.part ? { part: p.part } : {}) }));
  }

  // ---------- Блоки ----------
  /** Як CRM порахувала ціну (знімок calc) і ціна вручну з поясненням (крок 3). */
  function calcRows(o) {
    const c = o.calc && o.calc.ok ? o.calc : null;
    const out = [];
    if (c) {
      out.push(kv('Як порахувано', h('div', { class: 'price-calc price-calc-card' },
        NG.pricing.explain(c).map((x) => h('div', { class: 'price-calc-line', dataset: { k: x.k } }, x.text)))));
    }
    if (o.priceWhy) {
      const crm = c ? (c.parts ? `${U.money(c.parts.theory, c.cur)} + ${U.money(c.parts.empirics, c.cur)}` : U.money(c.total, c.cur)) : '';
      out.push(kv('Ціна вручну', h('span', { class: 'price-manual' }, crm ? `CRM порахувала ${crm}. ` : '', h('span', { class: 'muted' }, 'Чому інша: '), o.priceWhy)));
    }
    const inf = o.kind === 'course' ? NG.period.info(o) : null;
    if (inf && inf.early && inf.early.state === 'expired') out.push(h('div', { class: 'warn-line' }, 'Ранній тариф не діє: ціну CRM перерахує за датою отримання теми й методички (13.2а) — внеси її в «Редагувати».'));
    return out;
  }

  /** Рядки грошей замовлення (part не вказано) або частини повного пакета (part — theory | empirics). */
  function moneyRows(o, part) {
    const cur = o.currency;
    const x = part ? W().partOf(o, part) : o;
    const pay = O().toPay(o, part);
    const split = O().hasSplit(x) ? h('span', { class: 'split-line' },
      ['marko', 'nazik', 'cash'].map((k) => h('span', { class: 'split-part' }, k === 'cash' ? 'Каса' : NG.dict.people[k].name, ' ',
        h('span', { class: 'mono' }, x.split[k] == null ? '—' : U.money(x.split[k], cur))))) : null;
    const sum = O().splitSum(x);
    const payments = (o.payments || []).filter((p) => (part ? p.part === part : !p.part || !W().isTwoPart(o))).sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const paid = O().paidSum(o, part);
    const st = O().payStatusOf(o, part);
    const payBtn = NG.ui.button({ label: 'Записати оплату', icon: 'plus', size: 'sm', className: part ? 'pay-btn-' + part : '', onClick: () => openPayment(NG.store.get('orders', o.id) || o, part) });
    return [
      kv('Ціна', x.price != null ? h('span', { class: 'mono' }, U.money(x.price, cur)) : null, 'ще не вказано'),
      part ? null : calcRows(o),
      x.discount ? kv('Знижка', h('span', null, h('span', { class: 'mono' }, '−' + U.money(x.discount, cur)), x.discountFor ? h('span', { class: 'muted' }, ' · ' + x.discountFor) : null)) : null,
      kv('До сплати', pay != null ? h('strong', { class: 'mono topay-val' }, U.money(pay, cur)) : null),
      kv('Поділ', split ? h('span', null, split, pay != null && sum !== pay ? h('div', { class: 'warn-line' }, `Разом ${U.money(sum, cur)} — не збігається з «До сплати».`) : null) : null, 'ще не вказано (на етапі 1 — вручну)'),
      (() => { const r = kv('Статус оплати', F.segmented({ value: st, options: O().PAY, label: part ? 'Статус оплати ' + partName(part) : 'Статус оплати', onChange: (v) => setPayStatus(NG.store.get('orders', o.id) || o, v, part) })); r.classList.add('kv-stack'); return r; })(),
      kv('Оплати', h('div', { class: 'pay-list' },
        payments.length ? payments.map((p) => h('div', { class: 'pay-row' },
          h('span', { class: 'mono pay-amount' }, U.money(p.amount, p.currency)),
          h('span', { class: 'muted' }, U.dateShort(p.date)),
          NG.dict.people[p.by] ? h('span', { class: 'pay-by' }, NG.ui.avatar(p.by, { size: 'sm' })) : null,
          h('button', { type: 'button', class: 'tag-x', 'aria-label': 'Видалити запис оплати', title: 'Видалити запис оплати', onClick: () => removePayment(o, p) }, NG.icon('x', { size: 'sm' })))) : h('span', { class: 'muted' }, 'ще немає'),
        payments.length ? h('div', { class: 'pay-total muted' }, 'Разом: ' + [paid.USD ? U.money(paid.USD, 'USD') : '', paid.UAH ? U.money(paid.UAH, 'UAH') : ''].filter(Boolean).join(' · ')) : null,
        hintEl(payHint(o, null, st, part)),
        payBtn))
    ];
  }

  /** Дві частини (8.4): теорія й емпірика — кожна зі своїм дедлайном, строком, ціною й оплатою. */
  function partBlock(o, id) {
    const x = W().partOf(o, id);
    const dl = W().partDeadline(o, id);
    const done = W().partDone(o, id);
    return h('div', { class: 'part-card', dataset: { part: id } },
      h('h3', { class: 'part-title' }, W().label(W().PARTS, id),
        h('span', { class: 'part-state' + (done ? ' is-done' : '') }, done ? (id === 'theory' ? 'здано ' + U.dateShort(o.stages.theory.done) : 'здано') : 'ще не здано')),
      h('div', { class: 'kv-list' },
        kv('Дедлайн', dl ? U.dateShort(dl) + (id === 'empirics' && o.deadlineTime ? ', ' + o.deadlineTime : '') : null, id === 'theory' ? 'не вказано (етап «теорія»)' : 'не вказано'),
        kv('Строк', x.term ? W().termLabel(o.level, o.pkg, x.term) : null, 'не вказано'),
        moneyRows(o, id)));
  }

  function money(o) {
    if (!W().isTwoPart(o)) return section('Гроші', h('div', { class: 'kv-list' }, moneyRows(o)));
    const cur = o.currency;
    const pay = O().toPay(o);
    const pr = O().priceOf(o);
    const paid = O().paidSum(o);
    const st = O().payStatusOf(o);
    const loose = (o.payments || []).filter((p) => !p.part);
    return section('Гроші', h('div', null,
      h('div', { class: 'kv-list' },
        kv('Ціна разом', pr.price != null ? h('span', { class: 'mono' }, U.money(pr.price, cur)) : null, 'ще не вказано'),
        calcRows(o),
        kv('До сплати разом', pay != null ? h('strong', { class: 'mono topay-val' }, U.money(pay, cur)) : null),
        kv('Оплачено разом', paid.USD || paid.UAH ? [paid.USD ? U.money(paid.USD, 'USD') : '', paid.UAH ? U.money(paid.UAH, 'UAH') : ''].filter(Boolean).join(' · ') : null, 'ще нічого'),
        kv('Статус оплати', h('span', { class: 'order-pay order-pay-' + st }, O().label(O().PAY, st)))),
      loose.length ? h('div', { class: 'warn-line' }, 'Є оплати без частини (записані до вибору повного пакета): ' + loose.map((p) => U.money(p.amount, p.currency)).join(', ') + '.') : null,
      h('div', { class: 'parts-grid' }, partBlock(o, 'theory'), partBlock(o, 'empirics'))),
    { note: 'дві частини (8.4)' });
  }

  function side(o, c) {
    let who = null;
    if (o.broughtBy === 'marko' || o.broughtBy === 'nazik') who = h('span', { class: 'person-line' }, NG.ui.avatar(o.broughtBy, { size: 'sm' }), NG.dict.people[o.broughtBy].name);
    else if (o.broughtBy === 'client') {
      const r = o.referrerId ? NG.store.get('clients', o.referrerId) : null;
      who = h('span', null, 'Інший клієнт: ', r && !r.deletedAt ? h('a', { href: '#/clients/' + r.id }, C().fullName(r)) : h('span', { class: 'muted' }, 'не вказано'));
    } else if (o.broughtBy === 'self') who = 'Прийшов сам';
    const tg = o.chatUrl ? (/^@/.test(o.chatUrl) ? C().telegramUrl(o.chatUrl) : o.chatUrl) : null;
    const created = (o.history || []).find((e) => e.type === 'create');
    const rep = o.repeatOf ? NG.store.get('orders', o.repeatOf) : null;
    return [
      section('Клієнт', h('div', { class: 'kv-list' },
        kv('Клієнт', c && !c.deletedAt ? h('a', { href: '#/clients/' + c.id, class: 'client-link' }, C().fullName(c)) : null, 'не знайдений'),
        c && c.personal ? kv('Особистий', 'клієнт Марка — працює з Марком напряму') : null,
        kv('Хто привів', who))),
      section('Хто й коли', h('div', { class: 'kv-list' },
        kv('Хто виконує', NG.dict.people[o.executor] ? h('span', { class: 'person-line' }, NG.ui.avatar(o.executor, { size: 'sm' }), NG.dict.people[o.executor].name) : null),
        kv('Дата запису', U.dateShort(o.recordDate)),
        W().isTwoPart(o) ? kv('Дедлайн теорії', W().partDeadline(o, 'theory') ? U.dateShort(W().partDeadline(o, 'theory')) : null, 'не вказано') : null,
        kv(o.kind === 'science' ? 'Дата і година здачі' : W().isTwoPart(o) ? 'Дедлайн емпірики' : 'Дедлайн', UI().deadlineText(o), 'не вказано'),
        NG.orderWork.sideDates(o))),
      section('Посилання', h('div', { class: 'kv-list' },
        kv('Папка на Диску', o.driveUrl ? h('a', { href: o.driveUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Відкрити папку') : null),
        kv('Чат у Telegram', o.chatUrl ? (tg ? h('a', { href: tg, target: '_blank', rel: 'noopener noreferrer' }, c && c.personal ? 'Особистий чат' : 'Група в Telegram') : o.chatUrl) : null))),
      c && c.personal ? null : section('Правила співпраці', h('div', { class: 'kv-list' },
        kv('Згода', o.rulesAgreed ? `${U.dateShort(o.rulesAgreed.date)} · версія ${O().ruleLabel(o.rulesAgreed.version)}` : null, 'ще не погодився'))),
      rep ? h('div', { class: 'client-created' }, 'Повтор замовлення від ', h('a', { href: '#/orders/' + rep.id }, U.dateShort(rep.recordDate))) : null,
      created ? h('div', { class: 'client-created' }, 'Створив ', personLine(created.by, created.at)) : null
    ];
  }

  // ---------- Сторінка ----------
  function render(container, id) {
    function draw() {
      const o = NG.store.get('orders', id);
      const back = h('a', { class: 'back-link', href: '#/orders' }, NG.icon('arrowLeft', { size: 'sm' }), 'Замовлення');
      if (o && o.deletedAt && !NG.trash.expired(o)) {
        const cl = O().clientOf(o);
        NG.ui.mount(container, back, h('h1', { class: 'page-title client-title' }, O().title(o)),
          h('div', { class: 'callout callout-trash' }, NG.icon('trash', { size: 'sm' }),
            h('span', { class: 'callout-text' }, 'Замовлення в кошику: ' + NG.trash.note(o) + (cl && cl.deletedAt ? '. Клієнт теж у кошику — відновиться разом.' : '.')),
            h('span', { class: 'callout-actions' }, NG.ui.button({ label: 'Відновити', icon: 'undo', size: 'sm', variant: 'primary', className: 'btn-untrash', onClick: () => NG.trash.restore('order', o.id) }))));
        return;
      }
      if (!o || o.deletedAt) {
        NG.ui.mount(container, back, NG.store.loaded('orders') && (NG.store.synced('orders') || o)
          ? h('div', { class: 'empty' }, h('div', { class: 'empty-title' }, 'Замовлення не знайдено'), h('p', { class: 'muted' }, 'Можливо, його видалили або посилання неправильне.'))
          : h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую…')));
        return;
      }
      const c = O().clientOf(o);
      document.title = O().title(o) + ' · NewGen';
      const hot = O().hot(o);
      const statusBtn = h('button', { type: 'button', class: 'btn btn-status', 'aria-haspopup': 'menu', onClick: (e) => openStatusMenu(e.currentTarget, NG.store.get('orders', id)) },
        h('span', null, 'Статус'), NG.icon('chevronDown', { size: 'sm' }));
      const head = h('header', { class: 'client-head order-head' + (hot.length ? ' is-hot' : '') },
        h('span', { class: 'order-head-exec' }, NG.dict.people[o.executor] ? NG.ui.avatar(o.executor, { size: 'lg', title: 'Виконує ' + NG.dict.people[o.executor].name }) : null),
        h('div', { class: 'client-head-main' },
          h('h1', { class: 'page-title client-title' }, W().workLabel(o)),
          h('div', { class: 'client-head-sub' }, c && !c.deletedAt ? h('a', { href: '#/clients/' + c.id, class: 'client-link' }, C().fullName(c)) : 'Клієнт не знайдений',
            h('span', { class: 'muted' }, ' · ' + O().kindLabel(o.kind).toLowerCase() + ' · записано ' + U.dateShort(o.recordDate))),
          h('div', { class: 'client-head-tags' }, UI().statusChip(o), UI().hotChips(hot),
            c && c.personal ? h('span', { class: 'tag-personal' }, 'особистий клієнт Марка') : null)),
        h('div', { class: 'client-head-actions' },
          statusBtn,
          NG.ui.button({ label: 'Редагувати', icon: 'pencil', onClick: () => NG.orderForm.open(NG.store.get('orders', id)) }),
          NG.ui.button({ label: 'Видалити', icon: 'trash', className: 'btn-quiet btn-delete', title: 'Видалити в кошик', onClick: () => NG.trash.deleteOrder(NG.store.get('orders', id)) })));
      // .order-card — «контейнер»: якщо картка вузька (вузьке вікно), колонки стають одна під одною
      NG.ui.mount(container, h('div', { class: 'order-card' }, back, head,
        h('div', { class: 'client-grid order-grid' },
          h('div', { class: 'client-col-main' },
            money(o), NG.orderTerm.variantsBlock(o), NG.orderWork.work(o), NG.orderWork.stages(o), NG.orderWaits.block(o), NG.orderWork.respondents(o),
            NG.tasksUi.linkedBlock('order', o.id, { orderId: o.id, tag: 'order' }),
            section('Історія змін', NG.history.block(o, { fields: NG.orderForm.HIST_FIELDS, types: HIST_TYPES }), { className: 'csec-history' })),
          h('div', { class: 'client-col-side' }, side(o, c)))));
    }

    draw();
    const off = NG.store.on('orders', draw);
    const offC = NG.store.on('clients', draw);
    const offT = NG.store.on('tasks', draw);
    const offS = NG.store.on('settings', draw); // націнки (період запису, етап 3)
    const timer = setInterval(draw, 5 * 60 * 1000);
    return () => { off(); offC(); offT(); offS(); clearInterval(timer); NG.orderWork.flush(); };
  }

  NG.orderCard = { render, setStatus, openPayment };
})(window.NG);
