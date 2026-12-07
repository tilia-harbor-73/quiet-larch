/* ==========================================================================
   js/orders/urgent.js — попередження перед терміновим замовленням (ТЗ 8.8,
   13.14; рішення Е3-14).
   • Термінове — курсова чи диплом, де строк будь-якої частини «за 2 тижні»,
     або запис в екстрений чи дуже екстрений період (теорія повних пакетів).
   • Перед збереженням CRM показує, скільки робіт уже треба здати в ці самі
     2 тижні (від початку строку до дедлайну цієї частини): «На ці 2 тижні вже
     треба здати N робіт: Марко x, Назік y». Рахуються дедлайни замовлень і
     теорії повних пакетів, які ще не здано (статуси від «нове» до «правки»),
     будь-якого типу.
   • «Беремо» — зберегти; «Відмовитися» — назад у форму: обрати довший строк
     або зберегти запит як «не відбулось» (askFail).
   Етап 3, крок 3 (новий файл).
   Оновлено: 07.12.2026 · Етап 3, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const F = NG.form;
  const W = () => NG.work;
  const O = () => NG.orders;
  const PD = () => NG.period;

  const PART_NAMES = { '': 'Робота', theory: 'Теорія', empirics: 'Емпірика' };

  /**
   * Термінові частини замовлення (чи значень форми) v: [{ part, from, to, why }].
   * why — 'weeks2' (строк «за 2 тижні») | 'extreme' | 'very' (період запису).
   */
  function windows(v, opts) {
    if (!v || v.kind !== 'course' || !v.level || !v.pkg) return [];
    if (v.status && !O().TO_SUBMIT.includes(v.status)) return [];
    const two = W().twoPart(v.level, v.pkg);
    const inf = PD().ready() ? PD().info(v, opts || {}) : null;
    const hotRec = !!(inf && inf.period && PD().HOT.includes(inf.period.id));
    const st = v.stages || {};
    const m = PD().markups();
    const days = m && m.extremeDays ? Number(m.extremeDays) : 14;
    const out = [];
    (two ? ['theory', 'empirics'] : ['']).forEach((part) => {
      if (part === 'theory' && (st.theory || {}).done) return;
      const term = part ? ((v.parts || {})[part] || {}).term : v.term;
      const hot = hotRec && part !== 'empirics';
      if (term !== 'weeks2' && !hot) return;
      const from = PD().termStart(v, part).day;
      const dl = part === 'theory' ? (st.theory || {}).deadline : v.deadline;
      out.push({ part, from, to: dl && dl >= from ? dl : U.addDays(from, days), why: hot ? inf.period.id : 'weeks2' });
    });
    return out;
  }
  /** Ключ — щоб не питати вдруге, якщо термінове вже прийняли з тими самими датами. */
  const key = (ws) => (ws || []).map((w) => `${w.part}:${w.to}`).join('|');

  /** Роботи, які вже треба здати з from по to (крім замовлення exceptId): { n, marko, nazik, items }. */
  function load(from, to, exceptId) {
    const items = [];
    NG.store.list('orders').forEach((o) => {
      if (o.id === exceptId || !O().TO_SUBMIT.includes(o.status)) return;
      const two = W().isTwoPart(o);
      if (two && !W().partDone(o, 'theory')) {
        const d = W().partDeadline(o, 'theory');
        if (d && d >= from && d <= to) items.push({ order: o, part: 'theory', date: d });
      }
      if (o.deadline && o.deadline >= from && o.deadline <= to) items.push({ order: o, part: two ? 'empirics' : '', date: o.deadline });
    });
    items.sort((a, b) => a.date.localeCompare(b.date));
    const by = (p) => items.filter((x) => x.order.executor === p).length;
    return { n: items.length, marko: by('marko'), nazik: by('nazik'), items };
  }

  /** «На ці 2 тижні вже треба здати N робіт: Марко x, Назік y.» */
  function text(l) {
    if (!l.n) return 'На ці 2 тижні інших робіт до здачі ще немає.';
    return `На ці 2 тижні вже треба здати ${l.n} ${U.plural(l.n, ['роботу', 'роботи', 'робіт'])}: Марко ${l.marko}, Назік ${l.nazik}.`;
  }
  const whyText = (w) => (w.why === 'weeks2' ? 'строк за 2 тижні' : w.why === 'very' ? 'дуже екстрений запис' : 'екстрений запис');

  /** Вікно «Термінове замовлення»: «Беремо» → true, «Відмовитися» (чи закрити) → false. */
  function ask(ws, exceptId) {
    return new Promise((resolve) => {
      let answer = false;
      const blocks = ws.map((w) => {
        const l = load(w.from, w.to, exceptId);
        return h('div', { class: 'urgent-win', dataset: { part: w.part || 'all' } },
          h('div', { class: 'urgent-head' }, h('b', null, PART_NAMES[w.part]), ` — ${whyText(w)}: ${U.dateShort(w.from)} – ${U.dateShort(w.to)}`),
          h('p', { class: 'urgent-load' }, text(l)),
          l.n ? h('ul', { class: 'urgent-list' }, l.items.slice(0, 8).map((x) => h('li', null,
            h('span', { class: 'mono' }, U.dateShort(x.date)), ' ',
            NG.dict.people[x.order.executor] ? NG.ui.avatar(x.order.executor, { size: 'sm' }) : null, ' ',
            h('span', null, O().title(x.order) + (x.part ? ` (${PART_NAMES[x.part].toLowerCase()})` : ''))))) : null,
          l.n > 8 ? h('div', { class: 'muted' }, `і ще ${l.n - 8}`) : null);
      });
      const yes = NG.ui.button({ label: 'Беремо', variant: 'primary', className: 'btn-urgent-yes', onClick: () => { answer = true; m.close(); } });
      const m = NG.ui.modal({
        title: 'Термінове замовлення', className: 'modal-urgent',
        text: 'Перед тим як прийняти (8.8, 13.14): від термінового замовлення можна відмовитися.',
        body: h('div', { class: 'urgent-body' }, blocks),
        footer: [NG.ui.button({ label: 'Відмовитися', className: 'btn-urgent-no', onClick: () => m.close() }), yes],
        onClose: () => resolve(answer)
      });
      yes.focus();
    });
  }

  /** Чому запит не відбувся (8.7): { value, note } або null. */
  function askFail() {
    return new Promise((resolve) => {
      let result = null;
      const seg = F.segmented({ value: '', options: O().FAIL_REASONS, label: 'Чому' });
      const fSeg = F.field({ label: 'Чому', control: seg, required: true });
      const ta = F.textarea({ rows: 2, maxlength: 500, name: 'failNote' });
      const fNote = F.field({ label: 'Пояснення', control: ta });
      const ok = NG.ui.button({
        label: 'Зберегти як «не відбулось»', variant: 'primary', className: 'btn-fail-save', onClick: () => {
          if (!seg.value) { fSeg.setError('Обери варіант.'); return; }
          if (seg.value === 'other' && !ta.value.trim()) { fNote.setError('Напиши причину.'); return; }
          result = { value: seg.value, note: ta.value.trim() };
          m.close();
        }
      });
      const m = NG.ui.modal({
        title: 'Запит не відбувся?', text: 'Запит збережеться в «Не відбулись» — до нього можна буде повернутися.',
        body: h('div', { class: 'form' }, fSeg.el, fNote.el),
        footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), ok],
        onClose: () => resolve(result)
      });
    });
  }

  NG.urgent = { windows, key, load, text, ask, askFail };
})(window.NG);
