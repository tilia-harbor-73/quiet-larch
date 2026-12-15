/* ==========================================================================
   js/price/bonus.js — бонуси клієнта в замовленні: купон і безкоштовні add-ons
   (ТЗ 11.3–11.6 — правила 3, 4, 7, 9, 11.7, 11.8, 1.9; рішення Е4-5, Е4-7…Е4-9,
   Е4-11, Е4-12, Е4-21, Е4-26…Е4-28, «Вирішив будівник» а–з кроку 4): лише
   розрахунки, без екранів. Форма — js/orders/form-bonus.js; знижка з купоном —
   js/price/discount.js; ціна без подарованих add-ons — js/price/calc.js.

   • «День» — як у знижках: min(дата запису, сьогодні) (рішення «д» кроку 3).
     Нічого з цього не діє для особистого клієнта Марка (1.9) і для клієнта,
     «проблемного» на цей день (11.3, 11.8; купони заморожено — Е4-11).
   • Причини «безкоштовно» (поле замовлення free { id: причина }) і порядок
     (рішення «д»): add-on, що входить у пакет (12.4а), — не безкоштовний; далі
     gold (золотий) → early (ранній запис) → semester (за семестр) → coupon
     (купон). Пізніша причина не бере add-on, який уже дала раніша.
   • Золотий (11.3, Е4-26, «а»): у кожній курсовій чи дипломі, де правки
     керівника не входять у пакет, — правки безкоштовні (CRM ставить сама).
   • Add-on за семестр (11.3, 11.4, Е4-5, Е4-8, Е4-9, Е4-27, «б», «в», «з»):
     надійному — правки керівника, гугл-опитувальник або позапланове
     надсилання; амбасадору — ще й презентація; залучення респондентів —
     нікому. Золотий без амбасадора — ні. Один на семестр: семестр — за датою
     запису, межі — з налаштувань бонусів (semester { spring, autumn } —
     «записи з»; за замовчуванням 1 лютого й 1 липня: літні записи — до
     осіннього). Використано — є інше замовлення клієнта в тому самому
     семестрі з причиною semester, яке рахується (не в кошику, не «не
     відбулось», не скасоване до початку роботи).
   • Купон (11.4, 11.6 правила 3, 4, 9, «г», «ґ»): підходить, якщо його
     нараховано не пізніше дня й день — не пізніше «діє до» для цього типу
     роботи, і його не використано в іншому замовленні. Кілька — той, що згорить
     найраніше, далі — раніше нарахований. На курсову — add-ons на вибір на
     course.addons «одиниць» (респонденти — за respondentsAs); на наукову —
     −science.pct% у межах ліміту. В екстрений і дуже екстрений період і на
     наукову «дуже терміново» купон не діє й не згорає.
   Етап 4, крок 4 (новий файл). Порція 2: що дав купон у замовленні
   (couponGave, gaveText — для картки замовлення, «Рефералки», картки клієнта
   й копії), безкоштовні add-ons замовлення з причинами (freeList, freeText),
   add-on за семестр клієнта на сьогодні (semesterNow — рядок у «Бонуси й
   купони»).
   Оновлено: 14.12.2026 · Етап 4, крок 4
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const R = () => NG.rating;
  const RF = () => NG.referral;
  const DS = () => NG.discount;
  const W = () => NG.work;

  const SEM_DEFAULT = { spring: '02-01', autumn: '07-01' };
  // Порядок причин після пакета (рішення «д»)
  const REASONS = ['gold', 'early', 'semester', 'coupon'];
  const WHY = { gold: 'золотий клієнт', early: 'ранній запис', semester: 'за семестр', coupon: 'купон' };
  const REF = { gold: '11.3', early: '11.5', semester: '11.3', coupon: '11.4' };
  // Що можна взяти за семестр (11.3; амбасадор — будь-який із 12.5, крім респондентів, Е4-9)
  const SEM_RELIABLE = ['questionnaire', 'revisions', 'extraSend'];
  const SEM_AMB = ['questionnaire', 'revisions', 'extraSend', 'presentation'];
  const COUPON_ADDONS = ['questionnaire', 'revisions', 'respondents', 'extraSend', 'presentation'];

  /** Бонуси діють, коли є рейтинг і бонуси (стартовий вміст етапу 4). */
  const ready = () => !!(DS() && DS().ready());
  const dayOf = (rd, today) => { const t = today || U.today(); const r = rd || t; return r < t ? r : t; };

  // ---------- Семестр (Е4-5, «з») ----------
  const isMd = (x) => typeof x === 'string' && /^\d\d-\d\d$/.test(x);
  /** Межі семестрів на день day: { spring, autumn } ('ММ-ДД' — «записи з»). */
  function bounds(day) {
    const b = R() && R().has('bonus') ? R().valuesAt(R().doc('bonus'), day || U.today()) || {} : {};
    const s = b.semester || {};
    return { spring: isMd(s.spring) ? s.spring : SEM_DEFAULT.spring, autumn: isMd(s.autumn) ? s.autumn : SEM_DEFAULT.autumn };
  }
  /**
   * Семестр за датою запису rd: { id: autumn | spring, year ('2026/27'), from, to } — межі за налаштуваннями на день b.
   * Осінній — від «autumn» до дня перед «spring» наступного року; весняний — від «spring» до дня перед «autumn».
   */
  function semester(rd, b) {
    const bb = b || bounds(rd);
    const y = Number(rd.slice(0, 4));
    const md = rd.slice(5);
    const yy = (a) => `${a}/${String((a + 1) % 100).padStart(2, '0')}`;
    if (md >= bb.autumn) return { id: 'autumn', year: yy(y), from: `${y}-${bb.autumn}`, to: U.addDays(`${y + 1}-${bb.spring}`, -1) };
    if (md < bb.spring) return { id: 'autumn', year: yy(y - 1), from: `${y - 1}-${bb.autumn}`, to: U.addDays(`${y}-${bb.spring}`, -1) };
    return { id: 'spring', year: yy(y - 1), from: `${y}-${bb.spring}`, to: U.addDays(`${y}-${bb.autumn}`, -1) };
  }
  const semName = (s) => (s.id === 'autumn' ? 'осінній' : 'весняний');
  /** «осінній семестр 2026/27, записи 1.07.2026–31.01.2027» — для підказок. */
  const semText = (s) => `${semName(s)} семестр ${s.year}, записи ${dmy(s.from)}–${dmy(s.to)}`;
  /** '2026-07-01' → '1.07.2026' (день без нуля — як у прикладах завдання). */
  const dmy = (iso) => { const [y, m, d] = iso.split('-'); return `${Number(d)}.${m}.${y}`; };

  // ---------- Клієнт на день ----------
  /**
   * Статус клієнта на день day: { off: '' | personal | problem, gold, reliable, amb, X } (X — контекст рейтингу на day).
   * Рівень — за числом рейтингу й межами на day (як у знижках, js/price/discount.js).
   */
  function statusOn(c, day, today) {
    if (!c) return null;
    if (c.personal) return { off: 'personal' };
    if (DS().problemOn(c, day, today || U.today())) return { off: 'problem' };
    const X = R().context({ today: day });
    const r = R().of(c, X);
    const lv = R().levels(X) || {};
    const amb = RF().ambassador(c, X);
    const val = r ? Number(r.value) : null;
    const gold = val != null && lv.gold != null && val >= Number(lv.gold);
    const reliable = !gold && val != null && lv.reliable != null && val >= Number(lv.reliable);
    return { off: '', gold, reliable, amb: !!(amb && amb.is), X };
  }

  // ---------- Add-on за семестр ----------
  /** Інше замовлення клієнта, у якому вже взято add-on за семестр s (або null). v — { id, clientId }. */
  function semesterUsed(v, s) {
    const list = NG.store.list('orders').filter((o) => o.clientId === v.clientId && o.id !== v.id && o.kind === 'course' && DS().counted(o) &&
      Object.keys(o.free || {}).some((k) => o.free[k] === 'semester') && (o.recordDate || '') >= s.from && (o.recordDate || '') <= s.to);
    list.sort((a, b) => String(a.recordDate || '').localeCompare(String(b.recordDate || '')) || String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
    return list[0] || null;
  }

  // ---------- Купон ----------
  /** Скільки «одиниць» купона коштує add-on (респонденти — за respondentsAs). */
  const cost = (id, k) => (id === 'respondents' ? Number(k.course.respondentsAs) || 2 : 1);
  const units = (k) => Number(k.course.addons) || 0;
  /** Купон за id серед купонів клієнта на день (X — контекст рейтингу на day). */
  function couponById(c, id, X) {
    if (!c || !id) return null;
    return RF().couponsOf(c, X).find((k) => k.id === id) || null;
  }
  /**
   * Купони, які підходять до замовлення (рішення «г»): нараховані не пізніше дня (X.today = day), день — не пізніше «діє до»
   * для цього типу роботи, не використані в іншому замовленні. Від того, що згорить найраніше; далі — раніше нарахований, id.
   */
  function couponsFor(v, c, X, day) {
    const kind = v.kind === 'science' ? 'science' : 'course';
    return RF().couponsOf(c, X)
      .filter((k) => (!k.used || k.used.orderId === v.id) && day <= k[kind].until)
      .sort((a, b) => a[kind].until.localeCompare(b[kind].until) || a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  }

  /** Період, у який купон не діє (11.2, 11.6 правило 9, Е4-25): '' | extreme | very | sciVery — зі знімка ціни. */
  function hotOf(v, snap) {
    if (v.kind === 'science') return v.urgency === 'very' ? 'sciVery' : '';
    const s = snap && snap.ok && snap.kind === 'course' ? snap : null;
    if (!s || !s.hot) return '';
    return s.mult != null || s.period === 'very' || s.past ? 'very' : 'extreme';
  }

  /**
   * Що можна дати клієнтові в цьому замовленні. v — значення форми: { id, kind, clientId, recordDate, level, pkg,
   * earlyBonus, free (поточні причини), coupon ({ id, kind } | null), urgency, sciType, … }; opts — { client, today, snap
   * (знімок ціни для екстреного періоду), earlySend (позапланове надсилання — безкоштовне за ранній запис) }.
   * → { ok, off ('' | personal | problem | kind | start | client | pkg), day, inc [id], gold, goldInc, early (id | ''),
   *     sem { who, period, used, choices } | null, coupons [купон], coupon (обраний чи перший) | null, hot,
   *     couponChoices [id] (курсова), st (статус клієнта) }.
   */
  function offer(v, opts) {
    const o = opts || {};
    const res = { ok: false, off: '', day: '', inc: [], gold: false, goldInc: false, early: '', sem: null, coupons: [], coupon: null, hot: '', couponChoices: [] };
    if (!v || (v.kind !== 'course' && v.kind !== 'science')) { res.off = 'kind'; return res; }
    if (!ready()) { res.off = 'start'; return res; }
    const c = o.client !== undefined ? o.client : (v.clientId ? NG.store.get('clients', v.clientId) : null);
    if (!c || c.deletedAt) { res.off = 'client'; return res; }
    const today = o.today || U.today();
    const day = dayOf(v.recordDate, today);
    res.day = day;
    const st = statusOn(c, day, today);
    res.st = st;
    if (st.off) { res.off = st.off; return res; }
    res.hot = hotOf(v, o.snap);
    if (v.kind === 'course') {
      if (!v.level || !v.pkg) { res.off = 'pkg'; return res; }
      res.inc = W().included(v.level, v.pkg);
      // 1) Золотий — правки керівника, якщо не входять у пакет (Е4-26, «а»)
      if (st.gold) {
        if (res.inc.includes('revisions')) res.goldInc = true; else res.gold = true;
      }
      const taken = new Set(res.inc);
      if (res.gold) taken.add('revisions');
      // 2) Ранній запис — позапланове надсилання (11.5)
      if (o.earlySend && !taken.has('extraSend')) { res.early = 'extraSend'; taken.add('extraSend'); }
      // 3) Add-on за семестр — надійний і амбасадор (Е4-27)
      if (st.amb || st.reliable) {
        const per = semester(v.recordDate || day, bounds(day));
        const list = (st.amb ? SEM_AMB : SEM_RELIABLE).filter((id) => !taken.has(id));
        res.sem = { who: st.amb ? 'ambassador' : 'reliable', period: per, used: semesterUsed(v, per), choices: list };
      }
      const semPick = Object.keys(v.free || {}).find((k) => v.free[k] === 'semester');
      if (res.sem && !res.sem.used && semPick && res.sem.choices.includes(semPick)) taken.add(semPick);
      res.couponChoices = COUPON_ADDONS.filter((id) => !taken.has(id));
    }
    // 4) Купон (11.4, рішення «г»)
    res.coupons = couponsFor(v, c, st.X, day);
    const keep = v.coupon && v.coupon.id ? res.coupons.find((k) => k.id === v.coupon.id) : null;
    res.coupon = keep || res.coupons[0] || null;
    res.ok = true;
    return res;
  }

  /**
   * Скільки купон на наукову додасть до знижки (рішення «ґ»): { pct (купона), adds (на скільки зросте знижка, %), sum, limit }.
   * dv — значення для знижки без купона, snap — знімок ціни. null — знижку ще не порахувати.
   */
  function scienceAdds(k, dv, snap, opts) {
    if (!k) return null;
    const d = DS().calc(Object.assign({}, dv, { coupon: null }), snap, opts || {});
    if (!d || !d.ok) return null;
    const p = Number(k.science.pct) || 0;
    const lim = Number(d.limit) || 0;
    const adds = Math.min(d.sum + p, lim) - Math.min(d.sum, lim);
    return { pct: p, adds: Math.round(adds * 100) / 100, sum: d.sum, limit: lim };
  }

  // ---------- Тексти ----------
  const label = (id) => (W().ADDONS.find((a) => a.id === id) || {}).label || id;
  /** «безкоштовно — купон (11.4)»; семестр амбасадора — 11.4. */
  function freeText(why, who) {
    const ref = why === 'semester' && who === 'ambassador' ? '11.4' : REF[why] || '';
    return `${WHY[why] || why}${ref ? ` (${ref})` : ''}`;
  }
  /** «Тест Друг» — хто приніс купон. */
  function friendName(k) {
    const f = k && k.friendId ? NG.store.get('clients', k.friendId) : null;
    return f ? NG.clients.fullName(f) : 'клієнт (видалено)';
  }
  /** Друг за id купона 'kp_<id друга>' (для історії й картки). */
  function friendOfId(id) {
    const fid = String(id || '').replace(/^kp_/, '');
    const f = fid ? NG.store.get('clients', fid) : null;
    return f || null;
  }
  /** Купон замовлення o (за полем coupon) — серед купонів його клієнта на сьогодні; null — не знайдено. */
  function couponOfOrder(o) {
    if (!o || !o.coupon || !o.coupon.id || !RF() || !RF().ready()) return null;
    const c = NG.store.get('clients', o.clientId);
    return c ? couponById(c, o.coupon.id, R().context()) : null;
  }
  const HOT_TEXT = { extreme: 'екстрений період', very: 'дуже екстрений період', sciVery: 'наукова «дуже терміново»' };

  // ---------- Що дав купон і які add-ons безкоштовні (порція 2) ----------
  /**
   * Що дав купон у замовленні o: { kind: course | science, ids [add-on з купона], pct (наукова) } або null — купона немає.
   * Наукова: відсоток — зі знімка знижки (discCalc.coupon чи джерело coupon), інакше — з купона k (якщо передали).
   */
  function couponGave(o, k) {
    if (!o || !o.coupon || !o.coupon.id) return null;
    if (o.coupon.kind === 'science') {
      const d = o.discCalc && o.discCalc.ok ? o.discCalc : null;
      const src = d ? (d.sources || []).find((x) => x && x.k === 'coupon') : null;
      const p = d && d.coupon ? d.coupon.pct : src ? src.pct : k && k.science ? k.science.pct : null;
      return { kind: 'science', ids: [], pct: p == null ? null : Number(p) };
    }
    return { kind: 'course', ids: COUPON_ADDONS.filter((id) => (o.free || {})[id] === 'coupon'), pct: null };
  }
  /**
   * Текст «що дав купон»: курсова — «гугл-опитувальник + правки керівника безкоштовно»; наукова — «−10%»,
   * для «Рефералки» й картки клієнта (sci = true) — «−10% на наукову».
   */
  function gaveText(g, sci) {
    if (!g) return '';
    if (g.kind === 'science') return g.pct != null ? `−${U.num(g.pct)}%` + (sci ? ' на наукову' : '') : 'на наукову';
    return g.ids.length ? g.ids.map(label).join(' + ') + ' безкоштовно' : 'add-ons ще не обрано';
  }
  /** Безкоштовні add-ons замовлення: [{ id, why }] — у порядку add-ons форми (W().ADDONS). */
  function freeList(o) {
    const f = (o && o.free) || {};
    return W().ADDONS.map((a) => a.id).filter((id) => f[id] && WHY[f[id]]).map((id) => ({ id, why: f[id] }));
  }
  /** «правки керівника — золотий клієнт; гугл-опитувальник — купон» (для копії). */
  const freeListText = (o) => freeList(o).map((x) => `${label(x.id)} — ${WHY[x.why]}`).join('; ');

  /**
   * Add-on за семестр клієнта c на день today (картка клієнта, «Бонуси й купони»): null — не надійний і не амбасадор
   * (або особистий, «проблемний», бонусів ще немає); інакше { who, period, used (замовлення | null), addon (id | '') }.
   */
  function semesterNow(c, today) {
    if (!c || c.deletedAt || !ready()) return null;
    const day = today || U.today();
    const st = statusOn(c, day, day);
    if (!st || st.off || !(st.amb || st.reliable)) return null;
    const per = semester(day, bounds(day));
    const used = semesterUsed({ id: null, clientId: c.id }, per);
    const addon = used ? Object.keys(used.free || {}).find((k) => used.free[k] === 'semester') || '' : '';
    return { who: st.amb ? 'ambassador' : 'reliable', period: per, used, addon };
  }

  NG.bonus = {
    SEM_DEFAULT, REASONS, WHY, REF, SEM_RELIABLE, SEM_AMB, COUPON_ADDONS, HOT_TEXT,
    ready, dayOf, bounds, semester, semName, semText, dmy, statusOn, semesterUsed,
    cost, units, couponById, couponOfOrder, couponsFor, hotOf, offer, scienceAdds, label, freeText, friendName, friendOfId,
    couponGave, gaveText, freeList, freeListText, semesterNow
  };
})(window.NG);
