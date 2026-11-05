/* ==========================================================================
   js/orders/model.js — замовлення: довідники, статуси (ТЗ 8.7), «До сплати»
   (26.2), оплати, «горить» (2.8), списки розділу, пошук.
   Тут лише розрахунки, без екранів.

   Запис замовлення (колекція orders), спільна частина 8.2:
     clientId — клієнт; kind — course (курсова чи диплом) | science (наукова)
     broughtBy — marko | nazik | client | self; referrerId — хто порекомендував
     executor — marko | nazik (особистий клієнт Марка — лише marko, 1.9)
     recordDate — дата запису (26.7); deadline, deadlineTime — дедлайн (час — необов’язково)
     price, currency (USD | UAH) — ціна; discount, discountFor — знижка й «за що» (рішення К3-2)
     split — { marko, nazik, cash } — поділ, на етапі 1 вручну (27.1)
     payStatus — unpaid | partial | paid; payments — [{ id, amount, currency, date, by, at }] (К3-3)
     presentation — галочка; grade — { got, max } (оцінка, CRM рахує відсоток)
     driveUrl, chatUrl — папка на Google Диску, чат у Telegram
     rulesAgreed — { date, version } або null (для особистих клієнтів не показується — К3-4)
     status (8.7), statusAt; cancelledAfterStart — скасовано після початку роботи;
     failReason (expensive | late | gone | other), failNote — чому «не відбулось»
   Поля курсової/диплома й наукової (рівень, пакет, тема, «Здача до» тощо) — крок 4.
   Оновлено: 05.11.2026 · Етап 1, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const C = () => NG.clients;

  const KINDS = [
    { id: 'course', label: 'Курсова чи диплом', short: 'Курсова / диплом' },
    { id: 'science', label: 'Наукова робота', short: 'Наукова' }
  ];

  // ТЗ 8.7: основний шлях і окремо «відкладено», «скасовано», «не відбулось»
  const FLOW = [
    { id: 'new', label: 'нове' },
    { id: 'agreed', label: 'погоджено' },
    { id: 'in_work', label: 'в роботі' },
    { id: 'waiting', label: 'чекаємо від клієнта' },
    { id: 'revisions', label: 'правки' },
    { id: 'submitted', label: 'здано' },
    { id: 'paid', label: 'оплачено' },
    { id: 'closed', label: 'закрито' }
  ];
  const SIDE = [
    { id: 'postponed', label: 'відкладено' },
    { id: 'cancelled', label: 'скасовано' },
    { id: 'failed', label: 'не відбулось' }
  ];
  const STATUSES = FLOW.concat(SIDE);

  const FAIL_REASONS = [
    { id: 'expensive', label: 'дорого' },
    { id: 'late', label: 'пізно' },
    { id: 'gone', label: 'пропав' },
    { id: 'other', label: 'інше' }
  ];

  const PAY = [
    { id: 'unpaid', label: 'не оплачено' },
    { id: 'partial', label: 'частково' },
    { id: 'paid', label: 'оплачено' }
  ];

  const CURRENCIES = [
    { id: 'USD', label: 'долари, $' },
    { id: 'UAH', label: 'гривні, грн' }
  ];
  // Ціни курсових і дипломів — у доларах, наукових — у гривнях (12.2, 12.6)
  const DEFAULT_CURRENCY = { course: 'USD', science: 'UAH' };

  // Правила співпраці: стартова версія (23.1); тексти й нові версії — етап 5
  const RULES_VERSIONS = [{ id: '2026-10-29', label: 'від 29.10.2026' }];

  // Групи статусів для розділу «Замовлення» (рішення К3-5)
  const TO_SUBMIT = ['new', 'agreed', 'in_work', 'waiting', 'revisions']; // дедлайн ще попереду
  const DONE = ['submitted', 'paid'];                                       // здано, ще не закрито
  const ARCHIVE = ['closed', 'cancelled'];

  const label = (list, id) => (list.find((x) => x.id === id) || {}).label || '';
  const kindLabel = (id) => label(KINDS, id);
  const kindShort = (id) => (KINDS.find((x) => x.id === id) || {}).short || 'Замовлення';
  const ruleLabel = (id) => label(RULES_VERSIONS, id) || id || '';

  /** Статус словами: «скасовано після початку роботи», «не відбулось · дорого». */
  function statusText(o) {
    if (o.status === 'cancelled') return o.cancelledAfterStart ? 'скасовано після початку роботи' : 'скасовано до початку роботи';
    if (o.status === 'failed') {
      const r = o.failReason === 'other' ? (o.failNote || 'інше') : label(FAIL_REASONS, o.failReason);
      return 'не відбулось' + (r ? ' · ' + r : '');
    }
    return label(STATUSES, o.status) || 'нове';
  }

  // ---------- Клієнт і назва ----------
  const clientOf = (o) => (o && o.clientId ? NG.store.get('clients', o.clientId) : null);
  const isPersonal = (o) => { const c = clientOf(o); return !!(c && c.personal); };
  function clientName(o) {
    const c = clientOf(o);
    return c && !c.deletedAt ? C().fullName(c) : 'Клієнт не знайдений';
  }
  /** «Курсова / диплом · Коваль Олена Петрівна» */
  const title = (o) => kindShort(o.kind) + ' · ' + clientName(o);

  // ---------- Гроші ----------
  const round2 = (n) => Math.round(Number(n) * 100) / 100;

  /** Сума з поля: '1 200,50' → 1200.5; порожньо → null; не число → NaN. */
  function parseAmount(s) {
    const t = String(s == null ? '' : s).replace(/[\s  ]/g, '').replace(',', '.');
    if (!t) return null;
    if (!/^\d+(\.\d{1,2})?$/.test(t)) return NaN;
    return round2(t);
  }

  /** «До сплати» = ціна − знижка, округлення вниз до цілого (26.2, К3-2). */
  function toPay(o) {
    if (o.price == null || o.price === '') return null;
    const v = Number(o.price) - (Number(o.discount) || 0);
    return Math.max(0, Math.floor(round2(v) + 1e-9));
  }

  function paidSum(o) {
    const sum = { USD: 0, UAH: 0 };
    (o.payments || []).forEach((p) => { if (p && sum[p.currency] != null) sum[p.currency] = round2(sum[p.currency] + (Number(p.amount) || 0)); });
    return sum;
  }

  function splitSum(o) {
    const s = o.split || {};
    return round2((Number(s.marko) || 0) + (Number(s.nazik) || 0) + (Number(s.cash) || 0));
  }
  const hasSplit = (o) => !!(o.split && ['marko', 'nazik', 'cash'].some((k) => o.split[k] != null && o.split[k] !== ''));

  /** Оцінка у відсотках: 14 з 15 → 93.3 (20.3). */
  function gradePct(o) {
    const g = o.grade;
    if (!g || !(Number(g.max) > 0) || g.got == null) return null;
    return Math.round((Number(g.got) / Number(g.max)) * 1000) / 10;
  }

  // ---------- «Горить» (2.8, рішення К3-6) ----------
  const H48 = 48 * 3600 * 1000;

  /**
   * Чому замовлення «горить»: [{ id: 'overdue' | 'soon' | 'unpaid', text }].
   * • дедлайн у найближчі 48 годин (дата без часу — сьогодні, завтра чи післязавтра) або прострочений —
   *   поки роботу ще не здано;
   * • не оплачено — роботу здано, а оплати ще немає (або оплачено частково).
   */
  function hot(o, nowIn) {
    const now = nowIn == null ? Date.now() : nowIn;
    const out = [];
    if (TO_SUBMIT.includes(o.status) && o.deadline) {
      const today = U.kyivDay(now);
      const days = U.daysBetween(today, o.deadline);
      const words = ['сьогодні', 'завтра', 'післязавтра'];
      if (o.deadlineTime) {
        const left = U.kyivMoment(o.deadline, o.deadlineTime) - now;
        if (left < 0) out.push({ id: 'overdue', text: 'прострочено' });
        else if (left <= H48) out.push({ id: 'soon', text: `дедлайн ${words[days] || U.dateShort(o.deadline)} о ${o.deadlineTime}` });
      } else if (days < 0) out.push({ id: 'overdue', text: 'прострочено' });
      else if (days <= 2) out.push({ id: 'soon', text: 'дедлайн ' + words[days] });
    }
    if (o.status === 'submitted' && o.payStatus !== 'paid') out.push({ id: 'unpaid', text: o.payStatus === 'partial' ? 'оплачено частково' : 'не оплачено' });
    return out;
  }

  // ---------- Розділ «Замовлення»: вкладки й групи (К3-5) ----------
  /** current — поточні, failed — «Не відбулись», archive — закриті й скасовані. */
  function tabOf(o) {
    if (o.status === 'failed') return 'failed';
    if (ARCHIVE.includes(o.status)) return 'archive';
    return 'current';
  }
  /** Групи поточних: toSubmit — до здачі, done — здано, postponed — відкладено (унизу). */
  function groupOf(o) {
    if (o.status === 'postponed') return 'postponed';
    if (DONE.includes(o.status)) return 'done';
    return 'toSubmit';
  }

  const dlKey = (o) => (o.deadline ? o.deadline + ' ' + (o.deadlineTime || '23:59') : '9999');
  const byDeadline = (a, b) => dlKey(a).localeCompare(dlKey(b)) || String(b.recordDate || '').localeCompare(String(a.recordDate || ''));
  const byRecordDesc = (a, b) => String(b.recordDate || '').localeCompare(String(a.recordDate || '')) || String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  const byStatusAtDesc = (a, b) => String(b.statusAt || b.updatedAt || '').localeCompare(String(a.statusAt || a.updatedAt || ''));
  /** Здано: спершу неоплачені, далі за дедлайном. */
  const byDone = (a, b) => (a.status === 'submitted' && a.payStatus !== 'paid' ? 0 : 1) - (b.status === 'submitted' && b.payStatus !== 'paid' ? 0 : 1) || byDeadline(a, b);

  /** «Замовлення в роботі» — будь-яке незавершене (рішення П4): для лічильника в меню. */
  const inWork = (o) => C().IN_WORK.includes(o.status);
  const inWorkCount = () => NG.store.list('orders').filter(inWork).length;

  // ---------- Замовлення клієнта ----------
  function ofClient(clientId) {
    return NG.store.list('orders').filter((o) => o.clientId === clientId).sort(byRecordDesc);
  }
  /** Останнє замовлення клієнта для «Повторити замовлення» (8.6): запити, що не відбулись, — не замовлення. */
  function lastOrder(clientId) {
    return ofClient(clientId).find((o) => o.status !== 'failed') || null;
  }
  /** Що бере «Повторити замовлення» (рішення П6): тип, виконавця, «хто привів»; решта порожня. Рівень і пакет — крок 4. */
  function repeatDraft(o) {
    return { clientId: o.clientId, kind: o.kind, executor: o.executor, broughtBy: o.broughtBy, referrerId: o.referrerId || null, repeatOf: o.id };
  }

  // ---------- Пошук (Ctrl K) ----------
  /** Кожне слово має знайтися: у клієнті (ім’я, група, Telegram, телефон, пошта), темі, типі чи статусі. */
  function matches(o, query) {
    const q = U.norm(query);
    if (!q) return true;
    const c = clientOf(o);
    const own = U.norm([kindLabel(o.kind), kindShort(o.kind), statusText(o), o.topic].filter(Boolean).join(' | '));
    return q.split(' ').every((w) => own.includes(w) || (c && !c.deletedAt && C().matches(c, w, [o])));
  }

  NG.orders = {
    KINDS, FLOW, SIDE, STATUSES, FAIL_REASONS, PAY, CURRENCIES, DEFAULT_CURRENCY, RULES_VERSIONS, TO_SUBMIT, DONE, ARCHIVE,
    label, kindLabel, kindShort, ruleLabel, statusText, clientOf, isPersonal, clientName, title,
    round2, parseAmount, toPay, paidSum, splitSum, hasSplit, gradePct, hot, tabOf, groupOf,
    byDeadline, byRecordDesc, byStatusAtDesc, byDone, inWork, inWorkCount, ofClient, lastOrder, repeatDraft, matches
  };
})(window.NG);
