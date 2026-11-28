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
   Оновлено: 05.11.2026 · Етап 1, крок 4
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const F = NG.form;
  const U = NG.utils;
  const W = () => NG.work;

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
    const topic = F.input({ name: 'topic', value: v.kind === 'course' ? v.topic || '' : '', maxlength: 300, placeholder: 'напр., Самооцінка і тривожність студентів' });
    const methods = F.tags({ value: v.methods || [], placeholder: 'Назва методики — Enter', label: 'Психодіагностичні методики' });
    const supervisor = F.input({ name: 'supervisor', value: v.supervisor || '', maxlength: 150, placeholder: 'ПІБ' });
    const courseSec = sec('Курсова чи диплом',
      h('div', { class: 'form-grid' }, fLevel.el, fPkg.el,
        F.field({ label: 'Тема', control: topic, wide: true }).el,
        F.field({ label: 'Психодіагностичні методики', control: methods, wide: true, hint: 'Кожна — окремою міткою. На етапі 5 База знань покаже, де методика використовувалась.' }).el,
        F.field({ label: 'Науковий керівник', control: supervisor }).el));

    // --- Дати курсової ---
    const materialsAt = F.input({ type: 'date', name: 'materialsAt', value: v.materialsAt || '' });
    let dueTouched = !!v.dueBy;
    const dueSel = h('select', { class: 'input select', name: 'dueBy' });
    const dueHint = h('div', { class: 'field-hint' });
    const fDue = F.field({ label: 'Здача до', control: dueSel });
    fDue.el.insertBefore(dueHint, fDue.el.querySelector('.field-error'));
    dueSel.addEventListener('change', () => { dueSel.dataset.value = dueSel.value; dueTouched = true; drawDue(); });
    const term = h('select', { class: 'input select', name: 'term' });
    const fTerm = F.field({ label: 'Строк', control: term, hint: 'Вручну; які строки доступні й ціна з націнками — на етапі 3.' });
    const courseDates = [F.field({ label: 'Тема й методичка отримані', control: materialsAt, hint: 'Дата; від неї залежить ранній тариф (етап 3).' }).el, fDue.el, fTerm.el];

    // --- Add-ons (8.3, 12.4а) ---
    const addonBox = h('div', { class: 'addon-list' });
    const addonState = Object.assign({}, v.addons || {});
    let presentationOn = !!v.presentation;
    const addonsSec = sec('Add-ons', addonBox, h('div', { class: 'field-hint' }, 'Ціна add-ons на етапі 1 — у загальній ціні; ті, що входять у пакет, до ціни не додаються.'));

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
    const discipline = F.input({ name: 'discipline', value: sv.discipline || '', maxlength: 150 });
    const teacher = F.input({ name: 'teacher', value: sv.teacher || '', maxlength: 150, placeholder: 'ПІБ' });
    const sciTopic = F.input({ name: 'sciTopic', value: sv.topic || '', maxlength: 300, placeholder: 'тема або напр., варіант 7' });
    const vol = sv.volume || {};
    const volumeN = F.input({ name: 'volumeN', inputmode: 'decimal', value: vol.n == null ? '' : String(vol.n).replace('.', ','), class: 'input input-num' });
    const volumeUnit = F.segmented({ value: vol.unit || 'pages', options: W().UNITS, label: 'Обсяг — одиниці' });
    const fVolume = F.field({ label: 'Обсяг', control: h('div', { class: 'range' }, volumeN, volumeUnit) });
    const scienceSec = sec('Наукова робота',
      h('div', { class: 'form-grid' }, fSciType.el, fTypeNote.el,
        F.field({ label: 'Терміновість', control: urgency, wide: true, hint: 'Ціна й поділ з прайсу — на етапі 3; поки вручну.' }).el,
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
    const outTheses = F.checkbox({ name: 'outTheses', label: 'Тези виступу', checked: !!out0.theses });
    const outputSec = sec('Що на виході', h('div', { class: 'addon-list' }, outText, outPres, outTheses));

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
      NG.ui.mount(dueSel, h('option', { value: '' }, 'не вказано'), W().dueOptions(cur, ctx.recordDate()).map((o) => h('option', { value: o.id }, o.label)));
      dueSel.value = cur;
      const lines = [];
      if (prop) lines.push(dueTouched && cur !== prop.date ? `CRM пропонує ${W().dueLabel(prop.date)} (${prop.why}).` : `Запропоновано CRM: ${prop.why}. Можна змінити.`);
      if (cur && W().twoPart(level.value, pkg.value)) lines.push(`Це здача теорії; уся робота — до ${W().dueLabel(U.addMonths(cur, 6))}.`);
      dueHint.textContent = lines.join(' ');
    }
    dueSel.dataset.value = v.dueBy || '';

    function termSelect(el, value) {
      const cur = value != null ? value : el.value;
      NG.ui.mount(el, h('option', { value: '' }, 'не вказано'), W().termOptions(level.value, pkg.value).map((t) => h('option', { value: t.id }, t.label)));
      el.value = W().termOptions(level.value, pkg.value).some((t) => t.id === cur) ? cur : '';
    }

    function drawAddons() {
      const inc = W().included(level.value, pkg.value);
      NG.ui.mount(addonBox, W().ADDONS.map((a) => {
        const isInc = inc.includes(a.id);
        const note = W().includedNote(level.value, a.id);
        const box = F.checkbox({
          name: 'addon-' + a.id, label: a.label,
          checked: a.id === 'presentation' ? presentationOn : isInc || !!addonState[a.id],
          hint: isInc ? 'входить у пакет' + (note ? ` (${note})` : '') : a.id === 'presentation' ? 'Не входить у жоден пакет.' : null
        });
        if (isInc) { box.input.disabled = true; box.classList.add('is-included'); }
        box.input.addEventListener('change', () => {
          if (a.id === 'presentation') presentationOn = box.input.checked;
          else addonState[a.id] = box.input.checked;
          drawStages();
          drawResp();
          ctx.onChange();
        });
        return box;
      }));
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

    function setKind(k) {
      kindNow = k;
      const course = k === 'course';
      const science = k === 'science';
      courseSec.hidden = !course;
      courseDates.forEach((el) => { el.hidden = !course; });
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
          respondents: showR ? { goal: parseInt0(respGoal.value), got: parseInt0(respGot.value), note: t(respNote) } : (v.respondents || null)
        };
      }
      if (kind === 'science') {
        const n = NG.orders.parseAmount(volumeN.value);
        return {
          sciType: sciType.value, sciTypeNote: sciType.value === 'other' ? t(sciTypeNote) : '', urgency: urgency.value,
          discipline: t(discipline), teacher: t(teacher), topic: t(sciTopic),
          volume: n == null ? null : { n, unit: volumeUnit.value },
          reqFormat: t(reqFormat), reqLang: t(reqLang), reqSources: parseInt0(reqSources.value), taskUrl: normUrl(t(taskUrl)),
          output: { text: outText.input.checked, theses: outTheses.input.checked }, presentation: outPres.input.checked
        };
      }
      return { presentation: false };
    }

    function validate(kind, d, err) {
      if (kind === 'course') {
        if (!d.level) return err(fLevel, 'Обери рівень.');
        if (d.respondents && !respSec.hidden) {
          if (d.respondents.goal == null || isNaN(d.respondents.goal) || !(d.respondents.goal > 0)) return err(fGoal, 'Ціль — ціле число більше за 0, напр., 60.');
          if (d.respondents.got != null && isNaN(d.respondents.got)) return err(fGot, 'Зібрано — ціле число, напр., 34.');
        }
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

    drawPkgHint();
    drawDue();
    termSelect(term, v.term || '');
    drawAddons();
    setKind(kindNow);

    return {
      el: { course: courseSec, courseDates, addons: addonsSec, stages: stagesSec, resp: respSec, science: scienceSec, req: reqSec, output: outputSec },
      setKind, refreshDue: drawDue, level: () => level.value, pkg: () => pkg.value, read, validate,
      termOptions: () => W().termOptions(level.value, pkg.value),
      fields: [fLevel, fPkg, fDue, fTerm, fGoal, fGot, fSciType, fTypeNote, fVolume, fSources, fTask]
    };
  }

  NG.orderWorkForm = { build, normUrl };
})(window.NG);
