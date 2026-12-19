/* ==========================================================================
   js/orders/form-work.js — частини форми замовлення під тип (ТЗ 8.3–8.5):
   • курсова чи диплом: рівень (обов’язковий), пакет (можна «ще не обрано» —
     рішення К4-6), тема, методики, керівник; «Тема й методичка отримані»,
     «Здача до» (CRM пропонує сама за 13.4а — К4-1), строк (13.6, 13.9);
     add-ons з «входить у пакет» (12.4а); етапи за пакетом (П3, К4-4) з дедлайнами
     й датою «виконано»; лічильник респондентів (8.3);
   • наукова: тип (обов’язковий; «інше» — з «що саме», К4-7), терміновість,
     дисципліна, викладач, тема або варіант, обсяг, вимоги, що на виході.
   Презентація — одна галочка (рішення К4-5): у курсових — серед add-ons,
   у наукових — у «Що на виході».
   Етап 3, крок 2 (js/price/period.js): під датами — період запису (13.2,
   13.2а) з рядком про ранній тариф; у «Здача до» — лише дати цієї роботи;
   повний пакет після кінця дуже екстреного періоду теорії — не оформлюється,
   CRM пропонує empirica only (8.9, 13.4а, Е3-17); у «Строк» — лише доступні
   варіанти з націнкою (13.6, 13.8–13.11, Е3-19); особистим клієнтам Марка —
   без націнок (1.9, Е3-18). Дедлайн за строком ставить js/orders/form.js (Е3-5).
   Етап 3, крок 3: values() віддає й строк, add-ons, презентацію, тип і
   терміновість наукової — для автоматичної ціни (js/price/calc.js); посеред
   роботи строк у формі заблоковано — його змінює «Змінити строк» у картці
   (13.13, lockTerm); setTerm — обрати варіант строку з цінами (13.20).
   Етап 4, крок 3: під періодом запису — «Бонус за ранній запис» (11.5, Е4-20):
   «ще не обрано» / «−5%» / «безкоштовне позапланове надсилання частин»; видно,
   коли діє ранній тариф (13.2а: тема й методичка надійшли за 14 днів або строк
   ще йде), клієнт не особистий (1.9) і не проблемний (11.3, 11.8). В
   all-inclusive бакалаврської й магістерської надсилання вже в пакеті — лише
   «−5%», без вибору (26.14). Обрано надсилання — галочка add-on стоїть,
   заблокована, «безкоштовно — ранній запис» (поле free, до ціни не додається —
   11.6 правило 7). Ранній тариф перестав діяти — CRM знімає галочку й пише про
   це; платним його ставлять вручну (рішення «б»). values() і read() віддають
   earlyBonus і free.
   Етап 4, крок 4: безкоштовні add-ons — з усіх причин (поле free): золотий клієнт,
   ранній запис, за семестр, купон (js/orders/form-bonus.js — блок «Бонуси
   клієнта», ctx.bonus()). Подарований add-on — галочка стоїть, заблокована, з
   позначкою «безкоштовно — [причина]»; презентація теж може бути подарована.
   values() і read() віддають ще й coupon; setAddon / drawAddons — для блоку
   бонусів; earlySend() — надсилання обрано за ранній запис; el.urgency — поле
   терміновості (під ним — «Бонуси клієнта» наукової).
   Етап 5, крок 2а: «Гугл-опитувальник під ключ» (kind = survey, Е5-23) — блок
   «Опитувальник»: «Тема роботи клієнта» (те саме поле topic, що «Тема» курсової:
   поле переїжджає в блок), «Гіпотези» (hypotheses, до 4 000 знаків),
   «Психодіагностичні методики» (те саме поле methods) і місце для «Посилання на
   гугл-опитувальник» (el.surveyForm — його ставить js/orders/form.js). Рівня,
   пакета, add-ons, етапів, респондентів, строку, «Здача до», періоду запису й
   бонусів у нього немає.
   Етап 5, крок 3 (зміна до ТЗ 8.3 від 18.12.2026, Е5-31 — В): поле
   «Психодіагностичні методики» підказує назви карток з Бази знань (крім тих, що
   в кошику); мітка — до 120 знаків («Вирішив будівник» і); нова підказка під полем.
   Оновлено: 18.12.2026 · Етап 5, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const F = NG.form;
  const U = NG.utils;
  const W = () => NG.work;
  const PD = () => NG.period;
  const DS = () => NG.discount;

  const sec = (title, ...body) => h('fieldset', { class: 'form-sec' }, h('legend', { class: 'form-legend' }, title), ...body);
  const numIn = (v) => (v == null || v === '' ? '' : String(v));
  /** Ціле число з поля: '' → null, не ціле → NaN. */
  function parseInt0(s) {
    const t = String(s == null ? '' : s).replace(/\s+/g, '');
    if (!t) return null;
    return /^\d+$/.test(t) ? Number(t) : NaN;
  }
  /** Посилання на файл (3.7): https://… або drive.google.com/… → з https://. */
  function normUrl(s) {
    if (!s) return '';
    if (/^https?:\/\/\S+$/i.test(s)) return s;
    if (/^(drive|docs)\.google\.com\/\S+$/i.test(s)) return 'https://' + s;
    return null;
  }

  /**
   * v — замовлення (або заготовка); ctx — { edit, client(), recordDate(), onChange() }.
   * → { el: { course, dates, addons, stages, resp, science, req, output }, setKind(k),
   *     level(), pkg(), addons(), read(kind), validate(kind, err), fields }
   */
  function build(v, ctx) {
    const me = () => NG.session.state.person;

    // ===== Курсова чи диплом =====
    const level = F.segmented({ value: v.level || '', options: W().LEVELS, label: 'Рівень', onChange: () => changed() });
    const fLevel = F.field({ label: 'Рівень', control: level, required: true, wide: true });
    const pkg = F.segmented({ value: v.pkg || '', options: [{ id: '', label: 'ще не обрано' }].concat(W().PACKAGES), label: 'Пакет', onChange: () => changed() });
    const pkgHint = h('div', { class: 'field-hint' });
    const fPkg = F.field({ label: 'Пакет', control: pkg, wide: true });
    fPkg.el.insertBefore(pkgHint, fPkg.el.querySelector('.field-error'));
    const topic = F.input({ name: 'topic', value: v.kind === 'course' || v.kind === 'survey' ? v.topic || '' : '', maxlength: 300, placeholder: 'напр., Самооцінка і тривожність студентів' });
    const methods = F.tags({ value: v.methods || [], placeholder: 'Назва методики — Enter', label: 'Психодіагностичні методики', max: 120, suggestions: NG.knowledge ? NG.knowledge.methodNames() : [] });
    const supervisor = F.input({ name: 'supervisor', value: v.supervisor || '', maxlength: 150, placeholder: 'ПІБ' });
    const fTopic = F.field({ label: 'Тема', control: topic, wide: true });
    const METHODS_HINT = 'Кожна — окремою міткою. Назви з Бази знань CRM підказує — обери з підказки, і замовлення з\'явиться в картці методики.';
    const fMethods = F.field({ label: 'Психодіагностичні методики', control: methods, wide: true, hint: METHODS_HINT });
    const fSupervisor = F.field({ label: 'Науковий керівник', control: supervisor });
    const courseGrid = h('div', { class: 'form-grid' }, fLevel.el, fPkg.el, fTopic.el, fMethods.el, fSupervisor.el);
    const courseSec = sec('Курсова чи диплом', courseGrid);

    // ===== Гугл-опитувальник під ключ (крок 2а, Е5-23) =====
    const hypotheses = F.textarea({ name: 'hypotheses', maxlength: 4000, rows: 4, placeholder: 'напр., Рівень тривожності пов’язаний із самооцінкою' });
    hypotheses.value = v.kind === 'survey' ? v.hypotheses || '' : '';
    const fHyp = F.field({ label: 'Гіпотези', control: hypotheses, wide: true, hint: 'Необов’язково, до 4 000 знаків.' });
    const surveyForm = h('div', { class: 'survey-form-slot field-wide' }); // «Посилання на гугл-опитувальник» — з js/orders/form.js
    const surveyGrid = h('div', { class: 'form-grid' });
    const surveySec = sec('Опитувальник', surveyGrid);
    const setLabelText = (f, text) => { const l = f.el.querySelector('.field-label'); if (l && l.firstChild) l.firstChild.textContent = text; };
    const setHint = (f, text) => { const x = f.el.querySelector('.field-hint'); if (x) x.textContent = text; };
    /** Тема й методики — одні й ті самі поля: у курсовій — у блоці «Курсова чи диплом», в опитувальнику — у «Опитувальнику». */
    function placeShared(k) {
      if (k === 'survey') {
        setLabelText(fTopic, 'Тема роботи клієнта');
        setHint(fMethods, 'Кожна — окремою міткою.');
        surveyGrid.append(fTopic.el, fHyp.el, fMethods.el, surveyForm);
      } else {
        setLabelText(fTopic, 'Тема');
        setHint(fMethods, METHODS_HINT);
        courseGrid.insertBefore(fTopic.el, fSupervisor.el);
        courseGrid.insertBefore(fMethods.el, fSupervisor.el);
      }
    }

    // --- Дати курсової ---
    const materialsAt = F.input({ type: 'date', name: 'materialsAt', value: v.materialsAt || '' });
    materialsAt.addEventListener('input', () => { termSelect(term); drawPeriod(); ctx.onChange(); });
    let dueTouched = !!v.dueBy;
    const dueSel = h('select', { class: 'input select', name: 'dueBy' });
    const dueHint = h('div', { class: 'field-hint' });
    const fDue = F.field({ label: 'Здача до', control: dueSel });
    fDue.el.insertBefore(dueHint, fDue.el.querySelector('.field-error'));
    dueSel.addEventListener('change', () => { dueSel.dataset.value = dueSel.value; dueTouched = true; drawDue(); termSelect(term); ctx.onChange(); });
    const term = h('select', { class: 'input select', name: 'term' });
    const termHint = h('div', { class: 'field-hint term-hint' });
    const fTerm = F.field({ label: 'Строк', control: term });
    fTerm.el.insertBefore(termHint, fTerm.el.querySelector('.field-error'));
    term.addEventListener('change', () => { term.dataset.value = term.value; drawTermHint(); ctx.onChange(); });
    const courseDates = [F.field({ label: 'Тема й методичка отримані', control: materialsAt, hint: 'Дата; від неї залежить ранній тариф (13.2а).' }).el, fDue.el, fTerm.el];
    // Період запису (13.2, 13.2а) — рядком під датами
    const periodEl = h('div', { class: 'period-form', 'aria-live': 'polite' });

    // --- Add-ons (8.3, 12.4а) ---
    const addonBox = h('div', { class: 'addon-list' });
    const addonState = Object.assign({}, v.addons || {});
    let presentationOn = !!v.presentation;
    const addonsSec = sec('Add-ons', addonBox, h('div', { class: 'field-hint' }, 'Add-ons — за прайсом, без націнок; презентація дорожчає разом із роботою (12.5а). Ті, що входять у пакет, до ціни не додаються. У повних пакетах — разом з емпірикою.'));

    // --- Етапи (8.3, П3, К4-3, К4-4) ---
    const stageVals = {};
    const stageMode = {};
    W().STAGES.forEach((s) => {
      const x = (v.stages || {})[s.id] || {};
      stageVals[s.id] = { deadline: x.deadline || '', done: x.done || '', doneBy: x.doneBy || '' };
      stageMode[s.id] = x.mode || '';
    });
    const stageBox = h('div', { class: 'stage-form' });
    const stagesSec = sec('Етапи', h('div', { class: 'field-hint stage-form-hint' }, 'CRM підставляє етапи за пакетом; будь-який можна ввімкнути чи вимкнути. «Виконано» — дата.'), stageBox);

    // --- Респонденти (8.3) ---
    const r0 = W().resp(v);
    const respGoal = F.input({ name: 'respGoal', inputmode: 'numeric', value: numIn(r0.goal), class: 'input input-num' });
    const respGot = F.input({ name: 'respGot', inputmode: 'numeric', value: numIn(r0.got), class: 'input input-num' });
    const respNote = F.input({ name: 'respNote', value: r0.note, maxlength: 300, placeholder: 'напр., чати курсу, Instagram' });
    const fGoal = F.field({ label: 'Ціль', control: respGoal, hint: 'За замовчуванням — 60.' });
    const fGot = F.field({ label: 'Зібрано', control: respGot });
    const respSec = sec('Респонденти',
      h('div', { class: 'form-grid form-grid-3' }, fGoal.el, fGot.el),
      F.field({ label: 'Де поширювали', control: respNote, wide: true }).el,
      h('div', { class: 'field-hint' }, 'Дедлайн збору — дедлайн етапу «збір даних». Лічильник ведеться вручну: форма публікується з пошти клієнта.'));

    // ===== Наукова (8.5) =====
    const sv = v.kind === 'science' ? v : {};
    const sciType = F.segmented({ value: sv.sciType || '', options: W().SCI_TYPES, label: 'Тип наукової', onChange: () => { fTypeNote.el.hidden = sciType.value !== 'other'; ctx.onChange(); } });
    const fSciType = F.field({ label: 'Тип', control: sciType, required: true, wide: true });
    const sciTypeNote = F.input({ name: 'sciTypeNote', value: sv.sciTypeNote || '', maxlength: 80, placeholder: 'напр., есе-аналіз кейсу' });
    const fTypeNote = F.field({ label: 'Що саме', control: sciTypeNote, required: true, wide: true });
    fTypeNote.el.hidden = sciType.value !== 'other';
    const urgency = F.segmented({ value: sv.urgency || (ctx.edit ? '' : 'normal'), options: W().URGENCY, label: 'Терміновість', onChange: ctx.onChange });
    const fUrgency = F.field({ label: 'Терміновість', control: urgency, wide: true, hint: 'Ціну й презентацію CRM бере з прайсу (12.6); «інше» — вручну. Поділ поки вручну.' });
    const discipline = F.input({ name: 'discipline', value: sv.discipline || '', maxlength: 150 });
    const teacher = F.input({ name: 'teacher', value: sv.teacher || '', maxlength: 150, placeholder: 'ПІБ' });
    const sciTopic = F.input({ name: 'sciTopic', value: sv.topic || '', maxlength: 300, placeholder: 'тема або напр., варіант 7' });
    const vol = sv.volume || {};
    const volumeN = F.input({ name: 'volumeN', inputmode: 'decimal', value: vol.n == null ? '' : String(vol.n).replace('.', ','), class: 'input input-num' });
    const volumeUnit = F.segmented({ value: vol.unit || 'pages', options: W().UNITS, label: 'Обсяг — одиниці' });
    const fVolume = F.field({ label: 'Обсяг', control: h('div', { class: 'range' }, volumeN, volumeUnit) });
    const scienceSec = sec('Наукова робота',
      h('div', { class: 'form-grid' }, fSciType.el, fTypeNote.el,
        fUrgency.el,
        F.field({ label: 'Дисципліна', control: discipline }).el, F.field({ label: 'Викладач', control: teacher }).el,
        F.field({ label: 'Тема або номер варіанта', control: sciTopic, wide: true }).el, fVolume.el));
    const reqFormat = F.input({ name: 'reqFormat', value: sv.reqFormat || '', maxlength: 300, placeholder: 'напр., Times New Roman 14, інтервал 1,5' });
    const reqLang = F.input({ name: 'reqLang', value: sv.reqLang || '', maxlength: 60, placeholder: 'напр., українська' });
    const reqSources = F.input({ name: 'reqSources', inputmode: 'numeric', value: numIn(sv.reqSources), class: 'input input-num' });
    const taskUrl = F.input({ name: 'taskUrl', type: 'url', value: sv.taskUrl || '', maxlength: 500, placeholder: 'https://drive.google.com/…' });
    const fSources = F.field({ label: 'Кількість джерел', control: reqSources });
    const fTask = F.field({ label: 'Файл із завданням', control: taskUrl, wide: true, hint: 'Посилання на файл на Google Диску.' });
    const reqSec = sec('Вимоги',
      h('div', { class: 'form-grid' }, F.field({ label: 'Оформлення', control: reqFormat, wide: true }).el,
        F.field({ label: 'Мова', control: reqLang }).el, fSources.el, fTask.el));
    const out0 = sv.output || (ctx.edit ? {} : { text: true });
    const outText = F.checkbox({ name: 'outText', label: 'Текст', checked: !!out0.text });
    const outPres = F.checkbox({ name: 'outPresentation', label: 'Презентація', checked: v.kind === 'science' ? !!v.presentation : false, hint: 'Add-on: додаткова послуга, навіть якщо її вимагає завдання (12.8).' });
    outPres.input.addEventListener('change', () => ctx.onChange());
    const outTheses = F.checkbox({ name: 'outTheses', label: 'Тези виступу', checked: !!out0.theses });
    const outputSec = sec('Що на виході', h('div', { class: 'addon-list' }, outText, outPres, outTheses));

    // --- Бонус за ранній запис (11.5, Е4-20, 26.14) ---
    let earlyBonus = v.kind === 'course' ? v.earlyBonus || '' : '';
    const earlySeg = F.segmented({ value: earlyBonus, options: DS() ? DS().EARLY : [], label: 'Бонус за ранній запис', onChange: (x) => setEarly(x) });
    const earlyNote = h('div', { class: 'field-hint early-note' });
    const earlyOnly = h('div', { class: 'early-only' });
    const fEarly = F.field({ label: 'Бонус за ранній запис', control: h('div', { class: 'early-ctl' }, earlySeg, earlyOnly), wide: true });
    fEarly.el.insertBefore(earlyNote, fEarly.el.querySelector('.field-error'));
    const earlyLost = h('div', { class: 'warn-line early-lost', hidden: true, role: 'status' });
    const earlyEl = h('div', { class: 'early-form' }, fEarly.el, earlyLost);
    /** Ранній запис зараз: { applies, state, until, only } (js/price/discount.js); особистий і проблемний — не діє. */
    function earlyNow() {
      const c = ctx.client();
      if (kindNow !== 'course' || !c || c.personal || !DS() || !DS().ready()) return { applies: false, state: '' };
      const today = U.today();
      const rd = ctx.recordDate() || today;
      if (DS().problemOn(c, rd < today ? rd : today, today)) return { applies: false, state: '' };
      return DS().early(values(), { client: c });
    }
    function extraSendPrice() {
      const pl = NG.price && NG.price.at ? NG.price.at(ctx.recordDate() || U.today()) : null;
      const x = pl ? Number((pl.addons || {}).extraSend) : 0;
      return x > 0 ? U.money(x, 'USD') : '';
    }
    function drawEarly() {
      const es = earlyNow();
      if (!es.applies) {
        earlyEl.hidden = !(earlyLost.textContent && !earlyLost.hidden);
        fEarly.el.hidden = true;
        if (earlyBonus) {
          const lostSend = earlyBonus === 'send';
          earlyBonus = '';
          earlySeg.value = '';
          if (lostSend) {
            addonState.extraSend = false;
            // Ранній тариф перестав діяти (13.2а) — надсилання знято; платним — лише за згодою клієнта (рішення «б»)
            if (es.state === 'expired' || es.state === 'missed') {
              const pr = extraSendPrice();
              earlyLost.textContent = `Бонус за ранній запис більше не діє (13.2а): позапланове надсилання знято. Якщо клієнт хоче його платно — постав галочку${pr ? ` (${pr})` : ''}.`;
              earlyLost.hidden = false;
              earlyEl.hidden = false;
            }
            drawAddons();
          }
        }
        return;
      }
      earlyLost.hidden = true;
      earlyLost.textContent = '';
      earlyEl.hidden = false;
      fEarly.el.hidden = false;
      if (es.only) {
        if (earlyBonus === 'send') { addonState.extraSend = false; drawAddons(); }
        earlyBonus = '';
        earlySeg.hidden = true;
        earlyOnly.hidden = false;
        earlyOnly.textContent = '−5% — позапланове надсилання частин уже входить у пакет (26.14).';
      } else {
        earlySeg.hidden = false;
        earlyOnly.hidden = true;
        earlySeg.value = earlyBonus;
      }
      earlyNote.textContent = (es.state === 'pending' ? `Діє, якщо тема й методичка надійдуть до ${U.dateShort(es.until)} (13.2а). ` : '') +
        (es.only ? '' : 'Безкоштовне надсилання — не знижка: у ліміт 15% не рахується, і ніхто його не оплачує (11.6).');
    }
    function setEarly(x) {
      const prev = earlyBonus;
      earlyBonus = x || '';
      if (prev === 'send' && earlyBonus !== 'send') addonState.extraSend = false;
      if (earlyBonus === 'send') addonState.extraSend = true;
      earlyLost.hidden = true;
      drawAddons();
      drawStages();
      drawResp();
      ctx.onChange();
    }
    /** Надсилання обрано за ранній запис (11.5). */
    const earlySend = () => kindNow === 'course' && earlyBonus === 'send' && !fEarly.el.hidden;
    const bonusOf = () => (ctx.bonus ? ctx.bonus() : null);
    /**
     * Подаровані add-ons: { id: gold | early | semester | coupon } або null (етап 4, крок 4). Порядок причин — золотий,
     * ранній запис, семестр, купон (рішення «д»): пізніша не бере add-on, який уже дала раніша.
     */
    function freeNow() {
      if (kindNow !== 'course') return null;
      const b = bonusOf();
      const bf = b ? b.free() : {};
      const out = {};
      Object.keys(bf).forEach((k) => { if (bf[k] === 'gold') out[k] = 'gold'; });
      if (earlySend() && !out.extraSend) out.extraSend = 'early';
      Object.keys(bf).forEach((k) => { if (!out[k]) out[k] = bf[k]; });
      return Object.keys(out).length ? out : null;
    }
    const couponNow = () => { const b = bonusOf(); return b ? b.coupon() : null; };

    // ---------- Перемальовування ----------
    function drawPkgHint() {
      const note = W().pkgNote(level.value, pkg.value);
      pkgHint.textContent = note ? `theory only ${level.value === 'bachelor' ? 'бакалаврської' : 'магістерської'} — це ${note}.`
        : W().twoPart(level.value, pkg.value) ? 'Дві частини — теорія й емпірика, кожна зі своїм дедлайном, строком, ціною й оплатою.'
          : pkg.value ? '' : 'Можна обрати пізніше; етапи з’являться, коли пакет обрано.';
    }

    function drawDue() {
      const prop = W().proposeDue(level.value, pkg.value, ctx.client(), ctx.recordDate());
      if (!dueTouched && prop) dueSel.dataset.value = prop.date;
      const cur = dueSel.dataset.value || '';
      const mds = PD().ready() ? PD().dueMds(level.value, pkg.value) : null;
      NG.ui.mount(dueSel, h('option', { value: '' }, 'не вказано'), W().dueOptions(cur, ctx.recordDate(), mds).map((o) => h('option', { value: o.id }, o.label)));
      dueSel.value = cur;
      const lines = [];
      if (prop) lines.push(dueTouched && cur !== prop.date ? `CRM пропонує ${W().dueLabel(prop.date)} (${prop.why}).` : `Запропоновано CRM: ${prop.why}. Можна змінити.`);
      if (cur && W().twoPart(level.value, pkg.value)) lines.push(`Це здача теорії; уся робота — до ${W().dueLabel(W().dueFinal({ kind: 'course', level: level.value, pkg: pkg.value, dueBy: cur }))}.`);
      const inf = info();
      const closed = inf && inf.fullClosed;
      NG.ui.mount(dueHint, lines.join(' '), closed ? h('span', { class: 'due-closed' }, ' ',
        h('span', { class: 'text-hot' }, `Дуже екстрений період теорії з цією «Здача до» скінчився ${U.dateShort(inf.cycle.end)}: повний пакет уже недоступний, лише empirica only або повний пакет із наступною «Здача до» (8.9).`), ' ',
        NG.ui.button({ label: 'Обрати empirica only', size: 'sm', className: 'btn-pick-empirics', onClick: () => { pkg.value = 'empirics'; dueTouched = false; changed(); } })) : null);
      drawPeriod();
    }
    dueSel.dataset.value = v.dueBy || '';

    /** Значення курсової з форми — для періоду й строків (js/price/period.js). */
    function values() {
      const c = ctx.client();
      return {
        kind: kindNow, level: level.value, pkg: pkg.value, recordDate: ctx.recordDate(), materialsAt: materialsAt.value,
        dueBy: dueSel.dataset.value || dueSel.value || '', clientId: c ? c.id : '',
        stages: Object.fromEntries(W().STAGES.map((s) => [s.id, { deadline: stageVals[s.id].deadline, done: stageVals[s.id].done }])),
        // Для ціни (крок 3): строк, add-ons, презентація; наукова — тип і терміновість
        term: term.value, addons: effAddons(), presentation: kindNow === 'science' ? outPres.input.checked : presentationOn,
        sciType: sciType.value, urgency: urgency.value,
        // Для знижки (етап 4, крок 3): бонус за ранній запис і подаровані add-ons; купон (крок 4)
        earlyBonus: kindNow === 'course' ? earlyBonus : '', free: freeNow(), coupon: couponNow()
      };
    }
    const info = () => (kindNow === 'course' ? PD().info(values(), { client: ctx.client() || null }) : null);
    /** Доступні строки частини: '' — уся робота, 'theory' / 'empirics' — частини повного пакета. */
    const termsOf = (part) => PD().terms(values(), part || '', { client: ctx.client() || null });
    /** Підпис варіанта строку з націнкою: «за місяць · +20%» (без націнки — лише назва). */
    function optionText(t) {
      return t.pct ? `${t.label} · +${U.num(t.pct)}%` : t.label;
    }
    /** Список строків у select: лише доступні (13.8); недоступне збережене значення не зберігається мовчки — підказка. */
    function fillTerms(el, part, value) {
      const cur = value != null ? value : (el.dataset.value != null ? el.dataset.value : el.value);
      const r = termsOf(part);
      NG.ui.mount(el, h('option', { value: '' }, 'не вказано'), r.list.map((t) => h('option', { value: t.id }, optionText(t))));
      el.value = r.list.some((t) => t.id === cur) ? cur : '';
      el.dataset.value = el.value;
      el.dataset.lost = cur && !el.value ? cur : '';
      return r;
    }
    /** Підказка під строком: від чого рахується, примітка 13.8–13.11, Е3-19. */
    function termNote(r, el, part) {
      if (r.manual) return PD().ready() ? 'Спершу обери пакет і «Здача до».' : 'Вручну: націнок у CRM ще немає (стартовий вміст).';
      const parts = [];
      if (el.dataset.lost) parts.push(`Строк «${W().termLabel(level.value, pkg.value, el.dataset.lost)}» тепер недоступний — обери інший.`);
      if (r.note) parts.push(r.note);
      else if (r.start) parts.push(`Лише доступні строки: від ${r.start.from} (${U.dateShort(r.start.day)}) до ${part === 'empirics' ? 'здачі всієї роботи' : '«Здача до»'} ${W().dueLabel(r.due)}.`);
      return parts.join(' ');
    }
    // Посеред роботи строк змінюється лише кнопкою «Змінити строк» у картці (13.13): поле заблоковане
    let lockText = '';
    function termSelect(el, value) {
      if (lockText) {
        const cur = value != null ? value : (el.dataset.value != null ? el.dataset.value : el.value);
        NG.ui.mount(el, h('option', { value: cur || '' }, cur ? W().termLabel(level.value, pkg.value, cur) : 'не вказано'));
        el.value = cur || '';
        el.dataset.value = el.value;
        el.disabled = true;
        termHint.textContent = lockText;
        return;
      }
      el.disabled = false;
      const r = fillTerms(el, '', value);
      termHint.textContent = termNote(r, el, '');
    }
    function drawTermHint() { termHint.textContent = lockText || termNote(termsOf(''), term, ''); }
    function lockTerm(text) { lockText = text || ''; termSelect(term); }
    /** Обрати строк (варіант строку з цінами, 13.20). */
    function setTerm(id) {
      if (lockText) return;
      term.value = id;
      term.dataset.value = term.value;
      drawTermHint();
      ctx.onChange();
    }

    // --- Період запису (13.2, 13.2а, 1.9) ---
    function drawPeriod() {
      const inf = kindNow === 'course' && level.value ? info() : null;
      const d = PD().describe(inf);
      periodEl.hidden = !d;
      drawEarly();
      if (!d) return;
      const two = W().twoPart(level.value, pkg.value);
      NG.ui.mount(periodEl,
        h('span', { class: 'period-k' }, two ? 'Період запису (теорія)' : 'Період запису'),
        h('span', { class: 'period-v' + (d.pid ? '' : ' muted'), dataset: { period: d.pid || (inf && inf.personal ? 'personal' : 'none') } },
          d.pid ? NG.priceUi.dot(d.pid) : null, h('b', null, d.text), d.note ? h('span', { class: 'muted' }, ' · ' + d.note) : null),
        inf && inf.line ? h('span', { class: 'period-line' + (inf.early.state === 'expired' ? ' is-off' : ''), dataset: { early: inf.early.state } }, U.cap(inf.line) + (inf.early.state === 'pending' ? '.' : '.')) : null);
    }

    /** Позначка подарованого add-on (11.3–11.5): причина й пункт ТЗ; де змінити. */
    function freeHint(why) {
      if (why === 'early') return 'безкоштовно — ранній запис (11.5); змінити — у «Бонус за ранній запис»';
      const b = bonusOf();
      const t = 'безкоштовно — ' + NG.bonus.freeText(why, b ? b.who() : '');
      return why === 'gold' ? t : t + '; змінити — у «Бонуси клієнта»';
    }
    function drawAddons() {
      const inc = W().included(level.value, pkg.value);
      const free = freeNow() || {};
      NG.ui.mount(addonBox, W().ADDONS.map((a) => {
        const isInc = inc.includes(a.id);
        const isFree = !isInc && !!free[a.id];
        const note = W().includedNote(level.value, a.id);
        const box = F.checkbox({
          name: 'addon-' + a.id, label: a.label,
          checked: a.id === 'presentation' ? presentationOn || isFree : isInc || isFree || !!addonState[a.id],
          hint: isInc ? 'входить у пакет' + (note ? ` (${note})` : '') : isFree ? freeHint(free[a.id]) : a.id === 'presentation' ? 'Не входить у жоден пакет.' : null
        });
        if (isFree) box.dataset.free = free[a.id];
        if (isInc) { box.input.disabled = true; box.classList.add('is-included'); }
        if (isFree) { box.input.disabled = true; box.classList.add('is-free'); }
        box.input.addEventListener('change', () => {
          if (a.id === 'presentation') presentationOn = box.input.checked;
          else addonState[a.id] = box.input.checked;
          if (a.id === 'extraSend') earlyLost.hidden = true;
          drawStages();
          drawResp();
          ctx.onChange();
        });
        return box;
      }));
    }
    /** Поставити чи зняти галочку add-on (блок «Бонуси клієнта»: подарували — стоїть; зняли подарунок — знято). */
    function setAddon(id, on) {
      if (id === 'presentation') presentationOn = !!on;
      else addonState[id] = !!on;
      if (id === 'extraSend' && on) earlyLost.hidden = true;
      drawAddons();
      drawStages();
      drawResp();
    }
    const effAddons = () => {
      const out = {};
      W().ADDONS.forEach((a) => { if (a.id !== 'presentation' && addonState[a.id] && !W().included(level.value, pkg.value).includes(a.id)) out[a.id] = true; });
      return out;
    };

    function stageList() {
      return W().stagesOf(null, {
        kind: 'course', level: level.value, pkg: pkg.value, addons: effAddons(), deadline: '', status: '',
        stages: Object.fromEntries(W().STAGES.map((s) => [s.id, Object.assign({ mode: stageMode[s.id] }, stageVals[s.id])]))
      });
    }
    function drawStages() {
      const list = stageList();
      stagesSec.hidden = !list.length;
      NG.ui.mount(stageBox, list.map((s) => {
        const box = F.checkbox({ name: 'stage-' + s.id, label: s.label, checked: s.on,
          hint: s.locked ? 'дедлайн і здача частини «теорія»' : s.on !== s.auto ? 'вручну' : null });
        if (s.locked) box.input.disabled = true;
        box.input.addEventListener('change', () => { stageMode[s.id] = box.input.checked === s.auto ? '' : box.input.checked ? 'on' : 'off'; drawStages(); });
        let right = null;
        if (!s.on) right = h('span', { class: 'muted stage-off' }, 'вимкнено');
        else if (s.tied) right = h('span', { class: 'muted stage-tied' }, 'дедлайн — дедлайн замовлення; виконано — статус «здано»');
        else {
          const dl = F.input({ type: 'date', name: `stage-${s.id}-deadline`, value: stageVals[s.id].deadline, 'aria-label': `${s.label} — дедлайн` });
          const done = F.input({ type: 'date', name: `stage-${s.id}-done`, value: stageVals[s.id].done, 'aria-label': `${s.label} — виконано` });
          dl.addEventListener('input', () => { stageVals[s.id].deadline = dl.value; ctx.onChange(); });
          done.addEventListener('input', () => {
            const was = stageVals[s.id].done;
            stageVals[s.id].done = done.value;
            if (!done.value) stageVals[s.id].doneBy = '';
            else if (!was || !stageVals[s.id].doneBy) stageVals[s.id].doneBy = me() || '';
          });
          // Від здачі теорії / отримання даних рахується строк емпірики повного пакета (13.12, Е3-5)
          if (s.id === 'theory' || s.id === 'waitTable') done.addEventListener('change', () => ctx.onChange());
          right = h('span', { class: 'stage-dates' },
            h('label', { class: 'stage-date' }, h('span', { class: 'muted' }, 'дедлайн'), dl),
            h('label', { class: 'stage-date' }, h('span', { class: 'muted' }, 'виконано'), done));
        }
        return h('div', { class: 'stage-row' + (s.on ? '' : ' is-off'), dataset: { stage: s.id } }, box, right);
      }));
    }

    function drawResp() {
      respSec.hidden = !(kindNow === 'course' && pkg.value && (W().included(level.value, pkg.value).includes('respondents') || addonState.respondents));
    }

    let kindNow = v.kind || '';
    function changed() {
      drawPkgHint();
      drawDue();
      termSelect(term);
      drawAddons();
      setKind(kindNow);
      ctx.onChange();
    }
    /** Дата запису чи клієнт змінились (js/orders/form.js): «Здача до», період і строки. */
    function refreshDue() {
      drawDue();
      termSelect(term);
    }

    function setKind(k) {
      kindNow = k;
      const course = k === 'course';
      const science = k === 'science';
      placeShared(k);
      surveySec.hidden = k !== 'survey';
      courseSec.hidden = !course;
      courseDates.forEach((el) => { el.hidden = !course; });
      drawPeriod();
      addonsSec.hidden = !course || !level.value;
      scienceSec.hidden = !science;
      reqSec.hidden = !science;
      outputSec.hidden = !science;
      if (!course) { stagesSec.hidden = true; respSec.hidden = true; } else { drawStages(); drawResp(); }
      fTerm.el.hidden = !course || W().twoPart(level.value, pkg.value);
    }
    // ---------- Збереження ----------
    function read(kind) {
      const t = (el) => el.value.trim().replace(/\s+/g, ' ');
      if (kind === 'course') {
        const stages = {};
        stageList().forEach((s) => {
          if (s.tied) return;
          const x = stageVals[s.id];
          const mode = s.locked ? '' : (stageMode[s.id] && (stageMode[s.id] === 'on') !== s.auto ? stageMode[s.id] : '');
          stages[s.id] = { mode, deadline: x.deadline || '', done: x.done || '', doneBy: x.done ? x.doneBy || me() || '' : '' };
        });
        const showR = !respSec.hidden;
        const two = W().twoPart(level.value, pkg.value);
        return {
          level: level.value, pkg: pkg.value, topic: t(topic), methods: methods.value, supervisor: t(supervisor),
          materialsAt: materialsAt.value, dueBy: dueSel.value || '', term: two ? '' : term.value,
          addons: effAddons(), presentation: presentationOn, stages,
          respondents: showR ? { goal: parseInt0(respGoal.value), got: parseInt0(respGot.value), note: t(respNote) } : (v.respondents || null),
          earlyBonus: fEarly.el.hidden ? '' : earlyBonus, free: freeNow(), coupon: couponNow()
        };
      }
      if (kind === 'science') {
        const n = NG.orders.parseAmount(volumeN.value);
        return {
          sciType: sciType.value, sciTypeNote: sciType.value === 'other' ? t(sciTypeNote) : '', urgency: urgency.value,
          discipline: t(discipline), teacher: t(teacher), topic: t(sciTopic),
          volume: n == null ? null : { n, unit: volumeUnit.value },
          reqFormat: t(reqFormat), reqLang: t(reqLang), reqSources: parseInt0(reqSources.value), taskUrl: normUrl(t(taskUrl)),
          output: { text: outText.input.checked, theses: outTheses.input.checked }, presentation: outPres.input.checked,
          earlyBonus: '', free: null, coupon: couponNow()
        };
      }
      if (kind === 'survey') {
        const hy = hypotheses.value.replace(/\r\n/g, '\n').split('\n').map((x) => x.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
        return { topic: t(topic), hypotheses: hy, methods: methods.value, presentation: false, earlyBonus: '', free: null, coupon: null };
      }
      return { presentation: false };
    }

    function validate(kind, d, err) {
      if (kind === 'course') {
        if (!d.level) return err(fLevel, 'Обери рівень.');
        const inf = info();
        if (inf && inf.fullClosed) return err(fPkg, `Повний пакет із теорією до ${W().dueLabel(d.dueBy)} уже недоступний: дуже екстрений період теорії скінчився ${U.dateShort(inf.cycle.end)}. Можна оформити empirica only або повний пакет із наступною «Здача до» (8.9).`);
        if (d.respondents && !respSec.hidden) {
          if (d.respondents.goal == null || isNaN(d.respondents.goal) || !(d.respondents.goal > 0)) return err(fGoal, 'Ціль — ціле число більше за 0, напр., 60.');
          if (d.respondents.got != null && isNaN(d.respondents.got)) return err(fGot, 'Зібрано — ціле число, напр., 34.');
        }
      }
      if (kind === 'survey') {
        if ((d.hypotheses || '').length > 4000) return err(fHyp, 'Гіпотези — до 4 000 знаків.');
      }
      if (kind === 'science') {
        if (!d.sciType) return err(fSciType, 'Обери тип наукової роботи.');
        if (d.sciType === 'other' && !d.sciTypeNote) return err(fTypeNote, 'Напиши, що саме за робота.');
        if (d.volume && (isNaN(d.volume.n) || !(d.volume.n > 0))) return err(fVolume, 'Обсяг — число більше за 0, напр., 12.');
        if (d.reqSources != null && isNaN(d.reqSources)) return err(fSources, 'Кількість джерел — ціле число, напр., 15.');
        if (d.taskUrl === null) return err(fTask, 'Встав посилання на файл: https://drive.google.com/…');
      }
      return true;
    }

    /** Дедлайн етапу (теорія повного пакета — дедлайн частини, К4-3): прочитати й поставити (Е3-5). */
    const stageDeadline = (id) => (stageVals[id] ? stageVals[id].deadline : '');
    function setStageDeadline(id, date) {
      if (!stageVals[id] || stageVals[id].deadline === date) return;
      stageVals[id].deadline = date;
      const el = stageBox.querySelector(`[name="stage-${id}-deadline"]`);
      if (el) el.value = date; else drawStages();
    }

    drawPkgHint();
    drawDue();
    termSelect(term, v.term || '');
    drawAddons();
    setKind(kindNow);

    return {
      el: { course: courseSec, courseDates, period: periodEl, early: earlyEl, addons: addonsSec, stages: stagesSec, resp: respSec, science: scienceSec, req: reqSec, output: outputSec, urgency: fUrgency.el, survey: surveySec, surveyForm },
      setKind, refreshDue, level: () => level.value, pkg: () => pkg.value, read, validate,
      values, info, termsOf, fillTerms, termNote, optionText, term: () => term.value, stageDeadline, setStageDeadline, lockTerm, setTerm,
      earlyBonus: () => earlyBonus, setEarly, earlySend, setAddon, drawAddons,
      fields: [fLevel, fPkg, fDue, fTerm, fGoal, fGot, fSciType, fTypeNote, fVolume, fSources, fTask, fHyp]
    };
  }

  NG.orderWorkForm = { build, normUrl };
})(window.NG);
