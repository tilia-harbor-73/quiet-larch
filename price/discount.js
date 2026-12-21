/* ==========================================================================
   js/price/discount.js — знижка, яку CRM сама підбирає в замовленні (ТЗ 11.1–11.3,
   11.5, 11.6 — правила 2 і 8, 11.7, 11.8, 13.15, 14.6, 26.2, 26.13, 1.9; рішення
   Е4-7, Е4-8, Е4-13, Е4-19, Е4-20, Е4-22, Е4-24, Е4-25, «Вирішив будівник» а–з
   кроку 3): лише розрахунки, без екранів. Форма — js/orders/form-discount.js,
   картка — js/pages/order-card.js.

   • Джерела знижки у відсотках (числа — налаштування бонусів на дату запису,
     settings/bonus): амбасадор 10% — замість знижки за рівнем (11.4, Е4-8);
     інакше золотий 5% (11.3, рівень за рейтингом на дату запису); друг 5% — на
     перше замовлення, якщо рекомендацію зараховано (11.4, Е4-22, Е4-24); ранній
     запис 5% — курсова чи диплом, клієнт обрав −5% і діє умова 13.2а (11.5); в
     all-inclusive бакалаврської й магістерської — одразу −5% (26.14).
   • Разом — не більше ліміту 15% (11.2, 11.6 правило 2). Купон — крок 4.
   • Від ціни пакета з прайсу, без add-ons і націнок (11.2, 13.15, Е4-13); сума —
     до 0,01; віднімається від ціни з націнками (26.2). У повних пакетах — як
     ціна: теорія — до цілого, емпірика — решта (рішення «а»).
   • Не діє: особистий клієнт Марка (1.9); клієнт «проблемний» на дату запису —
     без бонусів (11.3, 11.8); екстрений і дуже екстрений період (11.2); наукова
     «дуже терміново» (Е4-25, зміна до 11.2 від 12.12.2026).
   • Наукова: ті самі відсотки від ціни з прайсу за терміновістю (без
     презентації); «інше» — від вписаної ціни без презентації (рішення «г»);
     знижку оплачує каса (11.1, 14.6 — у поділі, js/price/split.js).
   • Ціна в іншій валюті, ніж прайс: та сама частка, у пропорції «вписана ціна
     ÷ ціна CRM» (рішення «г»).
   • «Перше замовлення» — у клієнта немає іншого замовлення, крім «не
     відбулось», скасованих до початку роботи й тих, що в кошику (рішення «ґ»).
   • Рівень, амбасадор і «проблемний» — на дату запису; запис у майбутньому — на
     сьогодні (рішення «д»).
   Безкоштовне позапланове надсилання за ранній запис — не знижка: у ліміт не
   рахується (Е4-7); його ніхто не оплачує (11.6 правило 7) — js/price/calc.js.
   Етап 4, крок 4 — купон (11.4, 11.6 правило 3, рішення «ґ»; який купон
   підходить — js/price/bonus.js):
   • курсова чи диплом: add-ons з купона (у знімку ціни free з причиною coupon)
     у відсотках = сума їхніх цін за прайсом ÷ ціна пакета з прайсу (презентація
     — за базовою ціною, Е4-9). Купон діє повністю, навіть понад ліміт; знижки у
     відсотках — лише в межах «місця»: ліміт − відсоток купона (room). Купон сам
     дає ліміт або більше — інші знижки не діють;
   • наукова: купон −10% — ще одне джерело знижки (coupon) у межах ліміту; оплачує
     каса, як і решта знижок наукової;
   • в екстрений і дуже екстрений період, на наукову «дуже терміново», особистому
     й «проблемному» купон не діє (у знімку coupon — null).

   Знімок discCalc зберігається в замовленні (як calc для ціни):
   { v: 1, ok, kind, cur, day, base, from ('list' | 'typed' | 'converted'),
     limit, sources [{ k: ambassador | gold | friend | early | coupon, pct }], sum,
     pct, amount, parts { theory, empirics } | null, off ('' | personal | problem |
     hot), hot ('' | extreme | very | sciVery), first, early { state, until,
     choice, only } | null, coupon { id, kind, pct, sum, list, addons [id] } | null,
     room (етап 4, крок 4) }. Старі знімки без coupon і room читаються, як раніше.
   Етап 4, крок 3 (новий файл).
   Етап 5, крок 2а: на гугл-опитувальник під ключ знижки не діють (calc → kind);
   перше замовлення (знижка другу) — без опитувальників.
   Оновлено: 17.12.2026 · Етап 5, крок 2а
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const R = () => NG.rating;
  const RF = () => NG.referral;
  const PD = () => NG.period;
  const W = () => NG.work;
  const P = () => NG.price;

  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  const num = (x) => (x == null || x === '' || isNaN(Number(x)) ? null : Number(x));
  const ORDER = ['ambassador', 'gold', 'friend', 'early', 'coupon'];
  const SHORT = { ambassador: 'амбасадор', gold: 'золотий', friend: 'друг', early: 'ранній запис', coupon: 'купон' };
  const LONG = { ambassador: 'амбасадор (11.4)', gold: 'золотий клієнт (11.3)', friend: 'друг — перше замовлення (11.4)', early: 'ранній запис (11.5)', coupon: 'купон за друга (11.4)' };
  const EARLY = [
    { id: '', label: 'ще не обрано' },
    { id: 'pct', label: '−5%' },
    { id: 'send', label: 'безкоштовне позапланове надсилання частин' }
  ];

  /** Знижки CRM рахує, коли є рейтинг і бонуси (стартовий вміст етапу 4). */
  const ready = () => !!(RF() && RF().ready());

  /** Замовлення, яке рахується (шкала «Замовлення», 9.3): не в кошику, не «не відбулось», не скасоване до початку роботи. */
  const counted = (o) => !!o && !o.deletedAt && o.status !== 'failed' && !(o.status === 'cancelled' && !o.cancelledAfterStart);

  /** Чи це перше замовлення клієнта (рішення «ґ»): v — значення форми чи замовлення (id — у наявного). */
  function isFirst(v) {
    if (!v || !v.clientId) return false;
    // Гугл-опитувальник під ключ (крок 2а) першим замовленням не рахується: −5% друга чекає на першу роботу
    const others = NG.store.list('orders').filter((o) => o.clientId === v.clientId && o.id !== v.id && counted(o) && o.kind !== 'survey');
    if (!v.id) return !others.length;
    const me = NG.store.get('orders', v.id) || v;
    const rd = v.recordDate || '';
    const ca = String(me.createdAt || '');
    return !others.some((o) => (o.recordDate || '') < rd || ((o.recordDate || '') === rd && String(o.createdAt || '') < ca));
  }

  /** «Проблемний» на день day: за історією картки; сьогодні — ще й поточна позначка. */
  function problemOn(c, day, today) {
    if (!c) return false;
    if (day >= today && c.problem) return true;
    return RF().problemAt(c, day);
  }

  /**
   * Ранній запис (11.5, 13.2а): { applies, state ('' | pending | met | missed | expired), until, only ('pct' — позапланове
   * надсилання вже в пакеті, 26.14) }. opts — { client, today }.
   */
  function early(v, opts) {
    const o = opts || {};
    const out = { applies: false, state: '', until: '', only: '' };
    if (!v || v.kind !== 'course' || !v.level || !v.pkg || !PD() || !PD().ready()) return out;
    const inf = PD().info(v, { client: o.client !== undefined ? o.client : undefined, today: o.today });
    if (!inf || !inf.early) return out;
    out.state = inf.early.state;
    out.until = inf.early.until;
    out.applies = out.state === 'met' || out.state === 'pending';
    out.only = W().included(v.level, v.pkg).includes('extraSend') ? 'pct' : '';
    return out;
  }

  /** Сума вписаних цін (одна ціна або обидві частини) — null, якщо не вписано. */
  function typedTotal(v) {
    if (v.parts && (v.parts.theory || v.parts.empirics) && W().isTwoPart(v)) {
      const a = num((v.parts.theory || {}).price);
      const b = num((v.parts.empirics || {}).price);
      return a == null && b == null ? null : r2((a || 0) + (b || 0));
    }
    return num(v.price);
  }

  /**
   * Знижка CRM для значень v (замовлення чи форма: { id, kind, clientId, recordDate, currency, level, pkg,
   * materialsAt, dueBy, sciType, urgency, presentation, earlyBonus, price, parts }) і знімка ціни snap
   * (js/price/calc.js) або null. opts — { client, today, X (контекст рейтингу) }.
   * → { ok: true, …знімок } або { ok: false, why: 'kind' | 'start' | 'client' | 'wait' }.
   */
  function calc(v, snap, opts) {
    const o = opts || {};
    if (!v || (v.kind !== 'course' && v.kind !== 'science')) return { ok: false, why: 'kind' };
    if (!ready()) return { ok: false, why: 'start' };
    const client = o.client !== undefined ? o.client : (v.clientId ? NG.store.get('clients', v.clientId) : null);
    if (!client || client.deletedAt) return { ok: false, why: 'client' };
    const today = o.today || U.today();
    const s = snap && snap.ok && snap.kind === v.kind ? snap : null;

    // База: ціна пакета з прайсу (наукова — за терміновістю, без презентації)
    let base = null;
    let cur = v.currency || (s ? s.cur : '');
    let from = 'list';
    if (v.kind === 'course') {
      if (!s) return { ok: false, why: 'wait' };
      base = Number(s.list);
      cur = s.cur;
    } else if (!v.urgency) return { ok: false, why: 'wait' };
    else if (s) { base = Number(s.list); cur = s.cur; } else if (v.sciType === 'other') {
      // «Інше» (8.5) — від вписаної ціни без презентації (рішення «г»)
      const typed = num(v.price);
      if (typed == null) return { ok: false, why: 'wait' };
      const pl = P() && P().at ? P().at(v.recordDate || today) : null;
      const pres = v.presentation && pl ? Number(((pl.sciencePresentation || {})[v.urgency])) || 0 : 0;
      base = Math.max(0, r2(typed - pres));
      cur = v.currency || 'UAH';
      from = 'typed';
    } else return { ok: false, why: 'wait' };
    // Ціна в іншій валюті, ніж прайс: та сама частка ціни (рішення «г»)
    if (s && v.currency && v.currency !== s.cur) {
      const typed = typedTotal(v);
      if (typed == null || !(Number(s.total) > 0)) return { ok: false, why: 'wait' };
      base = r2(base * typed / Number(s.total));
      cur = v.currency;
      from = 'converted';
    }

    const rd = v.recordDate || today;
    const day = rd < today ? rd : today;
    const bonus = R().valuesAt(R().doc('bonus'), day) || {};
    const disc = bonus.discounts || {};
    const res = {
      ok: true, v: 1, kind: v.kind, cur, day, base: r2(base), from, limit: Number(bonus.limit) || 0,
      sources: [], sum: 0, pct: 0, amount: 0, parts: null, off: '', hot: '', first: false, early: null, coupon: null, room: 0
    };
    if (v.kind === 'course' && s && s.hot) res.hot = s.mult != null || s.period === 'very' || s.past ? 'very' : 'extreme';
    if (v.kind === 'science' && v.urgency === 'very') res.hot = 'sciVery';

    let X = null;
    if (client.personal) res.off = 'personal';
    else if (problemOn(client, day, today)) res.off = 'problem';
    else {
      X = o.X && o.X.today === day ? o.X : R().context({ today: day });
      const add = (k) => { const p = Number(disc[k]) || 0; if (p > 0) res.sources.push({ k, pct: p }); };
      const amb = RF().ambassador(client, X);
      if (amb && amb.is) add('ambassador');
      else {
        const r = R().of(client, X);
        const lv = R().levels(X) || {};
        if (r && lv.gold != null && r.value >= Number(lv.gold)) add('gold');
      }
      res.first = isFirst(v);
      if (res.first && R().referral(client, X).ok) add('friend');
      if (v.kind === 'course') {
        const es = early(v, { client, today });
        if (es.state) res.early = { state: es.state, until: es.until, choice: v.earlyBonus || '', only: es.only };
        if (es.applies && (es.only === 'pct' || v.earlyBonus === 'pct')) add('early');
      }
      if (res.hot) res.off = 'hot';
      // Купон (етап 4, крок 4): лише коли знижки діють (11.2, 11.6 правило 9)
      else if (v.coupon && v.coupon.id) couponIn(res, v, s, client, X);
    }
    res.sources.sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k));
    res.sum = res.sources.reduce((a, x) => a + x.pct, 0);
    // Місце для знижок у відсотках: ліміт мінус купон на курсову (11.6 правило 3); рахуємо з неокругленим відсотком
    res.room = res.coupon && res.coupon.kind === 'course' ? Math.max(0, res.limit - res.coupon.pct) : res.limit;
    res.pct = res.off ? 0 : Math.min(res.sum, res.room);
    res.amount = r2(res.base * res.pct / 100);
    if (v.kind === 'course' && s && s.two) {
      const T = Number((s.ratio || {}).theory) || 0;
      const E = Number((s.ratio || {}).empirics) || 0;
      const th = T + E > 0 ? Math.round(r2(res.amount * T / (T + E))) : 0;
      res.parts = { theory: th, empirics: r2(res.amount - th) };
    }
    return res;
  }

  /**
   * Купон у розрахунку знижки (етап 4, крок 4). Курсова: add-ons з купона — у знімку ціни free (why: coupon), відсоток =
   * їхні ціни за прайсом ÷ ціна пакета з прайсу. Наукова: −pct% купона — джерело знижки в межах ліміту (11.6 правило 3).
   */
  function couponIn(res, v, s, client, X) {
    if (v.kind === 'course') {
      if (!s) return;
      const free = s.free || {};
      const ids = Object.keys(free).filter((id) => free[id] && free[id].why === 'coupon');
      if (!ids.length) return;
      const lp = Number(s.list) || 0;
      const sum = r2(ids.reduce((a, id) => a + (Number(free[id].list) || 0), 0));
      res.coupon = { id: v.coupon.id, kind: 'course', pct: lp > 0 ? sum / lp * 100 : 0, sum, list: lp, addons: ids };
      return;
    }
    const k = RF().couponsOf(client, X).find((x) => x.id === v.coupon.id);
    const p = k ? Number(k.science.pct) || 0 : 0;
    if (!(p > 0)) return;
    res.sources.push({ k: 'coupon', pct: p });
    res.coupon = { id: v.coupon.id, kind: 'science', pct: p, sum: r2(res.base * p / 100), list: res.base, addons: [] };
  }

  /** Сума знижки, яку CRM ставить у поле: '' — одна ціна, theory / empirics — частини (null — поля немає). */
  function amountOf(d, k) {
    if (!d || !d.ok) return null;
    if (k === 'theory' || k === 'empirics') return d.parts ? d.parts[k] : null;
    return d.parts ? null : d.amount;
  }

  // ---------- Тексти ----------
  const money = (x, cur) => U.money(x, cur);
  const pctText = (n) => U.num(r2(n)) + '%';
  const list = (d) => d.sources.map((x) => `${SHORT[x.k]} ${pctText(x.pct)}`).join(' + ');
  const hotText = (d) => (d.hot === 'sciVery' ? 'наукова «дуже терміново» (зміна до 11.2 від 12.12.2026)' : d.hot === 'very' ? 'дуже екстрений період (11.2)' : 'екстрений період (11.2)');
  const fromText = (d) => (d.from === 'typed' ? `від ${money(d.base, d.cur)} (вписана ціна без презентації)`
    : d.from === 'converted' ? `від ${money(d.base, d.cur)} (ціна з прайсу, перерахована у валюту замовлення)` : `від ${money(d.base, d.cur)} з прайсу`);

  /** Купон на курсову зменшує місце для знижок у відсотках (11.6 правило 3). */
  const courseCoupon = (d) => !!(d && d.coupon && d.coupon.kind === 'course');
  const ADDON = (id) => ((NG.work && NG.work.ADDONS.find((a) => a.id === id)) || {}).label || id;
  /** Склад знижки коротко — для поля «за що»: «золотий 5%», «амбасадор 10% + ранній запис 5%», «золотий 5% → 2,5% разом із купоном». */
  function forText(d) {
    if (!d || !d.ok || !(d.amount > 0)) return '';
    const s = list(d);
    if (d.sum > d.pct) return courseCoupon(d) && d.room < d.limit ? `${s} → ${pctText(d.pct)} разом із купоном` : `${s} → ліміт ${pctText(d.limit)}`;
    return s;
  }

  /** Рядки «як порахована знижка»: [{ k, text }]. */
  function explain(d) {
    if (!d || !d.ok) return [];
    const out = [];
    if (d.off === 'personal') return [{ k: 'off', text: 'Знижки й бонуси не діють: особистий клієнт Марка (1.9).' }];
    if (d.off === 'problem') return [{ k: 'off', text: 'Знижки й бонуси не діють: клієнт проблемний (11.3, 11.8).' }];
    if (d.off === 'hot') {
      out.push({ k: 'off', text: `Знижки не діють: ${hotText(d)}.` + (d.sources.length ? ` Інакше було б: ${list(d)}.` : '') });
    } else if (courseCoupon(d)) {
      // Купон на курсову (11.6 правило 3): діє повністю; знижки у відсотках — у межах ліміту разом із ним
      const c = d.coupon;
      const usd = (x) => U.money(x, 'USD');
      out.push({ k: 'coupon', text: `Купон: ${c.addons.map(ADDON).join(' + ')} — безкоштовно (${usd(c.sum)} = ${pctText(c.pct)} від ${usd(c.list)} з прайсу); діє повністю (11.6, правило 3).` });
      if (d.sources.length && !(d.room > 0)) {
        out.push({ k: 'off', text: `Інші знижки не діють: купон сам дає ${pctText(c.pct)} — це ${pctText(d.limit)} або більше (11.6, правило 3). Інакше було б: ${list(d)}.` });
      } else if (d.sources.length && d.pct > 0) {
        let text;
        if (d.sum > d.pct) text = `Знижка ${pctText(d.pct)} ${fromText(d)} = ${money(d.amount, d.cur)}: ${list(d)}, діє ${pctText(d.pct)} — разом із купоном не більше ${pctText(d.limit)} (11.6, правило 3)`;
        else if (d.sources.length === 1) text = `Знижка ${pctText(d.pct)} ${fromText(d)} = ${money(d.amount, d.cur)} — ${LONG[d.sources[0].k]}`;
        else text = `Знижка ${pctText(d.pct)} ${fromText(d)} = ${money(d.amount, d.cur)}: ${list(d)}`;
        out.push({ k: 'disc', text });
        if (d.parts) out.push({ k: 'parts', text: `Теорія ${money(d.parts.theory, d.cur)}, емпірика ${money(d.parts.empirics, d.cur)} (як ціна: теорія — до цілого, емпірика — решта)` });
      }
    } else if (d.sources.length && d.pct > 0) {
      const sci = d.kind === 'science' ? '; оплачує каса (11.1)' : '';
      let text;
      if (d.sources.length === 1) text = `Знижка ${pctText(d.pct)} ${fromText(d)} = ${money(d.amount, d.cur)} — ${LONG[d.sources[0].k]}${sci}`;
      else if (d.sum > d.pct) text = `Знижка ${pctText(d.pct)} ${fromText(d)} = ${money(d.amount, d.cur)}: ${list(d)} = ${pctText(d.sum)}, діє ${pctText(d.pct)} — ліміт (11.6)${sci}`;
      else text = `Знижка ${pctText(d.pct)} ${fromText(d)} = ${money(d.amount, d.cur)}: ${list(d)}${sci}`;
      out.push({ k: 'disc', text });
      if (d.parts) out.push({ k: 'parts', text: `Теорія ${money(d.parts.theory, d.cur)}, емпірика ${money(d.parts.empirics, d.cur)} (як ціна: теорія — до цілого, емпірика — решта)` });
    }
    const e = d.early;
    if (e && d.off !== 'hot') {
      const early = d.sources.some((x) => x.k === 'early');
      if (early && e.state === 'pending') out.push({ k: 'early', text: `Бонус за ранній запис діє, якщо тема й методичка надійдуть до ${U.dateShort(e.until)} (13.2а).` });
      if (!early && !e.only && (e.state === 'met' || e.state === 'pending') && e.choice === 'send') {
        out.push({ k: 'early', text: 'Бонус за ранній запис: безкоштовне позапланове надсилання частин (11.5) — не знижка, у ліміт 15% не рахується' + (e.state === 'pending' ? `; діє, якщо тема й методичка надійдуть до ${U.dateShort(e.until)} (13.2а).` : '.') });
      }
      if (!e.only && (e.state === 'met' || e.state === 'pending') && !e.choice) {
        out.push({ k: 'early-choose', text: 'Бонус за ранній запис ще не обрано: −5% або безкоштовне позапланове надсилання частин (11.5).' });
      }
    }
    return out;
  }

  /** Чому CRM не рахує знижку. */
  function whyText(r) {
    if (!r || r.ok) return '';
    return {
      start: 'Знижку CRM порахує, коли в ній буде стартовий вміст етапу 4 (Налаштування → Копії); поки — вручну.',
      client: 'Знижку CRM порахує, коли буде обрано клієнта.',
      wait: 'Знижку CRM порахує разом із ціною.'
    }[r.why] || '';
  }

  /**
   * До сплати зі знижкою (варіанти строку, 13.20, Е4-23): c — розрахунок ціни варіанта (js/price/calc.js),
   * dsc — { amount } або { parts { theory, empirics } } (знижка не залежить від строку). Кожна частина — вниз до цілого (26.2).
   */
  function payable(c, dsc) {
    if (!c || !c.ok) return null;
    const one = (price, x) => Math.max(0, Math.floor(r2(Number(price) - (Number(x) || 0)) + 1e-9));
    if (c.parts) {
      const p = (dsc && dsc.parts) || {};
      return one(c.parts.theory, p.theory) + one(c.parts.empirics, p.empirics);
    }
    return one(c.total, dsc ? dsc.amount : 0);
  }

  NG.discount = { EARLY, ORDER, SHORT, ready, counted, isFirst, problemOn, early, calc, amountOf, forText, explain, whyText, payable };
})(window.NG);
