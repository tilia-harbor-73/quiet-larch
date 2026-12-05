/* ==========================================================================
   js/tasks/actions.js — дії із задачею (ТЗ 6.2, 6.5, 6.7–6.9): статус
   (меню й галочка в рядку), чек-лист, коментарі, «нове» → відкрито,
   видалення в кошик. Кожна зміна — в історії (1.5), зміна задачі партнера —
   сповіщення йому (5.2). Коментарі — підписані (хто й коли), в історію не йдуть.
   Етап 2, крок 3: підказка у «Відкласти задачу?» — без «з наступного оновлення»
   (нагадування «повернутися до» працюють з кроку 2).
   Оновлено: 05.12.2026 · Етап 2, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const F = NG.form;
  const U = NG.utils;
  const T = () => NG.tasks;
  const me = () => NG.session.state.person;
  const fresh = (t) => NG.store.get('tasks', t.id) || t;
  const name = (p) => (NG.dict.people[p] || {}).name || '';
  // «за Марком» / «за Назіком»
  const byWhom = (p) => (p === 'marko' ? 'Марком' : p === 'nazik' ? 'Назіком' : '');

  // ---------- Статус (6.8) ----------
  /** Вікно з одним вибором і/або датою. → { value, date } або null. */
  function ask(o) {
    return new Promise((resolve) => {
      let result = null;
      const seg = o.options ? F.segmented({ value: o.value || '', options: o.options, label: o.label }) : null;
      const fSeg = seg ? F.field({ label: o.label, control: seg, required: true }) : null;
      const date = o.dateLabel ? F.input({ type: 'date', name: 'returnOn', value: o.date || '', class: 'input input-date' }) : null;
      const fDate = date ? F.field({ label: o.dateLabel, control: date, hint: o.dateHint }) : null;
      const ok = NG.ui.button({
        label: o.confirm, variant: 'primary', onClick: () => {
          if (seg && !seg.value) { fSeg.setError('Обери варіант.'); return; }
          result = { value: seg ? seg.value : null, date: date ? date.value || '' : '' };
          m.close();
        }
      });
      const m = NG.ui.modal({
        title: o.title, text: o.text, className: 'modal-narrow',
        body: h('div', { class: 'form' }, fSeg ? fSeg.el : null, fDate ? fDate.el : null),
        footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), ok],
        onClose: () => resolve(result)
      });
    });
  }

  /**
   * Змінити статус: setStatus(t, 'waiting', { waitFor }) / ('postponed', { returnOn }).
   * «Виконано» запам’ятовує, хто й коли закрив (6.7), і до чого повернути, якщо зняти галочку.
   */
  function setStatus(tIn, to, extra) {
    const t = fresh(tIn);
    const x = extra || {};
    const from = t.status || 'new';
    const changes = {};
    const diff = [];
    const now = new Date().toISOString();
    if (to !== from) {
      changes.status = to;
      changes.statusAt = now;
      diff.push({ f: 'status', from, to });
    }
    const waitFor = to === 'waiting' ? x.waitFor || t.waitFor || null : null;
    if ((t.waitFor || null) !== waitFor) { changes.waitFor = waitFor; diff.push({ f: 'waitFor', from: t.waitFor || null, to: waitFor }); }
    const returnOn = to === 'postponed' ? (x.returnOn != null ? x.returnOn : t.returnOn || '') : '';
    if ((t.returnOn || '') !== returnOn) { changes.returnOn = returnOn; diff.push({ f: 'returnOn', from: t.returnOn || '', to: returnOn }); }
    if (!diff.length) return false;
    if (to === 'done' && from !== 'done') {
      changes.closedBy = me();
      changes.closedAt = now;
      changes.reopenStatus = T().OPEN.includes(from) ? from : 'in_work';
    } else if (from === 'done' && to !== 'done') {
      changes.closedBy = null;
      changes.closedAt = null;
    }
    NG.store.update('tasks', t.id, changes, NG.store.entry('status', diff));
    const after = NG.store.get('tasks', t.id) || Object.assign({}, t, changes);
    T().notifyPartner(t, after, diff.map(NG.taskForm.changeLine));
    return true;
  }

  /** Вибір статусу з меню: «чекає» — на кого; «відкладено» — «повернутися до [дата]» (6.9). */
  async function chooseStatus(tIn, to) {
    const t = fresh(tIn);
    if (to === 'waiting') {
      const r = await ask({
        title: 'Задача чекає', label: 'На кого чекає', confirm: 'Зберегти',
        options: T().WAIT_FOR, value: t.status === 'waiting' ? t.waitFor : ''
      });
      if (!r) return;
      if (setStatus(t, 'waiting', { waitFor: r.value })) NG.ui.toast('Статус: ' + T().statusText(fresh(t)) + '.');
      return;
    }
    if (to === 'postponed') {
      const r = await ask({
        title: 'Відкласти задачу?', confirm: 'Відкласти',
        text: 'Відкладена задача піде в «Архів».',
        dateLabel: 'Повернутися до', date: t.returnOn || '',
        dateHint: 'Необов’язково. Того дня CRM нагадає сповіщенням.'
      });
      if (!r) return;
      if (setStatus(t, 'postponed', { returnOn: r.date })) NG.ui.toast('Задачу відкладено.');
      return;
    }
    if (setStatus(t, to)) NG.ui.toast('Статус: ' + T().label(T().STATUSES, to) + '.');
  }

  function statusMenu(anchor, tIn) {
    const t = fresh(tIn);
    let pop = null;
    const cur = t.status || 'new';
    const item = (s) => h('button', {
      type: 'button', class: 'menu-item' + (s.id === cur ? ' is-current' : ''), dataset: { status: s.id }, role: 'menuitemradio', 'aria-checked': s.id === cur ? 'true' : 'false',
      onClick: () => { pop.close(); chooseStatus(t, s.id); }
    }, h('span', { class: 'tstatus-dot tstatus-' + s.id, 'aria-hidden': 'true' }), s.label, s.id === cur ? NG.icon('check', { size: 'sm', className: 'menu-check' }) : null);
    pop = NG.ui.popover(anchor, h('div', { class: 'menu-list status-menu task-status-menu', role: 'menu' },
      T().FLOW.map(item), h('div', { class: 'menu-sep', role: 'separator' }), T().SIDE.map(item)), { align: 'left', className: 'popover-status' });
  }

  /** Галочка в рядку: позначити виконаною або зняти «виконано» (повертає попередній статус). */
  function toggleDone(tIn) {
    const t = fresh(tIn);
    if (t.status === 'done') {
      setStatus(t, t.reopenStatus || 'in_work');
      return;
    }
    if (!T().isOpen(t)) return;
    setStatus(t, 'done');
    NG.ui.toast('Задачу виконано.', { action: { label: 'Скасувати', onClick: () => toggleDone(fresh(t)) } });
  }

  // ---------- Чек-лист (6.2, 6.7) ----------
  function checklistChange(tIn, list, hist, line) {
    const t = fresh(tIn);
    NG.store.update('tasks', t.id, { checklist: list }, NG.store.entry('checklist', null, hist));
    const after = NG.store.get('tasks', t.id) || Object.assign({}, t, { checklist: list });
    T().notifyPartner(t, after, [line]);
  }
  function addItem(tIn, text, who) {
    const t = fresh(tIn);
    const txt = String(text || '').trim().replace(/\s+/g, ' ').slice(0, 300);
    if (!txt) return false;
    const item = { id: U.uid(), text: txt, who: T().isShared(t) && NG.dict.people[who] ? who : '', done: false, doneBy: null, doneAt: null };
    checklistChange(t, (t.checklist || []).concat([item]), { action: 'add', item: txt, who: item.who || null },
      `Чек-лист: додано «${txt}»` + (item.who ? ` (за ${byWhom(item.who)})` : ''));
    return true;
  }
  function toggleItem(tIn, id) {
    const t = fresh(tIn);
    const now = new Date().toISOString();
    let it = null;
    const list = (t.checklist || []).map((x) => {
      if (x.id !== id) return x;
      it = x.done ? Object.assign({}, x, { done: false, doneBy: null, doneAt: null }) : Object.assign({}, x, { done: true, doneBy: me(), doneAt: now });
      return it;
    });
    if (!it) return;
    checklistChange(t, list, { action: it.done ? 'done' : 'undone', item: it.text },
      it.done ? `Чек-лист: виконано «${it.text}»` : `Чек-лист: знято «виконано» з «${it.text}»`);
  }
  function assignItem(tIn, id, who) {
    const t = fresh(tIn);
    let it = null;
    const w = NG.dict.people[who] ? who : '';
    const list = (t.checklist || []).map((x) => {
      if (x.id !== id || (x.who || '') === w) return x;
      it = Object.assign({}, x, { who: w });
      return it;
    });
    if (!it) return;
    checklistChange(t, list, { action: 'assign', item: it.text, who: w || null },
      w ? `Чек-лист: «${it.text}» закріплено за ${byWhom(w)}` : `Чек-лист: «${it.text}» — ні за ким`);
  }
  function removeItem(tIn, id) {
    const t = fresh(tIn);
    const it = (t.checklist || []).find((x) => x.id === id);
    if (!it) return;
    checklistChange(t, (t.checklist || []).filter((x) => x.id !== id), { action: 'remove', item: it.text }, `Чек-лист: прибрано «${it.text}»`);
  }

  // ---------- Коментарі (6.2) ----------
  function addComment(tIn, text) {
    const t = fresh(tIn);
    const txt = String(text || '').trim().slice(0, 4000);
    if (!txt) return false;
    const c = { id: U.uid(), by: me(), at: new Date().toISOString(), text: txt };
    NG.store.update('tasks', t.id, {}, null, { union: { comments: [c] } });
    return true;
  }

  // ---------- «Нове» → відкрито (6.5) ----------
  function markSeen(tIn) {
    const t = fresh(tIn);
    const p = me();
    if (!p || !T().isNew(t, p)) return;
    NG.store.update('tasks', t.id, {}, null, { union: { seenBy: [p] } });
  }

  // ---------- Видалити в кошик (24.6) ----------
  async function remove(tIn) {
    const t = fresh(tIn);
    const ok = await NG.trash.deleteTask(t);
    if (!ok) return;
    const p = NG.dict.people[me()];
    if (p && T().forPerson(t, p.partner)) {
      NG.notify.send(p.partner, {
        type: 'task-change', taskId: t.id, href: '#/tasks/' + t.id,
        title: `${p.name} видалив ${t.to === 'both' ? 'спільну задачу' : 'твою задачу'} в кошик`,
        text: `«${t.title}». З кошика її можна повернути 30 днів (Налаштування → Копії).`
      });
    }
  }

  NG.taskActions = { setStatus, chooseStatus, statusMenu, toggleDone, addItem, toggleItem, assignItem, removeItem, addComment, markSeen, remove, byWhom, name };
})(window.NG);
