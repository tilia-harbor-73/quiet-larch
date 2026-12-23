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
     formUrl — «Посилання на гугл-опитувальник» (етап 5, крок 2, Е5-2): курсова
       чи диплом з опитувальником; його бере шаблон 4
     rulesAgreed — { date, version } або null (для особистих клієнтів не показується — К3-4)
     status (8.7), statusAt; cancelledAfterStart — скасовано після початку роботи;
     failReason (expensive | late | gone | other), failNote — чому «не відбулось»
   Поля курсової/диплома й наукової (рівень, пакет, тема, «Здача до», етапи,
   дві частини тощо) — js/orders/work.js (крок 4). У повних пакетах бакалаврської
   й магістерської ціна, знижка, поділ і статус оплати — у кожній частині
   (parts.theory, parts.empirics, рішення К4-2), оплата має позначку part.
   Етап 2, крок 2: «Чекаємо від клієнта» — поле waits (js/orders/waits.js);
   deadlineHot і submittedDay — для сповіщень за часом (js/alerts.js).
   Етап 5, крок 1: сталої RULES_VERSIONS більше немає — версії правил
   співпраці беруться з бази (settings/rules, js/texts/rules.js); ruleLabel(id)
   дає «від ДД.ММ.РРРР» з версії, а якщо її в базі немає — із самого id.
   rulesAgreed.version — id версії, як і раніше ('2026-10-29').
   Етап 5, крок 2: нове поле formUrl (див. вище); інших змін немає.
   Етап 5, крок 2а: третій вид — kind = survey, «Гугл-опитувальник під ключ»
   (зміна до ТЗ від 16.12.2026, розділ 12; Е5-19, Е5-23): спільні поля + topic
   («Тема роботи клієнта»), hypotheses («Гіпотези»), methods, formUrl; ціна —
   з «Прайсу», у гривнях; знижок, пакета, етапів немає. «Повторити замовлення» —
   тип, хто виконує і хто привів.
   Етап 5, крок 6: paidNoRecord(o) — «оплачено» без жодного запису оплати
   (Е5-46, Е5-47): для «Аналітики» і середнього чека сильного місяця.
   Оновлено: 22.12.2026 · Етап 5, крок 6
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const C = () => NG.clients;
  const W = () => NG.work;

  const KINDS = [
    { id: 'course', label: 'Курсова чи диплом', short: 'Курсова / диплом' },
    { id: 'science', label: 'Наукова робота', short: 'Наукова' },
    { id: 'survey', label: 'Гугл-опитувальник під ключ', short: 'Гугл-опитувальник' }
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
  // Ціни курсових і дипломів — у доларах, наукових і гугл-опитувальника — у гривнях (12.2, 12.6, зміна до ТЗ 12)
  const DEFAULT_CURRENCY = { course: 'USD', science: 'UAH', survey: 'UAH' };

  // Групи статусів для розділу «Замовлення» (рішення К3-5)
  const TO_SUBMIT = ['new', 'agreed', 'in_work', 'waiting', 'revisions']; // дедлайн ще попереду
  const DONE = ['submitted', 'paid'];                                       // здано, ще не закрито
  const ARCHIVE = ['closed', 'cancelled'];

  const label = (list, id) => (list.find((x) => x.id === id) || {}).label || '';
  const kindLabel = (id) => label(KINDS, id);
  const kindShort = (id) => (KINDS.find((x) => x.id === id) || {}).short || 'Замовлення';
  /** Підпис версії правил: «від 29.10.2026» — з бази (js/texts/rules.js) або з id. */
  const ruleLabel = (id) => (NG.rules ? NG.rules.label(id) : (/^\d{4}-\d\d-\d\d$/.test(id || '') ? 'від ' + U.dateShort(id) : id || ''));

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
  /** «3 курс standart · Коваль Олена Петрівна» (рівень і пакет, тип наукової — крок 4) */
  const title = (o) => W().workLabel(o) + ' · ' + clientName(o);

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
  function toPayOne(x) {
    if (!x || x.price == null || x.price === '') return null;
    const v = Number(x.price) - (Number(x.discount) || 0);
    return Math.max(0, Math.floor(round2(v) + 1e-9));
  }
  /** «До сплати» замовлення; у повних пакетах — разом за обидві частини (К4-2). part — лише одна частина. */
  function toPay(o, part) {
    if (part) return toPayOne(W().partOf(o, part));
    if (!W().isTwoPart(o)) return toPayOne(o);
    const a = W().PARTS.map((p) => toPayOne(W().partOf(o, p.id)));
    return a.every((x) => x == null) ? null : a.reduce((s, x) => s + (x || 0), 0);
  }
  /** Ціна (і знижка) замовлення; у повних пакетах — сума частин. */
  function priceOf(o, part) {
    if (part) return W().partOf(o, part);
    if (!W().isTwoPart(o)) return o;
    const ps = W().PARTS.map((p) => W().partOf(o, p.id));
    const sum = (k) => (ps.every((x) => x[k] == null || x[k] === '') ? null : round2(ps.reduce((a, x) => a + (Number(x[k]) || 0), 0)));
    return { price: sum('price'), discount: sum('discount') };
  }
  /** Статус оплати; у повних пакетах — за частинами: обидві оплачені → «оплачено», жодної — «не оплачено», інакше — «частково». */
  function payStatusOf(o, part) {
    if (part) return W().partOf(o, part).payStatus || 'unpaid';
    if (!W().isTwoPart(o)) return o.payStatus || 'unpaid';
    const a = W().PARTS.map((p) => W().partOf(o, p.id).payStatus || 'unpaid');
    if (a.every((x) => x === 'paid')) return 'paid';
    if (a.every((x) => x === 'unpaid')) return 'unpaid';
    return 'partial';
  }

  /**
   * «Оплачено» без запису оплати (Е5-46, Е5-47): статус оплати «оплачено» (у повних пакетах — обидві частини), до сплати
   * більше нуля, а жодного запису оплати немає. Оплату записали й потім усю повернули — сюди не належить (запис є).
   */
  const paidNoRecord = (o) => payStatusOf(o) === 'paid' && toPay(o) > 0 && !(o.payments || []).some((p) => p && Number(p.amount) > 0);

  /** Оплачено: { USD, UAH }; part — лише оплати цієї частини. */
  function paidSum(o, part) {
    const sum = { USD: 0, UAH: 0 };
    (o.payments || []).forEach((p) => {
      if (!p || sum[p.currency] == null || (part && p.part !== part)) return;
      sum[p.currency] = round2(sum[p.currency] + (Number(p.amount) || 0));
    });
    return sum;
  }

  /** Поділ: x — замовлення або частина ({ split }). */
  function splitSum(x) {
    const s = x.split || {};
    return round2((Number(s.marko) || 0) + (Number(s.nazik) || 0) + (Number(s.cash) || 0));
  }
  const hasSplit = (x) => !!(x && x.split && ['marko', 'nazik', 'cash'].some((k) => x.split[k] != null && x.split[k] !== ''));

  /** Оцінка у відсотках: 14 з 15 → 93.3 (20.3). */
  function gradePct(o) {
    const g = o.grade;
    if (!g || !(Number(g.max) > 0) || g.got == null) return null;
    return Math.round((Number(g.got) / Number(g.max)) * 1000) / 10;
  }

  // ---------- «Горить» (2.8, рішення К3-6) ----------
  const H48 = 48 * 3600 * 1000;
  const WORDS = ['сьогодні', 'завтра', 'післязавтра'];

  /** Дедлайн у найближчі 48 годин чи прострочений: { id, text } або null. pre — «теорія: ». */
  function deadlineHot(date, time, now, pre) {
    const days = U.daysBetween(U.kyivDay(now), date);
    const p = pre || '';
    if (time) {
      const left = U.kyivMoment(date, time) - now;
      if (left < 0) return { id: 'overdue', text: p + 'прострочено' };
      if (left <= H48) return { id: 'soon', text: `${p}дедлайн ${WORDS[days] || U.dateShort(date)} о ${time}` };
      return null;
    }
    if (days < 0) return { id: 'overdue', text: p + 'прострочено' };
    if (days <= 2) return { id: 'soon', text: p + 'дедлайн ' + WORDS[days] };
    return null;
  }
  const unpaidText = (st, pre) => (pre || '') + (st === 'partial' ? 'оплачено частково' : 'не оплачено');

  /**
   * Чому замовлення «горить»: [{ id: 'overdue' | 'soon' | 'unpaid' | 'urgent', text }].
   * • дедлайн у найближчі 48 годин (дата без часу — сьогодні, завтра чи післязавтра) або прострочений —
   *   поки роботу ще не здано; у повних пакетах так само й дедлайн теорії, поки її не здано (8.4);
   * • не оплачено — роботу здано, а оплати ще немає (або оплачено частково); у повних пакетах —
   *   окремо теорія (щойно етап «теорія» виконано) й емпірика (статус «здано»);
   * • «терміново» / «дуже терміново» — терміновість наукової, поки роботу не здано (2.8, 8.5).
   */
  function hot(o, nowIn) {
    const now = nowIn == null ? Date.now() : nowIn;
    const out = [];
    const two = W().isTwoPart(o);
    if (TO_SUBMIT.includes(o.status)) {
      if (two && !W().partDone(o, 'theory') && W().partDeadline(o, 'theory')) {
        const x = deadlineHot(W().partDeadline(o, 'theory'), '', now, 'теорія: ');
        if (x) out.push(x);
      }
      if (o.deadline) {
        const x = deadlineHot(o.deadline, o.deadlineTime, now, two ? 'емпірика: ' : '');
        if (x) out.push(x);
      }
      if (o.kind === 'science' && (o.urgency === 'urgent' || o.urgency === 'very')) out.push({ id: 'urgent', text: W().label(W().URGENCY, o.urgency) });
    }
    if (two) {
      const th = payStatusOf(o, 'theory');
      if (W().partDone(o, 'theory') && th !== 'paid' && (TO_SUBMIT.includes(o.status) || o.status === 'submitted')) out.push({ id: 'unpaid', text: unpaidText(th, 'теорія: ') });
      const em = payStatusOf(o, 'empirics');
      if (o.status === 'submitted' && em !== 'paid') out.push({ id: 'unpaid', text: unpaidText(em, 'емпірика: ') });
    } else if (o.status === 'submitted' && payStatusOf(o) !== 'paid') out.push({ id: 'unpaid', text: unpaidText(payStatusOf(o)) });
    return out;
  }

  /** День здачі роботи (Київ): коли замовлення отримало статус «здано»; '' — ще не здано. */
  function submittedDay(o) {
    if (o.status !== 'submitted') return '';
    if (o.statusAt) return U.kyivDay(o.statusAt);
    const e = (o.history || []).filter((x) => (x.changes || []).some((c) => c.f === 'status' && c.to === 'submitted')).pop();
    return e ? U.kyivDay(e.at) : '';
  }

  /** Найближчий дедлайн для списку: у повних пакетах, поки теорію не здано, — дедлайн теорії. */
  function nextDeadline(o) {
    if (W().isTwoPart(o) && !W().partDone(o, 'theory') && W().partDeadline(o, 'theory')) return { date: W().partDeadline(o, 'theory'), time: '', part: 'theory' };
    return { date: o.deadline || '', time: o.deadlineTime || '', part: W().isTwoPart(o) ? 'empirics' : null };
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

  const dlKey = (o) => { const d = nextDeadline(o); return d.date ? d.date + ' ' + (d.time || '23:59') : '9999'; };
  const byDeadline = (a, b) => dlKey(a).localeCompare(dlKey(b)) || String(b.recordDate || '').localeCompare(String(a.recordDate || ''));
  const byRecordDesc = (a, b) => String(b.recordDate || '').localeCompare(String(a.recordDate || '')) || String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  const byStatusAtDesc = (a, b) => String(b.statusAt || b.updatedAt || '').localeCompare(String(a.statusAt || a.updatedAt || ''));
  /** Здано: спершу неоплачені, далі за дедлайном. */
  const byDone = (a, b) => (a.status === 'submitted' && payStatusOf(a) !== 'paid' ? 0 : 1) - (b.status === 'submitted' && payStatusOf(b) !== 'paid' ? 0 : 1) || byDeadline(a, b);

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
  /**
   * Що бере «Повторити замовлення» (рішення П6): тип, рівень і пакет (для наукової — тип і дисципліну),
   * виконавця, «хто привів»; дати, ціна, тема, етапи, оплата й оцінка — порожні. Гугл-опитувальник —
   * лише тип, виконавець і «хто привів» (крок 2а).
   */
  function repeatDraft(o) {
    const d = { clientId: o.clientId, kind: o.kind, executor: o.executor, broughtBy: o.broughtBy, referrerId: o.referrerId || null, repeatOf: o.id };
    if (o.kind === 'course') Object.assign(d, { level: o.level || '', pkg: o.pkg || '' });
    if (o.kind === 'science') Object.assign(d, { sciType: o.sciType || '', sciTypeNote: o.sciType === 'other' ? o.sciTypeNote || '' : '', discipline: o.discipline || '' });
    return d;
  }

  // ---------- Пошук (Ctrl K) ----------
  /** Кожне слово має знайтися: у клієнті (ім’я, група, Telegram, телефон, пошта), темі, типі, рівні й пакеті, дисципліні чи статусі. */
  function matches(o, query) {
    const q = U.norm(query);
    if (!q) return true;
    const c = clientOf(o);
    const own = U.norm([kindLabel(o.kind), kindShort(o.kind), W().workLabel(o), W().pkgNote(o.level, o.pkg), statusText(o), o.topic, o.discipline].filter(Boolean).join(' | '));
    return q.split(' ').every((w) => own.includes(w) || (c && !c.deletedAt && C().matches(c, w, [o])));
  }

  NG.orders = {
    KINDS, FLOW, SIDE, STATUSES, FAIL_REASONS, PAY, CURRENCIES, DEFAULT_CURRENCY, TO_SUBMIT, DONE, ARCHIVE,
    label, kindLabel, kindShort, ruleLabel, statusText, clientOf, isPersonal, clientName, title,
    round2, parseAmount, toPay, toPayOne, priceOf, payStatusOf, paidNoRecord, paidSum, splitSum, hasSplit, gradePct, deadlineHot, hot, submittedDay, nextDeadline, tabOf, groupOf,
    byDeadline, byRecordDesc, byStatusAtDesc, byDone, inWork, inWorkCount, ofClient, lastOrder, repeatDraft, matches
  };
})(window.NG);
