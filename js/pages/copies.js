/* ==========================================================================
   js/pages/copies.js — Налаштування → «Копії» (ТЗ 25: «Зробити копію зараз»,
   «Відновити з копії»; 24.1–24.7) і кошик (24.6; рішення етапу 1 —
   кошик живе тут, як на макеті налаштувань: окремої вкладки немає).
   Логіка — js/backup/backup.js, restore.js, trash.js; тут лише вигляд.
   Етап 2, крок 1: у копіях і кошику — ще й задачі.
   Етап 3, крок 1: «Стартовий вміст» (ТЗ 25, зміна П9) — що вже завантажено
   й кнопка «Завантажити стартовий вміст» (js/price/start.js); у копії тепер
   і налаштування (прайс, націнки, поділ, каса, передоплата, дати нагадувань).
   Етап 4, крок 1: стартовий вміст етапу 4 — рейтинг і бонуси (зміна П9 від
   12.12.2026, файл «startovyi-vmist-etap-4.json»); кнопка виділена, поки
   бракує чогось із обох файлів.
   Етап 5, крок 1: стартовий вміст етапу 5 (файл «startovyi-vmist-etap-5.json»):
   шаблони повідомлень, цитати, правила співпраці, премії й довідка «Марта і
   ролі» — ще п’ять рядків (разом 12); кнопка виділена, поки бракує чогось
   із трьох файлів.
   Етап 5, крок 2а: поки в базі немає ціни чи поділу гугл-опитувальника під ключ —
   підказка завантажити файл етапу 3 ще раз (кнопка виділена).
   Етап 5, крок 3: у кошику — ще й записи Бази знань (зміна до ТЗ 24.6 від
   18.12.2026, Е5-30 — Б): «Сторінка Бази знань · …», «Методика · …»,
   «Методичка · …»; підказка під стартовим вмістом — цитати змінюються в
   «Цитатах».
   Етап 5, крок 4: у підказці стартового вмісту — «…премії — у «Преміях».»
   Оновлено: 19.12.2026 · Етап 5, крок 4
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const BK = () => NG.backup;
  const person = (p) => (NG.dict.people[p] || {}).name || '';
  const driveFolder = (id) => `https://drive.google.com/drive/folders/${encodeURIComponent(id)}`;

  function row(title, desc, control, key) {
    return h('div', { class: 'set-row', dataset: key ? { block: key } : null },
      h('div', { class: 'set-text' }, h('div', { class: 'set-title' }, title), desc ? h('div', { class: 'set-desc' }, desc) : null),
      h('div', { class: 'set-control' }, control));
  }

  // ---------- Щоденна копія ----------
  function copyBlock() {
    const b = BK().meta.backup || {};
    const st = BK().status();
    const here = BK().connectedHere();
    const lines = [];
    if (st === 'off') {
      lines.push(h('div', { class: 'copy-state' }, NG.icon('cloud', { size: 'sm' }), h('span', null, 'Google Диск ще не підключено — копії не робляться.')));
    } else {
      const last = b.lastAt ? `Остання копія: ${U.dateTimeShort(b.lastAt)}` + (b.lastBy ? ` · ${person(b.lastBy)}` : '') : 'Копій ще не було.';
      const today = st === 'done' ? 'Сьогодні збережено.' : st === 'running' ? 'Роблю копію…' : 'Сьогоднішньої копії ще немає.';
      lines.push(h('div', { class: 'copy-state is-' + st, dataset: { state: st } },
        NG.icon(st === 'running' ? 'loader' : st === 'done' ? 'check' : 'cloud', { size: 'sm', className: st === 'running' ? 'spin' : null }),
        h('span', null, h('strong', null, today), ' ', last)));
      lines.push(h('div', { class: 'copy-sub muted' },
        `Диск: ${b.account}` + (here ? ' · підключено на цьому пристрої' : ' · на цьому пристрої не підключено')));
    }
    if (BK().lastError) lines.push(h('div', { class: 'callout callout-error', role: 'alert' }, NG.icon('alert', { size: 'sm' }), h('span', null, BK().lastError.text)));

    const actions = [];
    if (st === 'off' || !here) {
      actions.push(NG.ui.button({ label: 'Підключити Google Диск', icon: 'cloud', variant: 'primary', size: 'sm', className: 'btn-connect', onClick: () => BK().ensureAccess() }));
    }
    if (here) actions.push(NG.ui.button({ label: st === 'running' ? 'Роблю копію…' : 'Зробити копію зараз', icon: 'cloud', variant: st === 'done' ? null : 'primary', size: 'sm', className: 'btn-copy-now', disabled: st === 'running', onClick: () => BK().copyNow() }));
    if (b.rootId) actions.push(h('a', { class: 'btn btn-sm', href: driveFolder(b.rootId), target: '_blank', rel: 'noopener noreferrer' }, NG.icon('external', { size: 'sm' }), h('span', null, 'Відкрити папку на Диску')));
    if (here) actions.push(NG.ui.button({ label: 'Відключити на цьому пристрої', size: 'sm', className: 'btn-quiet', onClick: disconnect }));

    return row('Щоденна копія на Google Диск',
      `Раз на день, коли відкриваєте CRM, вона зберігає копію на Диск бізнес-акаунта, у папку «${BK().ROOT_NAME}» → «${BK().FOLDER_NAME}»: Google Таблицю для перегляду й технічний файл для відновлення. Зберігаються останні ${BK().KEEP} копій.`,
      h('div', { class: 'copy-block' }, lines, h('div', { class: 'copy-actions' }, actions),
        h('p', { class: 'copy-hint muted' }, here
          ? 'Доступ до Диска діє близько години. Якщо він сплив, угорі з’явиться плашка «Зробити копію» — один клік.'
          : 'Копію робить пристрій, де підключено Диск бізнес-акаунта. Якщо за день копії не буде — обом прийде сповіщення.'),
        h('p', { class: 'copy-hint muted' }, 'Таблиця на Диску — лише для перегляду: зміни в ній у CRM не потрапляють.')), 'copy');
  }

  async function disconnect() {
    const ok = await NG.ui.confirm({
      title: 'Відключити Диск на цьому пристрої?',
      text: 'CRM забуде доступ до Google Диска тут. Копії, які вже є, лишаться на Диску; на інших пристроях нічого не зміниться.',
      confirmText: 'Відключити'
    });
    if (ok) BK().disconnectHere();
  }

  // ---------- Відновити з копії ----------
  function restoreBlock(state, redraw) {
    const s = BK().meta.sync || {};
    const parts = [];
    if (s.undoJsonId) {
      parts.push(h('div', { class: 'callout restore-last' }, NG.icon('history', { size: 'sm' }),
        h('span', { class: 'callout-text' }, (s.undo ? 'Останнє: скасовано відновлення' : `Останнє відновлення: з копії від ${U.dateTimeShort(s.fromAt)}`) +
          (s.resetAt ? ` · ${person(s.by)}, ${U.dateTimeShort(s.resetAt)}` : '') + '.'),
        h('span', { class: 'callout-actions' }, NG.ui.button({ label: 'Скасувати відновлення', icon: 'undo', size: 'sm', className: 'btn-undo-restore', onClick: () => NG.restore.undo() }))));
    }
    if (!state.list) {
      parts.push(h('div', { class: 'copy-actions' },
        NG.ui.button({ label: state.loading ? 'Шукаю копії…' : 'Показати копії', icon: 'history', size: 'sm', className: 'btn-show-copies', disabled: state.loading, onClick: () => loadList(state, redraw) })));
      if (state.error) parts.push(h('div', { class: 'callout callout-error' }, NG.icon('alert', { size: 'sm' }), h('span', null, state.error)));
    } else if (!state.list.length) {
      parts.push(h('p', { class: 'muted' }, 'Копій на Диску ще немає.'));
    } else {
      parts.push(h('div', { class: 'copy-list', role: 'list' }, state.list.map((c) => h('div', { class: 'copy-item', role: 'listitem', dataset: { id: c.id } },
        h('div', { class: 'copy-item-main' },
          h('div', { class: 'copy-item-title' }, h('span', { class: 'mono' }, U.dateTimeShort(c.madeAt)),
            c.by ? h('span', { class: 'muted' }, ' · ' + person(c.by)) : null,
            c.kind === 'before-restore' ? h('span', { class: 'tag tag-plain copy-kind' }, 'перед відновленням') : null),
          h('div', { class: 'copy-item-sub muted' }, `замовлень ${c.counts.orders} · клієнтів ${c.counts.clients}` + (c.counts.tasks != null ? ` · задач ${c.counts.tasks}` : '') + (c.counts.trash ? ` · у кошику ${c.counts.trash}` : ''))),
        h('div', { class: 'copy-item-actions' },
          c.sheetId ? h('a', { class: 'btn btn-sm btn-quiet', href: `https://docs.google.com/spreadsheets/d/${encodeURIComponent(c.sheetId)}`, target: '_blank', rel: 'noopener noreferrer', title: 'Відкрити таблицю' }, NG.icon('external', { size: 'sm' }), h('span', null, 'Таблиця')) : null,
          NG.ui.button({ label: 'Відновити', icon: 'undo', size: 'sm', className: 'btn-restore', disabled: NG.restore.busy, onClick: () => NG.restore.restore(c) }))))));
      parts.push(h('div', { class: 'copy-actions' }, NG.ui.button({ label: 'Оновити список', icon: 'refresh', size: 'sm', className: 'btn-quiet', onClick: () => loadList(state, redraw) })));
    }
    return row('Відновити з копії',
      'Обираєш копію — CRM покаже, скільки в ній замовлень, клієнтів і задач і скільки зараз, і попросить підтвердити. Перед відновленням поточний стан зберігається окремою копією, тож відновлення можна скасувати.',
      h('div', { class: 'copy-block' }, parts), 'restore');
  }

  async function loadList(state, redraw) {
    state.loading = true;
    state.error = null;
    redraw();
    try {
      if (!(await BK().ensureAccess())) return;
      state.list = await BK().listCopies();
    } catch (e) {
      if (!e.silent) state.error = e.message;
    } finally {
      state.loading = false;
      redraw();
    }
  }

  // ---------- Кошик ----------
  function trashBlock() {
    const items = NG.trash.items();
    const list = items.length
      ? h('div', { class: 'trash-list', role: 'list' }, items.map((it) => {
        const r = it.rec;
        if (it.kind === 'kb') {
          // Запис Бази знань (Е5-30 — Б): «Сторінка Бази знань · назва»
          return h('div', { class: 'trash-item', role: 'listitem', dataset: { kind: it.kind, id: r.id, kb: r.kind } },
            h('span', { class: 'trash-ico' }, NG.icon(r.kind === 'page' ? 'book' : r.kind === 'method' ? 'listChecks' : 'fileText', { size: 'sm' })),
            h('div', { class: 'trash-main' },
              h('div', { class: 'trash-title' }, NG.knowledge.kindLabel(r.kind) + ' · ' + r.title),
              h('div', { class: 'trash-sub muted' }, NG.trash.note(r))),
            NG.ui.button({ label: 'Відновити', icon: 'undo', size: 'sm', className: 'btn-untrash', onClick: () => NG.trash.restore('kb', r.id) }));
        }
        const title = it.kind === 'client' ? NG.clients.fullName(r) : it.kind === 'task' ? r.title : NG.orders.title(r);
        const what = it.kind === 'client'
          ? 'клієнт' + (it.orders.length ? ` · разом з ${it.orders.length} ${U.plural(it.orders.length, ['замовленням', 'замовленнями', 'замовленнями'])}` : '')
          : it.kind === 'task' ? 'задача' : 'замовлення';
        return h('div', { class: 'trash-item', role: 'listitem', dataset: { kind: it.kind, id: r.id } },
          h('span', { class: 'trash-ico' }, NG.icon(it.kind === 'client' ? 'users' : it.kind === 'task' ? 'tasks' : 'orders', { size: 'sm' })),
          h('div', { class: 'trash-main' },
            h('div', { class: 'trash-title' }, title),
            h('div', { class: 'trash-sub muted' }, what + ' · ' + NG.trash.note(r))),
          NG.ui.button({ label: 'Відновити', icon: 'undo', size: 'sm', className: 'btn-untrash', onClick: () => NG.trash.restore(it.kind, r.id) }));
      }))
      : h('p', { class: 'muted trash-empty' }, 'Кошик порожній.');
    return row('Кошик',
      `Видалені клієнти, замовлення, задачі й записи Бази знань лежать тут ${NG.trash.DAYS} днів, потім видаляються назавжди. Клієнт повертається разом зі своїми замовленнями.`,
      list, 'trash');
  }

  // ---------- Стартовий вміст (П9) ----------
  function startBlock() {
    const st = NG.startContent.status();
    const loaded = NG.store.loaded(NG.price.COL);
    const list = h('ul', { class: 'start-status', role: 'list' }, st.map((x) => h('li', { class: 'start-status-item' + (x.at ? ' is-on' : ''), dataset: { doc: x.id } },
      NG.icon(x.at ? 'check' : 'info', { size: 'sm' }),
      h('span', null, h('strong', null, x.title), ' — ', !loaded ? '…' : x.at ? `є з ${U.dateShort(U.kyivDay(x.at))}` + (x.by ? ` · ${person(x.by)}` : '') : 'ще немає'))));
    return row('Стартовий вміст',
      `Прайс, націнки, поділ доходу, каса й передоплата — з файлу «${NG.startContent.FILE}», рейтинг і бонуси — з файлу «${NG.startContent.FILE4}», шаблони повідомлень, цитати, правила співпраці, премії й довідка «Марта і ролі» — з файлу «${NG.startContent.FILE5}»; усі три — у папці NewGen-CRM → startovyi-vmist на комп’ютері (на сайті їх немає). CRM показує, що додасть, і додає лише те, чого ще немає; те, що вже є, не змінює.`,
      h('div', { class: 'copy-block' }, list,
        // Гугл-опитувальник під ключ (крок 2а): ціни чи поділу ще немає — файл етапу 3 ще раз
        loaded && NG.startContent.surveyMissing() ? h('p', { class: 'copy-hint start-survey-hint text-hot' }, `У «Прайсі» й «Поділі» ще немає гугл-опитувальника під ключ: завантаж файл «${NG.startContent.FILE}» ще раз.`) : null,
        h('div', { class: 'copy-actions' }, NG.ui.button({ label: 'Завантажити стартовий вміст', icon: 'fileUp', size: 'sm', variant: NG.startContent.complete() ? null : 'primary', className: 'btn-start-content', onClick: () => NG.startContent.run() })),
        h('p', { class: 'copy-hint muted' }, 'Ціни потім змінюються в Налаштуваннях → «Прайс», числа рейтингу й бонусів — у «Рейтингу», тексти шаблонів — у «Шаблонах», правила — у «Правилах», цитати — у «Цитатах», премії — у «Преміях».')), 'start');
  }

  /** Вміст вкладки (settings.js). Перемальовується сам — від змін копій, кошика й налаштувань. */
  function render() {
    const state = { list: null, loading: false, error: null };
    const box = h('div', { class: 'set-list copies' });
    const draw = () => NG.ui.mount(box, copyBlock(), restoreBlock(state, draw), trashBlock(), startBlock());
    draw();
    NG.google.loadGis().catch(() => {});
    const on = () => draw();
    document.addEventListener('ng:backup', on);
    const offs = NG.trash.COLLECTIONS.concat([NG.price.COL]).map((n) => NG.store.on(n, on));
    box._destroy = () => { document.removeEventListener('ng:backup', on); offs.forEach((f) => f()); };
    return box;
  }

  NG.copiesPage = { render };
})(window.NG);
