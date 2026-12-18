/* ==========================================================================
   js/pages/order-split.js — поділ доходу в картці замовлення (ТЗ 14, 12.7,
   26.1, 1.5, 14.7; рішення Е3-6, Е3-9, Е3-22…Е3-24): частки Марка, Назіка й
   каси (у повних пакетах — кожної частини), як CRM поділила (знімок splitCalc,
   js/price/split.js), поділ вручну з поясненням, хто виконує частини й хто
   зробив add-ons.
   Етап 3, крок 4 (новий файл).
   Етап 5, крок 2а: гугл-опитувальник під ключ — поки відсотків поділу послуги в
   базі немає, у рядку «Поділ» — де їх узяти (стартовий вміст або «Поділ»).
   Оновлено: 17.12.2026 · Етап 5, крок 2а
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const O = () => NG.orders;
  const W = () => NG.work;
  const SP = () => NG.split;

  const NAMES = { marko: 'Марко', nazik: 'Назік' };

  /** Частки замовлення чи частини: елемент або null (ще не поділено). */
  function value(o, part) {
    const x = part ? W().partOf(o, part) : o;
    if (!O().hasSplit(x)) return null;
    const cur = o.currency;
    const pay = O().toPay(o, part);
    const sum = O().splitSum(x);
    return h('span', null,
      h('span', { class: 'split-line' }, ['marko', 'nazik', 'cash'].map((k) => h('span', { class: 'split-part', dataset: { who: k } }, k === 'cash' ? 'Каса' : NAMES[k], ' ',
        h('span', { class: 'mono' }, x.split[k] == null ? '—' : SP().money(x.split[k], cur))))),
      pay != null && sum !== pay ? h('div', { class: 'warn-line' }, `Разом ${U.money(sum, cur)} — не збігається з «До сплати».`) : null);
  }
  /** Чи стоїть у замовленні (частині) саме той поділ, який порахувала CRM. */
  function isCrm(o, part) {
    const r = o.splitCalc;
    if (!r || !r.ok || !r.blocks || !r.blocks[part || '']) return false;
    const x = part ? W().partOf(o, part) : o;
    return SP().equal(x.split, r.blocks[part || ''].split);
  }
  /** Рядки «як поділено» (з поділу CRM). */
  function how(o, part) {
    const r = o.splitCalc;
    if (!r || !r.ok) return null;
    const ls = SP().explain(r, part || '');
    if (!ls.length) return null;
    return h('div', { class: 'split-calc split-calc-card' },
      isCrm(o, part) ? null : h('div', { class: 'split-calc-head muted' }, 'CRM поділила б так (поділ — вручну):'),
      ls.map((x) => h('div', { class: 'split-calc-line', dataset: { k: x.k } }, x.text)));
  }
  /** Рядки для блоку «Гроші»: kv — функція картки. */
  function rows(o, part, kv) {
    const v = value(o, part);
    const empty = o.kind === 'survey' && !SP().surveyReady() ? SP().whyText({ ok: false, why: 'survey' })
      : SP().ready() || (o.kind === 'survey' && SP().surveyReady()) ? 'ще не поділено — CRM поділить, коли буде ціна' : 'ще не вказано (CRM поділить після завантаження стартового вмісту)';
    const out = [kv('Поділ', v, empty)];
    const hw = how(o, part);
    if (hw) out.push(kv('Як поділено', hw));
    return out;
  }
  /** Поділ вручну з поясненням (на все замовлення). */
  function manual(o, kv) {
    if (!o.splitWhy) return null;
    const r = o.splitCalc && o.splitCalc.ok ? o.splitCalc : null;
    const crm = r ? Object.keys(r.blocks || {}).filter((k) => r.blocks[k]).map((k) => (k ? (k === 'theory' ? 'теорія — ' : 'емпірика — ') : '') + SP().splitText(r.blocks[k].split, r.cur)).join('; ') : '';
    return kv('Поділ вручну', h('span', { class: 'split-manual' }, crm ? `CRM поділила: ${crm}. ` : '', h('span', { class: 'muted' }, 'Чому інший: '), o.splitWhy));
  }
  /** Хто виконує частини (спільне виконання чи передача, Е3-6) — для «Хто й коли». */
  function execText(o) {
    const j = o.partExec;
    if (!j || !j.theory || !j.empirics || j.theory === j.empirics) return null;
    return `теорія — ${NAMES[j.theory]}, емпірика — ${NAMES[j.empirics]}`;
  }
  /** Хто зробив add-ons, якщо не виконавець: «презентація — Назік». */
  function doersText(o) {
    const by = o.addonsBy || {};
    const names = { questionnaire: 'гугл-опитувальник', extraSend: 'позапланове надсилання частин', revisions: 'правки керівника', presentation: 'презентація' };
    const list = Object.keys(by).filter((k) => by[k] && by[k] !== o.executor).map((k) => `${names[k] || k} — ${NAMES[by[k]] || by[k]}`);
    return list.length ? list.join(', ') : null;
  }

  NG.splitUi = { value, how, rows, manual, isCrm, execText, doersText };
})(window.NG);
