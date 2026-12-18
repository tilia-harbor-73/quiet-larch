/* ==========================================================================
   js/orders/work.js — поля під тип замовлення (ТЗ 8.3–8.5): довідники
   й розрахунки без екранів.

   Курсова чи диплом (kind = course), 8.3:
     level — c2 | c3 | bachelor | master; pkg — all | standart | theory | empirics
       ('' — ще не обрано, рішення К4-6)
     materialsAt — «Тема й методичка отримані» (дата, 13.2а)
     dueBy — «Здача до»: 1 травня чи 1 листопада року (13.4а, К4-1); у повних
       пакетах — здача теорії, уся робота — через пів року (dueFinal)
     term — строк (13.6), вручну на етапі 1; у повних пакетах — у частинах
     addons — { questionnaire, revisions, respondents, extraSend } (галочки понад
       пакет; ті, що входять у пакет, — 12.4а, не зберігаються); презентація —
       спільне поле presentation (рішення К4-5)
     topic, methods [назви методик], supervisor — тема, методики, керівник
     stages — { plan|theory|…: { mode ('on' | 'off' — вручну, інакше — за пакетом П3), deadline,
       done (дата), doneBy } }; «здача» — дедлайн і статус «здано» замовлення
       (рішення К4-3)
     respondents — { goal (60), got, note } — лічильник (8.3)
     parts — { theory, empirics: { price, discount, discountFor, split,
       payStatus, term } } — дві частини повних пакетів (8.4, рішення К4-2);
       дедлайн теорії — дедлайн етапу «теорія», здача теорії — етап «теорія»
       виконано; дедлайн емпірики — дедлайн замовлення (К4-3). Оплати — у
       спільному списку payments з позначкою part.
   Наукова (kind = science), 8.5:
     sciType — referat | practical | report | indz | other; sciTypeNote — «що саме»
       для «інше» (рішення К4-7); discipline, teacher, topic (тема або номер
       варіанта), volume { n, unit: pages | tasks }; reqFormat, reqLang,
       reqSources, taskUrl (файл із завданням — посилання, 3.7);
       urgency — normal | urgent | very; дата і година здачі — deadline,
       deadlineTime; output { text, theses } + presentation (К4-5).
   Автоматичні період, строки й ціни — етап 3 (27.1).
   Етап 3, крок 2: «Здача до» — за датами з налаштувань націнок (13.4а,
   js/price/period.js): найближча дата, дуже екстрений період якої ще не
   скінчився; повні пакети — за курсом клієнта; у полі — лише дати цієї
   роботи (напр., курсова 2–3 курсу — 1 травня). Поки стартового вмісту
   немає — 1 травня й 1 листопада, як на етапі 1 (К4-1). Здача всієї роботи
   повного пакета — найближча «Здача до» емпірики після теорії.
   Етап 5, крок 2а: гугл-опитувальник під ключ (kind = survey) — назва роботи
   «Гугл-опитувальник»; полів курсової й наукової в нього немає (тема,
   гіпотези, методики — js/orders/form-work.js).
   Оновлено: 17.12.2026 · Етап 5, крок 2а
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const C = () => NG.clients;
  const label = (list, id) => (list.find((x) => x.id === id) || {}).label || '';
  const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');

  // ---------- Курсова чи диплом (8.3) ----------
  const LEVELS = [
    { id: 'c2', label: '2 курс' },
    { id: 'c3', label: '3 курс' },
    { id: 'bachelor', label: 'бакалаврська' },
    { id: 'master', label: 'магістерська' }
  ];
  const PACKAGES = [
    { id: 'all', label: 'all-inclusive' },
    { id: 'standart', label: 'standart' },
    { id: 'theory', label: 'theory only' },
    { id: 'empirics', label: 'empirica only' }
  ];
  /** Курсова 4 курсу — «бакалаврська theory only», курсова магістратури — «магістерська theory only» (8.3). */
  function pkgNote(level, pkg) {
    if (pkg !== 'theory') return '';
    return level === 'bachelor' ? 'курсова 4 курсу' : level === 'master' ? 'курсова магістратури' : '';
  }
  /** Повні пакети бакалаврської й магістерської — дві частини (8.4). */
  const twoPart = (level, pkg) => (level === 'bachelor' || level === 'master') && (pkg === 'all' || pkg === 'standart');
  const isTwoPart = (o) => !!o && o.kind === 'course' && twoPart(o.level, o.pkg);

  // Add-ons у порядку 8.3; що вже входить у пакет — 12.4а
  const ADDONS = [
    { id: 'questionnaire', label: 'гугл-опитувальник' },
    { id: 'revisions', label: 'правки керівника' },
    { id: 'respondents', label: 'залучення респондентів' },
    { id: 'extraSend', label: 'позапланове надсилання частин' },
    { id: 'presentation', label: 'презентація' }
  ];
  function included(level, pkg) {
    if (pkg !== 'all') return [];
    if (level === 'c2') return ['revisions'];
    if (level === 'c3') return ['questionnaire', 'respondents', 'revisions'];
    if (level === 'bachelor' || level === 'master') return ['questionnaire', 'respondents', 'extraSend', 'revisions'];
    return [];
  }
  /** Уточнення до «входить у пакет» (12.4а): залучення респондентів — повне чи допомога. */
  function includedNote(level, id) {
    if (id !== 'respondents') return '';
    return level === 'c3' ? 'повне, 60 осіб' : 'допомога';
  }
  /** Чи є add-on у замовленні: входить у пакет або відмічений. */
  function hasAddon(o, id) {
    if (id === 'presentation') return !!o.presentation;
    return included(o.level, o.pkg).includes(id) || !!(o.addons && o.addons[id]);
  }

  // Етапи (8.3) у сталому порядку; набір за пакетом — рішення П3, 2 курс all-inclusive — К4-4
  const STAGES = [
    { id: 'plan', label: 'план (зміст)' },
    { id: 'theory', label: 'теорія' },
    { id: 'questionnaire', label: 'опитувальник' },
    { id: 'collection', label: 'збір даних' },
    { id: 'waitTable', label: 'чекаємо таблицю від клієнта' },
    { id: 'empirics', label: 'емпірика' },
    { id: 'revisions', label: 'правки керівника' },
    { id: 'submit', label: 'здача' }
  ];
  const BASE_STAGES = {
    all: ['plan', 'theory', 'questionnaire', 'collection', 'empirics', 'revisions', 'submit'],
    standart: ['plan', 'theory', 'waitTable', 'empirics', 'submit'],
    theory: ['plan', 'theory', 'submit'],
    empirics: ['waitTable', 'empirics', 'submit']
  };
  const ADDON_STAGE = { questionnaire: 'questionnaire', respondents: 'collection', revisions: 'revisions' };
  const SUBMITTED = ['submitted', 'paid', 'closed'];

  /** Етапи, які CRM вмикає сама: за пакетом + add-ons «опитувальник», «залучення респондентів», «правки керівника». */
  function defaultStages(level, pkg, addons) {
    if (!pkg || !BASE_STAGES[pkg]) return [];
    let base = BASE_STAGES[pkg].slice();
    if (pkg === 'all' && level === 'c2') base = base.filter((s) => s !== 'questionnaire');
    Object.keys(ADDON_STAGE).forEach((a) => { if (addons && addons[a] && !base.includes(ADDON_STAGE[a])) base.push(ADDON_STAGE[a]); });
    return STAGES.map((s) => s.id).filter((id) => base.includes(id));
  }

  /**
   * Етапи замовлення: [{ id, label, on, auto, locked, deadline, done, doneBy, tied }].
   * auto — так вирішила б CRM (без ручного вмикання); locked — не вимикається
   * (теорія в повних пакетах — це частина «теорія», К4-3); tied — «здача»: дедлайн
   * і виконання беруться із замовлення.
   */
  function stagesOf(o, src) {
    const v = src || o;
    if (!v || v.kind !== 'course' || !v.pkg) return [];
    const def = defaultStages(v.level, v.pkg, v.addons);
    const two = twoPart(v.level, v.pkg);
    const st = v.stages || {};
    return STAGES.map((s) => {
      const x = st[s.id] || {};
      const auto = def.includes(s.id);
      const locked = two && s.id === 'theory';
      const on = locked ? true : x.mode === 'on' ? true : x.mode === 'off' ? false : auto;
      if (s.id === 'submit') {
        return { id: s.id, label: s.label, on, auto, locked, tied: true, deadline: v.deadline || '', done: SUBMITTED.includes(v.status) ? 'status' : '', doneBy: '' };
      }
      return { id: s.id, label: s.label, on, auto, locked, tied: false, deadline: x.deadline || '', done: x.done || '', doneBy: x.doneBy || '' };
    });
  }
  const stageLabel = (id) => label(STAGES, id);

  // ---------- Строк (13.6, 13.9) — вручну на етапі 1 ----------
  const TERMS = [
    { id: 'deadline', label: 'до звичайного дедлайну' },
    { id: 'season', label: 'за сезон (3 місяці)' },
    { id: 'month', label: 'за місяць' },
    { id: 'weeks2', label: 'за 2 тижні' }
  ];
  /** Варіанти строку: у магістерській сезон — 4,5 місяця (13.6); у бакалаврській theory only сезону немає (13.9). */
  function termOptions(level, pkg) {
    return TERMS.filter((t) => !(t.id === 'season' && level === 'bachelor' && pkg === 'theory'))
      .map((t) => (t.id === 'season' && level === 'master' ? { id: t.id, label: 'за 4,5 місяця' } : t));
  }
  const termLabel = (level, pkg, id) => label(termOptions(level, pkg), id) || label(TERMS, id);

  // ---------- «Здача до» (13.4а, 13.3, рішення К4-1) ----------
  const PD = () => NG.period;
  const MONTHS_GEN = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
  /** '2027-05-01' → '1 травня 2027'. */
  function dueLabel(iso) {
    if (!iso || !/^\d{4}-\d\d-\d\d$/.test(iso)) return iso ? U.dateShort(iso) : '';
    return `${Number(iso.slice(8))} ${MONTHS_GEN[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
  }
  /**
   * Варіанти для поля: дні mds ('ММ-ДД'; за замовчуванням — 1 травня й 1 листопада)
   * з року до 2 років назад і на 3 роки вперед (+ поточне значення).
   */
  function dueOptions(current, around, mds) {
    const y = Number((around || U.today()).slice(0, 4));
    const days = mds && mds.length ? mds : ['05-01', '11-01'];
    const out = [];
    for (let k = y - 2; k <= y + 3; k++) days.forEach((md) => out.push(`${k}-${md}`));
    if (current && !out.includes(current)) out.push(current);
    return out.sort().map((d) => ({ id: d, label: dueLabel(d) }));
  }
  /** Найближча дата здачі, дуже екстрений період якої ще не скінчився (13.4а): травень — до 31.05, листопад — до 30.11. */
  function nearest(month, date) {
    const y = Number(date.slice(0, 4));
    const md = date.slice(5);
    if (month === 'may') return (md <= '05-31' ? y : y + 1) + '-05-01';
    return (md <= '11-30' ? y : y + 1) + '-11-01';
  }
  /** Те саме за налаштуваннями націнок (робота таблиці 13.2); без них — як на етапі 1. */
  function near(work, month, date) {
    const p = PD();
    return (p && p.ready() && p.nearestDue(work, date)) || nearest(month, date);
  }
  /** 'ММ-ДД' «Здача до» роботи з налаштувань або запасне значення. */
  function dueDay(work, fallback) {
    const p = PD();
    return (p && p.ready() && p.dueMd(work)) || fallback;
  }
  const NEXT = { b1: 'b2', b2: 'b3', b3: 'b4', m1: 'm2', m2: 'grad' };
  const PREV = { b2: 'b1', b3: 'b2', b4: 'b3', m2: 'm1' };
  /** Курс клієнта в навчальному році Y (з урахуванням переходу 1 вересня); '' — невідомо (напр., після 4 курсу). */
  function courseAt(c, Y) {
    if (!c || !c.course) return '';
    const y0 = C().courseYearOf(c);
    let course = c.course;
    let y = y0;
    let skip = !!c.noPromote;
    while (y < Y) {
      y += 1;
      if (skip) { skip = false; continue; }
      if (course === 'grad') continue;
      if (!NEXT[course]) return ''; // після 4 курсу — магістратура чи випуск (9.5), невідомо
      course = NEXT[course];
    }
    while (y > Y) {
      if (!PREV[course]) return '';
      course = PREV[course];
      y -= 1;
    }
    return course;
  }
  // Скільки років до 4 курсу бакалаврату / рік вступу в магістратуру — від навчального року Y
  const TO_B4 = { b1: 3, b2: 2, b3: 1, b4: 0 };
  const ENTRY = { b1: 4, b2: 3, b3: 2, b4: 1, m1: 0, m2: -1 };

  /**
   * Що CRM пропонує в «Здача до» (13.4а): { date, why } або null.
   * date — дата запису (від неї рахуються періоди 13.2); client — клієнт (курс для 13.3 і повних пакетів).
   */
  function proposeDue(level, pkg, client, date) {
    const d = date || U.today();
    if (!level) return null;
    if (level === 'c2' || level === 'c3') return { date: near('course23', 'may', d), why: 'найближча здача курсової 2–3 курсу' };
    if (!pkg) return null;
    const Y = U.academicYear(d);
    const course = courseAt(client, Y);
    if (level === 'bachelor') {
      if (pkg === 'theory') return { date: near('bachTheory', 'nov', d), why: 'найближча здача курсової 4 курсу' };
      if (pkg === 'empirics') return { date: near('bachEmp', 'may', d), why: 'найближча здача емпірики бакалаврської' };
      if (TO_B4[course] != null) return { date: `${Y + TO_B4[course]}-${dueDay('bachTheory', '11-01')}`, why: 'теорія — у рік, коли клієнт на 4 курсі', byCourse: true };
      return { date: near('bachTheory', 'nov', d), why: 'найближча здача теорії бакалаврської (курс клієнта не вказано)' };
    }
    // магістерська
    if (pkg === 'theory') return { date: near('mastTheory', 'may', d), why: 'найближча здача курсової магістратури' };
    if (ENTRY[course] != null) {
      const entry = Y + ENTRY[course];
      if (pkg === 'empirics') return { date: `${entry + 1}-${dueDay('mastEmp', '11-01')}`, why: '1 листопада наступного року після вступу (за курсом клієнта)' };
      return { date: `${entry + 1}-${dueDay('mastTheory', '05-01')}`, why: 'теорія — 1 травня першого року магістратури (за курсом клієнта)', byCourse: true };
    }
    if (pkg === 'empirics') return { date: near('mastEmp', 'nov', d), why: 'найближча здача емпірики магістерської (курс клієнта не вказано)' };
    return { date: near('mastTheory', 'may', d), why: 'найближча здача теорії магістерської (курс клієнта не вказано)' };
  }
  /** Здача всієї роботи: у повних пакетах — найближча «Здача до» емпірики після теорії (13.17), інакше — «Здача до». */
  function dueFinal(o) {
    if (!o || !o.dueBy) return '';
    if (!isTwoPart(o)) return o.dueBy;
    const p = PD();
    return (p && p.ready() && p.finalDue(o.level, o.dueBy)) || U.addMonths(o.dueBy, 6);
  }

  // ---------- Частини повних пакетів (8.4, К4-2, К4-3) ----------
  const PARTS = [
    { id: 'theory', label: 'Теорія' },
    { id: 'empirics', label: 'Емпірика' }
  ];
  const partOf = (o, id) => ((o && o.parts) || {})[id] || {};
  /** Здана частина: теорія — етап «теорія» виконано; емпірика — статус «здано». */
  function partDone(o, id) {
    if (id === 'theory') return !!((o.stages || {}).theory || {}).done;
    return SUBMITTED.includes(o.status);
  }
  /** Дедлайн частини: теорія — дедлайн етапу «теорія», емпірика — дедлайн замовлення. */
  function partDeadline(o, id) {
    if (id === 'theory') return ((o.stages || {}).theory || {}).deadline || '';
    return o.deadline || '';
  }

  // ---------- Лічильник респондентів (8.3) ----------
  const showRespondents = (o) => !!o && o.kind === 'course' && !!o.pkg && hasAddon(o, 'respondents');
  function resp(o) {
    const r = (o && o.respondents) || {};
    return { goal: r.goal > 0 ? r.goal : 60, got: r.got > 0 ? r.got : 0, note: r.note || '' };
  }
  /** Потрібний темп: { left, days, perDay, deadline, late } — до дедлайну етапу «збір даних». */
  function pace(o, todayIn) {
    const r = resp(o);
    const left = Math.max(0, r.goal - r.got);
    const deadline = ((o.stages || {}).collection || {}).deadline || '';
    if (!deadline) return { left, deadline: '' };
    const days = U.daysBetween(todayIn || U.today(), deadline) + 1; // разом із сьогоднішнім днем
    if (days <= 0) return { left, deadline, late: true };
    return { left, deadline, days, perDay: left ? Math.ceil(left / days) : 0 };
  }

  // ---------- Наукова (8.5) ----------
  const SCI_TYPES = [
    { id: 'referat', label: 'реферат' },
    { id: 'practical', label: 'практична' },
    { id: 'report', label: 'наукова доповідь' },
    { id: 'indz', label: 'ІНДЗ' },
    { id: 'other', label: 'інше' }
  ];
  const URGENCY = [
    { id: 'normal', label: 'звичайно' },
    { id: 'urgent', label: 'терміново' },
    { id: 'very', label: 'дуже терміново' }
  ];
  const UNITS = [
    { id: 'pages', label: 'сторінок' },
    { id: 'tasks', label: 'завдань' }
  ];
  const OUTPUTS = [
    { id: 'text', label: 'текст' },
    { id: 'presentation', label: 'презентація' },
    { id: 'theses', label: 'тези виступу' }
  ];
  function hasOutput(o, id) {
    if (id === 'presentation') return !!o.presentation;
    return !!(o.output && o.output[id]);
  }
  function volumeText(v) {
    if (!v || v.n == null || v.n === '') return '';
    return `${U.num(v.n)} ${label(UNITS, v.unit) || ''}`.trim();
  }

  // ---------- Назва замовлення ----------
  /** «3 курс standart», «Бакалаврська theory only», «Реферат», «Інше: есе-аналіз», «Гугл-опитувальник». */
  function workLabel(o) {
    if (!o) return '';
    if (o.kind === 'course') {
      if (!o.level) return 'Курсова / диплом';
      return cap(label(LEVELS, o.level)) + (o.pkg ? ' ' + label(PACKAGES, o.pkg) : '');
    }
    if (o.kind === 'science') {
      if (!o.sciType) return 'Наукова';
      if (o.sciType === 'other') return 'Інше' + (o.sciTypeNote ? ': ' + o.sciTypeNote : '');
      return cap(label(SCI_TYPES, o.sciType));
    }
    if (o.kind === 'survey') return 'Гугл-опитувальник';
    return 'Замовлення';
  }

  NG.work = {
    LEVELS, PACKAGES, ADDONS, STAGES, TERMS, PARTS, SCI_TYPES, URGENCY, UNITS, OUTPUTS, SUBMITTED,
    label, pkgNote, twoPart, isTwoPart, included, includedNote, hasAddon, defaultStages, stagesOf, stageLabel,
    termOptions, termLabel, dueLabel, dueOptions, courseAt, proposeDue, dueFinal,
    partOf, partDone, partDeadline, showRespondents, resp, pace, hasOutput, volumeText, workLabel
  };
})(window.NG);
