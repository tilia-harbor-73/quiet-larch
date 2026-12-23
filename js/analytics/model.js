/* ==========================================================================
   js/analytics/model.js — «Аналітика» (ТЗ 18.1, 18.2, 17.3; рішення Е5-8,
   Е5-26, Е5-42…Е5-48; завдання кроку 5 етапу 5): період і всі розрахунки
   розділу, без екранів (екрани — js/pages/analytics*.js).

   Період (18.1, завдання 3.2) — { kind: m | s | y, from, to, months, d, title,
   dates, name }:
   • місяць — календарний ('2026-12');
   • семестр — як у бонусах: NG.bonus.semester(день, NG.bonus.bounds(…))
     (осінній — від «Осінній семестр — записи з» до дня перед весняним,
     весняний — від «Весняний семестр — записи з» до дня перед осіннім);
     межі — ті, що діють на останній день семестру (для поточного — сьогодні),
     тож зміна меж у Налаштуваннях змінює поточний семестр і наступні;
     d — перший день семестру ('2026-07-01');
   • рік — календарний ('2026').
   «Місяці періоду» — ті, чиє перше число лежить у періоді. Записи й гроші з
   датою рахуються за самою датою (from…to), закриття каси — за місяцем.

   Звідки числа (завдання 3.1, 3.3): усе з даних на пристрої, у базу нічого
   не пишеться (26.9). Факти про кожне замовлення рахуються один раз на
   «підпис» даних (кількість і найновіший updatedAt колекцій + сьогоднішній
   день, як NG.prem.state), розрахунок періоду — ще й за періодом.
   • Дохід — оплати клієнтів мінус повернення (обидва види), у валюті запису
     (Е3-16; як NG.expenses.income).
   • Дохід за валютою ціни (Е5-42 — Б) — кожна оплата й повернення у валюті
     замовлення (інша валюта — еквівалент із запису, NG.payments.eqOf):
     «Роботи за типами», «Звідки клієнти», середній чек.
   • Записано — замовлення з датою запису в періоді, яке рахується в шкалі
     «Замовлення» (NG.clients.counted). Оплачено — статус оплати «оплачено»
     (у повних пакетах — обидві частини), не скасоване, день повної оплати
     (NG.split.paidDay) у періоді. Сплачено за роботу — усі оплати мінус усі
     повернення у валюті ціни.
   • Без запису оплати (Е5-46 — Б) — оплачена в періоді робота (не
     опитувальник), у якої до сплати більше нуля, а записів оплат немає
     (NG.orders.paidNoRecord): не входить у середній чек (і в смузі вгорі),
     націнки й знижки — ці секції кажуть, скільки таких робіт (noPay), а
     «Середній чек» ще й називає замовлення (Е5-48 — Б). У лічильниках
     «Оплачено» вона лишається.
   • Повторна робота — splitCalc.repeat, без знімка — як NG.split.isRepeat
     (26.6); опитувальник повторним не буває.
   • Націнки (6.3) — зі знімка ціни calc: за запис base × recPct ÷ 100 (у
     повному пакеті — лише з теорії; дуже екстрений — base × (mult − 1)), за
     строк base × tpct ÷ 100, решта до total − list − add-ons − базова
     презентація — «округлення цін і дорожча презентація». Роботи особистих
     клієнтів Марка (1.9) сюди не входять — лише їх кількість (Е5-44 — А).
   • Знижки (6.4) — знижка замовлення; дорівнює discCalc.amount — ділиться між
     джерелами знімка пропорційно відсоткам (копійки — останньому), інакше —
     «вручну». Подаровані add-ons — calc.free за ціною з прайсу.
   • Дохід кожного (8.1) — поділ після оплати (NG.wallets.moves, kind split),
     частки з закриттів місяців і премії закриттів (Е5-43 — А).
   • Каса (8.2) — закриття місяців періоду (NG.kasa.closings), ще не поділене
     (NG.kasa.unclosed), стан резерву й чорного дня на кінець періоду.
   Етап 5, крок 5 (новий файл).
   Оновлено: 22.12.2026 · Етап 5, крок 6 (Е5-46, Е5-48)
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const O = () => NG.orders;
  const W = () => NG.work;
  const X = () => NG.expenses;
  const CURS = ['UAH', 'USD'];
  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  const cents = (n) => Math.round(Number(n) * 100);
  const n0 = (v) => (v == null || v === '' || isNaN(Number(v)) ? 0 : Number(v));
  const zero = () => ({ UAH: 0, USD: 0 });
  const add = (s, cur, v) => { if (cur in s) s[cur] = r2(s[cur] + n0(v)); };
  const has = (v) => cents(v) !== 0;

  // ---------- Назви ----------
  const MONTHS = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'];
  const MON3 = ['січ', 'лют', 'бер', 'кві', 'тра', 'чер', 'лип', 'сер', 'вер', 'жов', 'лис', 'гру'];
  const MON_LOC = ['у січні', 'у лютому', 'у березні', 'у квітні', 'у травні', 'у червні', 'у липні', 'у серпні', 'у вересні', 'у жовтні', 'у листопаді', 'у грудні'];
  const KINDS = [{ id: 'm', label: 'Місяць', this: 'Цей місяць' }, { id: 's', label: 'Семестр', this: 'Цей семестр' }, { id: 'y', label: 'Рік', this: 'Цей рік' }];
  /** '2026-07-01' → '1.07.2026' (як у бонусах). */
  const dmy = (iso) => { const [y, m, d] = iso.split('-'); return `${Number(d)}.${m}.${y}`; };
  /** 'Грудень 2026' (без «р.»). */
  const monthName = (m) => U.cap(MONTHS[Number(m.slice(5, 7)) - 1]) + ' ' + m.slice(0, 4);
  /** 'у жовтні' (з роком — 'у жовтні 2026'). */
  const monthLoc = (m, withYear) => MON_LOC[Number(m.slice(5, 7)) - 1] + (withYear ? ' ' + m.slice(0, 4) : '');
  const mon3 = (m) => MON3[Number(m.slice(5, 7)) - 1];

  // ---------- Період (18.1) ----------
  const isM = (s) => /^\d{4}-\d{2}$/.test(s || '');
  const isD = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  /** Календарні місяці, чиє перше число — у проміжку from…to. */
  function monthsIn(from, to) {
    const out = [];
    let m = from.slice(0, 7);
    if (m + '-01' < from) m = X().shiftMonth(m, 1);
    for (let i = 0; i < 40 && m + '-01' <= to; i++, m = X().shiftMonth(m, 1)) out.push(m);
    return out;
  }
  /** Період виду kind, що містить день day. */
  function make(kind, day) {
    const d = isD(day) ? day : U.today();
    if (kind === 's') {
      // Межі — ті, що діють на кінець семестру (для поточного — сьогодні): зміна меж у Налаштуваннях
      // змінює поточний і наступні семестри, а адреса з першим днем семестру після оновлення дає той самий
      const s0 = NG.bonus.semester(d, NG.bonus.bounds(d));
      const s = NG.bonus.semester(d, NG.bonus.bounds(s0.to < U.today() ? s0.to : U.today()));
      const title = (s.id === 'autumn' ? 'Осінній семестр ' : 'Весняний семестр ') + s.year;
      return { kind: 's', from: s.from, to: s.to, months: monthsIn(s.from, s.to), d: s.from, title, dates: `${dmy(s.from)}–${dmy(s.to)}`, name: title.charAt(0).toLowerCase() + title.slice(1), sem: s.id };
    }
    if (kind === 'y') {
      const y = d.slice(0, 4);
      return { kind: 'y', from: y + '-01-01', to: y + '-12-31', months: monthsIn(y + '-01-01', y + '-12-31'), d: y, title: y + ' рік', dates: '', name: y + ' рік' };
    }
    const m = d.slice(0, 7);
    return { kind: 'm', from: m + '-01', to: X().monthEnd(m), months: [m], d: m, title: monthName(m), dates: '', name: monthName(m).toLowerCase() };
  }
  const current = (kind) => make(kind, U.today());
  /** Сусідній період: n = −1 — попередній, 1 — наступний. */
  function shift(p, n) {
    if (p.kind === 'm') return make('m', X().shiftMonth(p.d, n) + '-01');
    if (p.kind === 'y') return make('y', (Number(p.d) + n) + '-01-01');
    return make('s', n < 0 ? U.addDays(p.from, -1) : U.addDays(p.to, 1));
  }
  /** Той самий період на рік раніше («торік»). */
  function lastYear(p) {
    if (p.kind === 'm') return make('m', X().shiftMonth(p.d, -12) + '-01');
    if (p.kind === 'y') return make('y', (Number(p.d) - 1) + '-01-01');
    return make('s', U.addMonths(p.from, -12));
  }
  const started = (p) => p.from <= U.today();
  const isCurrent = (p) => p.from <= U.today() && U.today() <= p.to;
  const canNext = (p) => started(shift(p, 1));
  /** Перемкнути вид: період, що містить останній день обраного (не пізніше сьогодні). */
  function switchKind(p, kind) {
    const day = p.to < U.today() ? p.to : U.today();
    return make(kind, day);
  }
  /** Період з адреси (?p=m&d=2026-12 | p=s&d=2026-07-01 | p=y&d=2026) або null. Майбутній — поточний того виду. */
  function fromParams(params) {
    const q = params || {};
    let p = null;
    if (q.p === 'm' && isM(q.d)) p = make('m', q.d + '-01');
    else if (q.p === 's' && isD(q.d)) p = make('s', q.d);
    else if (q.p === 'y' && /^\d{4}$/.test(q.d || '')) p = make('y', q.d + '-01-01');
    if (p && !started(p)) p = current(p.kind);
    return p;
  }
  const query = (p) => `p=${p.kind}&d=${p.d}`;
  const KIND_KEY = 'analytics.kind';
  /** Вид, який на цьому пристрої дивилися останнім (першого разу — місяць). */
  const lastKind = () => { const k = U.ls.get(KIND_KEY, 'm'); return KINDS.some((x) => x.id === k) ? k : 'm'; };
  const rememberKind = (k) => U.ls.set(KIND_KEY, k);
  const CUR_KEY = 'analytics.cur';
  /** Валюта графіків «грн / $» (пам'ятається на пристрої; та сама на всіх графіках «Аналітики»). */
  const chartCur = () => (U.ls.get(CUR_KEY, 'UAH') === 'USD' ? 'USD' : 'UAH');
  const setChartCur = (c) => U.ls.set(CUR_KEY, c === 'USD' ? 'USD' : 'UAH');

  // ---------- Типи робіт (18.2, завдання 6.1, «Вирішив будівник» ґ) ----------
  const LV = { c2: '2 курс', c3: '3 курс' };
  const PK = { all: 'all-inclusive', standart: 'standart', theory: 'theory only', empirics: 'empirica only' };
  const GROUPS = [
    { id: 'course', label: 'Курсові', types: ['c2.all', 'c2.standart', 'c2.theory', 'c2.empirics', 'c3.all', 'c3.standart', 'c3.theory', 'c3.empirics', 'b4', 'mag', 'course.none'] },
    { id: 'diploma', label: 'Дипломи', types: ['bachelor.all', 'bachelor.standart', 'bachelor.empirics', 'master.all', 'master.standart', 'master.empirics'] },
    { id: 'science', label: 'Наукові', types: ['sci.referat', 'sci.practical', 'sci.report', 'sci.indz', 'sci.other', 'sci.none'] },
    { id: 'survey', label: 'Гугл-опитувальники', types: [] }
  ];
  function typeLabel(t) {
    if (t === 'b4') return '4 курс (бакалаврська theory only)';
    if (t === 'mag') return 'магістратура (магістерська theory only)';
    if (t === 'course.none') return 'без рівня чи пакета';
    if (t === 'sci.none') return 'без типу';
    const [a, b] = t.split('.');
    if (a === 'sci') return W().label(W().SCI_TYPES, b);
    if (LV[a]) return `${LV[a]} · ${PK[b]}`;
    return `${a === 'bachelor' ? 'бакалаврська' : 'магістерська'} · ${PK[b]}`;
  }
  /** Група й тип роботи замовлення. */
  function typeOf(o) {
    if (o.kind === 'survey') return { group: 'survey', type: '' };
    if (o.kind === 'science') return { group: 'science', type: W().SCI_TYPES.some((x) => x.id === o.sciType) ? 'sci.' + o.sciType : 'sci.none' };
    const lv = o.level;
    const pk = o.pkg;
    if (!lv || !pk || !PK[pk]) return { group: 'course', type: 'course.none' };
    if (LV[lv]) return { group: 'course', type: `${lv}.${pk}` };
    if (lv === 'bachelor' || lv === 'master') {
      if (pk === 'theory') return { group: 'course', type: lv === 'bachelor' ? 'b4' : 'mag' };
      return { group: 'diploma', type: `${lv}.${pk}` };
    }
    return { group: 'course', type: 'course.none' };
  }

  // ---------- Звідки клієнти (7.1) ----------
  const SOURCES = [
    { id: 'marko', label: 'Привів Марко' }, { id: 'nazik', label: 'Привів Назік' }, { id: 'client', label: 'За рекомендацією' },
    { id: 'self', label: 'Прийшов сам' }, { id: 'repeat', label: 'Повторні' }, { id: 'survey', label: 'Гугл-опитувальники' }, { id: 'none', label: 'Не вказано' }
  ];

  // ---------- Націнки й знижки (6.3, 6.4) ----------
  const TERM_NAMES = { deadline: 'до звичайного дедлайну', season: 'за сезон', month: 'за місяць', weeks2: 'за 2 тижні' };
  const TERM_ORDER = ['season', 'month', 'weeks2', 'deadline'];
  const PERIOD_ORDER = ['early', 'late', 'later', 'extreme', 'very'];
  const DISC = [
    { id: 'ambassador', label: 'амбасадор' }, { id: 'gold', label: 'золотий клієнт' }, { id: 'friend', label: 'друг — перше замовлення' },
    { id: 'early', label: 'ранній запис' }, { id: 'coupon', label: 'купон за друга (наукова)' }, { id: 'manual', label: 'вручну' }
  ];
  const GIFTS = [{ id: 'gold', label: 'золотому клієнтові' }, { id: 'early', label: 'за ранній запис' }, { id: 'semester', label: 'за семестр' }, { id: 'coupon', label: 'купон за друга' }];
  const FAILS = [{ id: 'expensive', label: 'дорого' }, { id: 'late', label: 'пізно' }, { id: 'gone', label: 'пропав' }, { id: 'other', label: 'інше' }, { id: 'none', label: 'не вказано' }];
  const pctText = (v) => U.num(r2(v));

  /** Націнки зі знімка ціни: { skip } — особистий клієнт Марка; { manual } — ціна не та, що порахувала CRM; інакше частини. */
  function markupsOf(o, personal) {
    if (o.kind !== 'course') return null;
    const c = o.calc;
    if (personal || (c && c.personal)) return { skip: true };
    const two = W().isTwoPart(o);
    const same = (a, b) => a != null && a !== '' && b != null && Math.abs(Number(a) - Number(b)) < 0.005;
    const ok = c && c.ok && c.kind === 'course' && c.cur === o.currency && Array.isArray(c.shares) && c.shares.length &&
      (two ? !!c.parts && same(W().partOf(o, 'theory').price, c.parts.theory) && same(W().partOf(o, 'empirics').price, c.parts.empirics)
        : !c.parts && same(o.price, c.total));
    if (!ok) return { manual: true };
    const hot = c.mult != null;
    const rec = [];
    const term = [];
    c.shares.forEach((s) => {
      const base = n0(s.base);
      const emp2 = !!c.two && s.part === 'empirics';
      const recV = emp2 ? 0 : hot ? r2(base * (n0(c.mult) - 1)) : r2(base * n0(c.recPct) / 100);
      const tp = emp2 || !hot ? n0(s.tpct) : 0;
      const termV = r2(base * tp / 100);
      if (has(recV)) rec.push({ key: c.period + '|' + (hot ? 'x' + n0(c.mult) : n0(c.recPct)), period: c.period, hot, pct: hot ? n0(c.mult) : n0(c.recPct), v: recV });
      if (has(termV)) term.push({ key: s.term + '|' + tp, term: s.term, pct: tp, v: termV });
    });
    const recSum = r2(rec.reduce((a, x) => a + x.v, 0));
    const termSum = r2(term.reduce((a, x) => a + x.v, 0));
    const round = r2(n0(c.total) - n0(c.list) - n0(c.addonsSum) - n0(c.presBase) - recSum - termSum);
    return { rec, term, round, total: r2(recSum + termSum + round), cur: c.cur };
  }

  /** Знижка замовлення за джерелами і подаровані add-ons. */
  function discountsOf(o) {
    if (o.kind === 'survey') return null;
    const two = W().isTwoPart(o);
    const amt = r2(two ? n0(W().partOf(o, 'theory').discount) + n0(W().partOf(o, 'empirics').discount) : n0(o.discount));
    const items = [];
    if (amt > 0.004) {
      const d = o.discCalc;
      const src = d && d.ok && Array.isArray(d.sources) ? d.sources.filter((x) => x && n0(x.pct) > 0) : [];
      const sum = src.reduce((a, x) => a + n0(x.pct), 0);
      if (d && d.ok && Math.abs(n0(d.amount) - amt) < 0.005 && src.length && sum > 0) {
        const tot = cents(amt);
        let left = tot;
        src.forEach((x, i) => {
          const v = i === src.length - 1 ? left : Math.round(tot * n0(x.pct) / sum);
          left -= v;
          items.push({ k: DISC.some((y) => y.id === x.k) ? x.k : 'manual', v: v / 100 });
        });
      } else items.push({ k: 'manual', v: amt });
    }
    const c = o.calc && o.calc.ok && o.calc.kind === 'course' ? o.calc : null;
    const gifts = [];
    if (c) Object.keys(c.free || {}).forEach((id) => { const f = c.free[id] || {}; if (n0(f.list) > 0 && GIFTS.some((g) => g.id === f.why)) gifts.push({ why: f.why, id, v: n0(f.list) }); });
    return { cur: o.currency, items, gifts, giftCur: c ? c.cur : o.currency, amount: amt };
  }

  // ---------- Факти про замовлення (один раз на «підпис» даних) ----------
  function sigOf() {
    const parts = [U.today()];
    ['orders', 'clients', 'settings', 'expenses'].forEach((n) => {
      const l = NG.store.list(n);
      let mx = '';
      l.forEach((r) => { if (r.updatedAt && r.updatedAt > mx) mx = r.updatedAt; });
      parts.push(l.length + ':' + mx);
    });
    const m = NG.store.list('money', { deleted: true });
    let mx = '';
    m.forEach((r) => { if (r.updatedAt && r.updatedAt > mx) mx = r.updatedAt; });
    parts.push(m.length + ':' + mx);
    return parts.join('|');
  }

  function buildFacts() {
    const orders = NG.store.list('orders');
    const today = U.today();
    // Для «повторне» без знімка (26.6): дні повної оплати замовлень клієнта (без «не відбулось» і опитувальників)
    const paidByClient = new Map();
    orders.forEach((o) => {
      if (!o.clientId || o.status === 'failed' || o.kind === 'survey') return;
      const d = NG.split.paidDay(o);
      if (!d) return;
      if (!paidByClient.has(o.clientId)) paidByClient.set(o.clientId, []);
      paidByClient.get(o.clientId).push({ id: o.id, d });
    });
    const repeatOf = (o) => {
      if (o.kind === 'survey') return false;
      const sc = o.splitCalc;
      if (sc && sc.ok && sc.repeat != null) return !!sc.repeat;
      const day = o.recordDate || today;
      return (paidByClient.get(o.clientId) || []).some((x) => x.id !== o.id && x.d <= day);
    };
    const facts = orders.map((o) => {
      const cl = O().clientOf(o);
      const personal = !!(cl && cl.personal);
      const t = typeOf(o);
      const cur = CURS.includes(o.currency) ? o.currency : (o.kind === 'course' ? 'USD' : 'UAH');
      const pays = (o.payments || []).filter((p) => p && n0(p.amount) > 0 && CURS.includes(p.currency) && p.date)
        .map((p) => ({ date: p.date, cur: p.currency, amount: n0(p.amount), eq: p.currency === cur ? n0(p.amount) : n0(NG.payments.eqOf(p, Object.assign({}, o, { currency: cur }))) }));
      const refs = (o.refunds || []).filter((r) => r && n0(r.amount) > 0 && CURS.includes(r.currency) && r.date)
        .map((r) => ({ date: r.date, cur: r.currency, amount: n0(r.amount), eq: r.currency === cur ? n0(r.amount) : n0(NG.payments.eqOf(r, Object.assign({}, o, { currency: cur }))) }));
      const paid = O().payStatusOf(o) === 'paid' && o.status !== 'cancelled' ? NG.split.paidDay(o) : '';
      const repeat = repeatOf(o);
      let src;
      if (o.kind === 'survey') src = 'survey';
      else if (repeat) src = 'repeat';
      else if (personal) src = 'marko';
      else src = ['marko', 'nazik', 'client', 'self'].includes(o.broughtBy) ? o.broughtBy : 'none';
      return {
        o, id: o.id, kind: o.kind, group: t.group, type: t.type, cur, personal, clientId: o.clientId || '',
        rec: o.recordDate || '', counted: NG.clients.counted(o), failed: o.status === 'failed', reason: o.failReason || '', note: o.failNote || '',
        paid, noPay: !!paid && o.kind !== 'survey' && O().paidNoRecord(o), pays, refs, net: r2(pays.reduce((a, p) => a + p.eq, 0) - refs.reduce((a, r) => a + r.eq, 0)), repeat, src,
        mk: markupsOf(o, personal), disc: discountsOf(o)
      };
    });
    // Гроші людей: поділ після оплати (16.4) і закриття місяців (16.7, 20.1)
    const splits = NG.wallets.moves().filter((m) => m.kind === 'split' && m.alloc && m.date)
      .map((m) => ({ date: m.date, cur: m.cur, marko: n0(m.alloc.marko), nazik: n0(m.alloc.nazik) }));
    const closings = NG.kasa.closings();
    const unclosed = NG.kasa.ready() ? NG.kasa.unclosed() : [];
    return { facts, splits, closings, unclosed };
  }

  let memo = { sig: '', F: null, per: new Map() };
  function data() {
    const sig = sigOf();
    if (memo.sig !== sig || !memo.F) memo = { sig, F: buildFacts(), per: new Map() };
    return memo;
  }

  // ---------- Розрахунок періоду ----------
  const inR = (p, d) => !!d && d >= p.from && d <= p.to;
  const inMonth = (m, d) => !!d && d.slice(0, 7) === m;
  /** Дохід (гроші, що прийшли) за датою: { UAH, USD }. */
  function incomeOf(F, test) {
    const s = zero();
    F.facts.forEach((f) => {
      f.pays.forEach((p) => { if (test(p.date)) add(s, p.cur, p.amount); });
      f.refs.forEach((r) => { if (test(r.date)) add(s, r.cur, -r.amount); });
    });
    return s;
  }
  /** Дохід за валютою ціни для замовлень list: { UAH, USD } і оплати не у валюті ціни { USD → UAH: { eq, got } }. */
  function priceIncome(list, p) {
    const s = zero();
    const other = { USD: { eq: 0, got: 0 }, UAH: { eq: 0, got: 0 } }; // ключ — валюта ціни
    list.forEach((f) => {
      f.pays.forEach((x) => { if (!inR(p, x.date)) return; add(s, f.cur, x.eq); if (x.cur !== f.cur) { other[f.cur].eq = r2(other[f.cur].eq + x.eq); other[f.cur].got = r2(other[f.cur].got + x.amount); } });
      f.refs.forEach((x) => { if (!inR(p, x.date)) return; add(s, f.cur, -x.eq); if (x.cur !== f.cur) { other[f.cur].eq = r2(other[f.cur].eq - x.eq); other[f.cur].got = r2(other[f.cur].got - x.amount); } });
    });
    return { s, other };
  }
  const pctOf = (a, b) => (b > 0 ? Math.round(a / b * 100) : 0);

  /** Усе для періоду p (запам'ятовується, доки дані й день ті самі). */
  function calc(p) {
    const D = data();
    const key = p.kind + ':' + p.d;
    if (D.per.has(key)) return D.per.get(key);
    const F = D.F;
    const R = compute(F, p);
    D.per.set(key, R);
    return R;
  }

  function compute(F, p) {
    const t = (d) => inR(p, d);
    const recorded = F.facts.filter((f) => f.counted && t(f.rec));
    const requests = F.facts.filter((f) => t(f.rec));
    const paid = F.facts.filter((f) => t(f.paid));
    const ly = lastYear(p);
    const income = incomeOf(F, t);
    const incomeLy = incomeOf(F, (d) => inR(ly, d));

    // Середній чек (6.2): сплачено за роботу ÷ кількість, окремо за валютою ціни; без опитувальників
    const avgOf = (list) => {
      const out = {};
      CURS.forEach((c) => {
        const l = list.filter((f) => f.cur === c);
        if (l.length) out[c] = { v: r2(l.reduce((a, f) => a + f.net, 0) / l.length), n: l.length };
      });
      return out;
    };
    // «Оплачено» без жодного запису оплати (Е5-46): у середній чек, націнки й знижки не входить
    const noPayList = paid.filter((f) => f.noPay).sort((a, b) => b.paid.localeCompare(a.paid) || String(b.o.createdAt || '').localeCompare(String(a.o.createdAt || '')));
    const noPay = { n: noPayList.length, course: noPayList.filter((f) => f.kind === 'course').length, orders: noPayList.map((f) => f.o) };
    const paidWorks = paid.filter((f) => f.kind !== 'survey' && !f.noPay);
    const avg = { all: avgOf(paidWorks), course: avgOf(paidWorks.filter((f) => f.kind === 'course')), science: avgOf(paidWorks.filter((f) => f.kind === 'science')) };

    // Місяці для «Доходу по місяцях» і «Найсильніших місяців» (5.2, 5.3)
    const win = p.kind === 'm' ? Array.from({ length: 12 }, (_, i) => X().shiftMonth(p.d, i - 11)) : p.months.slice();
    const months = win.map((m) => {
      const lyM = X().shiftMonth(m, -12);
      let nPays = 0;
      F.facts.forEach((f) => f.pays.forEach((x) => { if (inMonth(m, x.date)) nPays++; }));
      return {
        month: m, inc: incomeOf(F, (d) => inMonth(m, d)), ly: incomeOf(F, (d) => inMonth(lyM, d)),
        recs: F.facts.filter((f) => f.counted && inMonth(m, f.rec)).length, pays: nPays, future: m + '-01' > U.today()
      };
    });

    // Роботи за типами (6.1)
    const rowOf = (list) => {
      const pi = priceIncome(list, p);
      return { rec: list.filter((f) => f.counted && t(f.rec)).length, paid: list.filter((f) => t(f.paid)).length, inc: pi.s };
    };
    const works = GROUPS.map((g) => {
      const list = F.facts.filter((f) => f.group === g.id);
      return { id: g.id, label: g.label, row: rowOf(list), types: g.types.map((id) => Object.assign({ id, label: typeLabel(id) }, rowOf(list.filter((f) => f.type === id)))) };
    });
    const allPI = priceIncome(F.facts, p);
    const worksTotal = rowOf(F.facts);

    // Звідки клієнти (7.1)
    const sources = SOURCES.map((s) => {
      const list = F.facts.filter((f) => f.src === s.id);
      const r = rowOf(list);
      r.clients = new Set(list.filter((f) => f.counted && t(f.rec) && f.clientId).map((f) => f.clientId)).size;
      return Object.assign({ id: s.id, label: s.label }, r);
    });
    const srcTotal = Object.assign({ clients: new Set(recorded.filter((f) => f.clientId).map((f) => f.clientId)).size }, worksTotal);

    // Повторні клієнти (7.2)
    const recWorks = recorded.filter((f) => f.kind !== 'survey');
    const recClients = new Map();
    recWorks.forEach((f) => { if (!f.clientId) return; recClients.set(f.clientId, (recClients.get(f.clientId) || false) || f.repeat); });
    const repClients = Array.from(recClients.values()).filter(Boolean).length;
    const repWorks = recWorks.filter((f) => f.repeat).length;
    const repeat = { clients: recClients.size, repClients, pctClients: pctOf(repClients, recClients.size), works: recWorks.length, repWorks, pctWorks: pctOf(repWorks, recWorks.length) };

    // Запити, що не відбулись (7.3)
    const failed = requests.filter((f) => f.failed);
    const reasons = FAILS.map((r) => {
      const n = failed.filter((f) => (r.id === 'none' ? !FAILS.some((x) => x.id !== 'none' && x.id === f.reason) : f.reason === r.id)).length;
      return { id: r.id, label: r.label, n, pct: pctOf(n, failed.length) };
    });
    const notes = failed.filter((f) => f.reason === 'other' && String(f.note).trim())
      .sort((a, b) => b.rec.localeCompare(a.rec) || String(b.o.createdAt || '').localeCompare(String(a.o.createdAt || ''))).slice(0, 10).map((f) => String(f.note).trim());
    const req = { all: requests.length, failed: failed.length, pct: pctOf(failed.length, requests.length), reasons, notes };

    // Націнки (6.3): курсові й дипломи, оплачені в періоді. Без запису оплати (Е5-46) — перевіряється першою:
    // «N з M» + без запису + вручну + особисті = усі курсові й дипломи, оплачені в періоді
    const mkPaid = paid.filter((f) => f.kind === 'course' && f.mk && !f.noPay);
    const mkList = mkPaid.filter((f) => !f.mk.skip);
    const mkCalc = mkList.filter((f) => !f.mk.manual);
    const mkPersonal = mkPaid.filter((f) => f.mk.skip).length; // Е5-44 — А
    const recRows = new Map();
    const termRows = new Map();
    let roundSum = 0;
    let roundN = 0;
    let recN = 0;
    let termN = 0;
    let anyN = 0;
    mkCalc.forEach((f) => {
      const m = f.mk;
      const seenR = new Set();
      m.rec.forEach((x) => {
        const r = recRows.get(x.key) || { key: x.key, period: x.period, hot: x.hot, pct: x.pct, v: 0, n: 0 };
        r.v = r2(r.v + x.v);
        if (!seenR.has(x.key)) { r.n++; seenR.add(x.key); }
        recRows.set(x.key, r);
      });
      const seenT = new Set();
      m.term.forEach((x) => {
        const r = termRows.get(x.key) || { key: x.key, term: x.term, pct: x.pct, v: 0, n: 0 };
        r.v = r2(r.v + x.v);
        if (!seenT.has(x.key)) { r.n++; seenT.add(x.key); }
        termRows.set(x.key, r);
      });
      if (m.rec.length) recN++;
      if (m.term.length) termN++;
      if (has(m.round)) { roundSum = r2(roundSum + m.round); roundN++; }
      if (has(m.total)) anyN++;
    });
    const byOrder = (list, order, k) => list.sort((a, b) => order.indexOf(a[k]) - order.indexOf(b[k]) || a.pct - b.pct);
    const recList = byOrder(Array.from(recRows.values()), PERIOD_ORDER, 'period');
    const termList = byOrder(Array.from(termRows.values()), TERM_ORDER, 'term');
    const recSum = r2(recList.reduce((a, x) => a + x.v, 0));
    const termSum = r2(termList.reduce((a, x) => a + x.v, 0));
    const markups = {
      rec: { v: recSum, n: recN, rows: recList.map((x) => Object.assign(x, { label: `${NG.period.label(x.period) || x.period} (${x.hot ? '× ' + pctText(x.pct) : '+' + pctText(x.pct) + '%'})` })) },
      term: { v: termSum, n: termN, rows: termList.map((x) => Object.assign(x, { label: `${TERM_NAMES[x.term] || x.term} (+${pctText(x.pct)}%)` })) },
      round: { v: roundSum, n: roundN },
      total: { v: r2(recSum + termSum + roundSum), n: anyN },
      works: mkCalc.length, manual: mkList.length - mkCalc.length, personal: mkPersonal
    };

    // Знижки й бонуси (6.4): усі роботи, оплачені в періоді (крім «без запису оплати», Е5-46)
    const dRows = new Map(DISC.map((x) => [x.id, { id: x.id, label: x.label, n: 0, s: zero() }]));
    const gRows = new Map(GIFTS.map((x) => [x.id, { id: x.id, label: x.label, n: 0, s: zero() }]));
    const dTotal = { n: 0, s: zero() };
    const gTotal = { n: 0, s: zero() };
    const allTotal = { n: 0, s: zero() };
    const sciDisc = zero();
    paid.forEach((f) => {
      const d = f.disc;
      if (!d || f.noPay) return;
      const seen = new Set();
      d.items.forEach((x) => { const r = dRows.get(x.k); add(r.s, d.cur, x.v); add(dTotal.s, d.cur, x.v); add(allTotal.s, d.cur, x.v); if (!seen.has(x.k)) { r.n++; seen.add(x.k); } });
      if (f.kind === 'science') d.items.forEach((x) => add(sciDisc, d.cur, x.v));
      const seenG = new Set();
      d.gifts.forEach((x) => { const r = gRows.get(x.why); add(r.s, d.giftCur, x.v); add(gTotal.s, d.giftCur, x.v); add(allTotal.s, d.giftCur, x.v); if (!seenG.has(x.why)) { r.n++; seenG.add(x.why); } });
      if (d.items.length) dTotal.n++;
      if (d.gifts.length) gTotal.n++;
      if (d.items.length || d.gifts.length) allTotal.n++;
    });
    const discounts = { disc: Object.assign(dTotal, { rows: Array.from(dRows.values()).filter((r) => r.n) }), gifts: Object.assign(gTotal, { rows: Array.from(gRows.values()).filter((r) => r.n) }), total: allTotal, science: sciDisc };

    // Дохід кожного з вас (8.1)
    const pm = () => ({ marko: zero(), nazik: zero() });
    const people = { split: pm(), kasa: pm(), prem: pm(), total: pm() };
    const byMonth = new Map(p.months.map((m) => [m, pm()]));
    const addP = (who, k, cur, v, month) => {
      if (!has(v)) return;
      add(people[k][who], cur, v);
      add(people.total[who], cur, v);
      if (month && byMonth.has(month)) add(byMonth.get(month)[who], cur, v);
    };
    F.splits.forEach((x) => { if (!t(x.date)) return; addP('marko', 'split', x.cur, x.marko, x.date.slice(0, 7)); addP('nazik', 'split', x.cur, x.nazik, x.date.slice(0, 7)); });
    const closings = F.closings.filter((cl) => p.months.includes(cl.month));
    closings.forEach((cl) => {
      CURS.forEach((c) => { const x = (cl.cur || {})[c] || {}; addP('marko', 'kasa', c, x.marko, cl.month); addP('nazik', 'kasa', c, x.nazik, cl.month); });
      const pr = NG.kasa.premiumsOf(cl);
      addP('marko', 'prem', 'UAH', pr.marko, cl.month);
      addP('nazik', 'prem', 'UAH', pr.nazik, cl.month);
    });
    people.months = p.months.map((m) => Object.assign({ month: m }, byMonth.get(m)));

    // Каса, резерв і чорний день (8.2)
    const kasa = kasaOf(F, p, closings);

    // Порожньо (4): жодного запису, оплати, витрати й закриття
    const anyPay = F.facts.some((f) => f.pays.some((x) => t(x.date)) || f.refs.some((x) => t(x.date)));
    const anyExp = X().all().some((e) => t(e.date));
    const empty = !requests.length && !anyPay && !anyExp && !closings.length;

    return {
      p, ly, income, incomeLy, recorded: recorded.length, requests: requests.length, failed: failed.length, paid: paid.length, avg, noPay,
      months, works, worksTotal, otherCur: allPI.other, sources, srcTotal, repeat, req, markups, discounts, people, kasa,
      premiums: r2(closings.reduce((a, cl) => a + NG.kasa.premiumsOf(cl).total, 0)), empty
    };
  }

  /** Каса за закриттями місяців періоду (8.2). */
  function kasaOf(F, p, closings) {
    if (!NG.kasa.ready()) return { ready: false };
    const sum = (k) => { const s = zero(); closings.forEach((cl) => CURS.forEach((c) => add(s, c, ((cl.cur || {})[c] || {})[k]))); return s; };
    const over = sum('over');
    const bd = sum('blackDay');
    const res = sum('reserve');
    const rows = {
      income: sum('income'), expense: sum('expense'),
      premium: { UAH: r2(closings.reduce((a, cl) => a + NG.kasa.premiumsOf(cl).total, 0)), USD: 0 },
      marko: sum('marko'), nazik: sum('nazik'),
      toBD: { UAH: r2(bd.UAH + over.UAH), USD: r2(bd.USD + over.USD) }, fromBD: sum('fromBD'),
      reserve: { UAH: r2(res.UAH - over.UAH), USD: r2(res.USD - over.USD) }
    };
    const today = U.today();
    const startedMonths = p.months.filter((m) => m + '-01' <= today);
    const closedSet = new Set(closings.map((cl) => cl.month));
    const modes = { normal: closings.filter((cl) => cl.mode !== 'economy').length, economy: closings.filter((cl) => cl.mode === 'economy').length };
    const open = startedMonths.filter((m) => !closedSet.has(m));
    const pend = { in: zero(), out: zero(), months: [] };
    F.unclosed.forEach((x) => {
      const m = String(x.date || '').slice(0, 7);
      if (!open.includes(m)) return;
      add(pend.in, x.cur, x.in);
      add(pend.out, x.cur, x.out);
      if (!pend.months.includes(m)) pend.months.push(m);
    });
    pend.months.sort();
    const any = (s) => CURS.some((c) => has(s[c]));
    const pendAny = any(pend.in) || any(pend.out);
    // Стан на кінець періоду (як NG.kasa.pots, але на дату)
    const last = p.months.length ? p.months[p.months.length - 1] : p.to.slice(0, 7);
    const money = NG.store.list('money');
    const st = NG.wallets.startDoc(money);
    const end = { reserve: zero(), blackDay: zero() };
    CURS.forEach((c) => { end.reserve[c] = r2(n0(st && st.reserve && st.reserve[c])); end.blackDay[c] = r2(n0(st && st.blackDay && st.blackDay[c])); });
    F.closings.filter((cl) => cl.month <= last).forEach((cl) => CURS.forEach((c) => {
      const x = (cl.cur || {})[c] || {};
      end.reserve[c] = r2(end.reserve[c] + n0(x.reserve) - n0(x.over));
      end.blackDay[c] = r2(end.blackDay[c] + n0(x.blackDay) + n0(x.over) - n0(x.fromBD));
    }));
    NG.kasa.exchanges(money).forEach((e) => {
      if ((e.pot !== 'reserve' && e.pot !== 'blackDay') || !(String(e.date || '') <= p.to)) return;
      end[e.pot][e.from] = r2(end[e.pot][e.from] - n0(e.amount));
      end[e.pot][e.to] = r2(end[e.pot][e.to] + n0(e.toAmount));
    });
    const now = isCurrent(p) ? NG.kasa.reserveState() : null;
    return {
      ready: true, rows, closed: closings.length, months: startedMonths.length, modes, pend: pendAny ? pend : null,
      end, now: now ? { kasa: now.pots.kasa, reserve: now.reserve, limit: now.limit.value, blackDay: now.pots.blackDay } : null,
      moved: closings.length > 0 || pendAny
    };
  }

  NG.analytics = {
    KINDS, GROUPS, SOURCES, DISC, GIFTS, FAILS, TERM_NAMES, MONTHS, MON3,
    dmy, monthName, monthLoc, mon3, monthsIn, make, current, shift, lastYear, started, isCurrent, canNext, switchKind, fromParams, query,
    lastKind, rememberKind, chartCur, setChartCur, typeOf, typeLabel, markupsOf, discountsOf, calc,
    _memo: () => memo
  };
})(window.NG);
