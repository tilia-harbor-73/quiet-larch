/* ==========================================================================
   js/price/calc.js — автоматична ціна замовлення (ТЗ 12.1, 12.5а, 12.6, 13.7,
   13.13, 13.15–13.20, 26.2, 1.9; рішення Е3-4, Е3-8, Е3-15): лише розрахунки,
   без екранів. Ціни — з прайсу на дату запису (NG.price.at), націнки — з
   налаштувань (NG.price.doc('markups')), період і строки — js/price/period.js.

   Курсова чи диплом:
   • Ціна = ціна пакета × (1 + націнка за запис + націнка за строк), вгору до
     5 USD (13.7, 26.2). Дуже екстрений період — × 2, без інших націнок (13.4);
     екстрений — без націнки за строк (13.11).
   • Повні пакети бакалаврської й магістерської (13.17): частки theory only :
     empirica only з прайсу (2/3 і 1/3); націнка за запис — лише з теорії,
     строк — окремо для кожної частини. Уся ціна — вгору до 5 USD; теорія —
     звичайне округлення до цілого долара, емпірика = вся ціна − теорія (26.2, Е3-4).
   • Add-ons — за прайсом, без націнок; ті, що входять у пакет, — ні (12.4а, 13.15).
     Презентація = базова ціна × (ціна з націнками до округлення ÷ ціна пакета),
     вгору до цілого долара (12.5а). У повних пакетах add-ons і презентація —
     разом з емпірикою (Е3-8).
   • Особисті клієнти Марка — без націнок: ціна з прайсу, презентація — базова (1.9).
   • Зміна строку посеред роботи (13.13, Е3-15): зроблене — за попереднім строком,
     решта — за новим; у роботах з одним дедлайном (курсова 2–3 курсу all-inclusive
     чи standart) частки — theory only : empirica only (rebase).
   Наукова: ціна й презентація — з прайсу за терміновістю (12.6); «інше» — вручну (8.5).
   Етап 4, крок 3: add-on, подарований клієнтові (поле замовлення free { id: чому },
   зараз — позапланове надсилання за ранній запис, 11.5), до ціни не додається —
   його ніхто не оплачує (11.6 правило 7); у знімку — free { id: { why, list } }.
   Етап 4, крок 4: причини «безкоштовно» — ще й золотий клієнт (gold, 11.3), за
   семестр (semester, 11.3 і 11.4) і купон (coupon, 11.4). Подарована презентація
   (купон чи семестр амбасадору, Е4-9) дарується повністю — у ціну не йде, хоч би
   скільки коштувала з націнками; у знімку list — її базова ціна з прайсу (для
   відсотка купона). opts.semWho = 'ambassador' — у поясненні семестр з (11.4).

   Знімок розрахунку (calc) зберігається в замовленні, щоб ціна не змінювалась,
   коли пізніше змінять прайс чи націнки (12.1):
   { v: 1, kind, cur, at (дата прайсу), list (ціна пакета чи наукової), personal,
     period, by, periodAt, recPct, mult, ratio { theory, empirics }, two, level, pkg,
     shares [{ part ('' | theory | empirics), base, term, tpct, f, raw }], raw,
     round, work, theory, empirics, addons { id: ціна }, addonsSum, presBase,
     presentation, total, parts { theory, empirics } | null, urgency (наукова),
     free { id: { why, list, ref } } (етап 4, кроки 3–4) }.
   Етап 3, крок 3 (новий файл).
   Етап 5, крок 2а: «Гугл-опитувальник під ключ» (kind = survey) — одна ціна з
   прайсу на дату запису, у гривнях; без націнок, add-ons і знижок. Знімок:
   { ok, v: 1, kind: 'survey', cur: 'UAH', at, list, total, parts: null }. Поки
   ціни в прайсі немає — { ok: false, why: 'survey' } (ціна вручну, без пояснення).
   Оновлено: 17.12.2026 · Етап 5, крок 2а
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const P = () => NG.price;
  const PD = () => NG.period;
  const W = () => NG.work;

  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  /** Вгору до кроку (5 USD), спершу — до копійок, щоб 224,0000001 не стало 225. */
  const ceilTo = (n, step) => Math.ceil(r2(n) / step - 1e-9) * step;
  const ceil1 = (n) => Math.ceil(r2(n) - 1e-9);
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  /** 200 і 100 → '2/3' (частка теорії), '1/3' (емпірики). */
  function frac(a, total) {
    if (!(a > 0) || !(total > 0) || a % 1 || total % 1) return '';
    const g = gcd(a, total);
    return `${a / g}/${total / g}`;
  }
  const usd = (n) => U.money(n, 'USD');

  /** Націнка за строк із налаштувань (13.6). */
  function termPct(m, id) {
    const t = id && m && m.terms && m.terms[id];
    return t && t.pct ? Number(t.pct) : 0;
  }

  /** Коефіцієнт частки: особистий — 1; емпірика повного пакета — лише строк; інакше — запис + строк (дуже екстрений — множник). */
  function factor(c, part, tpct) {
    if (c.personal) return 1;
    if (c.two && part === 'empirics') return 1 + tpct / 100;
    if (c.mult != null) return c.mult;
    return 1 + c.recPct / 100 + tpct / 100;
  }
  /** Націнка за строк, що діє для частки: в екстрений і дуже екстрений період (теорія чи вся робота) — 0 (13.11). */
  function sharePct(c, part, term, m) {
    if (c.personal) return 0;
    if (c.hot && !(c.two && part === 'empirics')) return 0;
    return termPct(m, term);
  }

  /** Підсумки з часток (спільне для нового розрахунку й зміни строку). */
  function finish(c) {
    c.shares.forEach((s) => { s.raw = r2(s.base * s.f); });
    c.raw = r2(c.shares.reduce((a, s) => a + s.base * s.f, 0));
    c.work = c.personal ? c.list : ceilTo(c.raw, c.round);
    if (c.two) {
      const th = c.shares.find((s) => s.part === 'theory');
      c.theory = Math.round(r2(th.base * th.f));
      c.empirics = r2(c.work - c.theory);
    } else { c.theory = null; c.empirics = null; }
    c.addonsSum = r2(Object.keys(c.addons || {}).reduce((a, k) => a + (Number(c.addons[k]) || 0), 0));
    c.presentation = c.presBase == null ? 0 : c.personal ? c.presBase : ceil1(c.presBase * c.raw / c.list);
    c.total = r2(c.work + c.addonsSum + c.presentation);
    c.parts = c.two ? { theory: c.theory, empirics: r2(c.empirics + c.addonsSum + c.presentation) } : null;
    return c;
  }

  /**
   * Ціна курсової чи диплома. v — значення замовлення чи форми: { kind, level, pkg,
   * recordDate, materialsAt, dueBy, clientId, term, parts { theory { term }, empirics
   * { term } }, addons, presentation, stages }; o — { client, today, mixed { theory } }.
   * → { ok: true, …знімок } або { ok: false, why: 'start' | 'pkg' | 'list' | 'due' |
   *   'closed' | 'period' | 'term', part }.
   */
  function course(v, o) {
    const opts = o || {};
    const list = P().at(v.recordDate || U.today());
    const m = PD().markups();
    if (!list || !m) return { ok: false, why: 'start' };
    if (!v.level || !v.pkg) return { ok: false, why: 'pkg' };
    const lv = (list.course || {})[v.level] || {};
    const base = Number(lv[v.pkg]);
    if (!(base > 0)) return { ok: false, why: 'list' };
    const inf = PD().info(v, opts);
    const personal = !!(inf && inf.personal);
    if (!personal) {
      if (!inf || inf.noDue || inf.mismatch || inf.noPkg) return { ok: false, why: 'due' };
      if (inf.fullClosed) return { ok: false, why: 'closed' };
      if (!inf.period) return { ok: false, why: 'period' };
    }
    const two = W().twoPart(v.level, v.pkg);
    const pid = personal ? '' : inf.period.id;
    const per = pid ? (m.periods || {})[pid] || {} : {};
    const c = {
      ok: true, v: 1, kind: 'course', cur: 'USD', at: v.recordDate || U.today(), level: v.level, pkg: v.pkg,
      list: base, personal, two, period: pid, past: !!(inf && inf.period && inf.period.past), by: personal ? '' : inf.by, periodAt: personal ? '' : inf.at,
      recPct: per.pct != null ? Number(per.pct) : 0, mult: per.mult != null ? Number(per.mult) : null,
      hot: PD().HOT.includes(pid), round: Number(m.roundUsd) || 5,
      ratio: { theory: Number(lv.theory) || 0, empirics: Number(lv.empirics) || 0 }
    };
    const T = c.ratio.theory;
    const E = c.ratio.empirics;
    const parts = v.parts || {};
    const mixed = opts.mixed && !two && (v.pkg === 'all' || v.pkg === 'standart') && (v.level === 'c2' || v.level === 'c3') && T > 0 && E > 0;
    let shares;
    if (two) {
      if (!(T > 0 && E > 0)) return { ok: false, why: 'list' };
      shares = [
        { part: 'theory', base: base * T / (T + E), term: (parts.theory || {}).term || (c.hot ? 'weeks2' : '') },
        { part: 'empirics', base: base * E / (T + E), term: (parts.empirics || {}).term || '' }
      ];
    } else if (mixed) {
      shares = [
        { part: 'theory', base: base * T / (T + E), term: opts.mixed.theory || '', done: true },
        { part: 'empirics', base: base * E / (T + E), term: v.term || (c.hot ? 'weeks2' : '') }
      ];
    } else shares = [{ part: '', base, term: v.term || (c.hot ? 'weeks2' : '') }];
    if (!personal) {
      const miss = shares.find((s) => !s.term);
      if (miss) return { ok: false, why: 'term', part: miss.part };
    }
    shares.forEach((s) => { s.tpct = sharePct(c, s.part, s.term, m); s.f = factor(c, s.part, s.tpct); });
    c.shares = shares;
    // Add-ons понад пакет — за прайсом (12.5, 12.4а); презентація — за 12.5а
    const inc = W().included(v.level, v.pkg);
    const free = v.free || {};
    c.addons = {};
    /** Подарований add-on (11.3–11.5, 11.6 правило 7) — до ціни не додається; у знімку — причина й ціна за прайсом. */
    const gift = (k, p) => {
      if (!(p > 0)) return;
      c.free = c.free || {};
      c.free[k] = { why: free[k], list: p };
      if (free[k] === 'semester' && opts.semWho === 'ambassador') c.free[k].ref = '11.4';
    };
    Object.keys(v.addons || {}).forEach((k) => {
      if (!v.addons[k] || k === 'presentation' || inc.includes(k)) return;
      const p = Number(((list.addons || {})[k]));
      if (free[k]) { gift(k, p); return; }
      if (p > 0) c.addons[k] = p;
    });
    c.presBase = v.presentation ? Number((list.addons || {}).presentation) || 0 : null;
    // Подарована презентація (Е4-9) — повністю, без ціни з націнками
    if (v.presentation && free.presentation) { gift('presentation', c.presBase); c.presBase = null; }
    return finish(c);
  }

  /** Ціна наукової з прайсу (12.6, 8.5): «інше» — вручну. */
  function science(v) {
    const list = P().at(v.recordDate || U.today());
    if (!list) return { ok: false, why: 'start' };
    if (!v.sciType) return { ok: false, why: 'type' };
    if (v.sciType === 'other') return { ok: false, why: 'other' };
    if (!v.urgency) return { ok: false, why: 'urgency' };
    const price = Number((list.science || {})[v.urgency]);
    if (!(price > 0)) return { ok: false, why: 'list' };
    const pres = v.presentation ? Number((list.sciencePresentation || {})[v.urgency]) || 0 : 0;
    return { ok: true, v: 1, kind: 'science', cur: 'UAH', at: v.recordDate || U.today(), urgency: v.urgency, list: price, presentation: pres, total: r2(price + pres), parts: null };
  }

  /** Ціна гугл-опитувальника під ключ з прайсу на дату запису (зміна до ТЗ 12, крок 2а). */
  function survey(v) {
    const at = v.recordDate || U.today();
    const price = P().surveyAt(at);
    if (!(price > 0)) return { ok: false, why: 'survey' };
    return { ok: true, v: 1, kind: 'survey', cur: 'UAH', at, list: price, total: r2(price), parts: null };
  }

  /** Ціна замовлення будь-якого типу. */
  function calc(v, o) {
    if (!v) return { ok: false, why: 'kind' };
    if (v.kind === 'course') return course(v, o);
    if (v.kind === 'science') return science(v);
    if (v.kind === 'survey') return survey(v);
    return { ok: false, why: 'kind' };
  }

  /** Ціна, яку CRM ставить у поле: '' — уся (одна ціна), theory / empirics — частини. */
  function priceOf(c, k) {
    if (!c || !c.ok) return null;
    if (k === 'theory' || k === 'empirics') return c.parts ? c.parts[k] : null;
    return c.parts ? null : c.total;
  }

  // ---------- Зміна строку посеред роботи (13.13, Е3-15) ----------
  /**
   * Нова ціна зі знімка snap: next — { '' | theory | empirics: новий строк }, done —
   * { theory: true } (зроблені частини лишаються за попереднім строком).
   * У роботі з одним дедлайном (курсова 2–3 курсу all-inclusive чи standart), якщо теорію
   * вже зроблено, — дві частки за theory only : empirica only. Націнки за запис — зі знімка,
   * за новий строк — з налаштувань.
   */
  function rebase(snap, next, done) {
    const m = PD().markups();
    if (!snap || !snap.ok || snap.kind !== 'course' || !snap.shares || !m) return null;
    const c = JSON.parse(JSON.stringify(snap));
    const d = done || {};
    const set = (s, term) => { s.term = term; s.tpct = sharePct(c, s.part, term, m); s.f = factor(c, s.part, s.tpct); };
    if (c.two) {
      c.shares.forEach((s) => { if (!d[s.part] && next[s.part] && next[s.part] !== s.term) set(s, next[s.part]); });
      return finish(c);
    }
    const term = next[''];
    if (!term) return finish(c);
    const T = (c.ratio || {}).theory;
    const E = (c.ratio || {}).empirics;
    const canSplit = (c.pkg === 'all' || c.pkg === 'standart') && (c.level === 'c2' || c.level === 'c3') && T > 0 && E > 0;
    if (c.shares.length === 1) {
      const whole = c.shares[0];
      if (term === whole.term) return finish(c);
      if (d.theory && canSplit) {
        // Теорію вже зроблено: вона — за попереднім строком, емпірика — за новим (Е3-15)
        const em = { part: 'empirics', base: c.list * E / (T + E) };
        set(em, term);
        c.shares = [{ part: 'theory', base: c.list * T / (T + E), term: whole.term, tpct: whole.tpct, f: whole.f, done: true }, em];
      } else set(whole, term);
      return finish(c);
    }
    // Уже дві частки (строк міняли раніше): зроблена теорія лишається як була
    c.shares.forEach((s) => { if (!(s.part === 'theory' && (d.theory || s.done)) && s.term !== term) set(s, term); });
    return finish(c);
  }

  // ---------- Як порахувано (для форми й картки) ----------
  const termText = (c, id) => PD().termName(id, c.level, c.pkg) || id;
  function periodText(c) {
    if (!c.period) return '';
    const name = PD().label(c.period);
    if (c.mult != null) return `${name} × ${U.num(c.mult)}`;
    return `${name} ${P().pctText(c.recPct)}`;
  }
  function shareLine(c, s, label) {
    const bits = [];
    const own = s.part ? `${label}: ${frac(s.part === 'theory' ? c.ratio.theory : c.ratio.empirics, c.ratio.theory + c.ratio.empirics)} від ${usd(c.list)} = ${usd(r2(s.base))}` : `${usd(c.list)} з прайсу`;
    bits.push(own);
    if (c.personal) return bits.join('');
    const recHere = !(c.two && s.part === 'empirics');
    if (recHere) bits.push(periodText(c));
    if (s.term) bits.push(s.tpct ? `${termText(c, s.term)} ${P().pctText(s.tpct)}` : termText(c, s.term) + (c.hot && recHere ? ' (без націнки за строк)' : ''));
    return bits.join(' · ') + (r2(s.base * s.f) !== r2(s.base) || s.part ? ` = ${usd(r2(s.base * s.f))}` : '');
  }
  /** Рядки «як порахувано»: [{ k, text }]. */
  function explain(c) {
    if (!c || !c.ok) return [];
    const out = [];
    if (c.kind === 'survey') {
      out.push({ k: 'work', text: `Гугл-опитувальник під ключ — з прайсу на ${U.dateShort(c.at)}: ${U.money(c.list, 'UAH')}.` });
      return out;
    }
    if (c.kind === 'science') {
      out.push({ k: 'work', text: `${U.money(c.list, 'UAH')} з прайсу (${(W().URGENCY.find((x) => x.id === c.urgency) || {}).label || ''})` });
      if (c.presentation) out.push({ k: 'pres', text: `+ презентація ${U.money(c.presentation, 'UAH')}` });
      if (c.presentation) out.push({ k: 'total', text: `Разом ${U.money(c.total, 'UAH')}` });
      return out;
    }
    if (c.personal) out.push({ k: 'personal', text: 'Без націнок: особистий клієнт Марка.' });
    const names = { '': 'Робота', theory: 'Теорія', empirics: 'Емпірика' };
    if (c.shares.length === 1 && !c.shares[0].part) {
      const s = c.shares[0];
      let line = shareLine(c, s, '');
      if (!c.personal && c.work !== c.raw) line += ` → ${usd(c.work)} (вгору до ${usd(c.round)})`;
      out.push({ k: 'work', text: line });
    } else {
      c.shares.forEach((s) => out.push({ k: s.part, text: shareLine(c, s, (s.done ? names[s.part] + ' (зроблено, попередній строк)' : names[s.part])) }));
      if (c.personal) out.push({ k: 'work', text: `Разом ${usd(c.work)}` });
      else out.push({ k: 'work', text: `Разом ${usd(c.raw)}` + (c.work !== c.raw ? ` → ${usd(c.work)} (вгору до ${usd(c.round)})` : '') });
      if (c.two) out.push({ k: 'split', text: `Теорія ${usd(c.theory)}, емпірика ${usd(c.empirics)} (теорія — до цілого долара, емпірика — решта)` });
    }
    const names2 = Object.fromEntries(W().ADDONS.map((a) => [a.id, a.label]));
    const ad = Object.keys(c.addons || {});
    if (ad.length) out.push({ k: 'addons', text: '+ add-ons за прайсом: ' + ad.map((k) => `${names2[k] || k} ${usd(c.addons[k])}`).join(', ') + (c.two ? ' (разом з емпірикою)' : '') });
    const FREE_WHY = { early: 'ранній запис, 11.5', gold: 'золотий клієнт, 11.3', semester: 'за семестр, 11.3', coupon: 'купон, 11.4' };
    const freeWhy = (x) => (x.why === 'semester' && x.ref ? `за семестр, ${x.ref}` : FREE_WHY[x.why] || x.why);
    Object.keys(c.free || {}).forEach((k) => out.push({ k: 'free', text: `${U.cap(names2[k] || k)} — безкоштовно (${freeWhy(c.free[k])}): до ціни не додається` }));
    if (c.presBase != null) {
      const how = c.personal || r2(c.raw) === r2(c.list) ? 'без націнок' : `${U.num(c.presBase)} × ${U.num(r2(c.raw))} / ${U.num(c.list)}, вгору до цілого`;
      out.push({ k: 'pres', text: `+ презентація ${usd(c.presentation)} (${how})` + (c.two ? ', разом з емпірикою' : '') });
    }
    if (ad.length || c.presBase != null) out.push({ k: 'total', text: `Разом ${usd(c.total)}` + (c.two ? ` (теорія ${usd(c.parts.theory)}, емпірика ${usd(c.parts.empirics)})` : '') });
    return out;
  }
  /** Чому CRM не рахує: короткий текст. */
  function whyText(r) {
    if (!r || r.ok) return '';
    return {
      start: 'Ціну CRM порахує, коли в ній буде стартовий вміст (Налаштування → Копії).',
      pkg: 'Ціну CRM порахує, коли буде обрано рівень і пакет.',
      list: 'У прайсі немає ціни для цього пакета.',
      due: 'Ціну CRM порахує, коли буде «Здача до».',
      closed: 'Повний пакет із цією «Здача до» недоступний (8.9) — ціни немає.',
      period: 'Ціну CRM порахує за датою отримання теми й методички (13.2а).',
      term: r.part === 'theory' ? 'Обери строк теорії — CRM порахує ціну.' : r.part === 'empirics' ? 'Обери строк емпірики — CRM порахує ціну.' : 'Обери строк — CRM порахує ціну.',
      type: 'Ціну CRM порахує, коли буде обрано тип наукової.',
      other: '«Інше» — ціна вписується вручну (8.5).',
      urgency: 'Обери терміновість — CRM візьме ціну з прайсу.',
      survey: `Ціни цієї послуги в «Прайсі» ще немає: Налаштування → Копії → «Завантажити стартовий вміст» (файл «${NG.startContent ? NG.startContent.FILE : 'startovyi-vmist-etap-3.json'}») або Налаштування → «Прайс».`
    }[r.why] || '';
  }

  // ---------- Варіанти строку з цінами (13.20) ----------
  /**
   * Курсові 2–3 курсу, theory only, empirica only — кожен доступний строк з ціною;
   * повні пакети бакалаврської й магістерської — три варіанти з однаковою швидкістю
   * обох частин: до дедлайну, кожна частина за місяць, кожна частина за 2 тижні.
   * → [{ key, label, terms { '' | theory | empirics }, work, total }]
   */
  function variants(v, o) {
    if (!v || v.kind !== 'course' || !v.level || !v.pkg || !PD().ready()) return [];
    const two = W().twoPart(v.level, v.pkg);
    const out = [];
    const one = (terms, label, key) => {
      const vv = Object.assign({}, v, two ? { parts: { theory: { term: terms.theory }, empirics: { term: terms.empirics } } } : { term: terms[''] });
      const c = course(vv, o);
      if (c.ok) out.push({ key, label, terms, work: c.work, total: c.total, calc: c });
    };
    if (!two) {
      const r = PD().terms(v, '', o);
      if (r.manual) return [];
      r.list.forEach((t) => one({ '': t.id }, t.label, t.id));
      return out;
    }
    const rt = PD().terms(v, 'theory', o);
    if (rt.manual) return [];
    const seen = new Set();
    ['deadline', 'month', 'weeks2'].forEach((id) => {
      const th = rt.only2 && rt.only2 !== 'short' ? rt.list[0] : rt.list.find((x) => x.id === id);
      if (!th) return;
      const st = Object.assign({}, v.stages || {});
      if (!(st.theory || {}).done) st.theory = Object.assign({}, st.theory || {}, { deadline: th.deadline || (st.theory || {}).deadline || '' });
      const re = PD().terms(Object.assign({}, v, { stages: st }), 'empirics', o);
      const em = re.list.find((x) => x.id === id);
      if (!em) return;
      const key = th.id + '|' + em.id;
      if (seen.has(key)) return;
      seen.add(key);
      const name = (x) => PD().termName(x, v.level, v.pkg);
      const label = th.id !== id ? `теорія ${name(th.id)} (${PD().label(rt.only2 === 'very' ? 'very' : 'extreme')} період), емпірика ${name(em.id)}`
        : id === 'deadline' ? 'до дедлайну' : `кожна частина ${name(id)}`;
      one({ theory: th.id, empirics: em.id }, label, key);
    });
    return out;
  }

  NG.pricing = { r2, ceilTo, ceil1, frac, termPct, course, science, calc, priceOf, rebase, explain, whyText, variants };
})(window.NG);
