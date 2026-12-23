/* ==========================================================================
   js/money/premiums.js — milestones і премії (ТЗ 20.1–20.4, 5.2, 4.10; зміни
   до ТЗ від 19.12.2026 — Е5-32…Е5-39): лише розрахунки й записи, без екранів.
   Екрани — Головна (js/pages/home-bonus.js), База знань → «Премії»
   (js/pages/knowledge-premiums.js), Налаштування → «Премії»
   (js/pages/settings-premiums.js), «Фінанси» → «Каса» (js/pages/finance-kasa.js).
   Числа — NG.premiums.current() (js/texts/premiums.js): у коді їх немає (3.6).

   Що рахується (завдання кроку 4, розділ 3):
   • «замовлення для премій» — курсова, диплом чи наукова не в кошику; гугл-
     опитувальник — ніде (Е5-25); особисті клієнти Марка — так;
   • «закрите» — статус «закрито» зараз; день і час закриття — останній
     перехід у «закрито» з історії замовлення; порядок — за цим часом, потім id;
   • пороги closed1…closed5 — раз кожен; regulars — клієнти з 3+ замовленнями
     без опитувальників (Е5-32); referrals — друзі, що оплатили перше
     замовлення в календарному місяці (як у «Рефералці»), раз на місяць;
     brought / executed — раз кожному, лише йому;
   • серії noLate і grades — за кожну повну серію; замовлення чинної премії
     пропускається, порушення обнуляє лічильник (3.3);
   • сильний місяць — у «середніх чеках» (Е5-6, Е5-37), раз після кінця
     місяця за найвищий рівень, з датою останнього дня (Е5-38). Робота
     «оплачено» без жодного запису оплати в середній чек не входить, поки
     оплату не записано (Е5-47).

   Нараховані премії — записи колекції money (type 'premium'), id
   'prem-<вид>[-<ключ>]': closed2, noLate-<останнє замовлення серії>,
   referrals-РРРР-ММ, brought-marko, strong-РРРР-ММ… Поля: kind, date (день
   нарахування), n, sum, marko, nazik (грн кожному), who (лише йому — marko |
   nazik), orders (серія), month, count, level, K, D, avg, nums (усі числа, за
   якими нараховано: excellentPct, strong), accr (скільки разів нараховано цей
   номер), rev (зміни рівня сильного місяця), levelWas, sumWas, removedAt.
   Новий номер — createMissing (дубля з двох пристроїв немає); знята премія —
   deletedAt («м’яко», щоб дійшло до іншого пристрою); нараховано знову —
   поверх знятого запису (accr + 1, рання дата лишається).
   Виплачено — те, що взяли чинні закриття місяця (поле premiums.list у
   записі close-РРРР-ММ, js/money/kasa.js); виплачені й частково виплачені
   премії не перевіряються й не змінюються (Е5-35).
   Етап 5, крок 4 (новий файл).
   Оновлено: 22.12.2026 · Етап 5, крок 6 (Е5-47)
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const P = () => NG.premiums;
  const O = () => NG.orders;
  const W = () => NG.work;
  const X = () => NG.expenses;
  const COL = 'money';
  const TYPE = 'premium';
  const PEOPLE = ['marko', 'nazik'];
  const CURS = ['USD', 'UAH'];
  const EPS = 1e-6;
  const n0 = (v) => (v == null || v === '' || isNaN(Number(v)) ? 0 : Number(v));
  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  const kd = (iso) => (iso ? U.kyivDay(iso) : '');
  const pad = (n) => String(n).padStart(2, '0');
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const pid = (kind, key) => ('prem-' + kind + (key ? '-' + key : '')).replace(/[^A-Za-z0-9_-]+/g, '_');
  const name = (p) => (NG.dict.people[p] || {}).name || '';
  const dat = (p) => (p === 'marko' ? 'Маркові' : p === 'nazik' ? 'Назікові' : '');
  const thisMonth = (today) => String(today || U.today()).slice(0, 7);
  const prevMonth = (today) => X().shiftMonth(thisMonth(today), -1);

  // ---------- Замовлення для премій (3.1) ----------
  const forPrem = (o) => !!o && !o.deletedAt && (o.kind === 'course' || o.kind === 'science');
  const hist = (o) => (o.history || []).filter((e) => e && e.at).slice().sort((a, b) => String(a.at).localeCompare(String(b.at)));
  const statusEntries = (o, st) => hist(o).filter((e) => (e.changes || []).some((c) => c.f === 'status' && c.to === st));
  /** Час закриття: останній перехід у «закрито» з історії. */
  function closeAt(o) {
    const e = statusEntries(o, 'closed');
    if (e.length) return e[e.length - 1].at;
    return o.statusAt || o.updatedAt || o.createdAt || '';
  }
  /** Час здачі для серії «без прострочки»: ПЕРШИЙ перехід у «здано»; немає — перший у «оплачено» чи «закрито». */
  function submitAt(o) {
    const s = statusEntries(o, 'submitted');
    if (s.length) return s[0].at;
    const x = ['paid', 'closed'].map((st) => (statusEntries(o, st)[0] || {}).at).filter(Boolean).sort()[0];
    return x || closeAt(o);
  }
  /** Коли вперше вписали оцінку (як NG.rating.gradeDay, але з часом). */
  function gradeAt(o) {
    const e = hist(o).find((x) => (x.changes || []).some((c) => c.f === 'grade' && c.to && c.to.got != null && c.to.got !== ''));
    if (e) return e.at;
    const cr = hist(o).find((x) => x.type === 'create');
    return (cr && cr.at) || o.createdAt || o.updatedAt || '';
  }
  const hasGrade = (o) => !!(o.grade && o.grade.got != null && o.grade.got !== '' && n0(o.grade.max) > 0);
  const excellent = (o, pct) => hasGrade(o) && n0(o.grade.got) / n0(o.grade.max) * 100 >= n0(pct) - EPS;
  const fullyPaid = (o) => O().payStatusOf(o) === 'paid';
  /** Вчасно (3.3): здано не пізніше дедлайну (з годиною — до хвилини); у повних пакетах — ще й теорія. */
  function onTime(o) {
    const at = submitAt(o);
    if (o.deadline && at) {
      if (o.deadlineTime) {
        const t = Date.parse(at);
        if (isFinite(t) && Math.floor(t / 60000) * 60000 > U.kyivMoment(o.deadline, o.deadlineTime)) return false;
      } else if (kd(at) > o.deadline) return false;
    }
    if (W().isTwoPart(o)) {
      const th = (o.stages || {}).theory || {};
      if (th.deadline && th.done && String(th.done) > String(th.deadline)) return false;
    }
    return true;
  }
  /** Хто виконавець: спільне виконання — обидва (Е5-5 д). */
  function execs(o) {
    const j = NG.split && NG.split.jointOf ? NG.split.jointOf(o) : null;
    if (j) return PEOPLE.filter((p) => p === j.theory || p === j.empirics);
    return PEOPLE.includes(o.executor) ? [o.executor] : [];
  }
  /** Сплачено за замовлення у валюті замовлення: оплати мінус повернення. */
  function netPaid(o) {
    const eq = (x) => NG.payments.eqOf(x, o);
    return (o.payments || []).reduce((s, p) => s + eq(p), 0) - (o.refunds || []).reduce((s, r) => s + eq(r), 0);
  }

  // ---------- Дані й факти ----------
  /** Дані з пристрою; over — { id, order } — те саме, але з цим замовленням зміненим (order) чи видаленим (order: null). */
  function snap(over, dataIn) {
    const d = dataIn || {};
    let orders = (d.orders || NG.store.list('orders')).filter((o) => o && !o.deletedAt);
    if (over) {
      orders = orders.filter((o) => o.id !== over.id);
      if (over.order && !over.order.deletedAt) orders.push(over.order);
    }
    const clients = (d.clients || NG.store.list('clients')).filter((c) => c && !c.deletedAt);
    const money = d.money || NG.store.list(COL, { deleted: true });
    return { orders, clients, money, today: d.today || U.today() };
  }

  function facts(S) {
    const pr = S.orders.filter(forPrem);
    const closed = pr.filter((o) => o.status === 'closed').map((o) => { const at = closeAt(o); return { o, at, day: kd(at) }; })
      .sort((a, b) => String(a.at).localeCompare(String(b.at)) || a.o.id.localeCompare(b.o.id));
    const byId = new Map(closed.map((x) => [x.o.id, x]));
    // Постійні для премії (Е5-32): 3+ замовлення без опитувальників, що рахуються в шкалі «Замовлення»
    const cnt = new Map();
    S.orders.forEach((o) => { if (o.kind === 'survey' || !NG.clients.counted(o)) return; cnt.set(o.clientId, (cnt.get(o.clientId) || 0) + 1); });
    const regulars = S.clients.filter((c) => (cnt.get(c.id) || 0) >= 3).length;
    // Рекомендації: дні, коли друг повністю оплатив перше замовлення (як у «Рефералці»)
    const refDays = [];
    try {
      if (NG.referral && NG.rating) {
        const Xc = NG.rating.context({ clients: S.clients, orders: S.orders, today: S.today });
        S.clients.forEach((c) => NG.referral.friendsOf(c, Xc).forEach((x) => { if (x.ok && x.paidDay) refDays.push(x.paidDay); }));
      }
    } catch (e) { /* рефералка ще не готова — рекомендацій немає */ }
    refDays.sort();
    // Привів: клієнти з «хто привів» = людина і з закритим замовленням — день першого закриття
    const firstClose = new Map();
    closed.forEach((x) => { if (!firstClose.has(x.o.clientId)) firstClose.set(x.o.clientId, x.day); });
    const brought = {};
    const executed = {};
    PEOPLE.forEach((p) => {
      brought[p] = S.clients.filter((c) => c.broughtBy === p && firstClose.has(c.id)).map((c) => firstClose.get(c.id)).sort();
      executed[p] = closed.filter((x) => execs(x.o).includes(p)).map((x) => x.day);
    });
    return { pr, closed, byId, regulars, refDays, brought, executed };
  }
  const refCount = (F, m) => F.refDays.filter((d) => d.slice(0, 7) === m).length;

  // ---------- Серії (3.3) ----------
  /** Послідовність для серії: noLate — закриті за порядком закриття; grades — з оцінкою, за моментом «закрите й з оцінкою». */
  function seqOf(kind, F) {
    if (kind === 'noLate') return F.closed;
    return F.closed.filter((x) => hasGrade(x.o)).map((x) => {
      const g = gradeAt(x.o);
      const mom = String(g) > String(x.at) ? g : x.at;
      return Object.assign({}, x, { mom, mday: kd(mom) });
    }).sort((a, b) => a.mday.localeCompare(b.mday) || String(a.at).localeCompare(String(b.at)) || a.o.id.localeCompare(b.o.id));
  }
  /** Прохід по серії: taken — замовлення чинних премій цього виду (пропускаються). → { found: [[x…]], counter }. */
  function runSeries(seq, ok, n, taken) {
    let cur = [];
    const found = [];
    seq.forEach((x) => {
      if (taken.has(x.o.id)) return;
      if (!ok(x)) { cur = []; return; }
      cur.push(x);
      if (n > 0 && cur.length >= n) { found.push(cur); cur = []; }
    });
    return { found, counter: cur.length };
  }

  // ---------- Сильний місяць (20.4, 3.4) ----------
  function priceAvg(c) {
    const pr = NG.price && NG.price.current ? NG.price.current() : null;
    if (!pr) return 0;
    const vals = [];
    if (c === 'USD') W().LEVELS.forEach((l) => W().PACKAGES.forEach((p) => { const v = n0(((pr.course || {})[l.id] || {})[p.id]); if (v > 0) vals.push(v); }));
    else Object.keys(pr.science || {}).forEach((k) => { const v = n0(pr.science[k]); if (v > 0) vals.push(v); });
    return vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : 0;
  }
  /** Середній чек до місяця m (Е5-37): за k останніх місяців, у яких були закриті й оплачені роботи в цій валюті; немає — з прайсу. Без запису оплати (Е5-47) — не рахується. */
  function avgCheck(F, m, k) {
    const res = {};
    CURS.forEach((c) => {
      const byM = new Map();
      F.closed.forEach((x) => {
        const o = x.o;
        const mo = x.day.slice(0, 7);
        if (o.currency !== c || mo >= m || !fullyPaid(o) || O().paidNoRecord(o)) return;
        if (!byM.has(mo)) byM.set(mo, []);
        byM.get(mo).push(o);
      });
      const months = Array.from(byM.keys()).sort().reverse().slice(0, Math.max(1, Math.round(k) || 3));
      if (months.length) {
        let s = 0;
        let n = 0;
        months.forEach((mo) => byM.get(mo).forEach((o) => { s += netPaid(o); n++; }));
        res[c] = { v: s / n, src: 'hist', months: months.slice().sort() };
      } else res[c] = { v: priceAvg(c), src: 'price', months: [] };
    });
    return res;
  }
  /** Місяць m за числами nums ({ avgMonths, bronze, silver, gold }): { K, inc, avg, D, level }. */
  function strongMonth(F, m, nums) {
    const st = nums || {};
    const K = F.closed.filter((x) => x.day.slice(0, 7) === m && fullyPaid(x.o)).length;
    const inc = { USD: 0, UAH: 0 };
    F.pr.forEach((o) => {
      if (!CURS.includes(o.currency)) return;
      const eq = (x) => NG.payments.eqOf(x, o);
      (o.payments || []).forEach((p) => { if (p && String(p.date || '').slice(0, 7) === m) inc[o.currency] += eq(p); });
      (o.refunds || []).forEach((r) => { if (r && String(r.date || '').slice(0, 7) === m) inc[o.currency] -= eq(r); });
    });
    const avg = avgCheck(F, m, n0(st.avgMonths) || 3);
    let D = 0;
    CURS.forEach((c) => { inc[c] = r2(inc[c]); if (inc[c] > 0 && avg[c].v > 0) D += inc[c] / avg[c].v; });
    let level = null;
    for (const l of ['gold', 'silver', 'bronze']) {
      const x = st[l];
      if (x && n0(x.n) > 0 && K >= n0(x.n) && D >= n0(x.n) - EPS) { level = l; break; }
    }
    return { month: m, K, inc, avg, D, level };
  }
  const strongNums = (cur) => clone({ avgMonths: (cur.strong || {}).avgMonths, bronze: (cur.strong || {}).bronze, silver: (cur.strong || {}).silver, gold: (cur.strong || {}).gold });

  // ---------- Записи премій і що з них виплачено ----------
  const records = (money) => (money || NG.store.list(COL, { deleted: true })).filter((x) => x && x.type === TYPE && x.kind);
  /** id премії → { marko, nazik } — що взяли чинні закриття. */
  function paidMap(money) {
    const map = new Map();
    NG.kasa.closings(money || NG.store.list(COL)).forEach((cl) => ((cl.premiums || {}).list || []).forEach((x) => {
      const y = map.get(x.id) || { marko: 0, nazik: 0 };
      map.set(x.id, { marko: r2(y.marko + n0(x.marko)), nazik: r2(y.nazik + n0(x.nazik)), by: (y.by || []).concat([cl]) });
    }));
    return map;
  }
  /** Стан премії: waiting | partial | paid | removed; rest — скільки ще виплатити; paid — скільки взято. */
  function classify(rec, paid) {
    const p = paid.get(rec.id) || { marko: 0, nazik: 0, by: [] };
    const rest = { marko: Math.max(0, r2(n0(rec.marko) - p.marko)), nazik: Math.max(0, r2(n0(rec.nazik) - p.nazik)) };
    const paidAny = p.marko + p.nazik > 0.004;
    const done = rest.marko < 0.005 && rest.nazik < 0.005;
    const st = paidAny ? (done ? 'paid' : 'partial') : rec.deletedAt ? 'removed' : 'waiting';
    return Object.assign({}, rec, { st, rest, paid: { marko: p.marko, nazik: p.nazik }, closings: p.by || [], total: r2(n0(rec.marko) + n0(rec.nazik)), restTotal: r2(rest.marko + rest.nazik) });
  }
  /** Усі премії з їхнім станом. */
  function list(money) {
    const m = money || NG.store.list(COL, { deleted: true });
    const paid = paidMap(m);
    return records(m).map((r) => classify(r, paid));
  }

  // ---------- Звірка премії, що чекає виплати (4.2) ----------
  /** → true (тримається), false (зняти) або { changes, ev } (сильний місяць: рівень змінився). */
  function verify(r, S, F) {
    const k = r.kind;
    if (/^closed\d$/.test(k)) return F.closed.length >= n0(r.n);
    if (k === 'regulars') return F.regulars >= n0(r.n);
    if (k === 'referrals') return refCount(F, r.month) >= n0(r.n);
    if (k === 'brought') return (F.brought[r.who] || []).length >= n0(r.n);
    if (k === 'executed') return (F.executed[r.who] || []).length >= n0(r.n);
    if (k === 'noLate' || k === 'grades') {
      const pct = (r.nums || {}).excellentPct;
      return (r.orders || []).length > 0 && (r.orders || []).every((id) => {
        const x = F.byId.get(id);
        return !!x && (k === 'noLate' ? onTime(x.o) : excellent(x.o, pct));
      });
    }
    if (k === 'strong') {
      if (r.month !== prevMonth(S.today)) return true; // старіші місяці не перераховуються
      const nums = (r.nums || {}).strong || {};
      const s = strongMonth(F, r.month, nums);
      if (!s.level) return false;
      if (s.level === r.level) return true;
      const sum = n0((nums[s.level] || {}).sum);
      return {
        changes: { level: s.level, n: n0((nums[s.level] || {}).n), sum, marko: sum, nazik: sum, K: s.K, D: Math.round(s.D * 10000) / 10000, levelWas: r.level, sumWas: n0(r.sum), rev: n0(r.rev) + 1 },
        ev: 'level'
      };
    }
    return true;
  }

  // ---------- План: що зняти, змінити, нарахувати ----------
  function plan(S, F) {
    const cur = P().ready() ? P().current() : null;
    const all = list(S.money);
    const live = new Map();
    const remove = [];
    const update = [];
    const add = [];
    all.forEach((r) => {
      if (r.st === 'removed') return;
      if (r.st === 'paid' || r.st === 'partial') {
        // Виплачене не перевіряється (Е5-35); закриття сильніше за зняття з іншого пристрою
        live.set(r.id, r);
        if (r.deletedAt) update.push({ rec: r, changes: { deletedAt: null, removedAt: null }, ev: 'restore' });
        return;
      }
      const v = verify(r, S, F);
      if (v === false) { remove.push(r); return; }
      live.set(r.id, r);
      if (v && v.changes) update.push({ rec: r, changes: v.changes, ev: v.ev });
    });
    const byId = new Map(all.map((r) => [r.id, r]));
    const counters = { noLate: 0, grades: 0 };
    if (!cur) return { cur, all, live, remove, update, add, counters };
    const ms = cur.milestones || {};
    const on = (k) => !!ms[k] && !ms[k].off && n0(ms[k].n) > 0;
    const nums = { excellentPct: n0(cur.excellentPct), strong: strongNums(cur) };
    const push = (id, data) => {
      if (live.has(id)) return;
      const was = byId.get(id) || null;
      add.push({ id, data: Object.assign({ type: TYPE, nums: clone(nums), accr: was ? n0(was.accr || 1) + 1 : 1, rev: 0, levelWas: null, sumWas: null, removedAt: null }, data), was });
      live.set(id, Object.assign({ id }, data));
    };
    const both = (sum) => ({ marko: sum, nazik: sum, who: null });
    // Пороги закритих замовлень
    P().MILESTONES.filter((k) => /^closed\d$/.test(k)).forEach((k) => {
      if (!on(k)) return;
      const n = n0(ms[k].n);
      if (F.closed.length >= n) push(pid(k), Object.assign({ kind: k, date: F.closed[n - 1].day, n, sum: n0(ms[k].sum), count: F.closed.length }, both(n0(ms[k].sum))));
    });
    // Серії
    ['noLate', 'grades'].forEach((k) => {
      const taken = new Set();
      live.forEach((r) => { if (r.kind === k) (r.orders || []).forEach((id) => taken.add(id)); });
      const seq = seqOf(k, F);
      const ok = k === 'noLate' ? (x) => onTime(x.o) : (x) => excellent(x.o, cur.excellentPct);
      const n = on(k) ? n0(ms[k].n) : 0;
      const res = runSeries(seq, ok, n, taken);
      counters[k] = res.counter;
      if (!on(k)) return;
      res.found.forEach((sr) => {
        const last = sr[sr.length - 1];
        push(pid(k, last.o.id), Object.assign({ kind: k, date: k === 'grades' ? last.mday : last.day, n, sum: n0(ms[k].sum), orders: sr.map((x) => x.o.id), count: n }, both(n0(ms[k].sum))));
      });
    });
    // Постійні клієнти
    if (on('regulars') && F.regulars >= n0(ms.regulars.n)) push(pid('regulars'), Object.assign({ kind: 'regulars', date: S.today, n: n0(ms.regulars.n), sum: n0(ms.regulars.sum), count: F.regulars }, both(n0(ms.regulars.sum))));
    // Рекомендації за місяць — у кожному місяці, де це сталося
    if (on('referrals')) {
      const n = n0(ms.referrals.n);
      const byM = new Map();
      F.refDays.forEach((d) => { const m = d.slice(0, 7); if (!byM.has(m)) byM.set(m, []); byM.get(m).push(d); });
      byM.forEach((days, m) => {
        if (days.length >= n) push(pid('referrals', m), Object.assign({ kind: 'referrals', date: days[n - 1], month: m, n, sum: n0(ms.referrals.sum), count: days.length }, both(n0(ms.referrals.sum))));
      });
    }
    // Привів і «як виконавець» — кожному свій раз, лише йому
    ['brought', 'executed'].forEach((k) => {
      if (!on(k)) return;
      const n = n0(ms[k].n);
      PEOPLE.forEach((p) => {
        const days = F[k][p] || [];
        if (days.length >= n) push(pid(k, p), { kind: k, date: days[n - 1], n, sum: n0(ms[k].sum), count: days.length, who: p, marko: p === 'marko' ? n0(ms[k].sum) : 0, nazik: p === 'nazik' ? n0(ms[k].sum) : 0 });
      });
    });
    // Сильний місяць — попередній місяць, раз після його кінця (Е5-38)
    const st = cur.strong || {};
    if (!st.off) {
      const m = prevMonth(S.today);
      const s = strongMonth(F, m, nums.strong);
      if (s.level) {
        const lv = st[s.level] || {};
        push(pid('strong', m), Object.assign({ kind: 'strong', date: X().monthEnd(m), month: m, level: s.level, n: n0(lv.n), sum: n0(lv.sum), K: s.K, D: Math.round(s.D * 10000) / 10000,
          avg: { USD: Math.round(s.avg.USD.v * 100) / 100, UAH: Math.round(s.avg.UAH.v * 100) / 100, src: { USD: s.avg.USD.src, UAH: s.avg.UAH.src } } }, both(n0(lv.sum))));
      }
    }
    return { cur, all, live, remove, update, add, counters };
  }

  // ---------- Стан для екранів (без читань бази й без повторних розрахунків, 26.9) ----------
  let memo = { sig: '', v: null };
  function sigOf() {
    const parts = [U.today()];
    ['orders', 'clients', 'settings', 'expenses'].forEach((n) => {
      const l = NG.store.list(n);
      let mx = '';
      l.forEach((r) => { if (r.updatedAt && r.updatedAt > mx) mx = r.updatedAt; });
      parts.push(l.length + ':' + mx);
    });
    const m = NG.store.list(COL, { deleted: true });
    let mx = '';
    m.forEach((r) => { if (r.updatedAt && r.updatedAt > mx) mx = r.updatedAt; });
    parts.push(m.length + ':' + mx);
    return parts.join('|');
  }
  /** { S, F, plan, cur, now (сильний місяць поточного місяця), recs (зі станом, як після звірки) }. */
  function state() {
    const sig = sigOf();
    if (memo.sig === sig && memo.v) return memo.v;
    const S = snap();
    const F = facts(S);
    const pl = plan(S, F);
    const cur = pl.cur;
    const now = cur ? strongMonth(F, thisMonth(S.today), strongNums(cur)) : null;
    const removing = new Set(pl.remove.map((r) => r.id));
    const recs = pl.all.filter((r) => r.st !== 'removed' && !removing.has(r.id));
    const v = { S, F, plan: pl, cur, now, recs };
    memo = { sig, v };
    return v;
  }

  // ---------- Запис (з js/alerts.js — коли CRM відкрита, кожні 5 хвилин, після кожної зміни) ----------
  let syncing = false;
  // Фоновий запис: помилку не показуємо — наступна звірка зробить усе заново (js/core/store.js)
  const QUIET = { quiet: true };
  async function sync() {
    if (syncing || !P().ready() || !NG.kasa) return { removed: 0, updated: 0, added: 0 };
    syncing = true;
    try {
      const S = snap();
      const F = facts(S);
      const pl = plan(S, F);
      const now = new Date().toISOString();
      const auto = (type, extra) => NG.store.entry(type, null, Object.assign({ by: 'auto' }, extra || {}));
      for (const r of pl.remove) await NG.store.update(COL, r.id, { deletedAt: now, removedAt: now }, auto('premium-off'), QUIET);
      for (const u of pl.update) await NG.store.update(COL, u.rec.id, u.changes, auto(u.ev === 'level' ? 'premium-level' : 'premium-back', u.ev === 'level' ? { from: u.rec.level, to: u.changes.level } : null), QUIET);
      const fresh = pl.add.filter((a) => !a.was).map((a) => ({ id: a.id, data: Object.assign({ by: 'auto' }, a.data) }));
      const again = pl.add.filter((a) => a.was);
      for (const a of again) {
        const d = Object.assign({}, a.data, { deletedAt: null });
        if (a.was.date && a.was.date < d.date) d.date = a.was.date; // рання дата лишається (4.1)
        await NG.store.update(COL, a.id, d, auto('premium-again'), QUIET);
      }
      if (fresh.length) await NG.store.createMissing(COL, fresh);
      return { removed: pl.remove.length, updated: pl.update.length, added: pl.add.length };
    } finally {
      syncing = false;
    }
  }

  // ---------- Тексти ----------
  const money = (v) => U.money(v, 'UAH');
  /** Назва премії: «10 закритих замовлень», «сильний місяць, жовтень 2026 — бронзовий». */
  function labelOf(r) {
    if (r.kind === 'strong') return `сильний місяць, ${NG.kasa.monthWord(r.month, true)} — ${P().levelLabel(r.level)}`;
    return P().milestoneLabel(r.kind, n0(r.n));
  }
  /** «по 200 грн кожному» або «500 грн Назікові». */
  function sumText(r, which) {
    const v = which === 'rest' ? r.rest : r;
    if (r.who) return `${money(n0(v[r.who]))} ${dat(r.who)}`;
    return `по ${money(n0(v.marko))} кожному`;
  }
  const payText = (cur) => `Виплата — під час закриття ${P().monthGen((cur || {}).payoutMonth)}.`;
  /** Повна назва для сповіщення й попередження: «Назік привів 10 клієнтів», «Перше закрите замовлення». */
  function fullLabel(r) {
    if (r.who) return `${name(r.who)} ${labelOf(r)}`;
    return U.cap(labelOf(r));
  }

  // ---------- Сповіщення (4.3) ----------
  /** Кандидати сповіщень із записів премій (js/alerts.js відсіє ті, що вже є). */
  function notices(push, cur) {
    const all = list();
    const both = PEOPLE;
    const pay = payText(cur);
    const has = (type, key) => PEOPLE.some((p) => !!NG.store.get('notifications', NG.alerts.idOf(type, key, p)));
    all.forEach((r) => {
      const key = `${r.id}_${n0(r.accr) || 1}`;
      const href = '#/knowledge/premii';
      if (r.st === 'removed') {
        if (!has('prem', key)) return; // про нарахування ніхто не дізнався — і про зняття не пишемо
        const what = r.kind === 'strong' ? `${U.cap(NG.kasa.monthWord(r.month))}: сильний місяць (${P().levelLabel(r.level)} рівень)` : fullLabel(r);
        push('premoff', key, both, { href, premiumId: r.id, title: 'Премію знято',
          text: `${what} — умова більше не виконується. Премію ${r.who ? `${money(n0(r[r.who]))} ${dat(r.who)}` : `по ${money(n0(r.marko))} кожному`} знято; коли умова виконається знову, CRM нарахує її знову.` });
        return;
      }
      if (r.kind === 'strong') {
        const mw = U.cap(NG.kasa.monthWord(r.month));
        if (!n0(r.rev)) {
          push('prem', key, both, { href, premiumId: r.id, title: 'Сильний місяць', text: `${mw}: ${P().levelLabel(r.level)} рівень — по ${money(n0(r.sum))} кожному. ${pay}` });
        } else {
          // Про перше нарахування сповіщення вже було — тепер про зміну рівня
          const up = P().LEVELS.findIndex((l) => l.id === r.level) > P().LEVELS.findIndex((l) => l.id === r.levelWas);
          push('premlvl', `${key}_${n0(r.rev)}`, both, { href, premiumId: r.id, title: 'Сильний місяць',
            text: `${mw}: тепер ${P().levelLabel(r.level)} рівень — по ${money(n0(r.sum))} кожному (був ${P().levelLabel(r.levelWas)}, ${money(n0(r.sumWas))}).` + (up ? ' ' + pay : '') });
        }
        return;
      }
      if (r.who) {
        push('prem', key, both, { href, premiumId: r.id, title: 'Премію нараховано', text: `${fullLabel(r)} — ${money(n0(r[r.who]))} ${dat(r.who)}. ${pay}` });
      } else {
        push('prem', key, both, { href, premiumId: r.id, title: 'Премію нараховано', text: `${fullLabel(r)} — по ${money(n0(r.marko))} кожному. ${pay}` });
      }
    });
  }

  // ---------- Попередження (4.4, Е5-39) ----------
  /** Невиплачені премії, які зняла б звірка, якби замовлення o стало next (null — видалено). */
  function affected(o, next) {
    if (!o || !P().ready()) return [];
    const S0 = snap();
    const F0 = facts(S0);
    const S1 = snap({ id: o.id, order: next });
    const F1 = facts(S1);
    return list(S0.money).filter((r) => r.st === 'waiting' && verify(r, S0, F0) !== false && verify(r, S1, F1) === false);
  }
  /** Рядок попередження: «Від цього замовлення залежить премія «…» (…) — її буде знято.» */
  const warnLine = (r) => `Від цього замовлення залежить премія «${r.who ? `${name(r.who)} ${labelOf(r)}` : labelOf(r)}» (${sumText(r)}) — її буде знято.`;

  // ---------- Виплата в закритті місяця (5.1, 5.2) ----------
  /** Межа закриття m: останній день найближчого місяця виплати, не пізнішого за m. */
  function bound(m, payoutMonth) {
    const pm = Math.min(12, Math.max(1, Math.round(n0(payoutMonth)) || 6));
    let y = Number(m.slice(0, 4));
    if (Number(m.slice(5, 7)) < pm) y -= 1;
    return X().monthEnd(`${y}-${pad(pm)}`);
  }
  /** Найближчий місяць виплати, кінець якого не раніше дня day: 'РРРР-ММ'. */
  function payMonthFor(day, payoutMonth) {
    const pm = Math.min(12, Math.max(1, Math.round(n0(payoutMonth)) || 6));
    let y = Number(day.slice(0, 4));
    if (Number(day.slice(5, 7)) > pm) y += 1;
    return `${y}-${pad(pm)}`;
  }
  const byAge = (a, b) => String(a.date || '').localeCompare(String(b.date || '')) || String(a.id).localeCompare(String(b.id));
  /** Що чекає виплати (не виплачено повністю, не знято): від найстарішої. */
  function waiting(money) {
    return list(money).filter((r) => (r.st === 'waiting' || r.st === 'partial') && r.restTotal > 0.004).sort(byAge);
  }
  /**
   * Премії для закриття місяця m (5.2): mode — normal | economy, free — вільні гривні (прийшло − витрати, грн).
   * → { bound, due [r], dueTotal, take [{ id, marko, nazik, part }], P, marko, nazik, skipped [r] }.
   */
  function forClosing(m, mode, free, money) {
    const cur = P().ready() ? P().current() : null;
    const out = { bound: '', due: [], dueTotal: 0, take: [], P: 0, marko: 0, nazik: 0, mode, free: Math.max(0, r2(free)) };
    if (!cur) return out;
    out.bound = bound(m, cur.payoutMonth);
    out.due = waiting(money).filter((r) => String(r.date || '') <= out.bound);
    out.dueTotal = r2(out.due.reduce((s, r) => s + r.restTotal, 0));
    if (mode !== 'normal' || !out.due.length) return out;
    let left = Math.round(out.free * 100); // копійки
    for (const r of out.due) {
      const need = Math.round(r.restTotal * 100);
      if (need <= left) {
        out.take.push({ id: r.id, marko: r.rest.marko, nazik: r.rest.nazik, part: false });
        left -= need;
        continue;
      }
      // Не входить цілою — частина на те, що лишилося, цілими гривнями (Е5-36); далі не беремо
      const hr = Math.floor(left / 100);
      let tm = 0;
      let tn = 0;
      if (r.who) { if (r.who === 'marko') tm = Math.min(r.rest.marko, hr); else tn = Math.min(r.rest.nazik, hr); } else {
        const half = Math.floor(hr / 2);
        tm = Math.min(r.rest.marko, half);
        tn = Math.min(r.rest.nazik, half);
      }
      if (tm + tn > 0) out.take.push({ id: r.id, marko: tm, nazik: tn, part: true });
      break;
    }
    out.marko = r2(out.take.reduce((s, x) => s + x.marko, 0));
    out.nazik = r2(out.take.reduce((s, x) => s + x.nazik, 0));
    out.P = r2(out.marko + out.nazik);
    return out;
  }
  /** Підсумок того, що чекає: { total, marko, nazik, count }. */
  function waitingTotals(money) {
    const w = waiting(money);
    const marko = r2(w.reduce((s, r) => s + r.rest.marko, 0));
    const nazik = r2(w.reduce((s, r) => s + r.rest.nazik, 0));
    return { total: r2(marko + nazik), marko, nazik, count: w.length, list: w };
  }

  NG.prem = {
    COL, TYPE, pid, forPrem, closeAt, submitAt, gradeAt, onTime, excellent, execs, netPaid, snap, facts, seqOf, runSeries, avgCheck, strongMonth, strongNums,
    records, paidMap, classify, list, verify, plan, state, sync, labelOf, fullLabel, sumText, payText, notices, affected, warnLine,
    bound, payMonthFor, waiting, forClosing, waitingTotals, prevMonth, thisMonth
  };
})(window.NG);
