/* ==========================================================================
   js/rating/auto.js — «проблемний» за рейтингом (ТЗ 9.3, 9.4, 10.2, 11.3;
   «Без питань» плану етапу 4): CRM ставить позначку сама, коли хтось
   відкриває CRM (3.9) і коли змінюються клієнти, замовлення чи налаштування:
   • не оплатив роботу чи частину через 14 днів після здачі (−40%) —
     «проблемний», для передоплати — «не оплатив попередню роботу» (16.9);
   • рейтинг нижче межі рівня «звичайний» (30%) — «проблемний», для
     передоплати — «затримки чи конфлікт».
   Причину, «хто поставив» (CRM) і коли CRM записує сама. Знімається позначка
   лише вручну (картка клієнта): рейтинг тоді піднімається до 30% (9.4), тож
   правило не повертає її знову; подія «не оплатив» не раніше дня зняття
   теж її не повертає. Особисті клієнти Марка — без рейтингу (1.9).
   Сповіщення «став проблемним» немає (у 5.2 його немає).
   Етап 4, крок 1 (новий файл).
   Оновлено: 12.12.2026 · Етап 4, крок 1
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const R = () => NG.rating;
  const COLLS = ['clients', 'orders', 'settings'];
  let started = false;
  let soon = null;
  const done = new Set(); // клієнти, яким CRM щойно поставила позначку (поки база не підтвердить)

  /** День, коли позначку «проблемний» востаннє зняли вручну ('' — не знімали). */
  function lastUnset(c) {
    const h = (c.history || []).filter((e) => e.type === 'problem-unset').map((e) => e.at).sort().pop();
    return h ? U.kyivDay(h) : '';
  }

  /** Чи треба поставити «проблемний»: { reason, kind, why, orderId, date } або null. */
  function need(c, X) {
    if (!c || c.deletedAt || c.personal || c.problem) return null;
    const r = R().of(c, X);
    if (!r) return null;
    const since = lastUnset(c);
    const unpaid = r.events.filter((e) => e.type === 'unpaid' && !e.cancelled && (!since || e.date > since)).pop();
    if (unpaid) {
      return {
        why: 'unpaid', kind: 'unpaid', orderId: unpaid.orderId, date: unpaid.date,
        reason: `Не оплатив ${unpaid.w.acc} через ${unpaid.days} ${U.plural(unpaid.days, ['день', 'дні', 'днів'])} після здачі (${R().pct(unpaid.delta)}).`
      };
    }
    const lv = Number(R().levels(X).normal) || 0;
    if (r.value < lv) return { why: 'low', kind: 'delays', date: X.today, reason: `Рейтинг нижче ${U.num(lv)}%: зараз ${U.num(r.value)}%.` };
    return null;
  }

  const ready = () => NG.session.state.phase === 'ready' && !!NG.session.state.person && COLLS.every((n) => NG.store.synced(n)) && R().ready();

  function run() {
    if (!ready()) return;
    const X = R().context();
    X.clients.forEach((c) => {
      if (c.problem) { done.delete(c.id); return; }
      if (done.has(c.id)) return;
      const n = need(c, X);
      if (!n) return;
      done.add(c.id);
      const problem = { reason: n.reason, by: 'auto', at: new Date().toISOString(), kind: n.kind, auto: Object.assign({ why: n.why, date: n.date }, n.orderId ? { orderId: n.orderId } : {}) };
      NG.store.update('clients', c.id, { problem }, NG.store.entry('problem-auto', null, { by: 'auto', reason: n.reason, kind: n.kind }))
        .catch(() => { done.delete(c.id); });
    });
  }

  function schedule(ms) {
    if (soon) return;
    soon = setTimeout(() => { soon = null; run(); }, ms == null ? 1200 : ms);
  }

  /** Коли хтось увійшов (js/app.js). */
  function start() {
    if (started) return;
    started = true;
    COLLS.forEach((n) => NG.store.on(n, () => schedule()));
    document.addEventListener('ng:daychange', () => schedule(0));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') schedule(500); });
    setInterval(run, 10 * 60 * 1000);
    schedule(1000);
  }

  NG.ratingAuto = { start, run, need, lastUnset };
})(window.NG);
