/* ==========================================================================
   js/pwa.js — CRM як застосунок на телефоні й комп’ютері (ТЗ 1.8):
   • реєструє «помічника у фоні» (sw.js): копія файлів сайту → швидкий
     запуск і робота без інтернету;
   • плашка «Є нова версія · Оновити»; якщо не натиснути — нова версія
     вмикається сама при наступному запуску; після оновлення — «Що нового»;
   • попередження, якщо нову версію завантажено на GitHub не повністю;
   • рядок «Версія … · Перевірити оновлення» в меню профілю.
   З file:// помічник не реєструється. Підхід — як в особистій CRM.
   Крок 6: номер версії звіряється з номером сторінки (js/app.js, К6-2).
   Оновлено: 08.12.2026 · Етап 3, крок 5 (версія 2026.12.08-2 — правка)
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  // Номер версії — РРРР.ММ.ДД-N. Міняти при КОЖНІЙ доставці коду (і додавати запис у CHANGES),
  // потім запустити instrumenty/make-sw.js — він переносить номер у sw.js і рахує контрольні суми файлів.
  const VERSION = '2026.12.08-2';
  const CHANGES = [
    { v: '2026.12.08-2', items: ['Виправлено: нове замовлення не записувалося в базу, коли CRM сама ділила гроші (з версії від 7 грудня) — вікно не закривалося, а кожне «Створити замовлення» додавало на екран ще одну копію, якої в базі не було. Тепер один клік — одне замовлення; зміни в замовленні теж записуються.', 'Якщо база колись не прийме запис чи зміни, CRM нічого не покаже на екрані «наперед», а одразу скаже, що нічого не записано.'] },
    { v: '2026.12.08-1', items: ['Розділ «Фінанси»: гаманці Марка, Назіка й каси — гривні й долари окремо; у кожному видно, чиї це гроші: свої, партнера, для каси, не розподілено.', '«Хто кому винен» — балансом, з кнопкою «Передав»; «Записати передачу» й «Стартові залишки» (один раз: готівка, каса, резерв, чорний день і борги між собою).', 'Оплата: хто взяв гроші (від клієнтів «Марти» — Назік, від особистих — Марко); оплата гривнями за курсом НБУ на день оплати — CRM сама підтягує курс і рахує суму в гривнях, у замовленні — обидві суми й курс.', 'Поки замовлення чи частина не оплачені повністю, гроші — «не розподілено»; після повної оплати CRM ділить те, що реально прийшло, за поділом замовлення.', 'Передоплата від проблемних клієнтів — CRM рахує її сама (обери в картці клієнта, чому він проблемний); повернення клієнту — через скасування або помилку виконавця (з каси); скасування після початку роботи — оплата за зроблені частини.', 'У щоденній копії — вкладка «Фінанси».'] },
    { v: '2026.12.07-4', items: ['Поділ доходу: CRM сама ділить «До сплати» між Марком, Назіком і касою — за тим, хто привів і хто виконує, чи замовлення повторне, чи клієнт прийшов сам або за рекомендацією; у повних пакетах — теорію й емпіріку окремо. Під поділом видно, як CRM поділила.', 'Add-ons — 75% тому, хто зробив, 25% іншому; правки керівника — тому, хто правив; респонденти — 50/50. Наукові — за пропорціями терміновості з касою 10% чи 15%; знижка на наукову — з каси. Особисті клієнти Марка — усе 90/10.', '«Виконують удвох або роботу передали посеред виконання»: хто виконує теорію, а хто емпіріку, — кожна частина ділиться зі своїм виконавцем.', 'Поділ можна змінити вручну — з поясненням «чому інший»; партнер отримає сповіщення.', 'Налаштування → «Поділ»: відсотки поділу з історією змін.'] },
    { v: '2026.12.07-3', items: ['Курсові й дипломи: CRM сама рахує ціну — з націнками за запис і строк, вгору до $5; у повних пакетах бакалаврської й магістерської — теорія (2/3) й емпірика (1/3) окремо. Під ціною видно, як її порахувано.', 'Add-ons — за прайсом, презентація дорожчає разом із роботою; наукові — ціна й презентація з прайсу за терміновістю; особисті клієнти Марка — без націнок.', 'Варіанти строку з цінами — у формі (клік обирає строк) і в картці нового чи погодженого замовлення.', 'Ціну можна вписати вручну — з поясненням «чому інша»; партнер отримає сповіщення, і в новому замовленні теж.', 'Перед терміновим замовленням CRM показує, скільки робіт уже треба здати в ці 2 тижні, — «Беремо» чи «Відмовитися».', '«Змінити строк» у картці посеред роботи: зроблене — за попереднім строком, решта — за новим; нова ціна з поясненням і сповіщенням партнерові.'] },
    { v: '2026.12.07-2', items: ['Головна → «Сезон запису»: у кожному рядку видно здачу з роком, а якщо здача вже в наступному навчальному році — мітка «наступний навч. рік» і дати зміни ціни з роком.'] },
    { v: '2026.12.07-1', items: ['Курсові й дипломи: CRM сама визначає період запису (ранній, запізнілий, пізній, екстрений, дуже екстрений) за датою запису, датою теми й методички та «Здача до» — у формі й у картці замовлення.', 'Ранній тариф: поки теми й методички немає — «Ранній тариф — якщо тема й методичка надійдуть до …»; сповіщення обом за 3 дні до кінця строку і коли ранній тариф перестав діяти.', 'У «Строку» — лише доступні варіанти з націнкою; дедлайн CRM ставить за обраним строком (можна змінити). Повний пакет після кінця дуже екстреного періоду теорії не оформлюється — CRM пропонує empirica only.', 'Головна: блок «Сезон запису»; у «Чекаємо від клієнтів» — тема й методичка для раннього тарифу. Календар: дати сезону.', 'Налаштування → «Націнки»: періоди запису, відсотки, строки — з історією змін.'] },
    { v: '2026.12.06-1', items: ['Розділ «Прайс»: ціни курсових і дипломів, add-ons, наукових робіт і презентацій, націнки за запис і строк, поділ доходу й історія змін цін.', 'Налаштування → «Прайс»: нова ціна діє для замовлень із датою запису від дня зміни, старі замовлення лишаються за старими цінами.', 'Налаштування → Копії → «Завантажити стартовий вміст»: прайс, націнки, поділ, каса й передоплата потрапляють у CRM із файлу на комп’ютері — CRM показує, що додасть, і просить підтвердити.', 'У «Вигляді» — кольори сезону запису; у щоденній копії тепер і налаштування.'] },
    { v: '2026.12.05-5', items: ['Головна: привітання з підсумком дня, цифри дня (в роботі, дедлайни за 7 днів, чекаємо від клієнтів, не оплачено — зі списком), тиждень, задачі на сьогодні й «Чекаємо від клієнтів». CRM тепер відкривається на Головній.', '«Налаштувати Головну»: вмикай і вимикай блоки, перетягуй їх у зручному порядку, згортай стрілкою біля назви — у кожного своя Головна, однаково на комп’ютері й телефоні.'] },
    { v: '2026.12.05-4', items: ['Розділ «Календар»: дедлайни замовлень і їхніх частин, етапи з дедлайнами, задачі з датами — у місячному й тижневому вигляді; фільтр «Мої», «Спільні» і задачі партнера.', 'Щорічні нагадування (Налаштування → «Нагадування», дати можна змінити): у свій день CRM ставить вам обом задачу зі списком — «Кому скоро курсова» або хто питав і ще не записався — і надсилає сповіщення.', 'Перехід клієнтів на наступний курс — у день із Налаштувань (за замовчуванням 1 вересня).', 'У вікні «Відкласти задачу?» прибрано застарілу підказку.'] },
    { v: '2026.12.05-3', items: ['Сповіщення «Оплата прострочена» приходить і тоді, коли оплачено лише частково.'] },
    { v: '2026.12.05-2', items: ['У картці курсової чи диплома — блок «Чекаємо від клієнта»: що чекаємо (таблицю з результатами, план-графік), з якого дня, до якої дати й кнопка «Отримано». Таблиця пов’язана з етапом «чекаємо таблицю від клієнта».', 'Сповіщення за часом — обом: до дедлайну замовлення чи частини лишилося 48 годин, клієнт затримує матеріали, оплата прострочена (2 дні від здачі).', 'Нагадування в день «повернутися до» відкладеної задачі — тому, кому задача.', 'У дзвіночку спільні сповіщення позначені «спільне»; CRM перевіряє дати щоразу, коли її відкривають.'] },
    { v: '2026.12.05-1', items: ['Розділ «Задачі»: задача собі, партнерові або обом — з дедлайном, пріоритетом, тегом і прив’язкою до замовлення чи клієнта.', 'Статуси задачі, чек-лист (у спільній задачі пункти закріплюються за кожним), коментарі, історія змін.', '«Нове» — задачі від партнера, поки їх не відкриєш; сповіщення, коли партнер поставив або змінив твою задачу.', '«Показати задачі партнера», «Поставлені мною» й архів із фільтрами; у меню біля «Задач» — скільки на сьогодні.', 'Задачі в картці замовлення й клієнта; задачі — у щоденній копії та в кошику.'] },
    { v: '2026.11.28-2', items: ['Телефон: у списку замовлень позначки «горить» ідуть окремим рядком — ім’я клієнта більше не стискається; довгий статус переноситься.', 'Телефон: у «Клієнтах» пошук і «Фільтри» — в одному рядку, сортування — на всю ширину.', 'iPhone, повернутий горизонтально: нічого не ховається під «острівцем» і заокругленими краями; меню внизу й «+» компактніші.', 'На телефоні кнопки й посилання зручніші для пальця; одночасно — не більше двох коротких повідомлень.', 'Після оновлення CRM сама перевіряє, що вся сторінка — нової версії, і за потреби перезавантажує її.'] },
    { v: '2026.11.28-1', items: ['Щоденна копія на Google Диск бізнес-акаунта: Google Таблиця для перегляду й технічний файл; 30 останніх копій, «Зробити копію зараз» (Налаштування → Копії).', '«Відновити з копії»: CRM покаже, скільки замовлень і клієнтів у копії й зараз; перед відновленням зберігає поточний стан, тож відновлення можна скасувати.', 'Кошик: «Видалити» в картці клієнта (разом із замовленнями) і замовлення; 30 днів можна повернути одним кліком.', 'Сповіщення, якщо щоденна копія не зробилася.'] },
    { v: '2026.11.05-4', items: ['Курсові й дипломи: рівень, пакет, тема, методики, керівник, «Здача до» (CRM пропонує сама), строк і add-ons з позначкою «входить у пакет».', 'Етапи за пакетом: дедлайни й «виконано» одним кліком; лічильник респондентів із потрібним темпом.', 'Повні пакети бакалаврської й магістерської — дві частини: теорія й емпірика, кожна зі своїм дедлайном, ціною й оплатою.', 'Наукові роботи: тип, терміновість (позначка «терміново»), дисципліна, викладач, обсяг, вимоги, що на виході.'] },
    { v: '2026.11.05-3', items: ['Підказка в оплаті: якщо оплачено не стільки, скільки «До сплати», CRM попереджає — і у вікні оплати, і в картці замовлення.'] },
    { v: '2026.11.05-2', items: ['Картка замовлення й рядки замовлень у вузькому вікні браузера: колонки стають одна під одною, нічого не налазить і не ховається.'] },
    { v: '2026.11.05-1', items: ['Розділ «Замовлення»: поточні, «Не відбулись» і архів; нове замовлення, картка, статуси, оплати.', '«Горить»: дедлайн у найближчі 48 годин, прострочене, не оплачено.', 'Сповіщення партнерові, коли ціну чи поділ змінили вручну.', 'У картці клієнта — його замовлення, «Оплачено разом» і «Повторити замовлення»; Ctrl K шукає й замовлення.'] },
    { v: '2026.10.30-1', items: ['Розділ «Клієнти»: картка клієнта, статуси, «проблемний», пошук і фільтри, «Кому скоро курсова».', 'Ctrl K шукає клієнтів.', 'Історія змін у картці: хто, що і коли змінив.'] },
    { v: '2026.10.29-1', items: ['Перша версія: вхід через Google, оформлення, меню, налаштування вигляду.'] }
  ];

  const { h } = NG.ui;
  const ls = NG.utils.ls;
  const startHref = location.href;

  let reg = null;
  let hadController = false;
  let initiated = false;
  let waitingVersion = null;
  let lastCheck = null;     // { at, result }
  let checking = null;
  let barEl = null;
  let warned = false;

  const isFile = () => location.protocol === 'file:';
  const hasUpdate = () => !!(reg && reg.waiting && navigator.serviceWorker.controller);
  function changed() { document.dispatchEvent(new CustomEvent('ng:pwa')); }

  /** '2026.10.29-1' → '29 жовтня 2026' */
  function versionLabel(v) {
    const m = /^(\d{4})\.(\d{2})\.(\d{2})(?:-(\d+))?$/.exec(v || '');
    if (!m) return v || '';
    const s = NG.utils.dateLong(`${m[1]}-${m[2]}-${m[3]}`);
    return m[4] && m[4] !== '1' ? `${s}, № ${m[4]}` : s;
  }

  function ask(worker, type) {
    return new Promise((resolve) => {
      if (!worker) { resolve(null); return; }
      const ch = new MessageChannel();
      const t = setTimeout(() => resolve(null), 3000);
      ch.port1.onmessage = (e) => { clearTimeout(t); resolve(e.data || null); };
      try { worker.postMessage({ type }, [ch.port2]); } catch (e) { clearTimeout(t); resolve(null); }
    });
  }

  // ---------- Плашка внизу екрана ----------
  function closeBar() { if (barEl) barEl.remove(); barEl = null; }
  function bar(o) {
    closeBar();
    barEl = h('div', { class: 'pwa-bar', role: 'status', 'aria-live': 'polite' },
      h('span', { class: 'pwa-bar-icon' }, NG.icon(o.icon || 'refresh')),
      h('div', { class: 'pwa-bar-text' },
        h('div', { class: 'pwa-bar-title' }, o.title),
        o.text ? h('div', { class: 'pwa-bar-sub' }, o.text) : null,
        o.list ? h('ul', { class: 'pwa-bar-list' }, o.list.map((t) => h('li', null, t))) : null),
      o.action ? h('button', { type: 'button', class: 'btn btn-primary btn-sm', onClick: o.action.onClick }, o.action.label) : null,
      o.busy ? null : h('button', { type: 'button', class: 'toast-close', 'aria-label': 'Закрити', onClick: closeBar }, NG.icon('x', { size: 'sm' })));
    document.body.appendChild(barEl);
    if (o.duration) setTimeout(() => { if (barEl && barEl.dataset.id === o.id) closeBar(); }, o.duration);
    barEl.dataset.id = o.id || '';
  }

  function restart() {
    if (startHref !== location.href) { try { history.replaceState(null, '', startHref); } catch (e) { /* не критично */ } }
    location.reload();
  }

  function applyUpdate() {
    if (!hasUpdate()) { location.reload(); return; }
    initiated = true;
    ls.set('pwa.from', VERSION);
    bar({ title: 'Оновлюю…', busy: true });
    reg.waiting.postMessage({ type: 'skipWaiting' });
    setTimeout(restart, 5000);
  }

  async function onWaiting() {
    if (!hasUpdate()) return;
    const info = await ask(reg.waiting, 'version');
    waitingVersion = (info && info.version) || null;
    ls.set('pwa.fail', null);
    changed();
    bar({
      id: 'update', title: 'Є нова версія CRM',
      text: (waitingVersion ? 'Від ' + versionLabel(waitingVersion) + '. ' : '') + 'Якщо не оновити зараз — увімкнеться при наступному запуску.',
      action: { label: 'Оновити', onClick: applyUpdate }
    });
  }

  function settle(worker) {
    return new Promise((resolve) => {
      const done = () => ['installed', 'activating', 'activated', 'redundant'].includes(worker.state);
      if (done()) { resolve(worker.state); return; }
      const on = () => { if (done()) { worker.removeEventListener('statechange', on); resolve(worker.state); } };
      worker.addEventListener('statechange', on);
    });
  }

  function watch(worker) {
    if (!worker) return;
    settle(worker).then((state) => { if (state === 'installed') onWaiting(); else changed(); });
  }

  // Нову версію на GitHub завантажено не повністю: працює попередня, попереджаємо
  function onFailed(d) {
    if (d.offline) return;
    const prev = ls.get('pwa.fail', null);
    const fail = { version: d.version, problems: (d.problems || []).slice(0, 20), first: prev && prev.version === d.version ? prev.first : Date.now() };
    ls.set('pwa.fail', fail);
    changed();
    // Перші хвилини після завантаження GitHub ще публікує файли — попереджаємо, лише якщо проблема тримається
    if (!warned && Date.now() - fail.first > 5 * 60 * 1000) {
      warned = true;
      const names = fail.problems.slice(0, 3).map((p) => p.path).join(', ');
      NG.ui.toast(`Нову версію CRM на GitHub завантажено не повністю (${names}${fail.problems.length > 3 ? ' та інші' : ''}), тож поки працює попередня. Завантаж на GitHub увесь вміст папки sait.`, { type: 'error', duration: 15000 });
    }
  }

  function check() {
    if (!reg) return Promise.resolve(null);
    if (checking) return checking;
    checking = (async () => {
      changed();
      let result;
      try {
        if (navigator.onLine === false) result = 'offline';
        else {
          if (!reg.active && !reg.waiting && !reg.installing) await doRegister(); else await reg.update();
          if (reg.installing) await settle(reg.installing);
          if (hasUpdate()) { await onWaiting(); result = 'ready'; }
          else result = ls.get('pwa.fail', null) ? 'broken' : 'latest';
        }
      } catch (e) {
        result = navigator.onLine === false ? 'offline' : 'error';
      }
      lastCheck = { at: Date.now(), result };
      checking = null;
      changed();
      return result;
    })();
    return checking;
  }

  /** Рядок для меню профілю: версія і «Перевірити оновлення». */
  function versionLine() {
    const text = h('span', { class: 'version-text' });
    const btn = h('button', { type: 'button', class: 'link-btn', onClick: () => check() }, 'Перевірити оновлення');
    const line = h('div', { class: 'version-line' }, text, reg ? btn : null);
    function draw() {
      if (line.dataset.shown && !line.isConnected) { document.removeEventListener('ng:pwa', draw); return; } // меню закрили
      let s = 'Версія від ' + versionLabel(VERSION);
      if (checking) s += ' · перевіряю…';
      else if (hasUpdate()) s += ' · є нова';
      else if (lastCheck) {
        s += {
          latest: ' · це остання', offline: ' · немає інтернету', error: ' · не вдалося перевірити',
          ready: ' · є нова', broken: ' · нова завантажена не повністю'
        }[lastCheck.result] || '';
      }
      text.textContent = s;
      text.title = VERSION;
      btn.disabled = !!checking;
    }
    draw();
    document.addEventListener('ng:pwa', draw);
    requestAnimationFrame(() => { line.dataset.shown = '1'; });
    return line;
  }

  function whatsNew() {
    const seen = ls.get('pwa.seen', null);
    if (seen === VERSION) return;
    const from = ls.get('pwa.from', null) || seen;
    ls.set('pwa.seen', VERSION);
    ls.set('pwa.from', null);
    if (!from) return; // новий пристрій — показувати нічого
    const list = [];
    for (const c of CHANGES) { if (c.v === from) break; list.push(...c.items); }
    if (!list.length) return;
    bar({ id: 'news', icon: 'check', title: 'CRM оновлено', text: 'Версія від ' + versionLabel(VERSION) + '. Що нового:', list: list.slice(0, 6), action: { label: 'Добре', onClick: closeBar }, duration: 30000 });
  }

  async function doRegister() {
    const r = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    if (r !== reg) {
      reg = r;
      if (r.installing) watch(r.installing);
      r.addEventListener('updatefound', () => watch(r.installing));
    }
    return r;
  }

  async function register() {
    if (isFile() || !('serviceWorker' in navigator) || !window.isSecureContext || !window.caches) return;
    const sws = navigator.serviceWorker;
    hadController = !!sws.controller;
    sws.addEventListener('controllerchange', () => {
      if (!hadController) { hadController = true; return; } // перше встановлення
      if (initiated) { restart(); return; }
      bar({ id: 'other', title: 'CRM оновлено в іншій вкладці', action: { label: 'Перезавантажити', onClick: () => location.reload() } });
    });
    sws.addEventListener('message', (e) => {
      const d = e.data || {};
      if (d.type === 'ng-sw-failed') onFailed(d);
      else if (d.type === 'ng-sw-installed') { ls.set('pwa.fail', null); changed(); }
    });
    try { await doRegister(); } catch (e) { console.warn('sw.js не зареєстровано:', e); return; }
    if (hasUpdate()) {
      // Нова версія чекала з минулого разу — вмикаємо одразу при запуску
      initiated = true;
      ls.set('pwa.from', VERSION);
      reg.waiting.postMessage({ type: 'skipWaiting' });
      setTimeout(restart, 5000);
      return;
    }
    changed();
    setTimeout(check, 4000);
    setInterval(() => { if (document.visibilityState === 'visible') check(); }, 30 * 60 * 1000);
    let lastAuto = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && Date.now() - lastAuto > 60 * 1000) { lastAuto = Date.now(); check(); }
    });
  }

  function init() {
    register().catch((e) => console.warn(e));
    setTimeout(whatsNew, 800);
  }

  NG.pwa = { VERSION, init, check, applyUpdate, versionLine, versionLabel };
})(window.NG);
