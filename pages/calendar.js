/* ==========================================================================
   js/pages/calendar.js — розділ «Календар» (ТЗ 7.1, 7.2; рішення Е2-2,
   Е2-6, Е2-11): дедлайни замовлень і їхніх частин, етапи з дедлайнами,
   задачі з датами й щорічні нагадування — у місячному й тижневому вигляді.
   • Місяць: сітка з понеділка; у дні — до трьох подій і «ще N» (на телефоні —
     крапки), клік на день показує всі його події під сіткою.
   • Тиждень: сім днів стовпчиками, картками з виконавцем, як «Тиждень» на
     макеті Головної; вільні дні позначені (на телефоні — днями один під одним).
   • Фільтр «мої / спільні / партнера» — три перемикачі, можна поєднувати;
     спершу ввімкнені всі; CRM пам’ятає вибір кожного (people/{я}.calendarShow —
     однаково на телефоні; рішення Е2-11).
   • «Горить» (2.8) — прострочене й дедлайн у найближчі 48 годин; виконане —
     приглушене з галочкою; колір картки — того, чия це робота чи задача (2.7).
   Вигляд (місяць / тиждень) CRM пам’ятає на пристрої.
   Етап 3, крок 2: дати сезону (7.1) — з якого дня діє період запису, кольором
   періоду (2.9), у фільтрі «спільні»; клік — розділ «Прайс».
   Що саме в подіях — js/calendar/events.js; нагадування — js/calendar/reminders.js.
   Оновлено: 07.12.2026 · Етап 3, крок 2
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const K = () => NG.calendar;
  const R = () => NG.reminders;
  const me = () => NG.session.state.person;
  const VIEW_KEY = 'calendar.view';
  const WD = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'нд'];
  const WD_FULL = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];
  const MAX_CHIPS = 3;
  const DEFAULT_SHOW = { mine: true, shared: true, partner: true };
  const SOON = { 0: 'сьогодні', 1: 'завтра', 2: 'післязавтра' };

  // Де ми в календарі — пам’ятається, поки CRM відкрита
  const pos = { anchor: null, selected: null };

  const ofPerson = (p) => (p === 'marko' ? 'Марка' : p === 'nazik' ? 'Назіка' : '');
  const dowOf = (iso) => { const [y, m, d] = iso.split('-').map(Number); return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; };
  const dayNum = (iso) => Number(iso.slice(8));
  const monthOf = (iso) => Number(iso.slice(5, 7));

  // ---------- Фільтр (рішення Е2-11) ----------
  let showLocal = null; // щойно натиснуте, поки база не підтвердила
  function show() {
    const saved = Object.assign({}, DEFAULT_SHOW, (NG.session.me() || {}).calendarShow || {});
    if (showLocal && Date.now() - showLocal.at < 10000 && JSON.stringify(showLocal.v) !== JSON.stringify(saved)) return showLocal.v;
    showLocal = null;
    return saved;
  }
  async function setShow(key, on) {
    const v = Object.assign({}, show(), { [key]: on });
    showLocal = { v, at: Date.now() };
    document.dispatchEvent(new CustomEvent('ng:calendar-view'));
    if (!(await NG.session.savePrefs({ calendarShow: v }))) { showLocal = null; document.dispatchEvent(new CustomEvent('ng:calendar-view')); }
  }

  // ---------- Картка події ----------
  /** Колір смужки: того, чия робота чи задача (2.7); спільне — колір інтерфейсу. */
  function colorOf(e) {
    if (e.color) return e.color; // дати сезону — кольори періодів (2.9)
    if (e.who && e.who.length === 1) return `var(--c-${e.who[0]})`;
    return 'var(--accent)';
  }
  function whoEl(e) {
    if (e.auto) return h('span', { class: 'avatar avatar-sm avatar-auto', title: 'CRM, автоматично', 'aria-hidden': 'true' }, 'A');
    return (e.who || []).map((p) => NG.ui.avatar(p, { size: 'sm' }));
  }
  function noteOf(e, today) {
    if (e.hot === 'overdue') return { text: 'прострочено', hot: true };
    if (e.done) return { text: e.type === 'task' ? 'виконано' : e.type === 'stage' ? 'етап виконано' : e.part === 'theory' ? 'теорію здано' : 'здано' };
    const parts = [];
    if (e.time) parts.push(e.time);
    if (e.note) parts.push(e.note);
    if (e.hot === 'soon' && !e.time) parts.unshift(SOON[U.daysBetween(today, e.day)] || 'горить');
    return { text: parts.join(' · '), hot: e.hot === 'soon' };
  }
  function cls(e, extra) {
    return ['cal-card', 'cal-t-' + e.type, extra || '', e.hot ? 'is-hot' : '', e.done ? 'is-done' : '', e.dim ? 'is-dim' : '', e.isNew ? 'is-new' : ''].filter(Boolean).join(' ');
  }
  function icon(e) {
    if (e.type === 'reminder' || e.reminder) return NG.icon('repeat', { size: 'sm' });
    if (e.type === 'task') return NG.icon('tasks', { size: 'sm' });
    if (e.type === 'season') return NG.icon('tag', { size: 'sm' });
    if (e.done) return NG.icon('check', { size: 'sm' });
    return null;
  }
  /** Картка: для тижня й списку дня. opts.row — рядком (список дня, телефон). */
  function card(e, opts) {
    const today = (opts && opts.today) || U.today();
    const n = noteOf(e, today);
    return h('a', {
      class: cls(e, opts && opts.row ? 'cal-card-row' : ''), href: e.href, style: { '--pc': colorOf(e) },
      dataset: { ev: e.id, type: e.type, cls: e.cls }, title: [e.title, e.sub, n.text].filter(Boolean).join(' · ')
    },
    h('span', { class: 'cal-card-main' },
      h('span', { class: 'cal-card-title' }, icon(e), h('span', { class: 'cal-card-title-t' }, e.title)),
      e.sub ? h('span', { class: 'cal-card-sub' }, e.sub) : null),
    h('span', { class: 'cal-card-foot' },
      h('span', { class: 'cal-card-note' + (n.hot ? ' is-hot' : '') }, e.isNew ? h('span', { class: 'chip-new' }, 'нове') : null, n.text || null),
      h('span', { class: 'cal-card-who' }, whoEl(e))));
  }
  /** Коротко для клітинки місяця. */
  function chipText(e) {
    if (e.type === 'task' || e.type === 'reminder') return e.title;
    if (e.type === 'season') return `${e.title}: ${e.note}`;
    if (e.type === 'stage') return `${e.sub} · ${e.title.replace(/^Етап «(.*)»$/, '$1')}`;
    return `${e.sub} · ${e.note || e.title}`;
  }
  function chip(e) {
    return h('a', {
      class: 'cal-chip cal-t-' + e.type + (e.hot ? ' is-hot' : '') + (e.done ? ' is-done' : '') + (e.dim ? ' is-dim' : ''),
      href: e.href, style: { '--pc': colorOf(e) }, dataset: { ev: e.id }, title: [e.title, e.sub].filter(Boolean).join(' · ')
    }, e.time ? h('span', { class: 'cal-chip-time mono' }, e.time) : null, h('span', { class: 'cal-chip-t' }, chipText(e)));
  }
  function dots(list) {
    const shown = list.slice(0, 4);
    return h('span', { class: 'cal-dots', 'aria-hidden': 'true' }, shown.map((e) => h('span', {
      class: 'cal-dot' + (e.hot ? ' is-hot' : '') + (e.done || e.dim ? ' is-done' : ''), style: { '--pc': colorOf(e) }
    })));
  }

  // ---------- Список дня ----------
  function dayList(day, list, today) {
    const head = h('h2', { class: 'cal-agenda-title' }, U.dateHeading(day),
      day === today ? h('span', { class: 'cal-today-tag' }, 'сьогодні') : null,
      list.length ? h('span', { class: 'order-group-count mono' }, String(list.length)) : null);
    return h('section', { class: 'cal-agenda', dataset: { day } }, head,
      list.length ? h('div', { class: 'cal-agenda-list', role: 'list' }, list.map((e) => card(e, { row: true, today })))
        : h('p', { class: 'muted cal-free' }, 'Вільно — подій немає.'));
  }

  // ---------- Місяць ----------
  function monthView(anchor, list, today, onPick) {
    const y = Number(anchor.slice(0, 4));
    const m = monthOf(anchor);
    const g = K().monthGrid(y, m);
    const by = K().byDate(list);
    const sel = pos.selected;
    const cells = g.days.map((d) => {
      const evs = by.get(d) || [];
      const out = monthOf(d) !== m;
      const more = evs.length - MAX_CHIPS;
      const hot = evs.some((e) => e.hot);
      const cell = h('div', {
        class: 'cal-cell' + (out ? ' is-out' : '') + (d === today ? ' is-today' : '') + (d === sel ? ' is-sel' : '') + (dowOf(d) >= 5 ? ' is-weekend' : '') + (hot ? ' has-hot' : ''),
        role: 'gridcell', dataset: { day: d }, onClick: (ev) => { if (!ev.target.closest('a')) onPick(d); }
      },
      h('button', {
        type: 'button', class: 'cal-num mono', 'aria-pressed': d === sel ? 'true' : 'false',
        'aria-label': U.dateHeading(d) + (evs.length ? `, подій: ${evs.length}` : ', вільно')
      }, String(dayNum(d))),
      evs.length ? h('span', { class: 'cal-chips' }, evs.slice(0, MAX_CHIPS).map(chip),
        more > 0 ? h('span', { class: 'cal-more' }, `+ ще ${more}`) : null) : null,
      evs.length ? dots(evs) : null);
      return cell;
    });
    const rows = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(h('div', { class: 'cal-row', role: 'row' }, cells.slice(i, i + 7)));
    return [
      h('div', { class: 'cal-month', role: 'grid', 'aria-label': `${R().MONTHS_NOM[m - 1]} ${y}` },
        h('div', { class: 'cal-wd-row', role: 'row' }, WD_FULL.map((w, i) => h('span', { class: 'cal-wd' + (i >= 5 ? ' is-weekend' : ''), role: 'columnheader' }, w))),
        rows),
      sel ? dayList(sel, by.get(sel) || [], today) : null
    ];
  }

  // ---------- Тиждень ----------
  function weekView(anchor, list, today) {
    const days = K().weekDays(anchor);
    const by = K().byDate(list);
    return h('div', { class: 'cal-week' }, days.map((d, i) => {
      const evs = by.get(d) || [];
      return h('section', { class: 'cal-col' + (d === today ? ' is-today' : '') + (i >= 5 ? ' is-weekend' : ''), dataset: { day: d } },
        h('h3', { class: 'cal-col-head' },
          h('span', { class: 'cal-col-num mono' }, String(dayNum(d))),
          h('span', { class: 'cal-col-wd' }, WD[i]),
          h('span', { class: 'cal-col-date' }, U.dateHeading(d)),
          d === today ? h('span', { class: 'cal-today-tag' }, 'сьогодні') : null),
        evs.length ? h('div', { class: 'cal-col-list', role: 'list' }, evs.map((e) => card(e, { today })))
          : h('p', { class: 'cal-free' }, 'вільно'));
    }));
  }

  // ---------- Заголовок періоду ----------
  function periodTitle(view, anchor) {
    if (view === 'month') return `${R().MONTHS_NOM[monthOf(anchor) - 1]} ${anchor.slice(0, 4)}`;
    const days = K().weekDays(anchor);
    const a = days[0];
    const b = days[6];
    const mA = R().MONTHS[monthOf(a) - 1];
    const mB = R().MONTHS[monthOf(b) - 1];
    if (a.slice(0, 7) === b.slice(0, 7)) return `${dayNum(a)} – ${dayNum(b)} ${mB} ${b.slice(0, 4)}`;
    if (a.slice(0, 4) === b.slice(0, 4)) return `${dayNum(a)} ${mA} – ${dayNum(b)} ${mB} ${b.slice(0, 4)}`;
    return `${dayNum(a)} ${mA} ${a.slice(0, 4)} – ${dayNum(b)} ${mB} ${b.slice(0, 4)}`;
  }
  function shift(view, anchor, n) {
    if (view === 'week') return U.addDays(anchor, 7 * n);
    const y = Number(anchor.slice(0, 4));
    const m = monthOf(anchor) + n;
    const t = new Date(Date.UTC(y, m - 1, 1));
    return `${t.getUTCFullYear()}-${U.pad(t.getUTCMonth() + 1)}-01`;
  }
  /** Скільки чого за період: «6 дедлайнів · 2 етапи · 4 задачі · 1 нагадування». */
  function summary(list) {
    const n = (type) => list.filter((e) => e.type === type).length;
    const parts = [
      [n('order'), ['дедлайн', 'дедлайни', 'дедлайнів']],
      [n('stage'), ['етап', 'етапи', 'етапів']],
      [list.filter((e) => e.type === 'task' && !e.reminder).length, ['задача', 'задачі', 'задач']],
      [list.filter((e) => e.type === 'reminder' || e.reminder).length, ['нагадування', 'нагадування', 'нагадувань']],
      [n('season'), ['дата сезону', 'дати сезону', 'дат сезону']]
    ].filter(([k]) => k).map(([k, f]) => `${k} ${U.plural(k, f)}`);
    const hot = list.filter((e) => e.hot).length;
    if (hot) parts.push(`${hot} ${U.plural(hot, ['горить', 'горять', 'горять'])}`);
    return parts.length ? parts.join(' · ') : 'подій немає';
  }

  // ---------- Сторінка ----------
  function render(container, route) {
    const today0 = U.today();
    const p = route.params || {};
    if (/^\d{4}-\d\d-\d\d$/.test(p.d || '')) { pos.anchor = p.d; pos.selected = p.d; }
    if (p.v === 'month' || p.v === 'week') U.ls.set(VIEW_KEY, p.v);
    if (p.d || p.v) history.replaceState(null, '', '#/calendar');
    if (!pos.anchor) { pos.anchor = today0; pos.selected = today0; }
    let view = U.ls.get(VIEW_KEY) === 'week' ? 'week' : 'month';

    const subEl = h('p', { class: 'page-sub' });
    const toolbar = h('div', { class: 'cal-toolbar' });
    const body = h('div', { class: 'cal-body' });

    function pick(d) {
      pos.selected = d;
      draw();
      const ag = body.querySelector('.cal-agenda');
      if (ag && window.matchMedia('(max-width: 899px)').matches) ag.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    /** n = −1 / +1 — попередній / наступний період; 0 — до сьогодні. Обраний день — сьогодні, якщо він у періоді. */
    function go(n) {
      const today = U.today();
      pos.anchor = n === 0 ? today : shift(view, pos.anchor, n);
      const inside = view === 'month' ? pos.anchor.slice(0, 7) === today.slice(0, 7) : K().weekDays(pos.anchor).includes(today);
      pos.selected = inside ? today : view === 'month' ? pos.anchor : K().weekDays(pos.anchor)[0];
      draw();
    }

    function drawToolbar() {
      const i = me();
      const partner = NG.dict.people[i].partner;
      const s = show();
      const label = view === 'month' ? 'місяць' : 'тиждень';
      const toggle = (key, content, title) => h('button', {
        type: 'button', class: 'cal-f' + (s[key] ? ' is-on' : ''), 'aria-pressed': s[key] ? 'true' : 'false', dataset: { f: key }, title,
        onClick: () => setShow(key, !s[key])
      }, content);
      NG.ui.mount(toolbar,
        h('div', { class: 'cal-nav' },
          NG.ui.button({ icon: 'chevronLeft', iconOnly: true, title: `Попередній ${label}`, className: 'cal-prev', onClick: () => go(-1) }),
          NG.ui.button({ icon: 'chevronRight', iconOnly: true, title: `Наступний ${label}`, className: 'cal-next', onClick: () => go(1) }),
          NG.ui.button({ label: 'Сьогодні', size: 'sm', className: 'cal-today-btn', onClick: () => go(0) }),
          h('h2', { class: 'cal-title' }, periodTitle(view, pos.anchor))),
        h('div', { class: 'segmented cal-views', role: 'radiogroup', 'aria-label': 'Вигляд календаря' },
          [{ id: 'month', label: 'Місяць' }, { id: 'week', label: 'Тиждень' }].map((v) => h('button', {
            type: 'button', role: 'radio', class: view === v.id ? 'is-active' : '', 'aria-checked': view === v.id ? 'true' : 'false', dataset: { view: v.id },
            onClick: () => {
              view = v.id;
              U.ls.set(VIEW_KEY, view);
              if (pos.selected) pos.anchor = pos.selected;
              draw();
            }
          }, v.label))),
        h('div', { class: 'cal-filter', role: 'group', 'aria-label': 'Що показувати' },
          toggle('mine', [NG.ui.avatar(i, { size: 'sm' }), h('span', null, 'Мої')], 'Мої задачі, замовлення й етапи, які виконую я'),
          toggle('shared', [h('span', { class: 'cal-f-pair' }, NG.ui.avatar(i, { size: 'sm' }), NG.ui.avatar(partner, { size: 'sm' })), h('span', null, 'Спільні')], 'Задачі обом, щорічні нагадування й дати сезону'),
          toggle('partner', [NG.ui.avatar(partner, { size: 'sm' }), h('span', null, ofPerson(partner))], `Задачі ${ofPerson(partner)} й замовлення, які виконує ${NG.dict.people[partner].name}`)));
    }

    function draw() {
      if (!me()) return;
      const today = U.today();
      drawToolbar();
      if (!['orders', 'tasks', 'clients'].every((n) => NG.store.loaded(n))) {
        subEl.textContent = 'Завантажую…';
        NG.ui.mount(body, h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую календар…')));
        return;
      }
      const s = show();
      let from;
      let to;
      if (view === 'month') {
        const g = K().monthGrid(Number(pos.anchor.slice(0, 4)), monthOf(pos.anchor));
        from = g.start; to = g.end;
        if (!pos.selected || pos.selected < g.start || pos.selected > g.end) pos.selected = pos.anchor.slice(0, 7) === today.slice(0, 7) ? today : g.first;
      } else {
        const days = K().weekDays(pos.anchor);
        from = days[0]; to = days[6];
      }
      const list = K().events(from, to, { show: s });
      const inPeriod = view === 'month' ? list.filter((e) => e.day.slice(0, 7) === pos.anchor.slice(0, 7)) : list;
      subEl.textContent = summary(inPeriod);
      const off = !s.mine && !s.shared && !s.partner;
      NG.ui.mount(body,
        off ? h('div', { class: 'callout' }, NG.icon('info'), h('span', { class: 'callout-text' }, 'Усі фільтри вимкнені — увімкни «Мої», «Спільні» чи задачі партнера.')) : null,
        view === 'month' ? monthView(pos.anchor, list, today, pick) : weekView(pos.anchor, list, today));
    }

    const head = h('header', { class: 'page-head page-head-row' },
      h('div', null, h('h1', { class: 'page-title' }, 'Календар'), subEl));
    NG.ui.mount(container, head, toolbar, body);
    draw();

    const offs = ['orders', 'tasks', 'clients', 'settings'].map((n) => NG.store.on(n, draw));
    const offS = NG.session.on((st, what) => { if (what === 'people') draw(); });
    const timer = setInterval(draw, 5 * 60 * 1000); // «горить» залежить від часу
    const onDay = () => draw();
    document.addEventListener('ng:daychange', onDay);
    document.addEventListener('ng:calendar-view', draw);
    return () => {
      offs.forEach((f) => f()); offS(); clearInterval(timer);
      document.removeEventListener('ng:daychange', onDay);
      document.removeEventListener('ng:calendar-view', draw);
    };
  }

  NG.router.register('calendar', { render });
  NG.calendarUi = { card, chip, dayList, show, setShow, periodTitle };
})(window.NG);
