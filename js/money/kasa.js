/* ==========================================================================
   js/money/kasa.js — спільна каса, резерв і чорний день, закриття місяця
   (ТЗ 15, 16.6, 16.7, 3.9; рішення Е3-10, Е3-35…Е3-37): лише розрахунки
   й записи, без екранів. Екран — «Фінанси» → «Каса» (js/pages/finance-kasa.js).

   Три частини каси (15.3; Е3-35 — усі три в гаманці каси, 16.1):
   • каса — гроші, що прийшли й ще не поділені: частки каси з поділу оплат
     замовлень (16.4; знижку на наукову оплачує каса — це її витрата, 15.2,
     11.1), мінус витрати каси (17.2 «спільна каса»: операційні, маркетинг,
     комісії, розвиток) і повернення через помилку виконавця (14.6, 15.2);
     стартова «Каса» зі «Стартових залишків» — надходження того місяця, з
     якого їх внесено (Е3-37); обмін валют у касі;
   • резерв — запас на витрати; ліміт = витрати каси за останні 3 закриті
     місяці (разом із тим, що закриваємо), поки їх менше трьох — стартовий
     ліміт із Налаштувань, 5 000 грн (Е3-36); резерв один, у гривнях: долари
     — за курсом НБУ дня закриття (Е3-10);
   • чорний день — подушка безпеки: з неї беремо, лише коли витрат більше,
     ніж прийшло, а резерву не вистачило (15.4.3).

   Що CRM уже поділила — пам’ятає кожне закриття (поле items: які записи й на
   які суми воно взяло). Тож запис, доданий чи змінений заднім числом (оплата
   за вже закритий місяць, виправлена витрата, замовлення в кошику), іде в
   наступне закриття — на різницю; нічого не губиться і не рахується двічі.

   Закриття місяця (15.4, 15.5, 16.7) — запис у колекції money:
     id 'close-РРРР-ММ', type 'close', month, date (день закриття), rate
     (курс НБУ дня закриття, гривень за $1; rateSrc nbu | manual | ''),
     limit { value, src start | history, months }, reserveBefore { UAH, USD },
     blackDayBefore, reserveValue (резерв у гривнях за курсом), mode
     normal | economy, pct { marko, nazik, blackDay } (з Налаштувань → «Каса»),
     cur { UAH | USD: { income, expense, marko, nazik, blackDay, reserve (зміна
     резерву з розподілу: + залишок або − покрите з резерву), fromBD (покрите
     з чорного дня), over (резерв понад ліміт → чорний день, спершу долари),
     short (не вистачило ні резерву, ні чорного дня — резерв у мінусі), case
     1 | 2 | 3 } }, items { ключ: { c, i, o, v } } (що поділено: надходження,
     витрати, обмін), late — скільки записів за попередні місяці.
     Режим один на місяць (Е3-10): резерв перед розподілом (гривні + долари за
     курсом) не нижчий за ліміт — звичайний (15.4), інакше — економний (15.5);
     кожна валюта ділиться окремо. Частки Марка й Назіка стають боргом каси
     перед ними (у гаманцях — «каса винна йому»), а «Передав» його закриває
     (16.7). Скасувати можна лише останнє закриття (deletedAt, як «Передав»).
   Обмін валют (15.4.5) — type 'exchange': date, pot kasa | reserve | blackDay,
     from, amount, to, toAmount, rate, rateSrc, note.
   Етап 5, крок 4 — премії в закритті (16.7, 20.1, 15.2; зміни до ТЗ Е5-33,
   Е5-34, Е5-36; js/money/premiums.js): до закриття місяця m ідуть премії, що
   чекають, з датою нарахування не пізніше межі (останній день найближчого
   місяця виплати, не пізнішого за m). Лише в звичайному розподілі: вільні
   гривні = прийшло − витрати каси (грн); премії — строго від найстарішої,
   та, що не входить цілою, — частиною (спільна — порівну, цілими гривнями),
   далі не беремо. Гривні діляться так, ніби витрат було «витрати + премії»
   (премія — витрата каси, 15.2); режим і ліміт резерву — без премій, і в
   записі закриття cur.UAH.expense — як і раніше лише звичайні витрати
   (Е5-34). Нове поле закриття: premiums { list [{ id, marko, nazik, part }],
   marko, nazik, total } — що взято; закриття без нього — «премій не було».
   Частка людини й її премії разом стають боргом каси перед нею («Передав»).
   Етап 3, крок 7 (новий файл).
   Оновлено: 19.12.2026 · Етап 5, крок 4
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const CURS = ['UAH', 'USD'];
  const COL = 'money';
  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  const cents = (n) => Math.round(Number(n) * 100);
  const n0 = (v) => (v == null || v === '' || isNaN(Number(v)) ? 0 : Number(v));
  const zero = () => ({ UAH: 0, USD: 0 });
  const X = () => NG.expenses;
  const MONTHS = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'];
  const POTS = [{ id: 'kasa', label: 'каса' }, { id: 'reserve', label: 'резерв' }, { id: 'blackDay', label: 'чорний день' }];

  /** 'листопад' (називний, з малої), 'листопад 2026' — коли рік не поточний. */
  function monthWord(m, withYear) {
    const s = MONTHS[Number(m.slice(5, 7)) - 1] || m;
    return withYear || m.slice(0, 4) !== U.today().slice(0, 4) ? `${s} ${m.slice(0, 4)}` : s;
  }

  // ---------- Налаштування (25: «Каса») ----------
  const settings = () => NG.price.doc('cash');
  const ready = () => !!(settings() && settings().normal && settings().economy);

  // ---------- Записи колекції money ----------
  const live = (list) => (list || NG.store.list(COL)).filter((x) => x && !x.deletedAt);
  /** Закриття місяців (без скасованих), від найстарішого. */
  const closings = (list) => live(list).filter((x) => x.type === 'close' && /^\d{4}-\d{2}$/.test(x.month || '')).sort((a, b) => a.month.localeCompare(b.month));
  const exchanges = (list) => live(list).filter((x) => x.type === 'exchange' && n0(x.amount) > 0 && n0(x.toAmount) > 0);
  const lastClosing = (list) => { const c = closings(list); return c.length ? c[c.length - 1] : null; };

  // ---------- Записи, з яких складається каса ----------
  /** Знижку на наукову оплачує каса (11.1, 14.6, 15.2): скільки з цього блоку (у валюті замовлення). */
  function discountOf(o, k) {
    if (!o || o.splitWhy) return 0; // поділ вручну — CRM не знає, з чого він складається
    const sc = o.splitCalc;
    const b = sc && sc.blocks ? sc.blocks[k || ''] : null;
    if (!b || !Array.isArray(b.items)) return 0;
    const actual = NG.payments.splitOf(o, k || '');
    if (!actual || !NG.split.equal(b.split, actual)) return 0;
    return r2(b.items.filter((x) => x && x.k === 'discount').reduce((s, x) => s - n0(x.split && x.split.cash), 0));
  }

  /**
   * Записи каси з даних (поточні суми): [{ key, kind, date, cur, in, out, conv, orderId, k, ref }].
   * key — сталий ключ (той самий запис після змін), in — надійшло в касу, out — витрата каси,
   * conv — обмін валют у касі (± у своїй валюті). data — { orders, money, expenses } або нічого (з бази).
   */
  function ledger(dataIn) {
    const data = dataIn || null;
    const mv = NG.wallets.moves(data || undefined);
    const orders = new Map((data && data.orders ? data.orders : NG.store.list('orders')).map((o) => [o.id, o]));
    const out = [];
    const push = (x) => { if (cents(x.in) || cents(x.out) || cents(x.conv)) out.push(Object.assign({ in: 0, out: 0, conv: 0 }, x, { key: x.key + '_' + x.cur })); };
    mv.forEach((m) => {
      if (m.kind === 'start') {
        CURS.forEach((c) => push({ key: 'start', kind: 'start', date: m.date, cur: c, in: r2(n0(((m.doc || {}).kasa || {})[c])) }));
      } else if (m.kind === 'split') {
        const cash = n0(m.alloc && m.alloc.cash);
        const o = orders.get(m.orderId);
        const disc = discountOf(o, m.k);
        let exp = 0;
        if (disc > 0) {
          const s = NG.payments.splitOf(o, m.k || '') || {};
          const tot = ['marko', 'nazik', 'cash'].reduce((a, x) => a + n0(s[x]), 0);
          const got = ['marko', 'nazik', 'cash'].reduce((a, x) => a + n0(m.alloc[x]), 0);
          exp = tot ? r2(disc * got / tot) : 0;
        }
        let inc = r2(cash + exp);
        if (inc < 0) { exp = r2(exp - inc); inc = 0; }
        push({ key: m.id, kind: 'split', date: m.date, cur: m.cur, in: inc, out: exp, orderId: m.orderId, k: m.k });
      } else if (m.kind === 'expense' && m.src === 'kasa') {
        push({ key: m.id, kind: 'expense', date: m.date, cur: m.cur, out: r2(m.amount), cat: m.cat, note: m.note, payer: m.holder, orderId: m.orderId, ref: m.doc });
      } else if (m.kind === 'refund' && m.why === 'error') {
        push({ key: m.id, kind: 'refund', date: m.date, cur: m.cur, out: r2(m.amount), orderId: m.orderId, k: m.k, payer: m.from, note: m.note });
      } else if (m.kind === 'exchange' && m.doc && m.doc.pot === 'kasa') {
        push({ key: m.id + '_f', kind: 'exchange', date: m.date, cur: m.doc.from, conv: -r2(m.doc.amount), ref: m.doc });
        push({ key: m.id + '_t', kind: 'exchange', date: m.date, cur: m.doc.to, conv: r2(m.doc.toAmount), ref: m.doc });
      }
    });
    return out;
  }

  /** Скільки з кожного запису вже поділили закриття: Map ключ → { i, o, v }. */
  function closedMap(list) {
    const map = new Map();
    closings(list).forEach((c) => Object.keys(c.items || {}).forEach((k) => {
      const it = c.items[k] || {};
      const x = map.get(k) || { i: 0, o: 0, v: 0 };
      map.set(k, { i: r2(x.i + n0(it.i)), o: r2(x.o + n0(it.o)), v: r2(x.v + n0(it.v)) });
    }));
    return map;
  }

  /** Ще не поділене: записи з різницею між поточною сумою й тим, що вже поділили закриття. */
  function unclosed(dataIn) {
    const money = dataIn && dataIn.money ? dataIn.money : NG.store.list(COL);
    const done = closedMap(money);
    const seen = new Set();
    const out = [];
    ledger(dataIn).forEach((x) => {
      seen.add(x.key);
      const d = done.get(x.key) || { i: 0, o: 0, v: 0 };
      const y = Object.assign({}, x, { in: r2(x.in - d.i), out: r2(x.out - d.o), conv: r2(x.conv - d.v), was: d });
      if (cents(y.in) || cents(y.out) || cents(y.conv)) out.push(y);
    });
    // Записи, яких уже немає (скасовані витрати, замовлення в кошику) — повернути поділене
    done.forEach((d, key) => {
      if (seen.has(key) || !(cents(d.i) || cents(d.o) || cents(d.v))) return;
      const cur = key.slice(-3);
      if (!CURS.includes(cur)) return;
      // дата невідома — потрапить у найближче закриття
      out.push({ key, kind: 'gone', date: '', cur, in: -d.i, out: -d.o, conv: -d.v, was: d, gone: true });
    });
    return out.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  }

  // ---------- Каса, резерв, чорний день ----------
  /** { kasa, reserve, blackDay: { UAH, USD } } зараз (або до закриття before — 'РРРР-ММ', не включно). */
  function pots(dataIn) {
    const money = dataIn && dataIn.money ? dataIn.money : NG.store.list(COL);
    const st = NG.wallets.startDoc(money);
    const res = { kasa: zero(), reserve: zero(), blackDay: zero() };
    CURS.forEach((c) => {
      res.reserve[c] = r2(n0(st && st.reserve && st.reserve[c]));
      res.blackDay[c] = r2(n0(st && st.blackDay && st.blackDay[c]));
    });
    closings(money).forEach((cl) => CURS.forEach((c) => {
      const x = (cl.cur || {})[c] || {};
      res.reserve[c] = r2(res.reserve[c] + n0(x.reserve) - n0(x.over));
      res.blackDay[c] = r2(res.blackDay[c] + n0(x.blackDay) + n0(x.over) - n0(x.fromBD));
    }));
    exchanges(money).forEach((e) => {
      if (e.pot !== 'reserve' && e.pot !== 'blackDay') return;
      res[e.pot][e.from] = r2(res[e.pot][e.from] - n0(e.amount));
      res[e.pot][e.to] = r2(res[e.pot][e.to] + n0(e.toAmount));
    });
    unclosed(dataIn).forEach((x) => { res.kasa[x.cur] = r2(res.kasa[x.cur] + x.in - x.out + x.conv); });
    return res;
  }
  /** Резерв у гривнях: гривні + долари за курсом (Е3-10); без курсу — лише гривні (dollarsNoRate — чи є долари). */
  function valueUah(sum, rate) {
    const usd = n0(sum.USD);
    return r2(n0(sum.UAH) + (rate > 0 ? usd * rate : 0));
  }

  // ---------- Ліміт резерву (15.3, Е3-36) ----------
  const expUah = (cl) => r2(n0(((cl.cur || {}).UAH || {}).expense) + n0(((cl.cur || {}).USD || {}).expense) * n0(cl.rate));
  /**
   * Ліміт для наступного закриття: поки закритих місяців (разом із цим) менше, ніж reserveMonths, —
   * стартовий ліміт; далі — сума витрат каси за останні reserveMonths закриттів (разом із цим).
   * prev — закриття до цього; thisExp — витрати цього місяця { UAH, USD }; rate — курс дня закриття.
   */
  function limitFor(prev, thisExp, rate, month) {
    const cs = settings() || {};
    const k = Math.max(1, Math.round(n0(cs.reserveMonths) || 3));
    if (prev.length + 1 < k) return { value: r2(n0(cs.reserveStart)), src: 'start', months: [] };
    const last = prev.slice(-(k - 1));
    const sum = last.reduce((s, cl) => s + expUah(cl), 0) + n0(thisExp.UAH) + n0(thisExp.USD) * n0(rate);
    return { value: r2(sum), src: 'history', months: last.map((cl) => cl.month).concat(month ? [month] : []) };
  }
  /** Ліміт зараз (для показу й сповіщення): до трьох закриттів — стартовий, далі — за останніми закриттями. */
  function limitNow(list) {
    const cs = settings() || {};
    const k = Math.max(1, Math.round(n0(cs.reserveMonths) || 3));
    const cl = closings(list);
    if (cl.length < k) return { value: r2(n0(cs.reserveStart)), src: 'start', months: [] };
    const last = cl.slice(-k);
    return { value: r2(last.reduce((s, c) => s + expUah(c), 0)), src: 'history', months: last.map((c) => c.month) };
  }

  /** Курс для показу: сьогоднішній НБУ з пам’яті пристрою, інакше — з останнього закриття. */
  function rateNow(list) {
    const c = NG.rates.cached(U.today());
    if (c) return c;
    const l = lastClosing(list);
    return l && l.rate > 0 ? l.rate : null;
  }

  /** Стан резерву зараз: { reserve, value, limit, full, mode, rate, noRate, pct }. */
  function reserveState(dataIn) {
    const money = dataIn && dataIn.money ? dataIn.money : NG.store.list(COL);
    const p = pots(dataIn);
    const rate = rateNow(money);
    const lim = limitNow(money);
    const value = valueUah(p.reserve, rate);
    const full = value >= lim.value - 0.004;
    return { pots: p, reserve: p.reserve, value, limit: lim, full, mode: full ? 'normal' : 'economy', rate, noRate: !rate && !!cents(p.reserve.USD), pct: lim.value > 0 ? Math.max(0, Math.min(100, value / lim.value * 100)) : 100 };
  }

  // ---------- Розподіл однієї валюти (15.4, 15.5) ----------
  /**
   * I — прийшло, E — витрати, p — { marko, nazik, blackDay } (%; решта — на витрати),
   * potR / potB — що є в резерві й чорному дні в цій валюті.
   * → { income, expense, marko, nazik, blackDay, reserve, fromBD, short, case }.
   */
  function distribute(I, E, p, potR, potB) {
    let ic = cents(I);
    let ec = cents(E);
    if (ic < 0) { ec -= ic; ic = 0; }
    if (ec < 0) { ic -= ec; ec = 0; }
    const pm = n0(p.marko);
    const pn = n0(p.nazik);
    const pb = n0(p.blackDay);
    const s = pm + pn + pb;
    const rest = 100 - s;
    const res = { income: ic / 100, expense: ec / 100, marko: 0, nazik: 0, blackDay: 0, reserve: 0, fromBD: 0, short: 0, case: 1 };
    if (ec * 100 <= ic * rest + 1e-6) {
      // 1. Витрати не більші за частку «на витрати»: Марку, Назіку й у чорний день — від усього, решта — у резерв
      const m = Math.round(ic * pm / 100);
      const n = Math.round(ic * pn / 100);
      const b = Math.round(ic * pb / 100);
      Object.assign(res, { marko: m / 100, nazik: n / 100, blackDay: b / 100, reserve: (ic - m - n - b - ec) / 100, case: 1 });
    } else if (ec <= ic) {
      // 2. Більші: спершу витрати, залишок — у тій самій пропорції
      const rem = ic - ec;
      const m = s ? Math.round(rem * pm / s) : 0;
      const n = s ? Math.round(rem * pn / s) : 0;
      const b = rem - m - n;
      Object.assign(res, { marko: m / 100, nazik: n / 100, blackDay: b / 100, reserve: 0, case: 2 });
    } else {
      // 3. Більші за все, що прийшло: різниця — з резерву, потім з чорного дня
      const short = ec - ic;
      const fromR = Math.min(short, Math.max(0, cents(potR)));
      const left = short - fromR;
      const fromB = Math.min(left, Math.max(0, cents(potB)));
      const left2 = left - fromB;
      Object.assign(res, { reserve: -(fromR + left2) / 100, fromBD: fromB / 100, short: left2 / 100, case: 3 });
    }
    return res;
  }

  // ---------- Який місяць закривати (3.9, 16.7) ----------
  const monthEnd = (m) => X().monthEnd(m);
  const nextMonth = (m) => X().shiftMonth(m, 1);
  /** Найстаріший місяць, що вже скінчився і має що ділити, або null. */
  function pendingMonth(todayIn, dataIn) {
    const today = todayIn || U.today();
    const money = dataIn && dataIn.money ? dataIn.money : NG.store.list(COL);
    const items = unclosed(dataIn);
    if (!items.length) return null;
    const last = lastClosing(money);
    const dated = items.filter((x) => x.date);
    const first = String(dated.length ? dated[0].date : today).slice(0, 7);
    let m = last ? nextMonth(last.month) : first;
    if (!last && first > m) m = first;
    for (let i = 0; i < 240 && monthEnd(m) < today; i++, m = nextMonth(m)) {
      const end = monthEnd(m);
      if (items.some((x) => String(x.date || '') <= end)) return m;
    }
    return null;
  }
  /** Чи можна закрити місяць m (уже скінчився, не закритий, немає раніших незакритих). */
  function canClose(m, todayIn) {
    const p = pendingMonth(todayIn);
    return !!p && p === m;
  }

  // ---------- Підготовка закриття (16.7) ----------
  /**
   * Розподіл каси за місяць m з курсом rate (гривень за $1; може бути null, якщо доларів немає).
   * → { month, rate, needRate, limit, reserveBefore, blackDayBefore, reserveValue, mode, pct,
   *     cur { UAH, USD }, items, late, list (записи), empty }.
   */
  function prepare(m, rateIn, dataIn) {
    const money = dataIn && dataIn.money ? dataIn.money : NG.store.list(COL);
    const rate = rateIn > 0 ? Number(rateIn) : null;
    const end = monthEnd(m);
    const list = unclosed(dataIn).filter((x) => String(x.date || '') <= end);
    const I = zero();
    const E = zero();
    const items = {};
    list.forEach((x) => {
      I[x.cur] = r2(I[x.cur] + x.in + x.conv);
      E[x.cur] = r2(E[x.cur] + x.out);
      items[x.key] = { c: x.cur, i: r2(x.in), o: r2(x.out), v: r2(x.conv) };
    });
    const prev = closings(money).filter((cl) => cl.month < m);
    const before = pots(dataIn);
    // До закриття «каса» — увесь ще не поділений залишок; резерв і чорний день — як є
    const lim = limitFor(prev, E, rate, m);
    const value = valueUah(before.reserve, rate);
    const usdInvolved = !!(cents(before.reserve.USD) || cents(I.USD) || cents(E.USD) || (lim.src === 'history' && prev.slice(-2).some((cl) => cents(((cl.cur || {}).USD || {}).expense))));
    const needRate = usdInvolved && !rate;
    const mode = value >= lim.value - 0.004 ? 'normal' : 'economy';
    const cs = settings() || {};
    const pct = Object.assign({ marko: 0, nazik: 0, blackDay: 0 }, cs[mode] || {});
    // Премії (20.1, 5.2 завдання кроку 4): лише гривні; режим і ліміт — без них
    const freeUah = r2(I.UAH - E.UAH);
    const prem = NG.prem ? NG.prem.forClosing(m, mode, freeUah, money) : { due: [], dueTotal: 0, take: [], P: 0, marko: 0, nazik: 0, bound: '', free: 0, mode };
    const cur = {};
    CURS.forEach((c) => {
      const pp = c === 'UAH' ? prem.P : 0;
      cur[c] = distribute(I[c], r2(E[c] + pp), pct, before.reserve[c], before.blackDay[c]);
      cur[c].over = 0;
      if (pp) { cur[c].expense = r2(cur[c].expense - pp); cur[c].premium = pp; }
    });
    // Резерв понад ліміт → у чорний день, спершу долари (15.4.4, Е3-10)
    const after = { UAH: r2(before.reserve.UAH + cur.UAH.reserve), USD: r2(before.reserve.USD + cur.USD.reserve) };
    let excess = cents(valueUah(after, rate)) - cents(lim.value);
    if (excess > 0) {
      if (rate && cents(after.USD) > 0) {
        const usd = Math.min(cents(after.USD), Math.floor(excess / rate));
        if (usd > 0) { cur.USD.over = usd / 100; excess -= Math.round(usd * rate); }
      }
      if (excess > 0 && cents(after.UAH) > 0) cur.UAH.over = Math.min(cents(after.UAH), excess) / 100;
    }
    const late = list.filter((x) => String(x.date || '').slice(0, 7) < m).length;
    return {
      month: m, rate, needRate, limit: lim, reserveBefore: before.reserve, blackDayBefore: before.blackDay, reserveValue: value,
      mode, pct, cur, items, late, list, empty: !list.length, prem
    };
  }

  /** Що буде в резерві й чорному дні після закриття. */
  function afterClose(calc) {
    const res = { reserve: zero(), blackDay: zero() };
    CURS.forEach((c) => {
      const x = calc.cur[c];
      res.reserve[c] = r2(calc.reserveBefore[c] + x.reserve - x.over);
      res.blackDay[c] = r2(calc.blackDayBefore[c] + x.blackDay + x.over - x.fromBD);
    });
    return res;
  }

  // ---------- Записи ----------
  const closeId = (m) => 'close-' + m;
  /** Поле premiums закриття: що взято з премій (20.1). */
  function premiumsField(calc) {
    const p = calc.prem || {};
    const list = (p.take || []).map((x) => ({ id: x.id, marko: r2(x.marko), nazik: r2(x.nazik), part: !!x.part }));
    return { list, marko: r2(n0(p.marko)), nazik: r2(n0(p.nazik)), total: r2(n0(p.P)) };
  }
  /** Премії, взяті закриттям: { marko, nazik, total, list } (старі закриття — нулі). */
  const premiumsOf = (cl) => {
    const p = (cl && cl.premiums) || {};
    return { marko: n0(p.marko), nazik: n0(p.nazik), total: n0(p.total), list: Array.isArray(p.list) ? p.list : [] };
  };
  /** Закрити місяць (16.7): записати розподіл. → true, якщо записано; false — партнер щойно закрив цей місяць. */
  async function close(calc, rateSrc) {
    const id = closeId(calc.month);
    const data = {
      type: 'close', month: calc.month, date: U.today(), rate: calc.rate || null, rateSrc: calc.rate ? (rateSrc || 'nbu') : '',
      limit: calc.limit, reserveBefore: calc.reserveBefore, blackDayBefore: calc.blackDayBefore, reserveValue: calc.reserveValue,
      mode: calc.mode, pct: calc.pct, cur: calc.cur, items: calc.items, late: calc.late,
      premiums: premiumsField(calc)
    };
    const hist = { close: { month: calc.month, mode: calc.mode } };
    const was = NG.store.get(COL, id);
    if (was && !was.deletedAt) return false;
    if (was) {
      // Закриття цього місяця колись скасували — записуємо нове поверх
      await NG.store.update(COL, id, Object.assign({}, data, { deletedAt: null }), NG.store.entry('close-again', null, hist));
      return true;
    }
    const made = await NG.store.createMissing(COL, [{ id, data }]);
    return made.length > 0;
  }
  /** Скасувати закриття (лише останнє): запис лишається з позначкою, розподіл повертається в касу. */
  function undoClose(cl) {
    const last = lastClosing();
    if (!last || last.id !== cl.id) return Promise.reject(new Error('Скасувати можна лише останнє закриття.'));
    return NG.store.update(COL, cl.id, { deletedAt: new Date().toISOString() }, NG.store.entry('undo'));
  }
  /** Обмін валют (15.4.5): pot — kasa | reserve | blackDay. */
  function exchange(v) {
    const data = {
      type: 'exchange', date: v.date || U.today(), pot: v.pot, from: v.from, amount: r2(v.amount), to: v.to, toAmount: r2(v.toAmount),
      rate: v.rate || null, rateSrc: v.rateSrc || '', note: v.note || ''
    };
    return NG.store.create(COL, data, NG.store.entry('create', null, { exchange: { pot: v.pot, from: v.from, amount: data.amount, to: v.to, toAmount: data.toAmount } }));
  }
  function undoExchange(x) {
    return NG.store.update(COL, x.id, { deletedAt: new Date().toISOString() }, NG.store.entry('undo'));
  }

  // ---------- Для показу ----------
  /** Частки Марка й Назіка з закриття — для «Передав». */
  const payouts = (cl) => ['marko', 'nazik'].map((p) => ({ who: p, sum: { UAH: n0(((cl.cur || {}).UAH || {})[p]), USD: n0(((cl.cur || {}).USD || {})[p]) }, prem: premiumsOf(cl)[p] }));
  const potLabel = (id) => (POTS.find((p) => p.id === id) || {}).label || '';
  const modeLabel = (mode) => (mode === 'economy' ? 'економний' : 'звичайний');

  NG.kasa = {
    COL, CURS, POTS, MONTHS, monthWord, settings, ready, closings, exchanges, lastClosing, discountOf, ledger, closedMap, unclosed,
    pots, valueUah, expUah, limitFor, limitNow, rateNow, reserveState, distribute, pendingMonth, canClose, prepare, afterClose,
    closeId, close, undoClose, exchange, undoExchange, payouts, premiumsOf, potLabel, modeLabel
  };
})(window.NG);
