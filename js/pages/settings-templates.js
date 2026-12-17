/* ==========================================================================
   js/pages/settings-templates.js — Налаштування → «Шаблони» (ТЗ 25, 21.1,
   21.3, 21.5, 21.6; зміна до ТЗ 21.3 і 25 від 16.12.2026 — свої шаблони;
   рішення Е5-14 — «Повернути стартовий текст»; завдання кроку 1 етапу 5,
   5.2). Дані й розрахунки — js/texts/templates.js; тут лише вигляд.
   • Поки стартового вмісту етапу 5 немає — пояснення й посилання на «Копії».
   • Список — двома групами (основні й «Для проблемних клієнтів» з
     приміткою), рядок «2а. Варіанти строку» · «рекомендовано: Назік»,
     позначки «змінено» (текст чи назва не як стартові) і «свій». Рядок
     розгортається: тексти «Марта:» і «Назік:» (у 8 і 15а — по дві частини
     з мітками), «Редагувати», у своїх — «Видалити», «Історія змін» з «Було».
   • Вікно «Шаблон 8. Правки»: назва, «Від Марти» й «Від Назіка» для
     кожної частини; «Зберегти» активна, лише коли щось змінено; довге тире —
     питання «Замінити й зберегти?» (21.5); «Повернути стартовий текст».
   • «Додати шаблон» — вікно «Новий шаблон»: назва, хто зазвичай надсилає,
     група, два тексти; номер — наступний (19, 20, …).
   • Унизу — «Історія змін»: додано й видалено свої шаблони, стартовий вміст.
   Назік бачить те саме й править так само (1.1). Тексти — у базі, не в коді.
   Етап 5, крок 1 (новий файл).
   Етап 5, крок 2 (завдання, 5.4): перевірка [дужок] під час «Зберегти» у
   23 шаблонах додатка А (після довгого тире) — якщо в якійсь версії вони не
   такі, як у стартовому (NG.templates.sameBrackets), питання «Зберегти так» /
   «Повернутися до тексту»; у списку — позначка «дужки змінено»; нові підказки
   у вікнах (за порядком дужок — для шаблонів додатка А; які дужки CRM знає —
   для своїх) і у вступі — де взяти готовий текст.
   Оновлено: 17.12.2026 · Етап 5, крок 2
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const F = () => NG.form;
  const T = () => NG.templates;
  const name = (p) => (NG.dict.people[p] || {}).name || '';
  const HINT = 'Слова в [квадратних дужках] лишай як є і не міняй місцями — CRM заповнює їх даними замовлення за порядком. У повідомленнях — звичайний дефіс « - », без довгих тире (21.5).';
  const HINT_OWN = 'CRM знає такі дужки: [ім\'я], [тип роботи], [робота], [тема], [пакет], [рівень], [сума], [ціна], [дедлайн], [N], [посилання на прайс], [посилання на правила], [посилання на опитувальник] — їх вона замінить даними замовлення. Для інших (напр., [дата], [що саме]) у вікні шаблону буде порожнє поле — впишеш перед копіюванням. У повідомленнях — звичайний дефіс « - », без довгих тире (21.5).';
  const GROUP_OPTS = [{ id: 'main', label: 'основні' }, { id: 'problem', label: 'Для проблемних клієнтів' }];
  const REC_OPTS = [{ id: 'marta', label: 'Марта' }, { id: 'nazik', label: 'Назік' }];
  const head = (t) => `${t.num}. ${t.title}`;
  // Які шаблони розгорнуто — на весь час роботи сторінки (вкладка перемальовується, коли змінюється вигляд чи дані)
  const openIds = new Set();

  // ---------- Порожньо ----------
  function emptyState() {
    return h('div', { class: 'price-empty', dataset: { block: 'tpl-empty' } },
      h('span', { class: 'later-icon' }, NG.icon('message', { size: 'lg' })),
      h('div', null,
        h('div', { class: 'later-title' }, 'Шаблонів ще немає'),
        h('p', { class: 'later-text' }, `Шаблонів ще немає. Вони приходять із файлу стартового вмісту «${NG.startContent.FILE5}»: Налаштування → Копії → «Завантажити стартовий вміст».`),
        h('div', { class: 'price-empty-actions' },
          h('a', { class: 'btn btn-sm btn-primary btn-to-copies', href: '#/settings/kopii' }, NG.icon('fileUp', { size: 'sm' }), h('span', null, 'Відкрити «Копії»')))));
  }

  // ---------- Текстове поле, у якому видно весь текст ----------
  function area(nameAttr, value, label) {
    const ta = F().textarea({ name: nameAttr, value: value || '', rows: 3, 'aria-label': label });
    ta.value = value || '';
    const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.max(ta.scrollHeight + 2, 64) + 'px'; };
    ta.addEventListener('input', fit);
    requestAnimationFrame(fit);
    setTimeout(fit, 60);
    return ta;
  }

  // ---------- Перевірки й збереження вікна ----------
  /** Питання про довге тире (21.5): true — замінити й зберегти, false — повернутися до тексту. */
  function askDash() {
    return NG.ui.confirm({
      title: 'Довге тире',
      text: 'У тексті є довге тире. У повідомленнях — лише дефіс « - » (21.5). Замінити й зберегти?',
      confirmText: 'Замінити й зберегти', cancelText: 'Повернутися до тексту'
    });
  }

  /**
   * Питання про дужки (завдання кроку 2, 5.4): bad — [{ who, label, missing, extra }] для версій, де дужки не як стартові.
   * true — зберегти так, false — повернутися до тексту.
   */
  function askBrackets(bad) {
    const text = bad.map((b) => {
      const where = `від ${b.who === 'marta' ? 'Марти' : 'Назіка'}` + (b.label ? `, «${b.label}»` : '');
      const bits = [];
      if (b.missing.length) bits.push('бракує ' + b.missing.join(', '));
      if (b.extra.length) bits.push('зайві: ' + b.extra.join(', '));
      if (!bits.length) bits.push('дужки стоять в іншому порядку');
      return `Дужки в тексті ${where} не такі, як у стартовому: ${bits.join('; ')}.`;
    });
    return NG.ui.confirm({
      title: 'Дужки змінено',
      body: h('div', { class: 'tpl-br-ask' }, text.map((x) => h('p', { class: 'modal-text' }, x)),
        h('p', { class: 'modal-text' }, 'CRM заповнює цей шаблон за порядком стартових дужок, тож із таким текстом підставить лише дужки, які знає за назвою, а для решти дасть порожні поля. Зберегти так?')),
      confirmText: 'Зберегти так', cancelText: 'Повернутися до тексту'
    });
  }

  /**
   * Вікно шаблону: t — наявний шаблон (редагувати) або null (новий свій).
   * Для шаблонів з додатка А — назва й тексти; для своїх — ще «Хто зазвичай надсилає» і «Група».
   */
  function open(t) {
    const own = !t || t.own;
    const title = F().input({ name: 'tplTitle', value: t ? t.title : '', maxlength: 200, 'data-autofocus': '' });
    const fTitle = F().field({ label: 'Назва', control: title, required: true, wide: true });
    const meId = NG.session.state.person;
    const rec = own ? F().segmented({ value: t ? t.recId : (meId === 'nazik' ? 'nazik' : 'marta'), options: REC_OPTS, label: 'Хто зазвичай надсилає', onChange: () => refresh() }) : null;
    const group = own ? F().segmented({ value: t ? t.group : 'main', options: GROUP_OPTS, label: 'Група', onChange: () => refresh() }) : null;
    const parts = (t ? t.parts : [{ label: '', marta: '', nazik: '' }]).map((p, i) => {
      const m = area(`tplMarta${i}`, p.marta, 'Від Марти' + (p.label ? ' — ' + p.label : ''));
      const n = area(`tplNazik${i}`, p.nazik, 'Від Назіка' + (p.label ? ' — ' + p.label : ''));
      const fm = F().field({ label: 'Від Марти', control: m, required: true, wide: true });
      const fn = F().field({ label: 'Від Назіка', control: n, required: true, wide: true });
      return { label: p.label, m, n, fm, fn };
    });
    const startBtn = !own ? NG.ui.button({ label: 'Повернути стартовий текст', icon: 'undo', className: 'btn-quiet btn-tpl-start', onClick: toStart }) : null;
    const saveBtn = NG.ui.button({ label: 'Зберегти', variant: 'primary', className: 'btn-tpl-save', onClick: save });

    function values() {
      return { title: T().clean(title.value), rec: rec ? rec.value : null, group: group ? group.value : null, parts: parts.map((p) => ({ marta: T().clean(p.m.value), nazik: T().clean(p.n.value) })) };
    }
    function changed() {
      if (!t) return true;
      const v = values();
      return v.title !== t.title || (rec && v.rec !== t.recId) || (group && v.group !== t.group) || v.parts.some((p, i) => p.marta !== t.parts[i].marta || p.nazik !== t.parts[i].nazik);
    }
    function differsFromStart() {
      if (!t || !t.start) return false;
      const v = values();
      return v.title !== t.start.title || v.parts.some((p, i) => p.marta !== t.start.parts[i].marta || p.nazik !== t.start.parts[i].nazik);
    }
    function refresh() {
      saveBtn.disabled = !changed();
      if (startBtn) startBtn.disabled = !differsFromStart();
    }
    [title].concat(parts.flatMap((p) => [p.m, p.n])).forEach((el) => el.addEventListener('input', refresh));

    function toStart() {
      if (!t || !t.start) return;
      title.value = t.start.title;
      parts.forEach((p, i) => {
        p.m.value = t.start.parts[i].marta;
        p.n.value = t.start.parts[i].nazik;
        [p.m, p.n].forEach((el) => el.dispatchEvent(new Event('input')));
      });
      refresh();
    }

    async function save() {
      if (!changed()) return;
      let v = values();
      if (!v.title) { fTitle.setError('Вкажи назву шаблону.'); return; }
      for (const p of parts) {
        if (!T().clean(p.m.value)) { p.fm.setError('Текст не може бути порожнім.'); return; }
        if (!T().clean(p.n.value)) { p.fn.setError('Текст не може бути порожнім.'); return; }
      }
      const texts = [v.title].concat(v.parts.flatMap((p) => [p.marta, p.nazik]));
      if (texts.some((x) => T().hasDash(x))) {
        if (!(await askDash())) return;
        title.value = T().fixDash(title.value);
        parts.forEach((p) => { p.m.value = T().fixDash(p.m.value); p.n.value = T().fixDash(p.n.value); });
        v = values();
      }
      // Дужки в шаблонах додатка А — як у стартовому тексті (3.3); інакше CRM заповнить лише ті, які знає за назвою
      if (t && !t.own && t.start) {
        const bad = [];
        v.parts.forEach((p, i) => ['marta', 'nazik'].forEach((w) => {
          const st = (t.start.parts[i] || {})[w];
          if (st == null || T().sameBrackets(st, p[w])) return;
          const d = T().bracketsDiff(st, p[w]);
          bad.push({ who: w, label: t.parts[i].label || '', missing: d.missing, extra: d.extra });
        }));
        if (bad.length && !(await askBrackets(bad))) return;
      }
      if (!t) {
        const r = T().add({ title: v.title, rec: v.rec, group: v.group, marta: v.parts[0].marta, nazik: v.parts[0].nazik });
        m.close();
        if (r) NG.ui.toast(`Шаблон ${r.num} додано.`, { type: 'success' });
        return;
      }
      const n = T().save(t.id, v);
      m.close();
      if (n) NG.ui.toast(`Шаблон ${t.num} збережено.`, { type: 'success' });
    }

    const body = h('form', { class: 'form tpl-form', novalidate: true, onSubmit: (e) => { e.preventDefault(); save(); } },
      h('p', { class: 'field-hint tpl-hint' }, own ? HINT_OWN : HINT),
      fTitle.el,
      own ? h('div', { class: 'form-grid' }, F().field({ label: 'Хто зазвичай надсилає', control: rec }).el, F().field({ label: 'Група', control: group }).el) : null,
      parts.map((p) => h('fieldset', { class: 'form-sec tpl-part' }, p.label ? h('legend', { class: 'form-legend' }, p.label) : null, p.fm.el, p.fn.el)));
    const m = NG.ui.modal({
      title: t ? `Шаблон ${head(t)}` : 'Новий шаблон', className: 'modal-form modal-tpl', body,
      footer: [startBtn, NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), saveBtn].filter(Boolean)
    });
    refresh();
    title.focus();
    return m;
  }

  async function remove(t) {
    const ok = await NG.ui.confirm({ title: 'Видалити шаблон?', text: `Видалити шаблон ${head(t)}? Скасувати це не вийде.`, confirmText: 'Видалити', danger: true });
    if (!ok) return;
    if (T().remove(t.id)) NG.ui.toast(`Шаблон ${t.num} видалено.`);
  }

  // ---------- Рядок шаблону ----------
  function historyBlock(t) {
    const list = T().historyOf(t.id);
    const items = list.map((c) => {
      const what = c.who ? NG.templates.WHO[c.who] + (c.label ? ', ' + c.label.toLowerCase() : '')
        : c.field === 'title' ? 'назва' : c.field === 'rec' ? 'хто зазвичай надсилає' : c.field === 'group' ? 'група' : c.field;
      const was = c.field === 'rec' ? NG.templates.WHO[c.was] || c.was : c.field === 'group' ? (GROUP_OPTS.find((g) => g.id === c.was) || {}).label || c.was : c.was;
      return h('li', { class: 'tpl-hist-item', dataset: { f: c.f } },
        h('div', { class: 'price-history-when muted' }, `${U.dateTimeShort(c.at)} · ${name(c.by)} — ${what}`),
        h('div', { class: 'tpl-was' }, h('span', { class: 'muted' }, 'Було: '), was == null || was === '' ? '—' : was));
    });
    if (t.own) {
      items.push(h('li', { class: 'tpl-hist-item', dataset: { f: 'add' } },
        h('div', { class: 'price-history-when muted' }, `${U.dateTimeShort(t.at)} · ${name(t.by)} — додано`)));
    }
    return h('details', { class: 'tpl-hist' }, h('summary', null, 'Історія змін' + (list.length ? ` (${list.length})` : '')),
      items.length ? h('ol', { class: 'price-history tpl-hist-list' }, items) : h('p', { class: 'muted' }, 'Змін ще не було.'));
  }

  function item(t, openIds) {
    const det = h('details', { class: 'tpl-item' + (t.own ? ' is-own' : '') + (t.changed ? ' is-changed' : ''), dataset: { id: t.id, num: t.num }, open: openIds.has(t.id) },
      h('summary', { class: 'tpl-head' },
        h('span', { class: 'tpl-name' }, h('span', { class: 'tpl-num' }, t.num + '.'), ' ', h('span', { class: 'tpl-title' }, t.title),
          t.note ? h('span', { class: 'tpl-note muted' }, ' - ' + t.note) : null),
        h('span', { class: 'tpl-meta' },
          t.changed ? h('span', { class: 'tag tag-plain tpl-changed' }, 'змінено') : null,
          t.brChanged ? h('span', { class: 'tag tag-plain tpl-brackets', title: 'CRM заповнює цей шаблон лише за назвами дужок' }, 'дужки змінено') : null,
          t.own ? h('span', { class: 'tag tag-plain tpl-own' }, 'свій') : null,
          h('span', { class: 'tpl-rec muted' }, 'рекомендовано: ' + t.rec))),
      h('div', { class: 'tpl-body' },
        t.parts.map((p, i) => h('div', { class: 'tpl-part-view', dataset: { part: i } },
          p.label ? h('div', { class: 'tpl-part-label' }, p.label) : null,
          h('div', { class: 'tpl-text', dataset: { who: 'marta' } }, h('span', { class: 'tpl-who' }, 'Марта:'), h('span', { class: 'tpl-t' }, p.marta)),
          h('div', { class: 'tpl-text', dataset: { who: 'nazik' } }, h('span', { class: 'tpl-who' }, 'Назік:'), h('span', { class: 'tpl-t' }, p.nazik)))),
        h('div', { class: 'tpl-actions' },
          NG.ui.button({ label: 'Редагувати', icon: 'pencil', size: 'sm', className: 'btn-tpl-edit', onClick: () => open(T().get(t.id)) }),
          t.own ? NG.ui.button({ label: 'Видалити', icon: 'trash', size: 'sm', className: 'btn-quiet btn-tpl-remove', onClick: () => remove(t) }) : null),
        historyBlock(t)));
    // Стан «розгорнуто» запам’ятовуємо одразу на клік (подія toggle приходить пізніше, а список міг перемалюватися)
    det.querySelector('summary').addEventListener('click', () => { if (det.open) openIds.delete(t.id); else openIds.add(t.id); });
    det.addEventListener('toggle', () => { if (det.open) openIds.add(t.id); else openIds.delete(t.id); });
    return det;
  }

  // ---------- Історія вкладки ----------
  function historyList() {
    const d = T().doc();
    const list = ((d && d.history) || []).slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
    if (!list.length) return h('p', { class: 'muted' }, 'Змін ще не було.');
    return h('ol', { class: 'price-history tpl-history' }, list.map((e) => {
      let what;
      if (e.type === 'tpl-add') what = `Додано шаблон ${e.num}. ${e.title}`;
      else if (e.type === 'tpl-delete') what = `Видалено шаблон ${e.num}. ${e.title}`;
      else if (e.type === 'create') what = 'Шаблони: стартовий вміст завантажено' + (d.loaded && d.loaded.file ? ` (файл «${d.loaded.file}»)` : '') + '.';
      else if (e.type === 'load') what = 'Шаблони: доповнено зі стартового вмісту' + (e.file ? ` (файл «${e.file}»)` : '') + '.';
      else if (e.type === 'restore') what = 'Шаблони: відновлено з копії' + (e.fromAt ? ` від ${U.dateTimeShort(e.fromAt)}` : '') + '.';
      else what = 'Зміна';
      return h('li', { class: 'price-history-item', dataset: { type: e.type } },
        h('div', { class: 'price-history-when muted' }, [U.dateTimeShort(e.at), name(e.by)].filter(Boolean).join(' · ')), h('div', null, what));
    }));
  }

  // ---------- Вкладка ----------
  function render() {
    const box = h('div', { class: 'set-list tpl-set' });
    function content() {
      if (!NG.store.loaded(T().COL) || (!NG.store.synced(T().COL) && !T().ready())) {
        return h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую…'));
      }
      if (!T().ready()) return [emptyState()];
      const { groups, list } = T().all();
      return [
        h('p', { class: 'rem-intro tpl-intro' }, 'Шаблони повідомлень для групи в Telegram (Назік, Марта і клієнт). Кожен має дві версії: від Марти — пише від себе, у жіночому роді — і від Назіка. Слова в [квадратних дужках] CRM замінить даними замовлення. Готовий текст — у картці замовлення чи клієнта, кнопка «Шаблони».'),
        h('div', { class: 'tpl-top' }, NG.ui.button({ label: 'Додати шаблон', icon: 'plus', variant: 'primary', size: 'sm', className: 'btn-tpl-add', onClick: () => open(null) })),
        groups.map((g) => {
          const items = list.filter((t) => t.group === g.id);
          return h('section', { class: 'tpl-group', dataset: { group: g.id } },
            g.title ? h('h3', { class: 'tpl-group-title' }, g.title) : null,
            g.note ? h('p', { class: 'tpl-group-note muted' }, g.note) : null,
            h('div', { class: 'tpl-list', role: 'list' }, items.map((t) => item(t, openIds))));
        }),
        h('div', { class: 'set-row', dataset: { block: 'history' } },
          h('div', { class: 'set-text' }, h('div', { class: 'set-title' }, 'Історія змін'), h('div', { class: 'set-desc' }, 'Додані й видалені свої шаблони — від найновішої. Правки текстів — у «Історії змін» кожного шаблону.')),
          h('div', { class: 'set-control' }, historyList()))
      ];
    }
    // Перемальовуємо, лише коли змінилися самі шаблони (а не, скажімо, прайс у тій самій колекції settings)
    let sig = null;
    const sign = () => {
      const d = T().doc();
      return JSON.stringify([NG.store.loaded(T().COL), NG.store.synced(T().COL) || T().ready(), d ? [d.updatedAt, (d.changes || []).length, d.own || null, (d.history || []).length, !!d.base] : null]);
    };
    const draw = () => { const s = sign(); if (s === sig) return; sig = s; NG.ui.mount(box, content()); };
    draw();
    const off = NG.store.on(T().COL, draw);
    box._destroy = off;
    return box;
  }

  NG.templatesSettings = { render, open };
})(window.NG);
