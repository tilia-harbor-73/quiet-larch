/* ==========================================================================
   js/pages/order-work.js — у картці замовлення блоки під тип (ТЗ 8.3–8.5):
   • «Робота»: курсова — рівень і пакет, тема, методики, керівник, строк,
     add-ons з «входить у пакет» (12.4а); наукова — тип, терміновість,
     дисципліна, викладач, тема чи варіант, обсяг, вимоги, що на виході;
     оцінка (8.2);
   • «Етапи» (8.3, П3): дедлайни й «виконано» одним кліком (хто й коли);
     «здача» — дедлайн і статус «здано» замовлення; у повних пакетах етап
     «теорія» — це частина «теорія» (рішення К4-3);
   • «Респонденти» (8.3): ціль, +1 / +5, ручне введення, «34/60», дедлайн
     збору (= дедлайн етапу «збір даних»), потрібний темп, де поширювали.
     Серія натискань — одним записом в історії змін.
   Етап 3, крок 2: у «Хто й коли» — період запису (13.2, 13.2а; повні пакети —
   за теорією) і рядок про ранній тариф; особистим клієнтам — «без націнок» (Е3-18).
   Етап 3, крок 3: у «Робота» — кнопка «Змінити строк» посеред роботи (13.13,
   js/pages/order-term.js); строк, якщо теорію рахували за попереднім.
   Етап 4, крок 3: у «Add-ons» — позначка «безкоштовно — ранній запис» (поле free, 11.5).
   Етап 4, крок 4: і « · безкоштовно — золотий клієнт / за семестр / купон» (11.3, 11.4),
   зокрема біля презентації.
   Етап 5, крок 2а: гугл-опитувальник під ключ — блок «Опитувальник»: «Тема роботи
   клієнта», «Гіпотези» (з перенесенням рядків), «Методики», «Дедлайн»,
   «Гугл-опитувальник: Відкрити форму»; оцінки немає.
   Етап 5, крок 3 (19.1): у «Робота» й «Опитувальник» методика, для якої є картка
   в Базі знань (не в кошику), — посилання на картку; без картки — звичайна мітка.
   Оновлено: 18.12.2026 · Етап 5, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const F = NG.form;
  const O = () => NG.orders;
  const W = () => NG.work;

  function section(title, body, opts) {
    const o = opts || {};
    return h('section', { class: 'csec' + (o.className ? ' ' + o.className : '') },
      h('h2', { class: 'csec-title' }, title, o.note ? h('span', { class: 'csec-note' }, o.note) : null, o.action || null),
      body);
  }
  function kv(label, value, empty) {
    return h('div', { class: 'kv' }, h('div', { class: 'kv-k' }, label), h('div', { class: 'kv-v' + (value ? '' : ' muted') }, value || empty || '—'));
  }
  const link = (url, text) => (url ? h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, text) : null);

  // ---------- «Робота» ----------
  function grade(o) {
    const pct = O().gradePct(o);
    return kv('Оцінка', o.grade ? h('span', null, h('span', { class: 'mono' }, `${U.num(o.grade.got)} з ${U.num(o.grade.max)}`), pct != null ? h('span', { class: 'muted' }, ` · ${U.num(pct, 1)}%`) : null) : null, 'ще немає');
  }

  function addonsList(o) {
    const inc = W().included(o.level, o.pkg);
    const on = W().ADDONS.filter((a) => W().hasAddon(o, a.id));
    if (!on.length) return null;
    const free = o.free || {};
    const FREE_WHY = { early: 'ранній запис', gold: 'золотий клієнт', semester: 'за семестр', coupon: 'купон' };
    return h('div', { class: 'addon-view' }, on.map((a) => h('span', { class: 'addon-chip' + (inc.includes(a.id) ? ' is-included' : '') + (!inc.includes(a.id) && free[a.id] ? ' is-free' : ''), dataset: { addon: a.id } },
      a.label, inc.includes(a.id) ? h('span', { class: 'addon-inc' }, ' · входить у пакет' + (W().includedNote(o.level, a.id) ? ` (${W().includedNote(o.level, a.id)})` : ''))
        : free[a.id] ? h('span', { class: 'addon-inc addon-free' }, ` · безкоштовно — ${FREE_WHY[free[a.id]] || free[a.id]}`) : null)));
  }

  /** Строк змінили посеред роботи, а теорію вже зробили: вона — за попереднім строком (13.13). */
  function mixedNote(o) {
    const c = o.calc;
    if (!c || !c.ok || c.two || !c.shares || c.shares.length !== 2) return null;
    return h('span', { class: 'muted' }, ` · теорія — за попереднім строком «${W().termLabel(o.level, o.pkg, c.shares[0].term)}»`);
  }

  /** Методики замовлення: є картка в Базі знань — мітка-посилання на неї (19.1), немає — звичайна мітка. */
  function methodTags(o) {
    if (!o.methods || !o.methods.length) return null;
    return h('span', { class: 'tag-list' }, o.methods.map((m) => {
      const card = NG.knowledge ? NG.knowledge.methodByName(m) : null;
      return card
        ? h('a', { class: 'tag tag-method', href: '#/knowledge/metodyky?m=' + encodeURIComponent(card.id), title: 'Картка методики в Базі знань', dataset: { method: card.id } }, m)
        : h('span', { class: 'tag' }, m);
    }));
  }

  function courseWork(o) {
    const note = W().pkgNote(o.level, o.pkg);
    const two = W().isTwoPart(o);
    return [
      kv('Рівень і пакет', o.level ? h('span', null, W().workLabel(o), note ? h('span', { class: 'muted' }, ' · ' + note) : null, o.level && !o.pkg ? h('span', { class: 'muted' }, ' · пакет ще не обрано') : null) : null, 'рівень не вказано'),
      kv('Тема', o.topic || null, 'ще немає'),
      kv('Методики', methodTags(o)),
      kv('Науковий керівник', o.supervisor || null),
      two ? null : kv('Строк', o.term ? h('span', null, W().termLabel(o.level, o.pkg, o.term), mixedNote(o)) : null, 'не вказано'),
      kv('Add-ons', addonsList(o), 'немає')
    ];
  }

  function scienceWork(o) {
    const outs = W().OUTPUTS.filter((x) => W().hasOutput(o, x.id)).map((x) => x.label);
    return [
      kv('Тип', o.sciType ? W().workLabel(o) : null, 'не вказано'),
      kv('Терміновість', o.urgency ? h('span', { class: o.urgency === 'normal' ? '' : 'urgent-text' }, W().label(W().URGENCY, o.urgency)) : null),
      kv('Дисципліна', o.discipline || null),
      kv('Викладач', o.teacher || null),
      kv('Тема або варіант', o.topic || null),
      kv('Обсяг', W().volumeText(o.volume) || null),
      kv('Оформлення', o.reqFormat || null),
      kv('Мова', o.reqLang || null),
      kv('Кількість джерел', o.reqSources != null ? String(o.reqSources) : null),
      kv('Файл із завданням', link(o.taskUrl, 'Відкрити файл')),
      kv('Що на виході', outs.length ? outs.join(', ') + (o.presentation ? ' (презентація — add-on)' : '') : null)
    ];
  }

  /** Гугл-опитувальник під ключ (крок 2а): тема, гіпотези, методики, дедлайн, форма; без оцінки. */
  function surveyWork(o) {
    const hyp = String(o.hypotheses || '').trim();
    return [
      kv('Тема роботи клієнта', o.topic || null, 'не вказано'),
      kv('Гіпотези', hyp ? h('div', { class: 'survey-hyp' }, hyp) : null, 'не вказано'),
      kv('Методики', methodTags(o), 'не вказано'),
      kv('Дедлайн', NG.ordersUi ? NG.ordersUi.deadlineText(o) : (o.deadline ? U.dateShort(o.deadline) : null), 'не вказано'),
      o.formUrl ? kv('Гугл-опитувальник', h('a', { href: o.formUrl, target: '_blank', rel: 'noopener noreferrer', class: 'form-url-link' }, 'Відкрити форму')) : null
    ];
  }

  function work(o) {
    if (o.kind === 'survey') return section('Опитувальник', h('div', { class: 'kv-list' }, surveyWork(o)), { className: 'csec-survey' });
    const rows = o.kind === 'course' ? courseWork(o) : o.kind === 'science' ? scienceWork(o) : [];
    const action = NG.orderTerm.can(o) ? NG.ui.button({ label: 'Змінити строк', icon: 'clock', size: 'sm', className: 'btn-term-change', onClick: () => NG.orderTerm.open(NG.store.get('orders', o.id) || o) }) : null;
    return section(o.kind === 'science' ? 'Наукова робота' : 'Робота', h('div', { class: 'kv-list' }, rows, grade(o)), { action });
  }

  // ---------- «Етапи» ----------
  function toggleStage(o, s) {
    const me = NG.session.state.person;
    const today = U.today();
    const was = s.done || '';
    const to = was ? '' : today;
    const st = o.stages && typeof o.stages === 'object' ? o.stages : null;
    const changes = st && st[s.id] && typeof st[s.id] === 'object'
      ? { [`stages.${s.id}.done`]: to, [`stages.${s.id}.doneBy`]: to ? me : '' }
      : { [st ? `stages.${s.id}` : 'stages']: st ? { mode: '', deadline: s.deadline || '', done: to, doneBy: to ? me : '' } : { [s.id]: { mode: '', deadline: s.deadline || '', done: to, doneBy: to ? me : '' } } };
    NG.store.update('orders', o.id, changes,
      NG.store.entry('stage', [{ f: `stages.${s.id}.done`, from: was, to }], { stage: s.id }));
  }

  function stages(o) {
    const list = W().stagesOf(o);
    if (!list.length) return null;
    const on = list.filter((s) => s.on);
    const off = list.filter((s) => !s.on);
    const two = W().isTwoPart(o);
    const today = U.today();
    const doneN = on.filter((s) => s.done).length;
    const row = (s) => {
      const late = !s.done && s.deadline && s.deadline < today;
      const doneText = s.done === 'status' ? 'статус «здано»' : s.done ? 'виконано ' + U.dateShort(s.done) : '';
      const btn = s.tied
        ? h('span', { class: 'stage-dot' + (s.done ? ' is-done' : ''), title: 'Виконано, коли замовлення має статус «здано»' }, s.done ? NG.icon('check', { size: 'sm' }) : null)
        : h('button', {
          type: 'button', class: 'stage-dot' + (s.done ? ' is-done' : ''), 'aria-pressed': s.done ? 'true' : 'false',
          'aria-label': (s.done ? 'Зняти «виконано»: ' : 'Позначити виконаним: ') + s.label, title: s.done ? 'Зняти «виконано»' : 'Позначити виконаним сьогодні',
          onClick: () => toggleStage(NG.store.get('orders', o.id) || o, s)
        }, s.done ? NG.icon('check', { size: 'sm' }) : null);
      return h('li', { class: 'stage' + (s.done ? ' is-done' : '') + (late ? ' is-late' : ''), dataset: { stage: s.id } },
        btn,
        h('span', { class: 'stage-name' }, s.label, two && s.id === 'theory' ? h('span', { class: 'muted' }, ' · частина «теорія»') : null),
        h('span', { class: 'stage-dl mono' + (s.deadline ? '' : ' muted') }, s.deadline ? U.dateShort(s.deadline) : 'без дедлайну'),
        h('span', { class: 'stage-done muted' }, doneText, s.done && s.doneBy && NG.dict.people[s.doneBy] ? NG.ui.avatar(s.doneBy, { size: 'sm' }) : null));
    };
    return section('Етапи', h('div', null,
      h('ol', { class: 'stage-list' }, on.map(row)),
      off.length ? h('div', { class: 'stage-offline muted' }, 'Вимкнено: ' + off.map((s) => s.label).join(', ')) : null),
    { note: `${doneN} з ${on.length}`, className: 'csec-stages' });
  }

  // ---------- «Респонденти» ----------
  const pending = new Map(); // id замовлення → { from, to, timer } — серія натискань
  function setGot(o, value) {
    const cur = NG.store.get('orders', o.id) || o;
    const before = W().resp(cur).got;
    const to = Math.max(0, Math.round(value));
    if (to === before) return;
    const r = W().resp(cur);
    // Якщо лічильника ще не було (поле порожнє) — записуємо цілим об’єктом
    const changes = cur.respondents && typeof cur.respondents === 'object' ? { 'respondents.got': to, 'respondents.goal': r.goal } : { respondents: { goal: r.goal, got: to, note: r.note } };
    NG.store.update('orders', o.id, changes, null);
    const p = pending.get(o.id) || { from: before };
    clearTimeout(p.timer);
    p.to = to;
    p.timer = setTimeout(() => {
      pending.delete(o.id);
      if (p.from !== p.to) NG.store.update('orders', o.id, {}, NG.store.entry('respondents', [{ f: 'respondents.got', from: p.from, to: p.to }]));
    }, 2500);
    pending.set(o.id, p);
  }
  /** Записати в історію серію натискань одразу (напр., перед виходом зі сторінки). */
  function flush() {
    pending.forEach((p, id) => {
      clearTimeout(p.timer);
      if (p.from !== p.to) NG.store.update('orders', id, {}, NG.store.entry('respondents', [{ f: 'respondents.got', from: p.from, to: p.to }]));
    });
    pending.clear();
  }

  function askGot(o) {
    const r = W().resp(o);
    const inp = F.input({ name: 'respSet', inputmode: 'numeric', value: String(r.got), class: 'input input-num', 'data-autofocus': '' });
    const f = F.field({ label: 'Зібрано відповідей', control: inp, required: true });
    const save = () => {
      const t = inp.value.trim();
      if (!/^\d+$/.test(t)) { f.setError('Ціле число, напр., 34.'); return; }
      setGot(o, Number(t));
      m.close();
    };
    const m = NG.ui.modal({
      title: 'Скільки респондентів зібрано?', className: 'modal-form modal-narrow',
      body: h('form', { class: 'form', novalidate: true, onSubmit: (e) => { e.preventDefault(); save(); } }, f.el, h('button', { type: 'submit', hidden: true, tabIndex: -1 })),
      footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), NG.ui.button({ label: 'Зберегти', variant: 'primary', onClick: save })]
    });
    inp.focus();
    inp.select();
  }

  function respondents(o) {
    if (!W().showRespondents(o)) return null;
    const r = W().resp(o);
    const p = W().pace(o);
    const pct = Math.min(100, Math.round((r.got / r.goal) * 100));
    let paceText;
    if (r.got >= r.goal) paceText = 'Ціль досягнуто.';
    else if (!p.deadline) paceText = `Ще ${p.left}. Дедлайн збору — дедлайн етапу «збір даних»: ще не вказано.`;
    else if (p.late) paceText = `Дедлайн збору (${U.dateShort(p.deadline)}) минув, бракує ${p.left}.`;
    else paceText = `Ще ${p.left} до ${U.dateShort(p.deadline)} — потрібно ≈ ${p.perDay} на день (${p.days} ${U.plural(p.days, ['день', 'дні', 'днів'])}, разом із сьогодні).`;
    const add = (n) => () => setGot(o, W().resp(NG.store.get('orders', o.id) || o).got + n);
    return section('Респонденти', h('div', { class: 'resp' },
      h('div', { class: 'resp-head' },
        h('span', { class: 'resp-count mono' }, `${r.got}/${r.goal}`),
        h('span', { class: 'resp-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(r.goal), 'aria-valuenow': String(r.got) }, h('span', { class: 'resp-fill', style: `width:${pct}%` })),
        h('span', { class: 'resp-btns' },
          NG.ui.button({ label: '+1', size: 'sm', className: 'resp-plus1', onClick: add(1) }),
          NG.ui.button({ label: '+5', size: 'sm', className: 'resp-plus5', onClick: add(5) }),
          NG.ui.button({ label: 'Вказати…', size: 'sm', onClick: () => askGot(NG.store.get('orders', o.id) || o) }))),
      h('div', { class: 'resp-pace' }, paceText),
      r.note ? h('div', { class: 'resp-note muted' }, 'Де поширювали: ', r.note) : null),
    { note: (W().included(o.level, o.pkg).includes('respondents') ? 'входить у пакет' : 'add-on') + ' · ціль і нотатка — у «Редагувати»', className: 'csec-resp' });
  }

  /** Рядки для бічного блоку «Хто й коли»: «Здача до», «Тема й методичка отримані». */
  function sideDates(o) {
    if (o.kind !== 'course') return [];
    const two = W().isTwoPart(o);
    return [
      kv('Здача до', o.dueBy ? h('span', null, W().dueLabel(o.dueBy), two ? h('span', { class: 'muted' }, ` (теорія); уся робота — до ${W().dueLabel(W().dueFinal(o))}`) : null) : null, 'не вказано'),
      kv('Тема й методичка', o.materialsAt ? 'отримані ' + U.dateShort(o.materialsAt) : null, 'ще не отримані'),
      periodRow(o)
    ];
  }
  /** Період запису (13.2) і ранній тариф (13.2а) — js/price/period.js. */
  function periodRow(o) {
    const inf = NG.period.info(o);
    const d = NG.period.describe(inf);
    if (!d) return null;
    return h('div', { class: 'kv kv-period', dataset: { period: d.pid || (inf.personal ? 'personal' : 'none') } },
      h('div', { class: 'kv-k' }, W().isTwoPart(o) ? 'Період запису (теорія)' : 'Період запису'),
      h('div', { class: 'kv-v' + (d.pid ? '' : ' muted') },
        h('span', { class: 'period-v' }, d.pid ? NG.priceUi.dot(d.pid) : null, d.text),
        d.note ? h('div', { class: 'period-note muted' }, d.note) : null,
        inf.line ? h('div', { class: 'period-line' + (inf.early.state === 'expired' ? ' is-off' : ''), dataset: { early: inf.early.state } }, U.cap(inf.line) + '.') : null));
  }

  NG.orderWork = { work, stages, respondents, sideDates, flush, setGot };
})(window.NG);
