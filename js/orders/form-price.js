/* ==========================================================================
   js/orders/form-price.js — автоматична ціна у формі замовлення (ТЗ 12.1,
   12.5а, 12.6, 13.7, 13.17, 13.20, 26.2, 1.5, 1.9; рішення Е3-4, Е3-8, Е3-20).
   • CRM сама ставить ціну (курсова — у доларах з націнками, наукова — у
     гривнях з прайсу; у повних пакетах — теорія й емпірика окремо) і показує,
     як порахувала (js/price/calc.js).
   • Ціна оновлюється, коли змінюють те, від чого вона залежить: тип, рівень,
     пакет, дати, «Здача до», строк, add-ons, презентацію, клієнта, тип і
     терміновість наукової, валюту. У редагуванні, доки цього не міняли, лишається
     ціна, порахована під час запису (12.1: зміна прайсу чи націнок старих
     замовлень не чіпає).
   • Ціну можна вписати вручну — тоді обов’язкове пояснення «Чому ціна інша»;
     партнер отримує сповіщення (1.5), і в новому замовленні теж (Е3-20).
     «Взяти ціну CRM» повертає пораховане.
   • Варіанти строку з цінами (13.20): курсові 2–3 курсу, theory only, empirica
     only — кожен доступний строк з ціною; повні пакети — до дедлайну, кожна
     частина за місяць, кожна частина за 2 тижні. Клік — обрати.
   Етап 3, крок 3 (новий файл).
   Етап 3, крок 4: snap() — розрахунок CRM, за яким стоїть ціна (для поділу:
   add-ons і презентація діляться за своїми цінами, js/price/split.js).
   Етап 4, крок 3: у кожному варіанті строку — ще й «до сплати зі знижкою» (Е4-23):
   знижка CRM для цього варіанта (js/price/discount.js), а якщо знижку вписано
   вручну — та, що в полях.
   Оновлено: 12.12.2026 · Етап 4, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const F = NG.form;
  const U = NG.utils;
  const PR = () => NG.pricing;
  const O = () => NG.orders;

  const amountIn = (x) => (x == null || x === '' ? '' : String(x).replace('.', ','));

  /**
   * ctx: { edit, o (наявне замовлення), two() (повний пакет), kind(), values() (для
   * розрахунку), sig() (від чого залежить ціна), opts() (клієнт, mixed), currency(),
   * single, parts { theory, empirics } — блоки грошей (js/orders/form-money.js),
   * locked() (посеред роботи — варіанти строку не показуємо), pick(terms) (обрати
   * варіант), recalc() (перерахувати «До сплати»).
   * → { el: { calc, why, variants }, refresh(), read(), validate(err), manual(), crmPrice(), snap() }
   */
  function controller(ctx) {
    const o = ctx.o || null;
    const stored = o && o.calc && o.calc.ok ? o.calc : null;
    const inputs = () => ({ '': ctx.single.priceInput, theory: ctx.parts.theory.priceInput, empirics: ctx.parts.empirics.priceInput });
    const blocks = () => ({ '': ctx.single, theory: ctx.parts.theory, empirics: ctx.parts.empirics });
    const keys = () => (ctx.two() ? ['theory', 'empirics'] : ['']);
    const val = (k) => { const x = O().parseAmount(inputs()[k].value); return x == null || isNaN(x) ? null : x; };

    // Що поставила CRM у кожне поле (щоб не затерти ручну ціну)
    const auto = { '': null, theory: null, empirics: null };
    const typed = { '': false, theory: false, empirics: false };
    if (stored) {
      if (stored.parts) { auto.theory = stored.parts.theory; auto.empirics = stored.parts.empirics; } else auto[''] = stored.total;
    }
    let startSig = null;
    let fresh = { ok: false, why: 'kind' };
    let cur = stored || fresh;
    let changed = !ctx.edit; // нове замовлення або змінили те, від чого залежить ціна

    const why = F.input({ name: 'priceWhy', value: (o && o.priceWhy) || '', maxlength: 300, placeholder: 'напр., домовились з клієнтом про іншу ціну' });
    const fWhy = F.field({ label: 'Чому ціна інша, ніж порахувала CRM', control: why, required: true, wide: true, hint: 'Партнер отримає сповіщення з цим поясненням (1.5).' });
    const calcBox = h('div', { class: 'price-calc', 'aria-live': 'polite' });
    const varBox = h('div', { class: 'term-variants' });
    Object.keys(inputs()).forEach((k) => inputs()[k].addEventListener('input', () => { typed[k] = true; draw(); }));

    const anyTyped = () => keys().some((k) => typed[k]);
    const curOk = () => cur && cur.ok && ctx.currency() === cur.cur;
    /** Ціна вписана не та, що порахувала CRM (чи в іншій валюті). */
    function manual() {
      if (!cur || !cur.ok) return false;
      if (ctx.currency() !== cur.cur) return keys().some((k) => val(k) != null);
      return keys().some((k) => { const x = val(k); const ref = PR().priceOf(cur, k); return x != null && ref != null && x !== ref; });
    }
    /** Старе замовлення без розрахунку CRM, ціну якого не чіпали, — пояснення не потрібне. */
    const legacy = () => ctx.edit && !stored && !anyTyped() && !(o && o.priceWhy) && ctx.currency() === (o && o.currency);
    const needWhy = () => manual() && !legacy();

    function setVal(k, x) { blocks()[k].setPrice(x); }
    /** Поставити ціну CRM у поля, де стоїть ціна від CRM (або порожньо). */
    function fill(c) {
      keys().forEach((k) => {
        const want = c.ok && ctx.currency() === c.cur ? PR().priceOf(c, k) : null;
        const x = val(k);
        if (want == null) {
          if (x != null && x === auto[k] && !typed[k]) setVal(k, null);
          auto[k] = null;
          return;
        }
        if (x == null || (x === auto[k] && !typed[k]) || x === want) { if (x !== want) setVal(k, want); typed[k] = false; }
        auto[k] = want;
      });
    }
    /** «Взяти ціну CRM». */
    function takeCrm() {
      if (!cur || !cur.ok) return;
      keys().forEach((k) => { const p = PR().priceOf(cur, k); setVal(k, p); auto[k] = p; typed[k] = false; });
      why.value = '';
      draw();
      ctx.recalc();
    }

    function refresh() {
      const s = ctx.sig();
      if (startSig === null) startSig = s;
      changed = !ctx.edit || s !== startSig;
      fresh = PR().calc(ctx.values(), ctx.opts());
      cur = changed || !stored ? fresh : stored;
      if (changed) fill(fresh);
      draw();
    }

    const money = (x, c) => U.money(x, c || (cur && cur.cur) || ctx.currency());
    function draw() {
      const kind = ctx.kind();
      const lines = [];
      if (!kind) { NG.ui.mount(calcBox); fWhy.el.hidden = true; NG.ui.mount(varBox); varBox.hidden = true; return; }
      if (!cur || !cur.ok) {
        const t = PR().whyText(cur);
        if (t) lines.push(h('div', { class: 'price-calc-why muted' }, t));
      } else {
        lines.push(h('div', { class: 'price-calc-head' }, h('span', { class: 'muted' }, ctx.edit && !changed && stored ? 'CRM порахувала під час запису:' : 'CRM порахувала:'), ' ',
          h('strong', { class: 'mono price-calc-total' }, money(cur.total, cur.cur))));
        PR().explain(cur).forEach((x) => lines.push(h('div', { class: 'price-calc-line', dataset: { k: x.k } }, x.text)));
        if (ctx.edit && !changed && stored && fresh.ok && fresh.total !== cur.total) {
          lines.push(h('div', { class: 'price-calc-note muted' }, `Зараз, за поточними налаштуваннями, CRM порахувала б ${money(fresh.total, fresh.cur)}; ціна замовлення лишається, доки не зміниш пакет, дати чи строк.`));
        }
        if (ctx.currency() !== cur.cur) lines.push(h('div', { class: 'price-calc-warn' }, NG.icon('alert', { size: 'sm' }), h('span', null, `Прайс — у ${cur.cur === 'USD' ? 'доларах' : 'гривнях'}: в іншій валюті ціну вписують вручну, з поясненням.`)));
        else if (manual()) {
          lines.push(h('div', { class: 'price-calc-warn' }, NG.icon('alert', { size: 'sm' }),
            h('span', null, `Ціна вписана вручну — CRM порахувала ${keys().map((k) => money(PR().priceOf(cur, k))).join(' + ')}.`), ' ',
            NG.ui.button({ label: 'Взяти ціну CRM', size: 'sm', className: 'btn-price-crm', onClick: takeCrm })));
        }
      }
      NG.ui.mount(calcBox, lines);
      fWhy.el.hidden = !needWhy();
      drawVariants();
    }

    /** Знижка для варіанта строку (Е4-23): вписана вручну — з полів, інакше — CRM для цього варіанта; null — знижки немає. */
    function variantDisc(x, v) {
      const dc = ctx.discount ? ctx.discount() : null;
      if (!dc || !NG.discount || !x.calc || !x.calc.ok) return null;
      const n = (b) => { const d = b.read().discount; return d == null || isNaN(d) ? 0 : d; };
      if (dc.manual()) {
        const out = ctx.two() ? { parts: { theory: n(ctx.parts.theory), empirics: n(ctx.parts.empirics) } } : { amount: n(ctx.single) };
        return (out.parts ? out.parts.theory + out.parts.empirics : out.amount) > 0 ? out : null;
      }
      const d = NG.discount.calc(Object.assign({}, v, { id: o ? o.id : undefined, currency: x.calc.cur }), x.calc, ctx.opts());
      return d.ok && d.amount > 0 ? d : null;
    }

    /** Варіанти строку з цінами (13.20). */
    function drawVariants() {
      const v = ctx.values();
      const list = ctx.kind() === 'course' && !ctx.locked() ? PR().variants(v, ctx.opts()) : [];
      varBox.hidden = !list.length;
      if (!list.length) { NG.ui.mount(varBox); return; }
      const two = ctx.two();
      const isOn = (x) => (two ? ((v.parts || {}).theory || {}).term === x.terms.theory && ((v.parts || {}).empirics || {}).term === x.terms.empirics : v.term === x.terms['']);
      NG.ui.mount(varBox,
        h('div', { class: 'term-variants-title' }, 'Варіанти строку з цінами', h('span', { class: 'muted' }, two ? ' · однакова швидкість обох частин (13.20); інше поєднання — у строках частин' : ' · лише доступні (13.8, 13.20)')),
        h('div', { class: 'term-variants-list' }, list.map((x) => h('button', {
          type: 'button', class: 'term-variant' + (isOn(x) ? ' is-on' : ''), dataset: { key: x.key }, 'aria-pressed': isOn(x) ? 'true' : 'false',
          onClick: () => ctx.pick(x.terms)
        }, h('span', { class: 'term-variant-label' }, x.label),
        h('span', { class: 'term-variant-price mono' }, U.money(x.work, 'USD')),
        x.total !== x.work ? h('span', { class: 'term-variant-total muted' }, `разом з add-ons ${U.money(x.total, 'USD')}`) : null,
        (() => { const d = variantDisc(x, v); return d ? h('span', { class: 'term-variant-pay' }, `до сплати зі знижкою ${U.money(NG.discount.payable(x.calc, d), 'USD')}`) : null; })()))));
    }

    /** Що записати: { calc, priceWhy }. */
    function read() {
      const copy = (c) => (c && c.ok ? JSON.parse(JSON.stringify(c)) : null);
      // Без змін того, від чого залежить ціна, лишається розрахунок під час запису (12.1)
      const snap = changed ? copy(fresh) : stored || (anyTyped() ? copy(fresh) : null);
      return { calc: snap, priceWhy: needWhy() ? why.value.trim().replace(/\s+/g, ' ') : '' };
    }
    function validate(err) {
      fWhy.setError('');
      if (needWhy() && !why.value.trim()) return err(fWhy, 'Напиши, чому ціна інша, ніж порахувала CRM.');
      return true;
    }
    /** Ціна CRM словами (для сповіщення): «$195» або «$220 + $132». */
    const crmPrice = () => (cur && cur.ok ? keys().map((k) => money(PR().priceOf(cur, k))).join(' + ') : '');

    /** Розрахунок CRM, за яким стоїть ціна (знімок під час запису або новий) — або null. */
    const snap = () => (cur && cur.ok ? cur : null);
    return { el: { calc: calcBox, why: fWhy.el, variants: varBox }, field: fWhy, refresh, draw, read, validate, manual, needWhy, crmPrice, snap };
  }

  NG.orderPrice = { controller };
})(window.NG);
