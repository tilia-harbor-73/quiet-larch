/* ==========================================================================
   js/orders/form-split.js — поділ доходу у формі замовлення (ТЗ 14, 12.7,
   26.1, 26.6, 1.5, 1.9; рішення Е3-6…Е3-9, Е3-22…Е3-24). Розрахунок —
   js/price/split.js.
   • CRM сама ставить частки Марка, Назіка й каси в поля поділу (у повних
     пакетах — окремо для теорії й емпірики) і показує, як поділила.
   • «Виконують удвох або роботу передали посеред виконання» — хто виконує
     теорію, а хто емпіріку (14.6, Е3-6); «хто зробив» кожен add-on (за
     замовчуванням — виконавець; при спільному виконанні — виконавець емпірики).
   • Поділ оновлюється, коли змінюють те, від чого він залежить: клієнта, хто
     привів, хто виконує, ціну чи знижку, валюту, add-ons, презентацію, тип і
     терміновість наукової. У редагуванні, доки цього не міняли, лишається поділ,
     показаний під час запису (Е3-9: «повторне» визначається на дату запису й
     потім не змінюється).
   • Поділ можна вписати вручну — тоді обов’язкове пояснення «Чому поділ інший»;
     партнер отримує сповіщення (1.5, 14.7). «Взяти поділ CRM» повертає порахований.
   Етап 3, крок 4 (новий файл).
   Етап 4, крок 3: подарований add-on (free, ранній запис) — без «хто зробив».
   Правка за переглядом (2026.12.12-9): якщо стерти клавішею всі три поля поділу,
   CRM їх більше не заповнює знову — це ручний поділ (пояснення, «Взяти поділ CRM»),
   як і будь-який інший. Порожні поля, які людина не чіпала, CRM заповнює, як і раніше.
   Етап 4, крок 4: подарована презентація (купон чи семестр амбасадору) — теж без
   «хто зробив»; поділ перераховується, коли змінюються безкоштовні add-ons.
   Етап 5, крок 2а: гугл-опитувальник під ключ — «Виконують удвох» і «хто зробив»
   add-ons немає; правило поділу (тому, хто робить, і іншому; каса — 0) видно в «як поділено».
   Оновлено: 17.12.2026 · Етап 5, крок 2а
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const F = NG.form;
  const U = NG.utils;
  const SP = () => NG.split;
  const W = () => NG.work;

  const PEOPLE = [{ id: 'marko', label: 'Марко' }, { id: 'nazik', label: 'Назік' }];
  const DOER_LABEL = {
    questionnaire: 'Гугл-опитувальник', extraSend: 'Позапланове надсилання частин', revisions: 'Правки керівника', presentation: 'Презентація'
  };

  /**
   * ctx: { edit, o (наявне замовлення), kind(), two() (повний пакет), personal(), executor(),
   * values() (значення форми для поділу, без partExec / addonsBy), price() (знімок ціни CRM),
   * single, parts { theory, empirics } — блоки грошей (js/orders/form-money.js) }.
   * → { el: { who, why, note }, start(), refresh(), read(), validate(err), manual(), needWhy(), crmText() }
   */
  function controller(ctx) {
    const o = ctx.o || null;
    const stored = o && o.splitCalc && o.splitCalc.ok ? o.splitCalc : null;
    const blocks = () => ({ '': ctx.single, theory: ctx.parts.theory, empirics: ctx.parts.empirics });
    const keys = () => (ctx.two() ? ['theory', 'empirics'] : ['']);

    // ---------- Хто виконує частини й хто зробив add-ons ----------
    const pe0 = (o && o.partExec) || null;
    let joint = !!(pe0 && pe0.theory && pe0.empirics);
    const partExec = { theory: (pe0 && pe0.theory) || '', empirics: (pe0 && pe0.empirics) || '' };
    const doers = Object.assign({}, (o && o.addonsBy) || {});
    const picked = {};
    Object.keys(doers).forEach((k) => { picked[k] = true; });

    const pieces = () => ctx.kind() === 'course' && !ctx.personal() && SP().hasPieces(ctx.values());
    const defaultDoer = () => (joint && pieces() ? partExec.empirics || ctx.executor() : ctx.executor());
    /** Які add-ons потребують «хто зробив»: [id]. */
    function doerIds() {
      if (ctx.personal()) return [];
      const v = ctx.values();
      if (v.kind === 'survey') return [];
      if (v.kind === 'science') return v.presentation ? ['presentation'] : [];
      if (v.kind !== 'course' || !v.pkg) return [];
      const inc = W().included(v.level, v.pkg);
      // Подарований add-on (поле free, 11.5) ніхто не оплачує — «хто зробив» для поділу не потрібне (11.6 правило 7)
      const out = ['questionnaire', 'extraSend', 'revisions'].filter((id) => (v.addons || {})[id] && !inc.includes(id) && !(v.free || {})[id]);
      if (joint && pieces()) SP().carveIds(v).forEach((id) => { if (!out.includes(id)) out.push(id); });
      if (v.presentation && !(v.free || {}).presentation) out.push('presentation');
      return ['questionnaire', 'extraSend', 'revisions', 'presentation'].filter((id) => out.includes(id));
    }
    function doerOf(id) { return picked[id] && (doers[id] === 'marko' || doers[id] === 'nazik') ? doers[id] : defaultDoer(); }
    function addonsBy() {
      const ids = doerIds();
      if (!ids.length) return null;
      const out = {};
      ids.forEach((id) => { out[id] = doerOf(id); });
      return out;
    }
    const partExecNow = () => (joint && pieces() ? { theory: partExec.theory || ctx.executor(), empirics: partExec.empirics || ctx.executor() } : null);

    const whoBox = h('div', { class: 'split-who' });
    let shape = '';
    function drawWho() {
      const v = ctx.values();
      const ids = doerIds();
      const resp = v.kind === 'course' && !ctx.personal() && v.pkg && ((v.addons || {}).respondents && !W().included(v.level, v.pkg).includes('respondents'));
      const sh = JSON.stringify([v.kind, ctx.personal(), pieces(), joint, ids, ids.map(doerOf), partExecNow(), ctx.two(), resp, ctx.executor()]);
      if (sh === shape) return;
      shape = sh;
      if (!v.kind || v.kind === 'survey') { NG.ui.mount(whoBox); return; }
      if (ctx.personal()) {
        NG.ui.mount(whoBox, h('div', { class: 'split-personal muted' }, 'Особистий клієнт Марка: усе замовлення, разом з add-ons, — Марко 90%, Назік 10% (1.9, 14.6).'));
        return;
      }
      const rows = [];
      if (pieces()) {
        const box = F.checkbox({
          name: 'splitJoint', label: 'Виконують удвох або роботу передали посеред виконання', checked: joint,
          hint: ctx.two() ? 'Теорія й емпірика діляться кожна зі своїм виконавцем (14.6).' : 'Теорія й емпірика діляться кожна зі своїм виконавцем у пропорції theory only : empirica only з прайсу (14.6).'
        });
        box.input.addEventListener('change', () => {
          joint = box.input.checked;
          if (joint) { if (!partExec.theory) partExec.theory = ctx.executor() || 'marko'; if (!partExec.empirics) partExec.empirics = ctx.executor() || 'marko'; }
          refresh();
        });
        rows.push(box);
        if (joint) {
          const seg = (p, label) => F.field({
            label, control: F.segmented({ value: partExec[p] || ctx.executor(), options: PEOPLE, label, onChange: (x) => { partExec[p] = x; refresh(); } })
          }).el;
          rows.push(h('div', { class: 'form-grid split-joint' }, seg('theory', 'Теорію виконує'), seg('empirics', 'Емпіріку виконує')));
          const inc = SP().carveIds(v);
          if (inc.length) rows.push(h('div', { class: 'field-hint' }, `${inc.map((x) => DOER_LABEL[x]).join(' і ')} входять у пакет: при спільному виконанні вирізаються з ціни пакета за цінами add-ons і діляться як add-ons (14.6).`));
        }
      }
      if (ids.length) {
        rows.push(h('div', { class: 'split-doers' }, ids.map((id) => {
          const label = `${DOER_LABEL[id]} — ${id === 'revisions' ? 'хто правив' : 'хто зробив'}`;
          return F.field({
            label, control: F.segmented({ value: doerOf(id), options: PEOPLE, label, onChange: (x) => { doers[id] = x; picked[id] = true; refresh(); } }),
            hint: id === 'revisions' ? 'Платні правки — 100% тому, хто правив (14.6).' : '75% тому, хто зробив, 25% іншому (14.6).'
          }).el;
        })));
      }
      if (resp) rows.push(h('div', { class: 'field-hint split-resp' }, 'Залучення респондентів — 50/50 (14.6).'));
      NG.ui.mount(whoBox, rows);
    }

    // ---------- Поділ CRM у полях ----------
    const auto = { '': null, theory: null, empirics: null };
    const typed = { '': false, theory: false, empirics: false };
    if (stored) Object.keys(stored.blocks || {}).forEach((k) => { if (stored.blocks[k]) auto[k] = stored.blocks[k].split; });
    let fresh = { ok: false, why: 'kind' };
    let cur = stored || fresh;
    let changed = !ctx.edit;
    let startSig = null;
    let started = false;
    let busy = false;

    const why = F.input({ name: 'splitWhy', value: (o && o.splitWhy) || '', maxlength: 300, placeholder: 'напр., домовились інакше: Назік допоміг із теорією' });
    const fWhy = F.field({ label: 'Чому поділ інший, ніж порахувала CRM', control: why, required: true, wide: true, hint: 'Партнер отримає сповіщення з цим поясненням (1.5, 14.7).' });
    const warnBox = h('div', { class: 'split-warn-box' });
    const whyBox = h('div', { class: 'split-why' }, warnBox, fWhy.el);
    const noteEl = h('div', { class: 'field-hint split-parts-note' }, 'Повний пакет: CRM ділить кожну частину окремо — поділ теорії й емпірики видно в частинах (14.1). Add-ons і презентація — разом з емпірикою (Е3-8).');

    Object.keys(blocks()).forEach((k) => {
      Object.values(blocks()[k].splitInputs).forEach((inp) => inp.addEventListener('input', () => { typed[k] = true; draw(); }));
    });

    const isEmpty = (x) => SP().KEYS.every((k) => x[k] == null);
    const anyTyped = () => keys().some((k) => typed[k]);
    function manual() {
      if (!cur || !cur.ok) return false;
      return keys().some((k) => {
        const want = SP().splitOf(cur, k);
        if (!want) return false;
        const x = blocks()[k].splitNow();
        if (SP().KEYS.some((q) => x[q] != null && isNaN(x[q]))) return true;
        return !SP().equal(x, want);
      });
    }
    const legacy = () => ctx.edit && !stored && !anyTyped() && !(o && o.splitWhy);
    const needWhy = () => manual() && !legacy();

    /**
     * Поля поділу стерла людина (ручний поділ не затираємо): усі три порожні, а перед тим там був
     * поділ CRM або людина в них уже писала. Перевірка за auto потрібна, бо блок грошей перераховує
     * поділ (refresh → fill) раніше, ніж спрацьовує позначка typed.
     */
    const erased = (k, x) => isEmpty(x) && (typed[k] || !!(auto[k] && SP().KEYS.some((q) => Number(auto[k][q]))));
    function fill(r) {
      keys().forEach((k) => {
        const b = blocks()[k];
        const want = SP().splitOf(r, k);
        const x = b.splitNow();
        if (!want) {
          if (!isEmpty(x) && auto[k] && SP().equal(x, auto[k]) && !typed[k]) b.setSplit(null);
          auto[k] = null;
          return;
        }
        if ((isEmpty(x) && !erased(k, x)) || (auto[k] && SP().equal(x, auto[k]) && !typed[k]) || SP().equal(x, want)) {
          if (!SP().equal(x, want) || isEmpty(x)) b.setSplit(want);
          typed[k] = false;
        }
        auto[k] = want;
      });
    }
    function takeCrm() {
      if (!cur || !cur.ok) return;
      keys().forEach((k) => { const s = SP().splitOf(cur, k); if (s) { blocks()[k].setSplit(s); auto[k] = s; typed[k] = false; } });
      why.value = '';
      draw();
    }

    /** Значення для розрахунку: форма + хто виконує частини й хто зробив add-ons. */
    function vals() {
      const v = Object.assign({}, ctx.values());
      v.partExec = partExecNow();
      v.addonsBy = addonsBy();
      v.calc = ctx.price();
      return v;
    }
    function sig() {
      const v = vals();
      const money = (x) => [x.price, x.discount];
      return JSON.stringify([v.kind, v.clientId, v.broughtBy, v.executor, v.recordDate, v.currency, v.level, v.pkg, v.addons, v.free || null, v.presentation, v.urgency, v.sciType,
        ctx.two() ? [money(W().partOf(v, 'theory')), money(W().partOf(v, 'empirics'))] : money(v), v.partExec, v.addonsBy]);
    }

    function refresh() {
      if (!started || busy) return;
      busy = true;
      try {
        drawWho();
        const s = sig();
        changed = !ctx.edit || s !== startSig;
        const v = vals();
        // Е3-9: «повторне» — з поділу, показаного під час запису, доки клієнт і дата запису ті самі
        const keep = ctx.edit && stored && o && v.clientId === o.clientId && v.recordDate === o.recordDate;
        fresh = SP().calc(v, keep ? { repeat: stored.repeat } : {});
        cur = changed || !stored ? fresh : stored;
        if (changed) fill(fresh);
        draw();
      } finally { busy = false; }
    }
    function start() {
      started = true;
      drawWho();
      startSig = sig();
      refresh();
    }

    const money = (x) => SP().money(x, (cur && cur.cur) || ctx.currency());
    function lines(k) {
      if (!ctx.kind()) return [];
      if (!cur || !cur.ok) { const t = SP().whyText(cur); return t ? [h('div', { class: 'split-calc-why muted' }, t)] : []; }
      const r = cur;
      if (!r.blocks[k]) return [];
      const out = [h('div', { class: 'split-calc-head muted' }, ctx.edit && !changed && stored ? 'CRM поділила під час запису:' : 'CRM поділила:')];
      SP().explain(r, k).forEach((x) => out.push(h('div', { class: 'split-calc-line', dataset: { k: x.k } }, x.text)));
      if (ctx.edit && !changed && stored && fresh.ok && fresh.blocks[k] && !SP().equal(fresh.blocks[k].split, r.blocks[k].split)) {
        out.push(h('div', { class: 'split-calc-note muted' }, `Зараз, за поточними налаштуваннями, CRM поділила б так: ${SP().splitText(fresh.blocks[k].split, fresh.cur)}. Поділ замовлення лишається, доки не зміниш ціну, виконавця, клієнта чи «хто привів» (Е3-9).`));
      }
      return out;
    }
    function draw() {
      Object.keys(blocks()).forEach((k) => NG.ui.mount(blocks()[k].splitCalcEl, keys().includes(k) ? lines(k) : []));
      noteEl.hidden = !ctx.two();
      const man = manual();
      if (man && cur && cur.ok) {
        const crm = keys().map((k) => (SP().splitOf(cur, k) ? (ctx.two() ? (k === 'theory' ? 'теорія — ' : 'емпірика — ') : '') + SP().splitText(SP().splitOf(cur, k), cur.cur) : '')).filter(Boolean).join('; ');
        NG.ui.mount(warnBox, h('div', { class: 'price-calc-warn split-warn' }, NG.icon('alert', { size: 'sm' }),
          h('span', null, `Поділ вписаний вручну — CRM поділила: ${crm}.`), ' ',
          NG.ui.button({ label: 'Взяти поділ CRM', size: 'sm', className: 'btn-split-crm', onClick: takeCrm })));
      } else NG.ui.mount(warnBox);
      fWhy.el.hidden = !needWhy();
    }

    /** Що записати: { splitCalc, splitWhy, partExec, addonsBy }. */
    function read() {
      const copy = (c) => (c && c.ok ? JSON.parse(JSON.stringify(c)) : null);
      const snap = changed ? copy(fresh) : stored || (anyTyped() ? copy(fresh) : null);
      return { splitCalc: snap, splitWhy: needWhy() ? why.value.trim().replace(/\s+/g, ' ') : '', partExec: partExecNow(), addonsBy: addonsBy() };
    }
    function validate(err) {
      fWhy.setError('');
      if (needWhy() && !why.value.trim()) return err(fWhy, 'Напиши, чому поділ інший, ніж порахувала CRM.');
      return true;
    }
    /** Поділ CRM словами (для сповіщення). */
    function crmText() {
      if (!cur || !cur.ok) return '';
      return keys().map((k) => (SP().splitOf(cur, k) ? (ctx.two() ? (k === 'theory' ? 'теорія: ' : 'емпірика: ') : '') + SP().splitText(SP().splitOf(cur, k), cur.cur) : '')).filter(Boolean).join('; ');
    }

    return { el: { who: whoBox, why: whyBox, note: noteEl }, field: fWhy, start, refresh, read, validate, manual, needWhy, crmText, money };
  }

  NG.orderSplit = { controller };
})(window.NG);
