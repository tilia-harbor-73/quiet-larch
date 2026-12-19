/* ==========================================================================
   js/pages/referral.js — розділ «Рефералка» (#/referral, ТЗ 1.10, 11.4) і
   блок «Бонуси й купони» в картці клієнта (9.2); розрахунки —
   js/rating/referral.js.
   Розділ (11.4):
   • цифри: зараховані рекомендації, друзі, які оплатили, купони нараховані /
     використані / залишкові, амбасадори;
   • «Хто рекомендує» — рейтинг тих, хто рекомендує: скільки друзів привели
     (зараховано, оплатили), на яку суму (усі оплати друзів, грн і $ окремо,
     Е4-16), купони, амбасадор або «до амбасадора N з 5»; «Друзі» розгортає
     список друзів: коли записано, оплатив чи ні, купон або чому не зараховано
     (11.6, правило 6; Е4-22) чи не нараховано («проблемний», особистий);
   • «Купони» — залишкові або всі: чий, за якого друга, коли нараховано, що
     дає й до якого дня — окремо на курсову чи диплом і на наукову (правило 4),
     стан: чинний / лише на курсову чи диплом / заморожено / використано /
     згорів;
   • «Історія» — рекомендації, купони, амбасадори, кінець строків.
   Картка клієнта (9.2): «Бонуси й купони» — заморожено, поки «проблемний»
   (11.8); амбасадор; знижка другові; купони клієнта; позначка «амбасадор»
   біля статусів — у картці й (за переглядом, «3 — Б») у списку «Клієнти». Особисті клієнти Марка — без бонусів (1.9; у картці —
   «Рейтинг і бонуси не діють» у блоці рейтингу).
   Етап 4, крок 2 (новий файл).
   Етап 4, крок 4 (порція 2): біля використаного купона — що він дав
   («Використано: [замовлення · записано дата] — [add-ons] безкоштовно» або
   «— −10% на наукову»), і в розділі, і в картці; у «Бонуси й купони» картки —
   рядок «Add-on за семестр» для надійного й амбасадора на сьогодні
   («[осінній / весняний] семестр [2026/27]: ще не використано» або
   «використано — [замовлення] ([add-on])»).
   Оновлено: 14.12.2026 · Етап 4, крок 4
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const RF = () => NG.referral;
  const R = () => NG.rating;
  const C = () => NG.clients;
  const HIST = 20;

  const name = (c) => (c ? C().fullName(c) : 'клієнт (видалено)');
  const link = (c, cls) => (c && !c.deletedAt ? h('a', { class: cls || 'ref-link', href: '#/clients/' + c.id }, name(c)) : h('span', { class: 'muted' }, name(c)));
  const money2 = (s) => [s.UAH ? U.money(s.UAH, 'UAH') : '', s.USD ? U.money(s.USD, 'USD') : ''].filter(Boolean).join(' · ') || '0';
  const friendWord = (n) => U.plural(n, ['друг', 'друзі', 'друзів']);     // 5 друзів оплатили
  const friendAcc = (n) => U.plural(n, ['друга', 'друзів', 'друзів']);   // привів 1 друга / 5 друзів

  // ---------- Позначки ----------
  /** «амбасадор» біля статусів (11.4). */
  function ambChip(c, X) {
    if (!c || c.personal || !RF() || !RF().ready()) return null;
    const a = RF().ambassador(c, X);
    if (!a || !a.is) return null;
    return h('span', { class: 'level-chip amb-chip' + (a.active ? '' : ' is-off'), title: a.active ? `Амбасадор: привів ${a.count} ${friendAcc(a.count)}, які оплатили замовлення` : 'Амбасадор — бонуси не діють, поки клієнт «проблемний»' }, 'амбасадор');
  }
  /** Стан купона — позначка. */
  const stateChip = (k) => h('span', { class: 'coupon-state coupon-' + k.state, dataset: { state: k.state } }, RF().stateLabel(k.state));

  /** Рядки купона: що дає й до якого дня (правило 4); те, що вже минуло, — закреслено. */
  function couponBody(k, today) {
    return h('ul', { class: 'coupon-lines' }, RF().couponLines(k).map((l) => h('li', { class: 'coupon-line' + (!k.used && today > l.until ? ' is-past' : ''), dataset: { kind: l.kind } },
      h('span', { class: 'coupon-what' }, l.what + ': '), l.give, h('span', { class: 'coupon-until' }, ' — до ', h('time', { class: 'mono', datetime: l.until }, U.dateShort(l.until))))));
  }
  /** «Використано: [замовлення · записано дата] — [add-ons] безкоштовно» або «— −10% на наукову» (етап 4, крок 4). */
  function usedText(k) {
    if (!k.used) return null;
    const o = NG.store.get('orders', k.used.orderId);
    const g = o && NG.bonus ? NG.bonus.couponGave(o, k) : null;
    return h('div', { class: 'coupon-used' }, 'Використано: ', o && !o.deletedAt ? h('a', { href: '#/orders/' + o.id }, NG.work.workLabel(o) + ' · записано ' + U.dateShort(o.recordDate)) : U.dateShort(k.used.date),
      g ? h('span', { class: 'coupon-gave', dataset: { kind: g.kind } }, ' — ' + NG.bonus.gaveText(g, true)) : null);
  }
  /** Рядок «Add-on за семестр» (11.3, 11.4): лише надійному й амбасадору на сьогодні; null — інакше. */
  function semesterRow(c) {
    const sn = NG.bonus ? NG.bonus.semesterNow(c) : null;
    if (!sn) return null;
    const per = `${NG.bonus.semName(sn.period)} семестр ${sn.period.year}`;
    const o = sn.used;
    const val = o
      ? h('span', { class: 'sem-used' }, per + ': використано — ', h('a', { href: '#/orders/' + o.id }, NG.work.workLabel(o) + ' · записано ' + U.dateShort(o.recordDate)),
        sn.addon ? ` (${NG.bonus.label(sn.addon)})` : '')
      : h('span', { class: 'sem-free' }, per + ': ще не використано');
    return kv('Add-on за семестр', val, 'semester');
  }

  // ---------- Картка клієнта (9.2) ----------
  /** Блок «Бонуси й купони» для бокової колонки картки; null — особистий клієнт Марка або бонусів ще немає. */
  function block(c) {
    if (!c || c.personal || !RF().ready()) return null;
    const X = R().context();
    const b = RF().bonusAt(X, X.today) || {};
    const amb = RF().ambassador(c, X);
    const fr = RF().friendsOf(c, X);
    const ks = RF().couponsOf(c, X);
    const rows = [];
    if (c.problem) {
      rows.push(h('p', { class: 'bonus-frozen' }, NG.icon('alert', { size: 'sm' }),
        h('span', null, 'Без бонусів, поки клієнт «проблемний»: купони заморожено — користуватися ними не можна, а строк іде далі (11.8).')));
    }
    const ambText = amb && amb.is
      ? h('span', null, `так, з ${U.dateShort(amb.since)}: ${amb.count} ${friendWord(amb.count)} оплатили замовлення. Постійна знижка ${U.num(b.discounts ? b.discounts.ambassador : 10)}% на все (замість ${U.num(b.discounts ? b.discounts.gold : 5)}%) і, якщо замовляє курсові чи дипломи, безкоштовний add-on на вибір раз на семестр` + (amb.active ? '.' : ' — не діють, поки «проблемний».'))
      : `ні — друзів, які оплатили замовлення: ${amb ? amb.count : 0} з ${amb ? amb.need : b.ambassadorFriends}`;
    rows.push(kv('Амбасадор', ambText, 'amb'));
    const sem = semesterRow(c);
    if (sem) rows.push(sem);
    if (fr.length) {
      const ok = fr.filter((x) => x.ok).length;
      rows.push(kv('Привів друзів', h('span', null, `зараховано ${ok}, оплатили ${fr.filter((x) => x.paidDay).length}` + (fr.length > ok ? ` (ще ${fr.length - ok} не зараховано)` : '') + '. ', h('a', { href: '#/referral' }, 'У «Рефералці» →')), 'friends'));
    }
    if (c.broughtBy === 'client' && c.referrerId) {
      const r = R().referral(c, X);
      const ref = X.byId.get(c.referrerId);
      rows.push(kv('Прийшов від друга', r.ok
        ? h('span', null, link(ref), `: знижка ${R().MINUS}${U.num(b.discounts ? b.discounts.friend : 5)}% на перше замовлення (11.4)`)
        : h('span', null, link(ref), ': ' + RF().NOT_COUNTED), 'friend'));
    }
    const list = ks.length
      ? h('ol', { class: 'coupon-list' }, ks.map((k) => h('li', { class: 'coupon' + (k.left ? '' : ' is-gone'), dataset: { id: k.id, state: k.state } },
        h('div', { class: 'coupon-head' }, h('span', { class: 'coupon-title' }, 'Купон за друга ', link(X.byId.get(k.friendId))), stateChip(k)),
        h('div', { class: 'coupon-meta muted' }, 'нараховано ', h('time', { class: 'mono', datetime: k.date }, U.dateShort(k.date))),
        couponBody(k, X.today), usedText(k))))
      : h('p', { class: 'muted bonus-empty' }, 'Купонів ще немає: за кожного друга, який повністю оплатить замовлення, — купон (11.4).');
    return h('section', { class: 'csec bonus-sec', dataset: { block: 'bonus' } },
      h('h2', { class: 'csec-title' }, 'Бонуси й купони'),
      h('div', { class: 'bonus-box' }, h('div', { class: 'kv-list' }, rows), h('h3', { class: 'rating-sub' }, 'Купони'), list));
  }
  function kv(label, value, key) {
    return h('div', { class: 'kv kv-stack', dataset: { k: key } }, h('div', { class: 'kv-k' }, label), h('div', { class: 'kv-v' }, value));
  }

  // ---------- Розділ «Рефералка» ----------
  let filter = 'left';
  let histAll = false;
  const open = new Set();

  function section(title, body, opts) {
    const o = opts || {};
    return h('section', { class: 'fsec ref-sec' + (o.className ? ' ' + o.className : ''), dataset: { block: o.block || '' } },
      h('h2', { class: 'fsec-title' }, title, o.note ? h('span', { class: 'csec-note' }, o.note) : null), body);
  }
  function figure(label, value, sub, key) {
    return h('div', { class: 'ref-fig', dataset: { fig: key } }, h('div', { class: 'ref-fig-label' }, label), h('div', { class: 'ref-fig-value mono' }, value), sub ? h('div', { class: 'ref-fig-sub muted' }, sub) : null);
  }

  function friendRow(x, X) {
    let state;
    if (!x.ok) state = h('span', { class: 'ref-off' }, RF().NOT_COUNTED);
    else if (!x.paidDay) state = h('span', { class: 'muted' }, 'ще не оплатив замовлення повністю');
    else if (x.coupon) state = h('span', null, `оплатив ${U.dateShort(x.paidDay)} → купон `, stateChip(x.coupon));
    else state = h('span', { class: 'ref-off' }, `оплатив ${U.dateShort(x.paidDay)}; ${RF().noneText(x.none)}`);
    return h('li', { class: 'ref-friend', dataset: { id: x.friend.id, ok: x.ok ? '1' : '0' } },
      h('span', { class: 'ref-friend-name' }, link(x.friend), h('span', { class: 'muted' }, ` · записано ${U.dateShort(x.setDay)}`)),
      h('span', { class: 'ref-friend-state' }, state),
      x.ok && (x.paid.UAH || x.paid.USD) ? h('span', { class: 'ref-friend-sum muted' }, 'оплати: ' + money2(x.paid)) : null);
  }

  function rankRow(s, i, X, draw) {
    const c = s.client;
    const a = s.amb;
    const isOpen = open.has(c.id);
    const lvl = R().level(c, X);
    return h('li', { class: 'ref-row', dataset: { id: c.id } },
      h('div', { class: 'ref-row-head' },
        h('span', { class: 'ref-place mono' }, String(i + 1)),
        h('span', { class: 'ref-name' }, link(c, 'ref-name-link'),
          c.personal ? h('span', { class: 'tag-personal' }, 'особистий клієнт Марка') : null,
          NG.ratingUi.statusLevel(lvl), ambChip(c, X),
          c.problem ? h('span', { class: 'chip-hot chip-sm' }, 'проблемний — купони заморожено') : null)),
      h('div', { class: 'ref-stats' },
        h('span', { class: 'ref-stat', dataset: { k: 'friends' } }, h('span', { class: 'muted' }, 'Привів: '), `${s.counted} ${friendAcc(s.counted)}`, h('span', { class: 'muted' }, ` · оплатили ${s.paidCount}`),
          s.notCounted ? h('span', { class: 'muted' }, ` · не зараховано ${s.notCounted}`) : null),
        h('span', { class: 'ref-stat', dataset: { k: 'sum' } }, h('span', { class: 'muted' }, 'На суму: '), h('span', { class: 'ref-sum' }, money2(s.sum))),
        c.personal ? h('span', { class: 'ref-stat muted', dataset: { k: 'coupons' } }, 'бонуси не діють (1.9)')
          : h('span', { class: 'ref-stat', dataset: { k: 'coupons' } }, h('span', { class: 'muted' }, 'Купони: '),
            `нараховано ${s.coupons.total} · використано ${s.coupons.used} · залишилось ${s.coupons.left}`),
        !c.personal && a && !a.is ? h('span', { class: 'ref-stat muted', dataset: { k: 'amb' } }, `до амбасадора: ${a.count} з ${a.need}`) : null,
        h('button', { type: 'button', class: 'link-btn ref-toggle', 'aria-expanded': isOpen ? 'true' : 'false', onClick: () => { if (isOpen) open.delete(c.id); else open.add(c.id); draw(); } },
          isOpen ? 'Згорнути' : `Друзі (${s.friends.length})`)),
      isOpen ? h('ul', { class: 'ref-friends' }, s.friends.map((x) => friendRow(x, X))) : null);
  }

  function couponRow(k, owner, X) {
    return h('li', { class: 'coupon coupon-row' + (k.left ? '' : ' is-gone'), dataset: { id: k.id, state: k.state, owner: owner.id } },
      h('div', { class: 'coupon-head' },
        h('span', { class: 'coupon-title' }, link(owner), h('span', { class: 'muted' }, ' · за друга '), link(X.byId.get(k.friendId))), stateChip(k)),
      h('div', { class: 'coupon-meta muted' }, 'нараховано ', h('time', { class: 'mono', datetime: k.date }, U.dateShort(k.date))),
      couponBody(k, X.today), usedText(k));
  }

  function histText(e, X) {
    const o = X.byId.get(e.ownerId);
    const f = e.friendId ? X.byId.get(e.friendId) : null;
    switch (e.type) {
      case 'recommended': return [link(o), ' порекомендував ', link(f), e.ok ? '' : h('span', { class: 'ref-off' }, ' — ' + RF().NOT_COUNTED)];
      case 'coupon': return e.coupon ? [link(f), ' повністю оплатив замовлення → ', link(o), ' отримує купон'] : [link(f), ' повністю оплатив замовлення; ', h('span', { class: 'ref-off' }, RF().noneText(e.none))];
      case 'ambassador': return [link(o), ` став амбасадором: ${e.need} ${friendWord(e.need)} оплатили замовлення`];
      case 'used': return ['купон ', link(o), ' за друга ', link(f), ' використано'];
      case 'scienceEnd': return ['купон ', link(o), ' за друга ', link(f), ` більше не діє на наукову роботу (діяв до ${U.dateShort(e.coupon.science.until)})`];
      case 'expired': return ['купон ', link(o), ' за друга ', link(f), ` згорів (на курсову чи диплом діяв до ${U.dateShort(e.coupon.course.until)})`];
      default: return e.type;
    }
  }

  function render(container) {
    function draw() {
      const head = h('header', { class: 'page-head' }, h('h1', { class: 'page-title' }, 'Рефералка'),
        h('p', { class: 'page-sub' }, 'Хто рекомендує вас друзям, купони за друзів і амбасадори (11.4).'));
      if (!NG.store.loaded(R().COL) || (!NG.store.synced(R().COL) && !RF().ready())) {
        NG.ui.mount(container, h('div', { class: 'referral' }, head, h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую…'))));
        return;
      }
      if (!RF().ready()) {
        NG.ui.mount(container, h('div', { class: 'referral' }, head, h('div', { class: 'price-empty', dataset: { block: 'referral-empty' } },
          h('span', { class: 'later-icon' }, NG.icon('link', { size: 'lg' })),
          h('div', null,
            h('div', { class: 'later-title' }, 'Бонуси ще не завантажено'),
            h('p', { class: 'later-text' }, `Купони, їхні строки й амбасадор рахуються з чисел бонусів у файлі стартового вмісту етапу 4 «${NG.startContent.FILE4}» (Налаштування → Копії).`),
            h('div', { class: 'price-empty-actions' },
              NG.ui.button({ label: 'Завантажити стартовий вміст', icon: 'fileUp', variant: 'primary', size: 'sm', className: 'btn-start-content', onClick: () => NG.startContent.run() }))))));
        return;
      }
      const X = R().context();
      const rs = RF().referrers(X);
      const ks = RF().allCoupons(X);
      const counted = rs.reduce((a, s) => a + s.counted, 0);
      const notCounted = rs.reduce((a, s) => a + s.notCounted, 0);
      const paid = rs.reduce((a, s) => a + s.paidCount, 0);
      const ambs = rs.filter((s) => s.amb && s.amb.is).length;
      const used = ks.filter((x) => x.k.used).length;
      const left = ks.filter((x) => x.k.left).length;
      const figs = h('div', { class: 'ref-figures' },
        figure('Рекомендацій', String(counted), notCounted ? `ще ${notCounted} не зараховано` : 'зараховано', 'recs'),
        figure('Друзі оплатили', String(paid), 'замовлення повністю', 'paid'),
        figure('Купони', `${ks.length} · ${used} · ${left}`, 'нараховано · використано · залишилось', 'coupons'),
        figure('Амбасадори', String(ambs), `від ${U.num(RF().bonusAt(X, X.today).ambassadorFriends)} друзів, які оплатили`, 'ambs'));
      const rank = rs.length
        ? h('ol', { class: 'ref-rank' }, rs.map((s, i) => rankRow(s, i, X, draw)))
        : h('p', { class: 'muted fin-empty' }, 'Рекомендацій ще немає. Коли в картці нового клієнта обрати «Хто привів: інший клієнт» і того, хто порекомендував, — він з’явиться тут.');
      const seg = h('div', { class: 'segmented coupon-filter', role: 'radiogroup', 'aria-label': 'Які купони показати' },
        [{ id: 'left', label: `Залишкові (${left})` }, { id: 'all', label: `Усі (${ks.length})` }].map((f) => h('button', {
          type: 'button', role: 'radio', class: f.id === filter ? 'is-active' : '', dataset: { value: f.id }, 'aria-checked': f.id === filter ? 'true' : 'false',
          onClick: () => { filter = f.id; draw(); }
        }, f.label)));
      const shownK = ks.filter((x) => filter === 'all' || x.k.left);
      const coupons = h('div', null, seg, shownK.length
        ? h('ol', { class: 'coupon-list coupon-list-all' }, shownK.map((x) => couponRow(x.k, x.owner, X)))
        : h('p', { class: 'muted fin-empty' }, filter === 'left' ? 'Залишкових купонів немає.' : 'Купонів ще немає: за кожного друга, який повністю оплатить замовлення, — купон тому, хто порекомендував.'));
      const hist = RF().history(X);
      const histShown = histAll ? hist : hist.slice(0, HIST);
      const histEl = hist.length
        ? h('div', null, h('ol', { class: 'ref-hist' }, histShown.map((e) => h('li', { class: 'ref-hist-item', dataset: { type: e.type } },
          h('time', { class: 'ref-hist-date mono', datetime: e.date }, U.dateShort(e.date)), h('span', { class: 'ref-hist-text' }, histText(e, X))))),
          hist.length > HIST ? h('button', { type: 'button', class: 'link-btn ref-hist-more', onClick: () => { histAll = !histAll; draw(); } }, histAll ? 'Згорнути' : `Показати всю історію (${hist.length})`) : null)
        : h('p', { class: 'muted fin-empty' }, 'Ще нічого не було.');
      NG.ui.mount(container, h('div', { class: 'referral' }, head, figs,
        section('Хто рекомендує', rank, { note: 'скільки друзів привели й на яку суму', block: 'rank' }),
        section('Купони', coupons, { note: 'на курсову чи диплом — до кінця наступного навчального року, на наукову — 6 місяців', block: 'coupons' }),
        section('Історія', histEl, { block: 'history' }),
        h('p', { class: 'muted ref-rules' }, 'Бонус нараховується тільки після повної оплати; бонуси не обмінюються на гроші й не передаються іншим; рекомендувати можна тільки нового клієнта, якого ще немає в базі (11.6, правила 1, 5, 6). Поки клієнт «проблемний», його купони заморожено, а нові не нараховуються (11.8).')));
    }
    draw();
    const offs = ['clients', 'orders', 'settings'].map((n) => NG.store.on(n, draw));
    const day = () => draw();
    document.addEventListener('ng:daychange', day);
    return () => { offs.forEach((f) => f()); document.removeEventListener('ng:daychange', day); };
  }

  NG.router.register('referral', { render });
  NG.referralUi = { render, block, ambChip, stateChip, couponBody };
})(window.NG);
