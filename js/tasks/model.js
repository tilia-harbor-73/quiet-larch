/* ==========================================================================
   js/tasks/model.js — задачі (ТЗ 6.1–6.9): довідники й розрахунки без екранів.

   Задача — запис у колекції tasks:
     title, desc — назва й опис (6.2)
     from — від кого: marko | nazik | auto (CRM — щорічні нагадування, з кроку 3)
     to — кому: marko | nazik | both (6.1; «обом» — спільна задача)
     deadline — дедлайн (дата); priority — high | normal | low (рішення 1 етапу 2, п. 4 — А)
     tag — order («Замовлення») | business («Розвиток бізнесу») | '' (6.3)
     orderId | clientId — прив’язка до замовлення чи клієнта (6.2)
     status — new | in_work | waiting | done | postponed | cancelled (6.8), statusAt;
       waitFor — client | supervisor («чекає на клієнта чи керівника»);
       returnOn — «повернутися до [дата]» для відкладеної (6.9; нагадування — js/alerts.js);
       closedBy, closedAt — хто й коли позначив «виконано»; reopenStatus — до чого
       повернути, якщо «виконано» зняли
     checklist — [{ id, text, who (marko | nazik | ''), done, doneBy, doneAt }] (6.2, 6.7)
     comments — [{ id, by, at, text }] (6.2)
     seenBy — хто вже відкривав задачу: «нове», поки не відкриєш (6.5)
     reminder — { id, day, due } лише в задачах щорічних нагадувань (7.2, крок 3;
       js/calendar/reminders.js): яке нагадування, його день, «Здача до» для списку
   Хто що бачить (6.4): «мої» — поставлені мені й спільні; задачі партнера —
   окремим блоком за перемикачем (вибір — у people/{я}.showPartnerTasks).
   «На сьогодні» (4.3, рішення етапу 2, п. 3 — А): прострочені, з дедлайном
   у найближчі 7 днів і «в роботі» без дедлайну.
   «Горить» (2.8): дедлайн сьогодні, завтра чи післязавтра (48 годин) або прострочено.
   Сповіщення партнерові (5.2): «поставив вам задачу» і «змінив вашу» — серія
   змін за пів години збирається в одне сповіщення (js/notify.js → sendMerged).
   Оновлено: 05.12.2026 · Етап 2, крок 3 (поле reminder, коментарі)
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const me = () => NG.session.state.person;
  const label = (list, id) => (list.find((x) => x.id === id) || {}).label || '';

  // ---------- Довідники ----------
  const FLOW = [
    { id: 'new', label: 'нова' },
    { id: 'in_work', label: 'в роботі' },
    { id: 'waiting', label: 'чекає' },
    { id: 'done', label: 'виконано' }
  ];
  const SIDE = [
    { id: 'postponed', label: 'відкладено' },
    { id: 'cancelled', label: 'скасовано' }
  ];
  const STATUSES = FLOW.concat(SIDE);
  const OPEN = ['new', 'in_work', 'waiting'];
  const CLOSED = ['done', 'postponed', 'cancelled']; // архів (6.9)
  const WAIT_FOR = [{ id: 'client', label: 'на клієнта' }, { id: 'supervisor', label: 'на керівника' }];
  const PRIORITIES = [{ id: 'high', label: 'високий' }, { id: 'normal', label: 'звичайний' }, { id: 'low', label: 'низький' }];
  const TAGS = [{ id: 'order', label: 'Замовлення' }, { id: 'business', label: 'Розвиток бізнесу' }];
  const TO = [{ id: 'marko', label: 'Марко' }, { id: 'nazik', label: 'Назік' }, { id: 'both', label: 'Обом' }];
  const PRIO_RANK = { high: 0, normal: 1, low: 2 };

  // ---------- Хто ----------
  const isOpen = (t) => OPEN.includes(t.status || 'new');
  const isClosed = (t) => CLOSED.includes(t.status);
  /** Задача стосується людини: поставлена їй або обом. */
  const forPerson = (t, p) => !!p && (t.to === p || t.to === 'both');
  const isShared = (t) => t.to === 'both';
  /** Кому: 'Марку' / 'Назіку' / 'обом' — для підписів. */
  function toText(to) {
    if (to === 'both') return 'обом';
    return to === 'marko' ? 'Марку' : to === 'nazik' ? 'Назіку' : '';
  }
  /** Хто поставив: «Марко», «Назік», «CRM». */
  const fromText = (from) => (NG.dict.people[from] ? NG.dict.people[from].name : from === 'auto' ? 'CRM' : '');
  /** Від кого (родовий відмінок): «від Марка», «від Назіка», «від CRM». */
  const fromGen = (from) => (from === 'marko' ? 'Марка' : from === 'nazik' ? 'Назіка' : from === 'auto' ? 'CRM' : '');
  /** Кружечки тих, кому задача: [marko] / [nazik] / [marko, nazik]. */
  const whoOf = (t) => (t.to === 'both' ? ['marko', 'nazik'] : NG.dict.people[t.to] ? [t.to] : []);

  /** «Нове» (6.5): задачу поставив партнер (або CRM), вона мені, я її ще не відкривав. */
  function isNew(t, pIn) {
    const p = pIn || me();
    if (!p || !isOpen(t) || !forPerson(t, p) || t.from === p) return false;
    return !(t.seenBy || []).includes(p);
  }

  // ---------- Статус ----------
  function statusText(t) {
    const s = t.status || 'new';
    if (s === 'waiting' && t.waitFor) return 'чекає ' + label(WAIT_FOR, t.waitFor);
    return label(STATUSES, s) || 'нова';
  }

  // ---------- Дедлайн ----------
  const WORDS = { 0: 'сьогодні', 1: 'завтра', 2: 'післязавтра' };
  /** Дата коротко: '30.10' цього року, '30.10.2027' — іншого. */
  function dm(iso, today) {
    if (!iso) return '';
    const [y, m, d] = iso.split('-');
    return (today || U.today()).slice(0, 4) === y ? `${d}.${m}` : `${d}.${m}.${y}`;
  }
  /**
   * Дедлайн задачі: { text, hot, overdue, days } або null.
   * «Горить» (2.8) — лише відкрита задача: прострочено або дедлайн у найближчі 48 годин
   * (дата без часу — сьогодні, завтра чи післязавтра, як у замовленнях).
   */
  function deadlineInfo(t, todayIn) {
    if (!t.deadline) return null;
    const today = todayIn || U.today();
    const days = U.daysBetween(today, t.deadline);
    const open = isOpen(t);
    if (open && days < 0) return { text: 'прострочено · до ' + dm(t.deadline, today), hot: true, overdue: true, days };
    if (open && days <= 2) return { text: WORDS[days], hot: true, overdue: false, days };
    return { text: 'до ' + dm(t.deadline, today), hot: false, overdue: false, days };
  }

  /** «На сьогодні» (4.3, рішення етапу 2 п. 3): прострочені, дедлайн у найближчі 7 днів, «в роботі» без дедлайну. */
  function onToday(t, todayIn) {
    if (!isOpen(t)) return false;
    const today = todayIn || U.today();
    if (t.deadline) return U.daysBetween(today, t.deadline) <= 6;
    return t.status === 'in_work';
  }
  const doneOn = (t, day) => t.status === 'done' && !!t.closedAt && U.kyivDay(t.closedAt) === day;

  // ---------- Списки ----------
  const all = () => NG.store.list('tasks');
  /** Мої й спільні відкриті (6.4). */
  const openFor = (p) => all().filter((t) => isOpen(t) && forPerson(t, p));
  /** Задачі партнера (лише йому), відкриті — блок за перемикачем (6.4). */
  const partnerOpen = (p) => all().filter((t) => isOpen(t) && t.to === NG.dict.people[p].partner);
  /** «На сьогодні» для людини — для лічильника в меню й Головної. */
  const todayFor = (p, today) => all().filter((t) => forPerson(t, p) && onToday(t, today));
  /** «Поставлені мною» (6.6): що я доручив партнерові (лише йому чи обом). */
  const setBy = (p) => all().filter((t) => t.from === p && t.to !== p && (NG.dict.people[t.to] || t.to === 'both'));
  /** Нові від партнера (6.5) — скільки. */
  const newFor = (p) => all().filter((t) => isNew(t, p));
  /** Архів (6.9): виконані, відкладені й скасовані. */
  const archive = () => all().filter(isClosed);
  /** Задачі, прив’язані до замовлення; до клієнта — і до його замовлень. */
  function linkedTo(kind, id) {
    if (kind === 'order') return all().filter((t) => t.orderId === id);
    const orderIds = new Set(NG.store.list('orders').filter((o) => o.clientId === id).map((o) => o.id));
    return all().filter((t) => t.clientId === id || (t.orderId && orderIds.has(t.orderId)));
  }

  // ---------- Сортування ----------
  /** Відкриті: прострочені й ті, що горять, — спершу; далі за дедлайном (без дедлайну — в кінці), потім пріоритет. */
  function byUrgency(a, b) {
    const da = a.deadline || '9999-99-99';
    const db = b.deadline || '9999-99-99';
    if (da !== db) return da < db ? -1 : 1;
    const pa = PRIO_RANK[a.priority || 'normal'];
    const pb = PRIO_RANK[b.priority || 'normal'];
    if (pa !== pb) return pa - pb;
    return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
  }
  /** Закриті — найновіші спершу (за датою статусу). */
  const byStatusAtDesc = (a, b) => String(b.statusAt || b.updatedAt || '').localeCompare(String(a.statusAt || a.updatedAt || ''));
  /** Відкриті за терміновістю, потім закриті — найновіші спершу. */
  function byOpenThenClosed(a, b) {
    const oa = isOpen(a);
    const ob = isOpen(b);
    if (oa !== ob) return oa ? -1 : 1;
    return oa ? byUrgency(a, b) : byStatusAtDesc(a, b);
  }

  // ---------- Чек-лист і прив’язка ----------
  function progress(t) {
    const list = t.checklist || [];
    return { done: list.filter((x) => x.done).length, total: list.length };
  }
  /** Прив’язка: { kind, id, rec, text, href, gone } або null. */
  function linkOf(t) {
    if (t.orderId) {
      const o = NG.store.get('orders', t.orderId);
      const gone = !o || !!o.deletedAt;
      return { kind: 'order', id: t.orderId, rec: o, href: '#/orders/' + t.orderId, gone, text: o ? NG.orders.title(o) : 'замовлення видалено' };
    }
    if (t.clientId) {
      const c = NG.store.get('clients', t.clientId);
      const gone = !c || !!c.deletedAt;
      return { kind: 'client', id: t.clientId, rec: c, href: '#/clients/' + t.clientId, gone, text: c ? NG.clients.fullName(c) : 'клієнта видалено' };
    }
    return null;
  }
  /** Коротко для рядка: ім’я клієнта (і в замовленні теж). */
  function linkShort(t) {
    const l = linkOf(t);
    if (!l) return '';
    if (l.kind === 'order') return l.rec ? NG.orders.clientName(l.rec) : l.text;
    return l.text;
  }

  /** «виконано о 10:42 · закрив Марко» (сьогодні) або «виконано 03.12 · закрив Марко». */
  function closedText(t, todayIn) {
    const today = todayIn || U.today();
    const s = t.status;
    const at = t.closedAt || t.statusAt;
    const day = at ? U.kyivDay(at) : '';
    const when = !at ? '' : day === today ? 'о ' + U.dateTimeShort(at).slice(-5) : dm(day, today);
    if (s === 'done') return ['виконано ' + when, NG.dict.people[t.closedBy] ? 'закрив ' + NG.dict.people[t.closedBy].name : ''].filter(Boolean).join(' · ');
    if (s === 'postponed') return 'відкладено' + (t.returnOn ? ' · повернутися до ' + dm(t.returnOn, today) : '');
    if (s === 'cancelled') return 'скасовано ' + when;
    return '';
  }

  // ---------- Сповіщення партнерові (5.2) ----------
  /**
   * Після створення чи зміни задачі: before — як було (null — нова), after — як стало,
   * lines — що змінилося, рядками («Дедлайн: 05.12 → 07.12»).
   * Партнер отримує сповіщення, якщо задача його (була чи стала): поставив —
   * «поставив тобі задачу», змінив — «змінив твою задачу» (серія змін — одне сповіщення).
   */
  function notifyPartner(before, after, lines) {
    const p = me();
    const person = NG.dict.people[p];
    if (!person) return;
    const other = person.partner;
    const was = !!before && forPerson(before, other);
    const now = forPerson(after, other);
    if (!was && !now) return;
    const href = '#/tasks/' + after.id;
    if (!was && now) {
      NG.notify.send(other, {
        type: 'task-new', taskId: after.id, href,
        title: `${person.name} поставив ${after.to === 'both' ? 'вам обом' : 'тобі'} задачу`,
        text: `«${after.title}»` + (after.deadline ? ` · дедлайн ${U.dateShort(after.deadline)}` : '') + '.'
      });
      return;
    }
    if (!lines || !lines.length) return;
    NG.notify.sendMerged(other, {
      type: 'task-change', key: after.id, taskId: after.id, href,
      title: `${person.name} змінив ${was && now ? (after.to === 'both' ? 'спільну задачу' : 'твою задачу') : 'твою задачу'}`,
      lead: `«${after.title}»`, lines
    });
  }

  NG.tasks = {
    FLOW, SIDE, STATUSES, OPEN, CLOSED, WAIT_FOR, PRIORITIES, TAGS, TO,
    label, isOpen, isClosed, forPerson, isShared, toText, fromText, fromGen, whoOf, isNew, statusText,
    dm, deadlineInfo, onToday, doneOn, all, openFor, partnerOpen, todayFor, setBy, newFor, archive, linkedTo,
    byUrgency, byStatusAtDesc, byOpenThenClosed, progress, linkOf, linkShort, closedText, notifyPartner
  };
})(window.NG);
