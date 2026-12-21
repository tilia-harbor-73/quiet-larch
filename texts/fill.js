/* ==========================================================================
   js/texts/fill.js — чим CRM заповнює [дужки] шаблонів повідомлень (ТЗ 21.2,
   21.3, 21.4, 13.20, 26.5, 26.13, 26.14; рішення Е5-2, Е5-3, Е5-13, Е5-15 — Б,
   Е5-16 — А, Е5-17 — Б, Е5-18 — А; завдання кроку 2 етапу 5, розділи 3 і 4).
   Лише розрахунки, без екранів: вікно «Шаблони повідомлень» —
   js/pages/templates-window.js. Тексти шаблонів — у базі (settings/templates,
   js/texts/templates.js); тут — лише правила, чим заповнити дужки.

   • Три види дужок (3.1): значення ([ім'я], [сума], [дата]…) — поле;
     вибір («[розділ / роботу]») — перемикач, варіанти — із самої дужки;
     речення в дужках (шаблон 3) — показується чи зникає разом із дужками,
     галочка. Що зникло — зайвий пробіл поруч теж (без двох пробілів поспіль
     і пробілу перед крапкою чи комою).
   • За місцем (3.3): для 23 шаблонів додатка А — правило для кожної дужки за
     її порядковим номером у стартовому тексті частини (RULES; розділ 4
     завдання). Діє для версії, якщо її дужки збігаються зі стартовими
     (NG.templates.sameBrackets); інакше — лише за назвою.
   • За назвою (3.4): свої шаблони й тексти зі зміненими дужками — [ім'я],
     [тип роботи], [робота], [тема], [пакет], [рівень], [сума], [ціна],
     [дедлайн], [N], [посилання на прайс], [посилання на правила],
     [посилання на опитувальник]; решта — порожнє поле з назвою дужки.
   • Формати (3.2): дата «15 квітня», рік — лише якщо не поточний; наукова з
     годиною — «20 грудня о 10:00»; суми — U.money; ім'я — у кличному відмінку
     (Е5-15 — Б); назва роботи — у називному й знахідному; ціни в пропозиціях
     (2, 2а, 18а) — зі знижкою клієнта (Е5-17 — Б).
   Значення полів: text / url / num — рядок; date — 'РРРР-ММ-ДД'; money — число;
   вибір — номер варіанта (0, 1…) або null; речення — true / false; parts —
   { theory, empirics }. Нічого не записує в базу.
   Етап 5, крок 2 (новий файл).
   Етап 5, крок 2а: гугл-опитувальник під ключ — [тип роботи] і [робота] —
   «гугл-опитувальник під ключ»; у шаблоні 3 «, пакет [пакет]» прибирається, як
   у наукової (x.noPkg); шаблон 4 — посилання з formUrl (опитувальник є завжди);
   шаблон 13 — підказка, що передоплата не потрібна; шаблон 16 — як у наукової.
   Оновлено: 17.12.2026 · Етап 5, крок 2а
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const T = () => NG.templates;
  const O = () => NG.orders;
  const W = () => NG.work;
  const PD = () => NG.period;
  const PR = () => NG.pricing;
  const DS = () => NG.discount;
  const PM = () => NG.payments;
  const WT = () => NG.waits;
  const RL = () => NG.rules;
  const R = () => NG.rating;
  const RF = () => NG.referral;
  const P = () => NG.price;

  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  const MONTHS = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
  const isDay = (s) => /^\d{4}-\d\d-\d\d$/.test(String(s || ''));

  // ---------- Формати (3.2) ----------
  /** '2027-05-01' → «1 травня 2027» (рік — лише якщо не поточний за Києвом); з годиною — «20 грудня о 10:00». */
  function day(iso, time) {
    if (!isDay(iso)) return '';
    const y = Number(iso.slice(0, 4));
    let s = `${Number(iso.slice(8))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
    if (y !== Number(U.today().slice(0, 4))) s += ' ' + y;
    if (time) s += ' о ' + time;
    return s;
  }
  const money = (v, cur) => (v == null || v === '' || isNaN(Number(v)) ? '' : U.money(v, cur || 'USD'));

  /**
   * Ім’я в кличному відмінку (Е5-15 — Б) за простими правилами: Олена → Олено, Марія → Маріє, Оля → Олю,
   * Ілля → Ілле, Андрій → Андрію, Іван → Іване, Павло → Павле, Марко → Марку, Олег → Олеже, Ігор → Ігорю,
   * Василь → Василю, Любов → Любове. Невідоме закінчення (і ім’я з кількох слів) — без змін.
   */
  function vocative(nameIn) {
    const n = String(nameIn || '').trim();
    if (!n || /[\s-]/.test(n) || n.length < 2) return n;
    const low = n.toLowerCase();
    const cons = 'бвгґджзклмнпрстфхцчшщ';
    const base = (k) => n.slice(0, n.length - k);
    if (low === 'ігор') return n + 'ю';
    if (/ія$/.test(low)) return base(1) + 'є';
    if (/я$/.test(low)) {
      const a = low[low.length - 2];
      const b = low[low.length - 3];
      if (a && a === b && cons.includes(a)) return base(1) + 'е'; // Ілля → Ілле
      return base(1) + 'ю';
    }
    if (/[жчшщ]а$/.test(low)) return base(1) + 'е';
    if (/а$/.test(low)) return base(1) + 'о';
    if (/ко$/.test(low)) return base(1) + 'у';
    if (/о$/.test(low)) return base(1) + 'е';
    if (/й$/.test(low)) return base(1) + 'ю';
    if (/ь$/.test(low)) return base(1) + 'ю';
    if (/г$/.test(low)) return base(1) + 'же';
    if (/[бвдзклмнпрстф]$/.test(low)) return n + 'е';
    return n;
  }

  const LEVEL = { c2: '2 курс', c3: '3 курс', bachelor: 'бакалаврська', master: 'магістерська' };
  const PKG = { all: 'all-inclusive', standart: 'standart', theory: 'theory only', empirics: 'empirica only' };
  /** Назва роботи в називному й знахідному (3.2): { nom, acc } або null (рівень чи тип ще не обрано). */
  function workNames(o) {
    if (!o) return null;
    if (o.kind === 'course') {
      if (o.level === 'c2' || o.level === 'c3') { const n = o.level === 'c2' ? 2 : 3; return { nom: `курсова ${n} курсу`, acc: `курсову ${n} курсу` }; }
      if (o.level !== 'bachelor' && o.level !== 'master') return null;
      const b = o.level === 'bachelor';
      if (o.pkg === 'theory') return b ? { nom: 'курсова 4 курсу', acc: 'курсову 4 курсу' } : { nom: 'курсова магістратури', acc: 'курсову магістратури' };
      if (o.pkg === 'empirics') return b ? { nom: 'емпірика бакалаврської', acc: 'емпірику бакалаврської' } : { nom: 'емпірика магістерської', acc: 'емпірику магістерської' };
      if (o.pkg === 'all' || o.pkg === 'standart') return b ? { nom: 'бакалаврська', acc: 'бакалаврську' } : { nom: 'магістерська', acc: 'магістерську' };
      return null;
    }
    if (o.kind === 'science') {
      const m = { referat: ['реферат', 'реферат'], practical: ['практична', 'практичну'], report: ['наукова доповідь', 'наукову доповідь'], indz: ['ІНДЗ', 'ІНДЗ'] }[o.sciType];
      if (m) return { nom: m[0], acc: m[1] };
      if (o.sciType === 'other') { const s = String(o.sciTypeNote || '').trim(); return { nom: s || 'робота', acc: s || 'роботу' }; }
    }
    if (o.kind === 'survey') return { nom: 'гугл-опитувальник під ключ', acc: 'гугл-опитувальник під ключ' };
    return null;
  }

  // ---------- Контекст: що CRM знає про замовлення й клієнта ----------
  /**
   * opts — { order, client, wait (id очікування — з «Нагадати»), term ({ part, due, sum, faster } — з «Змінити строк») }.
   * Усе рахується ліниво й один раз на вікно.
   */
  function context(opts) {
    const o = opts.order || null;
    const c = opts.client || (o ? O().clientOf(o) : null);
    const today = U.today();
    const memo = {};
    const once = (k, fn) => (k in memo ? memo[k] : (memo[k] = fn()));
    const x = { o, c, today, wait: opts.wait || '', term: opts.term || null, cur: (o && o.currency) || (o && (o.kind === 'science' || o.kind === 'survey') ? 'UAH' : 'USD') };
    const two = !!o && W().isTwoPart(o);
    x.two = two;
    x.science = !!o && o.kind === 'science';
    x.survey = !!o && o.kind === 'survey';
    x.noPkg = x.science || x.survey; // шаблон 3: «, пакет [пакет]» прибирається (Е5-18; опитувальник — крок 2а)
    x.thesis = !!o && o.kind === 'course' && (o.level === 'bachelor' || o.level === 'master');
    x.rd = (o && o.recordDate) || today;

    x.name = () => (c && c.firstName ? vocative(c.firstName) : '');
    x.names = () => once('names', () => workNames(o));
    x.typeNom = () => (x.names() ? x.names().nom : '');
    x.typeAcc = () => (x.names() ? x.names().acc : '');
    x.topic = () => (o && o.topic ? String(o.topic).trim() : '');
    x.pkg = () => (o && o.kind === 'course' && PKG[o.pkg] ? PKG[o.pkg] : '');
    x.levelWord = () => (o && o.kind === 'course' && LEVEL[o.level] ? LEVEL[o.level] : '');
    x.toPay = () => (o ? O().toPay(o) : null);
    x.left = (part) => (o && PM() ? PM().left(o, part) : null);
    /** Лишилось до сплати за здане (3.2): у повних пакетах — за здані частини, а якщо жодну ще не здано — за обидві. */
    x.leftSub = () => {
      if (!o) return null;
      if (!two) return x.left();
      const done = W().PARTS.map((p) => p.id).filter((p) => W().partDone(o, p));
      if (!done.length) return x.left();
      const a = done.map((p) => x.left(p));
      return a.every((v) => v == null) ? null : r2(a.reduce((s, v) => s + (v || 0), 0));
    };
    x.nextDl = () => (o ? O().nextDeadline(o) : { date: '', time: '' });
    x.stageDl = (id) => { const s = o ? W().stagesOf(o).find((y) => y.id === id && y.on) : null; return s && s.deadline ? s.deadline : ''; };
    x.client = () => c;

    // Посилання (26.5, Е5-13, Е5-2)
    x.priceUrl = () => (RL() ? RL().priceUrl() : '');
    x.rulesId = () => (o && o.rulesAgreed && o.rulesAgreed.version) || (RL() ? RL().currentId() || RL().idOn(today) : '');
    x.rulesVer = () => (RL() ? RL().version(x.rulesId()) : null);
    x.rulesUrl = () => { const v = x.rulesVer(); return v && v.url ? String(v.url) : ''; };
    x.hasForm = () => !!o && (o.kind === 'survey' || (o.kind === 'course' && (W().hasAddon(o, 'questionnaire') || !!(o.free || {}).questionnaire)));
    x.formUrl = () => (o && o.formUrl ? String(o.formUrl) : '');

    // Знижка замовлення для «до сплати зі знижкою» (Е4-23) — як у блоці «Варіанти строку з цінами»
    x.disc = () => once('disc', () => {
      if (!o) return null;
      const n = (v) => Number(v) || 0;
      if (two) {
        const p = { theory: n(W().partOf(o, 'theory').discount), empirics: n(W().partOf(o, 'empirics').discount) };
        return p.theory + p.empirics > 0 ? { parts: p } : null;
      }
      return n(o.discount) > 0 ? { amount: n(o.discount) } : null;
    });
    /** Що клієнт заплатить за варіант строку: зі знижкою замовлення, а без неї — ціна разом з add-ons. */
    x.payOf = (calc) => (x.disc() && DS() ? DS().payable(calc, x.disc()) : calc.total);
    x.variants = () => once('variants', () => (o && o.kind === 'course' && PR() && PD() && PD().ready() ? PR().variants(o, { client: c }) : []));
    x.variantsText = () => x.variants().map((v) => `${v.label} - ${money(x.payOf(v.calc), 'USD')}`).join('; ');

    // Шаблон 2: чотири пакети рівня, строк «до звичайного дедлайну», без add-ons, зі знижкою клієнта (Е5-17)
    x.dueFor = (pkg) => {
      if (!o || !o.level) return '';
      if (pkg === o.pkg && o.dueBy) return o.dueBy;
      const p = W().proposeDue(o.level, pkg, c, x.rd);
      return p ? p.date : '';
    };
    x.offerCalc = (pkg, extra) => {
      if (!o || o.kind !== 'course' || !o.level || !PR() || !PD() || !PD().ready()) return null;
      const two2 = W().twoPart(o.level, pkg);
      const v = {
        kind: 'course', id: o.id, clientId: o.clientId, level: o.level, pkg, recordDate: x.rd, materialsAt: o.materialsAt || '',
        dueBy: x.dueFor(pkg), addons: {}, presentation: false, stages: {}, earlyBonus: o.earlyBonus || '', currency: 'USD'
      };
      if (two2) v.parts = { theory: { term: 'deadline' }, empirics: { term: 'deadline' } }; else v.term = 'deadline';
      Object.assign(v, extra || {});
      const r = PR().course(v, { client: c });
      return r && r.ok ? { v, calc: r } : null;
    };
    x.offer = (pkg) => once('offer-' + pkg, () => {
      const r = x.offerCalc(pkg);
      if (!r) return null;
      let d = DS() && DS().ready() ? DS().calc(r.v, r.calc, { client: c }) : null;
      if (d && d.ok) {
        // −5% за ранній запис — лише якщо його вже обрано в замовленні (або в пакеті замовлення воно й так діє, 26.14)
        const own = pkg === o.pkg && W().included(o.level, o.pkg).includes('extraSend');
        if (d.sources.some((s) => s.k === 'early') && !(o.earlyBonus === 'pct' || own)) d = dropEarly(d, r.calc);
      }
      const dsc = d && d.ok && d.amount > 0 ? (d.parts ? { parts: d.parts } : { amount: d.amount }) : null;
      return dsc ? DS().payable(r.calc, dsc) : r.calc.work;
    });
    x.addonsText = () => once('addons', () => {
      if (!o || !P()) return '';
      const list = P().at(x.rd);
      const pl = (list && list.addons) || {};
      const word = { presentation: 'презентацію' };
      const pres = ['all', 'standart', 'theory', 'empirics'].map((p) => x.offerCalc(p, { presentation: true })).filter(Boolean).map((r) => r.calc.presentation).filter((v) => v > 0);
      return W().ADDONS.map((a) => {
        let price = '';
        if (a.id === 'presentation') {
          const min = pres.length ? Math.min.apply(null, pres) : Number(pl.presentation) || 0;
          price = min > 0 ? (pres.length && pres.some((v) => v !== min) ? 'від ' : '') + money(min, 'USD') : '';
        } else if (Number(pl[a.id]) > 0) price = money(Number(pl[a.id]), 'USD');
        return (word[a.id] || a.label) + (price ? ` (${price})` : '');
      }).join(', ');
    });
    /** Шаблон 2, [дедлайн]: 2–3 курс — «Здача до»; бакалаврська й магістерська — дві дати (Е5-16 — А). */
    x.due2 = () => {
      if (!o || o.kind !== 'course' || !o.level) return '';
      if (!x.thesis) return o.dueBy || x.dueFor(o.pkg || 'all');
      const th = x.dueFor('all');
      if (th && x.offerCalc('all')) {
        const fin = W().dueFinal({ kind: 'course', level: o.level, pkg: 'all', dueBy: th });
        return fin ? `${day(th)} (теорія) і ${day(fin)} (емпірика)` : '';
      }
      const a = x.dueFor('theory');
      const b = x.dueFor('empirics');
      return a && b ? `${day(a)} (теорія) і ${day(b)} (емпірика)` : '';
    };

    // Шаблон 18а: найкоротший варіант, довший за 2 тижні
    x.soon = () => once('soon', () => {
      const list = x.variants().filter((v) => !String(v.key).split('|').includes('weeks2'));
      const v = list[list.length - 1];
      if (!v) return null;
      let due = '';
      if (!two) {
        const t = PD().terms(o, '', { client: c }).list.find((y) => y.id === v.terms['']);
        due = t ? t.deadline : '';
      } else {
        const th = PD().terms(o, 'theory', { client: c }).list.find((y) => y.id === v.terms.theory);
        const st = Object.assign({}, o.stages || {});
        if (th && !(st.theory || {}).done) st.theory = Object.assign({}, st.theory || {}, { deadline: th.deadline || '' });
        const em = PD().terms(Object.assign({}, o, { stages: st }), 'empirics', { client: c }).list.find((y) => y.id === v.terms.empirics);
        due = em ? em.deadline : '';
      }
      return { due, price: x.payOf(v.calc) };
    });

    // Ранній тариф і бонус (шаблон 3; 13.2а, 11.5, 26.14)
    x.early = () => once('early', () => {
      if (!o || o.kind !== 'course' || !PD() || !PD().ready()) return null;
      const inf = PD().info(o, { client: c });
      return inf && inf.early ? inf.early : null;
    });
    x.earlyOnlyPct = () => !!o && (W().included(o.level, o.pkg).includes('extraSend') || !!(o.free && o.free.extraSend && o.free.extraSend !== 'early'));

    // Очікування (шаблони 4, 5, 14)
    x.waits = () => once('waits', () => (o && WT() ? WT().openOf(o) : []));
    x.waitOf = (what) => {
      const l = x.waits().filter((w) => w.what === what);
      return l.find((w) => w.id === x.wait) || l[0] || null;
    };
    x.waitIdx = () => {
      const w = x.waits().find((y) => y.id === x.wait) || x.waits()[0];
      return w ? (w.what === 'table' ? 0 : w.what === 'plan' ? 1 : null) : null;
    };
    const WHAT = ['table', 'plan'];
    x.waitDue = (idx) => { const w = idx == null ? null : x.waitOf(WHAT[idx]); return w && w.due ? w.due : ''; };
    x.waitDl = (idx) => (idx === 0 ? (o && o.deadline) || '' : idx === 1 ? x.nextDl().date || '' : '');
    x.tableDue = () => {
      const w = x.waitOf('table');
      return (w && w.due) || x.stageDl('waitTable') || x.stageDl('collection') || '';
    };

    // Шаблон 10: кінець раннього запису за курсом клієнта; бонус за рівнем (Е5-3)
    x.earlyEnd = () => once('earlyEnd', () => {
      if (!c || !PD() || !PD().ready()) return '';
      const m = Number(today.slice(5, 7));
      const Y = m >= 6 && m <= 8 ? Number(today.slice(0, 4)) : U.academicYear(today);
      const course = W().courseAt(c, Y);
      const pick = course === 'b2' || course === 'b3' ? ['course23', Y + 1] : course === 'm1' ? ['mastTheory', Y + 1] : course === 'b4' ? ['bachTheory', Y] : null;
      if (!pick) return '';
      const md = PD().dueMd(pick[0]);
      if (!md) return '';
      const cyc = PD().cycle(pick[0], PD().mdOf(pick[1], md));
      return cyc && cyc.starts && cyc.starts.late ? U.addDays(cyc.starts.late, -1) : '';
    });
    x.level = () => once('level', () => {
      if (!c || !R() || !R().ready()) return null;
      const X = R().context();
      const amb = RF() ? RF().ambassador(c, X) : null;
      if (amb && amb.active) return 'ambassador';
      if (c.problem) return 'problem';
      return R().level(c, X) || null;
    });
    x.bonus10 = () => {
      const lv = x.level();
      if (!lv) return '';
      const b = R().valuesAt(R().doc('bonus'), today) || {};
      const d = b.discounts || {};
      const pct = (k) => U.num(Number(d[k]) || 0) + '%';
      if (lv === 'ambassador') return `знижка ${pct('ambassador')} і безкоштовний add-on раз на семестр`;
      if (lv === 'gold') return `знижка ${pct('gold')}, безкоштовні правки керівника і пріоритет у черзі`;
      if (lv === 'reliable') return 'безкоштовний add-on раз на семестр';
      return '';
    };
    x.bonusDrop = () => { const lv = x.level(); return !!lv && !['ambassador', 'gold', 'reliable'].includes(lv); };

    // Гроші проблемних (13, 16)
    x.prepay = () => once('prepay', () => (o && PM() ? PM().prepay(o) : null));
    x.cancelParts = () => (o && PM() ? PM().pieces(o) : []);
    x.cancelSum = (done) => { if (!o || !PM()) return null; const r = PM().cancelCalc(o, done || PM().doneGuess(o)); return r && r.ok ? r.sum : null; };

    // Шаблон 11: день здачі (у повному пакеті, де здано лише теорію, — день виконання етапу «теорія»)
    x.subDay = () => {
      if (!o) return '';
      if (two && !W().SUBMITTED.includes(o.status) && W().partDone(o, 'theory')) return ((o.stages || {}).theory || {}).done || '';
      return O().submittedDay(o) || '';
    };
    return x;
  }

  /** Знижка без −5% за ранній запис (шаблон 2: бонус — лише якщо його вже обрано в замовленні). */
  function dropEarly(d0, snap) {
    const d = JSON.parse(JSON.stringify(d0));
    d.sources = d.sources.filter((s) => s.k !== 'early');
    d.sum = d.sources.reduce((a, s) => a + s.pct, 0);
    d.pct = d.off ? 0 : Math.min(d.sum, d.room);
    d.amount = r2(d.base * d.pct / 100);
    if (d.parts && snap && snap.ratio) {
      const T2 = Number(snap.ratio.theory) || 0;
      const E2 = Number(snap.ratio.empirics) || 0;
      const th = T2 + E2 > 0 ? Math.round(r2(d.amount * T2 / (T2 + E2))) : 0;
      d.parts = { theory: th, empirics: r2(d.amount - th) };
    }
    return d;
  }

  // ---------- Правила за місцем дужки (розділ 4 завдання) ----------
  const HINT = {
    price: 'Посилання на прайс ще немає: Налаштування → «Правила».',
    form: 'Посилання ще немає: «Редагувати» замовлення → «Посилання на гугл-опитувальник».',
    noForm: 'У цьому замовленні немає гугл-опитувальника.',
    prepay: 'Клієнт не проблемний або замовлення — «за згодою обох»: передоплата не потрібна.',
    prepaySurvey: 'Для гугл-опитувальника під ключ передоплата не потрібна.'
  };
  const rulesHint = (x) => {
    const v = x.rulesVer();
    return `У версії правил ${v ? 'від ' + U.dateShort(v.date) : RL() ? RL().label(x.rulesId()) : ''} ще немає посилання для клієнтів: Налаштування → «Правила».`;
  };
  const V = (key, label, input, get, extra) => Object.assign({ key, kind: 'value', label, input: input || 'text', get }, extra || {});
  const CH = (key, label, get, extra) => Object.assign({ key, kind: 'choice', label, get }, extra || {});
  const SEN = (key, label, get, extra) => Object.assign({ key, kind: 'sentence', label, get }, extra || {});

  const NAME = V('name', 'Ім\'я', 'text', (x) => x.name());
  const TOPIC = V('topic', 'Тема', 'text', (x) => x.topic());
  const LEFT_SUB = V('leftSub', 'Лишилось до сплати', 'money', (x) => x.leftSub());
  const PRICE_URL = V('priceUrl', 'Посилання на прайс', 'url', (x) => x.priceUrl(), { hint: (x) => (x.priceUrl() ? '' : HINT.price) });
  const RULES_URL = V('rulesUrl', 'Посилання на правила', 'url', (x) => x.rulesUrl(), { hint: (x) => (x.rulesUrl() ? '' : rulesHint(x)) });
  const FORM_URL = V('formUrl', 'Посилання на опитувальник', 'url', (x) => x.formUrl(), { hint: (x) => (x.formUrl() ? '' : x.hasForm() ? HINT.form : x.o ? HINT.noForm : '') });
  const WAIT = CH('what', 'Що чекаємо', (x) => x.waitIdx());
  const WAIT_DUE = V('waitDue', 'Надіслати до', 'date', (x, v) => x.waitDue(v.what), { deps: ['what'] });
  const WAIT_DL = V('waitDl', 'Дедлайн', 'date', (x, v) => x.waitDl(v.what), { deps: ['what'] });
  const EMPTY_DATE = (key, label) => V(key, label, 'date', () => '');
  const pricePkg = (pkg, label) => V('p-' + pkg, label, 'money', (x) => x.offer(pkg), { cur: 'USD' });

  /** Правила кожного шаблону: [частина][номер дужки] → поле. */
  const RULES = {
    t1: () => [[NAME]],
    t2: (x) => [[
      V('level', 'Рівень', 'text', (y) => (y.thesis ? (y.o.level === 'bachelor' ? 'бакалаврської' : 'магістерської') : y.levelWord()), { thesis: x.thesis }),
      pricePkg('all', 'Ціна all-inclusive'), pricePkg('standart', 'Ціна standart'), pricePkg('theory', 'Ціна theory only'), pricePkg('empirics', 'Ціна empirica only'),
      V('due2', 'Здача до', x.thesis ? 'text' : 'date', (y) => y.due2()),
      PRICE_URL,
      V('addons', 'Add-ons', 'text', (y) => y.addonsText())
    ]],
    t2a: () => [[
      V('pkg', 'Пакет', 'text', (y) => y.pkg()),
      V('variants', 'Варіанти строку з цінами', 'text', (y) => y.variantsText()),
      SEN('eachPart', 'Додати слова «на кожну частину»', (y) => y.two)
    ]],
    t2b: () => [[
      CH('why2b', 'Чому термінове', (y) => {
        if (!y.o || !y.o.dueBy) return null;
        const left = U.daysBetween(y.rd, y.o.dueBy);
        return left >= 0 && left <= 13 ? 0 : 1;
      }),
      V('pkg', 'Пакет', 'text', (y) => y.pkg()),
      V('toPay', 'Ціна', 'money', (y) => y.toPay())
    ]],
    t2v: () => [[
      CH('lvl2v', 'Рівень', (y) => (y.o && y.o.level === 'bachelor' ? 0 : y.o && y.o.level === 'master' ? 1 : null)),
      V('thDue', 'Дедлайн теорії', 'date', (y) => {
        if (!y.thesis || !PD() || !PD().ready()) return '';
        const md = PD().dueMd(y.o.level === 'bachelor' ? 'bachTheory' : 'mastTheory');
        return md ? PD().onOrBefore(md, U.addDays(y.rd, -1)) : '';
      }),
      V('empPrice', 'Ціна', 'money', (y) => {
        if (!y.thesis) return null;
        if (y.o.pkg === 'empirics') return y.toPay();
        const r = y.offerCalc('empirics');
        return r ? r.calc.work : null;
      }, { cur: 'USD' }),
      V('empDue', 'Здача до', 'date', (y) => (!y.thesis ? '' : y.o.pkg === 'empirics' ? y.o.deadline || y.o.dueBy || '' : y.dueFor('empirics')))
    ]],
    t3: (x) => [[
      V('typeNom', 'Тип роботи', 'text', (y) => y.typeNom()),
      TOPIC,
      V('pkg', 'Пакет', 'text', (y) => y.pkg(), { drop: x.noPkg ? ', пакет ' : '' }),
      V('dl3', 'Дедлайн', 'text', (y) => {
        const o = y.o;
        if (!o) return '';
        if (y.two) {
          const th = W().partDeadline(o, 'theory');
          if (th && o.deadline) return `${day(th)} (теорія) і ${day(o.deadline)} (емпірика)`;
          return day(th || o.deadline);
        }
        return day(o.deadline, o.deadlineTime);
      }),
      V('toPay', 'Сума', 'money', (y) => y.toPay()),
      SEN('earlyOn', 'Додати речення про ранній тариф', (y) => { const e = y.early(); return !!(e && e.state === 'pending'); },
        { nested: [V('earlyUntil', 'Тема й методичка до', 'date', (y) => { const e = y.early(); return e && e.until ? e.until : ''; })] }),
      SEN('bonusOn', 'Додати речення про бонус за ранній запис', (y) => {
        const e = y.early();
        return !!(e && (e.state === 'pending' || e.state === 'met') && y.c && !y.c.problem && !y.o.earlyBonus);
      }, { short: x.earlyOnlyPct() }),
      RULES_URL
    ]],
    t4: () => [[
      FORM_URL,
      V('goal', 'Скільки відповідей', 'num', (y) => (y.o && W().showRespondents(y.o) ? String(W().resp(y.o).goal) : '')),
      V('sendBy', 'Надіслати до', 'date', (y) => y.tableDue())
    ]],
    t5: () => [[WAIT, WAIT_DL, WAIT_DUE]],
    t6: () => [[
      CH('send', 'Що надсилаю', (y) => (y.two && !W().partDone(y.o, 'theory') ? 0 : y.o ? 1 : null)),
      V('sum6', 'Лишилось до сплати', 'money', (y, v) => (v.send === 0 && y.two ? y.left('theory') : y.left()), { deps: ['send'] })
    ]],
    t7: () => [[LEFT_SUB, V('typeAcc', 'За що', 'text', (y) => y.typeAcc())]],
    t8: () => [[V('revDue', 'Повернути правки до', 'date', (y) => y.stageDl('revisions'))], []],
    t9: () => [[]],
    t10: () => [[
      NAME,
      V('earlyEnd', 'Кінець раннього запису', 'date', (y) => y.earlyEnd()),
      V('bonus10', 'Бонус', 'text', (y) => y.bonus10(), { dropSentence: (y) => y.bonusDrop() })
    ]],
    t11: () => [[NAME, TOPIC, V('subDay', 'Здано', 'date', (y) => y.subDay()), LEFT_SUB, EMPTY_DATE('answerBy', 'Чекаю відповіді до')]],
    t12: () => [[NAME, LEFT_SUB, TOPIC, EMPTY_DATE('closeBy', 'Закрити до')]],
    t13: () => [[
      NAME,
      V('typeAcc', 'Тип роботи', 'text', (y) => y.typeAcc()),
      V('prepay', 'Передоплата', 'money', (y) => { const p = y.prepay(); return p && p.amount != null ? p.amount : null; },
        { hint: (y) => (y.o && !y.prepay() ? (y.survey ? HINT.prepaySurvey : HINT.prepay) : '') })
    ]],
    t14: () => [[NAME, WAIT, WAIT_DUE, WAIT_DL, EMPTY_DATE('newDue', 'Нова дата здачі'), EMPTY_DATE('ifBy', 'Якщо надішлеш до')]],
    t15: () => [[V('what15', 'Що саме змінити', 'text', () => ''), V('extra15', 'Доплата', 'money', () => null), EMPTY_DATE('newDue', 'Нова дата здачі')]],
    t15a: () => [
      [
        V('part15', 'Частина', 'text', (y) => (y.term ? y.term.part : '')),
        V('fastDue', 'Готово до', 'date', (y) => (y.term ? y.term.due : '')),
        V('sumNow', 'Ціна зараз', 'money', (y) => y.toPay()),
        V('newSum', 'Нова ціна', 'money', (y) => (y.term ? y.term.sum : null))
      ],
      [
        V('newSum', 'Нова ціна', 'money', (y) => (y.term ? y.term.sum : null)),
        V('slowDue', 'Здача до', 'date', (y) => (y.term ? y.term.due : ''))
      ]
    ],
    t16: (x) => [[
      x.noPkg || !x.o ? V('done16t', 'Зроблено', 'text', () => '')
        : Object.assign({ key: 'done16', kind: 'parts', label: 'Зроблено', get: (y) => { const g = PM().doneGuess(y.o); const out = {}; y.cancelParts().forEach((p) => { out[p] = !!g[p]; }); return out; } }),
      V('sum16', 'Оплата за зроблене', 'money', (y, v) => (y.noPkg || !y.o ? null : y.cancelSum(Object.assign({ theory: false, empirics: false }, v.done16 || {}))), { deps: ['done16'] })
    ]],
    t17: () => [[NAME]],
    t18: () => [[NAME]],
    t18a: () => [[
      NAME,
      V('soonDue', 'Можемо до', 'date', (y) => { const s = y.soon(); return s ? s.due : ''; }),
      V('soonPrice', 'За ціною', 'money', (y) => { const s = y.soon(); return s ? s.price : null; }, { cur: 'USD' })
    ]]
  };

  // ---------- За назвою (3.4) ----------
  const BY_NAME = {
    'ім\'я': () => NAME,
    'тип роботи': () => V('typeNom', '', 'text', (y) => y.typeNom()),
    'робота': () => V('typeAcc', '', 'text', (y) => y.typeAcc()),
    'тема': () => TOPIC,
    'пакет': () => V('pkg', '', 'text', (y) => y.pkg()),
    'рівень': () => V('levelWord', '', 'text', (y) => y.levelWord()),
    'сума': () => V('left', '', 'money', (y) => y.left()),
    'ціна': () => V('toPay', '', 'money', (y) => y.toPay()),
    'дедлайн': () => V('nextDl', '', 'text', (y) => { const d = y.nextDl(); return day(d.date, d.time); }),
    'n': () => V('goal', '', 'num', (y) => (y.o && W().showRespondents(y.o) ? String(W().resp(y.o).goal) : '')),
    'посилання на прайс': () => PRICE_URL,
    'посилання на правила': () => RULES_URL,
    'посилання на опитувальник': () => FORM_URL
  };
  /** Що CRM знає за назвою (у картці клієнта без замовлення — лише [ім'я] і [посилання на прайс]). */
  const NAMES = ['[ім\'я]', '[тип роботи]', '[робота]', '[тема]', '[пакет]', '[рівень]', '[сума]', '[ціна]', '[дедлайн]', '[N]', '[посилання на прайс]', '[посилання на правила]', '[посилання на опитувальник]'];
  const NO_ORDER = ['ім\'я', 'посилання на прайс'];
  function byName(inner, x) {
    const n = T().bname(inner);
    const label = U.cap(String(inner).trim());
    const known = BY_NAME[n] && (x.o || NO_ORDER.includes(n)) ? BY_NAME[n]() : null;
    if (known) return Object.assign({}, known, { label });
    return V('x:' + n, label, 'text', () => '');
  }

  /**
   * Поля частини шаблону t для версії who: { slots: [поле на кожну дужку], mode: 'place' | 'name' }.
   * За місцем — якщо дужки версії збігаються зі стартовими (3.3), інакше — за назвою.
   */
  function slotsFor(t, partIdx, who, x) {
    const text = (t.parts[partIdx] || {})[who] || '';
    const br = T().brackets(text);
    const rule = !t.own && t.start && RULES[t.id] ? RULES[t.id](x) : null;
    const start = rule && t.start.parts[partIdx] ? t.start.parts[partIdx][who] : null;
    if (rule && start != null && T().sameBrackets(start, text) && rule[partIdx] && rule[partIdx].length === br.length) {
      return { mode: 'place', slots: rule[partIdx] };
    }
    return { mode: 'name', slots: br.map((b) => byName(b.inner, x)) };
  }

  /** Початкове значення поля (CRM) з урахуванням уже вибраних значень vals. */
  function compute(slot, x, vals) {
    try {
      const v = slot.get(x, vals || {});
      if (slot.kind === 'value') {
        if (slot.input === 'money') return v == null || v === '' || isNaN(Number(v)) ? null : Number(v);
        return v == null ? '' : String(v);
      }
      if (slot.kind === 'choice') return v == null ? null : Number(v);
      if (slot.kind === 'sentence') return !!v;
      return v;
    } catch (e) {
      // Дані замовлення неповні — поле лишається порожнім, дужка — в тексті
      return slot.kind === 'value' ? (slot.input === 'money' ? null : '') : slot.kind === 'sentence' ? false : null;
    }
  }

  /** Значення поля словами для тексту: '' — не заповнено (дужка лишається). */
  function shown(slot, v, x) {
    if (slot.kind !== 'value') return '';
    if (slot.input === 'money') {
      if (v == null || v === '') return '';
      if (typeof v === 'number') return money(v, slot.cur || x.cur);
      const n = O() ? O().parseAmount(v) : null;
      return n != null && !isNaN(n) ? money(n, slot.cur || x.cur) : String(v).trim();
    }
    if (slot.input === 'date') return isDay(v) ? day(v) : String(v || '').trim();
    return String(v == null ? '' : v).trim();
  }

  /** Що вибрано в t16: 'теорія', 'емпірика' або 'теорія й емпірика'. */
  function partsText(v) {
    const a = [];
    if (v && v.theory) a.push('теорія');
    if (v && v.empirics) a.push('емпірика');
    return a.join(' й ');
  }

  /**
   * Готовий текст частини: segs — [{ t: 'text' | 'fill' | 'gap', s }], text — простий текст, gaps — дужки, що лишились.
   * vals — { key: значення }; touched — { key: true }, якщо поле змінили вручну.
   */
  function render(text, slots, vals, touched, x) {
    const src = String(text || '');
    const br = T().brackets(src);
    const segs = [];
    let pos = 0;
    const push = (t, s) => { if (s !== '' || t === 'cut') segs.push({ t, s }); };
    br.forEach((b, i) => {
      let before = src.slice(pos, b.start);
      pos = b.end;
      const slot = slots[i];
      if (!slot) { push('text', before); push('gap', b.raw); return; }
      const v = vals[slot.key];
      if (slot.kind === 'value') {
        if (slot.drop && before.endsWith(slot.drop)) { push('text', before.slice(0, -slot.drop.length)); push('cut', ''); return; }
        let s = shown(slot, v, x);
        // Шаблон 2 для бакалаврської й магістерської (Е5-16 — А): «курсової на [рівень]» → «бакалаврської»
        if (slot.thesis && !touched[slot.key] && s) {
          if (/курсової на $/.test(before)) before = before.slice(0, -'курсової на '.length);
          else s = s.replace(/ої$/, 'у');
        }
        if (!s && slot.dropSentence && slot.dropSentence(x)) {
          // Звичайному й проблемному — без речення «Для постійних клієнтів …» (Е5-3)
          const m = /(^|[.!?…]\s)([^.!?…]*)$/.exec(before);
          push('text', m ? before.slice(0, m.index + m[1].length) : before);
          push('cut', '');
          const rest = src.slice(pos);
          const end = rest.search(/[.!?…]/);
          pos += end >= 0 ? end + 1 : rest.length;
          return;
        }
        push('text', before);
        if (s) push('fill', s); else push('gap', b.raw);
        return;
      }
      push('text', before);
      if (slot.kind === 'choice') {
        const opts = b.inner.split(' / ').map((y) => y.trim());
        if (v != null && opts[v] != null) push('fill', opts[v]); else push('gap', b.raw);
        return;
      }
      if (slot.kind === 'parts') {
        const s = partsText(v);
        if (s) push('fill', s); else push('gap', b.raw);
        return;
      }
      // Речення в дужках: показується без дужок (вкладені дужки — заповнені) або зникає
      if (!v) { push('cut', ''); return; }
      let inner = b.inner;
      if (slot.short && inner.includes(' або ')) inner = inner.slice(0, inner.indexOf(' або ')).replace(/[\s:,;]+$/, '') + '.';
      const nb = T().brackets(inner);
      let p2 = 0;
      nb.forEach((n, j) => {
        push('fill', inner.slice(p2, n.start));
        const ns = (slot.nested || [])[j];
        const s = ns ? shown(ns, vals[ns.key], x) : '';
        if (s) push('fill', s); else push('gap', n.raw);
        p2 = n.end;
      });
      push('fill', inner.slice(p2));
    });
    push('text', src.slice(pos));
    tidy(segs);
    const out = segs.filter((s) => s.t !== 'cut' && s.s !== '');
    return { segs: out, text: out.map((s) => s.s).join(''), gaps: Array.from(new Set(out.filter((s) => s.t === 'gap').map((s) => s.s))) };
  }

  /** Де щось зникло — без двох пробілів поспіль і без пробілу перед крапкою чи комою (3.1). */
  function tidy(segs) {
    segs.forEach((s, i) => {
      if (s.t !== 'cut') return;
      let a = i - 1;
      while (a >= 0 && segs[a].s === '') a--;
      let b = i + 1;
      while (b < segs.length && segs[b].s === '') b++;
      const prev = a >= 0 ? segs[a] : null;
      const next = b < segs.length ? segs[b] : null;
      const nextStarts = next ? next.s.charAt(0) : '';
      if (prev && / $/.test(prev.s) && (!next || nextStarts === ' ' || /[.,!?;:)]/.test(nextStarts))) prev.s = prev.s.replace(/ $/, '');
      else if (!prev && next && nextStarts === ' ') next.s = next.s.slice(1);
    });
  }

  NG.fill = { day, money, vocative, workNames, context, RULES, BY_NAME, NAMES, slotsFor, compute, shown, render, partsText, HINT };
})(window.NG);
