/* ==========================================================================
   js/backup/sheet.js — Google Таблиця копії (ТЗ 24.2): кожен розділ —
   окрема вкладка, щоб дані можна було переглянути.
   Вкладки «Замовлення», «Клієнти» (етап 1) і «Задачі» (етап 2, крок 1);
   «Фінанси», «Витрати», «Каса», «Рефералка», «Рейтинг» з’являться разом
   зі своїми розділами (етапи 3–4). Записи з кошика — теж у таблиці, з датою
   в колонці «У кошику з». Історія змін — лише в технічному файлі копії.
   Етап 2, крок 2: у «Замовленнях» — колонка «Чекаємо від клієнта» (4.5).
   Таблиця — лише для перегляду: зміни в ній у CRM не потрапляють (24.7).
   Тут лише вміст таблиці (Sheets API: spreadsheets.create), без запитів.
   Етап 3, крок 5: вкладка «Фінанси» (24.2) — рух грошей (оплати з тим, хто
   взяв гроші, і курсом НБУ; поділ після повної оплати; повернення клієнтам;
   «Передав»; стартові залишки), а внизу — гаманці й «Хто кому винен» на
   момент копії (16.1, 16.5). У «Замовленнях» — «Хто взяв гроші».
   Етап 3, крок 6: вкладка «Витрати» (24.2, 17.1) — дата, сума, валюта,
   категорія, звідки платимо, хто заплатив, «Що саме», прив’язка, курс,
   фото чека (посилання на Диск); у «Фінансах» — витрати й «на прямі витрати»
   в поділі (14.6, 16.4).
   Етап 3, крок 7: вкладка «Каса» (24.2, 15, 16.6, 16.7) — закриття місяців
   (режим, прийшло, витрати, Марко, Назік, чорний день, резерв, курс НБУ),
   обмін валют, рух каси (частки каси з оплат, витрати каси, повернення через
   помилку виконавця, стартова каса), а внизу — каса, резерв, чорний день і
   ліміт на момент копії; у «Фінансах» — закриття й обмін.
   Етап 4, крок 1: вкладка «Рейтинг» (24.2, 10) — журнал рейтингу кожного
   клієнта (старт і події: дата, зміна, рейтинг після, що сталося, замовлення,
   хто поставив вручну, скасовано) з рейтингом і рівнем на момент копії;
   у «Клієнтах» — рейтинг і рівень. Рейтинг рахується з даних самої копії
   (js/rating/model.js).
   Етап 4, крок 2: вкладка «Рефералка» (24.2, 11.4) — рядок на кожного друга
   (хто порекомендував, коли записано, чи зараховано, перша повна оплата,
   оплати друга грн і $, купон: коли нараховано, до якого дня на курсову чи
   диплом і на наукову, стан, де використано), а внизу — підсумок кожного,
   хто рекомендує (друзі, на яку суму, купони нараховані / використані /
   залишкові, амбасадор). Рахується з даних самої копії (js/rating/referral.js).
   Етап 4, крок 3: у «Замовленнях» — «Знижка — за що» (склад від CRM або «вручну:
   пояснення») і «Бонус за ранній запис».
   Етап 4, крок 4: у «Замовленнях» — «Купон» (за якого друга і що дав: add-ons
   безкоштовно або −10%) і «Безкоштовні add-ons» (add-on — причина: золотий
   клієнт, ранній запис, за семестр, купон); у «Рефералці» в «Використано в
   замовленні» — ще й що дав купон.
   Етап 5, крок 2: у «Замовленнях» після «Чат у Telegram» — «Гугл-опитувальник»
   (посилання formUrl, Е5-2).
   Етап 5, крок 2а: у «Замовленнях» — колонка «Гіпотези» після «Теми»; гугл-
   опитувальник під ключ — «Тип» і «Робота» — «Гугл-опитувальник».
   Етап 5, крок 4: у вкладці «Каса» — рядки «Премію нараховано: …» (чекає
   виплати, виплачено: закриття …, знято), у закритті — «премії …» в примітці й
   частка разом із преміями, перед підсумком — «Зараз: премії чекають виплати».
   Оновлено: 19.12.2026 · Етап 5, крок 4
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const C = () => NG.clients;
  const O = () => NG.orders;
  const W = () => NG.work;

  const person = (p) => (NG.dict.people[p] || {}).name || '';
  const yesNo = (v) => (v ? 'так' : 'ні');
  const num = (v) => (v == null || v === '' || isNaN(Number(v)) ? null : Number(v));
  function moneyText(sum) {
    return [sum.USD ? U.money(sum.USD, 'USD') : '', sum.UAH ? U.money(sum.UAH, 'UAH') : ''].filter(Boolean).join(' · ');
  }
  function splitText(x) {
    const s = (x && x.split) || {};
    if (!['marko', 'nazik', 'cash'].some((k) => s[k] != null && s[k] !== '')) return '';
    const v = (k) => (s[k] == null || s[k] === '' ? '—' : U.num(s[k]));
    return `${v('marko')} / ${v('nazik')} / ${v('cash')}`;
  }

  // ---------- Колонки ----------
  function orderCols(clients, RX) {
    const name = (id) => { const c = clients.get(id); return c ? C().fullName(c) : ''; };
    // Етап 4, крок 4: купон замовлення — за якого друга і що дав (наукова без знімка знижки — відсоток із купона в даних копії)
    const coupon = (o) => {
      if (!o.coupon || !o.coupon.id || !NG.bonus) return '';
      let g = NG.bonus.couponGave(o);
      if (g && g.kind === 'science' && g.pct == null && RX && RX.bonus && RX.bonus.base) {
        const c = clients.get(o.clientId);
        g = NG.bonus.couponGave(o, c ? NG.bonus.couponById(c, o.coupon.id, RX) : null);
      }
      const fid = String(o.coupon.id).replace(/^kp_/, '');
      return 'за друга ' + (name(fid) || 'клієнт (видалено)') + ' — ' + NG.bonus.gaveText(g, false);
    };
    const brought = (o) => (o.broughtBy === 'client' ? 'Інший клієнт' + (o.referrerId && name(o.referrerId) ? ': ' + name(o.referrerId) : '') : C().label(C().BROUGHT, o.broughtBy));
    const created = (o) => (o.history || []).find((e) => e.type === 'create');
    return [
      ['Записано', (o) => U.dateShort(o.recordDate)],
      ['Клієнт', (o) => name(o.clientId)],
      ['Тип', (o) => O().kindShort(o.kind)],
      ['Робота', (o) => W().workLabel(o)],
      ['Тема', (o) => o.topic || ''],
      // Етап 5, крок 2а: гіпотези гугл-опитувальника під ключ
      ['Гіпотези', (o) => o.hypotheses || ''],
      ['Статус', (o) => O().statusText(o)],
      ['Хто виконує', (o) => person(o.executor)],
      ['Хто привів', brought],
      ['Здача до', (o) => (o.kind === 'course' && o.dueBy ? W().dueLabel(o.dueBy) : '')],
      ['Дедлайн', (o) => (o.deadline ? U.dateShort(o.deadline) + (o.deadlineTime ? ' ' + o.deadlineTime : '') : '')],
      ['Чекаємо від клієнта', (o) => NG.waits.text(o)],
      ['Валюта', (o) => o.currency || ''],
      ['Ціна', (o) => num(O().priceOf(o).price)],
      ['Знижка', (o) => num(O().priceOf(o).discount)],
      // Етап 4, крок 3: склад знижки від CRM (або ручна з поясненням) і бонус за ранній запис
      ['Знижка — за що', (o) => (o.discountWhy ? 'вручну: ' + o.discountWhy : (W().isTwoPart(o) ? ((o.parts || {}).theory || {}).discountFor : o.discountFor) || '')],
      ['Бонус за ранній запис', (o) => (o.kind !== 'course' ? '' : o.earlyBonus === 'pct' ? '−5%' : o.earlyBonus === 'send' ? 'безкоштовне позапланове надсилання частин' : (o.discCalc && o.discCalc.ok && (o.discCalc.sources || []).some((x) => x.k === 'early') ? '−5% (надсилання вже в пакеті)' : ''))],
      // Етап 4, крок 4: купон і безкоштовні add-ons (add-on — причина)
      ['Купон', coupon],
      ['Безкоштовні add-ons', (o) => (NG.bonus ? NG.bonus.freeListText(o) : '')],
      ['До сплати', (o) => num(O().toPay(o))],
      ['Статус оплати', (o) => O().label(O().PAY, O().payStatusOf(o))],
      ['Оплачено', (o) => moneyText(O().paidSum(o))],
      ['Хто взяв гроші', (o) => Array.from(new Set((o.payments || []).map((p) => person(NG.payments.takerOf(p, o))))).join(', ')],
      ['Поділ: Марко / Назік / каса', (o) => (W().isTwoPart(o)
        ? W().PARTS.map((p) => { const t = splitText(W().partOf(o, p.id)); return t ? `${p.label.toLowerCase()}: ${t}` : ''; }).filter(Boolean).join('; ')
        : splitText(o))],
      ['Оцінка', (o) => { const g = o.grade; const pct = O().gradePct(o); return g && g.got != null && g.max ? `${U.num(g.got)} з ${U.num(g.max)}` + (pct != null ? ` (${U.num(pct, 1)}%)` : '') : ''; }],
      ['Папка на Google Диску', (o) => o.driveUrl || ''],
      ['Чат у Telegram', (o) => o.chatUrl || ''],
      // Етап 5, крок 2: посилання на гугл-опитувальник (Е5-2) — після інших посилань
      ['Гугл-опитувальник', (o) => o.formUrl || ''],
      ['Згода з правилами', (o) => (o.rulesAgreed ? `${U.dateShort(o.rulesAgreed.date)}, версія ${O().ruleLabel(o.rulesAgreed.version)}` : '')],
      ['Створив', (o) => { const e = created(o); return e ? `${person(e.by)} ${U.dateShort(U.kyivDay(e.at))}` : ''; }],
      ['У кошику з', (o) => (o.deletedAt ? U.dateShort(U.kyivDay(o.deletedAt)) : '')]
    ];
  }

  function clientCols(ordersByClient, clients, today, RX) {
    const stats = (c) => C().stats(c, ordersByClient.get(c.id) || [], today);
    const rt = (c) => (RX && RX.rating && RX.rating.base ? NG.rating.of(c, RX) : null);
    const brought = (c) => {
      if (c.broughtBy !== 'client') return C().label(C().BROUGHT, c.broughtBy);
      const r = c.referrerId ? clients.get(c.referrerId) : null;
      return 'Інший клієнт' + (r ? ': ' + C().fullName(r) : '');
    };
    return [
      ['Прізвище', (c) => c.lastName || ''],
      ['Ім’я', (c) => c.firstName || ''],
      ['По батькові', (c) => c.middleName || ''],
      ['Курс', (c) => C().courseLabel(c.course)],
      ['Академічна група', (c) => c.group || ''],
      ['Спеціальність', (c) => c.specialty || ''],
      ['Telegram', (c) => c.telegram || ''],
      ['Телефон', (c) => c.phone || ''],
      ['Корпоративна пошта', (c) => c.email || ''],
      ['Хто привів', brought],
      ['Особистий клієнт Марка', (c) => yesNo(c.personal)],
      ['Статус', (c) => { const s = stats(c); return `${C().label(C().ORDER_SCALE, s.orderScale)} · ${C().label(C().ACTIVITY, s.activity)}`; }],
      ['«Проблемний»', (c) => (c.problem ? c.problem.reason || 'так' : '')],
      ['Рейтинг, %', (c) => { const r = rt(c); return r ? r.value : (c.personal ? 'не діє' : ''); }],
      ['Рівень рейтингу', (c) => { const r = rt(c); return r ? NG.rating.levelLabel(r.level) : ''; }],
      ['Замовлень', (c) => stats(c).count],
      ['Оплачено разом', (c) => moneyText(stats(c).paid)],
      ['Мітки', (c) => (c.tags || []).join(', ')],
      ['Попередній досвід', (c) => c.experience || ''],
      ['Картку створено', (c) => U.dateShort(U.kyivDay(c.createdAt))],
      ['У кошику з', (c) => (c.deletedAt ? U.dateShort(U.kyivDay(c.deletedAt)) : '')]
    ];
  }

  function taskCols(clients, orders) {
    const T = NG.tasks;
    const to = (t) => (t.to === 'both' ? 'обом' : person(t.to));
    const link = (t) => {
      if (t.orderId) {
        const o = orders.get(t.orderId);
        if (!o) return 'Замовлення (видалено)';
        const c = clients.get(o.clientId);
        return 'Замовлення: ' + W().workLabel(o) + (c ? ' · ' + C().fullName(c) : '');
      }
      if (t.clientId) { const c = clients.get(t.clientId); return 'Клієнт: ' + (c ? C().fullName(c) : '(видалено)'); }
      return '';
    };
    const checklist = (t) => {
      const list = t.checklist || [];
      if (!list.length) return '';
      const done = list.filter((x) => x.done).length;
      return `${done} з ${list.length}: ` + list.map((x) => (x.done ? '✓ ' : '○ ') + x.text + (x.who ? ` (${person(x.who)})` : '')).join('; ');
    };
    const comments = (t) => (t.comments || []).slice().sort((a, b) => String(a.at).localeCompare(String(b.at)))
      .map((c) => `${person(c.by)}, ${U.dateTimeShort(c.at)}: ${c.text}`).join('\n');
    return [
      ['Створено', (t) => U.dateShort(U.kyivDay(t.createdAt))],
      ['Назва', (t) => t.title || ''],
      ['Опис', (t) => t.desc || ''],
      ['Від кого', (t) => T.fromText(t.from)],
      ['Кому', to],
      ['Дедлайн', (t) => (t.deadline ? U.dateShort(t.deadline) : '')],
      ['Пріоритет', (t) => T.label(T.PRIORITIES, t.priority || 'normal')],
      ['Тег', (t) => T.label(T.TAGS, t.tag)],
      ['Прив’язка', link],
      ['Статус', (t) => T.statusText(t)],
      ['Повернутися до', (t) => (t.status === 'postponed' && t.returnOn ? U.dateShort(t.returnOn) : '')],
      ['Виконано', (t) => (t.status === 'done' && t.closedAt ? U.dateTimeShort(t.closedAt) : '')],
      ['Закрив', (t) => (t.status === 'done' ? person(t.closedBy) : '')],
      ['Чек-лист', checklist],
      ['Коментарі', comments],
      ['У кошику з', (t) => (t.deletedAt ? U.dateShort(U.kyivDay(t.deletedAt)) : '')]
    ];
  }

  // ---------- Фінанси (16, 24.2) ----------
  const KIND = { start: 'Стартові залишки', pay: 'Оплата', split: 'Поділ після оплати', refund: 'Повернення клієнту', expense: 'Витрата', exchange: 'Обмін валют', close: 'Закриття місяця', transfer: 'Передав' };
  const backText = (b) => (b ? 'на прямі витрати: ' + ['marko', 'nazik', 'kasa'].filter((k) => Math.round((b[k] || 0) * 100)).map((k) => `${who(k)} ${U.num(b[k])}`).join(', ') : '');
  const who = (p) => (p === 'kasa' ? 'каса' : person(p));
  function financeRows(dump, clients, orders) {
    const mv = NG.wallets.moves({ orders: dump.data.orders || [], money: dump.data.money || [], expenses: dump.data.expenses || [] });
    const work = (m) => { const o = orders.get(m.orderId); return o ? W().workLabel(o) + (m.k === 'theory' ? ' · теорія' : m.k === 'empirics' ? ' · емпірика' : '') : ''; };
    const client = (m) => { const o = orders.get(m.orderId); const c = o ? clients.get(o.clientId) : null; return c ? C().fullName(c) : ''; };
    const rows = mv.slice().reverse().map((m) => ({
      date: U.dateShort(m.date), kind: KIND[m.kind] || m.kind, work: work(m), client: client(m), cur: m.cur || '',
      amount: m.kind === 'refund' || m.kind === 'expense' ? -m.amount : m.kind === 'start' || m.kind === 'close' ? null : m.amount,
      rate: m.rate || null, eq: m.kind === 'pay' && m.rate ? m.eq : null,
      from: m.kind === 'pay' || m.kind === 'split' || m.kind === 'expense' ? who(m.holder) : m.kind === 'refund' || m.kind === 'transfer' ? who(m.from) : '',
      to: m.kind === 'transfer' ? who(m.to) : '',
      marko: m.alloc ? m.alloc.marko : null, nazik: m.alloc ? m.alloc.nazik : null, cash: m.alloc ? m.alloc.cash : null,
      note: [m.prepay ? 'передоплата' : '', m.kind === 'refund' ? (m.why === 'error' ? 'помилка виконавця' : 'скасування') : '',
        m.kind === 'expense' ? NG.expenses.catLabel(m.cat) + ' — ' + NG.expenses.SRC[m.src] : '', m.note || '',
        m.kind === 'split' ? backText(m.back) : '', m.kind === 'start' ? startText(m.doc) : '',
        m.kind === 'exchange' ? `${NG.kasa.potLabel(m.doc.pot)}: ${U.num(m.doc.amount)} ${m.doc.from} → ${U.num(m.doc.toAmount)} ${m.doc.to}, курс ${U.num(m.doc.rate, 4)}` : '',
        m.kind === 'close' ? `${NG.kasa.monthWord(m.month, true)}: частки Марка й Назіка — каса винна їм, поки не взяли` : ''].filter(Boolean).join(' · ')
    }));
    // Підсумок на момент копії: гаманці й «Хто кому винен»
    const s = NG.wallets.summary(mv);
    rows.push({});
    ['UAH', 'USD'].forEach((cur) => {
      ['marko', 'nazik'].forEach((p) => {
        const x = s[cur][p];
        rows.push({ date: U.dateShort(dump.day || U.today()), kind: 'Гаманець: у ' + (p === 'marko' ? 'Марка' : 'Назіка'), cur, amount: x.total,
          marko: p === 'marko' ? x.own : x.partner, nazik: p === 'nazik' ? x.own : x.partner, cash: x.kasa, note: x.free ? 'не розподілено: ' + U.num(x.free) : '' });
      });
      rows.push({ date: U.dateShort(dump.day || U.today()), kind: 'Гаманець: каса', cur, amount: s[cur].kasa.total, cash: s[cur].kasa.total, note: s[cur].kasa.toCome ? 'ще мають передати в касу: ' + U.num(s[cur].kasa.toCome) : '' });
    });
    s.debts.forEach((d) => rows.push({ date: U.dateShort(dump.day || U.today()), kind: 'Хто кому винен', cur: d.cur, amount: d.amount, from: who(d.from), to: who(d.to) }));
    return rows;
  }
  function startText(st) {
    if (!st) return '';
    const c = (o) => ['UAH', 'USD'].filter((k) => Number((o || {})[k])).map((k) => U.money(Number(o[k]), k)).join(', ') || '0';
    return `готівка: Марко ${c(st.cash && st.cash.marko)}, Назік ${c(st.cash && st.cash.nazik)}, каса ${c(st.kasa)}; резерв ${c(st.reserve)}; чорний день ${c(st.blackDay)}`;
  }
  const financeCols = [
    ['Дата', (r) => r.date || ''], ['Подія', (r) => r.kind || ''], ['Замовлення', (r) => r.work || ''], ['Клієнт', (r) => r.client || ''],
    ['Валюта', (r) => r.cur || ''], ['Сума', (r) => num(r.amount)], ['Курс НБУ', (r) => num(r.rate)], ['У валюті замовлення', (r) => num(r.eq)],
    ['Хто взяв / від кого', (r) => r.from || ''], ['Кому', (r) => r.to || ''],
    ['Марко', (r) => num(r.marko)], ['Назік', (r) => num(r.nazik)], ['Каса', (r) => num(r.cash)], ['Примітка', (r) => r.note || '']
  ];

  // ---------- Каса (15, 16.6, 16.7, 24.2) ----------
  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  const nz = (v) => (Math.round(Number(v || 0) * 100) ? r2(v) : null);
  const LEDGER = { start: 'Стартова каса', split: 'Частка каси з оплати', expense: 'Витрата каси', refund: 'Повернення клієнту (помилка виконавця)' };
  function kasaRows(dump, clients, orders) {
    const K = NG.kasa;
    const data = { orders: dump.data.orders || [], money: dump.data.money || [], expenses: dump.data.expenses || [] };
    const rows = [];
    const work = (id, k) => { const o = orders.get(id); return o ? W().workLabel(o) + (k === 'theory' ? ' · теорія' : k === 'empirics' ? ' · емпірика' : '') : ''; };
    const client = (id) => { const o = orders.get(id); const c = o ? clients.get(o.clientId) : null; return c ? C().fullName(c) : ''; };
    K.closings(data.money).slice().reverse().forEach((cl) => ['UAH', 'USD'].forEach((c) => {
      const x = (cl.cur || {})[c] || {};
      if (!['income', 'expense', 'marko', 'nazik', 'blackDay', 'reserve', 'fromBD', 'over'].some((k) => Math.round(Number(x[k] || 0) * 100)) && !(c === 'UAH' && K.premiumsOf(cl).total)) return;
      const pr = c === 'UAH' ? K.premiumsOf(cl) : { marko: 0, nazik: 0, total: 0 };
      rows.push({
        date: U.dateShort(cl.date), kind: 'Закриття місяця', month: K.monthWord(cl.month, true), mode: K.modeLabel(cl.mode), cur: c,
        income: nz(x.income), expense: nz(x.expense), marko: nz(r2((x.marko || 0) + pr.marko)), nazik: nz(r2((x.nazik || 0) + pr.nazik)),
        blackDay: nz(r2((x.blackDay || 0) + (x.over || 0) - (x.fromBD || 0))), reserve: nz(r2((x.reserve || 0) - (x.over || 0))), rate: cl.rate || null,
        note: [pr.total ? `премії ${U.num(pr.total)}` : '', `ліміт ${U.num((cl.limit || {}).value || 0)} грн`, x.over ? `понад ліміт → у чорний день ${U.num(x.over)}` : '', x.fromBD ? `з чорного дня ${U.num(x.fromBD)}` : '',
          x.short ? `не вистачило ${U.num(x.short)}` : '', cl.late ? `разом із записами за попередні місяці: ${cl.late}` : ''].filter(Boolean).join(' · ')
      });
    }));
    K.exchanges(data.money).slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).forEach((x) => rows.push({
      date: U.dateShort(x.date), kind: 'Обмін валют', cur: x.from, rate: x.rate || null,
      note: `${K.potLabel(x.pot)}: ${U.num(x.amount)} ${x.from} → ${U.num(x.toAmount)} ${x.to}` + (x.note ? ' · ' + x.note : '')
    }));
    K.ledger(data).filter((x) => x.kind !== 'exchange').sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).forEach((x) => rows.push({
      date: U.dateShort(x.date), kind: LEDGER[x.kind] || x.kind, month: x.date ? K.monthWord(String(x.date).slice(0, 7), true) : '', cur: x.cur,
      income: nz(x.in), expense: nz(x.out),
      note: [x.orderId ? work(x.orderId, x.k) : '', x.orderId ? client(x.orderId) : '', x.kind === 'expense' ? NG.expenses.catLabel(x.cat) + (x.note ? ' — ' + x.note : '') + ', заплатив: ' + who(x.payer) : '',
        x.kind === 'split' && x.out ? 'з неї знижка на наукову з каси' : ''].filter(Boolean).join(' · ')
    }));
    // Премії (20.1, етап 5, крок 4): нараховані — чекає виплати, виплачено (закриттям) або знято
    if (NG.prem) {
      const PR = NG.prem;
      const gen = (m) => `${NG.premiums.monthGen(Number(m.slice(5, 7)))} ${m.slice(0, 4)}`;
      PR.list(data.money).slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).forEach((r) => {
        const by = (r.closings || []).map((cl) => 'закриття ' + gen(cl.month)).join(', ');
        const note = r.st === 'removed' ? 'знято' : r.st === 'paid' ? 'виплачено: ' + by
          : r.st === 'partial' ? `виплачено ${U.num(r.paid.marko + r.paid.nazik)} з ${U.num(r.total)}: ${by}; решта чекає виплати` : 'чекає виплати';
        rows.push({ date: U.dateShort(r.date), kind: 'Премію нараховано: ' + PR.labelOf(r), cur: 'UAH', marko: nz(r.marko), nazik: nz(r.nazik), note });
      });
    }
    // Підсумок на момент копії
    const p = K.pots(data);
    const lim = K.limitNow(data.money);
    if (NG.prem) {
      const w = NG.prem.waitingTotals(data.money);
      rows.push({ date: U.dateShort(dump.day || U.today()), kind: 'Зараз: премії чекають виплати', cur: 'UAH', marko: r2(w.marko), nazik: r2(w.nazik), note: 'разом ' + U.num(w.total) });
    }
    rows.push({});
    ['UAH', 'USD'].forEach((c) => rows.push({ date: U.dateShort(dump.day || U.today()), kind: 'Зараз: каса (ще не поділено)', cur: c, income: r2(p.kasa[c]) }));
    ['UAH', 'USD'].forEach((c) => rows.push({ date: U.dateShort(dump.day || U.today()), kind: 'Зараз: резерв', cur: c, reserve: r2(p.reserve[c]) }));
    ['UAH', 'USD'].forEach((c) => rows.push({ date: U.dateShort(dump.day || U.today()), kind: 'Зараз: чорний день', cur: c, blackDay: r2(p.blackDay[c]) }));
    rows.push({ date: U.dateShort(dump.day || U.today()), kind: 'Зараз: ліміт резерву', cur: 'UAH', reserve: lim.value, note: lim.src === 'start' ? 'стартовий' : 'витрати каси за ' + lim.months.map((m) => K.monthWord(m, true)).join(', ') });
    return rows;
  }
  const kasaCols = [
    ['Дата', (r) => r.date || ''], ['Подія', (r) => r.kind || ''], ['Місяць', (r) => r.month || ''], ['Режим', (r) => r.mode || ''], ['Валюта', (r) => r.cur || ''],
    ['Прийшло', (r) => num(r.income)], ['Витрати', (r) => num(r.expense)], ['Марко', (r) => num(r.marko)], ['Назік', (r) => num(r.nazik)],
    ['Чорний день', (r) => num(r.blackDay)], ['Резерв', (r) => num(r.reserve)], ['Курс НБУ', (r) => num(r.rate)], ['Примітка', (r) => r.note || '']
  ];

  // ---------- Рейтинг (10, 24.2) ----------
  function ratingRows(dump, clientsArr, orders) {
    const R = NG.rating;
    const X = R.contextOf(dump.data, dump.day || U.today());
    if (!X.rating || !X.rating.base) return [{ what: 'Рейтинг ще не завантажено (стартовий вміст етапу 4).' }];
    const rows = [];
    clientsArr.filter((c) => !c.deletedAt).forEach((c) => {
      const name = C().fullName(c);
      if (c.personal) { rows.push({ name, what: 'рейтинг і бонуси не діють — особистий клієнт Марка' }); return; }
      const r = R.of(c, X);
      if (!r) return;
      const base = { name, now: r.value, level: R.levelLabel(r.level), problem: c.problem ? c.problem.reason || 'так' : '' };
      rows.push(Object.assign({}, base, { date: U.kyivDay(c.createdAt), delta: r.start, after: r.start, what: 'старт' }));
      r.events.forEach((e) => {
        const o = e.orderId ? orders.get(e.orderId) : null;
        rows.push(Object.assign({}, base, {
          date: e.date, delta: e.cancelled ? 0 : e.applied, after: e.after, what: R.text(e, X) + (e.clamped ? ` (${R.deltaText(e)})` : ''),
          order: o ? W().workLabel(o) + ' · записано ' + U.dateShort(o.recordDate) : '', who: e.manual ? person(e.by) : 'CRM',
          cancelled: e.cancelled ? `так: ${e.cancelled.reason || ''}` + (e.cancelled.by ? ` (${person(e.cancelled.by)})` : '') : ''
        }));
      });
    });
    return rows;
  }
  const ratingCols = [
    ['Клієнт', (r) => r.name || ''], ['Рейтинг зараз, %', (r) => num(r.now)], ['Рівень', (r) => r.level || ''], ['«Проблемний»', (r) => r.problem || ''],
    ['Дата', (r) => U.dateShort(r.date || '')], ['Зміна, %', (r) => num(r.delta)], ['Після, %', (r) => num(r.after)], ['Що сталося', (r) => r.what || ''],
    ['Замовлення', (r) => r.order || ''], ['Хто', (r) => r.who || ''], ['Скасовано', (r) => r.cancelled || '']
  ];

  // ---------- Рефералка (11.4, 24.2) ----------
  function referralRows(dump, orders) {
    const RF = NG.referral;
    const X = NG.rating.contextOf(dump.data, dump.day || U.today());
    if (!X.rating || !X.rating.base || !X.bonus || !X.bonus.base) return [{ friend: 'Рефералка ще не завантажена (стартовий вміст етапу 4).' }];
    const rows = [];
    const rs = RF.referrers(X);
    const nm = (c) => (c ? C().fullName(c) : '');
    rs.forEach((s) => s.friends.slice().reverse().forEach((x) => {
      const k = x.coupon;
      const o = k && k.used ? orders.get(k.used.orderId) : null;
      // Етап 4, крок 4: у «Використано в замовленні» — ще й що дав купон
      const gave = o && NG.bonus ? NG.bonus.gaveText(NG.bonus.couponGave(o, k), true) : '';
      rows.push({
        owner: nm(s.client), friend: nm(x.friend), setDay: x.setDay, counted: x.ok ? 'так' : 'ні — заповнили після першої оплати друга (11.6, правило 6)',
        paidDay: x.paidDay, uah: x.ok ? x.paid.UAH : null, usd: x.ok ? x.paid.USD : null,
        coupon: k ? k.date : '', course: k ? k.course.until : '', science: k ? k.science.until : '',
        state: k ? RF.stateLabel(k.state) : x.none ? RF.noneText(x.none) : '',
        used: o ? W().workLabel(o) + ' · записано ' + U.dateShort(o.recordDate) + (gave ? ' — ' + gave : '') : k && k.used ? U.dateShort(k.used.date) : ''
      });
    }));
    if (!rs.length) return [{ friend: 'Рекомендацій ще немає.' }];
    rows.push({});
    rs.forEach((s) => rows.push({
      owner: nm(s.client), friend: 'Разом', counted: `зараховано ${s.counted}` + (s.notCounted ? `, не зараховано ${s.notCounted}` : '') + `; оплатили ${s.paidCount}`,
      uah: s.sum.UAH, usd: s.sum.USD,
      state: s.client.personal ? 'бонуси не діють — особистий клієнт Марка' : `купони: нараховано ${s.coupons.total}, використано ${s.coupons.used}, залишилось ${s.coupons.left}` + (s.client.problem && s.coupons.left ? ' (заморожено — «проблемний»)' : ''),
      amb: s.amb ? (s.amb.is ? `так, з ${U.dateShort(s.amb.since)}` + (s.amb.active ? '' : ' (бонуси не діють — «проблемний»)') : `ні: ${s.amb.count} з ${s.amb.need}`) : ''
    }));
    return rows;
  }
  const referralCols = [
    ['Хто порекомендував', (r) => r.owner || ''], ['Друг', (r) => r.friend || ''], ['Друга записано', (r) => U.dateShort(r.setDay || '')],
    ['Рекомендацію зараховано', (r) => r.counted || ''], ['Перша повна оплата друга', (r) => U.dateShort(r.paidDay || '')],
    ['Оплати друга, грн', (r) => num(r.uah)], ['Оплати друга, $', (r) => num(r.usd)],
    ['Купон нараховано', (r) => U.dateShort(r.coupon || '')], ['На курсову чи диплом — до', (r) => U.dateShort(r.course || '')], ['На наукову — до', (r) => U.dateShort(r.science || '')],
    ['Стан купона', (r) => r.state || ''], ['Використано в замовленні', (r) => r.used || ''], ['Амбасадор', (r) => r.amb || '']
  ];

  // ---------- Витрати (17, 24.2) ----------
  function expenseCols(clients, orders) {
    const ord = (e) => (e.orderId ? orders.get(e.orderId) : null);
    return [
      ['Дата', (e) => U.dateShort(e.date)], ['Сума', (e) => num(e.amount)], ['Валюта', (e) => e.currency || ''],
      ['Категорія', (e) => NG.expenses.catLabel(e.cat)], ['Звідки платимо', (e) => NG.expenses.SRC[e.src || NG.expenses.srcOf(e.cat)] || ''],
      ['Хто заплатив', (e) => who(e.payer)], ['Що саме', (e) => e.what || ''],
      ['Прив’язка', (e) => { const o = ord(e); return e.orderId ? (o ? W().workLabel(o) : 'замовлення (немає в копії)') : 'загальна'; }],
      ['Клієнт', (e) => { const o = ord(e); const c = o ? clients.get(o.clientId) : null; return c ? C().fullName(c) : ''; }],
      ['Частина', (e) => (e.part === 'theory' ? 'теорія' : e.part === 'empirics' ? 'емпіріка' : '')],
      ['Курс НБУ', (e) => num(e.rate)], ['У валюті замовлення', (e) => num(e.eq)],
      ['Фото чека', (e) => (!e.photo ? 'без чека' : e.photo.state === 'drive' ? e.photo.url || '' : 'чекає перенесення на Диск')],
      ['Записав', (e) => person(e.createdBy)], ['Записано', (e) => (e.createdAt ? U.dateTimeShort(e.createdAt) : '')]
    ];
  }

  // ---------- Клітинки ----------
  function cell(v, bold) {
    const c = {};
    if (typeof v === 'number' && isFinite(v)) c.userEnteredValue = { numberValue: v };
    else if (v != null && v !== '') c.userEnteredValue = { stringValue: String(v) };
    if (bold) c.userEnteredFormat = { textFormat: { bold: true } };
    return c;
  }

  function tab(title, cols, rows) {
    const rowData = [{ values: cols.map((c) => cell(c[0], true)) }]
      .concat(rows.map((r) => ({ values: cols.map((c) => { let v; try { v = c[1](r); } catch (e) { v = ''; } return cell(v); }) })));
    return {
      properties: { title, gridProperties: { frozenRowCount: 1, rowCount: Math.max(rowData.length, 2), columnCount: cols.length } },
      data: [{ startRow: 0, startColumn: 0, rowData }]
    };
  }

  /** Тіло запиту spreadsheets.create для копії dump (js/backup/backup.js). */
  function spreadsheet(title, dump) {
    const clientsArr = (dump.data.clients || []).slice().sort((a, b) => C().sortKey(a).localeCompare(C().sortKey(b), 'uk'));
    const orders = (dump.data.orders || []).slice().sort((a, b) => String(b.recordDate || '').localeCompare(String(a.recordDate || '')));
    const clients = new Map(clientsArr.map((c) => [c.id, c]));
    const byClient = new Map();
    orders.forEach((o) => { if (!byClient.has(o.clientId)) byClient.set(o.clientId, []); byClient.get(o.clientId).push(o); });
    const tasks = (dump.data.tasks || []).slice().sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const RX = NG.rating.contextOf(dump.data, dump.day || U.today());
    return {
      properties: { title, timeZone: 'Europe/Kiev' },
      sheets: [
        tab('Замовлення', orderCols(clients, RX), orders),
        tab('Клієнти', clientCols(byClient, clients, dump.day || U.today(), RX), clientsArr),
        tab('Задачі', taskCols(clients, new Map(orders.map((o) => [o.id, o]))), tasks),
        tab('Фінанси', financeCols, financeRows(dump, clients, new Map(orders.map((o) => [o.id, o])))),
        tab('Витрати', expenseCols(clients, new Map(orders.map((o) => [o.id, o]))),
          NG.expenses.all(dump.data.expenses || []).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))),
        tab('Каса', kasaCols, kasaRows(dump, clients, new Map(orders.map((o) => [o.id, o])))),
        tab('Рефералка', referralCols, referralRows(dump, new Map(orders.map((o) => [o.id, o])))),
        tab('Рейтинг', ratingCols, ratingRows(dump, clientsArr, new Map(orders.map((o) => [o.id, o]))))
      ]
    };
  }

  NG.backupSheet = { spreadsheet };
})(window.NG);
