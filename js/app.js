/* ==========================================================================
   js/app.js — запуск CRM: вигляд, екрани входу, каркас, пошук, застосунок,
   спільні дані (клієнти, замовлення, сповіщення) і перехід курсу 1 вересня.
   Крок 5: кошик (видалення назавжди через 30 днів) і щоденна копія на
   Google Диск — теж коли хтось відкриває CRM (ТЗ 3.9).
   Підключається останнім.
   Оновлено: 28.11.2026 · Етап 1, крок 5
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const root = document.getElementById('app');
  let shellOn = false;
  let dataOn = false;

  /** Спільні дані — щойно відомо, хто увійшов (ТЗ 3.9: автоматичні дії — коли хтось відкриває CRM). */
  function startData() {
    if (dataOn) return;
    dataOn = true;
    ['clients', 'orders', 'notifications'].forEach((name) => NG.store.open(name).catch((e) => console.error(name, e)));
    NG.trash.init();
    NG.backup.start();
  }

  function render() {
    const st = NG.session.state;
    if (st.phase === 'ready') {
      if (!shellOn) { NG.shell.mount(root); shellOn = true; }
      return;
    }
    if (shellOn) { NG.shell.unmount(); shellOn = false; }
    NG.ui.mount(root, NG.gate.screen(st));
  }

  /** «+ Замовлення» у верхній панелі й «+» на телефоні (ТЗ 8.1). З картки клієнта — одразу для цього клієнта. */
  function newOrder() {
    const r = NG.router.current;
    const preset = r && r.id === 'clients' && r.sub && NG.store.get('clients', r.sub) ? { clientId: r.sub } : null;
    NG.orderForm.open(null, preset);
  }

  NG.session.on((st, what) => {
    NG.look.syncPending();
    NG.look.apply();
    if (what === 'phase' || (what === 'signin' && st.phase !== 'ready')) render();
    if (st.phase === 'ready') startData();
  });

  NG.app = { render, newOrder };

  NG.look.apply();
  render();
  NG.search.init();
  NG.rollover.init();
  NG.pwa.init();
  NG.session.start();
})(window.NG);
