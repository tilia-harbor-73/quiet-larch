/* ==========================================================================
   js/orders/problem-terms.js — нове замовлення проблемного клієнта (ТЗ 11.3,
   11.8, 16.9, 16.10, 1.5; рішення Е4-10 і «Вирішив будівник» є кроку 3
   етапу 4).
   • У формі нового замовлення клієнта з позначкою «проблемний» (не особистого
     клієнта Марка, 1.9) — блок «Клієнт проблемний (…). Нове замовлення — лише
     за передоплатою або за згодою обох (11.8).» з вибором «За передоплатою —
     $80 (50%, 16.9)» / «За згодою обох» і галочкою «[партнер] погодився»
     (обов’язкова для «За згодою обох»). Без вибору нове замовлення не
     зберігається.
   • У редагуванні до початку роботи (статуси «нове», «погоджено») вибір можна
     змінити. Якщо вибору ще не було (клієнт став проблемним пізніше) — стоїть
     «За передоплатою»; доки його не чіпали, у замовлення нічого не пишеться
     (і так — за передоплатою). Посеред роботи блоку немає, вибір лишається.
   • Клієнт у замовленні вже не проблемний або особистий — вибір при
     збереженні прибирається.
   • «За згодою обох» — передоплата не потрібна (js/money/order.js, prepay):
     рядка «Передоплата» в картці немає, якщо передоплату ще не записали.
   • Не обрано, чому клієнт проблемний, — суму передоплати CRM не рахує й
     просить обрати причину в картці клієнта (Е3-13).
   • Картка — рядок «Проблемний клієнт» (cardRow); історія — поле problemTerms
     (js/orders/form-hist.js); партнерові — сповіщення (тип problem-order).
   Дані замовлення: problemTerms — { mode: 'prepay' | 'agreed', by, at } або null.
   Етап 4, крок 3 (новий файл).
   Етап 5, крок 2а: гугл-опитувальник під ключ — передоплати й «за згодою обох»
   немає (зміна до ТЗ від 17.12.2026, 16.9, 11.8): блоку у формі немає,
   замовлення зберігається без вибору, problemTerms — null.
   Оновлено: 17.12.2026 · Етап 5, крок 2а
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const F = NG.form;
  const U = NG.utils;
  const O = () => NG.orders;
  const PM = () => NG.payments;

  const BEFORE_WORK = ['new', 'agreed'];
  const me = () => NG.session.state.person;
  const pname = (id) => (NG.dict.people[id] || {}).name || '';
  const partnerOf = (id) => (NG.dict.people[id] || {}).partner || '';

  /** Правило 11.8 стосується клієнта: позначка «проблемний», не особистий клієнт Марка (1.9). */
  const applies = (c) => !!(c && !c.deletedAt && c.problem && !c.personal);

  /** Чому клієнт проблемний — словами: причина для передоплати (16.9) або, якщо її не обрали, текст причини. */
  function whyText(c) {
    if (!c || !c.problem) return '';
    const k = (PM().PREPAY_WHY.find((x) => x.id === c.problem.kind) || {}).label;
    return k || c.problem.reason || '';
  }

  /** Передоплата за 16.9 для замовлення (або значень форми) — без урахування вибору «за згодою обох». */
  function prepayOf(o) {
    return PM().prepay(Object.assign({}, o, { problemTerms: null, status: o.status || 'new', payments: o.payments || [] }));
  }
  /** «$80 (50%, 16.9)» або '' (CRM суму ще не рахує). */
  function sumText(pp) {
    return pp && !pp.unknown && pp.amount != null ? `${U.money(pp.amount, pp.cur)} (${pp.pct}%, 16.9)` : '';
  }
  /** Чому суми передоплати ще немає. */
  function noSumText(pp) {
    if (!pp) return '';
    if (pp.unknown) return 'Суму передоплати CRM порахує, коли в картці клієнта оберуть, чому він проблемний: затримки чи конфлікт / не оплатив попередню роботу (16.9, Е3-13).';
    if (pp.amount == null) return pp.noPrice ? 'Суму передоплати CRM порахує, коли буде ціна.' : 'Суму передоплати CRM порахує, коли в ній буде стартовий вміст.';
    return '';
  }

  /** Вибір словами — для історії (1.5). */
  function histText(v) {
    if (!v || !v.mode) return '';
    return v.mode === 'agreed' ? `за згодою обох (${pname(partnerOf(v.by))} погодився)` : 'за передоплатою';
  }

  // ---------- Форма замовлення ----------
  /**
   * ctx: { edit, o (наявне замовлення), client() (картка клієнта), values() (значення форми для передоплати:
   * kind, level, pkg, clientId, currency, price, discount або parts) }.
   * → { el, fields, refresh(), read(), validate(err), visible() }
   */
  function controller(ctx) {
    const o = ctx.o || null;
    const stored = o && o.problemTerms && o.problemTerms.mode ? o.problemTerms : null;
    const open = () => !ctx.edit || BEFORE_WORK.includes(o.status);
    const survey = () => { const v = ctx.values ? ctx.values() : null; return !!(v && v.kind === 'survey'); };
    const visible = () => applies(ctx.client()) && open() && !survey();
    let touched = false;

    const opts = [{ id: 'prepay', label: 'За передоплатою' }, { id: 'agreed', label: 'За згодою обох' }];
    const seg = F.segmented({
      value: stored ? stored.mode : ctx.edit ? 'prepay' : '', options: opts, label: 'Умови нового замовлення',
      onChange: () => { touched = true; agree.input.checked = false; fAgree.setError(''); draw(); }
    });
    const fMode = F.field({ label: 'Умови нового замовлення', control: seg, required: true, wide: true });
    const sumNote = h('div', { class: 'field-hint problem-terms-sum' });
    fMode.el.insertBefore(sumNote, fMode.el.querySelector('.field-error'));
    const agree = F.checkbox({ name: 'problemAgreed', label: '' });
    const fAgree = F.field({ control: agree, wide: true, className: 'problem-terms-agree' });
    agree.input.addEventListener('change', () => fAgree.setError(''));
    const kept = h('div', { class: 'field field-wide problem-terms-kept muted', hidden: true });
    const note = h('div', { class: 'callout callout-error problem-terms-note' });
    const el = h('fieldset', { class: 'form-sec problem-terms', hidden: true },
      h('legend', { class: 'form-legend' }, 'Проблемний клієнт'),
      note, h('div', { class: 'form-grid' }, fMode.el, fAgree.el, kept));

    /** Обраний «за згодою обох» лишається таким, як записано (не перевибирали). */
    const keepAgreed = () => !!(stored && stored.mode === 'agreed' && seg.value === 'agreed' && !touched);
    /** Хто має погодитися: партнер того, хто обирає зараз. */
    const who = () => pname(partnerOf(me()));

    function draw() {
      const c = ctx.client();
      el.hidden = !visible();
      if (el.hidden) return;
      NG.ui.mount(note, NG.icon('alert', { size: 'sm' }),
        h('span', null, `Клієнт проблемний (${whyText(c)}). Нове замовлення — лише за передоплатою або за згодою обох (11.8).`));
      const pp = prepayOf(ctx.values());
      const label = 'За передоплатою' + (sumText(pp) ? ' — ' + sumText(pp) : '');
      if (opts[0].label !== label) { opts[0].label = label; seg.value = seg.value; } // перемалювати варіанти
      sumNote.textContent = noSumText(pp) || (pp && pp.byParts ? 'Кожну наступну частину клієнт отримує після оплати попередньої (16.9).' : '');
      sumNote.hidden = !sumNote.textContent;
      const agreed = seg.value === 'agreed';
      kept.hidden = !keepAgreed();
      if (keepAgreed()) kept.textContent = `${pname(partnerOf(stored.by))} погодився (${pname(stored.by)}, ${U.dateShort(U.kyivDay(stored.at))}).`;
      fAgree.el.hidden = !agreed || keepAgreed();
      const txt = agree.querySelector('.check-text > span');
      if (txt) txt.textContent = `${who()} погодився`;
    }
    const refresh = draw;

    /** Що записати: { problemTerms }. */
    function read() {
      if (!applies(ctx.client()) || survey()) return { problemTerms: null }; // клієнт уже не проблемний або особистий, гугл-опитувальник — вибір прибираємо
      if (!open()) return { problemTerms: stored || null };     // посеред роботи вибір не змінюється
      const mode = seg.value;
      if (!mode) return { problemTerms: null };
      if (stored && mode === stored.mode && (mode !== 'agreed' || keepAgreed())) return { problemTerms: stored };
      if (ctx.edit && !stored && mode === 'prepay' && !touched) return { problemTerms: null }; // і так — за передоплатою
      return { problemTerms: { mode, by: me(), at: new Date().toISOString() } };
    }
    function validate(err) {
      fMode.setError('');
      fAgree.setError('');
      if (!visible()) return true;
      if (!seg.value) return err(fMode, 'Обери: за передоплатою чи за згодою обох (11.8).');
      if (seg.value === 'agreed' && !keepAgreed() && !agree.input.checked) return err(fAgree, `Познач, що ${who()} погодився, — або обери «За передоплатою».`);
      return true;
    }

    return { el, fields: [fMode, fAgree], refresh, read, validate, visible };
  }

  // ---------- Сповіщення партнерові (Е4-10, 1.5) ----------
  /**
   * Новий вибір у замовленні o (уже записаному): prev — вибір до зміни (null) або undefined для
   * нового замовлення. Той самий вибір, що й був, або вибір прибрали — без сповіщення.
   */
  function notify(o, prev) {
    const t = o && o.problemTerms;
    if (!t || !t.mode || (prev && prev.mode === t.mode)) return;
    const p = NG.dict.people[me()];
    if (!p) return;
    const pp = t.mode === 'prepay' ? prepayOf(o) : null;
    const what = t.mode === 'agreed' ? 'за згодою обох (без передоплати)' : 'за передоплатою' + (sumText(pp) ? ' ' + U.money(pp.amount, pp.cur) : '');
    const c = O().clientOf(o);
    NG.notify.send(p.partner, {
      type: 'problem-order', orderId: o.id,
      title: `${p.name} ${prev === undefined ? 'оформив замовлення' : 'змінив умови замовлення'} проблемного клієнта: ${what}`,
      text: `${O().title(o)}. Клієнт проблемний (${whyText(c)}). ` +
        (t.mode === 'agreed' ? `${pname(partnerOf(t.by))} погодився (11.8).` : `Передоплата — ${sumText(pp) || 'CRM порахує пізніше'}.`)
    });
  }

  // ---------- Картка замовлення ----------
  /** Рядок «Проблемний клієнт: за згодою обох — без передоплати (Марко, 12.12.2026; Назік погодився)». */
  function cardRow(o, kv) {
    const t = o.problemTerms;
    if (!t || !t.mode || o.status === 'cancelled' || o.status === 'failed' || o.kind === 'survey') return null;
    if (!applies(O().clientOf(o))) return null;
    const by = `${pname(t.by)}, ${U.dateShort(U.kyivDay(t.at))}`;
    const text = t.mode === 'agreed' ? `за згодою обох — без передоплати (${by}; ${pname(partnerOf(t.by))} погодився)` : `за передоплатою (${by})`;
    return kv('Проблемний клієнт', h('span', { class: 'problem-terms-line', dataset: { mode: t.mode } }, text));
  }

  NG.problemTerms = { applies, whyText, prepayOf, histText, controller, notify, cardRow };
})(window.NG);
