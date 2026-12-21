/* ==========================================================================
   js/orders/waits.js — «Чекаємо від клієнта» (ТЗ 4.5, 5.2; рішення Е2-1):
   що саме чекаємо від клієнта (таблицю з результатами, план-графік), з якого
   дня, до якої дати це треба отримати й коли отримали. Тут дані, розрахунки
   й записи в базу; блок у картці замовлення — js/pages/order-waits.js.

   Поле замовлення waits — словник { w…: очікування } (а не список, щоб
   одночасні зміни Марка й Назіка в різних очікуваннях одна одну не затирали):
     what — table (таблиця з результатами) | plan (план-графік)
     since — «чекаємо з» (дата, за замовчуванням — сьогодні)
     due — «отримати до» (дата)
     gotAt, gotBy — коли й хто позначив «Отримано» ('' — ще не отримали)
     by, at — хто й коли додав
     stage — 'waitTable', якщо очікування таблиці прив’язане до етапу
       «чекаємо таблицю від клієнта» (Е2-1): тоді «отримати до» — це дедлайн
       етапу, а «Отримано» — етап виконано (дані беруться з етапу, поки він
       увімкнений; копія — у самому очікуванні)
   Прибране очікування — null (так його видалення доходить до іншого пристрою).
   Очікування «активне», поки не отримано, а замовлення не в кошику й ще не
   здане (статуси «нове» … «правки»): саме такі — на Головній (4.5, крок 4)
   і в сповіщенні «клієнт затримує матеріали» (5.2, js/alerts.js).
   Оновлено: 05.12.2026 · Етап 2, крок 2
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const O = () => NG.orders;
  const W = () => NG.work;
  const me = () => NG.session.state.person;

  // ТЗ 4.5 і 5.2: таблиця з результатами опитування, план-графік робіт
  const WHAT = [
    { id: 'table', label: 'таблиця з результатами', acc: 'таблицю з результатами' },
    { id: 'plan', label: 'план-графік', acc: 'план-графік' }
  ];
  const whatLabel = (id) => (WHAT.find((x) => x.id === id) || {}).label || '';
  const STAGE = 'waitTable';

  /** Етап «чекаємо таблицю від клієнта» замовлення: { on, deadline, done, doneBy } або null. */
  function stageOf(o) {
    return W().stagesOf(o).find((s) => s.id === STAGE) || null;
  }

  /** Записи очікувань (без прибраних), найстаріші спершу. */
  function raw(o) {
    const m = (o && o.waits && typeof o.waits === 'object' && !Array.isArray(o.waits)) ? o.waits : {};
    return Object.keys(m).filter((id) => m[id] && typeof m[id] === 'object')
      .map((id) => Object.assign({}, m[id], { id }))
      .sort((a, b) => String(a.since || '').localeCompare(String(b.since || '')) || String(a.at || '').localeCompare(String(b.at || '')));
  }

  /**
   * Очікування з урахуванням етапу: { id, what, label, since, due, gotAt, gotBy, tied,
   * days (скільки днів чекаємо — до сьогодні або до дня отримання), late (не отримано,
   * а «отримати до» минуло), lateDays, gotLate (отримали пізніше, ніж «отримати до») }.
   */
  function view(o, w, todayIn) {
    const today = todayIn || U.today();
    const st = w.stage === STAGE ? stageOf(o) : null;
    const tied = !!(st && st.on);
    const due = tied ? (st.deadline || w.due || '') : (w.due || '');
    const gotAt = tied ? (st.done || '') : (w.gotAt || '');
    const gotBy = tied ? (st.done ? st.doneBy || '' : '') : (w.gotBy || '');
    const end = gotAt || today;
    const days = w.since ? Math.max(0, U.daysBetween(w.since, end)) : 0;
    const late = !gotAt && !!due && due < today;
    return {
      id: w.id, what: w.what, label: whatLabel(w.what), since: w.since || '', due, gotAt, gotBy, tied, by: w.by || '', at: w.at || '',
      days, late, lateDays: late ? U.daysBetween(due, today) : 0, gotLate: !!(gotAt && due && gotAt > due)
    };
  }

  const list = (o, today) => raw(o).map((w) => view(o, w, today));

  /** Замовлення, у якому очікування ще має сенс: не в кошику, курсова чи диплом, ще не здане. */
  const orderOpen = (o) => !!o && !o.deletedAt && o.kind === 'course' && O().TO_SUBMIT.includes(o.status);

  /** Відкриті очікування замовлення (ще не отримані). */
  function openOf(o, today) {
    if (!orderOpen(o)) return [];
    return list(o, today).filter((v) => !v.gotAt);
  }

  /**
   * Усі активні очікування (для Головної, 4.2 і 4.5): [{ order, wait }],
   * найдовше очікування — спершу.
   */
  function active(todayIn) {
    const today = todayIn || U.today();
    const out = [];
    NG.store.list('orders').forEach((o) => openOf(o, today).forEach((v) => out.push({ order: o, wait: v })));
    return out.sort((a, b) => b.wait.days - a.wait.days || String(a.wait.due || '9999').localeCompare(String(b.wait.due || '9999')));
  }

  /** Чи прив’язати нове очікування таблиці до етапу: етап увімкнений, ще не виконаний і ще не має свого очікування. */
  function canTie(o, what) {
    if (what !== 'table') return false;
    const st = stageOf(o);
    if (!st || !st.on || st.done) return false;
    return !raw(o).some((w) => w.stage === STAGE);
  }

  // ---------- Записи в базу ----------
  const H = (type, changes, wait) => NG.store.entry(type, changes && changes.length ? changes : null, { wait: { id: wait.id, what: wait.what } });
  const cur = (o) => NG.store.get('orders', o.id) || o;

  /** Зміни, що записують поле етапу «чекаємо таблицю» (так само, як у картці — js/pages/order-work.js). */
  function stageChanges(o, fields) {
    const st = o.stages && typeof o.stages === 'object' ? o.stages : null;
    if (st && st[STAGE] && typeof st[STAGE] === 'object') {
      const out = {};
      Object.keys(fields).forEach((k) => { out[`stages.${STAGE}.${k}`] = fields[k]; });
      return out;
    }
    const s = Object.assign({ mode: '', deadline: '', done: '', doneBy: '' }, fields);
    return st ? { [`stages.${STAGE}`]: s } : { stages: { [STAGE]: s } };
  }
  /** Зміни, що записують одне очікування цілком. */
  function waitChanges(o, id, w) {
    return o.waits && typeof o.waits === 'object' && !Array.isArray(o.waits) ? { [`waits.${id}`]: w } : { waits: { [id]: w } };
  }

  /** Нове очікування: add(o, { what, since, due }) → id. */
  function add(oIn, d) {
    const o = cur(oIn);
    const id = 'w' + U.uid();
    const tie = canTie(o, d.what);
    const w = { what: d.what, since: d.since, due: d.due, gotAt: '', gotBy: '', by: me(), at: new Date().toISOString(), stage: tie ? STAGE : '' };
    const changes = waitChanges(o, id, w);
    const hist = [{ f: 'wait.what', from: null, to: d.what }, { f: 'wait.since', from: null, to: d.since }, { f: 'wait.due', from: null, to: d.due }];
    if (tie) {
      const st = stageOf(o);
      if (st.deadline !== d.due) {
        Object.assign(changes, stageChanges(o, { deadline: d.due }));
        hist.push({ f: `stages.${STAGE}.deadline`, from: st.deadline || '', to: d.due });
      }
    }
    NG.store.update('orders', o.id, changes, H('wait-add', hist, { id, what: d.what }));
    return id;
  }

  /** Змінити: edit(o, id, { what, since, due, gotAt }). Для прив’язаного — дедлайн і «виконано» етапу. */
  function edit(oIn, id, d) {
    const o = cur(oIn);
    const w = (o.waits || {})[id];
    if (!w) return;
    const v = view(o, Object.assign({}, w, { id }));
    const next = Object.assign({}, w, { what: d.what, since: d.since, due: d.due });
    const hist = [];
    if (w.what !== d.what) hist.push({ f: 'wait.what', from: w.what, to: d.what });
    if ((w.since || '') !== d.since) hist.push({ f: 'wait.since', from: w.since || '', to: d.since });
    if (v.due !== d.due) hist.push({ f: 'wait.due', from: v.due, to: d.due });
    const changes = {};
    const gotTo = d.gotAt == null ? v.gotAt : d.gotAt;
    if (gotTo !== v.gotAt) {
      hist.push({ f: 'wait.gotAt', from: v.gotAt, to: gotTo });
      next.gotAt = gotTo;
      next.gotBy = gotTo ? (v.gotBy || me()) : '';
    }
    // Таблиця, прив’язана до етапу, лишається прив’язаною, лише поки це таблиця
    if (next.what !== 'table') next.stage = '';
    if (v.tied && next.stage === STAGE) {
      const st = {};
      if (v.due !== d.due) st.deadline = d.due;
      if (gotTo !== v.gotAt) { st.done = gotTo; st.doneBy = gotTo ? (v.gotBy || me()) : ''; }
      if (Object.keys(st).length) Object.assign(changes, stageChanges(o, st));
    }
    if (!hist.length) return;
    Object.assign(changes, waitChanges(o, id, next));
    NG.store.update('orders', o.id, changes, H('wait-edit', hist, { id, what: next.what }));
  }

  /** «Отримано» сьогодні (got = true) або зняти позначку (got = false). */
  function setGot(oIn, id, got) {
    const o = cur(oIn);
    const w = (o.waits || {})[id];
    if (!w) return;
    const v = view(o, Object.assign({}, w, { id }));
    const to = got ? U.today() : '';
    if ((v.gotAt || '') === to || (got && v.gotAt)) return;
    const by = got ? me() : '';
    const changes = waitChanges(o, id, Object.assign({}, w, { gotAt: to, gotBy: by }));
    const hist = [{ f: 'wait.gotAt', from: v.gotAt, to }];
    if (v.tied) {
      Object.assign(changes, stageChanges(o, { done: to, doneBy: by }));
      hist.push({ f: `stages.${STAGE}.done`, from: v.gotAt, to });
    }
    NG.store.update('orders', o.id, changes, H(got ? 'wait-got' : 'wait-ungot', hist, { id, what: w.what }));
  }

  /** Прибрати очікування (етап «чекаємо таблицю» не змінюється). */
  function remove(oIn, id) {
    const o = cur(oIn);
    const w = (o.waits || {})[id];
    if (!w) return;
    NG.store.update('orders', o.id, { [`waits.${id}`]: null }, H('wait-remove', null, { id, what: w.what }));
  }

  // ---------- Для копії (Google Таблиця) ----------
  /** «таблиця з результатами: з 01.12.2026 до 10.12.2026, отримано 09.12.2026; …» */
  function text(o) {
    return list(o).map((v) => `${v.label}: з ${U.dateShort(v.since)} до ${U.dateShort(v.due)}` + (v.gotAt ? `, отримано ${U.dateShort(v.gotAt)}` : '')).join('; ');
  }

  // Підписи для історії змін замовлення (js/orders/form.js → HIST_FIELDS)
  if (NG.orderForm && NG.orderForm.HIST_FIELDS) {
    Object.assign(NG.orderForm.HIST_FIELDS, {
      'wait.what': { label: 'Що чекаємо', fmt: whatLabel },
      'wait.since': { label: 'Чекаємо з', fmt: U.dateShort },
      'wait.due': { label: 'Отримати до', fmt: U.dateShort },
      'wait.gotAt': { label: 'Отримано', fmt: U.dateShort }
    });
  }

  NG.waits = { WHAT, STAGE, whatLabel, stageOf, raw, view, list, orderOpen, openOf, active, canTie, add, edit, setGot, remove, text };
})(window.NG);
