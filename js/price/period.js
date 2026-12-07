/* ==========================================================================
   js/price/period.js — період запису, ранній тариф і доступні строки
   (ТЗ 13.1–13.12, 13.2а, 13.4а, 8.3, 8.9, 26.7, 26.8): лише розрахунки,
   без екранів. Числа — з документа settings/markups (стартовий вміст,
   Налаштування → «Націнки»); опис полів — у js/price/model.js.

   • Робота таблиці 13.2 — за рівнем і пакетом: курсова 2–3 курсу, бакалаврська
     theory only (курсова 4 курсу), бакалаврська empirica only, магістерська
     theory only (курсова магістратури), магістерська empirica only. Повні
     пакети бакалаврської й магістерської — за періодами theory only (13.17).
   • Періоди рахуються від «Здача до» (13.4а, 26.8): кінець дуже екстреного
     періоду — перший його день («ММ-ДД») від «Здача до»; початки періодів —
     назад від нього. Раніше за запізнілий — ранній (і до початку раннього
     запису теж). Пізніше за кінець дуже екстреного — «Здача до» минула:
     умови дуже екстреного періоду (ціна × 2, 2 тижні, 13.4а).
   • Ранній тариф (13.2а, рішення Е3-3): лише коли за датою запису період
     ранній. Тема й методичка прийшли не пізніше ніж за 14 днів від дати
     запису — ранній; пізніше — період за датою їх отримання. Поки їх немає
     й строк не минув — «Ранній тариф — якщо тема й методичка надійдуть до …»;
     минув — «ранній тариф не діє: період визначиться за датою отримання
     матеріалів».
   • Повний пакет бакалаврської чи магістерської — лише поки не скінчився дуже
     екстрений період теорії з цією «Здача до» (8.9, рішення Е3-17).
   • Особисті клієнти Марка — без націнок: без періоду й раннього тарифу;
     строки — лише за часом до дедлайну (1.9, рішення Е3-18).
   • Строки (13.6, 13.8–13.12, рішення Е3-5, Е3-19): рахуються від дати теми
     й методички (поки її немає — від дати запису); емпірика повних пакетів —
     від здачі теорії (all-inclusive) чи отримання даних (standart), а поки
     їх немає — від дедлайну теорії. Варіант доступний, якщо він коротший за
     час до дедлайну; «до звичайного дедлайну» — якщо лишилося не менше
     мінімального строку. В екстрений і дуже екстрений період — лише 2 тижні.
     Якщо нічого не підходить (до «Здача до» менше 2 тижнів) — лише «за 2
     тижні» з націнкою за строк (Е3-19). Дедлайн CRM ставить за обраним
     строком, його можна змінити (Е3-5).
   • Сезон запису для Головної (4.7) і дати сезону для Календаря (7.1).
   Етап 3, крок 2 (новий файл). Крок 3: у строках можна задати свій початок
   (зміна строку посеред роботи — від дня зміни, рішення Е3-21).
   Оновлено: 07.12.2026 · Етап 3, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const P = () => NG.price;
  const W = () => NG.work;
  const IDS = ['early', 'late', 'later', 'extreme', 'very'];
  const HOT = ['extreme', 'very'];

  /** Націнки з бази або null (стартовий вміст ще не завантажено). */
  function markups() {
    const d = P() && P().doc('markups');
    return d && !d.deletedAt && d.works && d.periods && d.terms ? d : null;
  }
  const ready = () => !!markups();

  // ---------- Дати ----------
  /** Рік + 'ММ-ДД' → дата; 29 лютого в невисокосний рік — 28-го. */
  function mdOf(y, md) {
    const m = Number(md.slice(0, 2));
    const d = Number(md.slice(3));
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return `${y}-${U.pad(m)}-${U.pad(Math.min(d, last))}`;
  }
  /** Останній день із цим 'ММ-ДД', не пізніше за iso. */
  function onOrBefore(md, iso) {
    const y = Number(iso.slice(0, 4));
    const a = mdOf(y, md);
    return a <= iso ? a : mdOf(y - 1, md);
  }
  /** Перший день із цим 'ММ-ДД', не раніше за iso. */
  function onOrAfter(md, iso) {
    const y = Number(iso.slice(0, 4));
    const a = mdOf(y, md);
    return a >= iso ? a : mdOf(y + 1, md);
  }
  /** + n місяців (дробові — по 30 днів: 4,5 місяця = 4 місяці й 15 днів). */
  function addMonthsF(iso, n) {
    const whole = Math.floor(n);
    const rest = Math.round((n - whole) * 30);
    return U.addDays(U.addMonths(iso, whole), rest);
  }
  const dm = (iso) => `${Number(iso.slice(8))}.${iso.slice(5, 7)}`; // '2026-12-01' → '1.12'

  // ---------- Робота таблиці 13.2 ----------
  /** Робота, за якою рахується період: повні пакети — за теорією (13.17). '' — ще невідомо. */
  function workOf(level, pkg) {
    if (level === 'c2' || level === 'c3') return 'course23';
    if (level === 'bachelor') return pkg === 'empirics' ? 'bachEmp' : pkg ? 'bachTheory' : '';
    if (level === 'master') return pkg === 'empirics' ? 'mastEmp' : pkg ? 'mastTheory' : '';
    return '';
  }
  /** 'ММ-ДД' «Здача до» роботи з налаштувань або null. */
  function dueMd(id) {
    const m = markups();
    return m && m.works[id] ? m.works[id].due : null;
  }
  /** Які дні можна обрати в «Здача до» для рівня й пакета: ['05-01'] тощо; null — будь-які з 1 травня й 1 листопада. */
  function dueMds(level, pkg) {
    const id = workOf(level, pkg);
    if (id && dueMd(id)) return [dueMd(id)];
    const m = markups();
    if (!m || !level) return null;
    const ids = level === 'bachelor' ? ['bachTheory', 'bachEmp'] : level === 'master' ? ['mastTheory', 'mastEmp'] : [];
    const out = ids.map(dueMd).filter(Boolean);
    return out.length ? Array.from(new Set(out)) : null;
  }

  /**
   * Періоди для «Здача до» due: { id, due, end (кінець дуже екстреного), prev (кінець
   * попереднього року), starts { early|null, late, later, extreme, very }, from (з якого
   * дня малювати смужку) }.
   */
  function cycle(id, due, mIn) {
    const m = mIn || markups();
    const w = m && m.works && m.works[id];
    if (!w || !due) return null;
    const end = onOrAfter(w.veryEnd, due);
    const s = {};
    s.very = onOrBefore(w.periods.very, end);
    s.extreme = onOrBefore(w.periods.extreme, U.addDays(s.very, -1));
    s.later = onOrBefore(w.periods.later, U.addDays(s.extreme, -1));
    s.late = onOrBefore(w.periods.late, U.addDays(s.later, -1));
    s.early = w.periods.early ? onOrBefore(w.periods.early, U.addDays(s.late, -1)) : null;
    const prevEnd = onOrBefore(w.veryEnd, U.addDays(end, -1));
    return { id, due, end, prev: prevEnd, starts: s, from: s.early || U.addDays(prevEnd, 1) };
  }
  /** Період у день iso: early … very; 'past' — дуже екстрений уже скінчився. */
  function periodIn(c, iso) {
    if (iso > c.end) return 'past';
    for (let i = IDS.length - 1; i >= 1; i--) if (iso >= c.starts[IDS[i]]) return IDS[i];
    return 'early';
  }
  /** Коли ціна зміниться після дня iso: { id, day, nextYear }. */
  function nextChange(c, iso) {
    const p = periodIn(c, iso);
    if (p === 'past') return null;
    const i = IDS.indexOf(p);
    if (i < IDS.length - 1) return { id: IDS[i + 1], day: c.starts[IDS[i + 1]] };
    return { id: 'early', day: U.addDays(c.end, 1), nextYear: true };
  }
  /** Найближча «Здача до» роботи, дуже екстрений період якої ще не скінчився (13.4а). */
  function nearestDue(id, iso, mIn) {
    const m = mIn || markups();
    const w = m && m.works && m.works[id];
    if (!w) return null;
    let y = Number(iso.slice(0, 4)) - 1;
    for (let k = 0; k < 4; k++, y++) {
      const due = mdOf(y, w.due);
      if (cycle(id, due, m).end >= iso) return due;
    }
    return mdOf(y, w.due);
  }
  /** Здача всієї роботи повного пакета: перша «Здача до» емпірики після «Здача до» теорії (13.17). */
  function finalDue(level, theoryDue) {
    const id = level === 'bachelor' ? 'bachEmp' : level === 'master' ? 'mastEmp' : '';
    const md = id ? dueMd(id) : null;
    if (!md || !theoryDue) return null;
    return onOrAfter(md, U.addDays(theoryDue, 1));
  }

  // ---------- Назви й націнки ----------
  const label = (pid) => (P().PERIODS.find((p) => p.id === pid) || {}).label || '';
  /** '0%', '+10%', 'ціна × 2'. */
  function valueText(pid, mIn) {
    const m = mIn || markups();
    const p = ((m || {}).periods || {})[pid] || {};
    if (p.mult != null) return 'ціна × ' + U.num(p.mult);
    return P().periodValue(m, pid);
  }
  /** 'ранній, 0%', 'дуже екстрений, ціна × 2' (як у тестах 28.1). */
  const periodLabel = (pid, m) => `${label(pid)}, ${valueText(pid, m)}`;

  // ---------- Період замовлення (13.2, 13.2а, 13.4а, 8.9) ----------
  /**
   * v — замовлення чи значення форми { kind, level, pkg, recordDate, materialsAt,
   * dueBy, clientId }; opts — { client, today }.
   * → null (не курсова) або { personal } | { noMarkups } | { noPkg } | { noDue } |
   *   { mismatch, due } | { work, cycle, two, recordPeriod, period: { id, past } | null,
   *   by: 'record' | 'materials' | 'unknown', at, early: { until, state:
   *   'pending' | 'met' | 'missed' | 'expired' } | null, line, fullClosed }.
   */
  function info(v, opts) {
    const o = opts || {};
    if (!v || v.kind !== 'course' || !v.level) return null;
    const client = o.client !== undefined ? o.client : (v.clientId ? NG.store.get('clients', v.clientId) : null);
    if (client && client.personal) return { personal: true };
    const m = markups();
    if (!m) return { noMarkups: true };
    const id = workOf(v.level, v.pkg);
    if (!id) return { noPkg: true };
    if (!v.dueBy) return { work: id, noDue: true };
    if (v.dueBy.slice(5) !== m.works[id].due) return { work: id, mismatch: true, due: m.works[id].due };
    const c = cycle(id, v.dueBy, m);
    const today = o.today || U.today();
    const rec = v.recordDate || today;
    const recP = periodIn(c, rec);
    const two = W().twoPart(v.level, v.pkg);
    const out = { work: id, cycle: c, two, recordPeriod: recP, by: 'record', at: rec, early: null, line: '', fullClosed: two && recP === 'past' };
    let pid = recP;
    if (recP === 'early') {
      const until = U.addDays(rec, m.earlyDays);
      out.early = { until, state: '' };
      if (v.materialsAt && v.materialsAt <= until) out.early.state = 'met';
      else if (v.materialsAt) {
        out.early.state = 'missed';
        pid = periodIn(c, v.materialsAt);
        out.by = 'materials';
        out.at = v.materialsAt;
      } else if (today <= until) {
        out.early.state = 'pending';
        out.line = `Ранній тариф — якщо тема й методичка надійдуть до ${U.dateShort(until)}`;
      } else {
        out.early.state = 'expired';
        pid = null;
        out.by = 'unknown';
        out.line = 'ранній тариф не діє: період визначиться за датою отримання матеріалів';
      }
    }
    out.period = pid ? (pid === 'past' ? { id: 'very', past: true } : { id: pid, past: false }) : null;
    return out;
  }

  /** Текст періоду для замовлення й форми: { text, pid, note }. */
  function describe(inf) {
    if (!inf) return null;
    if (inf.personal) return { text: 'без націнок: особистий клієнт Марка', pid: '' };
    if (inf.noMarkups) return { text: 'визначиться, коли в CRM буде стартовий вміст (Налаштування → Копії)', pid: '' };
    if (inf.noPkg) return { text: 'визначиться, коли буде обрано пакет', pid: '' };
    if (inf.noDue) return { text: 'визначиться, коли буде «Здача до»', pid: '' };
    if (inf.mismatch) return { text: `не визначено: «Здача до» цієї роботи — ${P().mdLong(inf.due)}`, pid: '' };
    if (!inf.period) return { text: 'визначиться за датою отримання теми й методички', pid: '' };
    const pid = inf.period.id;
    let note = '';
    if (inf.period.past) note = '«Здача до» вже минула — діють умови дуже екстреного періоду (13.4а)';
    else if (inf.by === 'materials') note = `за датою ${dm(inf.at)} — тема й методичка надійшли пізніше ніж за ${markups().earlyDays} днів`;
    return { text: periodLabel(pid), pid, note };
  }

  // ---------- Строки (13.6, 13.8–13.12) ----------
  /** Від якого дня рахується строк частини (13.12, Е3-5): { day, from, est }. */
  function termStart(v, part) {
    const st = v.stages || {};
    if (part === 'empirics') {
      const th = st.theory || {};
      if (v.pkg === 'standart' && st.waitTable && st.waitTable.done) return { day: st.waitTable.done, from: 'отримання даних' };
      if (th.done) return { day: th.done, from: 'здачі теорії' };
      // Поки теорію не здано — орієнтовно від дедлайну теорії (або «Здача до» теорії), але не раніше за початок теорії
      const own = termStart(v, '').day;
      if (th.deadline) return { day: th.deadline > own ? th.deadline : own, from: 'дедлайну теорії', est: true };
      const d = v.dueBy || own;
      return { day: d > own ? d : own, from: d > own ? '«Здача до» теорії' : 'початку теорії', est: true };
    }
    if (v.materialsAt) return { day: v.materialsAt, from: 'отримання теми й методички' };
    return { day: v.recordDate || U.today(), from: 'дати запису' };
  }
  /** Дедлайн частини «до звичайного дедлайну»: «Здача до» (у повних пакетах емпірика — здача всієї роботи). */
  function termDue(v, part) {
    if (part === 'empirics') return W().dueFinal(v);
    return v.dueBy || '';
  }
  /** Назва строку з налаштувань: 'за сезон (3 місяці)', 'за 4,5 місяця', 'за місяць', 'за 2 тижні'. */
  function termName(id, level, pkg, mIn) {
    const m = mIn || markups();
    if (!m) return W().termLabel(level, pkg, id);
    const t = m.terms;
    if (id === 'deadline') return 'до звичайного дедлайну';
    if (id === 'season') return level === 'master' ? `за ${P().monthsText(t.season.monthsMaster)}` : `за сезон (${P().monthsText(t.season.months)})`;
    if (id === 'month') return `за ${P().monthsText(t.month.months)}`;
    if (id === 'weeks2') return `за ${P().daysText(t.weeks2.days)}`;
    return W().termLabel(level, pkg, id);
  }

  /**
   * Варіанти строку частини (part: '' — уся робота, 'theory', 'empirics'):
   * { manual (налаштувань немає — усі варіанти, вручну), list: [{ id, label, pct,
   *   deadline }], start, due, note, only2 }. opts.start — свій початок строку (крок 3:
   *   «Змінити строк» посеред роботи рахує від дня зміни, Е3-21).
   */
  function terms(v, part, opts) {
    const m = markups();
    const all = W().termOptions(v.level, v.pkg);
    if (!m || !v.level || !v.pkg) return { manual: true, list: all.map((t) => ({ id: t.id, label: t.label, pct: null, deadline: '' })) };
    const inf = info(v, opts);
    // Зміна строку посеред роботи (13.13, Е3-21) — від дня зміни: opts.start = { day, from }
    const s = (opts && opts.start) || termStart(v, part);
    const due = termDue(v, part);
    const t = m.terms;
    const pct = (id) => (t[id] ? t[id].pct : null);
    const item = (id, deadline, p) => ({ id, label: termName(id, v.level, v.pkg, m), pct: p === undefined ? pct(id) : p, deadline });
    // В екстрений і дуже екстрений період — лише 2 тижні, без націнки за строк (13.8, 13.11); емпірики повних пакетів це не стосується (13.17)
    const per = part !== 'empirics' && inf && inf.period ? inf.period.id : '';
    if (HOT.includes(per)) {
      return { list: [item('weeks2', U.addDays(s.day, m.extremeDays), 0)], start: s, due, only2: per,
        note: per === 'very' ? `Дуже екстрений період: ціна × ${U.num(m.periods.very.mult)}, строк ${P().daysText(m.extremeDays)} (13.4).` : `Екстрений період: строк завжди ${P().daysText(m.extremeDays)}, окремої націнки за строк немає (13.11).` };
    }
    if (!due) return { manual: true, list: all.map((x) => item(x.id, '')), start: s, due: '' };
    const months = v.level === 'master' ? t.season.monthsMaster : t.season.months;
    const cand = {
      deadline: due,
      season: addMonthsF(s.day, months),
      month: addMonthsF(s.day, t.month.months),
      weeks2: U.addDays(s.day, t.weeks2.days)
    };
    const left = U.daysBetween(s.day, due);
    const list = all.filter((x) => (x.id === 'deadline' ? left >= m.minDays : cand[x.id] < due)).map((x) => item(x.id, cand[x.id]));
    if (!list.length) {
      // Е3-19: до «Здача до» менше мінімального строку — лише «за 2 тижні», з націнкою за строк
      return { list: [item('weeks2', U.addDays(s.day, Math.max(m.minDays, t.weeks2.days)))], start: s, due, only2: 'short',
        note: `До «Здача до» лишилося менше ніж ${P().daysText(m.minDays)}, а найкоротший строк — ${P().daysText(m.minDays)} (13.10): лише «${termName('weeks2', v.level, v.pkg, m)}».` };
    }
    return { list, start: s, due };
  }

  // ---------- «Чекаємо від клієнтів»: тема й методичка (4.5, 13.2а) ----------
  /**
   * Замовлення з раннім записом, де ще немає теми й методички: [{ order, wait }]
   * у тому ж вигляді, що й NG.waits.active() (для Головної).
   */
  function materialsWaits(todayIn) {
    if (!ready()) return [];
    const today = todayIn || U.today();
    const out = [];
    NG.store.list('orders').forEach((o) => {
      if (!NG.waits.orderOpen(o) || o.materialsAt) return;
      const inf = info(o, { today });
      if (!inf || !inf.early) return;
      const due = inf.early.until;
      const late = due < today;
      out.push({
        order: o,
        wait: {
          id: 'materials', what: 'materials', label: 'тема й методичка', acc: 'тему й методичку', early: true,
          since: o.recordDate, due, gotAt: '', tied: false,
          days: Math.max(0, U.daysBetween(o.recordDate, today)), late, lateDays: late ? U.daysBetween(due, today) : 0
        }
      });
    });
    return out;
  }

  // ---------- Сезон запису (4.7) і дати сезону (7.1) ----------
  /** Рядки блоку «Сезон запису»: курсова 2–3 курсу і магістратури (якщо періоди однакові), курсова 4 курсу, емпірики. */
  function groups(mIn) {
    const m = mIn || markups();
    if (!m) return [];
    const same = JSON.stringify(m.works.course23) === JSON.stringify(m.works.mastTheory);
    const first = same ? [{ id: 'course23', label: 'Курсова 2–3 курсу і магістратури' }]
      : [{ id: 'course23', label: 'Курсова 2–3 курсу' }, { id: 'mastTheory', label: 'Курсова магістратури' }];
    return first.concat([
      { id: 'bachTheory', label: 'Курсова 4 курсу' },
      { id: 'bachEmp', label: 'Емпірика бакалаврської' },
      { id: 'mastEmp', label: 'Емпірика магістерської' }
    ]);
  }
  /** Сезон сьогодні для рядка: { group, cycle, pid, segs [{ id, from, to, share }], pos (0…1), next { id, day, days } }. */
  function season(g, todayIn) {
    const today = todayIn || U.today();
    const due = nearestDue(g.id, today);
    const c = cycle(g.id, due);
    if (!c) return null;
    const pid = periodIn(c, today);
    const total = U.daysBetween(c.from, c.end) + 1;
    const segs = IDS.map((id, i) => {
      const from = id === 'early' ? c.from : c.starts[id];
      const to = i < IDS.length - 1 ? U.addDays(c.starts[IDS[i + 1]], -1) : c.end;
      return { id, from, to, share: Math.max(0, U.daysBetween(from, to) + 1) / total };
    });
    const pos = Math.min(1, Math.max(0, (U.daysBetween(c.from, today) + 0.5) / total));
    const n = nextChange(c, today);
    return { group: g, cycle: c, pid, segs, pos, next: n ? Object.assign({ days: U.daysBetween(today, n.day) }, n) : null };
  }
  /** Початки періодів з from по to (для Календаря): [{ group, pid, day, due }]. */
  function dates(from, to) {
    const out = [];
    const seen = new Set();
    groups().forEach((g) => {
      const md = dueMd(g.id);
      if (!md) return;
      for (let y = Number(from.slice(0, 4)) - 1; y <= Number(to.slice(0, 4)) + 2; y++) {
        const c = cycle(g.id, mdOf(y, md));
        IDS.forEach((pid) => {
          const day = c.starts[pid];
          const key = g.id + pid + day;
          if (!day || day < from || day > to || seen.has(key)) return;
          seen.add(key);
          out.push({ group: g, pid, day, due: c.due });
        });
      }
    });
    return out.sort((a, b) => a.day.localeCompare(b.day));
  }

  NG.period = {
    IDS, HOT, markups, ready, mdOf, onOrBefore, onOrAfter, addMonthsF, dm,
    workOf, dueMd, dueMds, cycle, periodIn, nextChange, nearestDue, finalDue,
    label, valueText, periodLabel, info, describe, termStart, termDue, termName, terms,
    materialsWaits, groups, season, dates
  };
})(window.NG);
