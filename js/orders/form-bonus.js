/* ==========================================================================
   js/orders/form-bonus.js — блок «Бонуси клієнта» у формі замовлення (ТЗ 11.3–
   11.5, 11.6 — правила 3, 7, 9, 11.7; рішення Е4-5, Е4-7…Е4-9, Е4-12, Е4-21,
   Е4-26…Е4-28, «Вирішив будівник» а–з кроку 4). Розрахунок — js/price/bonus.js.
   Блок стоїть під «Бонусом за ранній запис» (курсова чи диплом) або під
   терміновістю (наукова); для особистого клієнта Марка й «проблемного» його
   немає (там знижка пише «Знижки й бонуси не діють…»).
   • Золотий: «Правки керівника — безкоштовно: золотий клієнт (11.3).» — CRM
     ставить сама (галочка add-on стоїть і заблокована).
   • Add-on за семестр — надійному й амбасадору: CRM лише пропонує; «не
     використано» за замовчуванням; уже використано в цьому семестрі — рядок із
     посиланням на замовлення.
   • Купон — «Використати купон за друга …»: на курсову — add-ons на вибір із
     лічильником «Обрано N з M»; на наукову — −10% від ціни з прайсу (оплачує
     каса). Не діє — галочка заблокована з причиною. Купон і add-on за семестр
     можна обрати, змінити чи прибрати й пізніше в «Редагувати» (Е4-28).
   • Пізніша причина «безкоштовно» не бере add-on ранішої (пакет → золотий →
     ранній запис → семестр → купон); якщо раніша забрала вже обраний — вибір
     знімається, і форма про це пише. Купон перестав діяти (екстрений період,
     наукова «дуже терміново», інші знижки вже дають ліміт) — CRM знімає купон і
     його add-ons і пише про це (рішення «е»); платними їх ставлять лише вручну.
   • У «Редагувати» записане лишається, доки не змінили клієнта, дату запису,
     тип, рівень чи пакет (як ціна й знижка).
   Етап 4, крок 4 (новий файл).
   Оновлено: 13.12.2026 · Етап 4, крок 4
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const F = NG.form;
  const U = NG.utils;
  const B = () => NG.bonus;

  const MINUS = '−';
  const pct = (n) => U.num(Math.round(Number(n) * 100) / 100) + '%';
  const BY = { pkg: 'входить у пакет', gold: 'безкоштовний — золотий клієнт (11.3)', early: 'безкоштовний — ранній запис (11.5)', semester: 'безкоштовний — за семестр (11.3)' };

  /**
   * ctx: { edit, o (наявне замовлення), kind(), client(), values() (значення форми з id), earlySend() (надсилання — за
   * ранній запис), price() (знімок ціни CRM), discValues() (для купона на наукову), setAddon(id, on), drawAddons(), onChange() }.
   * → { el, field, refresh(), free(), coupon(), who(), validate(err) }
   */
  function controller(ctx) {
    const o = ctx.o || null;
    const sf = (o && o.free) || {};
    let gold = sf.revisions === 'gold';
    let sem = Object.keys(sf).find((k) => sf[k] === 'semester') || '';
    let cPicks = B().COUPON_ADDONS.filter((k) => sf[k] === 'coupon');
    let couponOn = !!(o && o.coupon && o.coupon.id);
    let couponId = couponOn ? o.coupon.id : '';
    let notes = [];
    let off = null;
    let startSig = null;
    let changed = !ctx.edit;
    let lastKey = null;
    let drawn = null;
    let lastOut = null;

    const el = h('div', { class: 'bonus-form field-wide', hidden: true, 'aria-live': 'polite' });
    const couponWrap = h('div', { class: 'bonus-coupon' });
    const fCoupon = F.field({ control: couponWrap, wide: true, className: 'bonus-coupon-field' });

    const kindNow = () => ctx.kind();
    /** Безкоштовні add-ons від цього блоку (без раннього запису): { id: gold | semester | coupon }. */
    function free() {
      if (kindNow() !== 'course') return {};
      const out = {};
      if (gold) out.revisions = 'gold';
      if (sem && !out[sem]) out[sem] = 'semester';
      if (couponOn) cPicks.forEach((id) => { if (!out[id]) out[id] = 'coupon'; });
      return out;
    }
    const coupon = () => (couponOn && couponId ? { id: couponId, kind: kindNow() === 'science' ? 'science' : 'course' } : null);
    const who = () => (off && off.sem ? off.sem.who : '');
    const reset = () => { gold = false; sem = ''; cPicks = []; couponOn = false; couponId = ''; };
    const couponObj = () => {
      if (!off || !off.ok) return null;
      if (couponOn) return off.coupons.find((k) => k.id === couponId) || null;
      return off.coupon;
    };
    const kk = () => (kindNow() === 'science' ? 'science' : 'course');
    /** Купон на наукову: скільки він додасть (рішення «ґ»). */
    function sciAdds(k) {
      if (!k || kindNow() !== 'science') return null;
      return B().scienceAdds(k, ctx.discValues(), ctx.price(), { client: ctx.client() || null });
    }

    /** Add-ons, які вже дали раніші причини: { id: pkg | gold | early }. */
    function takenBy() {
      const t = {};
      (off.inc || []).forEach((id) => { t[id] = 'pkg'; });
      if (gold && !t.revisions) t.revisions = 'gold';
      if (ctx.earlySend() && !t.extraSend) t.extraSend = 'early';
      return t;
    }
    function dropCoupon(text) {
      const had = kindNow() === 'course' && cPicks.length > 0;
      if (text) notes.push(`Купон знято: ${text}. Він лишається на інше замовлення.` + (had ? ' Add-ons з купона теж знято — якщо клієнт хоче їх платно, постав галочки.' : ''));
      couponOn = false; couponId = ''; cPicks = [];
    }

    /** Перерахувати, що можна дати. → true, якщо змінились безкоштовні add-ons чи купон. */
    function refresh() {
      const kind = kindNow();
      const v = ctx.values();
      const key = kind + '|' + (v.clientId || '');
      if (lastKey !== null && key !== lastKey) { reset(); notes = []; }
      lastKey = key;
      const s = JSON.stringify([kind, v.clientId, v.recordDate, v.level, v.pkg]);
      if (startSig === null) startSig = s;
      changed = !ctx.edit || s !== startSig;
      const keep = ctx.edit && !changed;
      const ask = () => B().offer(Object.assign({}, v, { free: free(), coupon: coupon() }), { client: ctx.client() || null, snap: ctx.price(), earlySend: ctx.earlySend() });
      const state = () => JSON.stringify([gold, sem, cPicks, couponOn, couponId]);
      const st0 = state();
      off = ask();
      if (!off.ok) {
        if (!keep) reset();
      } else {
        if (!keep) gold = !!off.gold;
        // Раніша причина забирає add-on (рішення «д»)
        const taken = takenBy();
        if (sem && taken[sem]) { notes.push(`Add-on за семестр знято: «${B().label(sem)}» тепер ${BY[taken[sem]]}. Можна обрати інший.`); sem = ''; }
        if (sem) taken[sem] = 'semester';
        cPicks.filter((id) => taken[id]).forEach((id) => notes.push(`З купона знято add-on «${B().label(id)}»: він тепер ${BY[taken[id]]}. Можна дообрати інший.`));
        cPicks = cPicks.filter((id) => !taken[id]);
        if (!keep) {
          if (sem && (!off.sem || off.sem.used || !off.sem.choices.includes(sem))) sem = '';
          if (couponOn && !off.coupons.some((k) => k.id === couponId)) dropCoupon('на дату запису він не діє');
        }
        // Екстрений період, наукова «дуже терміново» (рішення «е»); наукова — інші знижки вже дають ліміт (рішення «ґ»)
        if (couponOn && off.hot) dropCoupon(`${B().HOT_TEXT[off.hot]} (11.6, правило 9)`);
        if (couponOn && kind === 'science') {
          const a = sciAdds(couponObj());
          if (a && a.adds <= 0) dropCoupon(`інші знижки вже дають ${pct(a.limit)} (11.6, правило 3)`);
        }
        // Вибір змінився — що можна обрати, порахувати ще раз (напр., add-on, знятий із семестру, — знову для купона)
        if (state() !== st0) off = ask();
      }
      const was = drawn;
      const now = free();
      const before = was || {};
      Object.keys(Object.assign({}, before, now)).forEach((id) => {
        if (now[id] && !before[id]) ctx.setAddon(id, true);
        // Зняли подарунок — галочку знято; якщо add-on тепер дає ранній запис — галочка лишається
        else if (!now[id] && before[id] && !(id === 'extraSend' && ctx.earlySend())) ctx.setAddon(id, false);
      });
      const sig = JSON.stringify([now, coupon()]);
      drawn = now;
      draw();
      const moved = was === null || sig !== lastOut;
      lastOut = sig;
      if (moved) ctx.drawAddons();
      return moved;
    }

    // ---------- Блок ----------
    function semBlock() {
      const S = off.sem;
      const whoText = S.who === 'ambassador' ? 'Амбасадор' : 'Надійний клієнт';
      const hint = `${whoText} — 1 безкоштовний add-on за семестр (${B().semName(S.period)} семестр ${S.period.year}, записи ${B().dmy(S.period.from)}–${B().dmy(S.period.to)}). Не знижка: у ліміт 15% не рахується, і ніхто його не оплачує (11.6).`;
      if (!sem && S.used) {
        const u = S.used;
        return h('div', { class: 'bonus-line bonus-sem-used', dataset: { order: u.id } }, 'Безкоштовний add-on за цей семестр уже використано: ',
          h('a', { href: '#/orders/' + u.id }, NG.work.workLabel(u) + ' · записано ' + U.dateShort(u.recordDate)), '.');
      }
      const ids = S.choices.slice();
      if (sem && !ids.includes(sem)) ids.push(sem);
      if (!ids.length) return h('div', { class: 'bonus-line bonus-sem-none muted' }, 'Усі add-ons, які можна взяти безкоштовно, уже входять у пакет або безкоштовні.');
      const sel = F.select({ name: 'semesterAddon', value: sem, empty: 'не використано', options: B().COUPON_ADDONS.filter((id) => ids.includes(id)).map((id) => ({ id, label: B().label(id) })) });
      sel.addEventListener('change', () => { sem = sel.value; notes = []; ctx.onChange(); });
      return F.field({ label: 'Безкоштовний add-on за семестр', control: sel, hint, wide: true, className: 'bonus-sem' }).el;
    }

    function couponBlock() {
      const k = couponObj();
      if (!k) return null;
      const kind = kindNow();
      const until = k[kk()].until;
      const box = F.checkbox({ name: 'useCoupon', label: `Використати купон за друга ${B().friendName(k)}`, checked: couponOn, hint: `діє до ${U.dateShort(until)}` });
      let why = '';
      const a = kind === 'science' ? sciAdds(k) : null;
      if (!couponOn) {
        if (off.hot) why = `Купон не діє: ${B().HOT_TEXT[off.hot]} (11.6, правило 9). Він не згорає — лишається на інше замовлення, чинний до ${U.dateShort(until)}.`;
        else if (kind === 'science' && a && a.adds <= 0) why = `Купон нічого не додасть: інші знижки вже дають ${pct(a.limit)} (11.6, правило 3).`;
        else if (kind === 'course' && !off.couponChoices.length) why = 'Купон тут нічого не дасть: усі add-ons уже входять у пакет або безкоштовні.';
      }
      if (why) { box.input.disabled = true; box.classList.add('is-blocked'); }
      box.input.addEventListener('change', () => {
        couponOn = box.input.checked;
        couponId = couponOn ? k.id : '';
        if (!couponOn) cPicks = [];
        notes = [];
        fCoupon.setError('');
        ctx.onChange();
      });
      const out = [box];
      if (why) out.push(h('div', { class: 'bonus-why warn-line' }, why));
      if (couponOn && kind === 'course') {
        const total = B().units(k);
        const used = cPicks.reduce((s, id) => s + B().cost(id, k), 0);
        const left = total - used;
        const ids = B().COUPON_ADDONS.filter((id) => off.couponChoices.includes(id) || cPicks.includes(id));
        out.push(h('div', { class: 'bonus-picks addon-list' }, ids.map((id) => {
          const c = B().cost(id, k);
          const on = cPicks.includes(id);
          const cb = F.checkbox({ name: 'coupon-' + id, label: B().label(id), checked: on, hint: id === 'respondents' ? `рахується за ${c}` : null });
          if (!on && c > left) { cb.input.disabled = true; cb.classList.add('is-blocked'); }
          cb.input.addEventListener('change', () => {
            cPicks = cb.input.checked ? B().COUPON_ADDONS.filter((x) => x === id || cPicks.includes(x)) : cPicks.filter((x) => x !== id);
            notes = [];
            fCoupon.setError('');
            ctx.onChange();
          });
          return cb;
        })));
        out.push(h('div', { class: 'bonus-count', dataset: { used: String(used), total: String(total) } }, `Обрано ${used} з ${total}`));
        out.push(h('div', { class: 'field-hint' }, 'Купон іде на це замовлення цілком: невикористаний add-on можна дообрати тут пізніше, на інше замовлення він не переходить (Е4-12).'));
      }
      if (couponOn && kind === 'science') {
        out.push(h('div', { class: 'bonus-line bonus-sci' }, `Купон: ${MINUS}${pct(k.science.pct)} від ціни з прайсу, оплачує каса (11.1).`));
        if (a && a.adds > 0 && a.adds < a.pct) out.push(h('div', { class: 'bonus-why warn-line bonus-sci-less' }, `Разом з іншими знижками — не більше ${pct(a.limit)}: купон додасть лише ${pct(a.adds)}.`));
      }
      NG.ui.mount(couponWrap, out);
      return fCoupon.el;
    }

    function draw() {
      const kind = kindNow();
      const parts = [];
      if (off && off.ok) {
        if (kind === 'course' && gold) parts.push(h('div', { class: 'bonus-line bonus-gold' }, 'Правки керівника — безкоштовно: золотий клієнт (11.3).'));
        if (kind === 'course' && off.sem) parts.push(semBlock());
        const cb = couponBlock();
        if (cb) parts.push(cb);
      }
      const lost = notes.map((t) => h('div', { class: 'warn-line bonus-lost', role: 'status' }, t));
      el.hidden = !parts.length && !lost.length;
      NG.ui.mount(el, el.hidden ? [] : [h('div', { class: 'field-label bonus-title' }, 'Бонуси клієнта')].concat(parts, lost));
    }

    function validate(err) {
      fCoupon.setError('');
      if (kindNow() === 'course' && couponOn && !cPicks.length) return err(fCoupon, 'Обери хоча б один add-on з купона або зніми «Використати купон».');
      return true;
    }

    return { el, field: fCoupon, refresh, free, coupon, who, validate, offer: () => off };
  }

  NG.orderBonus = { controller };
})(window.NG);
