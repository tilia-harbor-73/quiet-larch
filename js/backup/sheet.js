/* ==========================================================================
   js/backup/sheet.js — Google Таблиця копії (ТЗ 24.2): кожен розділ —
   окрема вкладка, щоб дані можна було переглянути.
   На етапі 1 — вкладки «Замовлення» і «Клієнти»; «Задачі», «Фінанси»,
   «Витрати», «Каса», «Рефералка», «Рейтинг» з’являться разом зі своїми
   розділами (етапи 2–4). Записи з кошика — теж у таблиці, з датою в
   колонці «У кошику з». Історія змін — лише в технічному файлі копії.
   Таблиця — лише для перегляду: зміни в ній у CRM не потрапляють (24.7).
   Тут лише вміст таблиці (Sheets API: spreadsheets.create), без запитів.
   Оновлено: 28.11.2026 · Етап 1, крок 5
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
  function orderCols(clients) {
    const name = (id) => { const c = clients.get(id); return c ? C().fullName(c) : ''; };
    const brought = (o) => (o.broughtBy === 'client' ? 'Інший клієнт' + (o.referrerId && name(o.referrerId) ? ': ' + name(o.referrerId) : '') : C().label(C().BROUGHT, o.broughtBy));
    const created = (o) => (o.history || []).find((e) => e.type === 'create');
    return [
      ['Записано', (o) => U.dateShort(o.recordDate)],
      ['Клієнт', (o) => name(o.clientId)],
      ['Тип', (o) => O().kindShort(o.kind)],
      ['Робота', (o) => W().workLabel(o)],
      ['Тема', (o) => o.topic || ''],
      ['Статус', (o) => O().statusText(o)],
      ['Хто виконує', (o) => person(o.executor)],
      ['Хто привів', brought],
      ['Здача до', (o) => (o.kind === 'course' && o.dueBy ? W().dueLabel(o.dueBy) : '')],
      ['Дедлайн', (o) => (o.deadline ? U.dateShort(o.deadline) + (o.deadlineTime ? ' ' + o.deadlineTime : '') : '')],
      ['Валюта', (o) => o.currency || ''],
      ['Ціна', (o) => num(O().priceOf(o).price)],
      ['Знижка', (o) => num(O().priceOf(o).discount)],
      ['До сплати', (o) => num(O().toPay(o))],
      ['Статус оплати', (o) => O().label(O().PAY, O().payStatusOf(o))],
      ['Оплачено', (o) => moneyText(O().paidSum(o))],
      ['Поділ: Марко / Назік / каса', (o) => (W().isTwoPart(o)
        ? W().PARTS.map((p) => { const t = splitText(W().partOf(o, p.id)); return t ? `${p.label.toLowerCase()}: ${t}` : ''; }).filter(Boolean).join('; ')
        : splitText(o))],
      ['Оцінка', (o) => { const g = o.grade; const pct = O().gradePct(o); return g && g.got != null && g.max ? `${U.num(g.got)} з ${U.num(g.max)}` + (pct != null ? ` (${U.num(pct, 1)}%)` : '') : ''; }],
      ['Папка на Google Диску', (o) => o.driveUrl || ''],
      ['Чат у Telegram', (o) => o.chatUrl || ''],
      ['Згода з правилами', (o) => (o.rulesAgreed ? `${U.dateShort(o.rulesAgreed.date)}, версія ${O().ruleLabel(o.rulesAgreed.version)}` : '')],
      ['Створив', (o) => { const e = created(o); return e ? `${person(e.by)} ${U.dateShort(U.kyivDay(e.at))}` : ''; }],
      ['У кошику з', (o) => (o.deletedAt ? U.dateShort(U.kyivDay(o.deletedAt)) : '')]
    ];
  }

  function clientCols(ordersByClient, clients, today) {
    const stats = (c) => C().stats(c, ordersByClient.get(c.id) || [], today);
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
      ['Замовлень', (c) => stats(c).count],
      ['Оплачено разом', (c) => moneyText(stats(c).paid)],
      ['Мітки', (c) => (c.tags || []).join(', ')],
      ['Попередній досвід', (c) => c.experience || ''],
      ['Картку створено', (c) => U.dateShort(U.kyivDay(c.createdAt))],
      ['У кошику з', (c) => (c.deletedAt ? U.dateShort(U.kyivDay(c.deletedAt)) : '')]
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
    return {
      properties: { title, timeZone: 'Europe/Kiev' },
      sheets: [
        tab('Замовлення', orderCols(clients), orders),
        tab('Клієнти', clientCols(byClient, clients, dump.day || U.today()), clientsArr)
      ]
    };
  }

  NG.backupSheet = { spreadsheet };
})(window.NG);
