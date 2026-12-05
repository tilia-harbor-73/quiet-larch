/* ==========================================================================
   js/pages/tasks.js — розділ «Задачі» (ТЗ 6.1–6.9):
   • «Мої» — поставлені мені й спільні (6.4), за терміновістю; унизу —
     виконані сьогодні (закреслені). Перемикач «Показати задачі Назіка/Марка»
     розгортає задачі партнера окремим блоком, повторне натискання ховає;
     CRM пам’ятає вибір (people/{я}.showPartnerTasks — однаково на телефоні);
   • «Поставлені мною» (6.6) — що я доручив партнерові (лише йому чи обом)
     і чи це вже зроблено;
   • «Архів» (6.9) — виконані, відкладені й скасовані, з фільтром за тим,
     кому задача, і за датою.
   Рядок задачі (його беруть і картки замовлення й клієнта): галочка
   «виконано», назва, «нове» (6.5), пріоритет, тег, прив’язка, чек-лист,
   дедлайн («горить» — 2.8), кружечки тих, кому задача (2.7).
   Лічильник біля «Задач» у меню — скільки задач на сьогодні (4.3, рішення
   етапу 2 п. 3). Картка задачі — js/pages/task-card.js (#/tasks/<id>).
   Оновлено: 05.12.2026 · Етап 2, крок 1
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
  const TAB_KEY = 'tasks.tab';
  const ARCH_KEY = 'tasks.archive';
  const TABS = [
    { id: 'mine', label: 'Мої' },
    { id: 'setby', label: 'Поставлені мною' },
    { id: 'archive', label: 'Архів' }
  ];
  // «задачі Назіка» / «задачі Марка»
  const ofPerson = (p) => (p === 'marko' ? 'Марка' : p === 'nazik' ? 'Назіка' : '');

  // ---------- Рядок задачі ----------
  function statusChip(t) {
    return h('span', { class: 'tstatus tstatus-' + (t.status || 'new') }, T().statusText(t));
  }

  function checkBtn(t) {
    const done = t.status === 'done';
    if (!done && !T().isOpen(t)) {
      return h('span', { class: 'task-check is-off', title: T().statusText(t), 'aria-hidden': 'true' }, NG.icon(t.status === 'postponed' ? 'clock' : 'x', { size: 'sm' }));
    }
    return h('button', {
      type: 'button', class: 'task-check' + (done ? ' is-done' : ''), role: 'checkbox', 'aria-checked': done ? 'true' : 'false',
      'aria-label': (done ? 'Зняти «виконано»: ' : 'Позначити виконаною: ') + t.title,
      onClick: (e) => { e.preventDefault(); A().toggleDone(t); }
    }, NG.icon('check', { size: 'sm', stroke: 2.6 }));
  }

  /** Рядок. opts: { today, showStatus — статус відкритої задачі, hideWho } */
  function row(t, opts) {
    const o = opts || {};
    const today = o.today || U.today();
    const open = T().isOpen(t);
    const dl = T().deadlineInfo(t, today);
    const pr = T().progress(t);
    const link = T().linkShort(t);
    const fresh = T().isNew(t);
    const nC = (t.comments || []).length;
    const meta = [];
    if (o.showStatus && open) meta.push(statusChip(t));
    if (t.tag) meta.push(h('span', { class: 'tag tag-plain task-tag task-tag-' + t.tag }, T().label(T().TAGS, t.tag)));
    if (link) meta.push(h('span', { class: 'task-link-name' }, link));
    if (pr.total) meta.push(h('span', { class: 'task-meta-i' + (pr.done === pr.total ? ' is-full' : '') }, NG.icon('listChecks', { size: 'sm' }), `чек-лист ${pr.done} з ${pr.total}`));
    if (open && dl) meta.push(h('span', { class: 'task-dl' + (dl.hot ? ' is-hot' : '') }, NG.icon('clock', { size: 'sm' }), dl.text));
    if (!open) meta.push(h('span', { class: 'task-closed' }, T().closedText(t, today)));
    if (nC) meta.push(h('span', { class: 'task-meta-i', title: `Коментарів: ${nC}` }, NG.icon('message', { size: 'sm' }), String(nC)));
    const who = T().whoOf(t);
    return h('div', {
      class: 'task-row' + (t.status === 'done' ? ' is-done' : '') + (!open && t.status !== 'done' ? ' is-dim' : '') + (open && dl && dl.hot ? ' is-hot' : '') + (fresh ? ' is-new' : ''),
      role: 'listitem', dataset: { id: t.id }
    },
    checkBtn(t),
    h('a', { class: 'task-main', href: '#/tasks/' + t.id },
      h('span', { class: 'task-title' },
        h('span', { class: 'task-title-text' }, t.title),
        fresh ? h('span', { class: 'chip-new' }, 'нове') : null,
        t.priority === 'high' && open ? h('span', { class: 'task-prio task-prio-high', title: 'Пріоритет: високий' }, NG.icon('flag', { size: 'sm' }), 'високий') : null,
        t.priority === 'low' && open ? h('span', { class: 'task-prio task-prio-low', title: 'Пріоритет: низький' }, 'низький') : null),
      meta.length ? h('span', { class: 'task-meta' }, meta) : null),
    o.hideWho ? null : h('span', { class: 'task-who', title: 'Кому: ' + T().toText(t.to) }, who.map((p) => NG.ui.avatar(p, { size: 'sm' }))));
  }

  function list(items, opts) {
    return h('div', { class: 'task-list', role: 'list' }, items.map((t) => row(t, opts)));
  }

  // ---------- Лічильник у меню ----------
  function updateNav() {
    const p = me();
    const n = NG.store.loaded('tasks') && p ? T().todayFor(p).length : 0;
    document.querySelectorAll('[data-count="tasks"]').forEach((el) => {
      el.textContent = n ? String(n) : '';
      el.title = n ? `${n} на сьогодні` : '';
    });
  }
  NG.store.on('tasks', updateNav);
  NG.router.onRender(updateNav);
  document.addEventListener('ng:daychange', updateNav);

  // ---------- Перемикач «Показати задачі партнера» (6.4) ----------
  let showLocal = null; // щойно натиснуте, поки база не підтвердила
  function showPartner() {
    const mine = NG.session.me() || {};
    if (showLocal != null && showLocal.v !== !!mine.showPartnerTasks && Date.now() - showLocal.at < 10000) return showLocal.v;
    showLocal = null;
    return !!mine.showPartnerTasks;
  }
  async function setShowPartner(v) {
    showLocal = { v, at: Date.now() };
    document.dispatchEvent(new CustomEvent('ng:tasks-view'));
    if (!(await NG.session.savePrefs({ showPartnerTasks: v }))) { showLocal = null; document.dispatchEvent(new CustomEvent('ng:tasks-view')); }
  }

  // ---------- Сторінка ----------
  function group(title, items, opts, note) {
    return h('section', { class: 'task-group' },
      h('h2', { class: 'order-group-title' }, title, h('span', { class: 'order-group-count mono' }, String(items.length)), note ? h('span', { class: 'csec-note' }, note) : null),
      items.length ? list(items, opts) : h('p', { class: 'muted task-empty' }, opts && opts.empty ? opts.empty : 'Немає.'));
  }

  function mineTab(today) {
    const p = me();
    const partner = NG.dict.people[p].partner;
    const open = T().openFor(p).sort(T().byUrgency);
    const doneToday = T().all().filter((t) => T().forPerson(t, p) && T().doneOn(t, today)).sort(T().byStatusAtDesc);
    const theirs = T().partnerOpen(p).sort(T().byUrgency);
    const on = showPartner();
    const toggle = h('button', {
      type: 'button', class: 'btn btn-sm task-partner-toggle' + (on ? ' is-on' : ''), 'aria-pressed': on ? 'true' : 'false',
      onClick: () => setShowPartner(!on)
    }, NG.ui.avatar(partner, { size: 'sm' }), h('span', null, on ? `Сховати задачі ${ofPerson(partner)}` : `Показати задачі ${ofPerson(partner)}`),
    h('span', { class: 'tab-count mono' }, String(theirs.length)));
    return [
      h('div', { class: 'task-toolbar' }, toggle),
      group('Мої й спільні', open, { today, empty: 'Відкритих задач немає. Нова — кнопка «Задача» вгорі.' }, 'за дедлайном'),
      doneToday.length ? group('Виконано сьогодні', doneToday, { today }) : null,
      on ? h('div', { class: 'task-partner-block' }, group('Задачі ' + ofPerson(partner), theirs, { today, empty: `У ${ofPerson(partner)} відкритих задач немає.` }, 'лише йому')) : null
    ];
  }

  function setByTab(today) {
    const items = T().setBy(me()).sort(T().byOpenThenClosed);
    if (!items.length) return h('div', { class: 'empty' }, h('div', { class: 'empty-title' }, 'Ти ще нічого не доручав'), h('p', { class: 'muted' }, 'Тут — задачі, які ти поставив партнерові або обом, і чи вони вже зроблені.'));
    const open = items.filter(T().isOpen);
    const closed = items.filter((t) => !T().isOpen(t));
    return [
      group('Відкриті', open, { today, showStatus: true, empty: 'Усе, що ти доручив, уже закрито.' }),
      closed.length ? group('Закриті', closed, { today }) : null
    ];
  }

  function archiveTab(today, redraw) {
    const f = Object.assign({ who: '', from: '', to: '' }, U.ls.get(ARCH_KEY, {}) || {});
    const save = () => { U.ls.set(ARCH_KEY, f); redraw(); };
    const who = F.segmented({ value: f.who, label: 'Кому', options: [{ id: '', label: 'усі' }, { id: 'marko', label: 'Марко' }, { id: 'nazik', label: 'Назік' }], onChange: (v) => { f.who = v; save(); } });
    const from = F.input({ type: 'date', value: f.from, class: 'input input-date', 'aria-label': 'З дати' });
    const to = F.input({ type: 'date', value: f.to, class: 'input input-date', 'aria-label': 'По дату' });
    from.addEventListener('change', () => { f.from = from.value; save(); });
    to.addEventListener('change', () => { f.to = to.value; save(); });
    const dayOf = (t) => U.kyivDay(t.closedAt || t.statusAt || t.updatedAt);
    const items = T().archive().filter((t) => (!f.who || T().forPerson(t, f.who)) && (!f.from || dayOf(t) >= f.from) && (!f.to || dayOf(t) <= f.to)).sort(T().byStatusAtDesc);
    const any = f.who || f.from || f.to;
    return [
      h('div', { class: 'task-filters' },
        h('div', { class: 'task-filter' }, h('span', { class: 'task-filter-label' }, 'Кому'), who),
        h('div', { class: 'task-filter range' }, h('span', { class: 'task-filter-label' }, 'Дата'), from, h('span', null, '—'), to),
        any ? h('button', { type: 'button', class: 'link-btn', onClick: () => { f.who = ''; f.from = ''; f.to = ''; save(); } }, 'Скинути') : null),
      items.length ? list(items, { today }) : h('div', { class: 'empty' },
        h('div', { class: 'empty-title' }, any ? 'За цим фільтром нічого немає' : 'Архів порожній'),
        h('p', { class: 'muted' }, 'Сюди потрапляють виконані, відкладені й скасовані задачі.'))
    ];
  }

  function renderList(container) {
    let tab = TABS.some((x) => x.id === U.ls.get(TAB_KEY)) ? U.ls.get(TAB_KEY) : 'mine';
    const subEl = h('p', { class: 'page-sub' });
    const tabsEl = h('div', { class: 'tabs order-tabs', role: 'tablist', 'aria-label': 'Списки задач' });
    const bodyEl = h('div', { class: 'tasks-body' });

    function draw() {
      const p = me();
      if (!p) return;
      const today = U.today();
      const partner = NG.dict.people[p].partner;
      const counts = { mine: T().openFor(p).length, setby: T().setBy(p).filter(T().isOpen).length, archive: T().archive().length };
      const nNew = T().newFor(p).length;
      const nToday = T().todayFor(p, today).length;
      subEl.textContent = NG.store.loaded('tasks')
        ? [`${nToday} на сьогодні`, `${counts.mine} ${U.plural(counts.mine, ['відкрита', 'відкриті', 'відкритих'])}`, nNew ? `${nNew} ${U.plural(nNew, ['нова', 'нові', 'нових'])} від ${ofPerson(partner)}` : ''].filter(Boolean).join(' · ')
        : 'Завантажую…';
      NG.ui.mount(tabsEl, TABS.map((x) => h('button', {
        type: 'button', role: 'tab', class: 'tab-link' + (x.id === tab ? ' is-active' : ''), 'aria-selected': x.id === tab ? 'true' : 'false', dataset: { tab: x.id },
        onClick: () => { tab = x.id; U.ls.set(TAB_KEY, tab); draw(); }
      }, x.label, h('span', { class: 'tab-count mono' }, String(counts[x.id])))));
      if (!NG.store.loaded('tasks')) {
        NG.ui.mount(bodyEl, h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую задачі…')));
        return;
      }
      if (NG.store.error('tasks') && !T().all().length) {
        NG.ui.mount(bodyEl, h('div', { class: 'empty' }, h('div', { class: 'empty-title' }, 'Не вдалося завантажити задачі'), h('p', { class: 'muted' }, 'Перевір інтернет і онови сторінку.')));
        return;
      }
      NG.ui.mount(bodyEl, tab === 'mine' ? mineTab(today) : tab === 'setby' ? setByTab(today) : archiveTab(today, draw));
    }

    const head = h('header', { class: 'page-head page-head-row' },
      h('div', null, h('h1', { class: 'page-title' }, 'Задачі'), subEl),
      NG.ui.button({ label: 'Задача', icon: 'plus', variant: 'primary', className: 'btn-add', onClick: () => NG.taskForm.open() }));
    NG.ui.mount(container, head, tabsEl, bodyEl);
    draw();

    const offs = ['tasks', 'orders', 'clients'].map((n) => NG.store.on(n, draw));
    const offS = NG.session.on((st, what) => { if (what === 'people') draw(); });
    const timer = setInterval(draw, 5 * 60 * 1000); // «горить» залежить від часу
    document.addEventListener('ng:daychange', draw);
    document.addEventListener('ng:tasks-view', draw);
    return () => {
      offs.forEach((f) => f()); offS(); clearInterval(timer);
      document.removeEventListener('ng:daychange', draw);
      document.removeEventListener('ng:tasks-view', draw);
    };
  }

  // ---------- Задачі в картці замовлення й клієнта (рішення етапу 2, п. 9 — А) ----------
  /** Блок «Задачі»: kind — order | client; preset — що підставити в нову задачу. */
  function linkedBlock(kind, id, preset) {
    const items = T().linkedTo(kind, id).sort(T().byOpenThenClosed);
    const open = items.filter(T().isOpen).length;
    return h('section', { class: 'csec csec-tasks' },
      h('h2', { class: 'csec-title' }, 'Задачі',
        items.length ? h('span', { class: 'csec-note' }, open ? `${open} ${U.plural(open, ['відкрита', 'відкриті', 'відкритих'])}` : 'усі закриті') : null,
        NG.ui.button({ label: 'Задача', icon: 'plus', size: 'sm', className: 'csec-action btn-add-task', onClick: () => NG.taskForm.open(null, Object.assign({ stay: true }, preset)) })),
      items.length ? list(items, { showStatus: true }) : h('p', { class: 'muted' }, kind === 'order' ? 'Задач до цього замовлення ще немає.' : 'Задач до цього клієнта й його замовлень ще немає.'));
  }

  function render(container, route) {
    if (route.sub) return NG.taskCard.render(container, route.sub);
    return renderList(container);
  }

  NG.router.register('tasks', { render });
  NG.tasksUi = { row, list, statusChip, linkedBlock, updateNav, showPartner, setShowPartner };
})(window.NG);
