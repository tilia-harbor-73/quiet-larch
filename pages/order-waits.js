/* ==========================================================================
   js/pages/order-waits.js — у картці замовлення блок «Чекаємо від клієнта»
   (ТЗ 4.5, рішення Е2-1): що чекаємо (таблицю з результатами, план-графік),
   з якого дня й скільки днів уже, до якої дати це треба отримати, кнопка
   «Отримано» (сьогоднішня дата; виправити — у «Змінити»).
   Очікування таблиці, коли в замовленні є етап «чекаємо таблицю від
   клієнта», прив’язане до етапу: «отримати до» — його дедлайн, «Отримано» —
   етап виконано. Дані й записи — js/orders/waits.js.
   Лише для курсових і дипломів: таблиця й план-графік бувають лише там.
   Оновлено: 05.12.2026 · Етап 2, крок 2
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const F = NG.form;
  const WT = () => NG.waits;
  const days = (n) => `${n} ${U.plural(n, ['день', 'дні', 'днів'])}`;

  // ---------- Вікно «Чекаємо від клієнта» ----------
  /** open(o) — нове очікування; open(o, view) — змінити. */
  function open(oIn, v) {
    const o = NG.store.get('orders', oIn.id) || oIn;
    const editing = !!v;
    const st = WT().stageOf(o);
    const firstWhat = editing ? v.what : (WT().canTie(o, 'table') ? 'table' : '');
    const what = F.segmented({ value: firstWhat, options: WT().WHAT, label: 'Що чекаємо', onChange: hint });
    const since = F.input({ type: 'date', name: 'waitSince', value: editing ? v.since : U.today() });
    const due = F.input({ type: 'date', name: 'waitDue', value: editing ? v.due : '' });
    const got = editing && v.gotAt ? F.input({ type: 'date', name: 'waitGot', value: v.gotAt }) : null;
    const fWhat = F.field({ label: 'Що чекаємо', control: what, required: true });
    const fSince = F.field({ label: 'Чекаємо з', control: since, required: true });
    const hintBox = h('div', { class: 'field-hint wait-due-hint' });
    const fDue = F.field({ label: 'Отримати до', control: due, required: true });
    fDue.el.appendChild(hintBox);
    const fGot = got ? F.field({ label: 'Отримано', control: got, required: true }) : null;

    /** Таблиця й етап «чекаємо таблицю»: підставити його дедлайн і сказати, що дата спільна. */
    function hint() {
      const tie = editing ? (v.tied && what.value === 'table') : WT().canTie(o, what.value);
      if (tie && !editing && !due.value && st.deadline) due.value = st.deadline;
      hintBox.textContent = tie ? 'Це й дедлайн етапу «чекаємо таблицю від клієнта»; «Отримано» позначить етап виконаним.' : '';
      hintBox.hidden = !tie;
    }
    hint();

    const save = () => {
      [fWhat, fSince, fDue, fGot].forEach((f) => f && f.setError(''));
      if (!what.value) { fWhat.setError('Обери, що чекаємо.'); return; }
      if (!since.value) { fSince.setError('Вкажи, з якого дня чекаємо.'); return; }
      if (!due.value) { fDue.setError('Вкажи, до якої дати це треба отримати.'); return; }
      if (due.value < since.value) { fDue.setError('«Отримати до» — не раніше, ніж «Чекаємо з».'); return; }
      if (got && !got.value) { fGot.setError('Вкажи дату або зніми «Отримано» в картці.'); return; }
      if (got && got.value < since.value) { fGot.setError('Отримати раніше, ніж почали чекати, не вийде — перевір дату.'); return; }
      if (editing) WT().edit(o, v.id, { what: what.value, since: since.value, due: due.value, gotAt: got ? got.value : null });
      else WT().add(o, { what: what.value, since: since.value, due: due.value });
      m.close();
      NG.ui.toast(editing ? 'Збережено.' : 'Записано: чекаємо від клієнта.');
    };
    const m = NG.ui.modal({
      title: editing ? 'Змінити «чекаємо від клієнта»' : 'Чекаємо від клієнта', className: 'modal-form modal-narrow modal-wait',
      text: editing ? null : 'Що клієнт має надіслати, з якого дня чекаємо і до якої дати це треба отримати.',
      body: h('form', { class: 'form', novalidate: true, onSubmit: (e) => { e.preventDefault(); save(); } },
        fWhat.el, h('div', { class: 'form-grid' }, fSince.el, fDue.el, fGot ? fGot.el : null),
        h('button', { type: 'submit', hidden: true, tabIndex: -1 })),
      footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), NG.ui.button({ label: editing ? 'Зберегти' : 'Записати', variant: 'primary', onClick: save })]
    });
  }

  async function removeWait(o, v) {
    const ok = await NG.ui.confirm({
      title: 'Прибрати «чекаємо від клієнта»?', danger: true, confirmText: 'Прибрати',
      text: `${U.cap(v.label)}: з ${U.dateShort(v.since)} до ${U.dateShort(v.due)}. Запис про це лишиться в історії змін.` + (v.tied ? ' Етап «чекаємо таблицю від клієнта» не зміниться.' : '')
    });
    if (ok) WT().remove(o, v.id);
  }

  // ---------- Блок у картці ----------
  function row(o, v) {
    const today = U.today();
    const cur = () => NG.store.get('orders', o.id) || o;
    const dueText = v.gotAt ? 'до ' + U.dateShort(v.due)
      : v.late ? `до ${U.dateShort(v.due)} · прострочено на ${days(v.lateDays)}`
        : v.due === today ? 'до сьогодні' : 'до ' + U.dateShort(v.due);
    const state = v.gotAt
      ? h('span', { class: 'wait-got' + (v.gotLate ? ' is-late' : '') },
        NG.icon('check', { size: 'sm' }), 'отримано ' + U.dateShort(v.gotAt),
        v.gotBy && NG.dict.people[v.gotBy] ? NG.ui.avatar(v.gotBy, { size: 'sm' }) : null,
        h('button', { type: 'button', class: 'tag-x wait-ungot', title: 'Зняти «Отримано»', 'aria-label': 'Зняти «Отримано»', onClick: () => WT().setGot(cur(), v.id, false) }, NG.icon('undo', { size: 'sm' })))
      : NG.ui.button({ label: 'Отримано', icon: 'check', size: 'sm', className: 'wait-got-btn', onClick: () => WT().setGot(cur(), v.id, true) });
    return h('li', { class: 'wait-row' + (v.gotAt ? ' is-got' : '') + (v.late ? ' is-late' : ''), dataset: { id: v.id, what: v.what } },
      h('div', { class: 'wait-main' },
        h('span', { class: 'wait-what' }, U.cap(v.label), v.tied ? h('span', { class: 'muted wait-tied' }, ' · етап «чекаємо таблицю»') : null),
        h('span', { class: 'wait-dates' },
          h('span', { class: 'wait-since' }, v.gotAt ? `з ${U.dateShort(v.since)}` : v.days ? `з ${U.dateShort(v.since)} · чекаємо ${days(v.days)}` : (v.since > today ? `з ${U.dateShort(v.since)}` : 'з сьогодні')),
          h('span', { class: 'wait-due mono' }, dueText))),
      h('div', { class: 'wait-side' }, state,
        h('button', { type: 'button', class: 'icon-btn wait-edit', title: 'Змінити', 'aria-label': 'Змінити', onClick: () => open(cur(), WT().list(cur()).find((x) => x.id === v.id) || v) }, NG.icon('pencil', { size: 'sm' })),
        h('button', { type: 'button', class: 'icon-btn wait-remove', title: 'Прибрати', 'aria-label': 'Прибрати', onClick: () => removeWait(cur(), v) }, NG.icon('trash', { size: 'sm' }))));
  }

  function block(o) {
    if (!o || o.kind !== 'course') return null;
    const items = WT().list(o);
    const open_ = items.filter((v) => !v.gotAt).length;
    const st = WT().stageOf(o);
    const stageHint = st && st.on && !st.done && WT().canTie(o, 'table')
      ? h('p', { class: 'muted wait-hint' }, 'Етап «чекаємо таблицю від клієнта» увімкнено: натисни «Чекаємо», щойно клієнт почне збирати дані, — CRM підставить дедлайн етапу.')
      : null;
    return h('section', { class: 'csec csec-waits' },
      h('h2', { class: 'csec-title' }, 'Чекаємо від клієнта',
        items.length ? h('span', { class: 'csec-note' }, open_ ? `${open_} ${U.plural(open_, ['відкрите', 'відкриті', 'відкритих'])}` : 'усе отримано') : null,
        NG.ui.button({ label: 'Чекаємо', icon: 'plus', size: 'sm', className: 'csec-action btn-add-wait', onClick: () => open(NG.store.get('orders', o.id) || o) })),
      items.length ? h('ul', { class: 'wait-list' }, items.map((v) => row(o, v))) : h('p', { class: 'muted' }, 'Нічого не чекаємо.'),
      stageHint);
  }

  NG.orderWaits = { block, open };
})(window.NG);
