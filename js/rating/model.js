/* ==========================================================================
   js/rating/model.js — рейтинг класності (ТЗ 10, 11.3, 9.3, 9.4, 1.9; рішення
   Е4-1…Е4-5, Е4-17, Е4-18, Е4-22, «Без питань» плану етапу 4): лише
   розрахунки, без екранів. Екрани — картка клієнта (js/pages/client-rating.js)
   і Налаштування → «Рейтинг» (js/pages/settings-rating.js); «проблемний» за
   рейтингом CRM ставить сама — js/rating/auto.js.

   Рейтинг числом не зберігається (як гаманці): його складають події, які CRM
   щоразу виводить з дат у замовленнях, плюс ручні події клієнта. У базі —
   лише ручні події (поле клієнта ratingEvents) і позначка «проблемний».
   • Старт — 50% (settings/rating), межі 0–100%: подія, що вийшла б за межу,
     показується «+6% → 100%».
   • Авто-події (10.2) — замовлення не в кошику й не «не відбулось»:
     – закрите й оплачене (статус «закрито» + оплачено): наукова +2,
       курсова (2–3 курсу, 4 курсу й магістратури — theory only) +4,
       повні пакети й empirica only бакалаврської та магістерської +6 (Е4-1);
     – оплата — для кожної частини повного пакета окремо (Е4-2): день здачі —
       статус «здано» з історії (теорія — дата «виконано» етапу «теорія»);
       оплатив повністю в день здачі або протягом 2 днів — +3; пізніше — −2%
       за кожен день після запасу, разом не більше −20% за замовлення (обидві
       частини разом); не оплатив через 14 днів після здачі — −40% і
       «проблемний»; сплатив таку роботу чи частину — +20% (Е4-17);
     – матеріали («Чекаємо від клієнта»): отримано не пізніше «отримати до» —
       +2%; пізніше, і після «отримати до» дедлайн замовлення чи частини
       перенесли на пізніше (не через «Змінити строк») — −2% (Е4-3);
     – привів друга, який повністю оплатив замовлення, +10% — якщо «Хто
       порекомендував» заповнили до його першої оплати (Е4-22, Е4-19);
     – повідомив оцінку +1%; скасував після початку роботи −10%.
   • Ручні події (поле ratingEvents { r…: { type, reason, orderId, date, by,
     at, cancelled { reason, by, at } | null } }): changedReq — «Змінив
     вимоги посеред роботи» −5%, conflict — «Конфлікт чи грубість» −10%;
     lift — «проблемний» знято вручну: рейтинг піднімається до межі рівня
     «звичайний» (30%), якщо був нижчим (9.4). Скасована подія лишається
     в журналі закресленою (Е4-18).
   • Відсотки — на дату події (зміна в Налаштуваннях діє від дня зміни).
   • Рівні (11.3): золотий ≥ 80, надійний ≥ 60, звичайний ≥ 30, нижче —
     проблемний; позначка «проблемний» — завжди рівень «проблемний».
   • Особисті клієнти Марка — без рейтингу (10.4, 1.9).
   Налаштування (колекція settings, спільні для обох; як прайс — base +
   changes [{ id, from, f, was, to, by, at }]):
   • rating — base { start, events { closedScience, closedCourse,
     closedThesis, paidOnTime, payDays, materialsOnTime, friendPaid, grade,
     debtPaid, payLate, payLateMax, unpaid, unpaidDays, materialsLate,
     cancelled, changedReq, conflict }, levels { gold, reliable, normal } };
   • bonus — base { discounts { gold, ambassador, friend, early }, limit,
     coupon { addons, respondentsAs, sciencePct, scienceMonths, courseUntil
     ('ММ-ДД') }, ambassadorFriends } — діють з кроків 2–4 етапу 4.
   Числа — з файлу стартового вмісту етапу 4 (зміна П9 від 12.12.2026).
   Етап 4, крок 1 (новий файл).
   Етап 4, крок 4 (порція 2): межі семестрів — bonus.semester { spring,
     autumn } ('ММ-ДД', «записи з»; рішення «з» — Б). У стартовому вмісті їх
     немає: поки їх не змінили в Налаштуваннях, діють значення за
     замовчуванням із FIELDS (def: 1 лютого й 1 липня, Е4-5) — valueOf().
   Етап 5, крок 2а: гугл-опитувальник під ключ (kind = survey) рейтингу не змінює —
   жодної автоматичної події (закрите й оплачене, вчасна оплата, затримка, «не
   оплатив» і «проблемний», скасування, оцінка); у рекомендації (referral) він
   теж не рахується: не «перше оплачене замовлення друга» (зміна до ТЗ від
   17.12.2026, Е5-19). Ручні події — як завжди.
   Етап 5, крок 5: підказка біля «Осінній семестр — записи з» — ще й про семестр
   в «Аналітиці» (ці межі задають і її семестри).
   Оновлено: 21.12.2026 · Етап 5, крок 5
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const S = () => NG.store;
  const O = () => NG.orders;
  const W = () => NG.work;
  const COL = 'settings';
  const DOCS = ['rating', 'bonus'];
  const DOC_TITLES = { rating: 'Рейтинг', bonus: 'Бонуси' };
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const getPath = (o, f) => f.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
  const MINUS = '−';

  // ---------- Рівні (11.3) ----------
  const LEVELS = [
    { id: 'gold', label: 'золотий' },
    { id: 'reliable', label: 'надійний' },
    { id: 'normal', label: 'звичайний' },
    { id: 'problem', label: 'проблемний' }
  ];
  const levelLabel = (id) => (LEVELS.find((x) => x.id === id) || {}).label || '';

  // ---------- Ручні події (10.2) ----------
  const MANUAL = [
    { id: 'changedReq', label: 'Змінив вимоги посеред роботи', note: 'сам передумав, а не керівник дав правки' },
    { id: 'conflict', label: 'Конфлікт чи грубість', note: '' }
  ];

  // ---------- Поля налаштувань (25.1 «Рейтинг») ----------
  // kind: pct — відсоток (sign — як діє: + додає, − знімає), days, months, count — ціле число, md — день і місяць
  const FIELDS = [
    { doc: 'rating', f: 'start', kind: 'pct', label: 'Кожен клієнт стартує з' },
    { doc: 'rating', f: 'events.closedScience', kind: 'pct', sign: 1, label: 'Закрите й оплачене замовлення: наукова' },
    { doc: 'rating', f: 'events.closedCourse', kind: 'pct', sign: 1, label: 'Закрите й оплачене замовлення: курсова', note: '2–3 курсу, 4 курсу й магістратури (theory only)' },
    { doc: 'rating', f: 'events.closedThesis', kind: 'pct', sign: 1, label: 'Закрите й оплачене замовлення: бакалаврська чи магістерська', note: 'повні пакети й empirica only' },
    { doc: 'rating', f: 'events.paidOnTime', kind: 'pct', sign: 1, label: 'Оплатив у день здачі або протягом запасу' },
    { doc: 'rating', f: 'events.payDays', kind: 'days', label: 'Запас на оплату після здачі', note: 'дні після здачі: вчасна оплата й затримка' },
    { doc: 'rating', f: 'events.materialsOnTime', kind: 'pct', sign: 1, label: 'Вчасно надіслав матеріали (таблицю, план-графік)' },
    { doc: 'rating', f: 'events.friendPaid', kind: 'pct', sign: 1, label: 'Привів друга, який оплатив замовлення' },
    { doc: 'rating', f: 'events.grade', kind: 'pct', sign: 1, label: 'Повідомив оцінку' },
    { doc: 'rating', f: 'events.debtPaid', kind: 'pct', sign: 1, label: 'Сплатив борг після статусу «проблемний»' },
    { doc: 'rating', f: 'events.payLate', kind: 'pct', sign: -1, label: 'Затримав оплату — за кожен день після запасу' },
    { doc: 'rating', f: 'events.payLateMax', kind: 'pct', sign: -1, label: 'Затримав оплату — не більше за замовлення' },
    { doc: 'rating', f: 'events.unpaid', kind: 'pct', sign: -1, label: 'Не оплатив після здачі — і статус «проблемний»' },
    { doc: 'rating', f: 'events.unpaidDays', kind: 'days', label: '«Не оплатив» — через стільки днів після здачі' },
    { doc: 'rating', f: 'events.materialsLate', kind: 'pct', sign: -1, label: 'Затримав матеріали так, що зсунувся дедлайн' },
    { doc: 'rating', f: 'events.cancelled', kind: 'pct', sign: -1, label: 'Скасував замовлення, коли робота вже почалася' },
    { doc: 'rating', f: 'events.changedReq', kind: 'pct', sign: -1, label: 'Змінив вимоги посеред роботи', note: 'сам передумав, а не керівник дав правки; вручну' },
    { doc: 'rating', f: 'events.conflict', kind: 'pct', sign: -1, label: 'Конфлікт чи грубість', note: 'вручну, з причиною' },
    { doc: 'rating', f: 'levels.gold', kind: 'pct', label: 'Золотий — від' },
    { doc: 'rating', f: 'levels.reliable', kind: 'pct', label: 'Надійний — від' },
    { doc: 'rating', f: 'levels.normal', kind: 'pct', label: 'Звичайний — від', note: 'нижче — проблемний; до цієї межі піднімається рейтинг, коли «проблемний» знімають вручну' },
    { doc: 'bonus', f: 'discounts.gold', kind: 'pct', label: 'Постійна знижка золотого клієнта' },
    { doc: 'bonus', f: 'discounts.ambassador', kind: 'pct', label: 'Постійна знижка амбасадора', note: 'замість знижки золотого' },
    { doc: 'bonus', f: 'discounts.friend', kind: 'pct', label: 'Знижка другові на перше замовлення' },
    { doc: 'bonus', f: 'discounts.early', kind: 'pct', label: 'Ранній запис: знижка', note: 'або безкоштовне позапланове надсилання частин' },
    { doc: 'bonus', f: 'limit', kind: 'pct', label: 'Разом знижка на одне замовлення — не більше', note: 'виняток — купон із безкоштовними add-on' },
    { doc: 'bonus', f: 'coupon.addons', kind: 'count', label: 'Купон на курсову чи диплом: безкоштовних add-on на вибір' },
    { doc: 'bonus', f: 'coupon.respondentsAs', kind: 'count', label: 'Залучення респондентів рахується за стільки add-on' },
    { doc: 'bonus', f: 'coupon.sciencePct', kind: 'pct', label: 'Купон на наукову роботу — знижка' },
    { doc: 'bonus', f: 'coupon.scienceMonths', kind: 'months', label: 'Купон на наукову діє від нарахування' },
    { doc: 'bonus', f: 'coupon.courseUntil', kind: 'md', label: 'Кінець навчального року — строк купона на курсову чи диплом', note: 'купон діє до цього дня наступного навчального року (11.6, правило 4)' },
    { doc: 'bonus', f: 'ambassadorFriends', kind: 'count', label: 'Амбасадор — привів друзів, які оплатили замовлення, не менше' },
    // Етап 4, крок 4: межі семестрів для безкоштовного add-on за семестр (11.3, 11.4; рішення «з» — Б, Е4-5)
    { doc: 'bonus', f: 'semester.spring', kind: 'md', def: '02-01', label: 'Весняний семестр — записи з' },
    { doc: 'bonus', f: 'semester.autumn', kind: 'md', def: '07-01', label: 'Осінній семестр — записи з', note: 'літні записи рахуються до осіннього; від цих дат рахується безкоштовний add-on за семестр і семестр в «Аналітиці»' }
  ];
  const field = (docId, f) => FIELDS.find((x) => x.doc === docId && x.f === f) || { doc: docId, f, label: f, kind: 'pct' };
  /** Значення поля f у значеннях документа cur; якщо його в базі ще немає — значення за замовчуванням (def), напр. межі семестрів. */
  function valueOf(cur, docId, f) {
    const v = getPath(cur || {}, f);
    if (v != null) return v;
    const d = field(docId, f).def;
    return d === undefined ? v : d;
  }

  // ---------- Налаштування на дату ----------
  const doc = (id) => S().get(COL, id);
  const has = (id) => !!(doc(id) && !doc(id).deletedAt && doc(id).base);
  const ready = () => has('rating');
  function changesOf(d) {
    return ((d && d.changes) || []).filter((c) => c && c.f && c.from)
      .slice().sort((a, b) => a.from.localeCompare(b.from) || String(a.at || '').localeCompare(String(b.at || '')));
  }
  /** Значення документа d (rating чи bonus) на дату day; null — документа ще немає. */
  function valuesAt(d, day) {
    if (!d || !d.base) return null;
    const v = clone(d.base);
    const upto = day || U.today();
    changesOf(d).forEach((c) => { if (c.from <= upto) S().setPath(v, c.f, c.to); });
    return v;
  }
  const current = (id) => valuesAt(doc(id), U.today());

  /** Нові значення від сьогодні: list — [{ f, to }]. Повертає кількість змінених. */
  function setValues(docId, list) {
    const cur = current(docId);
    if (!cur) return 0;
    const day = U.today();
    const me = NG.session.state.person;
    const now = new Date().toISOString();
    const items = list.filter((x) => x && x.f && x.to != null && JSON.stringify(valueOf(cur, docId, x.f)) !== JSON.stringify(x.to))
      .map((x) => ({ id: U.uid(), from: day, f: x.f, was: valueOf(cur, docId, x.f) == null ? null : valueOf(cur, docId, x.f), to: x.to, by: me, at: now }));
    if (!items.length) return 0;
    S().update(COL, docId, {}, S().entry('set', items.map((x) => ({ f: x.f, from: x.was, to: x.to })), { since: day }), { union: { changes: items } });
    return items.length;
  }

  // ---------- Дані для розрахунку ----------
  /**
   * Контекст: { clients, orders, rating, bonus, today, byClient, friends, byId }. За замовчуванням — з бази
   * на пристрої; для копії — з її даних (dump.data, js/backup/sheet.js).
   */
  function context(src) {
    const s = src || {};
    const clients = s.clients || S().list('clients');
    const orders = (s.orders || S().list('orders')).filter((o) => o && !o.deletedAt);
    const byClient = new Map();
    orders.forEach((o) => { if (!byClient.has(o.clientId)) byClient.set(o.clientId, []); byClient.get(o.clientId).push(o); });
    const byId = new Map(clients.map((c) => [c.id, c]));
    const friends = new Map();
    clients.forEach((c) => {
      if (c.deletedAt || c.broughtBy !== 'client' || !c.referrerId) return;
      if (!friends.has(c.referrerId)) friends.set(c.referrerId, []);
      friends.get(c.referrerId).push(c);
    });
    return { clients, orders, byClient, byId, friends, rating: s.rating !== undefined ? s.rating : doc('rating'), bonus: s.bonus !== undefined ? s.bonus : doc('bonus'), today: s.today || U.today(), memo: new Map() };
  }
  /** Контекст із копії: dump.data (clients, orders, settings). */
  function contextOf(data, today) {
    const st = (data.settings || []).filter((d) => d && !d.deletedAt);
    return context({ clients: data.clients || [], orders: data.orders || [], rating: st.find((d) => d.id === 'rating') || null, bonus: st.find((d) => d.id === 'bonus') || null, today });
  }

  // ---------- Дати з історії замовлення ----------
  const kd = (iso) => (iso ? U.kyivDay(iso) : '');
  const hist = (o) => (o.history || []).slice().sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')));
  const statusTo = (o, st) => hist(o).filter((e) => (e.changes || []).some((c) => c.f === 'status' && c.to === st)).map((e) => kd(e.at)).filter(Boolean);

  /** День здачі всієї роботи: статус «здано» з історії (останній до повної оплати, якщо оплачено); '' — статусу «здано» не було. */
  function submitDay(o, paid) {
    const days = statusTo(o, 'submitted');
    if (!days.length) return o.status === 'submitted' && o.statusAt ? kd(o.statusAt) : '';
    if (paid) { const before = days.filter((d) => d <= paid); if (before.length) return before[before.length - 1]; }
    return days[days.length - 1];
  }
  /** День, коли блок (усе замовлення '' або частина) оплачено повністю; '' — ще не оплачено. */
  function paidDayOf(o, k) {
    if (!k) return NG.split ? NG.split.paidDay(o) : '';
    if ((W().partOf(o, k).payStatus || 'unpaid') !== 'paid') return '';
    const pays = (o.payments || []).filter((p) => p && p.part === k && p.date).map((p) => p.date).sort();
    if (pays.length) return pays[pays.length - 1];
    const e = hist(o).filter((x) => (x.changes || []).some((c) => c.f === `parts.${k}.payStatus` && c.to === 'paid')).pop();
    if (e && e.at) return kd(e.at);
    return o.statusAt ? kd(o.statusAt) : (o.recordDate || '');
  }
  function closedDay(o) {
    const d = statusTo(o, 'closed');
    if (d.length) return d[d.length - 1];
    return kd(o.statusAt || o.updatedAt);
  }
  function cancelDay(o) {
    const d = statusTo(o, 'cancelled');
    if (d.length) return d[d.length - 1];
    return kd(o.statusAt || o.updatedAt);
  }
  /** Коли вперше записали оцінку. */
  function gradeDay(o) {
    const e = hist(o).find((x) => (x.changes || []).some((c) => c.f === 'grade' && c.to && c.to.got != null && c.to.got !== ''));
    if (e) return kd(e.at);
    const cr = hist(o).find((x) => x.type === 'create');
    return kd((cr && cr.at) || o.createdAt || o.updatedAt);
  }
  /** Перший день не раніше from, коли дедлайн замовлення чи теорії перенесли на пізніше (не «Змінити строк», Е4-3). */
  function deadlineMoved(o, from) {
    const F = ['deadline', 'stages.theory.deadline'];
    const e = hist(o).find((x) => x.type !== 'term-change' && kd(x.at) >= from &&
      (x.changes || []).some((c) => F.includes(c.f) && c.from && c.to && String(c.to) > String(c.from)));
    return e ? kd(e.at) : '';
  }

  // ---------- Назви роботи для журналу ----------
  function words(o, part) {
    let b;
    if (o.kind === 'science') b = { nom: 'наукова', gen: 'наукової', acc: 'наукову' };
    else if (o.level === 'bachelor' && o.pkg !== 'theory') b = { nom: 'бакалаврська', gen: 'бакалаврської', acc: 'бакалаврську' };
    else if (o.level === 'master' && o.pkg !== 'theory') b = { nom: 'магістерська', gen: 'магістерської', acc: 'магістерську' };
    else b = { nom: 'курсова', gen: 'курсової', acc: 'курсову' };
    if (part === 'theory') return { nom: 'теорія ' + b.gen, gen: 'теорії ' + b.gen, acc: 'теорію ' + b.gen };
    if (part === 'empirics') return { nom: 'емпірика ' + b.gen, gen: 'емпірики ' + b.gen, acc: 'емпірику ' + b.gen };
    return b;
  }
  /** Яка це робота для «закрите й оплачене» (Е4-1). */
  function closedKind(o) {
    if (o.kind === 'science') return 'closedScience';
    if ((o.level === 'bachelor' || o.level === 'master') && o.pkg && o.pkg !== 'theory') return 'closedThesis';
    return 'closedCourse';
  }

  // ---------- Рекомендація (Е4-22, 11.4, 11.6.6) ----------
  /**
   * Чи зараховується рекомендація друга f: «Хто порекомендував» заповнили до його першої оплати
   * (і до того він нічого не оплачував). → { ok, referrerId, setAt, paidDay (перше повністю оплачене замовлення) }.
   */
  function referral(f, X) {
    const x = X || context();
    if (!f || f.deletedAt || f.broughtBy !== 'client' || !f.referrerId) return { ok: false };
    const r = x.byId.get(f.referrerId);
    if (!r || r.deletedAt) return { ok: false };
    const set = (f.history || []).filter((e) => (e.changes || []).some((c) => c.f === 'referrerId' && c.to === f.referrerId)).map((e) => e.at).sort().pop() || f.createdAt || '';
    const orders = (x.byClient.get(f.id) || []).filter((o) => o.status !== 'failed' && o.kind !== 'survey'); // опитувальник рефералка не рахує (крок 2а)
    const before = orders.some((o) => (o.payments || []).some((p) => p && Number(p.amount) > 0 && (p.at ? String(p.at) < String(set) : String(p.date || '') < kd(set))));
    const paid = orders.map((o) => (O().payStatusOf(o) === 'paid' ? paidDayOf(o, '') : '')).filter(Boolean).sort();
    return { ok: !!set && !before, referrerId: f.referrerId, setAt: set, paidDay: paid[0] || '' };
  }

  // ---------- Події ----------
  const RANK = { closed: 1, paidOnTime: 2, payLate: 3, unpaid: 4, debtPaid: 5, materialsOnTime: 6, materialsLate: 7, friend: 8, grade: 9, cancelled: 10, changedReq: 11, conflict: 11, lift: 12 };

  /** Значення налаштування рейтингу на дату (з пам’яттю на один розрахунок). */
  function cfgAt(X, day) {
    const k = 'r' + day;
    if (!X.memo.has(k)) X.memo.set(k, valuesAt(X.rating, day));
    return X.memo.get(k) || {};
  }
  const ev = (X, day, k) => Number(getPath(cfgAt(X, day), 'events.' + k)) || 0;

  function orderEvents(o, X, out) {
    const today = X.today;
    const add = (e) => { if (e.date && e.date <= today) out.push(Object.assign({ orderId: o.id }, e)); };
    if (o.status === 'cancelled') {
      if (o.cancelledAfterStart) { const d = cancelDay(o); add({ type: 'cancelled', date: d, delta: -ev(X, d, 'cancelled'), w: words(o) }); }
      return;
    }
    // Закрите й оплачене (Е4-1)
    if (o.status === 'closed' && O().payStatusOf(o) === 'paid') {
      const p = paidDayOf(o, '');
      const c = closedDay(o);
      const d = p && p > c ? p : c;
      add({ type: 'closed', date: d, delta: ev(X, d, closedKind(o)), w: words(o) });
    }
    // Оплата: для кожної частини повного пакета окремо (Е4-2)
    const blocks = W().isTwoPart(o)
      ? [{ k: 'theory', sub: ((o.stages || {}).theory || {}).done || '' }, { k: 'empirics' }]
      : [{ k: '' }];
    let lateSum = 0;
    blocks.forEach((b) => {
      const paid = paidDayOf(o, b.k);
      const sub = b.k === 'theory' ? b.sub : submitDay(o, paid);
      if (!sub || sub > today) return;
      const w = words(o, b.k);
      const payDays = ev(X, sub, 'payDays');
      const end = paid || today;
      const span = U.daysBetween(sub, end);
      if (paid && span <= payDays) add({ type: 'paidOnTime', date: paid < sub ? sub : paid, delta: ev(X, paid, 'paidOnTime'), w, k: b.k });
      const lateDays = span - payDays;
      if (lateDays > 0) {
        const per = ev(X, sub, 'payLate');
        const max = ev(X, sub, 'payLateMax');
        const capDays = per > 0 ? Math.ceil(max / per) : lateDays;
        const n = Math.min(lateDays, capDays);
        const amount = Math.min(n * per, Math.max(0, max - lateSum));
        lateSum += amount;
        const d = U.addDays(sub, payDays + n);
        if (amount > 0) add({ type: 'payLate', date: d, delta: -amount, days: lateDays, capped: n * per > amount || lateDays > capDays, max, w, k: b.k });
      }
      const ud = ev(X, sub, 'unpaidDays');
      const due = U.addDays(sub, ud);
      if ((paid ? paid > due : today >= due) && ud > 0) {
        add({ type: 'unpaid', date: due, delta: -ev(X, due, 'unpaid'), days: ud, w, k: b.k });
        if (paid) add({ type: 'debtPaid', date: paid, delta: ev(X, paid, 'debtPaid'), w, k: b.k });
      }
    });
    // Матеріали (Е4-3)
    if (NG.waits) {
      NG.waits.list(o, today).forEach((v) => {
        if (!v.due || !v.gotAt) return;
        const what = (NG.waits.WHAT.find((x) => x.id === v.what) || {}).acc || 'матеріали';
        if (!v.gotLate) { add({ type: 'materialsOnTime', date: v.gotAt, delta: ev(X, v.gotAt, 'materialsOnTime'), what, waitId: v.id }); return; }
        const moved = deadlineMoved(o, v.due);
        if (moved) { const d = moved > v.gotAt ? moved : v.gotAt; add({ type: 'materialsLate', date: d, delta: -ev(X, d, 'materialsLate'), what, waitId: v.id }); }
      });
    }
    // Оцінка
    const g = o.grade;
    if (g && g.got != null && g.got !== '' && Number(g.max) > 0) { const d = gradeDay(o); add({ type: 'grade', date: d, delta: ev(X, d, 'grade'), grade: g }); }
  }

  /** Сирі події клієнта (ще без меж 0–100), або null — рейтинг не діє / не завантажено. */
  function rawEvents(c, X) {
    if (!c || c.personal || !X.rating || !X.rating.base) return null;
    const out = [];
    // Гугл-опитувальник під ключ (крок 2а): жодної автоматичної події — ні в плюс, ні в мінус
    (X.byClient.get(c.id) || []).forEach((o) => { if (o.status !== 'failed' && o.kind !== 'survey') orderEvents(o, X, out); });
    (X.friends.get(c.id) || []).forEach((f) => {
      const r = referral(f, X);
      if (r.ok && r.paidDay && r.paidDay <= X.today) out.push({ type: 'friend', date: r.paidDay, delta: ev(X, r.paidDay, 'friendPaid'), friendId: f.id });
    });
    const m = c.ratingEvents && typeof c.ratingEvents === 'object' ? c.ratingEvents : {};
    Object.keys(m).forEach((id) => {
      const e = m[id];
      if (!e || typeof e !== 'object' || !e.type) return;
      const date = e.date || kd(e.at) || X.today;
      if (date > X.today) return;
      const x = { id, type: e.type, date, at: e.at || '', manual: true, reason: e.reason || '', by: e.by || '', orderId: e.orderId || '', cancelled: e.cancelled || null };
      if (e.type === 'lift') x.lift = true;
      else x.delta = -ev(X, date, e.type);
      out.push(x);
    });
    return out;
  }

  /**
   * Рейтинг клієнта: { value, level, start, events [{ type, date, delta, applied, after, clamped, … }] —
   * від найстарішої } або null (особистий клієнт Марка чи рейтинг ще не завантажено).
   */
  function of(c, Xin) {
    const X = Xin || context();
    const key = 'c' + (c && c.id);
    if (Xin && X.memo.has(key)) return X.memo.get(key);
    const list = rawEvents(c, X);
    if (!list) return null;
    list.sort((a, b) => a.date.localeCompare(b.date) || RANK[a.type] - RANK[b.type] || String(a.at || '').localeCompare(String(b.at || '')));
    const startDay = kd(c.createdAt) || X.today;
    const start = Number(cfgAt(X, startDay).start != null ? cfgAt(X, startDay).start : 50);
    let r = start;
    list.forEach((e) => {
      if (e.cancelled) { e.applied = 0; e.after = r; return; }
      if (e.lift) { const lv = Number(getPath(cfgAt(X, e.date), 'levels.normal')) || 0; e.delta = Math.max(0, lv - r); e.to = lv; }
      const want = r + e.delta;
      const next = Math.min(100, Math.max(0, want));
      e.applied = next - r;
      e.clamped = next !== want;
      r = next;
      e.after = r;
    });
    const res = { value: Math.round(r * 100) / 100, start, events: list, level: levelOf(c, r, X) };
    if (Xin) X.memo.set(key, res);
    return res;
  }

  /** Рівень за рейтингом r (11.3): позначка «проблемний» — завжди «проблемний». */
  function levelOf(c, r, X) {
    if (c && c.problem) return 'problem';
    const lv = (cfgAt(X || context(), (X && X.today) || U.today()).levels) || {};
    if (r >= Number(lv.gold)) return 'gold';
    if (r >= Number(lv.reliable)) return 'reliable';
    if (r >= Number(lv.normal)) return 'normal';
    return 'problem';
  }
  /** Лише рівень: 'gold' … 'problem'; '' — рейтинг не діє. */
  function level(c, X) { const r = of(c, X); return r ? r.level : ''; }
  /** Золотий клієнт (Е4-6: позначка в «Замовленнях», картці замовлення й «Тижні»). */
  function isGold(clientId, X) {
    const x = X || context();
    const c = x.byId.get(clientId);
    return !!c && !c.deletedAt && level(c, x) === 'gold';
  }

  /** Поточні межі рівнів: { gold, reliable, normal }. */
  function levels(X) { return (cfgAt(X || context(), (X && X.today) || U.today()).levels) || {}; }

  // ---------- Тексти журналу ----------
  const pct = (n) => (n > 0 ? '+' : n < 0 ? MINUS : '') + U.num(Math.abs(n)) + '%';
  const daysWord = (n) => `${n} ${U.plural(n, ['день', 'дні', 'днів'])}`;
  /** Що сталося — словами (без відсотків і дати). */
  function text(e, X) {
    const w = e.w || {};
    switch (e.type) {
      case 'closed': return `закрита й оплачена ${w.nom}`;
      case 'paidOnTime': return `вчасна оплата ${w.gen}`;
      case 'payLate': return `затримка оплати ${w.gen}: ${daysWord(e.days)}` + (e.capped ? ` (не більше ${MINUS}${U.num(e.max)}% за замовлення)` : '');
      case 'unpaid': return `не оплатив ${w.acc} через ${e.days} ${U.plural(e.days, ['день', 'дні', 'днів'])} після здачі — статус «проблемний»`;
      case 'debtPaid': return `сплатив борг за ${w.acc} після статусу «проблемний»`;
      case 'materialsOnTime': return `вчасно надіслав ${e.what}`;
      case 'materialsLate': return `затримав ${e.what} — дедлайн зсунувся`;
      case 'friend': { const f = X && X.byId ? X.byId.get(e.friendId) : null; return 'привів друга, який оплатив замовлення' + (f ? ': ' + NG.clients.fullName(f) : ''); }
      case 'grade': return `повідомив оцінку: ${U.num(e.grade.got)} з ${U.num(e.grade.max)}`;
      case 'cancelled': return `скасував ${w.acc}, коли робота вже почалася`;
      case 'changedReq': return 'змінив вимоги посеред роботи' + (e.reason ? ' — ' + e.reason : '');
      case 'conflict': return 'конфлікт чи грубість' + (e.reason ? ' — ' + e.reason : '');
      case 'lift': return 'статус «проблемний» знято вручну' + (e.reason ? ' — ' + e.reason : '');
      default: return e.type;
    }
  }
  /** Зміна: «+3%», «−40% → 0%», скасована — «−10% (скасовано)». */
  function deltaText(e) {
    const base = pct(e.delta || 0);
    if (e.cancelled) return base;
    return e.clamped ? `${base} → ${U.num(e.after)}%` : base;
  }

  NG.rating = {
    COL, DOCS, DOC_TITLES, LEVELS, MANUAL, FIELDS, MINUS,
    levelLabel, field, valueOf, doc, has, ready, changesOf, valuesAt, current, setValues,
    context, contextOf, submitDay, paidDayOf, closedDay, cancelDay, gradeDay, deadlineMoved, words, closedKind,
    referral, of, levelOf, level, isGold, levels, text, deltaText, pct, getPath
  };
})(window.NG);
