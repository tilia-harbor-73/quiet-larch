/* ==========================================================================
   js/rating/referral.js — рефералка й купони (ТЗ 11.4, 11.6 — правила 1, 4,
   5, 6, 11.8, 9.2, 5.2, 1.9; рішення Е4-4, Е4-8, Е4-11, Е4-16, Е4-19, Е4-21,
   Е4-22, «Без питань» плану етапу 4): лише розрахунки, без екранів. Екрани —
   розділ «Рефералка» і блок «Бонуси й купони» в картці клієнта
   (js/pages/referral.js); сповіщення «згорить купон» — js/alerts.js; вкладка
   копії «Рефералка» — js/backup/sheet.js.

   Як і рейтинг, нічого з цього не зберігається числом (Е4-4): CRM щоразу
   виводить рекомендації, купони й амбасадора з карток клієнтів, дат оплат і
   налаштувань бонусів (settings/bonus, js/rating/model.js).
   • Рекомендація (11.4, 11.6.6, Е4-22): друг — клієнт, у картці якого «Хто
     привів: інший клієнт» і «Хто порекомендував» — цей клієнт; зараховується,
     якщо «Хто порекомендував» заповнили до першої оплати друга
     (NG.rating.referral()).
   • Купон (11.4, правило 1): за кожного зарахованого друга, щойно він
     повністю оплатив замовлення, — купон тому, хто порекомендував, на день
     цієї оплати: на курсову чи диплом — 2 безкоштовні add-on на вибір
     (залучення респондентів — за 2), на наукову — −10%. Числа й строки — з
     налаштувань бонусів на день нарахування.
   • Строк (правило 4): на наукову — 6 місяців від нарахування; на курсову чи
     диплом — до 31 серпня навчального року, що йде за роком нарахування
     (10.04.2027 → 10.10.2027 і 31.08.2028). «До» — включно.
   • Не нараховується: особистому клієнтові Марка (1.9, Е4-19) і тому, хто на
     день оплати друга був «проблемним» (11.8, Е4-11) — за історією картки.
   • Заморожений (11.8, Е4-11): поки клієнт «проблемний», його купонами
     користуватися не можна, а строк іде далі.
   • Використаний: замовлення з полем coupon { id } (купон у замовленні —
     крок 4 етапу 4); повертається, якщо замовлення скасували до початку
     роботи, воно «не відбулось» або його видалили (Е4-21).
   • Амбасадор (11.4): привів не менше 5 друзів, які оплатили замовлення (з
     налаштувань бонусів); з дня оплати п’ятого. Бонуси амбасадора не діють,
     поки він «проблемний» (Е4-8, 11.8); особистий клієнт — не амбасадор.
   • «На яку суму привів» (Е4-16) — усі оплати зарахованих друзів за всі
     замовлення, гривні й долари окремо.
   • Бонуси не обмінюються на гроші й не передаються (правило 5): у CRM для
     цього немає жодної дії.
   Етап 4, крок 2 (новий файл).
   Етап 5, крок 2а: сума оплат друга («на яку суму») — без гугл-опитувальника під
   ключ (зміна до ТЗ від 17.12.2026).
   Оновлено: 17.12.2026 · Етап 5, крок 2а
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const R = () => NG.rating;
  const WARN_DAYS = 14; // «за 2 тижні згорить купон» (5.2)
  const kd = (iso) => (iso ? U.kyivDay(iso) : '');
  const PROBLEM_ON = ['problem-set', 'problem-auto'];

  /** Рефералка діє, коли завантажено рейтинг і бонуси (стартовий вміст етапу 4). */
  const ready = () => R().ready() && R().has('bonus');

  /** Значення бонусів на дату (з пам’яттю на один розрахунок). */
  function bonusAt(X, day) {
    const k = 'b' + day;
    if (!X.memo.has(k)) X.memo.set(k, R().valuesAt(X.bonus, day));
    return X.memo.get(k) || null;
  }

  // ---------- «Проблемний» на дату (11.8, Е4-11) ----------
  /** Чи був клієнт «проблемним» наприкінці дня day — за історією картки (позначили / CRM позначила / зняли). */
  function problemAt(c, day) {
    const list = (c.history || []).filter((e) => e && e.at && (PROBLEM_ON.includes(e.type) || e.type === 'problem-unset'))
      .map((e) => ({ at: String(e.at), on: e.type !== 'problem-unset' }));
    if (c.problem && c.problem.at) list.push({ at: String(c.problem.at), on: true });
    list.sort((a, b) => a.at.localeCompare(b.at));
    let on = false;
    list.forEach((e) => { if (kd(e.at) <= day) on = e.on; });
    return on;
  }

  // ---------- Строки купона (11.6, правило 4) ----------
  /** До якого дня діє купон на курсову чи диплом: кінець навчального року, що йде за роком нарахування. md — 'ММ-ДД' (31 серпня — '08-31'). */
  function courseUntil(day, md) {
    const y = Number(day.slice(0, 4));
    let end = `${y}-${md}`;
    if (end < day) end = `${y + 1}-${md}`; // кінець навчального року нарахування
    return `${Number(end.slice(0, 4)) + 1}-${md}`;
  }
  /** До якого дня діє купон на наукову: стільки місяців від нарахування. */
  const scienceUntil = (day, months) => U.addMonths(day, Number(months) || 0);

  // ---------- Купон у замовленні (крок 4; Е4-12, Е4-21) ----------
  const couponId = (friendId) => 'kp_' + friendId;
  /** Замовлення, у якому використано купон id; null — не використано (або повернувся, Е4-21). */
  function usedIn(id, X) {
    if (!X.memo.has('used')) {
      const m = new Map();
      X.orders.forEach((o) => {
        const k = o.coupon && o.coupon.id;
        if (!k || o.status === 'failed' || (o.status === 'cancelled' && !o.cancelledAfterStart)) return;
        const prev = m.get(k);
        if (!prev || String(o.recordDate || '') < String(prev.recordDate || '')) m.set(k, o);
      });
      X.memo.set('used', m);
    }
    const o = X.memo.get('used').get(id);
    return o ? { orderId: o.id, date: o.recordDate || kd(o.createdAt) } : null;
  }

  // ---------- Друзі й купони ----------
  /** Оплати клієнта за всі замовлення: { UAH, USD } (Е4-16). */
  function paidOf(fid, X) {
    const sum = { UAH: 0, USD: 0 };
    (X.byClient.get(fid) || []).filter((o) => o.kind !== 'survey').forEach((o) => (o.payments || []).forEach((p) => {
      if (p && sum[p.currency] != null) sum[p.currency] = Math.round((sum[p.currency] + (Number(p.amount) || 0)) * 100) / 100;
    }));
    return sum;
  }

  /** Стан купона на X.today: active | course (лише на курсову чи диплом) | frozen | used | expired. */
  function stateOf(k, owner, today) {
    if (k.used) return 'used';
    if (today > k.course.until) return 'expired';
    if (owner && owner.problem) return 'frozen';
    if (today > k.science.until) return 'course';
    return 'active';
  }

  /** Купон за друга f, нарахований клієнтові c на день day — або { none: 'personal' | 'problem' | 'nobonus' }. */
  function couponFor(c, f, day, X) {
    if (c.personal) return { none: 'personal' };
    if (problemAt(c, day)) return { none: 'problem' };
    const b = bonusAt(X, day);
    if (!b || !b.coupon) return { none: 'nobonus' };
    const k = {
      id: couponId(f.id), ownerId: c.id, friendId: f.id, date: day,
      science: { pct: Number(b.coupon.sciencePct) || 0, until: scienceUntil(day, b.coupon.scienceMonths) },
      course: { addons: Number(b.coupon.addons) || 0, respondentsAs: Number(b.coupon.respondentsAs) || 0, until: courseUntil(day, b.coupon.courseUntil || '08-31') }
    };
    k.used = usedIn(k.id, X);
    k.state = stateOf(k, c, X.today);
    k.frozen = k.state === 'frozen';
    k.left = !k.used && X.today <= k.course.until;
    return k;
  }

  /**
   * Друзі клієнта c — ті, у чиїх картках «Хто порекомендував» = c:
   * [{ friend, ok, setDay, paidDay, paid { UAH, USD }, coupon | null, none }] — від найновішого запису.
   */
  function friendsOf(c, Xin) {
    const X = Xin || R().context();
    const key = 'f' + c.id;
    if (X.memo.has(key)) return X.memo.get(key);
    const out = (X.friends.get(c.id) || []).filter((f) => f && !f.deletedAt).map((f) => {
      const r = R().referral(f, X);
      const x = { friend: f, ok: !!r.ok, setDay: kd(r.setAt) || kd(f.createdAt), paidDay: r.ok && r.paidDay && r.paidDay <= X.today ? r.paidDay : '', paid: paidOf(f.id, X), coupon: null, none: '' };
      if (x.paidDay) {
        const k = couponFor(c, f, x.paidDay, X);
        if (k.none) x.none = k.none; else x.coupon = k;
      }
      return x;
    }).sort((a, b) => String(b.setDay).localeCompare(String(a.setDay)));
    X.memo.set(key, out);
    return out;
  }

  /** Купони клієнта — від найновішого. */
  function couponsOf(c, X) {
    return friendsOf(c, X).map((x) => x.coupon).filter(Boolean).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  }

  /** Амбасадор (11.4): { is, active (діють бонуси), need, count, since } або null — особистий клієнт чи бонусів ще немає. */
  function ambassador(c, Xin) {
    const X = Xin || R().context();
    if (!c || c.personal || !X.bonus || !X.bonus.base) return null;
    const days = friendsOf(c, X).filter((x) => x.ok && x.paidDay).map((x) => x.paidDay).sort();
    const need = Number((bonusAt(X, X.today) || {}).ambassadorFriends) || 0;
    const is = need > 0 && days.length >= need;
    return { is, active: is && !c.problem, need, count: days.length, since: is ? days[need - 1] : '' };
  }

  /** Підсумок клієнта для «Рефералки»: друзі, на яку суму, купони, амбасадор. */
  function summary(c, Xin) {
    const X = Xin || R().context();
    const fr = friendsOf(c, X);
    const counted = fr.filter((x) => x.ok);
    const sum = { UAH: 0, USD: 0 };
    counted.forEach((x) => { sum.UAH += x.paid.UAH; sum.USD += x.paid.USD; });
    sum.UAH = Math.round(sum.UAH * 100) / 100;
    sum.USD = Math.round(sum.USD * 100) / 100;
    const ks = couponsOf(c, X);
    return {
      client: c, friends: fr, counted: counted.length, notCounted: fr.length - counted.length, paidCount: counted.filter((x) => x.paidDay).length, sum,
      coupons: { total: ks.length, used: ks.filter((k) => k.used).length, left: ks.filter((k) => k.left).length, frozen: ks.filter((k) => k.left && c.problem).length },
      amb: ambassador(c, X)
    };
  }

  /** Хто рекомендує: клієнти, у яких є друзі, — від того, хто привів найбільше друзів, які оплатили. */
  function referrers(Xin) {
    const X = Xin || R().context();
    const out = [];
    X.friends.forEach((list, id) => {
      const c = X.byId.get(id);
      if (!c || c.deletedAt || !list.some((f) => !f.deletedAt)) return;
      out.push(summary(c, X));
    });
    return out.sort((a, b) => b.paidCount - a.paidCount || b.counted - a.counted || b.sum.USD - a.sum.USD || b.sum.UAH - a.sum.UAH ||
      NG.clients.fullName(a.client).localeCompare(NG.clients.fullName(b.client), 'uk'));
  }

  /** Усі купони: [{ k, owner }] — від найновішого. */
  function allCoupons(Xin) {
    const X = Xin || R().context();
    const out = [];
    referrers(X).forEach((s) => couponsOf(s.client, X).forEach((k) => out.push({ k, owner: s.client })));
    return out.sort((a, b) => b.k.date.localeCompare(a.k.date) || a.k.id.localeCompare(b.k.id));
  }

  // ---------- Історія ----------
  const RANK = { recommended: 1, coupon: 2, ambassador: 3, used: 4, scienceEnd: 5, expired: 6 };
  /** Події рефералки (усіх клієнтів або лише ownerId) — від найновішої. */
  function history(Xin, ownerId) {
    const X = Xin || R().context();
    const out = [];
    const add = (e) => { if (e.date && e.date <= X.today) out.push(e); };
    referrers(X).forEach((s) => {
      const c = s.client;
      if (ownerId && c.id !== ownerId) return;
      s.friends.forEach((x) => {
        add({ type: 'recommended', date: x.setDay, ownerId: c.id, friendId: x.friend.id, ok: x.ok });
        if (x.paidDay) add({ type: 'coupon', date: x.paidDay, ownerId: c.id, friendId: x.friend.id, coupon: x.coupon, none: x.none });
        const k = x.coupon;
        if (!k) return;
        if (k.used) add({ type: 'used', date: k.used.date, ownerId: c.id, friendId: x.friend.id, coupon: k });
        else {
          add({ type: 'scienceEnd', date: U.addDays(k.science.until, 1), ownerId: c.id, friendId: x.friend.id, coupon: k });
          add({ type: 'expired', date: U.addDays(k.course.until, 1), ownerId: c.id, friendId: x.friend.id, coupon: k });
        }
      });
      if (s.amb && s.amb.is) add({ type: 'ambassador', date: s.amb.since, ownerId: c.id, need: s.amb.need });
    });
    return out.sort((a, b) => b.date.localeCompare(a.date) || RANK[b.type] - RANK[a.type]);
  }

  // ---------- Сповіщення (5.2) ----------
  /**
   * Купони, у яких за 2 тижні (і менше) скінчиться строк — окремо на наукову і на курсову чи диплом:
   * [{ k, owner, kind: 'science' | 'course', until, left (днів), frozen }]. Використані — ні.
   */
  function expiring(Xin) {
    const X = Xin || R().context();
    const out = [];
    allCoupons(X).forEach(({ k, owner }) => {
      if (k.used) return;
      ['science', 'course'].forEach((kind) => {
        const until = k[kind].until;
        const left = U.daysBetween(X.today, until);
        if (left >= 0 && left <= WARN_DAYS) out.push({ k, owner, kind, until, left, frozen: !!owner.problem });
      });
    });
    return out;
  }

  // ---------- Тексти ----------
  const STATES = { active: 'чинний', course: 'лише на курсову чи диплом', frozen: 'заморожено', used: 'використано', expired: 'згорів' };
  const stateLabel = (s) => STATES[s] || s;
  /** «2 add-on на вибір (залучення респондентів — за 2)». */
  const addonsText = (k) => `${k.course.addons} ${U.plural(k.course.addons, ['безкоштовний add-on', 'безкоштовні add-on', 'безкоштовних add-on'])} на вибір (залучення респондентів — за ${k.course.respondentsAs})`;
  /** Що дає купон і до якого дня — два рядки. */
  function couponLines(k) {
    return [
      { kind: 'course', what: 'на курсову чи диплом', give: addonsText(k), until: k.course.until },
      { kind: 'science', what: 'на наукову роботу', give: `${R().MINUS}${U.num(k.science.pct)}%`, until: k.science.until }
    ];
  }
  const NONE = {
    personal: 'купон не нараховано: особистий клієнт Марка — бонуси не діють (1.9)',
    problem: 'купон не нараховано: того дня клієнт був «проблемним» (11.8)',
    nobonus: 'купон не нараховано: бонусів ще не було в CRM'
  };
  const noneText = (n) => NONE[n] || '';
  const NOT_COUNTED = 'рекомендацію не зараховано: «Хто порекомендував» заповнили, коли клієнт уже оплачував замовлення (11.6, правило 6)';

  NG.referral = {
    WARN_DAYS, STATES, NOT_COUNTED,
    ready, bonusAt, problemAt, courseUntil, scienceUntil, couponId, usedIn, paidOf, stateOf, couponFor,
    friendsOf, couponsOf, ambassador, summary, referrers, allCoupons, history, expiring,
    stateLabel, addonsText, couponLines, noneText
  };
})(window.NG);
