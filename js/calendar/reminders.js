/* ==========================================================================
   js/calendar/reminders.js — щорічні нагадування (ТЗ 7.2, 5.2, 25; рішення
   Е2-6, Е2-12, Е2-13). Тут лише розрахунки й створення задач, без екранів:
   Налаштування → «Нагадування» — js/pages/settings-reminders.js, Календар —
   js/pages/calendar.js, сповіщення — js/alerts.js.

   Нагадування й дати за замовчуванням (7.2):
   • 25 серпня — розіслати шаблон 10 «Перед новим семестром» клієнтам із
     фільтра «Кому скоро курсова»;
   • 13 вересня — за тиждень до кінця раннього запису на курсову 4 курсу
     нагадати тим, хто питав, але ще не записався;
   • 23 листопада — те саме для курсових 2–3 курсу й курсової магістратури;
   • 24 грудня — те саме для емпірики бакалаврської;
   • 23 червня — те саме для емпірики магістерської;
   • 1 вересня — перехід клієнтів на наступний курс (CRM робить це сама;
     дата теж змінюється, лише серпень чи вересень — рішення Е2-12).
   Дати спільні для обох: документ settings/reminders, поле dates
   ({ semester: 'ММ-ДД', … }; чого там немає — за замовчуванням).

   У свій день CRM ставить спільну задачу від CRM (рішення Е2-6): кому —
   обом, дедлайн — цей день, поле reminder { id, day, due } — для списку.
   Номер задачі сталий (r-нагадування-рік), а створюється вона транзакцією,
   тож навіть коли CRM відкрита в обох — задача одна. Якщо того дня CRM
   ніхто не відкрив — задача з’являється при першому відкритті протягом
   7 днів; пізніше — уже ні (на ранній запис тоді вже пізно).

   Список у задачі (рішення Е2-13 — «за сезоном»):
   • 25 серпня — клієнти з фільтра «Кому скоро курсова»;
   • решта — запити «не відбулось» відповідної роботи з найближчою «Здача до»
     (першою після дня нагадування), чиї клієнти ще не записалися — немає
     замовлення тієї самої роботи з тією самою «Здача до» (крім «не відбулось»):
     13.09 — бакалаврська, крім empirica only (здача теорії 1 листопада);
     23.11 — 2–3 курс і магістерська, крім empirica only (1 травня);
     24.12 — бакалаврська empirica only (1 травня);
     23.06 — магістерська empirica only (1 листопада).
     Якщо в запиті «Здача до» не вказано — береться та, яку CRM запропонувала б
     за датою запису (13.4а; пакет не обрано — як theory only).
   Оновлено: 05.12.2026 · Етап 2, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const W = () => NG.work;
  const C = () => NG.clients;
  const DOC = 'reminders';
  const WINDOW = 7; // днів після дня нагадування, поки задачу ще ставимо

  const MONTHS = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
  const MONTHS_LOC = ['січні', 'лютому', 'березні', 'квітні', 'травні', 'червні', 'липні', 'серпні', 'вересні', 'жовтні', 'листопаді', 'грудні'];
  const MONTHS_NOM = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
  const DAYS_IN = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]; // лютий — 28, щоб дата була щороку

  // Порядок і тексти — як у ТЗ 7.2
  const LIST = [
    {
      id: 'semester', md: '08-25', kind: 'task', list: 'soon',
      title: 'Розіслати шаблон 10 «Перед новим семестром»',
      text: 'Розіслати шаблон 10 «Перед новим семестром» клієнтам із фільтра «Кому скоро курсова».',
      short: 'Клієнтам із фільтра «Кому скоро курсова».'
    },
    {
      id: 'bachelorTheory', md: '09-13', kind: 'task', list: 'failed', due: '11-01',
      title: 'Нагадати про ранній запис: курсова 4 курсу',
      text: 'За тиждень до кінця раннього запису на курсову 4 курсу нагадати тим, хто питав, але ще не записався.',
      work: 'бакалаврська (курсова 4 курсу і повні пакети), крім empirica only'
    },
    {
      id: 'courseMay', md: '11-23', kind: 'task', list: 'failed', due: '05-01',
      title: 'Нагадати про ранній запис: курсові 2–3 курсу й курсова магістратури',
      text: 'За тиждень до кінця раннього запису на курсові 2–3 курсу й курсову магістратури нагадати тим, хто питав, але ще не записався.',
      work: 'курсові 2–3 курсу й магістерська, крім empirica only'
    },
    {
      id: 'bachelorEmp', md: '12-24', kind: 'task', list: 'failed', due: '05-01',
      title: 'Нагадати про ранній запис: емпірика бакалаврської',
      text: 'За тиждень до кінця раннього запису на емпірику бакалаврської нагадати тим, хто питав, але ще не записався.',
      work: 'бакалаврська empirica only'
    },
    {
      id: 'masterEmp', md: '06-23', kind: 'task', list: 'failed', due: '11-01',
      title: 'Нагадати про ранній запис: емпірика магістерської',
      text: 'За тиждень до кінця раннього запису на емпірику магістерської нагадати тим, хто питав, але ще не записався.',
      work: 'магістерська empirica only'
    },
    {
      id: 'rollover', md: '09-01', kind: 'auto', months: ['08', '09'],
      title: 'Перехід клієнтів на наступний курс',
      text: 'Перехід клієнтів на наступний курс — CRM робить це сама.',
      short: 'Курс +1, крім «Не переводити»; після 4 курсу CRM питає про магістратуру. Лише серпень чи вересень.'
    }
  ];
  const byId = (id) => LIST.find((r) => r.id === id) || null;

  // ---------- Дати ----------
  /** '08-25' → '25 серпня'. */
  function mdLabel(md) {
    if (!/^\d\d-\d\d$/.test(md || '')) return '';
    return `${Number(md.slice(3))} ${MONTHS[Number(md.slice(0, 2)) - 1]}`;
  }
  /** Чи можна таку дату поставити нагадуванню: { ok } або { error }. */
  function check(id, md) {
    const r = byId(id);
    if (!r) return { error: 'Немає такого нагадування.' };
    if (!/^\d\d-\d\d$/.test(md || '')) return { error: 'Обери день і місяць.' };
    const m = Number(md.slice(0, 2));
    const d = Number(md.slice(3));
    if (m < 1 || m > 12 || d < 1) return { error: 'Обери день і місяць.' };
    if (d > DAYS_IN[m - 1]) return { error: m === 2 ? 'У лютому — не пізніше 28 числа (щоб дата була щороку).' : `У ${MONTHS_LOC[m - 1]} лише ${DAYS_IN[m - 1]} днів.` };
    if (r.months && !r.months.includes(md.slice(0, 2))) return { error: 'Перехід на наступний курс — лише в серпні або вересні (початок навчального року).' };
    return { ok: true };
  }
  const doc = () => NG.store.get('settings', DOC);
  /** Дата нагадування 'ММ-ДД': з налаштувань або за замовчуванням (7.2). */
  function md(id) {
    const r = byId(id);
    const v = ((doc() || {}).dates || {})[id];
    return v && check(id, v).ok ? v : r ? r.md : '';
  }
  const dates = () => Object.fromEntries(LIST.map((r) => [r.id, md(r.id)]));
  const isDefault = (id) => md(id) === (byId(id) || {}).md;

  /** Змінити дату (спільна для обох): запис в історію документа. */
  async function setDate(id, value) {
    const ok = check(id, value);
    if (!ok.ok) return ok;
    const before = md(id);
    if (before === value) return { ok: true, same: true };
    try {
      if (!doc()) await NG.store.createMissing('settings', [{ id: DOC, data: { dates: {} } }]);
    } catch (e) {
      NG.ui.toast('Не вдалося зберегти: потрібен інтернет' + (e && e.code ? ` (${e.code})` : '') + '.', { type: 'error' });
      return { error: 'Не вдалося зберегти.' };
    }
    NG.store.update('settings', DOC, { ['dates.' + id]: value }, NG.store.entry('edit', [{ f: 'dates.' + id, from: before, to: value }]));
    return { ok: true };
  }

  /** День нагадування в році year: 'РРРР-ММ-ДД'. */
  const dayIn = (id, year) => `${year}-${md(id)}`;
  /** Усі дні нагадувань від from до to (включно): [{ r, day }]. */
  function occurrences(from, to, ids) {
    const out = [];
    const y0 = Number(from.slice(0, 4));
    const y1 = Number(to.slice(0, 4));
    LIST.forEach((r) => {
      if (ids && !ids.includes(r.id)) return;
      for (let y = y0; y <= y1; y++) {
        const day = dayIn(r.id, y);
        if (day >= from && day <= to) out.push({ r, day });
      }
    });
    return out.sort((a, b) => a.day.localeCompare(b.day));
  }
  /** Останній день нагадування, не пізніше за today. */
  function lastDay(id, today) {
    const y = Number(today.slice(0, 4));
    const d = dayIn(id, y);
    return d <= today ? d : dayIn(id, y - 1);
  }
  /** Нагадування, чий день настав (сьогодні або протягом останніх 7 днів): [{ r, day }]. */
  function dueNow(todayIn) {
    const today = todayIn || U.today();
    return LIST.map((r) => ({ r, day: lastDay(r.id, today) }))
      .filter((x) => U.daysBetween(x.day, today) < WINDOW);
  }
  /** Номер задачі нагадування: один на рік. */
  const taskId = (id, day) => `r-${id}-${day.slice(0, 4)}`;

  // ---------- Список: хто питав і ще не записався (рішення Е2-13) ----------
  /** Найближча «Здача до» після дня нагадування: перше 1 травня / 1 листопада, пізніше за day. */
  function target(id, day) {
    const r = byId(id);
    if (!r || !r.due) return '';
    const y = Number(day.slice(0, 4));
    const d = `${y}-${r.due}`;
    return d > day ? d : `${y + 1}-${r.due}`;
  }
  /** До якого нагадування належить курсова (за рівнем і пакетом). */
  function workOf(o) {
    if (!o || o.kind !== 'course') return '';
    const p = o.pkg || '';
    if (o.level === 'bachelor') return p === 'empirics' ? 'bachelorEmp' : 'bachelorTheory';
    if (o.level === 'master') return p === 'empirics' ? 'masterEmp' : 'courseMay';
    if (o.level === 'c2' || o.level === 'c3') return 'courseMay';
    return '';
  }
  /** «Здача до» замовлення чи запиту; не вказано — як запропонувала б CRM за датою запису (13.4а). */
  function dueOf(o) {
    if (o.dueBy) return o.dueBy;
    if (!o.level) return '';
    const p = W().proposeDue(o.level, o.pkg || 'theory', NG.store.get('clients', o.clientId), o.recordDate || U.kyivDay(o.createdAt) || U.today());
    return p ? p.date : '';
  }
  const alive = (o) => { const c = NG.store.get('clients', o.clientId); return !!c && !c.deletedAt; };

  /** Запити «не відбулось» для нагадування id з «Здача до» due, клієнти яких ще не записалися. */
  function failedList(id, due) {
    const orders = NG.store.list('orders').filter((o) => alive(o) && workOf(o) === id && dueOf(o) === due);
    const signed = new Set(orders.filter((o) => o.status !== 'failed').map((o) => o.clientId));
    const requests = orders.filter((o) => o.status === 'failed' && !signed.has(o.clientId))
      .sort((a, b) => String(b.recordDate || '').localeCompare(String(a.recordDate || '')));
    const clients = Array.from(new Set(requests.map((o) => o.clientId)));
    return { requests, clients };
  }
  /** Клієнти з фільтра «Кому скоро курсова» (9.7, П16). */
  function soonList(todayIn) {
    const today = todayIn || U.today();
    const idx = C().ordersIndex();
    return NG.store.list('clients').filter((c) => C().soonCourse(c, idx.get(c.id) || [], today));
  }
  /** Список для задачі-нагадування: { kind, count, text, href } або null. */
  function listOf(t) {
    const x = t && t.reminder;
    const r = x && byId(x.id);
    if (!r || !r.list) return null;
    if (r.list === 'soon') {
      const n = soonList().length;
      return { kind: 'soon', count: n, href: '#/clients?soon=1', text: `Кому скоро курсова: ${n} ${U.plural(n, ['клієнт', 'клієнти', 'клієнтів'])}` };
    }
    const due = x.due || target(r.id, x.day);
    const l = failedList(r.id, due);
    const n = l.clients.length;
    return {
      kind: 'failed', count: n, due, href: `#/orders?remind=${r.id}&due=${due}`,
      text: `Питали й ще не записались: ${n} ${U.plural(n, ['клієнт', 'клієнти', 'клієнтів'])}`,
      note: `${r.work}; «Здача до» — ${W().dueLabel(due)}`
    };
  }

  // ---------- Задача в день нагадування (рішення Е2-6) ----------
  function taskData(r, day) {
    const due = r.list === 'failed' ? target(r.id, day) : '';
    return {
      title: r.title, desc: r.text + ' Список — у задачі.',
      to: 'both', from: 'auto', by: 'auto', deadline: day, priority: 'normal', tag: '', orderId: null, clientId: null,
      status: 'new', statusAt: new Date().toISOString(), waitFor: null, returnOn: '', closedBy: null, closedAt: null, reopenStatus: null,
      checklist: [], comments: [], seenBy: [], reminder: { id: r.id, day, due }
    };
  }
  /** Поставити задачі нагадувань, чий день настав і яких ще немає (кличе js/alerts.js). Повертає номери створених. */
  async function ensureTasks(todayIn) {
    const recs = dueNow(todayIn).filter((x) => x.r.kind === 'task')
      .map((x) => ({ id: taskId(x.r.id, x.day), data: taskData(x.r, x.day) }))
      .filter((x) => !NG.store.get('tasks', x.id));
    if (!recs.length) return [];
    return NG.store.createMissing('tasks', recs);
  }

  NG.reminders = {
    LIST, MONTHS, MONTHS_NOM, DAYS_IN, WINDOW, byId, mdLabel, check, md, dates, isDefault, setDate, dayIn, occurrences, lastDay, dueNow, taskId,
    target, workOf, dueOf, failedList, soonList, listOf, ensureTasks
  };
})(window.NG);
