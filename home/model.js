/* ==========================================================================
   js/home/model.js — Головна (ТЗ 2.5, 4.1–4.6, 4.11): розрахунки без екранів.
   Екран — js/pages/home.js, вікно «Налаштувати Головну» — js/pages/home-settings.js.

   • Блоки (4.11, 25): цифри дня, тиждень, задачі на сьогодні, чекаємо від
     клієнтів. «Сезон запису», «Гроші коротко» (етап 3) і «До наступної
     премії» (етап 5) з’являться тут разом зі своїми розділами (27.1, П12).
     Хто що ввімкнув, порядок і згорнуті блоки — у кожного свої:
     people/{я}.home = { order: [...], off: [...], collapsed: [...] } —
     так само на комп’ютері й телефоні. Новий блок наступного етапу стає
     на своє місце за замовчуванням і вже ввімкнений.
     «Цифри дня» не згортаються — лише вмикаються (рішення Е2-16).
   • Тиждень (4.4; рішення Е2-2, Е2-14, Е2-15): дедлайни замовлень, їхніх
     частин і етапів на 7 днів від сьогодні — лише те, що ще треба здати
     (здане й виконане не показується); прострочене — угорі «сьогодні».
     Навантаження — скільки робіт у кожного; найщільніший день.
   • Цифри дня (4.2): замовлення в роботі (рішення П4) — у Марка й у Назіка;
     дедлайни за 7 днів і скільки горять (2.8); чекаємо від клієнтів (4.5) і
     найдовше очікування; не оплачено (4.6, 26.12) — гривні й долари окремо,
     скільки робіт і скільки прострочено (2 дні від здачі). Список — вікно
     поверх Головної (рішення Е2-17).
   • Привітання з підсумком дня (4.1): скільки задач на сьогодні, скільки
     дедлайнів горить, хто найдовше не надсилає матеріали.
   Етап 3, крок 2: блок «Сезон запису» (4.7) готовий — стає одразу після
     «Тижня» (рішення Е3-1), розрахунки — js/price/period.js; у «Чекаємо від
     клієнтів» — ще й тема й методичка замовлень із раннім записом (4.5, 13.2а).
   Етап 3, крок 5: «Не оплачено» — оплати в іншій валюті рахуються за курсом
     дня оплати (16.2, js/money/order.js).
   Етап 3, крок 7: блок «Гроші коротко» (4.8) готовий — після «Чекаємо від
     клієнтів» (на своєму місці за замовчуванням, увімкнений); дохід за 6
     місяців — incomeMonths() (рішення Е3-16).
   Етап 5, крок 4: блок «До наступної премії» (4.10) готовий — після «Гроші
     коротко» (вузький, поруч із ним), увімкнений (Е2-7); малює його
     js/pages/home-bonus.js.
   Оновлено: 19.12.2026 · Етап 5, крок 4
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const O = () => NG.orders;
  const W = () => NG.work;
  const T = () => NG.tasks;
  const K = () => NG.calendar;
  const me = () => NG.session.state.person;

  // ---------- Блоки (4.11) ----------
  // size: full — на всю ширину; wide і narrow на комп’ютері стають поруч (широкий + вузький)
  const BLOCKS = [
    { id: 'figures', title: 'Цифри дня', desc: 'в роботі, дедлайни, чекаємо, не оплачено', size: 'full', ready: true, fold: false },
    { id: 'week', title: 'Тиждень', desc: 'дедлайни на 7 днів і навантаження', size: 'wide', ready: true },
    { id: 'season', title: 'Сезон запису', desc: 'яка націнка діє сьогодні', size: 'narrow', ready: true },
    { id: 'tasks', title: 'Задачі на сьогодні', desc: 'мої і спільні, задачі партнера — за кнопкою', size: 'wide', ready: true },
    { id: 'waits', title: 'Чекаємо від клієнтів', desc: 'хто, що саме і до якої дати', size: 'narrow', ready: true },
    { id: 'money', title: 'Гроші коротко', desc: 'розрахунки, каса, дохід', size: 'wide', ready: true },
    { id: 'bonus', title: 'До наступної премії', desc: 'milestone і сильний місяць', size: 'narrow', ready: true }
  ];
  const DEFAULT_ORDER = BLOCKS.map((b) => b.id);
  const block = (id) => BLOCKS.find((b) => b.id === id) || null;
  const readyIds = () => BLOCKS.filter((b) => b.ready).map((b) => b.id);
  const canFold = (id) => { const b = block(id); return !!b && b.fold !== false; };

  /** Налаштування Головної з бази → { order, off, collapsed } лише з готових блоків. */
  function normalize(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const known = readyIds();
    const order = (Array.isArray(r.order) ? r.order : []).filter((id, i, a) => known.includes(id) && a.indexOf(id) === i);
    // Блоки, яких ще немає в збереженому порядку (нові), — на місце за замовчуванням: після найближчого попереднього
    known.forEach((id) => {
      if (order.includes(id)) return;
      const di = DEFAULT_ORDER.indexOf(id);
      let at = 0;
      for (let k = di - 1; k >= 0; k--) {
        const j = order.indexOf(DEFAULT_ORDER[k]);
        if (j >= 0) { at = j + 1; break; }
      }
      order.splice(at, 0, id);
    });
    const uniq = (list, ok) => (Array.isArray(list) ? list : []).filter((id, i, a) => known.includes(id) && a.indexOf(id) === i && (!ok || ok(id)));
    return { order, off: uniq(r.off), collapsed: uniq(r.collapsed, canFold) };
  }
  const defaults = () => normalize({});
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const isDefault = (p) => same(normalize(p), defaults());

  let local = null; // щойно змінене, поки база не підтвердила
  function prefs() {
    const saved = normalize((NG.session.me() || {}).home);
    if (local && Date.now() - local.at < 10000 && !same(local.v, saved)) return local.v;
    local = null;
    return saved;
  }
  /** Зберегти налаштування Головної (people/{я}.home). → true / false */
  async function save(next) {
    const v = normalize(next);
    local = { v, at: Date.now() };
    document.dispatchEvent(new CustomEvent('ng:home-view'));
    const ok = await NG.session.savePrefs({ home: v });
    if (!ok) { local = null; document.dispatchEvent(new CustomEvent('ng:home-view')); }
    return ok;
  }
  const reset = () => save({});
  /** Згорнути / розгорнути блок стрілкою біля назви. */
  function setFolded(id, folded) {
    const p = prefs();
    const collapsed = p.collapsed.filter((x) => x !== id);
    if (folded) collapsed.push(id);
    return save(Object.assign({}, p, { collapsed }));
  }
  /** Увімкнені блоки в порядку, який обрав той, хто увійшов. */
  function visible(pIn) {
    const p = pIn || prefs();
    return p.order.filter((id) => !p.off.includes(id));
  }
  /** Ряди на комп’ютері: широкий і вузький поруч, решта — по одному (порядок не змінюється). */
  function rows(ids) {
    const out = [];
    for (let i = 0; i < ids.length;) {
      const a = block(ids[i]);
      const b = block(ids[i + 1]);
      if (b && a.size !== 'full' && b.size !== 'full' && a.size !== b.size) { out.push([a.id, b.id]); i += 2; } else { out.push([a.id]); i += 1; }
    }
    return out;
  }

  // ---------- Тиждень (4.4) ----------
  const EARLY = '2000-01-01';
  const shortDay = (iso) => `${Number(iso.slice(8))}.${iso.slice(5, 7)}`;   // '2026-11-01' → '1.11'
  const WEEKDAYS = ['неділя', 'понеділок', 'вівторок', 'середа', 'четвер', 'п’ятниця', 'субота'];
  const WD = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const dow = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
  /** 'неділя, 1.11' */
  const dayName = (iso) => `${WEEKDAYS[dow(iso)]}, ${shortDay(iso)}`;
  const wdShort = (iso) => WD[dow(iso)];

  /** Подія тижня ще актуальна: не здано, не виконано, не відкладено; етап — лише в замовленні, яке ще не здане. */
  function isOpenEvent(e) {
    if (e.type !== 'order' && e.type !== 'stage') return false;
    if (e.done || e.dim) return false;
    if (e.type === 'stage') {
      const o = NG.store.get('orders', e.orderId);
      return !!o && O().TO_SUBMIT.includes(o.status);
    }
    return true;
  }

  /**
   * Тиждень від сьогодні: { today, days, by: Map(день → події), overdue, all, hot,
   * load: { marko, nazik } — скільки робіт, dense: { day, n } — найщільніший день }.
   * Прострочене (дедлайн минув, а роботу не здано) — угорі «сьогодні» (Е2-15).
   */
  function week(nowIn) {
    const now = nowIn == null ? Date.now() : nowIn;
    const today = U.kyivDay(now);
    const days = Array.from({ length: 7 }, (_, i) => U.addDays(today, i));
    const list = K().events(EARLY, days[6], { now }).filter(isOpenEvent);
    const overdue = list.filter((e) => e.day < today && e.hot === 'overdue');
    const inWeek = list.filter((e) => e.day >= today);
    const by = new Map(days.map((d) => [d, []]));
    inWeek.forEach((e) => by.get(e.day).push(e));
    by.set(today, overdue.concat(by.get(today)));
    const all = overdue.concat(inWeek);
    const load = { marko: new Set(), nazik: new Set() };
    all.forEach((e) => (e.who || []).forEach((p) => { if (load[p]) load[p].add(e.orderId); }));
    let dense = { day: '', n: 0 };
    days.forEach((d) => { const n = by.get(d).length; if (n > dense.n) dense = { day: d, n }; });
    return {
      today, days, by, overdue, all, hot: all.filter((e) => e.hot).length,
      load: { marko: load.marko.size, nazik: load.nazik.size }, dense
    };
  }

  // ---------- Не оплачено (4.6, 26.12) ----------
  /**
   * Здані роботи чи частини (теорія й емпірика повних пакетів, 8.4) без повної оплати:
   * { items: [{ order, part, day, days, late, status, left, currency }], sum: { UAH, USD }, works, late }.
   * left — скільки ще до сплати (у валюті замовлення; null — ціну не вказано);
   * late — минуло 2 дні від здачі (26.12). Найдавніші — спершу.
   */
  function unpaid(nowIn) {
    const now = nowIn == null ? Date.now() : nowIn;
    const today = U.kyivDay(now);
    const items = [];
    NG.store.list('orders').forEach((o) => {
      const add = (part, day) => {
        const st = O().payStatusOf(o, part || undefined);
        if (st === 'paid') return;
        const pay = O().toPay(o, part || undefined);
        // Оплати в іншій валюті — за курсом дня оплати (16.2, етап 3, крок 5)
        const paid = NG.payments.paidEq(o, part || undefined);
        const left = pay == null ? null : Math.max(0, O().round2(pay - paid));
        const days = day ? Math.max(0, U.daysBetween(day, today)) : null;
        items.push({ order: o, part: part || null, day: day || '', days, late: days != null && days >= 2, status: st, left, currency: o.currency === 'UAH' ? 'UAH' : 'USD' });
      };
      if (W().isTwoPart(o)) {
        if (W().partDone(o, 'theory') && (O().TO_SUBMIT.includes(o.status) || o.status === 'submitted')) add('theory', o.stages.theory.done);
        if (o.status === 'submitted') add('empirics', O().submittedDay(o));
      } else if (o.status === 'submitted') add('', O().submittedDay(o));
    });
    items.sort((a, b) => String(a.day || '9999').localeCompare(String(b.day || '9999')) || O().clientName(a.order).localeCompare(O().clientName(b.order), 'uk'));
    const sum = { UAH: 0, USD: 0 };
    items.forEach((x) => { if (x.left != null) sum[x.currency] = O().round2(sum[x.currency] + x.left); });
    const works = new Set(items.map((x) => x.order.id)).size;
    const late = new Set(items.filter((x) => x.late).map((x) => x.order.id)).size;
    return { items, sum, works, late };
  }

  // ---------- Цифри дня (4.2) ----------
  /** Замовлення в роботі (рішення П4): скільки всього й у кого. */
  function inWork() {
    const list = NG.store.list('orders').filter(O().inWork);
    const by = { marko: 0, nazik: 0 };
    list.forEach((o) => { if (by[o.executor] != null) by[o.executor] += 1; });
    return { total: list.length, by };
  }

  /** Усе для Головної одним разом: { week, work, waits, longest, unpaid, tasks } для людини p. */
  function figures(p, nowIn) {
    const now = nowIn == null ? Date.now() : nowIn;
    const today = U.kyivDay(now);
    const w = week(now);
    // Чекаємо: таблиця й план-графік (4.5) + тема й методичка раннього запису (13.2а); найдовше — спершу
    const waits = NG.waits.active(today).concat(NG.period.materialsWaits(today))
      .sort((a, b) => b.wait.days - a.wait.days || String(a.wait.due || '9999').localeCompare(String(b.wait.due || '9999')));
    return { now, today, week: w, work: inWork(), waits, longest: waits[0] || null, unpaid: unpaid(now), tasks: T().todayFor(p, today).length };
  }

  // ---------- Гроші коротко (4.8, рішення Е3-16) ----------
  /** Дохід бізнесу за останні n місяців (разом із поточним): [{ month, UAH, USD }] — оплати клієнтів мінус повернення. */
  function incomeMonths(n, todayIn) {
    const cur = (todayIn || U.today()).slice(0, 7);
    const out = [];
    for (let i = (n || 6) - 1; i >= 0; i--) {
      const m = NG.expenses.shiftMonth(cur, -i);
      const net = NG.expenses.income(m).net;
      out.push({ month: m, UAH: net.UAH, USD: net.USD });
    }
    return out;
  }

  // ---------- Привітання (4.1) ----------
  function greeting(nowIn) {
    const hour = U.kyivParts(new Date(nowIn == null ? Date.now() : nowIn)).hour;
    if (hour >= 5 && hour < 12) return 'Доброго ранку';
    if (hour >= 12 && hour < 18) return 'Добрий день';
    if (hour >= 18 && hour < 23) return 'Добрий вечір';
    return 'Доброї ночі';
  }
  const NUM = ['', 'Один', 'Два', 'Три', 'Чотири', 'П’ять', 'Шість', 'Сім', 'Вісім', 'Дев’ять', 'Десять'];
  const ORD = ['', 'перший', 'другий', 'третій', 'четвертий', 'п’ятий', 'шостий', 'сьомий', 'восьмий', 'дев’ятий', 'десятий', 'одинадцятий', 'дванадцятий', 'тринадцятий', 'чотирнадцятий'];
  /** «Два дедлайни горять» */
  function hotPhrase(n) {
    const w = n <= 10 ? NUM[n] : String(n);
    return `${w} ${U.plural(n, ['дедлайн', 'дедлайни', 'дедлайнів'])} ${n === 1 ? 'горить' : 'горять'}`;
  }
  /** «третій день» / «уже 20 днів» */
  function daysPhrase(n) {
    const d = Math.max(1, n);
    return d < ORD.length ? `${ORD[d]} день` : `уже ${d} ${U.plural(d, ['день', 'дні', 'днів'])}`;
  }
  /**
   * Підсумок дня одним реченням — частинами, щоб екран виділив важливе:
   * [{ t: 'текст' }, { t: '3 задачі', strong: true }, { t: 'Два дедлайни горять', hot: true }, …]
   */
  function summary(f) {
    const parts = [];
    if (f.tasks) parts.push({ t: 'Сьогодні в тебе ' }, { t: `${f.tasks} ${U.plural(f.tasks, ['задача', 'задачі', 'задач'])}`, strong: true }, { t: '.' });
    else parts.push({ t: 'Сьогодні задач немає.' });
    const lw = f.longest;
    const waitText = lw ? `${K().shortName(NG.orders.clientOf(lw.order))} ${daysPhrase(lw.wait.days)} не надсилає ${lw.wait.acc || (NG.waits.WHAT.find((x) => x.id === lw.wait.what) || {}).acc || 'матеріали'}` : '';
    if (f.week.hot) {
      parts.push({ t: ' ' }, { t: hotPhrase(f.week.hot), hot: true });
      parts.push({ t: lw ? `, а ${waitText}.` : '.' });
    } else if (lw) parts.push({ t: ` ${U.cap(waitText)}.` });
    else parts.push({ t: ' Нічого не горить.' });
    return parts;
  }

  NG.home = {
    BLOCKS, DEFAULT_ORDER, block, readyIds, canFold, normalize, defaults, isDefault, prefs, save, reset, setFolded, visible, rows,
    week, unpaid, inWork, figures, incomeMonths, greeting, summary, hotPhrase, daysPhrase, shortDay, dayName, wdShort, me
  };
})(window.NG);
