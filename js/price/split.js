/* ==========================================================================
   js/price/split.js — поділ доходу замовлення (ТЗ 14, 12.6, 12.7, 26.1, 26.6,
   1.9, 11.1; рішення Е3-6…Е3-9, Е3-22…Е3-24): лише розрахунки, без екранів.
   Відсотки — з налаштувань (settings/split, Налаштування → «Поділ»).

   Що ділиться: «До сплати» (ціна − знижка, вниз до цілого, 26.2) — у повних
   пакетах бакалаврської й магістерської кожна частина окремо (14.1, 8.4).
   • Курсові й дипломи (14.1–14.4): перше замовлення клієнта, якого привів
     Марко чи Назік, — виконавцю 80%, тому, хто привів, 10%, тому, хто не
     виконує, 10%; повторне (26.6, Е3-9), за рекомендацією або клієнт прийшов
     сам — 80% виконавцю, 15% тому, хто не виконує, 5% у касу. Знижка зменшує
     ціну до поділу (11.1).
   • Add-ons (14.6, Е3-7): гугл-опитувальник, позапланове надсилання частин,
     презентація — 75% тому, хто зробив, 25% іншому; правки керівника (платні
     правки) — 100% тому, хто правив; залучення респондентів — 50/50. Add-ons
     ділиться за ціною з розрахунку CRM (знімок calc), робота — решта. У повних
     пакетах add-ons і презентація — у частині «емпірика» (Е3-8).
   • Спільне виконання й передача посеред роботи (14.6, Е3-6): кожна частина
     (теорія, емпірика) — зі своїм виконавцем; у роботі з одним дедлайном —
     у пропорції theory only : empirica only з прайсу. Опитувальник і правки
     керівника, що входять у all-inclusive, тоді вирізаються з ціни пакета за
     цінами add-ons і діляться як add-ons (Е3-24; у повних пакетах — з емпірики).
   • Наукові (12.7, 14.5): привів Назік, виконує Марко — 10% у касу, решта
     Марко : Назік за терміновістю, частка Назіка — до найближчих 5 грн, Марко —
     решта; повторні, за рекомендацією, прийшов сам, виконує Марко — так само,
     але 15% у касу; привів Марко, виконує Марко — 90/10; виконує Назік — 75%
     Назіку, 15% тому, хто привів (з повторних тощо — у касу), 10% Марку.
     «Інше» — за тими самими правилами з обраною терміновістю (Е3-23).
     Презентація — як add-on. Знижка на наукову — зі спільної каси (11.1, 14.6).
   • Особисті клієнти Марка — усе замовлення 90/10, разом з add-ons (1.9, Е3-22).
   • Суми — до 0,01; різниця від округлення — виконавцю (26.1).

   Знімок splitCalc зберігається в замовленні (як calc для ціни): поділ,
   показаний при погодженні, потім не змінюється (Е3-9), доки не змінять те,
   від чого він залежить.
   { v: 1, ok, kind, cur, rule (personal | first | repeat | client | self), repeat,
     brought, exec, personal, joint, blocks { '' | theory | empirics: { base,
     price, split { marko, nazik, cash }, items [{ k, amount, who, pct, split,
     inc }] } } }.
   Етап 3, крок 4 (новий файл).
   Етап 4, крок 3: подарований add-on (поле замовлення free, 11.5) у поділ не йде —
   його ніхто не оплачує (11.6 правило 7); знижка CRM (js/price/discount.js)
   зменшує «До сплати», як і раніше (11.1, 14.6).
   Етап 4, крок 4: так само — add-ons і презентація, подаровані золотому клієнтові,
   за семестр чи купоном (у знімку calc їх немає серед add-ons; без знімка — за
   полем free).
   Етап 5, крок 2а: «Гугл-опитувальник під ключ» (kind = survey; зміна до ТЗ
   від 16.12.2026, Е5-19, Е5-20) — «До сплати» ділиться: тому, хто робить, —
   його відсоток (settings/split.survey.exec), іншому — other, каса — 0; від «хто
   привів», рекомендації, повторності й рівня не залежить; особистий клієнт
   Марка — те саме правило (робить Марко). Відсотки — settings/split.survey;
   поки їх немає — { ok: false, why: 'survey' } (поділ вручну). Оплачений
   опитувальник не робить наступні замовлення клієнта повторними (26.6).
   Знімок: { …, kind: 'survey', rule: 'survey', pct { exec, other }, blocks }.
   Оновлено: 17.12.2026 · Етап 5, крок 2а
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const P = () => NG.price;
  const W = () => NG.work;
  const O = () => NG.orders;
  const KEYS = ['marko', 'nazik', 'cash'];
  const other = (p) => (p === 'marko' ? 'nazik' : 'marko');
  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  const cents = (n) => Math.round(Number(n) * 100);

  const doc = () => P().doc('split');
  const ready = () => !!(doc() && doc().course && doc().science);

  // ---------- Повторне замовлення (26.6, Е3-9) ----------
  const FULL = ['paid', 'closed'];
  /** День, коли замовлення оплачено повністю ('' — ще не оплачено). */
  function paidDay(o) {
    if (!o || (O().payStatusOf(o) !== 'paid' && !FULL.includes(o.status))) return '';
    const pays = (o.payments || []).map((p) => p && p.date).filter(Boolean).sort();
    if (pays.length) return pays[pays.length - 1];
    const e = (o.history || []).filter((x) => (x.changes || []).some((c) => (/(^|\.)payStatus$/.test(c.f) && c.to === 'paid') || (c.f === 'status' && FULL.includes(c.to)))).pop();
    if (e && e.at) return U.kyivDay(e.at);
    if (o.statusAt) return U.kyivDay(o.statusAt);
    return o.recordDate || '';
  }
  /**
   * Повторне: на дату запису в клієнта вже є оплачене замовлення (26.6, Е3-9). Оплачений гугл-опитувальник
   * під ключ не рахується (зміна до ТЗ від 17.12.2026, крок 2а), і сам опитувальник повторним не буває.
   */
  function isRepeat(v) {
    if (!v || !v.clientId || v.kind === 'survey') return false;
    const day = v.recordDate || U.today();
    return NG.store.list('orders').some((o) => o.id !== v.id && o.clientId === v.clientId && o.status !== 'failed' && o.kind !== 'survey' && (() => { const d = paidDay(o); return !!d && d <= day; })());
  }

  // ---------- Частки ----------
  /** Частки в центах: pct { marko, nazik, cash } (%), rest — кому різниця від округлення (26.1). */
  function share(amount, pct, rest) {
    const a = cents(amount);
    const out = {};
    KEYS.forEach((k) => { out[k] = Math.round(a * (Number(pct[k]) || 0) / 100); });
    out[rest] += a - KEYS.reduce((s, k) => s + out[k], 0);
    const res = {};
    KEYS.forEach((k) => { res[k] = out[k] / 100; });
    return res;
  }
  const add = (a, b) => { const o = {}; KEYS.forEach((k) => { o[k] = r2((a[k] || 0) + (b[k] || 0)); }); return o; };
  const zero = () => ({ marko: 0, nazik: 0, cash: 0 });

  /** Відсотки курсової (14.2): rule — first | pooled (повторне, за рекомендацією, прийшов сам). */
  function coursePct(sp, rule, brought, exec) {
    const p = zero();
    if (rule === 'first') {
      const f = sp.course.first;
      p[exec] += Number(f.exec) || 0; p[brought] += Number(f.brought) || 0; p[other(exec)] += Number(f.other) || 0;
    } else {
      const r = sp.course.repeat;
      p[exec] += Number(r.exec) || 0; p[other(exec)] += Number(r.other) || 0; p.cash += Number(r.kasa) || 0;
    }
    return p;
  }
  /** Add-on (14.6, Е3-7): id — questionnaire | extraSend | presentation | revisions | respondents; who — хто зробив. */
  function addonPct(sp, id, who) {
    const p = zero();
    if (id === 'respondents') { p.marko = Number(sp.respondents.marko) || 0; p.nazik = Number(sp.respondents.nazik) || 0; return p; }
    if (id === 'revisions') { const d = Number(sp.paidEdits.did); p[who] = d; p[other(who)] = 100 - d; return p; }
    p[who] = Number(sp.addons.did) || 0; p[other(who)] = Number(sp.addons.other) || 0;
    return p;
  }

  // ---------- Складники ціни (add-ons і презентація) ----------
  /**
   * Add-ons і презентація замовлення у валюті замовлення: { id: сума } — з розрахунку CRM
   * (знімок calc), а без нього — з прайсу на дату запису. В іншій валюті, ніж розрахунок, —
   * пропорційно ціні замовлення; якщо порівняти нема з чим — {} (усе — робота).
   */
  function components(v, total) {
    const c = v.calc && v.calc.ok && v.calc.kind === v.kind ? v.calc : null;
    const out = {};
    let srcCur = '';
    if (c) {
      srcCur = c.cur;
      Object.keys(c.addons || {}).forEach((k) => { if (c.addons[k] > 0) out[k] = c.addons[k]; });
      if (c.presentation > 0) out.presentation = c.presentation;
    } else {
      const pl = P().at(v.recordDate || U.today());
      if (!pl) return {};
      if (v.kind === 'course') {
        srcCur = 'USD';
        const inc = W().included(v.level, v.pkg);
        // Подарований add-on (v.free, 11.5) ніхто не оплачує — у поділ не йде (11.6 правило 7)
        Object.keys(v.addons || {}).forEach((k) => { const x = Number((pl.addons || {})[k]); if (v.addons[k] && !inc.includes(k) && !(v.free || {})[k] && k !== 'presentation' && x > 0) out[k] = x; });
        if (v.presentation && !(v.free || {}).presentation && Number((pl.addons || {}).presentation) > 0) out.presentation = Number(pl.addons.presentation);
      } else {
        srcCur = 'UAH';
        const x = Number(((pl.sciencePresentation || {})[v.urgency]));
        if (v.presentation && x > 0) out.presentation = x;
      }
    }
    if (srcCur === v.currency) return out;
    if (!c || !(c.total > 0) || !(total > 0)) return {};
    const k = total / c.total;
    Object.keys(out).forEach((id) => { out[id] = r2(out[id] * k); });
    return out;
  }
  /** Ціна add-on за прайсом на дату запису у валюті замовлення (для вирізання з пакета, Е3-24). */
  function listAddon(v, id, total) {
    const pl = P().at(v.recordDate || U.today());
    const x = pl ? Number((pl.addons || {})[id]) : 0;
    if (!(x > 0)) return 0;
    if (v.currency === 'USD') return x;
    const c = v.calc && v.calc.ok && v.calc.kind === 'course' ? v.calc : null;
    return c && c.total > 0 && total > 0 ? r2(x * total / c.total) : 0;
  }

  /** Пропорція theory only : empirica only з прайсу (13.17, Е3-6). */
  function ratioOf(v) {
    const c = v.calc && v.calc.ok && v.calc.ratio ? v.calc.ratio : null;
    if (c && c.theory > 0 && c.empirics > 0) return c;
    const pl = P().at(v.recordDate || U.today());
    const lv = pl && pl.course ? pl.course[v.level] || {} : {};
    return { theory: Number(lv.theory) || 0, empirics: Number(lv.empirics) || 0 };
  }
  /** Робота з теорією й емпірикою: курсова 2–3 курсу all-inclusive чи standart (одна робота) або повний пакет. */
  const hasPieces = (v) => !!v && v.kind === 'course' && (v.pkg === 'all' || v.pkg === 'standart');

  /** Спільне виконання чи передача: { theory, empirics } — різні виконавці (Е3-6); інакше null. */
  function jointOf(v) {
    const j = v.partExec;
    if (!hasPieces(v) || !j || !j.theory || !j.empirics || j.theory === j.empirics) return null;
    return { theory: j.theory, empirics: j.empirics };
  }
  /** Хто зробив add-on: з addonsBy, інакше — виконавець (у частині «емпірика» спільного — її виконавець). */
  function doerOf(v, id, joint) {
    const by = (v.addonsBy || {})[id];
    if (by === 'marko' || by === 'nazik') return by;
    return joint ? joint.empirics : v.executor;
  }
  /** Опитувальник і правки керівника, що входять у all-inclusive (вирізаються при спільному виконанні, Е3-24). */
  const carveIds = (v) => (v.pkg === 'all' ? W().included(v.level, v.pkg).filter((x) => x === 'questionnaire' || x === 'revisions') : []);

  // ---------- Блок (замовлення або частина) ----------
  function item(k, amount, who, pct, rest, extra) {
    return Object.assign({ k, amount: r2(amount), who: who || '', pct, split: share(amount, pct, rest) }, extra || {});
  }
  function sumItems(items) { return items.reduce((s, x) => add(s, x.split), zero()); }

  /** Add-on-и й вирізане з пакета: [items], сума. */
  function addonItems(v, sp, comps, carve, joint) {
    const out = [];
    const order = ['questionnaire', 'extraSend', 'revisions', 'respondents', 'presentation'];
    order.forEach((id) => {
      const amt = comps[id];
      if (amt > 0) {
        const who = id === 'respondents' ? '' : doerOf(v, id, joint);
        out.push(item(id, amt, who, addonPct(sp, id, who || v.executor), who || v.executor));
      }
      const cv = carve[id];
      if (cv > 0) {
        const who = doerOf(v, id, joint);
        out.push(item(id, cv, who, addonPct(sp, id, who), who, { inc: true }));
      }
    });
    return out;
  }

  /** Курсова: блок з «До сплати» base. pieces — частки роботи [{ k, share (частка 0..1), exec }]. */
  function courseBlock(v, sp, ctx, base, opt) {
    const comps = opt.comps || {};
    const carve = opt.carve || {};
    let extra = Object.keys(comps).reduce((s, k) => s + comps[k], 0) + Object.keys(carve).reduce((s, k) => s + carve[k], 0);
    let work = r2(base - extra);
    let scale = 1;
    if (work < 0) { scale = extra > 0 ? base / extra : 0; work = 0; extra = base; } // знижка з’їла роботу — add-ons пропорційно
    const sc = (o) => { const x = {}; Object.keys(o).forEach((k) => { x[k] = r2(o[k] * scale); }); return x; };
    const items = [];
    const pieces = opt.pieces;
    if (pieces && pieces.length === 2) {
      const th = r2(work * pieces[0].share);
      [[pieces[0], th], [pieces[1], r2(work - th)]].forEach(([p, amt]) => items.push(item(p.k, amt, p.exec, coursePct(sp, ctx.pool, ctx.brought, p.exec), p.exec)));
    } else {
      const ex = opt.exec || v.executor;
      items.push(item(opt.k || 'work', work, ex, coursePct(sp, ctx.pool, ctx.brought, ex), ex));
    }
    return items.concat(addonItems(v, sp, sc(comps), sc(carve), ctx.joint));
  }

  /** Наукова: робота за 12.7 / 14.5, презентація — як add-on, знижка — з каси. */
  function scienceBlock(v, sp, ctx, base, price) {
    const comps = components(v, price);
    const pres = comps.presentation || 0;
    const work = r2(Math.max(0, price - pres));
    const s = sp.science;
    const ex = v.executor;
    const items = [];
    if (ex === 'marko' && (ctx.pool !== 'first' || ctx.brought === 'nazik')) {
      const pooled = ctx.pool !== 'first';
      const x = P().scienceMarko(work, v.urgency, pooled, sp);
      if (!x) return null;
      items.push({ k: 'work', amount: work, who: 'marko', sci: { kasaPct: pooled ? s.kasaRepeat : s.kasaNazikMarko, ratio: s.ratio[v.urgency], step: s.roundNazik }, split: { marko: x.marko, nazik: x.nazik, cash: x.kasa } });
    } else if (ex === 'marko') {
      items.push(item('work', work, 'marko', { marko: s.markoMarko.marko, nazik: s.markoMarko.nazik, cash: 0 }, 'marko'));
    } else {
      const p = zero();
      const n = s.nazikExec;
      p.nazik += Number(n.exec) || 0;
      p.marko += Number(n.marko) || 0;
      if (ctx.pool === 'first') p[ctx.brought] += Number(n.brought) || 0; else p.cash += Number(n.brought) || 0;
      items.push(item('work', work, 'nazik', p, 'nazik'));
    }
    if (pres > 0) { const who = doerOf(v, 'presentation', null); items.push(item('presentation', pres, who, addonPct(sp, 'presentation', who), who)); }
    const disc = r2(price - base);
    if (disc > 0) items.push({ k: 'discount', amount: -disc, who: '', split: { marko: 0, nazik: 0, cash: -disc } });
    return items;
  }

  // ---------- Поділ замовлення ----------
  /**
   * v — замовлення чи значення форми: { id, kind, clientId, broughtBy, executor, recordDate,
   * currency, level, pkg, addons, presentation, urgency, sciType, price, discount, parts
   * { theory, empirics: { price, discount } }, calc, partExec, addonsBy }.
   * o — { repeat } (з наявного знімка, Е3-9; інакше CRM визначає сама).
   * → { ok: true, …знімок } або { ok: false, why }.
   */
  function calc(v, o) {
    const opts = o || {};
    const sp = doc();
    if (!v || !v.kind) return { ok: false, why: 'kind' };
    if (v.kind === 'survey') return surveyCalc(v);
    if (!ready()) return { ok: false, why: 'start' };
    const client = v.clientId ? NG.store.get('clients', v.clientId) : null;
    const personal = !!(client && client.personal);
    const two = W().isTwoPart(v);
    const blocksIn = two ? { theory: W().partOf(v, 'theory'), empirics: W().partOf(v, 'empirics') } : { '': v };
    const bases = {};
    Object.keys(blocksIn).forEach((k) => { bases[k] = O().toPayOne(blocksIn[k]); });
    if (Object.keys(bases).every((k) => bases[k] == null)) return { ok: false, why: 'price' };
    if (!personal && !v.executor) return { ok: false, why: 'exec' };
    if (!personal && !v.broughtBy) return { ok: false, why: 'brought' };
    const repeat = opts.repeat != null ? !!opts.repeat : isRepeat(v);
    const res = { ok: true, v: 1, kind: v.kind, cur: v.currency, personal, repeat, two, brought: v.broughtBy || '', exec: personal ? 'marko' : v.executor, blocks: {} };
    if (personal) {
      res.rule = 'personal';
      Object.keys(bases).forEach((k) => {
        if (bases[k] == null) { res.blocks[k] = null; return; }
        const it = item('all', bases[k], 'marko', { marko: sp.personal.marko, nazik: sp.personal.nazik, cash: 0 }, 'marko');
        res.blocks[k] = { base: bases[k], price: priceNum(blocksIn[k]), items: [it], split: it.split };
      });
      return res;
    }
    res.rule = repeat ? 'repeat' : v.broughtBy === 'client' ? 'client' : v.broughtBy === 'self' ? 'self' : 'first';
    const ctx = { pool: res.rule === 'first' ? 'first' : 'pooled', brought: v.broughtBy, joint: null };
    if (v.kind === 'science') {
      if (!v.urgency) return { ok: false, why: 'urgency' };
      const price = priceNum(v);
      const items = scienceBlock(v, sp, ctx, bases[''], price);
      if (!items) return { ok: false, why: 'urgency' };
      res.blocks[''] = { base: bases[''], price, items, split: sumItems(items) };
      return res;
    }
    // Курсова чи диплом
    const joint = jointOf(v);
    ctx.joint = joint;
    res.joint = joint;
    const total = two ? r2((priceNum(blocksIn.theory) || 0) + (priceNum(blocksIn.empirics) || 0)) : priceNum(v);
    const comps = components(v, total);
    const carve = {};
    if (joint) carveIds(v).forEach((id) => { const x = listAddon(v, id, total); if (x > 0) carve[id] = x; });
    if (two) {
      ['theory', 'empirics'].forEach((k) => {
        if (bases[k] == null) { res.blocks[k] = null; return; }
        const ex = joint ? joint[k] : v.executor;
        const items = courseBlock(v, sp, ctx, bases[k], k === 'theory' ? { k: 'theory', exec: ex } : { k: 'empirics', exec: ex, comps, carve });
        res.blocks[k] = { base: bases[k], price: priceNum(blocksIn[k]), items, split: sumItems(items) };
      });
      return res;
    }
    let pieces = null;
    if (joint) {
      const r = ratioOf(v);
      if (r.theory > 0 && r.empirics > 0) {
        pieces = [{ k: 'theory', share: r.theory / (r.theory + r.empirics), exec: joint.theory }, { k: 'empirics', exec: joint.empirics }];
        res.ratio = r;
      }
    }
    const items = courseBlock(v, sp, ctx, bases[''], { comps, carve, pieces });
    res.blocks[''] = { base: bases[''], price: priceNum(v), items, split: sumItems(items) };
    return res;
  }
  function priceNum(x) { return x && x.price != null && x.price !== '' && !isNaN(Number(x.price)) ? Number(x.price) : null; }

  /** Гугл-опитувальник під ключ (крок 2а): тому, хто робить, — exec%, іншому — other%, каса — 0. */
  function surveyCalc(v) {
    const pct = P().surveySplit(doc());
    if (!pct) return { ok: false, why: 'survey' };
    const client = v.clientId ? NG.store.get('clients', v.clientId) : null;
    const personal = !!(client && client.personal);
    const base = O().toPayOne(v);
    if (base == null) return { ok: false, why: 'price' };
    const exec = personal ? 'marko' : v.executor;
    if (exec !== 'marko' && exec !== 'nazik') return { ok: false, why: 'exec' };
    const p = zero();
    p[exec] = pct.exec;
    p[other(exec)] = pct.other;
    const it = item('work', base, exec, p, exec);
    return {
      ok: true, v: 1, kind: 'survey', cur: v.currency, personal, repeat: false, two: false, brought: v.broughtBy || '', exec,
      rule: 'survey', pct, blocks: { '': { base, price: priceNum(v), items: [it], split: it.split } }
    };
  }
  const surveyReady = () => !!P().surveySplit(doc());

  /** Поділ блоку ('' — усе замовлення, theory / empirics — частина) або null. */
  function splitOf(r, k) {
    const b = r && r.ok && r.blocks ? r.blocks[k || ''] : null;
    return b ? b.split : null;
  }
  /** Чи збігаються два поділи (до копійки). */
  function equal(a, b) {
    if (!a || !b) return false;
    return KEYS.every((k) => cents(a[k] || 0) === cents(b[k] || 0));
  }

  // ---------- Як поділено (форма й картка) ----------
  const NAMES = { marko: 'Марко', nazik: 'Назік', cash: 'каса' };
  const ITEM_NAMES = {
    work: 'Робота', all: 'Усе замовлення', theory: 'Теорія', empirics: 'Емпірика',
    questionnaire: 'Гугл-опитувальник', extraSend: 'Позапланове надсилання частин', revisions: 'Правки керівника',
    respondents: 'Залучення респондентів', presentation: 'Презентація', discount: 'Знижка'
  };
  /** '−80 грн' для від’ємних. */
  const money = (n, cur) => (n < 0 ? '−' + U.money(-n, cur) : U.money(n, cur));
  const pctText = (p) => KEYS.filter((k) => Number(p[k])).map((k) => `${NAMES[k]} ${U.num(p[k])}%`).join(', ');
  const splitText = (s, cur) => KEYS.filter((k) => cents(s[k] || 0) !== 0).map((k) => `${NAMES[k]} ${money(s[k], cur)}`).join(', ') || '—';
  function ruleText(r) {
    if (r.rule === 'personal') return 'особистий клієнт Марка (1.9)';
    if (r.rule === 'repeat') return 'повторне замовлення (26.6)';
    if (r.rule === 'client') return 'клієнт за рекомендацією (14.3)';
    if (r.rule === 'self') return 'клієнт прийшов сам (14.4)';
    return `перше замовлення, привів ${NAMES[r.brought] || '—'}`;
  }
  function itemLine(r, x) {
    const cur = r.cur;
    const name = ITEM_NAMES[x.k] || x.k;
    if (x.k === 'discount') return `${name} ${money(-x.amount, cur)} — з каси (11.1, 14.6) → каса ${money(x.amount, cur)}`;
    let how;
    if (x.k === 'all') how = pctText(x.pct);
    else if (x.sci) {
      const s = x.sci;
      how = `${U.num(s.kasaPct)}% у касу, решта Марко : Назік ${s.ratio.marko} : ${s.ratio.nazik}, частка Назіка — до ${U.num(s.step)} ${cur === 'UAH' ? 'грн' : '$'} (12.7)`;
    } else if (['questionnaire', 'extraSend', 'presentation', 'revisions'].includes(x.k)) {
      how = `${x.k === 'revisions' ? 'правив' : 'зробив'} ${NAMES[x.who]}: ` + pctText(x.pct);
    } else if (x.k === 'respondents') how = pctText(x.pct);
    else how = `виконує ${NAMES[x.who]}: ` + pctText(x.pct);
    const inc = x.inc ? ' (входить у пакет — за ціною add-on, 14.6)' : '';
    return `${name} ${money(x.amount, cur)}${inc} · ${how} → ${splitText(x.split, cur)}`;
  }
  /** Рядки «як поділено» для блоку k: [{ k, text }]. */
  function explain(r, k) {
    const b = r && r.ok && r.blocks ? r.blocks[k || ''] : null;
    if (!b) return [];
    const out = [];
    const cur = r.cur;
    if (r.rule === 'survey') {
      const p = r.pct || {};
      out.push({ k: 'head', text: `Ділиться «До сплати» ${money(b.base, cur)}` });
      out.push({ k: 'survey', text: `Гугл-опитувальник під ключ: ${U.num(p.exec)}% тому, хто робить (${NAMES[r.exec]}), ${U.num(p.other)}% іншому (${NAMES[other(r.exec)]}); у касу — нічого.` });
      out.push({ k: 'total', text: `Разом: ${splitText(b.split, cur)}` });
      return out;
    }
    const disc = b.price != null && r2(b.price) !== r2(b.base);
    const what = r.kind === 'science' && disc && r.rule !== 'personal'
      ? `Ділиться ціна ${money(b.price, cur)}; до сплати ${money(b.base, cur)} — знижку оплачує каса (11.1, 14.6)`
      : `Ділиться «До сплати» ${money(b.base, cur)}` + (disc ? ` (ціна ${money(b.price, cur)} мінус знижка${r.kind === 'course' ? ' — знижка зменшує ціну до поділу, 11.1' : ''})` : '');
    const head = `${what} · ${ruleText(r)}`;
    out.push({ k: 'head', text: head });
    if (r.joint && (k === '' || !k)) out.push({ k: 'joint', text: `Виконують удвох або передали посеред роботи: теорія — ${NAMES[r.joint.theory]}, емпірика — ${NAMES[r.joint.empirics]}; робота ділиться в пропорції theory only : empirica only (${U.num(r.ratio ? r.ratio.theory : 0)} : ${U.num(r.ratio ? r.ratio.empirics : 0)}), 14.6` });
    b.items.forEach((x) => out.push({ k: x.k, text: itemLine(r, x) }));
    if (b.items.length > 1) out.push({ k: 'total', text: `Разом: ${splitText(b.split, cur)}` });
    return out;
  }
  /** Чому CRM не ділить: короткий текст. */
  function whyText(r) {
    if (!r || r.ok) return '';
    return {
      kind: '',
      start: 'Поділ CRM порахує, коли в ній буде стартовий вміст (Налаштування → Копії).',
      price: 'Поділ CRM порахує, коли буде ціна.',
      exec: 'Поділ CRM порахує, коли буде обрано, хто виконує.',
      brought: 'Поділ CRM порахує, коли буде обрано, хто привів клієнта.',
      urgency: 'Поділ наукової CRM порахує, коли буде обрано терміновість.',
      survey: `Поділу для цієї послуги ще немає: Налаштування → Копії → «Завантажити стартовий вміст» (файл «${NG.startContent ? NG.startContent.FILE : 'startovyi-vmist-etap-3.json'}») або Налаштування → «Поділ».`
    }[r.why] || '';
  }

  NG.split = { KEYS, NAMES, ITEM_NAMES, doc, ready, surveyReady, paidDay, isRepeat, share, coursePct, addonPct, components, hasPieces, jointOf, carveIds, calc, splitOf, equal, explain, whyText, splitText, money, ruleText };
})(window.NG);
