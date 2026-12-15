/* ==========================================================================
   js/orders/form-discount.js — знижка у формі замовлення (ТЗ 11.1–11.3, 11.5,
   11.6 — правила 2 і 8, 11.7, 13.15, 26.2, 1.5; рішення Е4-13, Е4-14, Е4-20,
   Е4-24, Е4-25). Розрахунок — js/price/discount.js.
   • CRM сама ставить знижку в поле «Знижка» (у повних пакетах — у поля обох
     частин) і показує, як порахувала: джерела, ліміт 15%, чому не діє.
   • Знижка оновлюється, коли змінюють те, від чого вона залежить: клієнта, дату
     запису, рівень і пакет, «Тема й методичка отримані», «Здача до», тип і
     терміновість наукової, валюту, бонус за ранній запис, період (з ціни), а для
     «іншого» й іншої валюти — ціну. У редагуванні, доки цього не міняли,
     лишається знижка, порахована під час запису (як ціна, 12.1).
   • Іншу суму можна вписати вручну — тоді обов’язкове пояснення «Чому знижка
     інша, ніж порахувала CRM»; партнер отримує сповіщення (Е4-14, 1.5).
     «Взяти знижку CRM» повертає пораховане.
   • Поки CRM знижку не рахує (немає стартового вмісту етапу 4) — як і досі:
     знижка вручну з «За що знижка» (js/orders/form-money.js).
   • Для картки замовлення (cardRows): як порахована знижка, знижка вручну з
     поясненням і нагадування — бонус за ранній запис ще не обрано / більше не діє.
   Етап 4, крок 3 (новий файл).
   Правка за переглядом (2026.12.12-9): знижку, стерту клавішею (Backspace чи
   Delete), CRM не повертає — порожнє поле після знижки CRM чи після ручного
   введення — це ручна знижка 0 (пояснення, «Взяти знижку CRM», сповіщення).
   Порожнє поле, яке людина не чіпала, CRM заповнює, як і раніше. Не залежить
   від того, в якому порядку спрацьовують обробники введення.
   Етап 4, крок 4: знижка перераховується й тоді, коли змінюють купон чи
   безкоштовні add-ons (блок «Бонуси клієнта»); у картці — рядок «Купон»: за
   якого друга і що дав (add-ons безкоштовно або −10%), 5.2 завдання кроку 4.
   Порція 2: текст «що дав купон» — спільний (NG.bonus.couponGave, gaveText).
   Оновлено: 14.12.2026 · Етап 4, крок 4
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const F = NG.form;
  const U = NG.utils;
  const O = () => NG.orders;
  const DS = () => NG.discount;

  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  const z = (x) => (x == null ? 0 : x);

  /**
   * ctx: { edit, o (наявне замовлення), kind(), two() (повний пакет), values() (для розрахунку:
   * значення форми з клієнтом, датою запису, валютою, ціною), price() (знімок ціни CRM або null),
   * client() (картка клієнта), currency(), single, parts { theory, empirics } — блоки грошей }.
   * → { el: { calc, why }, field, refresh(), draw(), read(), validate(err), manual(), needWhy(), current() }
   */
  function controller(ctx) {
    const o = ctx.o || null;
    const stored = o && o.discCalc && o.discCalc.ok ? o.discCalc : null;
    const blocks = () => ({ '': ctx.single, theory: ctx.parts.theory, empirics: ctx.parts.empirics });
    const keys = () => (ctx.two() ? ['theory', 'empirics'] : ['']);
    const val = (k) => { const x = O().parseAmount(blocks()[k].discountInput.value); return x == null || isNaN(x) ? null : x; };

    // Що поставила CRM у кожне поле (щоб не затерти ручну знижку)
    const auto = { '': null, theory: null, empirics: null };
    const typed = { '': false, theory: false, empirics: false };
    if (stored) {
      if (stored.parts) { auto.theory = stored.parts.theory; auto.empirics = stored.parts.empirics; } else auto[''] = stored.amount;
    }
    let startSig = null;
    let fresh = { ok: false, why: 'kind' };
    let cur = stored || fresh;
    let changed = !ctx.edit;

    const why = F.input({ name: 'discountWhy', value: (o && o.discountWhy) || '', maxlength: 300, placeholder: 'напр., домовились з клієнтом про іншу знижку' });
    const fWhy = F.field({ label: 'Чому знижка інша, ніж порахувала CRM', control: why, required: true, wide: true, hint: 'Партнер отримає сповіщення з цим поясненням (1.5).' });
    const calcBox = h('div', { class: 'disc-calc', 'aria-live': 'polite' });
    Object.keys(blocks()).forEach((k) => blocks()[k].discountInput.addEventListener('input', () => { typed[k] = true; draw(); }));

    const anyTyped = () => keys().some((k) => typed[k]);
    /** Знижка у полях не та, що порахувала CRM. */
    function manual() {
      if (!cur || !cur.ok) return false;
      return keys().some((k) => { const w = DS().amountOf(cur, k); return w != null && r2(z(val(k))) !== r2(w); });
    }
    /** Старе замовлення без розрахунку CRM, знижку якого не чіпали, — пояснення не потрібне. */
    const legacy = () => ctx.edit && !stored && !anyTyped() && !(o && o.discountWhy);
    const needWhy = () => manual() && !legacy();

    function setVal(k, x) { blocks()[k].setDiscount(x); }
    /**
     * Поле стерла людина (Е4-14 — ручну не затираємо): у ньому порожньо, а перед тим там була
     * знижка CRM (auto > 0) або людина вже щось вписувала (typed). Перевірка за auto потрібна, бо
     * блок грошей перераховує знижку (refresh → fill) раніше, ніж спрацьовує позначка typed нижче.
     */
    const erased = (k, x) => x == null && (typed[k] || z(auto[k]) > 0);
    /** Поставити знижку CRM у поля, де стоїть знижка від CRM (або порожньо, якщо поле не чіпали). */
    function fill(d) {
      keys().forEach((k) => {
        const w = DS().amountOf(d, k);
        const x = val(k);
        if (w == null) {
          if (x != null && auto[k] != null && r2(x) === r2(auto[k]) && !typed[k]) setVal(k, null);
          auto[k] = null;
          return;
        }
        const mine = auto[k] != null && r2(z(x)) === r2(auto[k]) && !typed[k];
        if ((x == null && !erased(k, x)) || mine || r2(z(x)) === r2(w)) { if (r2(z(x)) !== r2(w)) setVal(k, w); typed[k] = false; }
        auto[k] = w;
      });
    }
    /** «Взяти знижку CRM». */
    function takeCrm() {
      if (!cur || !cur.ok) return;
      keys().forEach((k) => { const w = DS().amountOf(cur, k); setVal(k, w); auto[k] = w; typed[k] = false; });
      why.value = '';
      draw();
      ctx.recalc();
    }

    /** Від чого залежить знижка. */
    function sig() {
      const v = ctx.values();
      const s = ctx.price();
      const other = v.kind === 'science' && v.sciType === 'other';
      const conv = !!(s && s.ok && v.currency && v.currency !== s.cur);
      // Знімок ціни: прайс, валюта, період (екстрений — без знижок); загальна ціна — лише для іншої валюти
      const sk = s && s.ok ? [s.kind, s.list, s.cur, !!s.hot, s.period || '', !!s.two, conv ? s.total : null] : null;
      const prices = other || conv ? (ctx.two() ? [((v.parts || {}).theory || {}).price, ((v.parts || {}).empirics || {}).price] : v.price) : null;
      return JSON.stringify([v.kind, v.clientId, v.recordDate, v.level, v.pkg, v.materialsAt, v.dueBy, v.sciType, v.urgency, v.currency,
        other && v.presentation ? 1 : 0, v.earlyBonus || '', sk, prices, v.free || null, v.coupon ? v.coupon.id : '']);
    }

    function refresh() {
      const s = sig();
      if (startSig === null) startSig = s;
      changed = !ctx.edit || s !== startSig;
      fresh = DS().calc(ctx.values(), ctx.price(), { client: ctx.client() || null });
      cur = changed || !stored ? fresh : stored;
      if (changed) fill(fresh);
      draw();
    }

    const money = (x) => U.money(x, (cur && cur.cur) || ctx.currency());
    function crmText() {
      if (!cur || !cur.ok) return '';
      return keys().map((k) => { const w = DS().amountOf(cur, k); return w ? '−' + money(w) : '0'; }).join(' + ');
    }
    function draw() {
      const kind = ctx.kind();
      const lines = [];
      const ok = !!(cur && cur.ok);
      const man = manual();
      // «За що знижка» — лише коли CRM не рахує (або старе замовлення з ручною знижкою)
      keys().forEach((k) => blocks()[k].showFor(!ok || (man && legacy())));
      if (ok && !man) keys().forEach((k) => blocks()[k].setDiscountFor(DS().forText(cur)));
      else if (ok && man && !legacy()) keys().forEach((k) => blocks()[k].setDiscountFor(''));
      if (!kind) { NG.ui.mount(calcBox); fWhy.el.hidden = true; return; }
      if (!ok) {
        const t = DS().whyText(cur);
        if (t) lines.push(h('div', { class: 'disc-calc-why muted' }, t));
      } else {
        const amt = cur.parts ? r2(z(cur.parts.theory) + z(cur.parts.empirics)) : cur.amount;
        lines.push(h('div', { class: 'disc-calc-head' }, h('span', { class: 'muted' }, ctx.edit && !changed && stored ? 'Знижка CRM під час запису:' : 'Знижка CRM:'), ' ',
          h('strong', { class: 'mono disc-calc-total' }, amt > 0 ? '−' + money(amt) : 'немає')));
        DS().explain(cur).forEach((x) => lines.push(h('div', { class: 'disc-calc-line' + (x.k === 'early-choose' ? ' is-todo' : ''), dataset: { k: x.k } }, x.text)));
        if (ctx.edit && !changed && stored && fresh.ok && r2(fresh.amount) !== r2(cur.amount)) {
          lines.push(h('div', { class: 'disc-calc-note muted' }, `Зараз CRM порахувала б ${fresh.amount > 0 ? '−' + U.money(fresh.amount, fresh.cur) : 'без знижки'}; знижка замовлення лишається, доки не зміниш клієнта, дату запису, пакет чи дати.`));
        }
        if (man) {
          lines.push(h('div', { class: 'price-calc-warn disc-warn' }, NG.icon('alert', { size: 'sm' }),
            h('span', null, `Знижка вписана вручну — CRM порахувала ${crmText()}.`), ' ',
            NG.ui.button({ label: 'Взяти знижку CRM', size: 'sm', className: 'btn-disc-crm', onClick: takeCrm })));
        }
      }
      NG.ui.mount(calcBox, lines);
      fWhy.el.hidden = !needWhy();
    }

    /** Що записати: { discCalc, discountWhy }. */
    function read() {
      const copy = (c) => (c && c.ok ? JSON.parse(JSON.stringify(c)) : null);
      // Без змін того, від чого залежить знижка, лишається розрахунок під час запису
      const snap = changed ? copy(fresh) : stored || (anyTyped() ? copy(fresh) : null);
      return { discCalc: snap, discountWhy: needWhy() ? why.value.trim().replace(/\s+/g, ' ') : '' };
    }
    function validate(err) {
      fWhy.setError('');
      if (needWhy() && !why.value.trim()) return err(fWhy, 'Напиши, чому знижка інша, ніж порахувала CRM.');
      return true;
    }
    /** Розрахунок CRM, за яким стоїть знижка (або null), і чи вписана інша. */
    const current = () => (cur && cur.ok ? cur : null);

    return { el: { calc: calcBox, why: fWhy.el }, field: fWhy, refresh, draw, read, validate, manual, needWhy, current, crmText };
  }

  // ---------- Картка замовлення ----------
  /** Знижка CRM із знімка словами: «−$8» або «−$12 + −$5,50». */
  function crmOf(d) {
    const m = (x) => (x > 0 ? '−' + U.money(x, d.cur) : '0');
    return d.parts ? `${m(d.parts.theory)} + ${m(d.parts.empirics)}` : m(d.amount);
  }
  /** Ранній запис зараз для замовлення o (з урахуванням особистого й «проблемного»). */
  function earlyOf(o) {
    if (!DS() || !DS().ready() || !o || o.kind !== 'course') return null;
    const c = O().clientOf(o);
    if (!c || c.personal) return null;
    const today = U.today();
    const rd = o.recordDate || today;
    if (DS().problemOn(c, rd < today ? rd : today, today)) return null;
    return DS().early(o, { client: c });
  }
  /** Купон у замовленні (етап 4, крок 4): «за друга [ім'я] — [add-ons] безкоштовно» або «— −10%». */
  function couponRow(o, kv) {
    if (!o.coupon || !o.coupon.id || !NG.bonus) return null;
    const f = NG.bonus.friendOfId(o.coupon.id);
    const name = f && !f.deletedAt ? h('a', { href: '#/clients/' + f.id }, NG.clients.fullName(f)) : (f ? NG.clients.fullName(f) : 'клієнт (видалено)');
    // Що дав купон — спільний текст із «Рефералкою», карткою клієнта й копією (NG.bonus.couponGave, порція 2)
    let g = NG.bonus.couponGave(o);
    if (g && g.kind === 'science' && g.pct == null) g = NG.bonus.couponGave(o, NG.bonus.couponOfOrder(o));
    return kv('Купон', h('span', { class: 'coupon-order' }, 'за друга ', name, ' — ' + NG.bonus.gaveText(g, false)));
  }
  /** Рядки картки (kv — рядок «назва: значення»): купон, як порахована знижка, ручна знижка, нагадування. */
  function cardRows(o, kv) {
    const out = [];
    const d = o.discCalc && o.discCalc.ok ? o.discCalc : null;
    const cr = couponRow(o, kv);
    if (cr) out.push(cr);
    if (o.discountWhy) {
      out.push(kv('Знижка вручну', h('span', { class: 'disc-manual' }, d ? `CRM порахувала ${crmOf(d)}. ` : '', h('span', { class: 'muted' }, 'Чому інша: '), o.discountWhy)));
    } else if (d) {
      const lines = DS().explain(d).filter((x) => x.k !== 'early-choose');
      if (lines.length) {
        out.push(kv('Як порахована знижка', h('div', { class: 'disc-calc disc-calc-card' },
          lines.map((x) => h('div', { class: 'disc-calc-line', dataset: { k: x.k } }, x.text)))));
      }
    }
    // Нагадування: бонус за ранній запис (11.5, 13.2а)
    if (O().TO_SUBMIT.includes(o.status)) {
      const es = earlyOf(o);
      const had = !!(d && d.sources.some((x) => x.k === 'early')) || o.earlyBonus === 'send';
      if (es && es.applies && !es.only && !o.earlyBonus) {
        out.push(h('div', { class: 'warn-line disc-early-todo' }, 'Бонус за ранній запис ще не обрано: −5% або безкоштовне позапланове надсилання частин — спитай клієнта й обери в «Редагувати» (11.5).'));
      } else if (had && es && (es.state === 'expired' || es.state === 'missed')) {
        out.push(h('div', { class: 'warn-line disc-early-lost' }, 'Бонус за ранній запис більше не діє (13.2а) — знижку CRM перерахує разом із ціною, коли внесеш дату теми й методички.'));
      }
    }
    return out;
  }

  NG.orderDiscount = { controller, cardRows, couponRow, earlyOf };
})(window.NG);
