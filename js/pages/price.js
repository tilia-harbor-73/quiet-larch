/* ==========================================================================
   js/pages/price.js — розділ «Прайс» (ТЗ 1.10, 12, 13, 14; план етапу 3,
   крок 1): перегляд прайсу, націнок за запис і строк, поділу доходу й
   історії змін цін. Змінюються ціни в Налаштуваннях → «Прайс»
   (js/pages/settings-price.js), націнки — у Налаштуваннях → «Націнки»
   (з кроку 2, js/pages/settings-markups.js), поділ — у Налаштуваннях → «Поділ»
   (з кроку 4, js/pages/settings-split.js).
   Тут же — таблиці, які показує й вікно «Завантажити стартовий вміст»
   (NG.priceUi.preview — значення з файлу, ще до запису в базу).
   Усі числа — з бази (стартовий вміст, js/price/start.js), у коді їх немає.
   Етап 3, крок 1 (новий файл). Крок 2: посилання на Налаштування → «Націнки».
   Крок 4: посилання на Налаштування → «Поділ»; у правилах поділу — повторне
   (26.6), спільне виконання й передача (14.6), знижки на наукові з каси, 0,01 (26.1).
   Етап 5, крок 2а: після «Наукові роботи, грн» — секція «Гугл-опитувальник під
   ключ, грн» (ціна й примітка, що знижки, купони, бонуси, рейтинг і націнки не
   діють); у «Поділі доходу» — підзаголовок «Гугл-опитувальник під ключ» і
   правило поділу; у перегляді файлу стартового вмісту — і ця ціна.
   Оновлено: 17.12.2026 · Етап 5, крок 2а
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const P = () => NG.price;
  const W = () => NG.work;
  const name = (p) => (NG.dict.people[p] || {}).name || '';
  const n = (v) => (v == null ? '—' : U.num(v));
  const pct = (v) => U.num(v) + '%';

  // ---------- Таблиця ----------
  /** head — підписи стовпців (рядки або вузли), rows — масиви клітинок; перша клітинка — заголовок рядка. */
  function table(head, rows, cls) {
    return h('div', { class: 'ptable-wrap' },
      h('table', { class: 'ptable' + (cls ? ' ' + cls : '') },
        h('thead', null, h('tr', null, head.map((x, i) => h('th', { scope: 'col', class: i ? 'num' : null }, x)))),
        h('tbody', null, rows.map((r) => h('tr', r.attrs || null, (r.cells || r).map((c, i) => (i ? h('td', { class: 'num' }, c) : h('th', { scope: 'row' }, c))))))));
  }
  const sec = (title, sub, ...body) => h('section', { class: 'price-sec' }, h('h2', { class: 'price-h' }, title), sub ? h('p', { class: 'price-sub muted' }, sub) : null, ...body);
  const note = (text) => h('p', { class: 'price-note muted' }, text);
  const rules = (items) => h('ul', { class: 'price-rules' }, items.filter(Boolean).map((x) => h('li', null, x)));
  const dot = (pid) => h('span', { class: 'season-dot season-' + pid, 'aria-hidden': 'true' });

  // ---------- Курсові й дипломи (12.2–12.4а) ----------
  function coursesTable(base) {
    return table(['Рівень'].concat(W().PACKAGES.map((p) => p.label)),
      W().LEVELS.map((l) => ({ attrs: { dataset: { level: l.id } }, cells: [l.label].concat(W().PACKAGES.map((p) => n(P().get(base, `course.${l.id}.${p.id}`)))) })), 'ptable-courses');
  }
  /** Що входить у пакети: текст 12.4 (з файлу стартового вмісту) і add-ons, що вже входять (12.4а). */
  function includesBlock(texts) {
    const pk = (texts && texts.packages) || [];
    const inc = [
      ['2 курс all-inclusive', 'c2'], ['3 курс all-inclusive', 'c3'], ['бакалаврська й магістерська all-inclusive', 'bachelor']
    ].map(([label, lv]) => [label, W().included(lv, 'all').map((id) => {
      const nt = W().includedNote(lv, id);
      return W().label(W().ADDONS, id) + (nt ? ` (${nt})` : '');
    }).join(', ')]);
    inc.push(['standart, theory only, empirica only', 'нічого']);
    return h('details', { class: 'price-details' },
      h('summary', null, 'Що входить у пакети'),
      pk.length ? h('div', { class: 'price-packages' }, pk.map((p) => h('div', { class: 'pkg-item' },
        h('p', null, h('strong', null, p.title), ' — ' + p.text),
        p.items.length ? h('ul', null, p.items.map((it) => h('li', null, h('strong', null, it.head + ':'), ' ' + it.text))) : null))) : null,
      h('div', { class: 'pkg-included' },
        h('div', { class: 'pkg-included-h' }, 'Add-ons, які вже входять у пакет (у замовленні — з позначкою «входить у пакет», окремо не продаються; презентація не входить у жоден пакет):'),
        table(['Пакет', 'Уже входить'], inc, 'ptable-text')));
  }

  // ---------- Add-ons (12.5, 12.5а) ----------
  function addonsTable(base) {
    return table(['Add-on', 'Ціна, USD'], P().ADDONS.map((a) => ({
      attrs: { dataset: { addon: a.id } },
      cells: [a.label, a.id === 'presentation' ? h('span', null, n(P().get(base, 'addons.presentation')), h('small', { class: 'muted' }, ' з націнками — більше')) : n(P().get(base, 'addons.' + a.id))]
    })), 'ptable-addons');
  }
  const presentationRule = (base) => `Презентація до курсової чи диплома дорожчає в тій самій пропорції, що й робота: ${n(P().get(base, 'addons.presentation'))} USD × (ціна пакета з націнками до округлення ÷ ціна пакета з прайсу), округлення вгору до цілого долара. Без націнок (зокрема для особистих клієнтів Марка) — ${n(P().get(base, 'addons.presentation'))} USD. Ділиться як add-on.`;

  // ---------- Наукові (12.6–12.8) ----------
  function scienceTables(base, split) {
    const sp = (split || {}).science;
    // Без поділу (вікно стартового вмісту, розділ «Прайс» ще без поділу) — лише ціни
    if (!sp) {
      return [table(['Терміновість', 'Ціна', 'Презентація'], P().URGENCY.map((u) => ({
        attrs: { dataset: { urgency: u.id } }, cells: [`${u.label} (${u.note})`, n(P().get(base, 'science.' + u.id)), n(P().get(base, 'sciencePresentation.' + u.id))]
      })), 'ptable-science')];
    }
    const kasa1 = sp ? sp.kasaNazikMarko : null;
    const kasa2 = sp ? sp.kasaRepeat : null;
    const first = table(['Терміновість', 'Ціна', `У касу (${kasa1 == null ? '—' : pct(kasa1)})`, 'Марко / Назік', 'Презентація'],
      P().URGENCY.map((u) => {
        const price = P().get(base, 'science.' + u.id);
        const s = sp ? P().scienceMarko(price, u.id, false, split) : null;
        return { attrs: { dataset: { urgency: u.id } }, cells: [`${u.label} (${u.note})`, n(price), s ? n(s.kasa) : '—', s ? `${n(s.marko)} / ${n(s.nazik)}` : '—', n(P().get(base, 'sciencePresentation.' + u.id))] };
      }), 'ptable-science');
    const repeat = table(['Терміновість', 'Ціна', 'Марко / Назік / каса'],
      P().URGENCY.map((u) => {
        const price = P().get(base, 'science.' + u.id);
        const s = sp ? P().scienceMarko(price, u.id, true, split) : null;
        return { attrs: { dataset: { urgency: u.id } }, cells: [u.label, n(price), s ? `${n(s.marko)} / ${n(s.nazik)} / ${n(s.kasa)}` : '—'] };
      }), 'ptable-science-repeat');
    const ratio = sp ? P().URGENCY.map((u) => `${u.label} ${sp.ratio[u.id].marko} : ${sp.ratio[u.id].nazik}`).join(', ') : '';
    return [first,
      sp ? note(`Поділ у таблиці — коли клієнта привів Назік, а виконує Марко: спершу ${pct(kasa1)} ціни в касу, решта — Марко : Назік за терміновістю (${ratio}); частка Назіка — до найближчих ${n(sp.roundNazik)} грн, Марко отримує решту. Презентація дорожчає разом із терміновістю й ділиться як add-on.`) : null,
      sp ? h('h3', { class: 'price-h3' }, `Повторні, за рекомендацією або клієнт прийшов сам — виконує Марко (у касу ${pct(kasa2)})`) : null,
      sp ? repeat : null];
  }

  // ---------- Гугл-опитувальник під ключ (зміна до ТЗ 12, крок 2а) ----------
  /** Секція «Гугл-опитувальник під ключ, грн»: ціна й примітка; без ціни — де її взяти. */
  function surveyBlock(base) {
    const price = Number(P().get(base, 'survey'));
    return [
      table(['Послуга', 'Ціна'], [{ attrs: { dataset: { survey: 'price' } }, cells: ['Ціна', price > 0 ? n(price) : '—'] }], 'ptable-survey'),
      price > 0 ? null : note(NG.pricing ? NG.pricing.whyText({ ok: false, why: 'survey' }) : ''),
      note('Знижки, купони, бонуси, рейтинг і націнки на цю послугу не діють.')
    ];
  }
  /** Поділ гугл-опитувальника для блоку «Поділ доходу». */
  function surveySplitBlock(sp) {
    const s = P().surveySplit(sp);
    return [h('h3', { class: 'price-h3' }, 'Гугл-опитувальник під ключ'),
      s ? rules([`${pct(s.exec)} тому, хто робить, ${pct(s.other)} іншому; у касу — нічого. Хто привів клієнта і яке це замовлення за рахунком — не важить.`])
        : rules([NG.split ? NG.split.whyText({ ok: false, why: 'survey' }) : 'Поділу для цієї послуги ще немає.'])];
  }

  // ---------- Націнки (13) ----------
  function markupsBlock(m) {
    if (!m || !m.works) return [];
    const head = ['Робота', 'Здача до'].concat(P().PERIODS.map((p) => h('span', { class: 'season-head' }, dot(p.id), `${U.cap(p.label)}, ${P().periodValue(m, p.id)}`)));
    const periods = table(head, P().WORKS.map((w) => {
      const x = m.works[w.id];
      return { attrs: { dataset: { work: w.id } }, cells: [w.label, P().dueText(w.id, x)].concat(P().PERIODS.map((p) => P().periodRange(x, p.id))) };
    }), 'ptable-periods');
    const t = m.terms || {};
    const terms = table(['Строк', 'Націнка'], [
      { attrs: { dataset: { term: 'deadline' } }, cells: ['до звичайного дедлайну', pct(t.deadline.pct)] },
      { attrs: { dataset: { term: 'season' } }, cells: [`за сезон: ${P().monthsText(t.season.months)} (магістерська — ${P().monthsText(t.season.monthsMaster)})`, P().pctText(t.season.pct)] },
      { attrs: { dataset: { term: 'month' } }, cells: [`за ${P().monthsText(t.month.months)}`, P().pctText(t.month.pct)] },
      { attrs: { dataset: { term: 'weeks2' } }, cells: [`за ${P().daysText(t.weeks2.days)}`, P().pctText(t.weeks2.pct)] }
    ], 'ptable-terms');
    const v = m.periods.very || {};
    return [h('h3', { class: 'price-h3' }, 'Період запису'), periods,
      h('h3', { class: 'price-h3' }, 'Строк виконання'), terms,
      rules([
        `Ціна = ціна пакета × (1 + націнка за запис + націнка за строк), округлення вгору до ${n(m.roundUsd)} USD.`,
        `Ранній період діє, якщо тема й методичка прийшли не пізніше ніж через ${n(m.earlyDays)} днів після дати запису; інакше період визначається за датою, коли їх отримано.`,
        `Дуже екстрений період: ціна × ${n(v.mult)}, строк ${P().daysText(m.extremeDays)}, інших націнок немає. В екстрений і дуже екстрений період строк завжди ${P().daysText(m.extremeDays)}, окремої націнки за строк немає.`,
        `Найкоротший строк — ${P().daysText(m.minDays)} на кожну частину роботи. Варіант строку доступний, лише якщо він коротший за час до дедлайну; для курсової 4 курсу варіанта «за сезон» немає.`,
        'Повні пакети бакалаврської й магістерської: ціна ділиться на теорію й емпіріку в пропорції theory only : empirica only; націнка за запис — лише з теорії, строк обирається окремо для кожної частини.',
        'Наукові роботи й особисті клієнти Марка — без цих націнок.'
      ])];
  }

  // ---------- Поділ (12.7, 14) ----------
  function splitBlock(sp) {
    if (!sp || !sp.course) return [];
    const who = (x) => (x === 'repeat' ? 'повторне, за рекомендацією або прийшов сам' : name(x));
    const t = table(['Хто привів', 'Хто виконує', 'Марко', 'Назік', 'Каса'],
      P().courseTable(sp).map((r) => ({ attrs: { dataset: { brought: r.brought, exec: r.exec } }, cells: [who(r.brought), name(r.exec), pct(r.marko), pct(r.nazik), pct(r.kasa)] })), 'ptable-split');
    const s = sp.science;
    const ratio = P().URGENCY.map((u) => `${s.ratio[u.id].marko} : ${s.ratio[u.id].nazik}`).join(', ');
    return [h('h3', { class: 'price-h3' }, 'Курсові й дипломи'), t,
      rules([
        `Особисті клієнти Марка — Марко ${pct(sp.personal.marko)}, Назік ${pct(sp.personal.nazik)}, зокрема й на повторних замовленнях, разом з add-ons; виконує завжди Марко.`,
        `Add-ons, зокрема презентація, — ${pct(sp.addons.did)} тому, хто зробив, ${pct(sp.addons.other)} іншому; залучення респондентів — ${n(sp.respondents.marko)}/${n(sp.respondents.nazik)}; платні правки — ${pct(sp.paidEdits.did)} тому, хто правив${Number(sp.paidEdits.did) < 100 ? `, ${pct(100 - Number(sp.paidEdits.did))} іншому` : ''}.`,
        'Повторне замовлення — будь-яке замовлення клієнта, у якого на дату запису вже є оплачене замовлення (26.6).',
        'Спільне виконання чи передача посеред роботи — теорія й емпірика діляться кожна зі своїм виконавцем, у роботі з одним дедлайном — у пропорції theory only : empirica only; опитувальник і правки керівника, що входять у all-inclusive, — за цінами add-ons, як add-ons (14.6).',
        'Знижки на курсові й дипломи зменшують ціну до поділу; прямі витрати по замовленню віднімаються від суми до поділу.',
        'Суми рахуються до 0,01; різниця від округлення — виконавцю (26.1).'
      ]),
      h('h3', { class: 'price-h3' }, 'Наукові роботи'),
      rules([
        `Привів Марко, виконує Марко — Марко ${pct(s.markoMarko.marko)}, Назік ${pct(s.markoMarko.nazik)}.`,
        `Привів Назік, виконує Марко — ${pct(s.kasaNazikMarko)} у касу, решта — Марко : Назік за терміновістю (${ratio}), частка Назіка — до ${n(s.roundNazik)} грн.`,
        `Повторні, за рекомендацією або клієнт прийшов сам, виконує Марко — ${pct(s.kasaRepeat)} у касу, решта — у тій самій пропорції.`,
        `Виконує Назік — Назік ${pct(s.nazikExec.exec)}, ${pct(s.nazikExec.brought)} тому, хто привів клієнта (з повторних, за рекомендацією й «прийшов сам» — у касу), Марко ${pct(s.nazikExec.marko)}.`,
        'Презентація ділиться як add-on; знижки на наукові — зі спільної каси.'
      ])].concat(surveySplitBlock(sp));
  }

  // ---------- Каса й передоплата (15, 16.9) — поки лише у вікні стартового вмісту ----------
  function cashBlock(c) {
    if (!c) return [];
    const row = (label, p) => [label, pct(p.marko), pct(p.nazik), pct(p.blackDay), pct(P().cashRest(p))];
    return [table(['Розподіл каси', 'Марко', 'Назік', 'Чорний день', 'На витрати'], [
      row('звичайний (резерв заповнений)', c.normal), row('економний (резерв нижчий за ліміт)', c.economy)
    ], 'ptable-cash'),
    rules([
      'Якщо витрати більші за частку «на витрати» — спершу покриваються вони, а залишок ділиться в тій самій пропорції; залишок частки «на витрати» йде в резерв.',
      `Стартовий ліміт резерву — ${U.money(c.reserveStart, 'UAH')}; далі ліміт — витрати каси за останні ${n(c.reserveMonths)} місяці.`
    ])];
  }
  function prepayBlock(p) {
    if (!p) return [];
    const row = (label, x) => [label, pct(x.delays), pct(x.unpaid)];
    return [table(['Робота', 'Через затримки чи конфлікт', 'Не оплатив попередню роботу'], [
      row('наукова робота', p.science), row('курсова 2–3 курсу', p.course23), row('бакалаврська, магістерська', p.thesis)
    ], 'ptable-prepay'),
    rules([`Відсоток — від повної суми замовлення разом із націнками й add-ons, округлення вгору до ${n(p.roundTo)} (грн чи $).`])];
  }

  /** Значення розділу стартового вмісту (вікно «Завантажити стартовий вміст»). */
  function preview(id, d) {
    if (id === 'price') return h('div', { class: 'price-preview' }, coursesTable(d.base), addonsTable(d.base), scienceTables(d.base, null), d.base && d.base.survey != null ? table(['Гугл-опитувальник під ключ', 'Ціна, грн'], [['Ціна', n(d.base.survey)]], 'ptable-survey') : null);
    if (id === 'markups') return h('div', { class: 'price-preview' }, markupsBlock(d));
    if (id === 'split') return h('div', { class: 'price-preview' }, splitBlock(d));
    if (id === 'cash') return h('div', { class: 'price-preview' }, cashBlock(d));
    if (id === 'prepay') return h('div', { class: 'price-preview' }, prepayBlock(d));
    return h('div', null);
  }

  // ---------- Історія змін (12.1) ----------
  function money(f, v) { return v == null ? '—' : U.money(v, P().field(f).cur); }
  function historyList(limit) {
    const d = P().doc('price');
    const list = ((d && d.history) || []).slice().reverse();
    if (!list.length) return h('p', { class: 'muted' }, 'Змін ще не було.');
    const shown = limit ? list.slice(0, limit) : list;
    return h('ol', { class: 'price-history' }, shown.map((e) => {
      let what = null;
      if (e.type === 'price') {
        what = [h('div', null, `Нові ціни — для замовлень із датою запису від ${U.dateShort(e.since)}:`),
          h('ul', null, (e.changes || []).map((c) => h('li', { dataset: { f: c.f } }, `${P().field(c.f).label}: ${money(c.f, c.from)} → ${money(c.f, c.to)}`)))];
      } else if (e.type === 'create') {
        what = h('div', null, 'Стартовий вміст завантажено' + (d.loaded && d.loaded.file ? ` (файл «${d.loaded.file}»)` : '') + ' — ціни діють для всіх замовлень, доки їх не змінять.');
      } else if (e.type === 'load') {
        what = h('div', null, 'Доповнено зі стартового вмісту' + (e.file ? ` (файл «${e.file}»)` : '') + '.');
      } else if (e.type === 'restore') {
        what = h('div', null, 'Відновлено з копії' + (e.fromAt ? ` від ${U.dateTimeShort(e.fromAt)}` : '') + '.');
      } else {
        what = h('div', null, 'Зміна');
      }
      return h('li', { class: 'price-history-item', dataset: { type: e.type } },
        h('div', { class: 'price-history-when muted' }, [U.dateTimeShort(e.at), name(e.by)].filter(Boolean).join(' · ')), what);
    }), limit && list.length > limit ? h('li', { class: 'muted price-history-more' }, `І ще ${list.length - limit} — у Налаштуваннях → «Прайс».`) : null);
  }

  // ---------- Порожньо: ще немає стартового вмісту ----------
  function emptyState(text) {
    return h('div', { class: 'price-empty', dataset: { block: 'price-empty' } },
      h('span', { class: 'later-icon' }, NG.icon('tag', { size: 'lg' })),
      h('div', null,
        h('div', { class: 'later-title' }, 'Прайс ще не завантажено'),
        h('p', { class: 'later-text' }, text || `Ціни, націнки й поділ доходу потрапляють у CRM із файлу стартового вмісту «${NG.startContent.FILE}» (папка NewGen-CRM → startovyi-vmist). Його можна завантажити з комп’ютера.`),
        h('div', { class: 'price-empty-actions' },
          NG.ui.button({ label: 'Завантажити стартовий вміст', icon: 'fileUp', variant: 'primary', size: 'sm', className: 'btn-start-content', onClick: () => NG.startContent.run() }))));
  }

  // ---------- Розділ «Прайс» ----------
  function page() {
    if (!P().ready() || (!NG.store.synced(P().COL) && !P().has('price'))) {
      return h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую…'));
    }
    if (!P().has('price')) return emptyState();
    const d = P().doc('price');
    const base = P().current();
    const last = P().lastChange();
    const split = P().doc('split');
    const m = P().doc('markups');
    return h('div', { class: 'price-page' },
      h('div', { class: 'price-top' },
        h('p', { class: 'muted price-since' }, last
          ? `Ціни діють для замовлень із датою запису від ${U.dateShort(last)}. Старі замовлення — за цінами на свою дату запису.`
          : 'Ціни зі стартового вмісту. Якщо прайс зміниться, старі замовлення лишаться за старими цінами.'),
        h('a', { class: 'btn btn-sm btn-edit-price', href: '#/settings/prais' }, NG.icon('pencil', { size: 'sm' }), h('span', null, 'Змінити ціни'))),
      h('section', { class: 'price-sec price-card' },
        h('h2', { class: 'price-h' }, 'Курсові й дипломи, USD'),
        coursesTable(base),
        d.texts && d.texts.coursesNote ? note(d.texts.coursesNote) : null,
        includesBlock(d.texts)),
      sec('Add-ons, USD', null, addonsTable(base), note(presentationRule(base))),
      sec('Наукові роботи, грн', 'Реферати, практичні, доповіді, ІНДЗ.', scienceTables(base, split), d.texts && d.texts.scienceNote ? note(d.texts.scienceNote) : null),
      h('section', { class: 'price-sec price-sec-survey', dataset: { block: 'survey' } }, h('h2', { class: 'price-h' }, 'Гугл-опитувальник під ключ, грн'),
        h('p', { class: 'price-sub muted' }, 'Окрема послуга, не пов\'язана з написанням робіт.'), surveyBlock(base)),
      m ? sec('Націнки за запис і строк', h('span', null, 'Лише курсові й дипломи. Змінюються в Налаштуваннях → ', h('a', { href: '#/settings/natsinky', class: 'link-markups' }, '«Націнки»'), '.'), markupsBlock(m)) : null,
      split ? sec('Поділ доходу', h('span', null, 'Змінюється в Налаштуваннях → ', h('a', { href: '#/settings/podil', class: 'link-split' }, '«Поділ»'), '.'), splitBlock(split)) : null,
      sec('Історія змін цін', null, historyList(8)));
  }

  function render(container) {
    const body = h('div', { class: 'price-body' });
    const draw = () => NG.ui.mount(body, page());
    NG.ui.mount(container, NG.ui.pageHead({ title: 'Прайс' }), body);
    draw();
    const off = NG.store.on(P().COL, draw);
    return () => off();
  }

  NG.priceUi = { table, coursesTable, includesBlock, addonsTable, scienceTables, surveyBlock, surveySplitBlock, markupsBlock, splitBlock, cashBlock, prepayBlock, preview, historyList, emptyState, presentationRule, dot };
  NG.router.register('price', { render });
})(window.NG);
