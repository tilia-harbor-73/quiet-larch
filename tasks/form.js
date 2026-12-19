/* ==========================================================================
   js/tasks/form.js — форма «Нова задача» / «Редагувати задачу» (ТЗ 6.1–6.3):
   назва, опис, кому (Марку, Назіку або обом), дедлайн, пріоритет, тег,
   прив’язка до замовлення чи клієнта. «Від кого» — той, хто створює.
   Статус, чек-лист і коментарі — у картці задачі (js/pages/task-card.js).
   Кожна зміна — в історії (1.5); задача партнера (була чи стала) — сповіщення
   йому (5.2). Нова задача від партнера — «нове», поки не відкриєш (6.5).
   Оновлено: 05.12.2026 · Етап 2, крок 1
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const F = NG.form;
  const U = NG.utils;
  const T = () => NG.tasks;

  // Поля форми, зміни яких пишуться в історію
  const FIELDS = ['title', 'desc', 'to', 'deadline', 'priority', 'tag', 'orderId', 'clientId'];
  const orderName = (id) => { const o = NG.store.get('orders', id); return o ? NG.orders.title(o) : 'замовлення (видалено)'; };
  const clientName = (id) => { const c = NG.store.get('clients', id); return c ? NG.clients.fullName(c) : 'клієнт (видалено)'; };
  const toName = (v) => (v === 'both' ? 'обом' : (NG.dict.people[v] || {}).name || v);

  const HIST_FIELDS = {
    title: { label: 'Назва' },
    desc: { label: 'Опис' },
    to: { label: 'Кому', fmt: toName },
    deadline: { label: 'Дедлайн', fmt: U.dateShort },
    priority: { label: 'Пріоритет', fmt: (v) => T().label(T().PRIORITIES, v) || v },
    tag: { label: 'Тег', fmt: (v) => T().label(T().TAGS, v) || v },
    orderId: { label: 'Замовлення', fmt: orderName },
    clientId: { label: 'Клієнт', fmt: clientName },
    status: { label: 'Статус', fmt: (v) => T().label(T().STATUSES, v) || v },
    waitFor: { label: 'Чекає', fmt: (v) => T().label(T().WAIT_FOR, v) || v },
    returnOn: { label: 'Повернутися до', fmt: U.dateShort }
  };

  /** Рядок зміни для сповіщення: «Дедлайн: 05.12.2026 → 07.12.2026». */
  function changeLine(c) {
    const def = HIST_FIELDS[c.f] || { label: c.f };
    const v = (x) => (x == null || x === '' ? 'порожньо' : def.fmt ? def.fmt(x) : String(x));
    return `${def.label}: ${v(c.from)} → ${v(c.to)}`;
  }

  function orderItems() {
    const rank = (o) => (NG.orders.tabOf(o) === 'current' ? 0 : 1);
    return NG.store.list('orders')
      .slice().sort((a, b) => rank(a) - rank(b) || String(b.recordDate || '').localeCompare(String(a.recordDate || '')))
      .map((o) => ({ id: o.id, label: NG.orders.clientName(o), sub: NG.work.workLabel(o) + ' · ' + NG.orders.statusText(o) }));
  }
  function clientItems() {
    return NG.store.list('clients').map((c) => ({
      id: c.id, label: NG.clients.fullName(c),
      sub: [c.personal ? 'особистий' : '', NG.clients.courseLabel(c.course), c.group].filter(Boolean).join(' · ')
    })).sort((a, b) => a.label.localeCompare(b.label, 'uk'));
  }

  /**
   * Відкрити форму. t — наявна задача (редагування) або null (нова);
   * preset — для нової: { to, orderId, clientId, tag, deadline }.
   */
  function open(t, preset) {
    const edit = !!t;
    const v = t || preset || {};
    const meId = NG.session.state.person;

    const title = F.input({ name: 'title', value: v.title || '', maxlength: 200, placeholder: 'напр., Написати теорію для Олени К.', 'data-autofocus': '' });
    const fTitle = F.field({ label: 'Назва', control: title, required: true, wide: true });
    const desc = F.textarea({ name: 'desc', rows: 3, maxlength: 4000 });
    desc.value = v.desc || '';
    const fDesc = F.field({ label: 'Опис', control: desc, wide: true });

    const to = F.segmented({ value: v.to || meId || '', options: T().TO, label: 'Кому' });
    const fTo = F.field({ label: 'Кому', control: to, required: true, wide: true, hint: '«Обом» — спільна задача: пункти чек-листа можна закріпити за кожним.' });

    const deadline = F.input({ type: 'date', name: 'deadline', value: v.deadline || '', class: 'input input-date' });
    const fDeadline = F.field({ label: 'Дедлайн', control: deadline, hint: 'Необов’язково.' });
    const priority = F.segmented({ value: v.priority || 'normal', options: T().PRIORITIES, label: 'Пріоритет' });
    const fPriority = F.field({ label: 'Пріоритет', control: priority });

    const tag = F.segmented({ value: v.tag || '', options: [{ id: '', label: 'без тегу' }].concat(T().TAGS), label: 'Тег' });
    const fTag = F.field({ label: 'Тег', control: tag, wide: true });

    // Прив’язка: немає / замовлення / клієнт
    const linkKind = v.orderId ? 'order' : v.clientId ? 'client' : '';
    const order = F.picker({ items: orderItems(), value: v.orderId || '', placeholder: 'Почни вводити ім’я клієнта', label: 'Замовлення' });
    const client = F.picker({ items: clientItems(), value: v.clientId || '', placeholder: 'Почни вводити ім’я клієнта', label: 'Клієнт' });
    const fOrder = F.field({ label: 'Замовлення', control: order, required: true, wide: true });
    const fClient = F.field({ label: 'Клієнт', control: client, required: true, wide: true });
    const link = F.segmented({
      value: linkKind, label: 'Прив’язка',
      options: [{ id: '', label: 'немає' }, { id: 'order', label: 'до замовлення' }, { id: 'client', label: 'до клієнта' }],
      onChange: layout
    });
    const fLink = F.field({ label: 'Прив’язка', control: link, wide: true });
    function layout() {
      fOrder.el.hidden = link.value !== 'order';
      fClient.el.hidden = link.value !== 'client';
    }
    layout();

    const fromLine = edit ? h('p', { class: 'muted task-form-from' }, 'Від кого: ', T().fromText(t.from) || '—', ' · створено ', U.dateTimeShort(t.createdAt)) : null;

    const form = h('form', { class: 'form task-form', novalidate: true },
      h('div', { class: 'form-grid' }, fTitle.el, fDesc.el, fTo.el, fDeadline.el, fPriority.el, fTag.el, fLink.el, fOrder.el, fClient.el),
      fromLine,
      h('button', { type: 'submit', hidden: true, tabIndex: -1 }));

    function read() {
      return {
        title: title.value.trim().replace(/\s+/g, ' '),
        desc: desc.value.trim(),
        to: to.value,
        deadline: deadline.value || '',
        priority: priority.value || 'normal',
        tag: tag.value || '',
        orderId: link.value === 'order' ? order.value || '' : '',
        clientId: link.value === 'client' ? client.value || '' : ''
      };
    }

    function save(e) {
      if (e) e.preventDefault();
      [fTitle, fTo, fOrder, fClient].forEach((f) => f.setError(''));
      const d = read();
      if (!d.title) { fTitle.setError('Напиши назву задачі.'); return; }
      if (!d.to) { fTo.setError('Обери, кому задача.'); return; }
      if (link.value === 'order' && !d.orderId) { fOrder.setError('Обери замовлення або прибери прив’язку.'); return; }
      if (link.value === 'client' && !d.clientId) { fClient.setError('Обери клієнта або прибери прив’язку.'); return; }

      if (!edit) {
        const now = new Date().toISOString();
        const data = Object.assign(d, {
          from: meId, status: 'new', statusAt: now, waitFor: null, returnOn: '', closedBy: null, closedAt: null, reopenStatus: null,
          checklist: [], comments: [], seenBy: [meId]
        });
        const id = NG.store.create('tasks', data);
        m.close();
        T().notifyPartner(null, Object.assign({ id }, data), null);
        NG.ui.toast('Задачу створено.');
        if (preset && preset.stay) return;
        NG.router.go('tasks', id);
        return;
      }
      const diff = NG.history.diff(t, d, FIELDS);
      if (!diff.length) { m.close(); return; }
      const changes = {};
      diff.forEach((x) => { changes[x.f] = d[x.f]; });
      // Задачу щойно поставили партнерові (була не його) — для нього вона «нова» (6.5)
      const partner = NG.dict.people[meId].partner;
      if (!T().forPerson(t, partner) && T().forPerson(d, partner)) changes.seenBy = (t.seenBy || []).filter((p) => p !== partner);
      NG.store.update('tasks', t.id, changes, NG.store.entry('edit', diff));
      const after = NG.store.get('tasks', t.id) || Object.assign({}, t, changes);
      T().notifyPartner(t, after, diff.map(changeLine));
      m.close();
      NG.ui.toast('Зміни збережено.');
    }

    form.addEventListener('submit', save);
    const m = NG.ui.modal({
      title: edit ? 'Редагувати задачу' : 'Нова задача', className: 'modal-form modal-task', body: form,
      footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), NG.ui.button({ label: edit ? 'Зберегти' : 'Створити задачу', variant: 'primary', onClick: save })]
    });
    title.focus();
    return m;
  }

  NG.taskForm = { open, FIELDS, HIST_FIELDS, changeLine };
})(window.NG);
