/* ==========================================================================
   js/money/order.js — гроші одного замовлення (ТЗ 16.2–16.4, 16.8–16.10,
   14.6, 26.1, 26.2, 26.11; рішення Е3-25…Е3-27): лише розрахунки, без екранів.

   Оплати (payments, К3-3) з етапу 3, кроку 5 мають ще й:
     taker — хто взяв гроші: marko | nazik (16.3; за замовчуванням — Назік,
       а від особистих клієнтів Марка — Марко);
     rate, rateSrc (nbu | manual), eq — якщо валюта оплати не та, що в
       замовленні: курс НБУ на день оплати (гривень за $1, 26.3) і скільки це
       у валюті замовлення (16.2); prepay — передоплата (16.9–16.10).
   Повернення клієнту (refunds) — [{ id, amount, currency, date, why: cancel
     (скасування, зайва оплата — з грошей замовлення) | error (помилка
     виконавця — зі спільної каси, 14.6, 15.2), from: marko | nazik | kasa,
     part, eq, note, by, at }].
   Скасування після початку роботи (cancelCost, Е3-25…Е3-27) — { v, crm, sum,
     why, done { theory, empirics }, items [{ k, amount, list, f, kept }],
     parts { theory, empirics: { sum, split, kept } } | null, split, at, by }:
     зроблені теорія й емпіріка — за цінами theory only / empirica only з
     націнками замовлення (вгору до 5 USD, 13.7); оплачену частину повного
     пакета не перераховуємо (Е3-26); наукова — 0, суму вписують вручну
     (Е3-27); сума ділиться за формулою (14.6).

   Поділ грошей (16.3, 16.4): поки замовлення (у повних пакетах — частина)
   не оплачене повністю (статус оплати «оплачено»), отримані гроші — «не
   розподілено» в того, хто їх узяв. Після повної оплати кожна валюта
   ділиться окремо (14.1) в пропорції поділу замовлення: ділимо ті гроші, які
   реально прийшли (16.2), до 0,01, різниця від округлення — виконавцю (26.1).
   Передоплата (16.9, 16.10, Е3-28): у рахунок передоплати йдуть усі гроші,
   отримані за замовлення (вона зараховується в ціну), а не лише оплати з
   позначкою «передоплата»; рядок «Передоплата» потрібен, лише поки робота не
   почалась (статуси «нове», «погоджено»), а вже отриману передоплату видно
   завжди (show).
   Етап 3, крок 6: прямі витрати по замовленню (14.6, 16.4; js/money/expenses.js)
   віднімаються від суми до поділу: коли блок ділять, той, хто заплатив,
   спершу отримує свою витрату з грошей цього блоку — у тій самій валюті,
   якщо клієнт платив у ній, інакше за курсом НБУ на день витрати (Е3-11);
   решта ділиться в пропорції поділу, тож кожна частка менша на той самий
   відсоток (Е3-32). Витрата, записана після поділу, перераховує його (Е3-34).
   Етап 3, крок 5 (новий файл; правка Е3-28 — 08.12.2026).
   Етап 4, крок 3: замовлення проблемного клієнта «за згодою обох» (поле
   problemTerms, 11.8, Е4-10) — передоплата не потрібна, якщо її ще не
   записали; записану видно, як і раніше (agreed — без «ще …» і кнопки).
   Правка за переглядом (2026.12.12-9, уточнення 1а): gotPrepay — сума лише оплат із
   позначкою «передоплата» (у валюті замовлення) для рядка «за згодою обох»; got —
   як і раніше, усі гроші замовлення (Е3-28).
   Етап 5, крок 2а: гугл-опитувальник під ключ — передоплати немає (зміна до ТЗ
   від 17.12.2026, 16.9); скасування після початку роботи — як у наукової: частин
   і пакетів немає, CRM ставить 0, суму «за зроблене» вписують вручну.
   Оновлено: 17.12.2026 · Етап 5, крок 2а
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const O = () => NG.orders;
  const W = () => NG.work;
  const P = () => NG.price;
  const SP = () => NG.split;
  const KEYS = ['marko', 'nazik', 'cash'];
  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  const cents = (n) => Math.round(Number(n) * 100);
  const ceilTo = (n, step) => Math.ceil(r2(n) / step - 1e-9) * step;
  const num = (v) => (v == null || v === '' || isNaN(Number(v)) ? null : Number(v));

  // ---------- Хто взяв гроші (16.3) ----------
  /** За замовчуванням: від особистих клієнтів Марка — Марко, від клієнтів «Марти» — Назік. */
  const takerDefault = (o) => (O().isPersonal(o) ? 'marko' : 'nazik');
  const takerOf = (p, o) => (p && (p.taker === 'marko' || p.taker === 'nazik') ? p.taker : takerDefault(o));

  // ---------- Блоки: усе замовлення ('') або частини повного пакета ----------
  /** Блоки грошей: у повних пакетах — theory, empirics (і '' — оплати без частини, записані до вибору пакета). */
  function blocks(o) {
    if (!W().isTwoPart(o)) return [''];
    const out = ['theory', 'empirics'];
    if ((o.payments || []).some((p) => p && !p.part)) out.push('');
    return out;
  }
  const inBlock = (x, o, k) => (W().isTwoPart(o) ? (k ? x.part === k : !x.part) : true);
  const paymentsOf = (o, k) => (o.payments || []).filter((p) => p && inBlock(p, o, k));
  const refundsOf = (o, k, why) => (o.refunds || []).filter((r) => r && (!why || r.why === why) && (k === undefined || inBlock(r, o, k)));

  // ---------- Валюта й курс (16.2, 26.2) ----------
  /** Скільки це у валюті замовлення: та сама валюта — сума; інша — eq (за курсом дня оплати). */
  function eqOf(x, o) {
    if (!x) return 0;
    if (x.currency === o.currency) return Number(x.amount) || 0;
    return num(x.eq) || 0;
  }
  /**
   * Сума до сплати в іншій валюті: долари → гривні за курсом (вниз до цілого, 26.2);
   * гривні → долари (теж униз до цілого).
   */
  function convertDue(amount, from, to, rate) {
    if (amount == null || from === to) return amount;
    if (!(rate > 0)) return null;
    const x = from === 'USD' ? r2(amount * rate) : r2(amount / rate);
    return Math.max(0, Math.floor(x + 1e-9));
  }
  /** Сума до округлення (для пояснення «152 × 44,85 = 6 817,20»). */
  function convertRaw(amount, from, to, rate) {
    if (amount == null || from === to || !(rate > 0)) return amount;
    return from === 'USD' ? r2(amount * rate) : r2(amount / rate);
  }
  /**
   * Еквівалент оплати у валюті замовлення. Якщо клієнт заплатив усю суму, яку CRM
   * назвала в іншій валюті (з округленням униз на користь клієнта, 26.2), — це вся
   * решта до сплати (тест 28.7: 6 817 грн = $152).
   */
  function eqFor(amount, payCur, orderCur, rate, left) {
    if (payCur === orderCur) return r2(amount);
    if (!(rate > 0)) return null;
    const raw = payCur === 'UAH' ? r2(amount / rate) : r2(amount * rate);
    if (left > 0 && raw < left && amount >= convertDue(left, orderCur, payCur, rate)) return r2(left);
    return raw;
  }

  // ---------- Скільки треба й скільки оплачено ----------
  /** Скасоване після початку роботи з розрахунком «за зроблене» (Е3-25). */
  const cancelledAfter = (o) => o.status === 'cancelled' && !!o.cancelledAfterStart && !!(o.cancelCost && o.cancelCost.v);
  const cancelledBefore = (o) => o.status === 'cancelled' && !o.cancelledAfterStart;
  /**
   * Скільки клієнт має заплатити (у валюті замовлення): звичайно — «До сплати»; скасоване до
   * початку роботи — 0 (16.10); після початку — оплата за зроблене (14.6, Е3-25…Е3-27).
   * part — частина повного пакета; '' — оплати без частини (до вибору пакета) — 0.
   */
  function due(o, part) {
    if (cancelledBefore(o)) return 0;
    const two = W().isTwoPart(o);
    if (two && part === '') return 0;
    if (cancelledAfter(o)) {
      const c = o.cancelCost;
      if (two && part) return c.parts && c.parts[part] ? num(c.parts[part].sum) || 0 : 0;
      return num(c.sum) || 0;
    }
    return O().toPay(o, part || undefined);
  }
  /** Оплачено у валюті замовлення (з еквівалентами оплат в іншій валюті), мінус повернення через скасування. */
  function paidEq(o, part) {
    const k = part == null ? undefined : part;
    const pay = (k === undefined ? (o.payments || []) : paymentsOf(o, k)).reduce((s, p) => s + eqOf(p, o), 0);
    const back = refundsOf(o, k, 'cancel').reduce((s, r) => s + eqOf(r, o), 0);
    return r2(pay - back);
  }
  /** Скільки ще до сплати (не менше 0); null — суму ще не вказано. */
  function left(o, part) {
    const d = due(o, part);
    if (d == null) return null;
    return Math.max(0, r2(d - paidEq(o, part)));
  }
  /** Що підказати як статус оплати після нової оплати: paid, якщо оплачено не менше, ніж треба. */
  function guessStatus(o, part, extraEq) {
    const d = due(o, part);
    const got = r2(paidEq(o, part) + (extraEq || 0));
    if (d != null && got >= d && (d > 0 || got > 0)) return 'paid';
    return got > 0 ? 'partial' : 'unpaid';
  }

  // ---------- Поділ отриманих грошей (16.3, 16.4, 16.8) ----------
  /** Поділ блоку у валюті замовлення { marko, nazik, cash } або null. */
  function splitOf(o, k) {
    if (cancelledAfter(o)) {
      const c = o.cancelCost;
      const s = k ? (c.parts && c.parts[k] ? c.parts[k].split : null) : c.split;
      return valid(s) ? s : null;
    }
    if (W().isTwoPart(o)) {
      if (k) { const s = W().partOf(o, k).split; return valid(s) ? s : null; }
      // оплати без частини — за поділом обох частин разом
      const a = W().partOf(o, 'theory').split;
      const b = W().partOf(o, 'empirics').split;
      if (!valid(a) || !valid(b)) return null;
      const s = {};
      KEYS.forEach((x) => { s[x] = r2((Number(a[x]) || 0) + (Number(b[x]) || 0)); });
      return s;
    }
    return valid(o.split) ? o.split : null;
  }
  function valid(s) {
    if (!s || !KEYS.some((k) => s[k] != null && s[k] !== '')) return false;
    return cents(KEYS.reduce((a, k) => a + (Number(s[k]) || 0), 0)) !== 0;
  }
  /** Блок оплачено повністю (статус оплати «оплачено», К3-3). */
  function isPaid(o, k) {
    if (W().isTwoPart(o) && !k) return O().payStatusOf(o) === 'paid';
    return O().payStatusOf(o, k || undefined) === 'paid';
  }
  /** Хто отримує різницю від округлення (26.1): виконавець блоку. */
  function execOf(o, k) {
    if (O().isPersonal(o)) return 'marko';
    const j = o.partExec;
    if (k && j && (j[k] === 'marko' || j[k] === 'nazik')) return j[k];
    return o.executor === 'nazik' ? 'nazik' : 'marko';
  }
  /** amount (центи) у пропорції s; різниця — rest. */
  function shareProp(amount, s, rest) {
    const a = cents(amount);
    const tot = KEYS.reduce((x, k) => x + cents(Number(s[k]) || 0), 0);
    const out = {};
    KEYS.forEach((k) => { out[k] = tot ? Math.round(a * cents(Number(s[k]) || 0) / tot) : 0; });
    out[rest] += a - KEYS.reduce((x, k) => x + out[k], 0);
    const res = {};
    KEYS.forEach((k) => { res[k] = out[k] / 100; });
    return res;
  }

  /**
   * Прямі витрати блоку (14.6, Е3-11, Е3-32): з грошей блоку (groups — { holder, cur, amount, eq })
   * спершу повертаємо кожну витрату тому, хто заплатив: та сама валюта — з грошей у цій валюті
   * (спершу з тих, що в нього самого), інша — за еквівалентом (курс НБУ на день витрати; гроші
   * в іншій валюті — за курсом оплати). → { rem (центи, що лишилися до поділу), back (центи
   * кому повернули: { marko, nazik, kasa }), items [{ id, payer, cur, amount, eq, short }] }.
   * short — скільки не вистачило грошей замовлення (у валюті витрати).
   */
  function reimburse(o, list, exps) {
    const rem = new Map(list.map((g) => [g, cents(g.amount)]));
    const back = new Map(list.map((g) => [g, { marko: 0, nazik: 0, kasa: 0 }]));
    const ratio = (g) => (g.cur === o.currency ? 1 : (Number(g.amount) ? (Number(g.eq) || 0) / Number(g.amount) : 0));
    const items = [];
    exps.forEach((e) => {
      const payer = ['marko', 'nazik', 'kasa'].includes(e.payer) ? e.payer : 'kasa';
      const amt = Number(e.amount) || 0;
      const eEq = NG.expenses.eqOf(e, o);
      const first = (a, b) => (a.holder === payer ? 0 : 1) - (b.holder === payer ? 0 : 1);
      let need = cents(amt);
      list.filter((g) => g.cur === e.currency).sort(first).forEach((g) => {
        const t = Math.min(need, rem.get(g));
        if (t > 0) { rem.set(g, rem.get(g) - t); back.get(g)[payer] += t; need -= t; }
      });
      if (need > 0 && eEq > 0 && amt > 0) {
        const per = eEq / amt; // валюта замовлення за одиницю валюти витрати
        let needEq = need * per;
        list.filter((g) => g.cur !== e.currency).sort(first).forEach((g) => {
          const rt = ratio(g);
          if (!(rt > 0) || needEq < 0.5) return;
          const t = Math.min(rem.get(g), Math.round(needEq / rt));
          if (t > 0) { rem.set(g, rem.get(g) - t); back.get(g)[payer] += t; needEq -= t * rt; }
        });
        need = needEq >= 0.5 ? Math.round(needEq / per) : 0;
      }
      items.push({ id: e.id, payer, cur: e.currency, amount: amt, eq: eEq, short: need / 100 });
    });
    return { rem, back, items };
  }

  /**
   * Як розподілено гроші замовлення: [{ k, paid, split, reason, groups: [{ holder, cur, amount, eq,
   * alloc { marko, nazik, cash } | null, back { marko, nazik, kasa } | null, prepay }], exps }]. reason —
   * чому не розподілено: unpaid (ще не оплачено повністю), nosplit (поділу немає), '' — розподілено.
   * holder — у кого гроші. Повернення через скасування зменшують отримане в того, хто їх віддав.
   * back — скільки з цих грошей повернуто тим, хто заплатив прямі витрати (14.6); exps — прямі
   * витрати блоку (повернуто / ще чекають поділу). expsIn — прямі витрати замовлення (для копії),
   * за замовчуванням — з бази на пристрої.
   */
  function allocation(o, expsIn) {
    const direct = NG.expenses ? (expsIn ? NG.expenses.directOf(o, expsIn) : NG.expenses.directOf(o)) : [];
    return blocks(o).map((k) => {
      const groups = new Map();
      const g = (holder, cur) => {
        const id = holder + '|' + cur;
        if (!groups.has(id)) groups.set(id, { holder, cur, amount: 0, eq: 0, prepay: 0 });
        return groups.get(id);
      };
      paymentsOf(o, k).forEach((p) => {
        if (!(Number(p.amount) > 0) || !p.currency) return;
        const x = g(takerOf(p, o), p.currency);
        x.amount = r2(x.amount + Number(p.amount));
        x.eq = r2(x.eq + eqOf(p, o));
        if (p.prepay) x.prepay = r2(x.prepay + Number(p.amount));
      });
      refundsOf(o, k, 'cancel').forEach((r) => {
        if (!(Number(r.amount) > 0) || !r.currency) return;
        const holder = r.from === 'marko' || r.from === 'nazik' ? r.from : takerDefault(o);
        const x = g(holder, r.currency);
        x.amount = r2(x.amount - Number(r.amount));
        x.eq = r2(x.eq - eqOf(r, o));
      });
      const list = Array.from(groups.values()).filter((x) => cents(x.amount) !== 0);
      const paid = isPaid(o, k);
      const split = splitOf(o, k);
      const reason = !paid ? 'unpaid' : !split ? 'nosplit' : '';
      const exps = direct.filter((e) => NG.expenses.blockOf(e, o) === k);
      if (reason) {
        list.forEach((x) => { x.alloc = null; x.back = null; });
        return { k, paid, split, reason, groups: list, exps: exps.map((e) => ({ id: e.id, payer: e.payer, cur: e.currency, amount: Number(e.amount) || 0, eq: NG.expenses.eqOf(e, o), wait: true })) };
      }
      const rb = reimburse(o, list, exps);
      list.forEach((x) => {
        const b = rb.back.get(x);
        x.back = (b.marko || b.nazik || b.kasa) ? { marko: b.marko / 100, nazik: b.nazik / 100, kasa: b.kasa / 100 } : null;
        x.alloc = shareProp(rb.rem.get(x) / 100, split, execOf(o, k));
      });
      return { k, paid, split, reason, groups: list, exps: rb.items };
    });
  }

  // ---------- Передоплата (16.9, 16.10) ----------
  const PREPAY_WHY = [
    { id: 'delays', label: 'затримки чи конфлікт' },
    { id: 'unpaid', label: 'не оплатив попередню роботу' }
  ];
  /** Розмір роботи для таблиці 16.9: science | course23 | thesis. */
  function prepayCat(o) {
    if (o.kind === 'science') return 'science';
    if (o.kind !== 'course' || !o.level) return '';
    return o.level === 'c2' || o.level === 'c3' ? 'course23' : 'thesis';
  }
  const CAT_LABEL = { science: 'наукова робота', course23: 'курсова 2–3 курсу', thesis: 'бакалаврська чи магістерська' };
  /**
   * Передоплата: null — не потрібна (клієнт не проблемний, особистий клієнт Марка — 1.9 —, статус
   * «проблемний» знято, 16.10, або замовлення «за згодою обох», Е4-10); інакше { why, pct, amount, cur,
   * cat, got, gotPrepay, done, byParts, base, unknown (не обрано, чому проблемний — Е3-13), noPrice, agreed
   * («за згодою обох», а передоплату вже записали) }. got — усі гроші замовлення (Е3-28);
   * gotPrepay — лише оплати з позначкою «передоплата» (для рядка «за згодою обох», уточнення 1а).
   * Відсоток — від повної суми замовлення (з націнками й add-ons), вгору до 5 грн чи $ (16.10),
   * але не більше за саму суму.
   */
  const BEFORE_WORK = ['new', 'agreed'];
  function prepay(o) {
    if (o && o.kind === 'survey') return null; // гугл-опитувальник — без передоплати (крок 2а)
    const c = O().clientOf(o);
    if (!c || c.deletedAt || !c.problem || c.personal) return null;
    const why = c.problem.kind === 'delays' || c.problem.kind === 'unpaid' ? c.problem.kind : '';
    const cat = prepayCat(o);
    // 16.10: передоплата зараховується в ціну — у її рахунок ідуть усі гроші, отримані за замовлення
    const pays = (o.payments || []).filter(Boolean);
    const got = r2(pays.reduce((s, p) => s + eqOf(p, o), 0));
    const flagged = pays.some((p) => p.prepay);
    const gotPrepay = r2(pays.filter((p) => p.prepay).reduce((s, p) => s + eqOf(p, o), 0));
    // Е4-10: «за згодою обох» — без передоплати; уже записану передоплату видно далі
    const agreed = !!(o.problemTerms && o.problemTerms.mode === 'agreed');
    if (agreed && !flagged) return null;
    // Е3-28: рядок потрібен, лише поки робота не почалась; уже отриману передоплату видно завжди
    const show = BEFORE_WORK.includes(o.status) || flagged;
    const out = { why, cat, cur: o.currency, got, gotPrepay, flagged, show, unknown: !why, byParts: cat === 'thesis' && why === 'unpaid', agreed };
    const pp = P().doc('prepay');
    if (!why || !cat || !pp || !pp[cat]) return Object.assign(out, { pct: null, amount: null });
    const pct = Number(pp[cat][why]);
    const base = O().toPay(o);
    if (base == null) return Object.assign(out, { pct, amount: null, noPrice: true });
    const step = Number(pp.roundTo) || 5;
    const amount = Math.min(base, ceilTo(base * pct / 100, step));
    return Object.assign(out, { pct, base, amount, done: got >= amount && amount > 0 });
  }

  // ---------- Скасування після початку роботи (14.6, 26.11, Е3-25…Е3-27) ----------
  /** Частини, які є в роботі: курсова 2–3 курсу all-inclusive / standart і повні пакети — обидві. */
  function pieces(o) {
    if (o.kind !== 'course' || !o.pkg) return [];
    if (o.pkg === 'theory') return ['theory'];
    if (o.pkg === 'empirics') return ['empirics'];
    return ['theory', 'empirics'];
  }
  /** Що вже зроблено (за етапами «теорія» й «емпірика»; емпірика — ще й якщо роботу здано). */
  function doneGuess(o) {
    const st = o.stages || {};
    return {
      theory: !!(st.theory && st.theory.done) || (o.pkg === 'theory' && W().SUBMITTED.includes(o.status)),
      empirics: !!(st.empirics && st.empirics.done) || W().SUBMITTED.includes(o.status)
    };
  }
  /** Ціна окремого пакета (theory only / empirica only) з націнками замовлення (13.7, 26.11). */
  function piecePrice(o, piece) {
    const c = o.calc && o.calc.ok && o.calc.kind === 'course' ? o.calc : null;
    const pl = P().at((c && c.at) || o.recordDate || U.today());
    const lv = pl && pl.course ? pl.course[o.level] || {} : {};
    const list = Number(lv[piece === 'theory' ? 'theory' : 'empirics']);
    if (!(list > 0)) return null;
    if (!c || c.personal) return { list, f: 1, amount: list, plain: !c };
    const two = W().isTwoPart(o);
    const sh = (c.shares || []).find((s) => s.part === piece) || (!two && c.shares && c.shares.length === 1 ? c.shares[0] : null);
    const f = sh && sh.f ? Number(sh.f) : 1;
    return { list, f, amount: f === 1 ? list : ceilTo(list * f, Number(c.round) || 5) };
  }
  /**
   * Оплата за зроблене: done — { theory, empirics }. → { ok, sum, items [{ k, amount, list, f, kept,
   * plain }], parts { theory, empirics } | null, science, why }.
   */
  function cancelCalc(o, done) {
    const d = done || doneGuess(o);
    if (o.kind === 'science') return { ok: true, science: true, sum: 0, items: [], parts: null };
    if (o.kind === 'survey') return { ok: true, science: true, survey: true, sum: 0, items: [], parts: null };
    if (o.kind !== 'course' || !o.pkg) return { ok: false, why: 'pkg', sum: 0, items: [], parts: null };
    const two = W().isTwoPart(o);
    const items = [];
    let bad = false;
    pieces(o).forEach((k) => {
      if (two && O().payStatusOf(o, k) === 'paid') { items.push({ k, amount: O().toPay(o, k) || 0, kept: true }); return; }
      if (!d[k]) { items.push({ k, amount: 0, notDone: true }); return; }
      const x = piecePrice(o, k);
      if (!x) { bad = true; items.push({ k, amount: 0, noList: true }); return; }
      items.push(Object.assign({ k }, x));
    });
    const sum = r2(items.reduce((s, x) => s + (x.amount || 0), 0));
    const parts = two ? { theory: items.find((x) => x.k === 'theory'), empirics: items.find((x) => x.k === 'empirics') } : null;
    return { ok: !bad, why: bad ? 'list' : '', sum, items, parts };
  }

  /** Поділ суми за зроблене за формулою (14.6): як звичайне замовлення, без add-ons і знижки. */
  function cancelSplit(o, sums, done) {
    const repeat = o.splitCalc && o.splitCalc.ok ? !!o.splitCalc.repeat : undefined;
    const two = W().isTwoPart(o);
    const v = Object.assign({}, o, { addons: {}, presentation: false, calc: null, discount: 0, addonsBy: {} });
    if (two) {
      v.parts = {
        theory: Object.assign({}, W().partOf(o, 'theory'), { price: sums.theory || 0, discount: 0 }),
        empirics: Object.assign({}, W().partOf(o, 'empirics'), { price: sums.empirics || 0, discount: 0 })
      };
    } else {
      v.price = sums[''] || 0;
      const j = SP().jointOf(o);
      if (j && done && !(done.theory && done.empirics)) {
        v.executor = done.theory ? j.theory : j.empirics;
        v.partExec = null;
      }
    }
    const r = SP().calc(v, { repeat });
    if (!r.ok) return { ok: false, why: r.why, r };
    if (two) return { ok: true, r, parts: { theory: SP().splitOf(r, 'theory'), empirics: SP().splitOf(r, 'empirics') } };
    return { ok: true, r, split: SP().splitOf(r, '') };
  }

  NG.payments = {
    KEYS, PREPAY_WHY, CAT_LABEL, takerDefault, takerOf, blocks, paymentsOf, refundsOf, eqOf, convertDue, convertRaw, eqFor,
    cancelledAfter, cancelledBefore, due, paidEq, left, guessStatus, splitOf, isPaid, execOf, shareProp, reimburse, allocation,
    prepayCat, prepay, pieces, doneGuess, piecePrice, cancelCalc, cancelSplit
  };
})(window.NG);
