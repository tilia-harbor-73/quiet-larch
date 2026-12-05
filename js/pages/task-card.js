/* ==========================================================================
   js/pages/task-card.js — картка задачі (#/tasks/<id>), ТЗ 6.2–6.9:
   назва, статус (меню: «чекає» — на клієнта чи керівника, «відкладено» —
   «повернутися до [дата]»), «нове» (6.5 — знімається, щойно відкриєш),
   опис, чек-лист (у спільній задачі пункти закріплюються за кожним; у
   виконаних видно, хто закрив — 6.7), коментарі, історія змін (1.5).
   Збоку: від кого, кому, дедлайн («горить» — 2.8), пріоритет, тег,
   прив’язка до замовлення чи клієнта (клік відкриває картку).
   «Видалити» — у кошик на 30 днів (24.6).
   Етап 2, крок 3: задача щорічного нагадування (від CRM, 7.2, рішення Е2-6) —
   блок «Щорічне нагадування» зі списком: «Кому скоро курсова» або хто питав
   («не відбулось») і ще не записався (рішення Е2-13), кнопка «Відкрити список».
   Оновлено: 05.12.2026 · Етап 2, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const F = NG.form;
  const T = () => NG.tasks;
  const A = () => NG.taskActions;
  const me = () => NG.session.state.person;

  const HIST_TYPES = {
    create: () => 'створив задачу',
    edit: () => 'змінив',
    status: () => 'змінив статус',
    checklist: (e) => {
      const it = `«${e.item}»`;
      switch (e.action) {
        case 'add': return 'додав у чек-лист ' + it + (e.who ? ` (за ${A().byWhom(e.who)})` : '');
        case 'remove': return 'прибрав з чек-листа ' + it;
        case 'done': return 'позначив виконаним пункт ' + it;
        case 'undone': return 'зняв «виконано» з пункту ' + it;
        case 'assign': return e.who ? `закріпив пункт ${it} за ${A().byWhom(e.who)}` : `зняв закріплення з пункту ${it}`;
        default: return 'змінив чек-лист';
      }
    },
    trash: () => 'видалив у кошик',
    untrash: () => 'відновив з кошика',
    restore: (e) => 'відновлено з копії' + (e.fromAt ? ` від ${U.dateTimeShort(e.fromAt)}` : '')
  };

  function section(title, body, opts) {
    const o = opts || {};
    return h('section', { class: 'csec' + (o.className ? ' ' + o.className : '') },
      h('h2', { class: 'csec-title' }, title, o.note ? h('span', { class: 'csec-note' }, o.note) : null),
      body);
  }
  function kv(label, value, empty) {
    return h('div', { class: 'kv' }, h('div', { class: 'kv-k' }, label), h('div', { class: 'kv-v' + (value ? '' : ' muted') }, value || empty || '—'));
  }
  function person(p, extra) {
    const x = NG.dict.people[p];
    if (!x) return p === 'auto' ? h('span', { class: 'person-line' }, h('span', { class: 'avatar avatar-sm avatar-auto', 'aria-hidden': 'true' }, 'A'), 'CRM') : null;
    return h('span', { class: 'person-line' }, NG.ui.avatar(p, { size: 'sm' }), h('span', null, x.name), extra ? h('span', { class: 'muted' }, extra) : null);
  }

  // ---------- Чек-лист ----------
  function whoSelect(value, onChange, label) {
    const s = F.select({ value: value || '', options: [{ id: 'marko', label: 'Марко' }, { id: 'nazik', label: 'Назік' }], empty: 'ні за ким' });
    s.classList.add('select-sm', 'check-who');
    s.setAttribute('aria-label', label);
    s.addEventListener('change', () => onChange(s.value));
    return s;
  }

  function checklist(t, keep) {
    const items = t.checklist || [];
    const shared = T().isShared(t);
    const pr = T().progress(t);
    const rows = items.map((it) => h('li', { class: 'check-row' + (it.done ? ' is-done' : ''), dataset: { id: it.id } },
      h('button', {
        type: 'button', class: 'task-check task-check-sm' + (it.done ? ' is-done' : ''), role: 'checkbox', 'aria-checked': it.done ? 'true' : 'false',
        'aria-label': (it.done ? 'Зняти «виконано»: ' : 'Позначити виконаним: ') + it.text, onClick: () => A().toggleItem(t, it.id)
      }, NG.icon('check', { size: 'sm', stroke: 2.6 })),
      h('div', { class: 'check-row-main' },
        h('span', { class: 'check-row-text' }, it.text),
        it.done && NG.dict.people[it.doneBy] ? h('span', { class: 'check-row-sub' }, `закрив ${NG.dict.people[it.doneBy].name} · ${U.dateTimeShort(it.doneAt)}`) : null),
      shared ? whoSelect(it.who, (v) => A().assignItem(t, it.id, v), 'За ким закріплено: ' + it.text) : null,
      shared && it.who && !it.done ? h('span', { class: 'check-row-who' }, NG.ui.avatar(it.who, { size: 'sm' })) : null,
      h('button', { type: 'button', class: 'tag-x', 'aria-label': 'Прибрати пункт: ' + it.text, title: 'Прибрати пункт', onClick: () => A().removeItem(t, it.id) }, NG.icon('x', { size: 'sm' }))));

    const input = F.input({ name: 'checkItem', placeholder: 'Новий пункт — Enter', maxlength: 300, 'aria-label': 'Новий пункт чек-листа' });
    input.value = keep.item || '';
    input.addEventListener('input', () => { keep.item = input.value; });
    let addWho = keep.who || '';
    const who = shared ? whoSelect(addWho, (v) => { addWho = v; keep.who = v; }, 'За ким закріпити новий пункт') : null;
    const add = () => {
      if (A().addItem(t, input.value, addWho)) { keep.item = ''; keep.focus = true; }
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    const addRow = h('div', { class: 'check-add' }, input, who, NG.ui.button({ label: 'Додати', icon: 'plus', size: 'sm', className: 'btn-add-item', onClick: add }));
    if (keep.focus) { keep.focus = false; setTimeout(() => input.focus(), 0); }
    return section('Чек-лист',
      h('div', null, items.length ? h('ol', { class: 'check-list' }, rows) : h('p', { class: 'muted' }, 'Пунктів ще немає.'), addRow,
        shared ? h('p', { class: 'field-hint check-hint-shared' }, 'Спільна задача: пункт можна закріпити за кожним.') : null),
      { note: pr.total ? `${pr.done} з ${pr.total}` : null, className: 'csec-check' });
  }

  // ---------- Коментарі ----------
  function comments(t, keep) {
    const list = (t.comments || []).slice().sort((a, b) => String(a.at).localeCompare(String(b.at)));
    const ta = F.textarea({ name: 'comment', rows: 2, maxlength: 4000, placeholder: 'Напиши коментар…', 'aria-label': 'Новий коментар' });
    ta.value = keep.comment || '';
    ta.addEventListener('input', () => { keep.comment = ta.value; });
    const send = () => { if (A().addComment(t, ta.value)) { keep.comment = ''; } };
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } });
    return section('Коментарі', h('div', null,
      list.length ? h('ol', { class: 'comment-list' }, list.map((c) => h('li', { class: 'comment' },
        h('div', { class: 'comment-head' }, person(c.by) || h('span', null, '—'), h('time', { class: 'comment-time mono', datetime: c.at }, U.dateTimeShort(c.at))),
        h('p', { class: 'comment-text prewrap' }, c.text)))) : h('p', { class: 'muted' }, 'Коментарів ще немає.'),
      h('div', { class: 'comment-add' }, ta, NG.ui.button({ label: 'Додати коментар', icon: 'message', size: 'sm', className: 'btn-add-comment', onClick: send }))),
    { note: list.length ? String(list.length) : null, className: 'csec-comments' });
  }

  // ---------- Щорічне нагадування (7.2, Е2-6, Е2-13) ----------
  function remindBlock(t) {
    const r = t.reminder && NG.reminders.byId(t.reminder.id);
    if (!r) return null;
    const l = NG.reminders.listOf(t);
    const day = t.reminder.day || '';
    return section('Щорічне нагадування', h('div', { class: 'callout callout-remind' }, NG.icon('repeat'),
      h('span', { class: 'callout-text' }, l ? l.text : r.text, l && l.note ? h('span', { class: 'remind-note' }, l.note) : null),
      l ? h('a', { class: 'btn btn-sm btn-remind-list', href: l.href }, h('span', null, 'Відкрити список'), NG.icon('arrow', { size: 'sm' })) : null),
    { className: 'csec-remind', note: day ? NG.reminders.mdLabel(day.slice(5)) + ' ' + day.slice(0, 4) : null });
  }

  // ---------- Збоку ----------
  function side(t) {
    const dl = T().deadlineInfo(t);
    const link = T().linkOf(t);
    const created = (t.history || []).find((e) => e.type === 'create');
    let linkEl = null;
    if (link) {
      linkEl = link.gone
        ? h('span', { class: 'muted' }, (link.kind === 'order' ? 'Замовлення: ' : 'Клієнт: ') + link.text + (link.rec && link.rec.deletedAt ? ' (у кошику)' : ''))
        : h('a', { href: link.href, class: 'client-link task-link' }, link.text);
    }
    return [
      section('Хто', h('div', { class: 'kv-list' },
        kv('Від кого', person(t.from)),
        kv('Кому', h('span', { class: 'person-line' }, T().whoOf(t).map((p) => NG.ui.avatar(p, { size: 'sm' })), h('span', null, t.to === 'both' ? 'обом (спільна)' : (NG.dict.people[t.to] || {}).name || '—'))))),
      section('Коли й що', h('div', { class: 'kv-list' },
        kv('Дедлайн', t.deadline ? h('span', null, h('span', { class: 'mono' }, U.dateShort(t.deadline)),
          dl && dl.hot ? h('span', { class: 'chip-hot chip-sm task-dl-chip' }, dl.overdue ? 'прострочено' : dl.text) : null) : null, 'без дедлайну'),
        kv('Пріоритет', T().label(T().PRIORITIES, t.priority || 'normal')),
        kv('Тег', t.tag ? h('span', { class: 'tag tag-plain task-tag task-tag-' + t.tag }, T().label(T().TAGS, t.tag)) : null, 'без тегу'),
        kv(link && link.kind === 'client' ? 'Клієнт' : 'Прив’язка', linkEl, 'немає'),
        t.status === 'postponed' ? kv('Повернутися до', t.returnOn ? U.dateShort(t.returnOn) : null, 'не вказано') : null,
        t.status === 'done' ? kv('Виконано', person(t.closedBy, t.closedAt ? '· ' + U.dateTimeShort(t.closedAt) : '')) : null)),
      created ? h('div', { class: 'client-created' }, 'Створив ', person(created.by, '· ' + U.dateTimeShort(created.at))) : null
    ];
  }

  // ---------- Сторінка ----------
  function render(container, id) {
    const keep = { item: '', who: '', comment: '', focus: false }; // введене, поки картка перемальовується

    function draw() {
      const t = NG.store.get('tasks', id);
      const back = h('a', { class: 'back-link', href: '#/tasks' }, NG.icon('arrowLeft', { size: 'sm' }), 'Задачі');
      if (t && t.deletedAt && !NG.trash.expired(t)) {
        NG.ui.mount(container, back, h('h1', { class: 'page-title client-title' }, t.title),
          h('div', { class: 'callout callout-trash' }, NG.icon('trash', { size: 'sm' }),
            h('span', { class: 'callout-text' }, 'Задача в кошику: ' + NG.trash.note(t) + '.'),
            h('span', { class: 'callout-actions' }, NG.ui.button({ label: 'Відновити', icon: 'undo', size: 'sm', variant: 'primary', className: 'btn-untrash', onClick: () => NG.trash.restore('task', t.id) }))));
        return;
      }
      if (!t || t.deletedAt) {
        NG.ui.mount(container, back, NG.store.loaded('tasks') && (NG.store.synced('tasks') || t)
          ? h('div', { class: 'empty' }, h('div', { class: 'empty-title' }, 'Задачу не знайдено'), h('p', { class: 'muted' }, 'Можливо, її видалили або посилання неправильне.'))
          : h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую…')));
        return;
      }
      document.title = t.title + ' · NewGen';
      const fresh = T().isNew(t);
      if (fresh) setTimeout(() => A().markSeen(t), 600); // відкрив — уже не «нове» (6.5)
      const open = T().isOpen(t);
      const dl = T().deadlineInfo(t);
      const statusBtn = h('button', { type: 'button', class: 'btn btn-status', 'aria-haspopup': 'menu', onClick: (e) => A().statusMenu(e.currentTarget, NG.store.get('tasks', id)) },
        h('span', null, 'Статус'), NG.icon('chevronDown', { size: 'sm' }));
      const head = h('header', { class: 'client-head task-head' + (open && dl && dl.hot ? ' is-hot' : '') },
        h('span', { class: 'task-head-check' }, checkHead(t)),
        h('div', { class: 'client-head-main' },
          h('h1', { class: 'page-title client-title task-title-h' }, t.title),
          h('div', { class: 'client-head-sub' }, `від ${T().fromGen(t.from) || '—'} · ${t.to === 'both' ? 'обом' : (T().toText(t.to) || '—')} · створено ${U.dateShort(U.kyivDay(t.createdAt))}`),
          h('div', { class: 'client-head-tags' }, NG.tasksUi.statusChip(t),
            fresh ? h('span', { class: 'chip-new' }, 'нове') : null,
            open && dl && dl.hot ? h('span', { class: 'chip-hot chip-sm' }, dl.overdue ? 'прострочено' : 'дедлайн ' + dl.text) : null,
            open && t.priority === 'high' ? h('span', { class: 'task-prio task-prio-high' }, NG.icon('flag', { size: 'sm' }), 'високий пріоритет') : null,
            t.tag ? h('span', { class: 'tag tag-plain task-tag task-tag-' + t.tag }, T().label(T().TAGS, t.tag)) : null,
            !open ? h('span', { class: 'task-closed' }, T().closedText(t)) : null)),
        h('div', { class: 'client-head-actions' },
          statusBtn,
          NG.ui.button({ label: 'Редагувати', icon: 'pencil', onClick: () => NG.taskForm.open(NG.store.get('tasks', id)) }),
          NG.ui.button({ label: 'Видалити', icon: 'trash', className: 'btn-quiet btn-delete', title: 'Видалити в кошик', onClick: () => A().remove(NG.store.get('tasks', id)) })));
      // Якщо писав у полі (новий пункт, коментар) — після перемальовування курсор лишається там
      const act = document.activeElement;
      const typing = act && container.contains(act) && act.name ? { name: act.name, pos: act.selectionStart } : null;
      NG.ui.mount(container, h('div', { class: 'order-card task-card' }, back, head,
        h('div', { class: 'client-grid order-grid' },
          h('div', { class: 'client-col-main' },
            t.desc ? section('Опис', h('p', { class: 'prewrap task-desc' }, t.desc)) : null,
            remindBlock(t),
            checklist(t, keep),
            comments(t, keep),
            section('Історія змін', NG.history.block(t, { fields: NG.taskForm.HIST_FIELDS, types: HIST_TYPES }), { className: 'csec-history' })),
          h('div', { class: 'client-col-side' }, side(t)))));
      if (typing && !keep.focus) {
        const el = container.querySelector(`[name="${typing.name}"]`);
        if (el) { el.focus(); try { el.setSelectionRange(typing.pos, typing.pos); } catch (e) { /* не текстове поле */ } }
      }
    }

    /** Велика галочка біля назви: «виконано» одним кліком. */
    function checkHead(t) {
      const done = t.status === 'done';
      if (!done && !T().isOpen(t)) return null;
      return h('button', {
        type: 'button', class: 'task-check task-check-lg' + (done ? ' is-done' : ''), role: 'checkbox', 'aria-checked': done ? 'true' : 'false',
        'aria-label': done ? 'Зняти «виконано»' : 'Позначити виконаною', onClick: () => A().toggleDone(NG.store.get('tasks', id))
      }, NG.icon('check', { stroke: 2.6 }));
    }

    draw();
    const offs = ['tasks', 'orders', 'clients'].map((n) => NG.store.on(n, draw));
    const timer = setInterval(draw, 5 * 60 * 1000);
    return () => { offs.forEach((f) => f()); clearInterval(timer); };
  }

  NG.taskCard = { render, HIST_TYPES };
})(window.NG);
