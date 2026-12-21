/* ==========================================================================
   js/money/expenses.js — витрати (ТЗ 17; 14.6 «прямі витрати», 15.2, 16.4;
   рішення Е3-11, Е3-12, Е3-29…Е3-34): лише дані й розрахунки, без екранів.

   Витрата — запис у колекції expenses:
     date, amount, currency (UAH | USD), cat — категорія 17.2, src — звідки
     платимо (за категорією, 17.2: kasa — спільна каса, order — сума
     замовлення до поділу, self — той, хто витратив; зберігається в записі),
     payer — хто заплатив (marko | nazik | kasa — готівкою з каси; особисті —
     лише Марко чи Назік), orderId — прив’язка ('' — «загальна»), part —
     частина повного пакета для прямої витрати (theory | empirics, Е3-31),
     what — «Що саме» (необов’язково, Е3-30), rate, rateSrc (nbu | manual),
     eq — пряма витрата не у валюті замовлення: курс НБУ на день витрати і
     скільки це у валюті замовлення (Е3-11), photo — фото чека (необов’язкове,
     Е3-29): { state: 'pending', rid, bytes, at, by } — чекає на перенесення
     на Диск (js/money/receipts.js), { state: 'drive', fileId, url, name, at,
     by } — уже на Диску бізнес-акаунта.
   Скасувати запис — deletedAt (як «Передав»): запис лишається в базі й у
   технічному файлі копії, у списках і розрахунках його немає.

   Гроші (js/money/wallets.js):
   • з каси (операційні, маркетинг, комісії, розвиток) — гроші каси: заплатив
     Марко чи Назік — каса винна йому; заплатили з каси — менше в касі;
   • прямі — заплатив зі своїх; віднімаються від суми замовлення до поділу
     (14.6) і повертаються тому, хто заплатив, з оплати замовлення, коли її
     ділять (16.4; js/money/order.js);
   • особисті — гроші того, хто витратив: гаманців і боргів не змінюють,
     видно у звітах.
   Звіт місяця (17.3): по категоріях, по кожному (хто заплатив), чистий
   прибуток (Е3-33: дохід — оплати клієнтів за місяць мінус повернення, як
   у Е3-16; мінус витрати, крім особистих; гривні й долари окремо + разом
   у гривнях за курсом НБУ на останній день місяця, для поточного — на
   сьогодні), баланс розрахунків між Марком і Назіком на кінець місяця.
   Етап 3, крок 6 (новий файл).
   Етап 5, крок 5: звіт і дохід — ще й за будь-який проміжок дат (reportRange,
   incomeRange, profitRange) для «Аналітики» → «Звіт» за місяць, семестр чи рік
   (17.3, Е5-8); помісячні report, income, profit лишились (Головна) і рахують
   те саме.
   Оновлено: 21.12.2026 · Етап 5, крок 5
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const W = () => NG.work;
  const COL = 'expenses';
  const CURS = ['UAH', 'USD'];
  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  const num = (v) => (v == null || v === '' || isNaN(Number(v)) ? null : Number(v));

  // ---------- Категорії (17.2) ----------
  const CATS = [
    { id: 'operational', label: 'операційні', examples: 'підписки, Telegram Premium, місце на Google Диску', src: 'kasa' },
    { id: 'direct', label: 'прямі', examples: 'респонденти, платні статті, друк роботи', src: 'order' },
    { id: 'marketing', label: 'маркетинг і рефералка', examples: 'знижки, купони, подарунки клієнтам', src: 'kasa' },
    { id: 'fees', label: 'комісії й податки', examples: 'перекази, обмін валют, податки, якщо буде ФОП', src: 'kasa' },
    { id: 'growth', label: 'розвиток', examples: 'книги, курси', src: 'kasa' },
    { id: 'personal', label: 'особисті', examples: 'те, що стосується одного з вас', src: 'self' }
  ];
  const SRC = { kasa: 'спільна каса', order: 'сума замовлення до поділу', self: 'той, хто витратив' };
  const PAYERS = [{ id: 'marko', label: 'Марко' }, { id: 'nazik', label: 'Назік' }, { id: 'kasa', label: 'з каси' }];
  const cat = (id) => CATS.find((c) => c.id === id) || null;
  const catLabel = (id) => (cat(id) || {}).label || '';
  const srcOf = (catId) => (cat(catId) || {}).src || 'kasa';
  const payerName = (p) => (p === 'kasa' ? 'каса' : (NG.dict.people[p] || {}).name || '');

  // ---------- Список ----------
  /** Живі витрати (без скасованих). list — свої дані (копія) або з бази на пристрої. */
  const all = (list) => (list || NG.store.list(COL)).filter((e) => e && !e.deletedAt && Number(e.amount) > 0 && CURS.includes(e.currency));
  const byDate = (a, b) => String(a.date || '').localeCompare(String(b.date || '')) || String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
  /** Витрати, прив’язані до замовлення (усі категорії). */
  const ofOrder = (orderId, list) => all(list).filter((e) => e.orderId === orderId).sort(byDate);
  /** Прямі витрати замовлення (14.6). */
  const directOf = (o, list) => (o ? all(list).filter((e) => e.cat === 'direct' && e.orderId === o.id).sort(byDate) : []);
  /** Блок грошей замовлення, від якого віднімається пряма витрата: частина повного пакета (Е3-31, за замовчуванням емпіріка) або '' — усе замовлення. */
  const blockOf = (e, o) => (W().isTwoPart(o) ? (e.part === 'theory' ? 'theory' : 'empirics') : '');
  /** Скільки це у валюті замовлення: та сама валюта — сума; інша — eq (за курсом НБУ на день витрати, Е3-11) або null. */
  function eqOf(e, o) {
    if (!o || e.currency === o.currency) return Number(e.amount) || 0;
    return num(e.eq);
  }

  // ---------- Гроші: що витрата робить із гаманцями (js/money/wallets.js) ----------
  /**
   * Зміни в гаманцях [{ holder, owner, cur, amount }]: з каси — гроші каси (заплатив Марко чи Назік —
   * каса винна йому); пряма — гроші того, хто заплатив (повернуться з оплати замовлення); особиста — нічого.
   */
  function deltas(e) {
    const a = Number(e.amount) || 0;
    if (!(a > 0)) return [];
    const src = e.src || srcOf(e.cat);
    const payer = ['marko', 'nazik', 'kasa'].includes(e.payer) ? e.payer : 'kasa';
    if (src === 'self') return [];
    if (src === 'order') return [{ holder: payer, owner: payer, cur: e.currency, amount: -a }];
    return [{ holder: payer, owner: 'kasa', cur: e.currency, amount: -a }];
  }

  // ---------- Місяць ----------
  const monthOf = (date) => String(date || '').slice(0, 7);
  const thisMonth = () => U.today().slice(0, 7);
  function shiftMonth(m, n) { return U.addMonths(m + '-01', n).slice(0, 7); }
  function monthEnd(m) {
    const [y, mo] = m.split('-').map(Number);
    return `${m}-${U.pad(new Date(Date.UTC(y, mo, 0)).getUTCDate())}`;
  }
  /** День, на який рахуємо (курс НБУ, баланс): кінець місяця, а для поточного — сьогодні. */
  const reportDay = (m) => (monthEnd(m) < U.today() ? monthEnd(m) : U.today());
  function monthName(m) {
    return U.cap(new Date(m + '-15T12:00:00Z').toLocaleDateString('uk-UA', { month: 'long', year: 'numeric', timeZone: 'UTC' }));
  }
  const inMonth = (m, list) => all(list).filter((e) => monthOf(e.date) === m).sort(byDate);
  const zero = () => ({ UAH: 0, USD: 0 });
  const add = (s, cur, v) => { s[cur] = r2((s[cur] || 0) + (Number(v) || 0)); };

  /**
   * Витрати за проміжок дат from…to (включно; 17.3): { list, byCat { cat: { UAH, USD } }, byPayer { marko, nazik, kasa },
   * personal { marko, nazik }, biz { UAH, USD } — усе, крім особистих, total — усе, noPhoto — скільки без чека }.
   */
  function reportRange(from, to, list) {
    const items = all(list).filter((e) => String(e.date || '') >= from && String(e.date || '') <= to).sort(byDate);
    const byCat = {};
    CATS.forEach((c) => { byCat[c.id] = zero(); });
    const byPayer = { marko: zero(), nazik: zero(), kasa: zero() };
    const personal = { marko: zero(), nazik: zero() };
    const biz = zero();
    const total = zero();
    items.forEach((e) => {
      if (byCat[e.cat]) add(byCat[e.cat], e.currency, e.amount);
      const p = byPayer[e.payer] ? e.payer : 'kasa';
      add(byPayer[p], e.currency, e.amount);
      add(total, e.currency, e.amount);
      if (e.cat === 'personal') { if (personal[e.payer]) add(personal[e.payer], e.currency, e.amount); } else add(biz, e.currency, e.amount);
    });
    return { from, to, list: items, byCat, byPayer, personal, biz, total, noPhoto: items.filter((e) => !e.photo).length };
  }
  /** Витрати місяця (17.3) — те саме за місяць m. */
  function report(m, list) {
    return Object.assign(reportRange(m + '-01', monthEnd(m), list), { month: m });
  }

  /** Дохід за проміжок дат (Е3-33, як Е3-16): усі оплати клієнтів мінус повернення — у валютах, у яких гроші прийшли. */
  function incomeRange(from, to, ordersIn) {
    const got = zero();
    const back = zero();
    const inR = (d) => String(d || '') >= from && String(d || '') <= to;
    (ordersIn || NG.store.list('orders')).filter((o) => o && !o.deletedAt).forEach((o) => {
      (o.payments || []).forEach((p) => { if (p && inR(p.date) && CURS.includes(p.currency)) add(got, p.currency, p.amount); });
      (o.refunds || []).forEach((r) => { if (r && inR(r.date) && CURS.includes(r.currency)) add(back, r.currency, r.amount); });
    });
    const net = zero();
    CURS.forEach((c) => { net[c] = r2(got[c] - back[c]); });
    return { got, back, net };
  }
  /** Дохід місяця (Е3-33, як Е3-16). */
  const income = (m, ordersIn) => incomeRange(m + '-01', monthEnd(m), ordersIn);

  /** День, на який рахуємо (курс НБУ, баланс) для проміжку: його останній день, а для поточного — сьогодні. */
  const rangeDay = (to) => (to < U.today() ? to : U.today());
  /**
   * Чистий прибуток за проміжок (17.3, Е3-33): { income, spent (без особистих), net { UAH, USD },
   * day — на який день курс, inUah(rate) → разом у гривнях }.
   */
  function profitRange(from, to, data) {
    const d = data || {};
    const inc = incomeRange(from, to, d.orders);
    const rep = reportRange(from, to, d.expenses);
    const net = zero();
    CURS.forEach((c) => { net[c] = r2(inc.net[c] - rep.biz[c]); });
    return { from, to, income: inc, spent: rep.biz, net, day: rangeDay(to), inUah: (rate) => (rate > 0 ? r2(net.UAH + net.USD * rate) : null) };
  }
  /** Чистий прибуток місяця (17.3, Е3-33). */
  function profit(m, data) {
    return Object.assign(profitRange(m + '-01', monthEnd(m), data), { month: m, day: reportDay(m) });
  }

  // ---------- Записи ----------
  const FIELDS = ['date', 'amount', 'currency', 'cat', 'src', 'payer', 'orderId', 'part', 'what', 'rate', 'rateSrc', 'eq', 'photo'];
  function clean(v) {
    const x = {};
    FIELDS.forEach((k) => { if (v[k] !== undefined) x[k] = v[k]; });
    x.amount = r2(x.amount);
    x.src = srcOf(x.cat);
    if (x.cat !== 'direct') { x.part = ''; x.rate = null; x.rateSrc = ''; x.eq = null; }
    if (!x.orderId) { x.orderId = ''; x.part = ''; }
    if (x.cat === 'personal' && x.payer === 'kasa') x.payer = NG.session.state.person || 'marko';
    return x;
  }
  /** Нова витрата → id. */
  function create(values) {
    const v = clean(values);
    return NG.store.create(COL, v, NG.store.entry('create', null, { expense: { amount: v.amount, currency: v.currency, cat: v.cat, payer: v.payer } }));
  }
  /** Змінити витрату (з історією змін, 1.5). → true, якщо щось змінилося. */
  function update(e, values) {
    const v = clean(Object.assign({}, e, values));
    const diff = FIELDS.filter((k) => k !== 'photo' && JSON.stringify(e[k] == null ? null : e[k]) !== JSON.stringify(v[k] == null ? null : v[k]))
      .map((k) => ({ f: k, from: e[k] == null ? null : e[k], to: v[k] == null ? null : v[k] }));
    const photoChanged = JSON.stringify(e.photo || null) !== JSON.stringify(v.photo || null);
    if (!diff.length && !photoChanged) return Promise.resolve(false);
    const ch = {};
    diff.forEach((d) => { ch[d.f] = v[d.f]; });
    if (photoChanged) { ch.photo = v.photo || null; diff.push({ f: 'photo', from: e.photo ? e.photo.state : null, to: v.photo ? v.photo.state : null }); }
    return NG.store.update(COL, e.id, ch, NG.store.entry('edit', diff)).then(() => true);
  }
  /** Скасувати запис витрати (помилково записана): deletedAt — запис лишається в базі, у розрахунках його немає. */
  function remove(e) {
    return NG.store.update(COL, e.id, { deletedAt: new Date().toISOString() }, NG.store.entry('delete'));
  }

  NG.expenses = {
    COL, CURS, CATS, SRC, PAYERS, cat, catLabel, srcOf, payerName,
    all, ofOrder, directOf, blockOf, eqOf, deltas,
    monthOf, thisMonth, shiftMonth, monthEnd, reportDay, monthName, inMonth, report, income, profit,
    reportRange, incomeRange, rangeDay, profitRange,
    create, update, remove
  };
})(window.NG);
