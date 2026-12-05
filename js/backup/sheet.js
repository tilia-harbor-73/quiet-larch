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
   Оновлено: 05.12.2026 · Етап 2, крок 2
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
      ['Чекаємо від клієнта', (o) => NG.waits.text(o)],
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
    return {
      properties: { title, timeZone: 'Europe/Kiev' },
      sheets: [
        tab('Замовлення', orderCols(clients), orders),
        tab('Клієнти', clientCols(byClient, clients, dump.day || U.today()), clientsArr),
        tab('Задачі', taskCols(clients, new Map(orders.map((o) => [o.id, o]))), tasks)
      ]
    };
  }

  NG.backupSheet = { spreadsheet };
})(window.NG);
