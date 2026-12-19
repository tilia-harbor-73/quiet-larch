/* ==========================================================================
   js/pages/knowledge-manuals.js — База знань → «Методички й вимоги»
   (ТЗ 19.1, 3.7, 26.10 зі зміною від 29.10.2026; рішення Е5-9 — А;
   «Вирішив будівник» в, г кроку 3 етапу 5; зміна до ТЗ 24.6 від 18.12.2026 —
   Е5-30, кошик). Дані — js/knowledge/model.js, файл на Диску —
   js/knowledge/files.js; тут лише вигляд.
   • Сам файл — на Google Диску бізнес-акаунта («NewGen CRM» → «Методички»),
     тут — посилання й теги: університет, факультет, тип роботи, рік.
   • Над списком: пошук (назва, університет, факультет), чотири фільтри
     («усі» і значення, які вже є), «Скинути», «Додати методичку».
   • Список: спершу новіший рік (без року — наприкінці). У рядку — назва,
     теги, «є новіша — [рік]», «файл: … · 2,4 МБ» або «посилання», «Відкрити
     файл», «Скопіювати посилання», «Редагувати», «Видалити» (у кошик; сам
     файл на Диску лишається), хто додав і змінив.
   • Вікно методички: назва (порожня — CRM підставляє назву файлу), теги з
     підказками, рік (2000 … наступний), файл — на пристрої, де підключено
     Диск бізнес-акаунта, «Файл з цього пристрою» (до 25 МБ) або «Посилання»;
     на інших — лише посилання (Е5-9). «Зберегти» з файлом: вікно Google, якщо
     ключ доступу не діє; кнопка «Завантажую файл…»; запис з’являється лише
     після того, як файл ліг на Диск. «Редагувати» — «Замінити файл» (старий
     лишається на Диску).
   Етап 5, крок 3 (новий файл).
   Оновлено: 18.12.2026 · Етап 5, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const F = () => NG.form;
  const K = () => NG.knowledge;
  const KB = () => NG.kb;
  const FL = () => NG.kbFiles;
  const INTRO = 'Методички й вимоги кафедр. Сам файл лежить на Google Диску бізнес-акаунта («NewGen CRM» → «Методички»), тут — посилання й теги. Дивись на рік, щоб не взяти стару версію.';
  const FILTERS = [{ id: 'univ', label: 'Університет' }, { id: 'fac', label: 'Факультет' }, { id: 'type', label: 'Тип роботи' }, { id: 'year', label: 'Рік' }];
  // Пошук і фільтри — на весь час роботи сторінки
  const state = { q: '', univ: '', fac: '', type: '', year: '' };
  const anyFilter = () => !!(state.q.trim() || state.univ || state.fac || state.type || state.year);

  // ---------- Вікно методички ----------
  function datalist(id, values) { return h('datalist', { id }, values.map((v) => h('option', { value: v }))); }

  function open(r) {
    const L = K().LIMITS;
    const here = FL().canHere();
    if (here) NG.google.loadGis().catch(() => {}); // щоб вікно Google відкрилося одразу після «Зберегти»
    const uid = 'kbm' + Math.random().toString(36).slice(2, 8);
    const title = F().input({ name: 'manualTitle', value: r ? r.title : '', maxlength: L.manualTitle, 'data-autofocus': '' });
    const fTitle = F().field({ label: 'Назва', control: title, required: true, wide: true });
    const univ = F().input({ name: 'manualUniv', value: r ? r.univ || '' : '', maxlength: L.univ, list: uid + 'u' });
    const fac = F().input({ name: 'manualFac', value: r ? r.fac || '' : '', maxlength: L.fac, list: uid + 'f' });
    const type = F().input({ name: 'manualType', value: r ? r.type || '' : '', maxlength: L.type, list: uid + 't' });
    const year = F().input({ name: 'manualYear', value: r ? r.year || '' : '', maxlength: 4, inputmode: 'numeric', placeholder: 'напр. 2025' });
    const fYear = F().field({ label: 'Рік', control: year, hint: 'Рік видання методички — щоб не взяти стару версію.' });

    // Файл або посилання (Е5-9)
    const fileInput = h('input', { type: 'file', class: 'kb-file-input', hidden: true, name: 'manualFile' });
    const fileName = h('span', { class: 'kb-file-name muted' }, 'файл не обрано');
    const pickBtn = NG.ui.button({ label: 'Обрати файл', icon: 'fileUp', size: 'sm', className: 'btn-manual-pick', onClick: () => fileInput.click() });
    const fileBox = h('div', { class: 'kb-file-pick' }, pickBtn, fileName, fileInput);
    const fFile = F().field({ label: 'Файл', control: fileBox, wide: true, hint: 'Файл ляже на Google Диск бізнес-акаунта: «NewGen CRM» → «Методички». До 25 МБ.' });
    const link = F().input({ name: 'manualLink', type: 'url', value: '', maxlength: L.url, placeholder: 'https://drive.google.com/…' });
    const fLink = F().field({ label: 'Посилання на файл', control: link, wide: true,
      hint: here ? null : 'Завантажити файл можна з пристрою, де підключено Диск бізнес-акаунта (комп\'ютер Марка). Тут — встав посилання на файл, який уже лежить на Диску.' });
    const mode = here ? F().segmented({ value: 'file', options: [{ id: 'file', label: 'Файл з цього пристрою' }, { id: 'link', label: 'Посилання' }], label: 'Звідки файл', onChange: () => showMode() }) : null;
    const fMode = mode ? F().field({ label: 'Звідки файл', control: mode, wide: true }) : null;
    const srcBox = h('div', { class: 'kb-src' }, fMode ? fMode.el : null, here ? fFile.el : null, fLink.el);
    let file = null;
    let replacing = !r;
    function showMode() {
      const m = mode ? mode.value : 'link';
      fFile.el.hidden = m !== 'file';
      fLink.el.hidden = m !== 'link';
    }
    showMode();
    fileInput.addEventListener('change', () => {
      file = fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;
      fileName.textContent = file ? `${file.name} · ${K().size(file.size)}` : 'файл не обрано';
      fileName.classList.toggle('muted', !file);
      if (file && FL().tooBig(file)) fFile.setError(`Файл завеликий: ${K().size(file.size)}. Можна до 25 МБ — або поклади його на Диск сам і встав посилання.`);
      else fFile.setError('');
      if (file && !title.value.trim()) title.value = file.name.replace(/\.[^.]+$/, '');
    });

    // Редагування: що зараз і «Замінити файл»
    const curBox = r ? h('div', { class: 'kb-cur-src' },
      h('div', { class: 'field-label' }, 'Файл'),
      h('div', { class: 'kb-cur-line' }, r.file
        ? h('span', null, `файл: ${r.file.name} · ${K().size(r.file.size)}`)
        : h('span', null, 'посилання: ', h('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer' }, r.url))),
      NG.ui.button({ label: 'Замінити файл', icon: 'refresh', size: 'sm', className: 'btn-manual-replace', onClick: () => { replacing = true; curBox.hidden = true; srcBox.hidden = false; } }),
      h('div', { class: 'field-hint' }, 'Старий файл лишиться на Диску.')) : null;
    if (r) srcBox.hidden = true;
    const errBox = h('div', { class: 'callout callout-error kb-upload-error', role: 'alert', hidden: true });

    const saveBtn = NG.ui.button({ label: 'Зберегти', variant: 'primary', className: 'btn-manual-save', onClick: save });
    let busy = false;
    function setBusy(on) {
      busy = on;
      saveBtn.disabled = on;
      saveBtn.querySelector('span').textContent = on ? 'Завантажую файл…' : 'Зберегти';
    }

    async function save() {
      if (busy) return;
      errBox.hidden = true;
      if (here && file && !title.value.trim()) title.value = file.name.replace(/\.[^.]+$/, '');
      const t = K().clean(title.value);
      if (!t) { fTitle.setError('Впиши назву.'); return; }
      const y = year.value.trim();
      if (!K().yearOk(y)) { fYear.setError('Рік — чотири цифри, напр. 2025.'); return; }
      const data = { title: t, univ: K().clean(univ.value), fac: K().clean(fac.value), type: K().clean(type.value), year: y };
      let src = null; // 'file' | 'link'
      if (replacing) {
        src = mode ? mode.value : 'link';
        if (src === 'file') {
          if (!file) { fFile.setError('Обери файл або встав посилання.'); return; }
          if (FL().tooBig(file)) { fFile.setError(`Файл завеликий: ${K().size(file.size)}. Можна до 25 МБ — або поклади його на Диск сам і встав посилання.`); return; }
        } else {
          const u = link.value.trim();
          if (!u) { fLink.setError('Обери файл або встав посилання.'); return; }
          const bad = KB().checkUrl(u, true);
          if (bad) { fLink.setError(bad); return; }
          data.url = u;
          data.file = null;
        }
      }
      if (src === 'file') {
        setBusy(true);
        let up = null;
        try {
          up = await FL().upload(file);
        } catch (e) {
          setBusy(false);
          if (e && e.silent) return;
          errBox.textContent = `Не вдалося завантажити файл на Диск: ${String((e && e.message) || e).replace(/\.\s*$/, '')}. Запис не збережено — спробуй ще раз.`;
          errBox.hidden = false;
          return;
        }
        setBusy(false);
        if (!up) return; // вікно Google закрили — нічого не зберігаємо, без повідомлення
        data.url = up.url;
        data.file = { id: up.id, name: up.name, size: up.size, mime: up.mime };
      }
      if (!r) {
        try { K().add('manual', data); } catch (e) { return; }
        m.close();
        NG.ui.toast(src === 'file' ? 'Методичку додано. Файл — на Google Диску.' : 'Методичку додано.', { type: 'success' });
        return;
      }
      m.close();
      if (await K().save(r.id, data)) NG.ui.toast('Методичку збережено.', { type: 'success' });
    }

    const tag = (label, control, hint) => F().field({ label, control, hint }).el;
    const m = NG.ui.modal({
      title: r ? 'Редагувати методичку' : 'Нова методичка', className: 'modal-form modal-kb-manual',
      body: h('form', { class: 'form', novalidate: true, onSubmit: (e) => { e.preventDefault(); save(); } },
        fTitle.el,
        h('div', { class: 'form-grid' }, tag('Університет', univ), tag('Факультет', fac), tag('Тип роботи', type), fYear.el),
        datalist(uid + 'u', K().values('univ')), datalist(uid + 'f', K().values('fac')), datalist(uid + 't', K().typeHints()),
        curBox, srcBox, errBox),
      footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), saveBtn]
    });
    title.focus();
    return m;
  }

  // ---------- Список ----------
  function row(r) {
    const nw = K().newer(r);
    const tags = [r.univ, r.fac, r.type, r.year].map((x) => K().clean(x)).filter(Boolean);
    return h('div', { class: 'kb-manual-row', role: 'listitem', dataset: { id: r.id } },
      h('div', { class: 'kb-manual-main' },
        h('div', { class: 'kb-manual-title' }, r.title),
        tags.length || nw ? h('div', { class: 'kb-manual-tags' },
          tags.map((x) => h('span', { class: 'tag tag-plain kb-tag' }, x)),
          nw ? h('span', { class: 'tag kb-newer' }, 'є новіша — ' + nw) : null) : null,
        h('div', { class: 'kb-manual-src muted' }, r.file ? `файл: ${r.file.name} · ${K().size(r.file.size)}` : 'посилання'),
        KB().meta(r)),
      h('div', { class: 'kb-actions kb-manual-actions' },
        r.url ? KB().extLink(r.url, 'Відкрити файл', 'btn btn-sm kb-open-file') : null,
        r.url ? NG.ui.button({ label: 'Скопіювати посилання', icon: 'copy', size: 'sm', className: 'btn-quiet btn-copy-link', onClick: () => KB().copyLink(r.url) }) : null,
        NG.ui.button({ label: 'Редагувати', icon: 'pencil', size: 'sm', className: 'btn-quiet btn-manual-edit', onClick: () => open(K().get(r.id)) }),
        NG.ui.button({ label: 'Видалити', icon: 'trash', size: 'sm', className: 'btn-quiet btn-manual-remove', onClick: () => NG.trash.deleteKb(K().get(r.id) || r) })));
  }

  function filtered() {
    const eq = (a, b) => K().tagKey(a) === K().tagKey(b);
    return K().manuals().filter((r) => (!state.univ || eq(r.univ, state.univ)) && (!state.fac || eq(r.fac, state.fac)) && (!state.type || eq(r.type, state.type))
      && (!state.year || r.year === state.year) && (!state.q.trim() || K().has([r.title, r.univ, r.fac].join(' '), state.q)));
  }

  function listEl() {
    if (!K().manuals().length) return h('p', { class: 'muted kb-none' }, 'Методичок ще немає.');
    const list = filtered();
    if (!list.length) return h('p', { class: 'muted kb-none' }, 'Нічого не знайдено.');
    return h('div', { class: 'kb-manual-list', role: 'list' }, list.map(row));
  }

  function render() {
    const box = h('div', { class: 'kb-tab kb-manuals-tab' });
    const filtersBox = h('div', { class: 'kb-filters' });
    const listBox = h('div', { class: 'kb-list-box' });
    const search = KB().searchInput(state, 'q', 'Пошук: назва, університет, факультет', () => { drawFilters(); NG.ui.mount(listBox, listEl()); });
    let built = false;
    let sig = null;
    function drawFilters() {
      NG.ui.mount(filtersBox, FILTERS.map((f) => {
        const vals = K().values(f.id);
        if (state[f.id] && !vals.some((v) => K().tagKey(v) === K().tagKey(state[f.id]))) vals.unshift(state[f.id]);
        const s = F().select({ name: 'kbFilter-' + f.id, value: state[f.id], empty: 'усі', options: vals.map((v) => ({ id: v, label: v })) });
        s.setAttribute('aria-label', f.label);
        s.addEventListener('change', () => { state[f.id] = s.value; drawFilters(); NG.ui.mount(listBox, listEl()); });
        return h('label', { class: 'kb-filter', dataset: { filter: f.id } }, h('span', { class: 'kb-filter-label' }, f.label), s);
      }), anyFilter() ? NG.ui.button({ label: 'Скинути', icon: 'x', size: 'sm', className: 'btn-quiet btn-kb-reset', onClick: () => {
        Object.assign(state, { q: '', univ: '', fac: '', type: '', year: '' });
        search.value = '';
        drawFilters();
        NG.ui.mount(listBox, listEl());
      } }) : null);
    }
    function draw() {
      const ready = NG.store.loaded(K().COL) && (NG.store.synced(K().COL) || K().manuals().length);
      const s = JSON.stringify([ready, K().manuals().map((r) => [r.id, r.updatedAt])]);
      if (s === sig) return;
      sig = s;
      if (!ready) { built = false; NG.ui.mount(box, KB().loading()); return; }
      if (!built) {
        built = true;
        NG.ui.mount(box, h('p', { class: 'rem-intro kb-intro' }, INTRO),
          h('div', { class: 'kb-top kb-manual-top' }, search, NG.ui.button({ label: 'Додати методичку', icon: 'plus', variant: 'primary', size: 'sm', className: 'btn-manual-add', onClick: () => open(null) })),
          filtersBox, listBox);
      }
      const focus = filtersBox.contains(document.activeElement) ? document.activeElement.name : null;
      drawFilters();
      if (focus) { const el = filtersBox.querySelector(`[name="${focus}"]`); if (el) el.focus(); }
      NG.ui.mount(listBox, listEl());
    }
    draw();
    const off = NG.store.on(K().COL, draw);
    box._destroy = off;
    return box;
  }

  NG.kbManuals = { render, open };
})(window.NG);
