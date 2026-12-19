/* ==========================================================================
   js/pages/client-rating.js — рейтинг класності в картці клієнта (ТЗ 9.2,
   9.4, 10.1–10.4, 11.3; рішення Е4-6, Е4-18, «Без питань» плану етапу 4):
   • блок «Рейтинг класності»: рейтинг, рівень і що він дає (11.3), журнал
     «+3% — вчасна оплата курсової, 12.11» (10.1) — від найновішої події,
     спершу 6, решта — «Показати весь журнал»; межа 0–100% — «+6% → 100%»;
   • «Подія рейтингу» — ручні події з причиною (10.2): «Змінив вимоги
     посеред роботи», «Конфлікт чи грубість»; можна прив’язати до
     замовлення; помилкову — «Скасувати» з причиною (лишається закресленою,
     Е4-18);
   • у блоці «Чому проблемний» (9.4) — події з журналу рейтингу до дня, коли
     позначку поставили;
   • позначка рівня «золотий» / «надійний» біля статусів і «золотий» біля
     клієнта в «Замовленнях», картці замовлення й «Тижні» (Е4-6).
   Особисті клієнти Марка — «Рейтинг і бонуси не діють» (1.9, 10.4).
   Розрахунки — js/rating/model.js.
   Етап 4, крок 1 (новий файл).
   Етап 4, крок 2: рядок-заглушку «Бонуси й купони — з’являться разом із
   «Рефералкою»» прибрано — тепер це окремий блок «Бонуси й купони»
   (js/pages/referral.js).
   Оновлено: 12.12.2026 · Етап 4, крок 2
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const R = () => NG.rating;
  const SHOW = 6;

  // ---------- Позначки рівня ----------
  /** «золотий» / «надійний» / «звичайний» / «проблемний» — маленька позначка. */
  function levelChip(level, opts) {
    if (!level) return null;
    const o = opts || {};
    return h('span', { class: 'level-chip level-' + level + (o.size ? ' level-chip-' + o.size : ''), dataset: { level }, title: o.title || 'Рівень рейтингу: ' + R().levelLabel(level) }, R().levelLabel(level));
  }
  /** Біля статусів у списку клієнтів і в картці: лише «золотий» і «надійний» («проблемний» — своя позначка, 9.3). */
  function statusLevel(level) { return level === 'gold' || level === 'reliable' ? levelChip(level) : null; }
  /** «золотий» біля клієнта в «Замовленнях», картці замовлення й «Тижні» (Е4-6). X — контекст розрахунку. */
  function goldMark(clientId, X) {
    if (!R() || !R().ready() || !clientId) return null;
    return R().isGold(clientId, X) ? h('span', { class: 'level-chip level-gold level-chip-xs gold-mark', title: 'Золотий клієнт: у сесію його роботу берете першою' }, 'золотий') : null;
  }

  // ---------- Журнал ----------
  function orderLink(id) {
    const o = id ? NG.store.get('orders', id) : null;
    if (!o || o.deletedAt) return null;
    return h('a', { class: 'rj-order', href: '#/orders/' + o.id }, NG.work.workLabel(o) + ' · записано ' + U.dateShort(o.recordDate));
  }
  function journalRow(e, X, c) {
    const sign = e.delta > 0 ? 'plus' : e.delta < 0 ? 'minus' : 'zero';
    const who = e.manual && NG.dict.people[e.by] ? NG.dict.people[e.by].name : '';
    const friend = e.type === 'friend' && e.friendId ? h('a', { class: 'rj-order', href: '#/clients/' + e.friendId }, 'картка друга') : null;
    return h('li', { class: 'rj-item' + (e.cancelled ? ' is-cancelled' : ''), dataset: { type: e.type, id: e.id || '' } },
      h('span', { class: 'rj-delta rj-' + sign + ' mono' }, R().deltaText(e)),
      h('span', { class: 'rj-main' },
        h('span', { class: 'rj-text' }, R().text(e, X)),
        h('span', { class: 'rj-meta' },
          h('time', { class: 'rj-date mono', datetime: e.date }, U.dateShort(e.date)),
          who ? h('span', null, '· ' + who) : null,
          e.orderId ? orderLink(e.orderId) : null, friend),
        e.cancelled ? h('span', { class: 'rj-cancelled' }, `Скасовано: ${e.cancelled.reason || ''}` + (NG.dict.people[e.cancelled.by] ? ` · ${NG.dict.people[e.cancelled.by].name}, ${U.dateTimeShort(e.cancelled.at)}` : '')) : null),
      e.manual && !e.cancelled && !e.lift ? h('button', { type: 'button', class: 'link-btn rj-undo', title: 'Скасувати помилкову подію', onClick: () => cancelEvent(c, e) }, 'Скасувати') : null);
  }
  function journal(r, X, c, opts) {
    const o = opts || {};
    const list = r.events.slice().reverse();
    const wrap = h('div', { class: 'rj' });
    let all = false;
    const startRow = h('li', { class: 'rj-item rj-start', dataset: { type: 'start' } },
      h('span', { class: 'rj-delta rj-zero mono' }, U.num(r.start) + '%'),
      h('span', { class: 'rj-main' }, h('span', { class: 'rj-text' }, 'старт'), h('span', { class: 'rj-meta' }, h('time', { class: 'rj-date mono' }, U.dateShort(U.kyivDay(c.createdAt))))));
    function draw() {
      const shown = all ? list : list.slice(0, o.limit || SHOW);
      NG.ui.mount(wrap,
        h('ol', { class: 'rj-list' }, shown.map((e) => journalRow(e, X, c)), all || list.length <= (o.limit || SHOW) ? startRow : null),
        list.length > (o.limit || SHOW) ? h('button', { type: 'button', class: 'link-btn rj-more', onClick: () => { all = !all; draw(); } },
          all ? 'Згорнути' : `Показати весь журнал (${list.length + 1})`) : null);
    }
    draw();
    return wrap;
  }

  /** Що дає рівень (11.3); знижка золотого — з налаштувань бонусів. */
  function gives(level) {
    const b = R().current('bonus');
    const gold = b && b.discounts ? U.num(b.discounts.gold) : '5';
    return {
      gold: `постійна знижка ${gold}%, безкоштовні правки керівника в кожній курсовій, у сесію його роботу берете першою`,
      reliable: '1 безкоштовний add-on за семестр: правки керівника, опитувальник або позапланове надсилання частин',
      normal: 'стандартні умови',
      problem: 'без бонусів, купони заморожуються; нове замовлення — лише за згодою обох або за передоплатою'
    }[level] || '';
  }

  /** Блок «Рейтинг класності» для бокової колонки картки. */
  function block(c) {
    const head = (body) => h('section', { class: 'csec rating-sec', dataset: { block: 'rating' } },
      h('h2', { class: 'csec-title' }, 'Рейтинг класності'), body);
    if (c.personal) return head(h('p', { class: 'muted rating-off' }, 'Рейтинг і бонуси не діють — особистий клієнт Марка (1.9).'));
    if (!R().ready()) {
      return head(h('p', { class: 'muted rating-off' }, NG.store.synced(R().COL)
        ? `Рейтинг з’явиться, коли в CRM завантажать стартовий вміст етапу 4 «${NG.startContent.FILE4}» (Налаштування → Копії).`
        : 'Завантажую…'));
    }
    const X = R().context();
    const r = R().of(c, X);
    const lv = R().levels(X);
    const bar = h('span', { class: 'rating-bar', 'aria-hidden': 'true' },
      h('span', { class: 'rating-fill level-bg-' + r.level, style: { width: Math.max(0, Math.min(100, r.value)) + '%' } }),
      ['normal', 'reliable', 'gold'].map((k) => (lv[k] > 0 && lv[k] < 100 ? h('span', { class: 'rating-tick', style: { left: lv[k] + '%' } }) : null)));
    return head(h('div', { class: 'rating-box' },
      h('div', { class: 'rating-top' },
        h('span', { class: 'rating-value mono', dataset: { value: String(r.value) } }, U.num(r.value) + '%'),
        levelChip(r.level, { size: 'md' }),
        NG.ui.button({ label: 'Подія рейтингу', icon: 'plus', size: 'sm', className: 'btn-rating-event', onClick: () => openAdd(c) })),
      bar,
      h('p', { class: 'rating-gives' }, h('span', { class: 'muted' }, 'Що дає рівень: '), gives(r.level)),
      c.problem && r.value >= (Number(lv.normal) || 0) ? h('p', { class: 'rating-note muted' }, '«Проблемний» стоїть, поки його не знімуть вручну — хоч би який рейтинг.') : null,
      h('h3', { class: 'rating-sub' }, 'Журнал'),
      journal(r, X, c)));
  }

  /** Події з журналу для «Чому проблемний» (9.4): до дня, коли поставили позначку, від найновішої. */
  function problemEvents(c) {
    if (c.personal) return null;
    if (!R().ready()) return h('p', { class: 'muted' }, 'З’являться, коли в CRM завантажать стартовий вміст етапу 4 (Налаштування → Копії).');
    const X = R().context();
    const r = R().of(c, X);
    if (!r) return null;
    const upto = c.problem && c.problem.at ? U.kyivDay(c.problem.at) : X.today;
    const list = r.events.filter((e) => e.date <= upto).slice().reverse().slice(0, 8);
    if (!list.length) return h('p', { class: 'muted' }, 'Подій ще не було.');
    return h('ol', { class: 'rj-list rj-problem' }, list.map((e) => h('li', { class: 'rj-item' + (e.cancelled ? ' is-cancelled' : ''), dataset: { type: e.type } },
      h('span', { class: 'rj-delta mono rj-' + (e.delta > 0 ? 'plus' : e.delta < 0 ? 'minus' : 'zero') }, R().deltaText(e)),
      h('span', { class: 'rj-main' }, h('span', { class: 'rj-text' }, R().text(e, X)), h('span', { class: 'rj-meta' }, h('time', { class: 'rj-date mono' }, U.dateShort(e.date)))))));
  }

  // ---------- Записи ----------
  const cur = (c) => NG.store.get('clients', c.id) || c;
  function evChanges(c, id, e) {
    return c.ratingEvents && typeof c.ratingEvents === 'object' && !Array.isArray(c.ratingEvents) ? { [`ratingEvents.${id}`]: e } : { ratingEvents: { [id]: e } };
  }

  /** «Подія рейтингу»: ручна подія з причиною (10.2). */
  function openAdd(cIn) {
    const c = cur(cIn);
    const today = U.today();
    const cfg = R().current('rating') || {};
    const val = (k) => Number(R().getPath(cfg, 'events.' + k)) || 0;
    const type = NG.form.segmented({
      value: '', label: 'Що сталося',
      options: R().MANUAL.map((m) => ({ id: m.id, label: `${m.label} ${R().MINUS}${U.num(val(m.id))}%` }))
    });
    const fType = NG.form.field({ label: 'Що сталося', control: type, required: true, hint: 'Змінив вимоги — коли клієнт сам передумав, а не керівник дав правки (ті — правки керівника).' });
    const reason = NG.form.textarea({ rows: 3, maxlength: 1000, name: 'reason' });
    const fReason = NG.form.field({ label: 'Причина', control: reason, required: true });
    const orders = NG.orders.ofClient(c.id).filter((o) => o.status !== 'failed');
    const order = NG.form.select({ name: 'order', value: '', empty: 'без прив’язки', options: orders.map((o) => ({ id: o.id, label: `${NG.work.workLabel(o)} · ${U.dateShort(o.recordDate)}` })) });
    const fOrder = NG.form.field({ label: 'Замовлення', control: order, hint: 'Необов’язково.' });
    const save = () => {
      const t = type.value;
      const why = reason.value.trim();
      if (!t) { fType.setError('Обери, що сталося.'); return; }
      if (!why) { fReason.setError('Напиши причину.'); return; }
      const fresh = cur(c);
      const id = 'r' + U.uid();
      const e = { type: t, reason: why, orderId: order.value || '', date: today, by: NG.session.state.person, at: new Date().toISOString(), cancelled: null };
      const m0 = R().MANUAL.find((x) => x.id === t);
      NG.store.update('clients', fresh.id, evChanges(fresh, id, e), NG.store.entry('rating-add', null, { reason: why, event: t, delta: -val(t), label: m0.label }));
      m.close();
      NG.ui.toast(`Подію додано: ${m0.label.toLowerCase()}, ${R().MINUS}${U.num(val(t))}%.`);
    };
    const m = NG.ui.modal({
      title: 'Подія рейтингу', className: 'modal-form modal-rating', text: NG.clients.fullName(c) + '. Подія потрапить у журнал рейтингу й в історію змін.',
      body: h('div', { class: 'form' }, fType.el, fReason.el, orders.length ? fOrder.el : null),
      footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), NG.ui.button({ label: 'Додати', variant: 'primary', className: 'btn-rating-add', onClick: save })]
    });
  }

  /** Скасувати помилкову ручну подію з причиною (Е4-18): у журналі лишається закресленою. */
  function cancelEvent(cIn, ev) {
    const c = cur(cIn);
    const reason = NG.form.textarea({ rows: 3, maxlength: 1000, name: 'reason' });
    const f = NG.form.field({ label: 'Причина', control: reason, required: true });
    const ok = () => {
      const why = reason.value.trim();
      if (!why) { f.setError('Напиши причину.'); return; }
      const fresh = cur(c);
      const e = (fresh.ratingEvents || {})[ev.id];
      if (!e) { m.close(); return; }
      const next = Object.assign({}, e, { cancelled: { reason: why, by: NG.session.state.person, at: new Date().toISOString() } });
      const m0 = R().MANUAL.find((x) => x.id === e.type) || { label: e.type };
      NG.store.update('clients', fresh.id, { [`ratingEvents.${ev.id}`]: next }, NG.store.entry('rating-cancel', null, { reason: why, event: e.type, label: m0.label }));
      m.close();
      NG.ui.toast('Подію скасовано — у журналі вона лишається закресленою.');
    };
    const m = NG.ui.modal({
      title: 'Скасувати подію?', className: 'modal-form', text: `«${R().text(ev)}», ${R().deltaText(ev)}, ${U.dateShort(ev.date)}. Рейтинг перерахується; у журналі подія лишиться закресленою.`,
      body: h('div', { class: 'form' }, f.el),
      footer: [NG.ui.button({ label: 'Не скасовувати', onClick: () => m.close() }), NG.ui.button({ label: 'Скасувати подію', variant: 'danger', className: 'btn-rating-cancel', onClick: ok })]
    });
  }

  /** Зняти «проблемний» вручну (9.4): позначка знімається, у журнал рейтингу — «піднімається до 30%». */
  function liftChanges(c, reason) {
    if (c.personal) return {};
    const id = 'r' + U.uid();
    return evChanges(c, id, { type: 'lift', reason, orderId: '', date: U.today(), by: NG.session.state.person, at: new Date().toISOString(), cancelled: null });
  }

  NG.ratingUi = { levelChip, statusLevel, goldMark, block, problemEvents, openAdd, cancelEvent, liftChanges, gives };
})(window.NG);
