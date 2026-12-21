/* ==========================================================================
   js/app.js — запуск CRM: вигляд, екрани входу, каркас, пошук, застосунок,
   спільні дані (клієнти, замовлення, задачі, сповіщення) і перехід курсу 1 вересня.
   Крок 5: кошик (видалення назавжди через 30 днів) і щоденна копія на
   Google Диск — теж коли хтось відкриває CRM (ТЗ 3.9).
   Крок 6: перед запуском перевіряє, що сторінка зібрана з однієї версії
   (ТЗ 1.8, рішення К6-2): якщо після оновлення відкрилась «змішана»
   сторінка — сама перезавантажує її один раз, а якщо не допомогло —
   показує «CRM оновилась не повністю · Оновити сторінку».
   Етап 2, крок 1: спільні дані — ще й задачі.
   Етап 2, крок 2: сповіщення за часом (js/alerts.js) — теж коли хтось
   відкриває CRM (3.9), а далі — поки вона відкрита.
   Етап 2, крок 3: спільні налаштування (settings — дати щорічних нагадувань,
   7.2) і Календар; задачі нагадувань ставить та сама перевірка (js/alerts.js).
   Етап 2, крок 4: Головна (js/home/model.js, js/pages/home.js, вікно
   «Налаштувати Головну») — CRM відкривається на ній.
   Етап 3, крок 1: прайс і стартовий вміст (js/price/model.js, start.js),
   розділ «Прайс» і Налаштування → «Прайс» — серед частин сторінки (К6-2).
   Етап 3, крок 2: період запису й строки (js/price/period.js) і Налаштування →
   «Націнки» — серед частин сторінки.
   Етап 3, крок 3: автоматична ціна (js/price/calc.js, js/orders/form-price.js),
   попередження про термінове (js/orders/urgent.js), «Змінити строк» і варіанти
   строку з цінами (js/pages/order-term.js) — у перевірці «сторінка з однієї версії».
   Етап 3, крок 4: поділ доходу (js/price/split.js, js/orders/form-split.js,
   js/orders/form-hist.js, js/pages/order-split.js, Налаштування → «Поділ») —
   теж у цій перевірці.
   Етап 3, крок 5: готівка й розрахунки — курс НБУ (js/money/rates.js), гроші
   замовлення (js/money/order.js), гаманці (js/money/wallets.js), вікна оплати
   (js/pages/order-pay.js), повернення й скасування (js/pages/order-refund.js), розділ «Фінанси»
   (js/pages/finance.js, finance-forms.js); спільні дані — ще й колекція money
   (стартові залишки, «Передав»).
   Етап 3, крок 6: витрати (js/money/expenses.js, js/money/receipts.js — фото чека,
   js/pages/expense-form.js, js/pages/finance-expenses.js) — у перевірці; спільні
   дані — ще й колекція expenses; пристрій із Диском переносить фото чеків.
   Етап 3, крок 7: каса й закриття місяця (js/money/kasa.js, «Фінанси» → «Каса» —
   js/pages/finance-kasa.js, Налаштування → «Каса» — js/pages/settings-cash.js) —
   у перевірці; сповіщення про закриття місяця й резерв — у js/alerts.js.
   Підключається останнім.
   Етап 4, крок 1: рейтинг класності (js/rating/model.js, картка — js/pages/
   client-rating.js, Налаштування → «Рейтинг») і «проблемний» за рейтингом —
   CRM ставить сама, коли хтось відкриває CRM (js/rating/auto.js, 3.9).
   Етап 4, крок 2: рефералка й купони (js/rating/referral.js, розділ
   «Рефералка» і «Бонуси й купони» в картці — js/pages/referral.js) — у
   перевірці «сторінка з однієї версії»; сповіщення «згорить купон» — у js/alerts.js.
   Етап 4, крок 3: знижки в замовленні (js/price/discount.js, js/orders/form-discount.js) і
   нове замовлення проблемного клієнта (js/orders/problem-terms.js) — у перевірці
   «сторінка з однієї версії».
   Етап 4, крок 4: купони й безкоштовні add-ons у замовленні (js/price/bonus.js,
   js/orders/form-bonus.js) — у перевірці «сторінка з однієї версії».
   Етап 5, крок 1: шаблони й правила співпраці (js/texts/templates.js,
   js/texts/rules.js, Налаштування → «Шаблони» й «Правила» — js/pages/
   settings-templates.js, settings-rules.js) — у перевірці «сторінка з однієї версії».
   Етап 5, крок 2: заповнення дужок шаблонів (js/texts/fill.js) і вікно «Шаблони
   повідомлень» (js/pages/templates-window.js) — у перевірці «сторінка з однієї версії».
   Етап 5, крок 3: цитати й премії як дані (js/texts/quotes.js, premiums.js), База знань
   (js/knowledge/model.js, files.js, js/pages/knowledge*.js) і Налаштування → «Цитати»
   (js/pages/settings-quotes.js) — у перевірці «сторінка з однієї версії»; спільні дані —
   ще й колекція knowledge (записи Бази знань).
   Етап 5, крок 4: премії (js/money/premiums.js — NG.prem), блок Головної
   (js/pages/home-bonus.js), База знань → «Премії» (js/pages/knowledge-premiums.js),
   Налаштування → «Премії» (js/pages/settings-premiums.js) — у перевірці
   «сторінка з однієї версії».
   Етап 5, крок 5: «Аналітика» (js/analytics/model.js — NG.analytics; екрани —
   js/pages/analytics*.js) — у перевірці «сторінка з однієї версії».
   Оновлено: 21.12.2026 · Етап 5, крок 5
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const root = document.getElementById('app');
  let shellOn = false;
  let dataOn = false;

  // ---------- Сторінка з однієї версії (ТЗ 1.8, рішення К6-2) ----------
  // Буває, що нова версія помічника у фоні вмикається посеред завантаження:
  // index.html — від однієї версії, а скрипти — від іншої. Номер версії
  // сторінки (<html data-ng-version>, його вписує instrumenty/make-sw.js)
  // має збігатися з номером у js/pwa.js, і всі частини CRM мають бути на місці.
  const PARTS = ['utils', 'icon', 'logo', 'ui', 'dict', 'fb', 'session', 'store', 'history', 'form', 'look', 'router',
    'clients', 'rollover', 'clientForm', 'work', 'orders', 'orderMoney', 'orderPrice', 'orderDiscount', 'orderBonus', 'problemTerms', 'orderSplit', 'orderWorkForm', 'orderHist', 'orderForm', 'waits', 'urgent',
    'tasks', 'taskForm', 'taskActions', 'reminders', 'calendar', 'home', 'price', 'period', 'pricing', 'discount', 'bonus', 'split', 'startContent', 'rates', 'payments', 'wallets', 'expenses', 'kasa', 'receipts', 'rating', 'ratingAuto', 'referral', 'templates', 'rules', 'fill', 'quotes', 'premiums', 'prem', 'knowledge', 'kbFiles',
    'notify', 'alerts', 'search', 'pwa', 'trash', 'google', 'backupSheet', 'backup', 'restore', 'gate', 'shell',
    'copiesPage', 'clientsUi', 'clientCard', 'ordersUi', 'orderWork', 'orderWaits', 'orderTerm', 'splitUi', 'orderPay', 'orderRefund', 'orderCard', 'financeForms', 'expenseForm', 'expensesUi', 'kasaUi', 'financeUi', 'tasksUi', 'taskCard', 'remindersPage', 'calendarUi', 'homeSettings', 'homeUi', 'priceUi', 'priceSettings', 'markupsSettings', 'splitSettings', 'cashSettings', 'ratingSettings', 'ratingUi', 'referralUi', 'templatesSettings', 'rulesSettings', 'tplWindow', 'quotesSettings', 'kb', 'kbUi', 'kbTexts', 'kbPages', 'kbMethods', 'kbManuals', 'kbPremiums', 'homeBonus', 'premiumsSettings',
    'analytics', 'an', 'analyticsUi', 'anIncome', 'anWorks', 'anClients', 'anMoney', 'anReport'];
  const RELOAD_KEY = 'ng.mixedReload';

  function mismatch() {
    const missing = PARTS.filter((k) => !NG[k]);
    if (missing.length) return 'бракує частин: ' + missing.join(', ');
    const pageV = document.documentElement.getAttribute('data-ng-version');
    if (pageV !== NG.pwa.VERSION) return `сторінка — ${pageV || 'без номера версії'}, частини — ${NG.pwa.VERSION}`;
    return '';
  }

  /** Один раз перезавантажити сторінку; якщо щойно перезавантажували (або немає де це запам’ятати) — екран із кнопкою. */
  function recover(why) {
    console.warn('NewGen: сторінка зібрана з різних версій (' + why + ')');
    let reloaded = false;
    try {
      const last = Number(sessionStorage.getItem(RELOAD_KEY)) || 0;
      if (Date.now() - last > 60 * 1000) {
        const mark = String(Date.now());
        sessionStorage.setItem(RELOAD_KEY, mark);
        if (sessionStorage.getItem(RELOAD_KEY) === mark) { reloaded = true; location.reload(); }
      }
    } catch (e) { /* немає сховища — без автоматичного перезавантаження, щоб не піти по колу */ }
    if (reloaded) return;
    // Без NG.ui: частини саме цієї версії може не бути
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-primary';
    btn.textContent = 'Оновити сторінку';
    btn.addEventListener('click', () => location.reload());
    const card = document.createElement('div');
    card.className = 'gate-card';
    card.setAttribute('role', 'alert');
    const title = document.createElement('h1');
    title.className = 'gate-title';
    title.textContent = 'CRM оновилась не повністю';
    const text = document.createElement('p');
    text.className = 'gate-text';
    text.textContent = 'Частина сторінки — від попередньої версії. Онови сторінку. Якщо не допоможе — закрий CRM повністю й відкрий знову.';
    const actions = document.createElement('div');
    actions.className = 'gate-actions';
    actions.appendChild(btn);
    card.append(title, text, actions);
    const gate = document.createElement('div');
    gate.className = 'gate';
    gate.appendChild(card);
    if (root) root.replaceChildren(gate);
  }

  const why = mismatch();
  if (why) { recover(why); return; }

  /** Спільні дані — щойно відомо, хто увійшов (ТЗ 3.9: автоматичні дії — коли хтось відкриває CRM). */
  function startData() {
    if (dataOn) return;
    dataOn = true;
    ['clients', 'orders', 'tasks', 'notifications', 'settings', 'money', 'expenses', 'knowledge'].forEach((name) => NG.store.open(name).catch((e) => console.error(name, e)));
    NG.trash.init();
    NG.backup.start();
    NG.receipts.start();
    NG.alerts.start();
    NG.ratingAuto.start();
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
