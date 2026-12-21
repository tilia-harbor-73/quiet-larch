/* ==========================================================================
   js/pages/home.js — розділ «Головна» (ТЗ 2.5, 4.1–4.6, 4.11, 2.10; макети
   dyzain-golovna-kompiuter.png і dyzain-golovna-telefon.png). CRM
   відкривається на Головній.
   • Угорі завжди привітання з підсумком дня (4.1) і кнопка «Налаштувати
     Головну» (4.11).
   • Блоки — у порядку, який обрав кожен для себе (js/home/model.js):
     – Цифри дня (4.2): замовлення в роботі (у Марка й Назіка — їхніми
       кольорами, 2.7), дедлайни за 7 днів і скільки горять, чекаємо від
       клієнтів, не оплачено — клік відкриває список (4.6, рішення Е2-17);
     – Тиждень (4.4): 7 днів від сьогодні, картки з виконавцем, «горить»,
       вільні дні, навантаження кожного й найщільніший день; на телефоні —
       рядок із 7 днів і список дедлайнів під ним (2.10);
     – Задачі на сьогодні (4.3): мої й спільні, виконані сьогодні — закреслені
       внизу; задачі партнера — за кнопкою; скільки нових поставив партнер;
     – Чекаємо від клієнтів (4.5): хто, що саме, скільки днів чекаємо і до
       якої дати; з етапу 3 — і до якої дати мають прийти тема й методичка
       замовлень із раннім записом (13.2а). У рядках «таблиця з результатами»
       і «план-графік» — «Нагадати» (шаблон 5, етап 5, крок 2);
     – Сезон запису (4.7, етап 3, крок 2): для курсової 2–3 курсу і
       магістратури, курсової 4 курсу, емпірики бакалаврської й магістерської —
       період сьогодні з націнкою, смужка з п’яти періодів із позначкою
       «сьогодні» і коли ціна зміниться; внизу — кольори періодів (2.9);
       у кожному рядку — здача з роком, а якщо здача в наступному навчальному
       році — мітка «наступний навч. рік» (доповнення до 4.7, 07.12.2026).
     – Гроші коротко (4.8, етап 3, крок 7): розрахунки — хто кому що має
       передати, з кнопкою «Передав» (16.5); каса — скільки ще не поділено,
       наскільки заповнений резерв, який розподіл зараз діє (звичайний чи
       економний, 15) і скільки в чорному дні; дохід за 6 місяців — стовпчики
       в гривнях, перемикач «грн / $», під графіком — обидві суми за місяць
       (рішення Е3-16). Гривні й долари окремо.
     Кожен блок, крім цифр дня (рішення Е2-16), згортається стрілкою біля назви.
   • Щорічні нагадування на Головній (7.2) — задача від CRM у «Задачах на
     сьогодні» в день нагадування (рішення Е2-6).
   Етап 4, крок 1: у «Тижні» біля клієнта — позначка «золотий» (11.3, Е4-6).
   Етап 4, крок 5 (телефон, 2.10): у рядку списку «Тижня» позначка «золотий» —
   поза текстом, який обрізається «…», інакше її не було видно.
   Етап 5, крок 2: у «Чекаємо від клієнтів» — кнопка «Нагадати» (4.5) у рядках
   «таблиця з результатами» і «план-графік»: вікно шаблонів одразу на шаблоні 5
   з цим замовленням і цим очікуванням (js/pages/templates-window.js). У рядках
   «тема й методичка» й у замовлень особистих клієнтів кнопки немає; клік поза
   кнопкою, як і раніше, відкриває замовлення.
   Етап 5, крок 3 (4.1, 4.9, 22.1): у шапці — цитата дня (NG.quotes.forDay(день)):
   на комп'ютері праворуч від привітання, на рівні підсумку; у вузькому вікні
   й на телефоні — під «Налаштувати Головну». Довга — меншим шрифтом; без
   автора — лише «цитата дня»; цитат немає — блоку немає. Змінюється опівночі
   за Києвом (ng:daychange).
   Етап 5, крок 4 (4.10): блок «До наступної премії» — js/pages/home-bonus.js
   (NG.homeBonus.block з цим shell); за замовчуванням — після «Гроші коротко».
   Оновлено: 19.12.2026 · Етап 5, крок 4
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const HM = () => NG.home;
  const T = () => NG.tasks;
  const me = () => NG.session.state.person;
  const ofPerson = (p) => (p === 'marko' ? 'Марка' : p === 'nazik' ? 'Назіка' : '');
  const SOON = { 0: 'сьогодні', 1: 'завтра', 2: 'післязавтра' };
  let showPartner = false; // задачі партнера на Головній розгорнуті (до перезавантаження сторінки)

  // ---------- Оболонка блоку ----------
  /** Блок із назвою, підписом, інструментами справа і стрілкою згортання (4.11). */
  function shell(id, o) {
    const folded = HM().prefs().collapsed.includes(id);
    const title = HM().block(id).title;
    const fold = HM().canFold(id) ? h('button', {
      type: 'button', class: 'hb-fold', dataset: { key: 'fold-' + id }, 'aria-expanded': folded ? 'false' : 'true',
      title: folded ? 'Розгорнути' : 'Згорнути', 'aria-label': (folded ? 'Розгорнути' : 'Згорнути') + ': ' + title,
      onClick: () => HM().setFolded(id, !folded)
    }, NG.icon('chevronDown')) : null;
    return h('section', { class: 'hb hb-' + id + (o.card ? ' is-card' : '') + (folded ? ' is-folded' : ''), dataset: { block: id }, 'aria-label': title },
      o.noHead ? null : h('header', { class: 'hb-head' },
        h('h2', { class: 'hb-title' }, title),
        o.sub ? h('span', { class: 'hb-sub' }, o.sub) : null,
        h('span', { class: 'hb-tools' }, o.tools || null, fold)),
      folded ? null : h('div', { class: 'hb-body' }, o.body()));
  }

  // ---------- Цифри дня (4.2) ----------
  const label = (long, short) => [h('span', { class: 'fig-long' }, long), h('span', { class: 'fig-short' }, short)];
  function moneyNum(sum) {
    const parts = [];
    const fmt = (n) => U.money(n, 'UAH').replace(/ грн$/, '');
    if (sum.UAH) parts.push(h('span', null, fmt(sum.UAH)), h('small', null, 'грн'));
    if (sum.USD) parts.push(h('small', { class: 'fig-cur2' }, (sum.UAH ? '+ ' : '') + U.money(sum.USD, 'USD')));
    if (!parts.length) parts.push(h('span', null, '0'));
    return parts;
  }
  function figuresBlock(f) {
    const work = f.work;
    const total = work.total;
    const bar = h('span', { class: 'fig-bar', 'aria-hidden': 'true' },
      ['marko', 'nazik'].filter((p) => work.by[p]).map((p) => h('span', { style: { '--pc': `var(--c-${p})`, flexGrow: String(work.by[p]) } })));
    const wk = f.week;
    const open = wk.all.length;
    const perDay = wk.days.map((d) => wk.by.get(d));
    const max = Math.max(1, ...perDay.map((l) => l.length));
    const spark = h('span', { class: 'fig-spark', 'aria-hidden': 'true' }, perDay.map((l) => h('span', {
      class: l.some((e) => e.hot) ? 'is-hot' : '', style: { height: Math.round(3 + (19 * l.length) / max) + 'px' }
    })));
    const rest = open - wk.hot;
    const dlFoot = [];
    if (wk.hot) dlFoot.push(h('span', { class: 'text-hot' }, `${wk.hot} ${U.plural(wk.hot, ['горить', 'горять', 'горять'])}`));
    if (rest > 0) dlFoot.push((wk.hot ? ', решта' : 'усі') + ' до ' + HM().shortDay(wk.days[6]));
    if (!open) dlFoot.push('вільний тиждень');
    const lw = f.longest;
    const un = f.unpaid;
    const unFoot = un.works
      ? `${un.works} ${U.plural(un.works, ['здана робота', 'здані роботи', 'зданих робіт'])}` + (un.late ? ` · ${un.late === 1 ? 'одна прострочена' : un.late + ' ' + U.plural(un.late, ['прострочена', 'прострочені', 'прострочених'])}` : '')
      : 'усе здане оплачено';
    return shell('figures', {
      noHead: true,
      body: () => h('div', { class: 'figs' },
        h('div', { class: 'fig', dataset: { fig: 'work' } },
          h('span', { class: 'fig-label' }, label('Замовлення в роботі', 'В роботі')),
          h('span', { class: 'fig-num' }, String(total)),
          h('span', { class: 'fig-foot' }, total ? bar : null, h('span', null, `Марко ${work.by.marko} · Назік ${work.by.nazik}`))),
        h('div', { class: 'fig', dataset: { fig: 'deadlines' } },
          h('span', { class: 'fig-label' }, label('Дедлайни за 7 днів', 'Дедлайни, 7 днів')),
          h('span', { class: 'fig-num' }, String(open)),
          h('span', { class: 'fig-foot' }, open ? spark : null, h('span', null, dlFoot))),
        h('div', { class: 'fig', dataset: { fig: 'waits' } },
          h('span', { class: 'fig-label' }, label('Чекаємо від клієнтів', 'Чекаємо')),
          h('span', { class: 'fig-num' }, String(f.waits.length)),
          h('span', { class: 'fig-foot' }, lw
            ? [h('span', { class: 'fig-long' }, `найдовше — ${lw.wait.days} ${U.plural(lw.wait.days, ['день', 'дні', 'днів'])}, ${NG.calendar.shortName(NG.orders.clientOf(lw.order))}`),
              h('span', { class: 'fig-short' }, `найдовше ${lw.wait.days} ${U.plural(lw.wait.days, ['день', 'дні', 'днів'])}`)]
            : 'ні від кого')),
        h('button', {
          type: 'button', class: 'fig fig-btn' + (un.works ? ' is-hot' : ''), dataset: { fig: 'unpaid' }, 'aria-haspopup': 'dialog',
          title: 'Хто ще не заплатив за здані роботи', onClick: () => openUnpaid()
        },
        h('span', { class: 'fig-label' }, 'Не оплачено'),
        h('span', { class: 'fig-num' }, moneyNum(un.sum)),
        h('span', { class: 'fig-foot' }, unFoot)))
    });
  }

  // ---------- «Не оплачено» — список (4.6, рішення Е2-17) ----------
  const PART = { theory: 'теорія', empirics: 'емпірика' };
  function unpaidRow(x, close) {
    const o = x.order;
    const work = NG.work.workLabel(o) + (x.part ? ', ' + PART[x.part] : '');
    const when = x.day ? `здано ${NG.tasks.dm(x.day)} · ${x.days} ${U.plural(x.days, ['день', 'дні', 'днів'])} тому` : 'здано';
    return h('a', { class: 'hun-row' + (x.late ? ' is-late' : ''), href: '#/orders/' + o.id, dataset: { order: o.id, part: x.part || '' }, onClick: close },
      h('span', { class: 'hun-main' },
        h('span', { class: 'hun-name' }, NG.orders.clientName(o)),
        h('span', { class: 'hun-sub' }, work),
        h('span', { class: 'hun-when' + (x.late ? ' text-hot' : '') }, when + (x.late ? ' · прострочено' : ''))),
      h('span', { class: 'hun-sum' },
        x.left == null ? h('span', { class: 'muted' }, 'ціну не вказано') : U.money(x.left, x.currency),
        x.status === 'partial' ? h('small', null, 'оплачено частково') : null));
  }
  function openUnpaid() {
    const un = HM().unpaid();
    const narrow = window.matchMedia('(max-width: 899px)').matches;
    let api = null;
    const close = () => api && api.close();
    const total = [un.sum.UAH ? U.money(un.sum.UAH, 'UAH') : '', un.sum.USD ? U.money(un.sum.USD, 'USD') : ''].filter(Boolean).join(' і ');
    const body = h('div', { class: 'hun' },
      narrow ? h('h2', { class: 'modal-title' }, 'Не оплачено') : null,
      h('p', { class: 'modal-text' }, 'Здані роботи й частини, за які ще не заплатили. Прострочено — минуло 2 дні від здачі.'),
      un.items.length ? h('div', { class: 'hun-list', role: 'list' }, un.items.map((x) => unpaidRow(x, close)))
        : h('p', { class: 'muted hun-empty' }, 'За всі здані роботи заплатили.'),
      un.items.length ? h('p', { class: 'hun-total' }, 'Разом: ', h('b', null, total || '—'), ` · ${un.works} ${U.plural(un.works, ['робота', 'роботи', 'робіт'])}`) : null);
    api = narrow
      ? NG.ui.sheet({ title: 'Не оплачено', body })
      : NG.ui.modal({ title: 'Не оплачено', body, className: 'modal-unpaid', footer: [NG.ui.button({ label: 'Закрити', onClick: () => api.close() })] });
  }

  // ---------- Тиждень (4.4) ----------
  function colorOf(e) { return e.who && e.who.length === 1 ? `var(--c-${e.who[0]})` : 'var(--accent)'; }
  function noteOf(e, today) {
    if (e.hot === 'overdue') return { text: e.day < today ? 'прострочено · ' + NG.tasks.dm(e.day, today) : 'прострочено', hot: true };
    const parts = [];
    if (e.hot === 'soon' && !e.time) parts.push(SOON[U.daysBetween(today, e.day)] || '');
    if (e.time) parts.push(e.time);
    if (e.note && e.type !== 'stage') parts.push(e.note);
    return { text: parts.filter(Boolean).join(' · '), hot: e.hot === 'soon' };
  }
  function who(e) { return (e.who || []).map((p) => NG.ui.avatar(p, { size: 'sm' })); }
  /** «золотий» біля клієнта замовлення (11.3, Е4-6: у сесію його роботу берете першою). */
  function gold(e) {
    if (!e.orderId || e.personal) return null;
    const o = NG.store.get('orders', e.orderId);
    return o ? NG.ratingUi.goldMark(o.clientId) : null;
  }
  /** Картка дня (комп’ютер): як у Календарі — смужка кольором виконавця, «горить». */
  function card(e, today) {
    const n = noteOf(e, today);
    const sub = e.type === 'stage' ? `${e.sub} · ${e.note}` : e.sub;
    return h('a', {
      class: 'cal-card hw-card cal-t-' + e.type + (e.hot ? ' is-hot' : ''), href: e.href, style: { '--pc': colorOf(e) },
      dataset: { ev: e.id }, title: [e.title, sub, n.text].filter(Boolean).join(' · ')
    },
    h('span', { class: 'cal-card-main' },
      h('span', { class: 'cal-card-title' }, h('span', { class: 'cal-card-title-t' }, e.title)),
      h('span', { class: 'cal-card-sub' }, sub, gold(e))),
    h('span', { class: 'cal-card-foot' },
      h('span', { class: 'cal-card-note' + (n.hot ? ' is-hot' : '') }, n.text || null),
      h('span', { class: 'cal-card-who' }, who(e))));
  }
  /** Рядок списку під днями (телефон). */
  function line(e, today) {
    const part = e.type === 'order' && e.note ? ', ' + e.note : '';
    const day = e.hot === 'overdue' ? (e.day < today ? 'прострочено' : e.time || 'прострочено')
      : `${HM().wdShort(e.day)} ${Number(e.day.slice(8))}` + (e.time ? ', ' + e.time : '');
    return h('a', { class: 'hw-line cal-t-' + e.type + (e.hot ? ' is-hot' : ''), href: e.href, style: { '--pc': colorOf(e) }, dataset: { ev: e.id } },
      h('span', { class: 'hw-line-main' },
        h('span', { class: 'hw-line-title' }, e.title + part),
        h('span', { class: 'hw-line-sub' }, ' · ' + (e.type === 'stage' ? `${e.sub}, ${e.note}` : e.sub))),
      gold(e), // поза рядком, який обрізається «…» — інакше на телефоні позначку не видно (етап 4, крок 5)
      h('span', { class: 'hw-line-day mono' }, day),
      h('span', { class: 'hw-line-who' }, who(e)));
  }
  function weekBlock(f) {
    const wk = f.week;
    const today = wk.today;
    const tag = (d) => {
      if (d === today) return h('span', { class: 'hw-tag' }, 'сьогодні');
      if (wk.dense.n >= 2 && d === wk.dense.day) return h('span', { class: 'hw-tag is-dense' }, 'щільно');
      return null;
    };
    const cols = h('div', { class: 'hw-cols' }, wk.days.map((d) => {
      const list = wk.by.get(d);
      return h('div', { class: 'hw-col' + (d === today ? ' is-today' : ''), dataset: { day: d } },
        h('div', { class: 'hw-col-head' }, h('span', { class: 'hw-num mono' }, String(Number(d.slice(8)))), h('span', { class: 'hw-wd' }, HM().wdShort(d)),
          tag(d), d === today && wk.dense.n >= 2 && d === wk.dense.day ? h('span', { class: 'hw-tag is-dense' }, 'щільно') : null),
        list.length ? list.map((e) => card(e, today)) : h('span', { class: 'hw-free' }, 'вільно'));
    }));
    // Телефон: рядок із 7 днів і список під ним (2.10)
    const strip = h('div', { class: 'hw-strip' }, wk.days.map((d) => {
      const list = wk.by.get(d);
      return h('a', {
        class: 'hw-day' + (d === today ? ' is-today' : ''), href: `#/calendar?d=${d}&v=month`, dataset: { day: d },
        'aria-label': U.dateHeading(d) + (list.length ? `, дедлайнів: ${list.length}` : ', вільно')
      },
      h('span', { class: 'hw-day-num mono' }, String(Number(d.slice(8)))),
      h('span', { class: 'hw-day-wd' }, HM().wdShort(d)),
      h('span', { class: 'hw-dots', 'aria-hidden': 'true' }, list.slice(0, 3).map((e) => h('span', { class: 'hw-dot' + (e.hot ? ' is-hot' : '') }))));
    }));
    const tomorrow = U.addDays(today, 1);
    const soon = wk.all.filter((e) => e.day <= tomorrow);
    const later = wk.all.filter((e) => e.day > tomorrow);
    const group = (title, list) => (list.length ? h('div', { class: 'hw-group' }, h('div', { class: 'hw-group-label' }, title), list.map((e) => line(e, today))) : null);
    const lines = h('div', { class: 'hw-lines' },
      wk.all.length ? [group('Сьогодні і завтра', soon), group('Далі', later)] : h('p', { class: 'hw-free' }, 'Тиждень вільний — дедлайнів немає.'));
    // Навантаження й найщільніший день
    const maxLoad = Math.max(1, wk.load.marko, wk.load.nazik);
    const load = (p) => h('span', { class: 'hw-load', dataset: { who: p } }, NG.ui.avatar(p, { size: 'sm' }),
      h('b', { class: 'mono' }, String(wk.load[p])), h('span', { class: 'hw-load-w' }, U.plural(wk.load[p], ['робота', 'роботи', 'робіт'])),
      h('span', { class: 'hw-load-bar', 'aria-hidden': 'true' }, h('span', { style: { '--pc': `var(--c-${p})`, width: Math.round((100 * wk.load[p]) / maxLoad) + '%' } })));
    const foot = h('div', { class: 'hw-foot' },
      h('span', { class: 'hw-foot-label' }, 'Навантаження тижня'),
      load('marko'), load('nazik'),
      h('span', { class: 'hw-dense' }, wk.dense.n ? ['Найщільніше — ', h('b', null, HM().dayName(wk.dense.day))] : 'Тиждень вільний'));
    return shell('week', {
      card: true, sub: 'дедлайни замовлень і частин',
      tools: h('a', { class: 'hb-link', href: `#/calendar?d=${today}&v=week` }, 'Календар', NG.icon('arrow', { size: 'sm' })),
      body: () => [cols, strip, lines, foot]
    });
  }

  // ---------- Задачі на сьогодні (4.3) ----------
  function tasksBlock(f) {
    const p = me();
    const partner = NG.dict.people[p].partner;
    const today = f.today;
    const mine = T().todayFor(p, today).sort(T().byUrgency);
    const done = T().all().filter((t) => T().forPerson(t, p) && T().doneOn(t, today)).sort(T().byStatusAtDesc);
    const theirs = T().all().filter((t) => t.to === partner && T().onToday(t, today)).sort(T().byUrgency);
    const fresh = T().newFor(p).filter((t) => t.from === partner).length;
    const toggle = h('button', {
      type: 'button', class: 'btn btn-sm task-partner-toggle hb-partner' + (showPartner ? ' is-on' : ''), 'aria-pressed': showPartner ? 'true' : 'false',
      dataset: { key: 'partner' }, onClick: () => { showPartner = !showPartner; document.dispatchEvent(new CustomEvent('ng:home-view')); }
    },
    h('span', null, `${showPartner ? 'Сховати' : 'Показати'} задачі ${ofPerson(partner)}`),
    NG.ui.avatar(partner, { size: 'sm' }),
    fresh ? h('span', { class: 'chip-new hb-fresh', title: `Нових задач від ${ofPerson(partner)}: ${fresh}` }, `${fresh} ${U.plural(fresh, ['нова', 'нові', 'нових'])}`) : null);
    return shell('tasks', {
      sub: 'мої і спільні',
      tools: toggle,
      body: () => [
        mine.length || done.length ? NG.tasksUi.list(mine.concat(done), { today }) : h('p', { class: 'muted hb-empty' }, 'На сьогодні задач немає.'),
        showPartner ? h('div', { class: 'hb-partner-block' },
          h('h3', { class: 'hb-subtitle' }, `Задачі ${ofPerson(partner)} на сьогодні`, h('span', { class: 'order-group-count mono' }, String(theirs.length))),
          theirs.length ? NG.tasksUi.list(theirs, { today }) : h('p', { class: 'muted hb-empty' }, `У ${ofPerson(partner)} на сьогодні задач немає.`)) : null
      ]
    });
  }

  // ---------- Чекаємо від клієнтів (4.5) ----------
  function initials(c) {
    if (!c) return '?';
    const a = (c.firstName || '').trim().charAt(0);
    const b = (c.lastName || '').trim().charAt(0);
    return (a + b).toUpperCase() || '?';
  }
  /** «Нагадати» (4.5): шаблон 5 з цим очікуванням — лише таблиця й план-графік, не особисті клієнти Марка. */
  function remindBtn(order, wait, c) {
    if (!(wait.what === 'table' || wait.what === 'plan') || !c || c.personal) return null;
    return h('button', {
      type: 'button', class: 'btn btn-sm hwt-remind', title: 'Шаблон 5: нагадування клієнтові',
      onClick: (e) => { e.preventDefault(); e.stopPropagation(); NG.tplWindow.open({ order: NG.store.get('orders', order.id) || order, tpl: 't5', wait: wait.id }); }
    }, 'Нагадати');
  }
  function waitsBlock(f) {
    const today = f.today;
    const row = ({ order, wait }) => {
      const c = NG.orders.clientOf(order);
      const left = wait.due ? U.daysBetween(today, wait.due) : null;
      const hot = wait.late || (left != null && left <= 2);
      const span = wait.days + Math.max(0, left || 0);
      const pct = wait.late ? 100 : span ? Math.round((100 * wait.days) / span) : 0;
      const dueText = wait.due ? (wait.late ? `мали до ${NG.tasks.dm(wait.due, today)}` : `до ${NG.tasks.dm(wait.due, today)}`) : 'без дати';
      return h('a', { class: 'hwt' + (hot ? ' is-hot' : ''), href: '#/orders/' + order.id, dataset: { order: order.id, wait: wait.id } },
        h('span', { class: 'hwt-ini', 'aria-hidden': 'true' }, initials(c)),
        h('span', { class: 'hwt-main' },
          h('span', { class: 'hwt-title' }, h('b', null, NG.calendar.shortName(c)), h('span', { class: 'hwt-what' }, ' · ' + wait.label),
            wait.early ? h('span', { class: 'hwt-early muted' }, wait.late ? ' · ранній тариф не діє' : ' · для раннього тарифу') : null),
          h('span', { class: 'hwt-foot' },
            h('span', { class: 'hwt-bar', 'aria-hidden': 'true' }, h('span', { style: { width: Math.max(4, pct) + '%' } })),
            h('span', { class: 'hwt-days' }, `${wait.days} ${U.plural(wait.days, ['день', 'дні', 'днів'])}`),
            h('span', { class: 'hwt-due' + (wait.late ? ' text-hot' : '') }, '· ' + dueText))),
        remindBtn(order, wait, c));
    };
    return shell('waits', {
      card: true,
      body: () => (f.waits.length ? h('div', { class: 'hwt-list' }, f.waits.map(row)) : h('p', { class: 'muted hb-empty' }, 'Ні від кого нічого не чекаємо.'))
    });
  }

  // ---------- Сезон запису (4.7) ----------
  const PD = () => NG.period;
  function seasonRow(x, today) {
    const P = NG.price;
    const lab = PD().label(x.pid);
    const val = P.periodValue(PD().markups(), x.pid);
    const n = x.next;
    // Доповнення до 4.7 (Марко, 07.12.2026): здача з роком у кожному рядку; якщо здача —
    // у наступному навчальному році (з 1 вересня), мітка «наступний навч. рік» і дати з роком
    const due = x.cycle.due;
    const nextYear = U.academicYear(due) > U.academicYear(today);
    const withYear = (iso) => `${P.mdLong(iso.slice(5))} ${iso.slice(0, 4)}`;
    const dueFoot = ['здача ', h('b', null, withYear(due))];
    let foot;
    if (PD().HOT.includes(x.pid)) {
      foot = dueFoot.concat(n ? ` · з ${PD().dm(n.day)} — ${n.id === 'very' ? PD().valueText('very') : `${PD().label(n.id)} ${P.periodValue(PD().markups(), n.id)}`}` : '');
    } else if (n) {
      foot = dueFoot.concat([` · ${P.periodValue(PD().markups(), n.id)} з `, h('b', null, nextYear ? withYear(n.day) : P.mdLong(n.day.slice(5))), ` · ще ${n.days} ${U.plural(n.days, ['день', 'дні', 'днів'])}`]);
    } else foot = dueFoot;
    const segs = x.segs.map((sg) => h('span', {
      class: 'hz-seg season-' + sg.id + (sg.id === x.pid ? ' is-now' : ''), style: { flexGrow: String(sg.share) },
      title: `${U.cap(PD().label(sg.id))}: ${U.dateShort(sg.from)} – ${U.dateShort(sg.to)}`
    }));
    return h('div', { class: 'hz-row' + (nextYear ? ' is-next-year' : ''), dataset: { group: x.group.id, period: x.pid, due, nextYear: nextYear ? '1' : '' } },
      h('div', { class: 'hz-head' },
        h('span', { class: 'hz-name' },
          h('span', { class: 'hz-title' }, x.group.label),
          nextYear ? h('span', { class: 'hz-next', title: `Здача ${withYear(due)} — наступний навчальний рік` }, 'наступний навч. рік') : null),
        h('span', { class: 'hz-pill season-' + x.pid }, `${lab} · ${val}`)),
      h('div', { class: 'hz-bar', role: 'img', 'aria-label': `${x.group.label}${nextYear ? ', наступний навчальний рік' : ''}, здача ${withYear(due)}: сьогодні ${lab}, ${val}` },
        segs, h('span', { class: 'hz-now', style: { left: (x.pos * 100).toFixed(2) + '%' }, title: 'сьогодні, ' + U.dateShort(today) })),
      h('div', { class: 'hz-foot muted' }, foot));
  }
  function seasonBlock(f) {
    return shell('season', {
      sub: 'яка націнка діє сьогодні',
      body: () => {
        if (!PD().ready()) {
          return h('p', { class: 'muted hb-empty' }, 'Націнок ще немає: їх додає стартовий вміст (Налаштування → Копії → «Завантажити стартовий вміст»).');
        }
        const rows = PD().groups().map((g) => PD().season(g, f.today)).filter(Boolean);
        const m = PD().markups();
        return h('div', { class: 'hz' }, rows.map((x) => seasonRow(x, f.today)),
          h('div', { class: 'legend season-legend hz-legend' }, NG.price.PERIODS.map((x) => h('span', { class: 'legend-item', dataset: { period: x.id } },
            NG.priceUi.dot(x.id), x.label + ' ' + NG.price.periodValue(m, x.id)))));
      }
    });
  }

  // ---------- Гроші коротко (4.8) ----------
  const MON3 = ['січ', 'лют', 'бер', 'кві', 'тра', 'чер', 'лип', 'сер', 'вер', 'жов', 'лис', 'гру'];
  const has = (v) => Math.round(Number(v) * 100) !== 0;
  let incomeSel = null; // обраний місяць графіка (до перезавантаження)
  function debtRow(d, p) {
    const side = (x) => (x === 'kasa' ? h('span', { class: 'hm-kasa', title: 'Каса' }, NG.icon('wallet', { size: 'sm' })) : NG.ui.avatar(x, { size: 'sm' }));
    const toText = d.to === 'kasa' ? 'у касу' : d.to === p ? 'тобі' : (d.to === 'marko' ? 'Марку' : 'Назіку');
    return h('div', { class: 'hm-debt', role: 'listitem', dataset: { from: d.from, to: d.to, cur: d.cur } },
      side(d.from), h('span', { class: 'hm-arrow', 'aria-hidden': 'true' }, '→'), d.to === 'kasa' ? null : side(d.to),
      h('span', { class: 'hm-to' }, toText), h('strong', { class: 'hm-sum mono' }, U.money(d.amount, d.cur)));
  }
  function moneyBlock(f) {
    return shell('money', {
      sub: 'гривні й долари окремо',
      tools: h('a', { class: 'hb-link', href: '#/finance' }, 'Фінанси', NG.icon('arrow', { size: 'sm' })),
      body: () => {
        const p = me();
        const ready = NG.store.loaded('money') && NG.store.loaded('expenses');
        if (!ready) return h('p', { class: 'muted hb-empty' }, 'Завантажую гроші…');
        // Розрахунки (16.5)
        const s = NG.wallets.summary();
        const mine = s.debts.find((d) => d.from === p) || s.debts.find((d) => d.to === p) || s.debts[0];
        const colDebts = h('div', { class: 'hm-col hm-debts-col' },
          h('div', { class: 'hm-label' }, 'Розрахунки'),
          s.debts.length ? h('div', { class: 'hm-debts', role: 'list' }, s.debts.map((d) => debtRow(d, p))) : h('p', { class: 'muted hm-none' }, 'Усі розрахунки закрито.'),
          s.debts.length ? NG.ui.button({ label: 'Передав', icon: 'check', size: 'sm', className: 'hm-transfer', onClick: () => NG.financeForms.openTransfer(mine) }) : null);
        // Каса, резерв, режим, чорний день (15, 16.6)
        let colKasa;
        if (!NG.kasa.ready()) {
          colKasa = h('div', { class: 'hm-col hm-kasa-col' }, h('div', { class: 'hm-label' }, 'Каса'),
            h('p', { class: 'muted hm-none' }, 'Розподіл каси з’явиться після стартового вмісту (Налаштування → Копії).'));
        } else {
          const rs = NG.kasa.reserveState();
          if (!rs.rate && has(rs.reserve.USD)) NG.rates.get(U.today()).then(() => document.dispatchEvent(new CustomEvent('ng:home-view'))).catch(() => {});
          const k = rs.pots.kasa;
          const bd = rs.pots.blackDay;
          const pend = NG.kasa.pendingMonth();
          const resText = has(rs.reserve.USD) ? `${U.money(rs.reserve.UAH, 'UAH')} + ${U.money(rs.reserve.USD, 'USD')}` : U.money(rs.reserve.UAH, 'UAH').replace(/ грн$/, '');
          colKasa = h('div', { class: 'hm-col hm-kasa-col' },
            h('div', { class: 'hm-label' }, 'Каса'),
            h('div', { class: 'hm-kasa-num' }, h('span', { class: 'hm-big mono' + (k.UAH < 0 ? ' is-neg' : '') }, (k.UAH < 0 ? '−' : '') + U.money(Math.abs(k.UAH), 'UAH').replace(/ грн$/, '')), h('small', null, 'грн'),
              has(k.USD) ? h('small', { class: 'hm-cur2 mono' }, (k.USD < 0 ? '− ' : '+ ') + U.money(Math.abs(k.USD), 'USD')) : null),
            h('div', { class: 'hm-res muted' }, 'Резерв ', h('span', { class: 'hm-res-val' }, resText), ` з ${U.money(rs.limit.value, 'UAH')}`),
            h('div', { class: 'hm-bar', role: 'img', 'aria-label': `Резерв заповнено на ${Math.floor(rs.pct)}%` }, h('span', { style: { width: rs.pct.toFixed(1) + '%' } })),
            h('div', { class: 'hm-mode muted', dataset: { mode: rs.mode } },
              h('span', { class: 'hm-mode-name' }, rs.full ? 'Звичайний розподіл' : 'Економний розподіл'), rs.full ? ': резерв заповнений' : ', поки резерв не повний',
              ` · чорний день ${['UAH', 'USD'].filter((c) => has(bd[c])).map((c) => U.money(bd[c], c)).join(' і ') || '0 грн'}`),
            pend ? h('a', { class: 'hb-link hm-close', href: '#/finance/kasa' }, `Час закрити ${NG.kasa.monthWord(pend)}`, NG.icon('arrow', { size: 'sm' })) : null);
        }
        // Дохід за 6 місяців (Е3-16)
        const cur = U.ls.get('home.incomeCur', 'UAH') === 'USD' ? 'USD' : 'UAH';
        const list = HM().incomeMonths(6, f.today);
        if (!incomeSel || !list.some((x) => x.month === incomeSel)) incomeSel = list[list.length - 1].month;
        const max = Math.max(...list.map((x) => Math.max(0, x[cur])));
        const valText = (v) => (cur === 'UAH' ? U.num(Math.round(v / 100) / 10) : U.num(Math.round(v)));
        const sel = list.find((x) => x.month === incomeSel);
        const colIncome = h('div', { class: 'hm-col hm-income-col' },
          h('div', { class: 'hm-label hm-income-head' }, cur === 'UAH' ? 'Дохід, тис. грн' : 'Дохід, $',
            h('div', { class: 'segmented hm-cur-seg', role: 'radiogroup', 'aria-label': 'Валюта графіка' }, [['UAH', 'грн'], ['USD', '$']].map(([c, l]) => h('button', {
              type: 'button', role: 'radio', class: c === cur ? 'is-active' : '', 'aria-checked': c === cur ? 'true' : 'false', dataset: { key: 'inc-' + c, value: c },
              onClick: () => { U.ls.set('home.incomeCur', c); document.dispatchEvent(new CustomEvent('ng:home-view')); }
            }, l)))),
          h('div', { class: 'hm-bars', role: 'list' }, list.map((x) => {
            const v = Math.max(0, x[cur]);
            return h('button', {
              type: 'button', class: 'hm-bar-col' + (x.month === incomeSel ? ' is-sel' : ''), role: 'listitem', dataset: { month: x.month, key: 'inc-m-' + x.month },
              'aria-label': `${NG.expenses.monthName(x.month)}: ${U.money(x.UAH, 'UAH')} і ${U.money(x.USD, 'USD')}`,
              onClick: () => { incomeSel = x.month; document.dispatchEvent(new CustomEvent('ng:home-view')); }
            },
            h('span', { class: 'hm-bar-val mono' }, v ? valText(v) : '0'),
            h('span', { class: 'hm-bar-box' }, h('span', { class: 'hm-bar-fill', style: { height: (max > 0 ? Math.max(v ? 4 : 0, v / max * 100) : 0).toFixed(1) + '%' } })),
            h('span', { class: 'hm-bar-mon' }, MON3[Number(x.month.slice(5)) - 1]));
          })),
          h('div', { class: 'hm-income-sum muted' }, `${NG.kasa.monthWord(sel.month)}: ${U.money(sel.UAH, 'UAH')} і ${U.money(sel.USD, 'USD')}`));
        return h('div', { class: 'hm' }, colDebts, colKasa, colIncome);
      }
    });
  }

  const bonusBlock = (f) => NG.homeBonus.block(f, shell);
  const RENDER = { figures: figuresBlock, week: weekBlock, season: seasonBlock, tasks: tasksBlock, waits: waitsBlock, money: moneyBlock, bonus: bonusBlock };

  // ---------- Цитата дня (22.1, 4.9) ----------
  /** Цитата дня або null (цитат у базі немає). Не кнопка й не посилання; у «Налаштувати Головну» її немає (4.11). */
  function quoteEl(day) {
    const q = NG.quotes ? NG.quotes.forDay(day) : null;
    if (!q) return null;
    const author = String(q.author || '').trim();
    return h('figure', { class: 'home-quote' + (NG.quotes.isLong(q) ? ' is-long' : ''), dataset: { q: q.id, n: String(q.n) } },
      h('blockquote', { class: 'hq-text' }, NG.quotes.lines(q.text).map((l) => h('span', { class: 'hq-line' }, l))),
      h('figcaption', { class: 'hq-src' + (author ? '' : ' is-anon') },
        author ? h('span', { class: 'hq-author' }, author) : null,
        h('span', { class: 'hq-label' }, author ? ' · цитата дня' : 'цитата дня')));
  }

  // ---------- Сторінка ----------
  function summaryEl(f) {
    return HM().summary(f).map((x) => (x.strong ? h('b', null, x.t) : x.hot ? h('span', { class: 'text-hot home-hot' }, x.t) : x.t));
  }

  function render(container) {
    const head = h('header', { class: 'home-head' });
    const blocks = h('div', { class: 'home-blocks' });

    function draw() {
      const p = me();
      if (!p) return;
      const focusKey = document.activeElement && container.contains(document.activeElement) ? document.activeElement.dataset.key : null;
      const now = Date.now();
      const today = U.kyivDay(now);
      const loaded = ['orders', 'tasks', 'clients'].every((n) => NG.store.loaded(n));
      const f = loaded ? HM().figures(p, now) : null;
      NG.ui.mount(head,
        h('p', { class: 'home-date' }, U.dateHeading(today)),
        h('h1', { class: 'home-hello' }, `${HM().greeting(now)}, ${NG.dict.people[p].name}`),
        h('p', { class: 'home-summary' }, f ? summaryEl(f) : 'Завантажую…'),
        h('button', { type: 'button', class: 'btn home-tune', dataset: { key: 'tune' }, onClick: () => NG.homeSettings.open() }, NG.icon('sliders', { size: 'sm' }), h('span', null, 'Налаштувати Головну')),
        quoteEl(today));
      head.classList.toggle('has-quote', !!head.querySelector('.home-quote'));
      if (!f) {
        NG.ui.mount(blocks, h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую Головну…')));
        return;
      }
      const ids = HM().visible();
      if (!ids.length) {
        NG.ui.mount(blocks, h('div', { class: 'empty' }, h('div', { class: 'empty-title' }, 'Усі блоки вимкнені'),
          h('p', { class: 'muted' }, 'Увімкни потрібні в «Налаштувати Головну».')));
        return;
      }
      NG.ui.mount(blocks, HM().rows(ids).map((r) => {
        const sizes = r.map((id) => HM().block(id).size);
        const cls = r.length === 2 ? (sizes[0] === 'wide' ? ' is-pair is-wn' : ' is-pair is-nw') : '';
        return h('div', { class: 'home-row' + cls }, r.map((id) => RENDER[id](f)));
      }));
      if (focusKey) {
        const again = container.querySelector(`[data-key="${focusKey}"]`);
        if (again) again.focus();
      }
    }

    NG.ui.mount(container, h('div', { class: 'home' }, head, blocks));
    draw();

    const offs = ['orders', 'tasks', 'clients', 'settings', 'money', 'expenses'].map((n) => NG.store.on(n, draw));
    const offS = NG.session.on((st, what) => { if (what === 'people') draw(); });
    const timer = setInterval(draw, 5 * 60 * 1000); // «горить» і привітання залежать від часу
    document.addEventListener('ng:daychange', draw);
    document.addEventListener('ng:home-view', draw);
    return () => {
      offs.forEach((x) => x()); offS(); clearInterval(timer);
      document.removeEventListener('ng:daychange', draw);
      document.removeEventListener('ng:home-view', draw);
    };
  }

  NG.router.register('home', { render });
  NG.homeUi = { render, openUnpaid, shell, figuresBlock, weekBlock, seasonBlock, tasksBlock, waitsBlock, moneyBlock, bonusBlock };
})(window.NG);
