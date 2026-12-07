/* ==========================================================================
   js/calendar/events.js — що показує Календар (ТЗ 7.1, рішення Е2-2, Е2-11):
   розрахунки без екранів (екран — js/pages/calendar.js; далі — й «Тиждень»
   на Головній, крок 4).

   Події дня — events(from, to) → [{ id, type, day, time, cls, title, sub,
   note, href, who, done, hot, dim, … }]:
   • order — дедлайн замовлення; у повних пакетах бакалаврської й магістерської
     (8.4) — окремо теорія (дедлайн етапу «теорія») й емпірика (дедлайн
     замовлення). «Не відбулось» і скасовані не показуються;
   • stage — етапи курсових і дипломів із дедлайном (рішення Е2-2), з назвою
     етапу; «здача» — це дедлайн замовлення, теорія повного пакета — частина;
   • task — задачі з дедлайном (скасовані — ні);
   • reminder — щорічні нагадування (7.2), видно й заздалегідь; коли CRM
     поставила задачу нагадування — замість нього видно саму задачу.
   • season — дати сезону (етап 3, крок 2; рішення Е2-7): з якого дня діє
     кожен період запису (13.2) — для курсової 2–3 курсу і магістратури,
     курсової 4 курсу, емпірик (js/price/period.js); у фільтрі — «спільні».
   Фільтр «мої / спільні / партнера» (рішення Е2-11): cls — mine (задачі мені,
   замовлення й етапи, які виконую я), shared (задачі обом, щорічні
   нагадування), partner (задачі партнерові, замовлення, які виконує він).
   «Горить» (2.8): прострочене або дедлайн у найближчі 48 годин, поки не
   виконано (як у замовленнях і задачах).
   Оновлено: 07.12.2026 · Етап 3, крок 2
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const O = () => NG.orders;
  const W = () => NG.work;
  const T = () => NG.tasks;
  const R = () => NG.reminders;
  const me = () => NG.session.state.person;
  const RANK = { order: 0, stage: 1, task: 2, reminder: 3, season: 4 };
  const HIDDEN = ['failed', 'cancelled'];

  /** «Олена К.» — ім’я й перша літера прізвища, як на макеті. */
  function shortName(c) {
    if (!c || c.deletedAt) return 'Клієнт не знайдений';
    const first = (c.firstName || '').trim();
    const last = (c.lastName || '').trim();
    if (first && last) return `${first} ${last.charAt(0)}.`;
    return first || last || NG.clients.fullName(c);
  }
  /** Чий запис: mine | partner | shared. */
  function clsOfPerson(p) {
    const i = me();
    if (p === i) return 'mine';
    if (NG.dict.people[p]) return 'partner';
    return 'shared';
  }
  function clsOfTask(t) {
    if (t.to === 'both') return 'shared';
    return clsOfPerson(t.to);
  }

  // ---------- Замовлення й етапи ----------
  function orderEvents(o, from, to, now, out) {
    if (HIDDEN.includes(o.status)) return;
    const c = O().clientOf(o);
    const name = shortName(c);
    const work = W().workLabel(o);
    const open = O().TO_SUBMIT.includes(o.status);
    const dim = o.status === 'postponed';
    const cls = clsOfPerson(o.executor);
    const base = { orderId: o.id, href: '#/orders/' + o.id, who: NG.dict.people[o.executor] ? [o.executor] : [], cls, dim, personal: !!(c && c.personal) };
    const two = W().isTwoPart(o);
    const add = (e) => { if (e.day && e.day >= from && e.day <= to) out.push(Object.assign({}, base, e)); };
    const hotOf = (date, time, done) => {
      if (!open || done || !date) return null;
      const x = O().deadlineHot(date, time, now, '');
      return x ? x.id : null;
    };

    if (two) {
      const thDay = W().partDeadline(o, 'theory');
      const thDone = W().partDone(o, 'theory');
      add({ id: `o-${o.id}-theory`, type: 'order', part: 'theory', day: thDay, time: '', title: work, sub: name, note: 'теорія', done: thDone, hot: hotOf(thDay, '', thDone) });
      const emDone = W().SUBMITTED.includes(o.status);
      add({ id: `o-${o.id}-empirics`, type: 'order', part: 'empirics', day: o.deadline || '', time: o.deadlineTime || '', title: work, sub: name, note: 'емпірика', done: emDone, hot: hotOf(o.deadline, o.deadlineTime, emDone) });
    } else {
      const done = W().SUBMITTED.includes(o.status);
      add({ id: `o-${o.id}`, type: 'order', part: null, day: o.deadline || '', time: o.deadlineTime || '', title: work, sub: name, note: '', done, hot: hotOf(o.deadline, o.deadlineTime, done) });
    }

    // Етапи з дедлайном (Е2-2)
    W().stagesOf(o).forEach((s) => {
      if (!s.on || !s.deadline || s.tied || (two && s.id === 'theory')) return;
      const done = !!s.done;
      add({ id: `s-${o.id}-${s.id}`, type: 'stage', stage: s.id, day: s.deadline, time: '', title: `Етап «${s.label}»`, sub: name, note: work, done, hot: hotOf(s.deadline, '', done) });
    });
  }

  // ---------- Задачі ----------
  function taskEvent(t, today) {
    if (!t.deadline || t.status === 'cancelled') return null;
    const open = T().isOpen(t);
    const dl = T().deadlineInfo(t, today);
    const link = T().linkShort(t);
    return {
      id: 't-' + t.id, type: 'task', taskId: t.id, day: t.deadline, time: '', href: '#/tasks/' + t.id,
      title: t.title, sub: link || (t.reminder ? 'щорічне нагадування' : 'задача'), note: open ? T().statusText(t) : t.status === 'done' ? 'виконано' : T().statusText(t),
      who: T().whoOf(t), cls: clsOfTask(t), done: t.status === 'done', dim: t.status === 'postponed',
      hot: open && dl && dl.hot ? (dl.overdue ? 'overdue' : 'soon') : null, reminder: t.reminder ? t.reminder.id : null, isNew: T().isNew(t)
    };
  }

  // ---------- Щорічні нагадування ----------
  function reminderEvents(from, to, today, out) {
    R().occurrences(from, to).forEach(({ r, day }) => {
      if (r.kind === 'task') {
        const t = NG.store.get('tasks', R().taskId(r.id, day));
        if (t && !t.deletedAt && t.deadline && t.status !== 'cancelled') return; // видно саму задачу
      }
      out.push({
        id: `r-${r.id}-${day}`, type: 'reminder', reminder: r.id, day, time: '',
        href: r.kind === 'auto' ? '#/clients' : '#/settings/nahaduvannia',
        title: r.title, sub: r.kind === 'auto' ? 'CRM робить це сама' : 'щорічне нагадування',
        note: R().mdLabel(day.slice(5)), who: [], auto: true, cls: 'shared', done: false, hot: null, dim: day < today
      });
    });
  }

  // ---------- Дати сезону (7.1, 13.2) ----------
  function seasonEvents(from, to, today, out) {
    if (!NG.period || !NG.period.ready()) return;
    NG.period.dates(from, to).forEach((x) => {
      const P = NG.period;
      out.push({
        id: `p-${x.group.id}-${x.pid}-${x.day}`, type: 'season', period: x.pid, day: x.day, time: '', href: '#/price',
        title: x.group.label, sub: `сезон запису · здача ${NG.work.dueLabel(x.due)}`,
        note: `${x.pid === 'early' ? 'ранній запис' : P.label(x.pid)}, ${P.valueText(x.pid)}`,
        color: `var(--season-${x.pid})`, who: [], cls: 'shared', done: false, hot: null, dim: x.day < today
      });
    });
  }

  /** Події з from по to (включно). opts.show — { mine, shared, partner } (фільтр), opts.now. */
  function events(from, to, opts) {
    const o = opts || {};
    const now = o.now == null ? Date.now() : o.now;
    const today = U.kyivDay(now);
    const out = [];
    NG.store.list('orders').forEach((x) => orderEvents(x, from, to, now, out));
    NG.store.list('tasks').forEach((t) => {
      if (!t.deadline || t.deadline < from || t.deadline > to) return;
      const e = taskEvent(t, today);
      if (e) out.push(e);
    });
    reminderEvents(from, to, today, out);
    seasonEvents(from, to, today, out);
    const show = o.show;
    return out.filter((e) => !show || show[e.cls] !== false).sort(byDay);
  }

  function byDay(a, b) {
    if (a.day !== b.day) return a.day < b.day ? -1 : 1;
    const ta = a.time || '99:99';
    const tb = b.time || '99:99';
    if (ta !== tb) return ta < tb ? -1 : 1;
    if (RANK[a.type] !== RANK[b.type]) return RANK[a.type] - RANK[b.type];
    return String(a.title).localeCompare(String(b.title), 'uk');
  }

  /** Події, згруповані за днем: Map(день → [події]). */
  function byDate(list) {
    const m = new Map();
    list.forEach((e) => { if (!m.has(e.day)) m.set(e.day, []); m.get(e.day).push(e); });
    return m;
  }

  // ---------- Сітка ----------
  /** Понеділок тижня, у якому день iso. */
  function monday(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay() || 7;
    return U.addDays(iso, 1 - dow);
  }
  /** Дні місяця для сітки: з понеділка першого тижня по неділю останнього. */
  function monthGrid(y, m) {
    const first = `${y}-${U.pad(m)}-01`;
    const last = U.addDays(`${m === 12 ? y + 1 : y}-${U.pad(m === 12 ? 1 : m + 1)}-01`, -1);
    const start = monday(first);
    const end = U.addDays(monday(last), 6);
    const days = [];
    for (let d = start; d <= end; d = U.addDays(d, 1)) days.push(d);
    return { first, last, start, end, days };
  }
  const weekDays = (iso) => { const s = monday(iso); return Array.from({ length: 7 }, (_, i) => U.addDays(s, i)); };

  NG.calendar = { events, byDate, byDay, monday, monthGrid, weekDays, shortName, clsOfPerson, clsOfTask };
})(window.NG);
