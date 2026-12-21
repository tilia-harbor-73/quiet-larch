/* ==========================================================================
   js/money/wallets.js — три гаманці (ТЗ 16.1): у Марка, у Назіка і спільна
   каса; у кожному гривні й долари окремо. «Хто кому винен» (16.5, 26.1) і
   рух грошей. Лише розрахунки, без екранів.

   Гаманці не зберігаються готовими: CRM щоразу складає їх з того, що вже є
   в даних (26.9 — без зайвих читань і записів бази):
   • оплати в замовленнях — у того, хто взяв гроші (16.3); поки замовлення
     (частина) не оплачене повністю — «не розподілено», після — ділиться за
     поділом замовлення (js/money/order.js, 16.4);
   • повернення клієнтам (через скасування — з грошей замовлення, через
     помилку виконавця — з каси, 14.6);
   • колекція money: стартові залишки (запис start — вікно «Стартові
     залишки», рішення Е3-2) і «Передав» (type transfer: from, to, amount,
     currency, date, note);
   • витрати (етап 3, крок 6, js/money/expenses.js): з каси — гроші каси
     (заплатив Марко чи Назік — каса винна йому), прямі — гроші того, хто
     заплатив; вони повертаються йому з оплати замовлення, коли її ділять
     (14.6, 16.4); особисті гаманців не змінюють.
   Усередині — таблиця «у кого гроші (holder) → чиї вони (owner)»: holder —
   marko | nazik | kasa, owner — marko | nazik | kasa | free (не розподілено).
   Розрахунки між Марком і Назіком — балансом (26.1): зустрічні борги
   взаємно гасяться, видно лише різницю.
   Етап 3, крок 7 (js/money/kasa.js): каса, резерв і чорний день — усі в
   гаманці каси (16.1, рішення Е3-35), тож стартові резерв і чорний день
   тепер теж у ньому; закриття місяця (type close у колекції money): частки
   Марка й Назіка — їхні гроші, поки їх не взяли, каса винна їм («Передав»,
   16.7); обмін валют (type exchange) — у гаманці каси.
   Етап 3, крок 5 (новий файл); крок 6 — витрати, moves(…, until); крок 7 — каса.
   Етап 5, крок 4: премії, взяті закриттям місяця (поле premiums закриття,
   js/money/kasa.js), — теж гроші Марка й Назіка в касі: каса винна їм частку
   разом із преміями, «Передав» закриває борг (20.1, 16.7).
   Оновлено: 19.12.2026 · Етап 5, крок 4
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const O = () => NG.orders;
  const PM = () => NG.payments;
  const CURS = ['UAH', 'USD'];
  const HOLDERS = ['marko', 'nazik', 'kasa'];
  const OWNERS = ['marko', 'nazik', 'kasa', 'free'];
  const PEOPLE = ['marko', 'nazik'];
  const COL = 'money';
  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  const n0 = (v) => (v == null || v === '' || isNaN(Number(v)) ? 0 : Number(v));
  const other = (p) => (p === 'marko' ? 'nazik' : 'marko');

  /** Стартові залишки (запис start у колекції money) або null. */
  function startDoc(list) {
    const arr = list || NG.store.list(COL);
    return arr.find((x) => x && x.id === 'start' && !x.deletedAt) || null;
  }
  const transfers = (list) => (list || NG.store.list(COL)).filter((x) => x && x.type === 'transfer' && !x.deletedAt);

  // ---------- Рух грошей ----------
  /**
   * Усі рухи: [{ id, kind (start | pay | split | refund | expense | exchange | close | transfer), date, at, by, cur, amount,
   * orderId, k, holder, from, to, why, rate, eq, prepay, alloc, back, cat, deltas [{ holder, owner, cur, amount }] }].
   * data — { orders, money, expenses } (за замовчуванням — з бази на пристрої); until — лише до цього дня (РРРР-ММ-ДД).
   */
  function moves(dataIn, until) {
    const data = dataIn || {};
    const orders = (data.orders || NG.store.list('orders')).filter((o) => o && !o.deletedAt);
    const money = (data.money || NG.store.list(COL)).filter((x) => x && !x.deletedAt);
    const exps = NG.expenses ? NG.expenses.all(data.expenses || undefined) : [];
    const out = [];
    const st = startDoc(money);
    if (st) {
      const deltas = [];
      const add = (holder, owner, cur, amount) => { if (n0(amount)) deltas.push({ holder, owner, cur, amount: r2(amount) }); };
      CURS.forEach((cur) => {
        PEOPLE.forEach((p) => {
          const cash = n0(((st.cash || {})[p] || {})[cur]);
          const toP = n0(((st.owes || {})[p + 'To' + cap(other(p))] || {})[cur]);
          const toK = n0(((st.owes || {})[p + 'ToKasa'] || {})[cur]);
          add(p, other(p), cur, toP);
          add(p, 'kasa', cur, toK);
          add(p, p, cur, cash - toP - toK);
        });
        // Каса, резерв і чорний день — усі в гаманці каси (16.1, рішення Е3-35)
        add('kasa', 'kasa', cur, n0((st.kasa || {})[cur]) + n0((st.reserve || {})[cur]) + n0((st.blackDay || {})[cur]));
      });
      out.push({ id: 'start', kind: 'start', date: st.date || U.kyivDay(st.createdAt), at: st.updatedAt || st.createdAt || '', by: st.updatedBy || st.createdBy || '', doc: st, deltas });
    }
    orders.forEach((o) => {
      (o.payments || []).forEach((p) => {
        if (!p || !(n0(p.amount) > 0) || !p.currency) return;
        const holder = PM().takerOf(p, o);
        out.push({
          id: 'p-' + p.id, kind: 'pay', date: p.date, at: p.at || '', by: p.by || '', cur: p.currency, amount: n0(p.amount), orderId: o.id,
          k: p.part || '', holder, rate: p.rate || null, eq: p.eq == null ? null : p.eq, prepay: !!p.prepay, ocur: o.currency,
          deltas: [{ holder, owner: 'free', cur: p.currency, amount: n0(p.amount) }]
        });
      });
      (o.refunds || []).forEach((r) => {
        if (!r || !(n0(r.amount) > 0) || !r.currency) return;
        const from = r.why === 'error' ? (HOLDERS.includes(r.from) ? r.from : 'kasa') : (PEOPLE.includes(r.from) ? r.from : PM().takerDefault(o));
        const owner = r.why === 'error' ? 'kasa' : 'free';
        out.push({
          id: 'r-' + r.id, kind: 'refund', date: r.date, at: r.at || '', by: r.by || '', cur: r.currency, amount: n0(r.amount), orderId: o.id,
          k: r.part || '', from, why: r.why, note: r.note || '', deltas: [{ holder: from, owner, cur: r.currency, amount: -n0(r.amount) }]
        });
      });
      PM().allocation(o, data.expenses ? exps : undefined).forEach((b) => {
        if (b.reason) return;
        const day = splitDay(o, b.k);
        b.groups.forEach((g) => {
          const deltas = [{ holder: g.holder, owner: 'free', cur: g.cur, amount: -g.amount }];
          ['marko', 'nazik', 'cash'].forEach((key) => { const v = n0(g.alloc[key]); if (v) deltas.push({ holder: g.holder, owner: key === 'cash' ? 'kasa' : key, cur: g.cur, amount: v }); });
          // прямі витрати (14.6): тому, хто заплатив, — з цих грошей
          if (g.back) ['marko', 'nazik', 'kasa'].forEach((key) => { const v = n0(g.back[key]); if (v) deltas.push({ holder: g.holder, owner: key, cur: g.cur, amount: v }); });
          out.push({ id: `s-${o.id}-${b.k || 'all'}-${g.holder}-${g.cur}`, kind: 'split', date: day, at: '', by: '', cur: g.cur, amount: g.amount, orderId: o.id, k: b.k, holder: g.holder, alloc: g.alloc, back: g.back, deltas });
        });
      });
    });
    exps.forEach((e) => {
      const deltas = NG.expenses.deltas(e);
      if (!deltas.length) return; // особисті — гаманців не змінюють
      const o = e.orderId ? orders.find((x) => x.id === e.orderId) : null;
      out.push({
        id: 'e-' + e.id, kind: 'expense', date: e.date || U.kyivDay(e.createdAt), at: e.createdAt || '', by: e.createdBy || '', cur: e.currency, amount: n0(e.amount),
        holder: deltas[0].holder, cat: e.cat, src: e.src || NG.expenses.srcOf(e.cat), orderId: o ? o.id : '', k: o && e.cat === 'direct' ? NG.expenses.blockOf(e, o) : '', note: e.what || '', doc: e, deltas
      });
    });
    // Закриття місяця (16.7, js/money/kasa.js): частки Марка й Назіка — уже їхні гроші; поки
    // їх не взяли з каси, каса винна їм («Передав» закриває борг). Резерв і чорний день — у касі.
    money.filter((x) => x.type === 'close' && /^\d{4}-\d{2}$/.test(x.month || '')).forEach((cl) => {
      const deltas = [];
      const prem = cl.premiums || {};
      CURS.forEach((cur) => PEOPLE.forEach((p) => {
        const v = r2(n0(((cl.cur || {})[cur] || {})[p]) + (cur === 'UAH' ? n0(prem[p]) : 0));
        if (v) deltas.push({ holder: p, owner: 'kasa', cur, amount: -v }, { holder: p, owner: p, cur, amount: v });
      }));
      out.push({ id: 'c-' + cl.month, kind: 'close', date: cl.date || U.kyivDay(cl.createdAt), at: cl.createdAt || '', by: cl.createdBy || '', month: cl.month, doc: cl, deltas });
    });
    // Обмін валют (15.4.5) — у гаманці каси одна валюта стає іншою
    money.filter((x) => x.type === 'exchange').forEach((x) => {
      const a = n0(x.amount);
      const b = n0(x.toAmount);
      if (!(a > 0) || !(b > 0) || !CURS.includes(x.from) || !CURS.includes(x.to) || x.from === x.to) return;
      out.push({
        id: 'x-' + x.id, kind: 'exchange', date: x.date || U.kyivDay(x.createdAt), at: x.createdAt || '', by: x.createdBy || '', cur: x.from, amount: a, doc: x,
        deltas: [{ holder: 'kasa', owner: 'kasa', cur: x.from, amount: -a }, { holder: 'kasa', owner: 'kasa', cur: x.to, amount: b }]
      });
    });
    transfers(money).forEach((t) => {
      const a = n0(t.amount);
      if (!(a > 0) || !CURS.includes(t.currency) || !HOLDERS.includes(t.from) || !HOLDERS.includes(t.to) || t.from === t.to) return;
      let deltas;
      if (t.to === 'kasa') deltas = [{ holder: t.from, owner: 'kasa', cur: t.currency, amount: -a }, { holder: 'kasa', owner: 'kasa', cur: t.currency, amount: a }];
      else if (t.from === 'kasa') deltas = [{ holder: 'kasa', owner: 'kasa', cur: t.currency, amount: -a }, { holder: t.to, owner: 'kasa', cur: t.currency, amount: a }];
      else deltas = [{ holder: t.from, owner: t.to, cur: t.currency, amount: -a }, { holder: t.to, owner: t.to, cur: t.currency, amount: a }];
      out.push({ id: 't-' + t.id, kind: 'transfer', date: t.date || U.kyivDay(t.createdAt), at: t.createdAt || '', by: t.createdBy || '', cur: t.currency, amount: a, from: t.from, to: t.to, note: t.note || '', doc: t, deltas });
    });
    const rank = { start: 0, pay: 1, refund: 2, expense: 3, split: 4, exchange: 5, close: 6, transfer: 7 };
    out.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || rank[a.kind] - rank[b.kind] || String(a.at || '').localeCompare(String(b.at || '')));
    return until ? out.filter((m) => !m.date || m.date <= until) : out;
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  /** День поділу блоку: остання оплата блоку (або коли поставили «оплачено»). */
  function splitDay(o, k) {
    const days = PM().paymentsOf(o, k).map((p) => p.date).filter(Boolean).sort();
    if (days.length) return days[days.length - 1];
    const f = k ? `parts.${k}.payStatus` : 'payStatus';
    const e = (o.history || []).filter((x) => (x.changes || []).some((c) => c.f === f && c.to === 'paid')).pop();
    return e && e.at ? U.kyivDay(e.at) : (o.recordDate || '');
  }

  // ---------- Залишки ----------
  /** Таблиця bal[holder][owner][cur] з рухів. */
  function balances(mv) {
    const bal = {};
    HOLDERS.forEach((h) => { bal[h] = {}; OWNERS.forEach((ow) => { bal[h][ow] = { UAH: 0, USD: 0 }; }); });
    (mv || moves()).forEach((m) => m.deltas.forEach((d) => {
      if (!bal[d.holder] || !bal[d.holder][d.owner] || bal[d.holder][d.owner][d.cur] == null) return;
      bal[d.holder][d.owner][d.cur] = r2(bal[d.holder][d.owner][d.cur] + d.amount);
    }));
    return bal;
  }

  /**
   * Гаманці й «Хто кому винен» (16.5, 26.1): { cur: { marko: { total, own, partner, kasa, free },
   * nazik: { … }, kasa: { total, toCome } }, debts: [{ from, to, cur, amount }] }.
   * partner — скільки в його гаманці грошей партнера (після взаємного гасіння боргів),
   * kasa — скільки в ньому грошей каси (від’ємне — каса винна йому), free — не розподілено.
   */
  function summary(mvIn) {
    const bal = balances(mvIn);
    const res = { UAH: {}, USD: {}, debts: [] };
    CURS.forEach((cur) => {
      const tot = (h) => r2(OWNERS.reduce((s, ow) => s + bal[h][ow][cur], 0));
      const d = r2(bal.marko.nazik[cur] - bal.nazik.marko[cur]); // > 0 — Марко винен Назіку
      PEOPLE.forEach((p) => {
        const total = tot(p);
        const free = bal[p].free[cur];
        const kasa = bal[p].kasa[cur];
        const partner = p === 'marko' ? Math.max(0, d) : Math.max(0, -d);
        res[cur][p] = { total, own: r2(total - free - kasa - partner), partner: r2(partner), kasa: r2(kasa), free: r2(free) };
      });
      res[cur].kasa = { total: tot('kasa'), toCome: r2(res[cur].marko.kasa + res[cur].nazik.kasa) };
      if (d > 0.004) res.debts.push({ from: 'marko', to: 'nazik', cur, amount: r2(d) });
      if (d < -0.004) res.debts.push({ from: 'nazik', to: 'marko', cur, amount: r2(-d) });
      PEOPLE.forEach((p) => {
        const k = res[cur][p].kasa;
        if (k > 0.004) res.debts.push({ from: p, to: 'kasa', cur, amount: k });
        if (k < -0.004) res.debts.push({ from: 'kasa', to: p, cur, amount: r2(-k) });
      });
    });
    const order = { marko: 0, nazik: 1, kasa: 2 };
    res.debts.sort((a, b) => order[a.from] - order[b.from] || order[a.to] - order[b.to] || CURS.indexOf(a.cur) - CURS.indexOf(b.cur));
    return res;
  }

  /**
   * «Не розподілено» (16.3): [{ order, k, holder, cur, amount, prepay, reason, left, due }] — отримані
   * гроші замовлень, які ще не поділено (не оплачено повністю або поділу немає).
   */
  function undistributed(ordersIn) {
    const out = [];
    (ordersIn || NG.store.list('orders')).filter((o) => o && !o.deletedAt).forEach((o) => {
      PM().allocation(o).forEach((b) => {
        if (!b.reason) return;
        b.groups.forEach((g) => {
          if (!(g.amount > 0)) return;
          out.push({ order: o, k: b.k, holder: g.holder, cur: g.cur, amount: g.amount, prepay: g.prepay, reason: b.reason, due: PM().due(o, b.k), left: PM().left(o, b.k) });
        });
      });
    });
    return out.sort((a, b) => O().clientName(a.order).localeCompare(O().clientName(b.order), 'uk'));
  }

  // ---------- Записи ----------
  /** «Передав» (16.5): from → to, amount у валюті cur. */
  function transfer(from, to, amount, cur, date, note) {
    return NG.store.create(COL, { type: 'transfer', from, to, amount: r2(amount), currency: cur, date: date || U.today(), note: note || '' },
      NG.store.entry('create', null, { transfer: { from, to, amount: r2(amount), currency: cur } }));
  }
  /** Скасувати «Передав», записаний помилково (запис лишається з позначкою, як кошик). */
  function undoTransfer(t) {
    return NG.store.update(COL, t.id, { deletedAt: new Date().toISOString() }, NG.store.entry('undo'));
  }
  /** Зберегти стартові залишки (рішення Е3-2): перший раз — створити запис start, далі — змінити. */
  async function saveStart(values) {
    const cur = NG.store.get(COL, 'start');
    if (cur && !cur.deletedAt) {
      const diff = ['date', 'cash', 'owes', 'kasa', 'reserve', 'blackDay'].filter((k) => JSON.stringify(cur[k] || null) !== JSON.stringify(values[k] || null))
        .map((k) => ({ f: k, from: cur[k] == null ? null : cur[k], to: values[k] }));
      if (!diff.length) return false;
      await NG.store.update(COL, 'start', values, NG.store.entry('edit', diff));
      return true;
    }
    const made = await NG.store.createMissing(COL, [{ id: 'start', data: Object.assign({ type: 'start' }, values) }]);
    if (!made.length) {
      // Партнер щойно зберіг свої — оновимо їх нашими
      await NG.store.update(COL, 'start', values, NG.store.entry('edit', [{ f: 'all', from: null, to: values }]));
    }
    return true;
  }

  NG.wallets = { COL, CURS, HOLDERS, PEOPLE, startDoc, transfers, moves, splitDay, balances, summary, undistributed, transfer, undoTransfer, saveStart };
})(window.NG);
