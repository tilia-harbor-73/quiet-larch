/* ==========================================================================
   js/pages/client-card.js — картка клієнта (#/clients/<id>): ТЗ 9.1–9.2,
   статуси 9.3, «Чому проблемний» 9.4 (поки без рейтингу — етап 4),
   курс і питання після 4 курсу 9.5, особистий клієнт Марка 1.9,
   історія змін 1.5; замовлення клієнта, «Оплачено разом», нове замовлення
   й «Повторити замовлення» (8.6, рішення П6) — з кроку 3.
   Крок 5: «Видалити» — у кошик разом із замовленнями (24.6, рішення П7);
   клієнт у кошику — плашка з «Відновити»; в історії — кошик і відновлення з копії.
   Етап 2, крок 1: блок «Задачі» — задачі, прив’язані до клієнта й до його
   замовлень, і «+ Задача» (рішення етапу 2, п. 9 — А).
   Етап 2, крок 3: дата переходу курсу — з Налаштувань → «Нагадування»
   (рішення Е2-12); в історії — день, коли CRM перевела курс.
   Етап 3, крок 5: чому проблемний — «затримки чи конфлікт» / «не оплатив
   попередню роботу» (для передоплати 16.9, рішення Е3-13): у вікні «Позначити»
   (необов’язково) і в блоці «Чому проблемний»; для особистих клієнтів Марка —
   ні (1.9).
   Етап 4, крок 1: блок «Рейтинг класності» (9.2, 10, 11.3 — js/pages/
   client-rating.js) замість заглушки; у «Чому проблемний» — події з журналу
   рейтингу (9.4); «проблемний», який поставила CRM (за рейтингом чи −40% за
   неоплату, js/rating/auto.js), — «CRM»; «Зняти «проблемний»» піднімає
   рейтинг до 30%, якщо був нижчим (9.4: запис у журналі рейтингу); біля
   статусів — рівень «золотий» / «надійний» (11.3); в історії — ручні події
   рейтингу та їх скасування (Е4-18).
   Етап 4, крок 2: блок «Бонуси й купони» (9.2, 11.4, 11.8 — js/pages/
   referral.js) під рейтингом; біля статусів — «амбасадор» (11.4); у «Звідки
   клієнт» — якщо рекомендацію не зараховано (11.6, правило 6; Е4-22).
   Етап 5, крок 2: кнопка «Шаблони» — вікно «Шаблони повідомлень» з шаблонами,
   де досить імені (1, 10, 17, 18 і свої; js/pages/templates-window.js); в
   особистих клієнтів Марка її немає (21.2).
   Оновлено: 17.12.2026 · Етап 5, крок 2
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const C = () => NG.clients;
  const UI = () => NG.clientsUi;

  /** День переходу курсу (рішення Е2-12): «1 вересня». */
  const rolloverDay = () => NG.reminders.mdLabel(NG.reminders.md('rollover'));
  /** День переходу в записі історії: з кроку 3 він записаний у самому записі (on), раніше — 1 вересня. */
  const onDay = (e) => (e.on ? NG.reminders.mdLabel(e.on) : '1 вересня');

  const HIST_TYPES = {
    create: () => 'створив картку',
    edit: () => 'змінив',
    'problem-set': (e) => 'позначив «проблемний»' + (e.kind ? ` (${kindLabel(e.kind)})` : ''),
    'problem-kind': () => 'обрав, чому «проблемний» (для передоплати, 16.9)',
    'problem-unset': () => 'зняв «проблемний»',
    'problem-auto': (e) => 'позначила «проблемний»' + (e.kind ? ` (${kindLabel(e.kind)})` : ''),
    'rating-add': (e) => `додав подію рейтингу: ${e.label || e.event} (${NG.rating.MINUS}${U.num(Math.abs(e.delta || 0))}%)`,
    'rating-cancel': (e) => `скасував подію рейтингу: ${e.label || e.event}`,
    'course-auto': (e) => `перевів на наступний курс · ${onDay(e)}, ${e.year}`,
    'course-skip': (e) => `не перевів: стояла галочка «Не переводити» · ${onDay(e)}, ${e.year}`,
    'course-ask': (e) => `після 4 курсу — питання: магістратура чи випустився · ${e.year}`,
    'course-answer': () => 'відповів на питання після 4 курсу',
    trash: () => 'видалив у кошик',
    untrash: () => 'відновив з кошика',
    restore: (e) => 'відновлено з копії' + (e.fromAt ? ` від ${U.dateTimeShort(e.fromAt)}` : '')
  };

  /** Клієнт у кошику (24.6): коли й хто видалив, скільки ще лежатиме, «Відновити». */
  function trashNote(c) {
    return h('div', { class: 'callout callout-trash' }, NG.icon('trash', { size: 'sm' }),
      h('span', { class: 'callout-text' }, 'Клієнт у кошику: ' + NG.trash.note(c) + '. Разом із ним — замовлення, видалені з ним.'),
      h('span', { class: 'callout-actions' }, NG.ui.button({ label: 'Відновити', icon: 'undo', size: 'sm', variant: 'primary', className: 'btn-untrash', onClick: () => NG.trash.restore('client', c.id) })));
  }

  function personLine(by, at) {
    const p = NG.dict.people[by];
    return h('span', { class: 'person-line' }, p ? NG.ui.avatar(by, { size: 'sm' }) : null, h('span', null, p ? p.name : 'CRM'), at ? h('span', { class: 'muted' }, '· ' + U.dateTimeShort(at)) : null);
  }

  function section(title, body, opts) {
    const o = opts || {};
    return h('section', { class: 'csec' + (o.className ? ' ' + o.className : '') },
      h('h2', { class: 'csec-title' }, title, o.note ? h('span', { class: 'csec-note' }, o.note) : null),
      body);
  }

  function kv(label, value, empty) {
    return h('div', { class: 'kv' }, h('div', { class: 'kv-k' }, label), h('div', { class: 'kv-v' + (value ? '' : ' muted') }, value || empty || '—'));
  }

  // ---------- «Проблемний» (9.4) ----------
  // Чому проблемний — для передоплати (16.9, рішення Е3-13): необов’язково, можна обрати й пізніше
  const KINDS = () => NG.payments.PREPAY_WHY;
  const kindLabel = (k) => (KINDS().find((x) => x.id === k) || {}).label || '';

  function askReason(o) {
    return new Promise((resolve) => {
      const ta = NG.form.textarea({ rows: 3, maxlength: 1000, 'data-autofocus': '' });
      const f = NG.form.field({ label: 'Причина', control: ta, required: true });
      const kind = o.kind ? NG.form.segmented({ value: '', options: KINDS(), label: 'Чому проблемний — для передоплати' }) : null;
      const fK = kind ? NG.form.field({ label: 'Для передоплати (16.9)', control: kind, hint: 'Від цього залежить розмір передоплати. Можна обрати й пізніше — у блоці «Чому проблемний».' }) : null;
      let result = null;
      const ok = NG.ui.button({
        label: o.confirm, variant: o.danger ? 'danger' : 'primary', onClick: () => {
          const r = ta.value.trim();
          if (!r) { f.setError('Напиши причину.'); return; }
          result = kind ? { reason: r, kind: kind.value || '' } : r;
          m.close();
        }
      });
      const m = NG.ui.modal({
        title: o.title, text: o.text, body: h('div', { class: 'form' }, f.el, fK ? fK.el : null),
        footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), ok],
        onClose: () => resolve(result)
      });
      ta.focus();
    });
  }

  async function setProblem(c) {
    const r = await askReason({
      title: 'Позначити «проблемний»?', confirm: 'Позначити', danger: true, kind: !c.personal,
      text: `${C().fullName(c)}. Позначку видно в картці й у списку; знімається вона лише вручну.`
    });
    if (!r) return;
    const reason = typeof r === 'string' ? r : r.reason;
    const kind = typeof r === 'string' ? '' : r.kind;
    const by = NG.session.state.person;
    const at = new Date().toISOString();
    NG.store.update('clients', c.id, { problem: Object.assign({ reason, by, at }, kind ? { kind } : {}) }, NG.store.entry('problem-set', null, Object.assign({ reason }, kind ? { kind } : {})));
  }

  /** Обрати чи змінити, чому проблемний (для передоплати, Е3-13). */
  function setKind(c, kind) {
    const from = (c.problem && c.problem.kind) || '';
    if (!c.problem || kind === from) return;
    NG.store.update('clients', c.id, { 'problem.kind': kind }, NG.store.entry('problem-kind', [{ f: 'problemKind', from, to: kind }]));
  }

  async function unsetProblem(c) {
    const reason = await askReason({
      title: 'Зняти «проблемний»?', confirm: 'Зняти',
      text: c.personal ? 'Причина потрапить в історію змін.'
        : `Причина потрапить в історію змін і в журнал рейтингу. Рейтинг клієнта підніметься до ${liftTo()}%, якщо був нижчим (9.4), тож CRM не поставить позначку знову.`
    });
    if (!reason) return;
    const fresh = NG.store.get('clients', c.id) || c;
    NG.store.update('clients', c.id, Object.assign({ problem: null }, NG.ratingUi.liftChanges(fresh, reason)), NG.store.entry('problem-unset', null, { reason }));
  }

  /** До скількох відсотків піднімається рейтинг, коли «проблемний» знімають вручну (межа рівня «звичайний»). */
  const liftTo = () => { const lv = NG.rating.ready() ? NG.rating.levels() : null; return lv && lv.normal != null ? U.num(lv.normal) : '30'; };

  function problemBlock(c) {
    const p = c.problem;
    const kind = c.personal ? null : NG.form.segmented({ value: p.kind || '', options: KINDS(), label: 'Чому проблемний — для передоплати', onChange: (v) => setKind(NG.store.get('clients', c.id) || c, v) });
    return h('section', { class: 'problem-block', id: 'problem' },
      h('div', { class: 'problem-head' }, NG.icon('alert', { size: 'sm' }), h('h2', { class: 'csec-title' }, 'Чому проблемний')),
      kv('Причина', p.reason),
      kv('Поставив', personLine(p.by, p.at)),
      kind ? (() => { const r = kv('Для передоплати', h('div', null, kind, h('div', { class: 'field-hint' }, p.kind ? 'Передоплату CRM рахує за таблицею 16.9.' : 'Обери — від цього залежить розмір передоплати (16.9).'))); r.classList.add('kv-stack'); return r; })() : null,
      c.personal ? null : (() => { const r = kv('Події з журналу рейтингу', NG.ratingUi.problemEvents(c)); r.classList.add('kv-stack'); return r; })(),
      h('div', { class: 'problem-actions' }, NG.ui.button({ label: 'Зняти «проблемний»', size: 'sm', onClick: () => unsetProblem(c) })));
  }

  // ---------- Блоки ----------
  function contacts(c) {
    const tg = C().telegramUrl(c.telegram);
    const phoneHref = c.phone ? 'tel:' + c.phone.replace(/[^\d+]/g, '') : null;
    return section('Контакти', h('div', { class: 'kv-list' },
      kv('Telegram', c.telegram ? (tg ? h('a', { href: tg, target: '_blank', rel: 'noopener noreferrer' }, c.telegram) : c.telegram) : null),
      kv('Телефон', c.phone ? h('a', { href: phoneHref }, c.phone) : null),
      kv('Корпоративна пошта', c.email ? h('a', { href: 'mailto:' + c.email }, c.email) : null)));
  }

  function study(c) {
    const Y = C().courseYearOf(c);
    return section('Навчання', h('div', { class: 'kv-list' },
      kv('Курс', c.course ? h('span', null, C().courseLabel(c.course),
        c.course !== 'grad' ? h('span', { class: 'muted' }, ` · ${Y}/${String(Y + 1).slice(2)}`) : null) : null, 'не вказано'),
      c.noPromote ? kv('«Не переводити»', `${rolloverDay()} курс не зміниться (галочка потім зніметься сама)`) : null,
      kv('Академічна група', c.group),
      kv('Спеціальність', c.specialty)));
  }

  function origin(c) {
    let who = null;
    if (c.broughtBy === 'marko' || c.broughtBy === 'nazik') who = h('span', { class: 'person-line' }, NG.ui.avatar(c.broughtBy, { size: 'sm' }), NG.dict.people[c.broughtBy].name);
    else if (c.broughtBy === 'client') {
      const r = c.referrerId ? NG.store.get('clients', c.referrerId) : null;
      who = h('span', null, 'Інший клієнт: ', r && !r.deletedAt ? h('a', { href: '#/clients/' + r.id }, C().fullName(r)) : h('span', { class: 'muted' }, 'не вказано'));
      // Рекомендацію не зараховано: «Хто порекомендував» заповнили, коли клієнт уже оплачував (11.6, правило 6; Е4-22)
      if (r && !r.deletedAt && NG.referral.ready() && !NG.rating.referral(c).ok) who = h('span', null, who, h('span', { class: 'field-hint ref-not-counted' }, NG.referral.NOT_COUNTED));
    } else if (c.broughtBy === 'self') who = 'Прийшов сам';
    return section('Звідки клієнт', h('div', { class: 'kv-list' },
      kv('Хто привів', who),
      kv('Особистий клієнт Марка', c.personal ? 'так — працює з Марком напряму; роботи виконує лише Марко' : 'ні')));
  }

  function orders(c, s) {
    const list = NG.orders.ofClient(c.id);
    const last = NG.orders.lastOrder(c.id);
    const now = Date.now();
    const paid = [s.paid.USD ? U.money(s.paid.USD, 'USD') : '', s.paid.UAH ? U.money(s.paid.UAH, 'UAH') : ''].filter(Boolean).join(' · ');
    return section('Замовлення', h('div', null,
      h('div', { class: 'kv-list kv-inline' },
        kv('Замовлень', String(s.count)),
        kv('Останнє звернення', U.dateShort(s.lastContact)),
        kv('Оплачено разом', paid || null, '—')),
      h('div', { class: 'client-orders-actions' },
        NG.ui.button({ label: 'Замовлення', icon: 'plus', size: 'sm', variant: 'primary', onClick: () => NG.orderForm.open(null, { clientId: c.id }) }),
        last ? NG.ui.button({ label: 'Повторити замовлення', icon: 'refresh', size: 'sm', title: 'Тип, рівень і пакет (у наукової — тип і дисципліна), хто виконує й хто привів — з останнього замовлення', onClick: () => NG.orderForm.open(null, NG.orders.repeatDraft(last)) }) : null),
      list.length
        ? h('div', { class: 'order-list order-list-client', role: 'list' }, list.map((o) => NG.ordersUi.row(o, { inClient: true, now })))
        : h('p', { class: 'muted client-orders-empty' }, 'Замовлень і запитів ще немає.')));
  }

  // ---------- Сторінка ----------
  function render(container, id) {
    let problemOpen = false; // блок «Чому проблемний» відкривається кліком на позначку (9.4)

    function draw() {
      const c = NG.store.get('clients', id);
      const back = h('a', { class: 'back-link', href: '#/clients' }, NG.icon('arrowLeft', { size: 'sm' }), 'Клієнти');
      if (c && c.deletedAt && !NG.trash.expired(c)) {
        NG.ui.mount(container, back, h('h1', { class: 'page-title client-title' }, C().fullName(c)), trashNote(c));
        return;
      }
      if (!c || c.deletedAt) {
        NG.ui.mount(container, back, NG.store.loaded('clients') && (NG.store.synced('clients') || c)
          ? h('div', { class: 'empty' }, h('div', { class: 'empty-title' }, 'Клієнта не знайдено'), h('p', { class: 'muted' }, 'Можливо, його видалили або посилання неправильне.'))
          : h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую…')));
        return;
      }
      document.title = C().fullName(c) + ' · NewGen';
      const s = C().stats(c);
      const lvl = NG.rating.ready() ? NG.rating.level(c) : '';
      const problemBtn = h('button', {
        type: 'button', class: 'chip-hot chip-sm chip-btn', 'aria-expanded': problemOpen ? 'true' : 'false', 'aria-controls': 'problem',
        title: 'Чому проблемний', onClick: () => { problemOpen = !problemOpen; draw(); }
      }, 'проблемний');

      const head = h('header', { class: 'client-head' },
        UI().clientAvatar(c, 'xl'),
        h('div', { class: 'client-head-main' },
          h('h1', { class: 'page-title client-title' }, C().fullName(c)),
          h('div', { class: 'client-head-sub' }, UI().subLine(c) || 'курс і група не вказані'),
          h('div', { class: 'client-head-tags' }, UI().statusLine(s, { problemButton: problemBtn }), NG.ratingUi.statusLevel(lvl), NG.referralUi.ambChip(c),
            c.personal ? h('span', { class: 'tag-personal' }, 'особистий клієнт Марка') : null,
            (c.tags || []).map((t) => h('span', { class: 'tag tag-plain' }, t)))),
        h('div', { class: 'client-head-actions' },
          // Шаблони повідомлень, де досить імені (1, 10, 17, 18 і свої); особистим клієнтам Марка — ні (21.2)
          !c.personal ? NG.ui.button({ label: 'Шаблони', icon: 'messageSquare', className: 'btn-tpl-open', onClick: () => NG.tplWindow.open({ client: NG.store.get('clients', id) }) }) : null,
          NG.ui.button({ label: 'Редагувати', icon: 'pencil', onClick: () => NG.clientForm.open(c) }),
          !c.problem ? NG.ui.button({ label: '«Проблемний»', icon: 'alert', className: 'btn-quiet', title: 'Позначити «проблемний»', onClick: () => setProblem(c) }) : null,
          NG.ui.button({ label: 'Видалити', icon: 'trash', className: 'btn-quiet btn-delete', title: 'Видалити в кошик разом із замовленнями', onClick: () => NG.trash.deleteClient(NG.store.get('clients', id)) })));

      const ask = c.promoteAsk ? h('div', { class: 'callout callout-ask' }, NG.icon('info'),
        h('span', { class: 'callout-text' }, `${rolloverDay()} клієнт закінчив 4 курс. Вступив у магістратуру чи випустився?`),
        h('span', { class: 'callout-actions' },
          NG.ui.button({ label: 'Вступив у магістратуру', size: 'sm', onClick: () => NG.rollover.answer(c.id, 'm1') }),
          NG.ui.button({ label: 'Випустився', size: 'sm', onClick: () => NG.rollover.answer(c.id, 'grad') }))) : null;

      const created = c.history && c.history.find((e) => e.type === 'create');
      NG.ui.mount(container,
        back, head, ask,
        c.problem && problemOpen ? problemBlock(c) : null,
        h('div', { class: 'client-grid' },
          h('div', { class: 'client-col-main' },
            orders(c, s),
            NG.tasksUi.linkedBlock('client', c.id, { clientId: c.id }),
            section('Історія змін', NG.history.block(c, { fields: Object.assign({}, NG.clientForm.HIST_FIELDS, { problemKind: { label: 'Чому проблемний (для передоплати)', fmt: (v) => kindLabel(v) || '—' } }), types: HIST_TYPES }), { className: 'csec-history' })),
          h('div', { class: 'client-col-side' },
            contacts(c), study(c), origin(c),
            section('Попередній досвід', h('p', { class: 'prewrap' + (c.experience ? '' : ' muted') }, c.experience || '—')),
            NG.ratingUi.block(c),
            NG.referralUi.block(c),
            created ? h('div', { class: 'client-created' }, 'Картку створив ', personLine(created.by, created.at)) : null)));
    }

    draw();
    const off = NG.store.on('clients', draw);
    const offO = NG.store.on('orders', draw);
    const offT = NG.store.on('tasks', draw);
    const offS = NG.store.on('settings', draw);
    return () => { off(); offO(); offT(); offS(); };
  }

  NG.clientCard = { render };
})(window.NG);
