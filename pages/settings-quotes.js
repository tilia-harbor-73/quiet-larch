/* ==========================================================================
   js/pages/settings-quotes.js — Налаштування → «Цитати» (ТЗ 22.2, 25;
   «Вирішив будівник» ж кроку 3 етапу 5; зміна до ТЗ 22.2 від 18.12.2026 —
   змінити й видалити можна будь-яку цитату, і стартову). Дані й цитата
   дня — js/texts/quotes.js; тут лише вигляд.
   • Поки документа цитат немає — лише пояснення, без «Додати цитату»
     (інакше стартовий вміст потім не завантажиться: кнопка «Завантажити
     стартовий вміст» додає лише документи, яких ще немає).
   • Угорі — «[100] цитат», пошук за текстом чи автором і «Додати цитату».
   • Список за номером: «№ 12», текст (вірш — рядками), автор і джерело;
     позначки «своя» (додана вручну) і «сьогодні на Головній»; «Змінити»,
     «Видалити».
   • Вікно «Нова цитата» / «Цитата № 12»: текст (рядки вірша — з нового
     рядка; у базу — через « / »), «Автор, джерело» (необов’язкове);
     порожній текст і та сама цитата — помилки.
   • «Видалити» — підтвердження; текст лишається в «Історії змін» унизу
     (згорнута): хто, коли й що — додав, змінив (було…), видалив, стартовий
     вміст, відновлення з копії.
   Назік бачить те саме й править так само (1.1).
   Етап 5, крок 3 (новий файл).
   Оновлено: 18.12.2026 · Етап 5, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const F = () => NG.form;
  const Q = () => NG.quotes;
  const name = (p) => (NG.dict.people[p] || {}).name || '';
  const INTRO = 'Цитата дня на Головній — одна на день, однакова в обох і на всіх пристроях. CRM бере цитати з цього списку у випадковому порядку й не повторює, доки не покаже всі.';
  const EMPTY = 'Цитат ще немає. Стартові 100 приходять із файлу стартового вмісту: Налаштування → Копії → «Завантажити стартовий вміст».';
  // Пошук — на весь час роботи сторінки (вкладка перемальовується, коли змінюються дані)
  const state = { q: '' };

  const short = (s, n) => { const t = String(s || ''); return t.length > n ? t.slice(0, n).replace(/\s+$/, '') + '…' : t; };
  const quoted = (q) => `«${short(q.text, 80)}»`;
  const countText = (n) => `${n} ${U.plural(n, ['цитата', 'цитати', 'цитат'])}`;

  // ---------- Вікно цитати ----------
  function open(q) {
    const text = F().textarea({ name: 'quoteText', rows: 4, maxlength: Q().MAX_TEXT, 'data-autofocus': '', 'aria-label': 'Текст' });
    text.value = q ? Q().toInput(q.text) : '';
    const fText = F().field({ label: 'Текст', control: text, required: true, wide: true, hint: 'У вірші кожен рядок — з нового рядка.' });
    const author = F().input({ name: 'quoteAuthor', value: q ? q.author : '', maxlength: Q().MAX_AUTHOR });
    const fAuthor = F().field({ label: 'Автор, джерело', control: author, wide: true, hint: 'Напр.: Сенека, «Листи до Луцілія». Для власного девізу можна лишити порожнім.' });
    const fit = () => { text.style.height = 'auto'; text.style.height = Math.max(text.scrollHeight + 2, 96) + 'px'; };
    text.addEventListener('input', fit);
    requestAnimationFrame(fit);

    function save() {
      const v = Q().fromInput(text.value);
      if (!v) { fText.setError('Впиши текст цитати.'); return; }
      const dup = Q().findDup(text.value, q ? q.id : null);
      if (dup) { fText.setError(`Така цитата вже є — № ${dup.n}.`); return; }
      if (!q) {
        const r = Q().add({ text: text.value, author: author.value });
        m.close();
        if (r) NG.ui.toast('Цитату додано.', { type: 'success' });
        return;
      }
      const changed = Q().save(q.id, { text: text.value, author: author.value });
      m.close();
      if (changed) NG.ui.toast('Цитату змінено.', { type: 'success' });
    }

    const body = h('form', { class: 'form quote-form', novalidate: true, onSubmit: (e) => { e.preventDefault(); save(); } }, fText.el, fAuthor.el);
    const m = NG.ui.modal({
      title: q ? `Цитата № ${q.n}` : 'Нова цитата', className: 'modal-form modal-quote', body,
      footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), NG.ui.button({ label: 'Зберегти', variant: 'primary', className: 'btn-quote-save', onClick: save })]
    });
    text.focus();
    return m;
  }

  async function remove(q) {
    const ok = await NG.ui.confirm({
      title: 'Видалити цитату?',
      text: `№ ${q.n}: ${quoted(q)}. На Головній вона більше не з'явиться. Текст лишиться в «Історії змін» унизу — звідти його можна скопіювати й додати знову.`,
      confirmText: 'Видалити', cancelText: 'Скасувати', danger: true
    });
    if (!ok) return;
    if (Q().remove(q.id)) NG.ui.toast('Цитату видалено.');
  }

  // ---------- Список ----------
  function row(q, todayId) {
    return h('div', { class: 'quote-row', role: 'listitem', dataset: { id: q.id, n: String(q.n) } },
      h('div', { class: 'quote-num mono' }, `№ ${q.n}`),
      h('div', { class: 'quote-main' },
        h('div', { class: 'quote-text' }, Q().lines(q.text).map((l) => h('span', { class: 'quote-line' }, l))),
        q.author ? h('div', { class: 'quote-author muted' }, q.author) : null,
        q.own || q.id === todayId ? h('div', { class: 'quote-tags' },
          q.own ? h('span', { class: 'tag tag-plain quote-own' }, 'своя') : null,
          q.id === todayId ? h('span', { class: 'tag tag-plain quote-today' }, 'сьогодні на Головній') : null) : null),
      h('div', { class: 'quote-actions' },
        NG.ui.button({ label: 'Змінити', icon: 'pencil', size: 'sm', className: 'btn-quote-edit', onClick: () => open(Q().get(q.id)) }),
        NG.ui.button({ label: 'Видалити', icon: 'trash', size: 'sm', className: 'btn-quiet btn-quote-remove', onClick: () => remove(q) })));
  }

  function listEl() {
    const all = Q().list();
    const qn = U.norm(state.q);
    const shown = qn ? all.filter((q) => U.norm(q.text + ' ' + q.author).includes(qn)) : all;
    const today = Q().today();
    if (!shown.length) return h('p', { class: 'muted quote-none' }, qn ? 'Нічого не знайдено.' : 'Цитат немає.');
    return h('div', { class: 'quote-list', role: 'list' }, shown.map((q) => row(q, today ? today.id : null)));
  }

  // ---------- Історія змін ----------
  function historyEl() {
    const d = Q().doc();
    const list = ((d && d.history) || []).slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
    const items = list.map((e) => {
      const au = (a) => (a ? ` · ${a}` : '');
      let what;
      if (e.type === 'quote-add') what = `додав № ${e.n}: «${e.text}»`;
      else if (e.type === 'quote-edit') what = `змінив № ${e.n} — було: «${e.was}»${au(e.wasAuthor)}`;
      else if (e.type === 'quote-delete') what = `видалив № ${e.n}: «${e.text}»${au(e.author)}`;
      else if (e.type === 'create') what = 'стартовий вміст завантажено' + (d.loaded && d.loaded.file ? ` (файл «${d.loaded.file}»)` : '');
      else if (e.type === 'load') what = 'доповнено зі стартового вмісту' + (e.file ? ` (файл «${e.file}»)` : '');
      else if (e.type === 'restore') what = 'відновлено з копії' + (e.fromAt ? ` від ${U.dateTimeShort(e.fromAt)}` : '');
      else what = 'зміна';
      return h('li', { class: 'price-history-item quote-hist-item', dataset: { type: e.type } },
        h('div', { class: 'price-history-when muted' }, [U.dateTimeShort(e.at), name(e.by)].filter(Boolean).join(' · ')),
        h('div', { class: 'quote-hist-what' }, what));
    });
    return h('details', { class: 'tpl-hist quote-hist', dataset: { block: 'history' } },
      h('summary', null, 'Історія змін' + (list.length ? ` (${list.length})` : '')),
      items.length ? h('ol', { class: 'price-history' }, items) : h('p', { class: 'muted' }, 'Змін ще не було.'));
  }

  // ---------- Вкладка ----------
  function render() {
    const box = h('div', { class: 'set-list quotes-set' });
    const listBox = h('div', { class: 'quote-list-box' });
    const count = h('span', { class: 'quote-count' });
    const search = F().input({ type: 'search', name: 'quoteSearch', value: state.q, placeholder: 'Пошук: текст чи автор', 'aria-label': 'Пошук: текст чи автор', class: 'input quote-search' });
    search.addEventListener('input', () => { state.q = search.value; NG.ui.mount(listBox, listEl()); });
    let histOpen = false;
    let built = false;

    function draw() {
      if (!NG.store.loaded(Q().COL) || (!NG.store.synced(Q().COL) && !Q().exists())) {
        built = false;
        NG.ui.mount(box, h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую…')));
        return;
      }
      if (!Q().exists()) {
        built = false;
        NG.ui.mount(box, h('p', { class: 'rem-intro quotes-intro' }, INTRO),
          h('div', { class: 'price-empty', dataset: { block: 'quotes-empty' } },
            h('span', { class: 'later-icon' }, NG.icon('quote', { size: 'lg' })),
            h('div', null, h('p', { class: 'later-text' }, EMPTY))));
        return;
      }
      const old = box.querySelector('.quote-hist');
      if (old) histOpen = old.open;
      count.textContent = countText(Q().list().length);
      if (!built) {
        built = true;
        NG.ui.mount(box,
          h('p', { class: 'rem-intro quotes-intro' }, INTRO),
          h('div', { class: 'quote-top' }, count, search,
            NG.ui.button({ label: 'Додати цитату', icon: 'plus', variant: 'primary', size: 'sm', className: 'btn-quote-add', onClick: () => open(null) })),
          listBox, h('div', { class: 'quote-hist-box' }));
      }
      NG.ui.mount(listBox, listEl());
      const hist = historyEl();
      hist.open = histOpen;
      NG.ui.mount(box.querySelector('.quote-hist-box'), hist);
    }
    // Перемальовуємо, лише коли змінилися самі цитати (а не, скажімо, прайс у тій самій колекції settings)
    let sig = null;
    const sign = () => {
      const d = Q().doc();
      return JSON.stringify([NG.store.loaded(Q().COL), NG.store.synced(Q().COL) || Q().exists(), U.today(), d ? [d.updatedAt, d.items ? Object.keys(d.items).length : 0, (d.history || []).length] : null]);
    };
    const redraw = () => { const s = sign(); if (s === sig) return; sig = s; draw(); };
    redraw();
    const off = NG.store.on(Q().COL, redraw);
    const onDay = () => { sig = null; redraw(); };
    document.addEventListener('ng:daychange', onDay);
    box._destroy = () => { off(); document.removeEventListener('ng:daychange', onDay); };
    return box;
  }

  NG.quotesSettings = { render, open };
})(window.NG);
