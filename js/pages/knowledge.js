/* ==========================================================================
   js/pages/knowledge.js — розділ «База знань» (#/knowledge; ТЗ 19.1, 19.2,
   1.10; завдання кроку 3 етапу 5, розділ 5): назва й смуга вкладок, як у
   Налаштуваннях (на телефоні смуга прокручується вбік, сторінка — ні).
   Вкладки й адреси:
   • «Концепція й правила» — #/knowledge/kontseptsiia (js/pages/knowledge-pages.js);
   • «Методики» — #/knowledge/metodyky (js/pages/knowledge-methods.js);
   • «Методички й вимоги» — #/knowledge/metodychky (js/pages/knowledge-manuals.js);
   • «Шаблони», «Правила співпраці», «Марта і ролі» — #/knowledge/shablony,
     /pravyla, /roli (js/pages/knowledge-texts.js); «Премії» — /premii
     (з кроку 4 — js/pages/knowledge-premiums.js).
   #/knowledge без вкладки відкриває першу; вкладку CRM не запам’ятовує.
   Тут же — спільне для вкладок (NG.kb): «додав … · змінив …» під записом,
   «Відкрити» / «Скопіювати посилання», перевірка посилань у формах, порожній стан.
   Усі посилання назовні — у новій вкладці. Ctrl K Базу знань не шукає
   («Вирішив будівник» з) — у «Методиках» і «Методичках» свій пошук.
   Етап 5, крок 3 (новий файл).
   Оновлено: 19.12.2026 · Етап 5, крок 4 (вкладка «Премії» — NG.kbPremiums)
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const BAD_URL = 'Це не схоже на посилання: воно має починатися з https://';

  const TABS = [
    { id: 'kontseptsiia', label: 'Концепція й правила', render: (route) => NG.kbPages.render(route) },
    { id: 'metodyky', label: 'Методики', render: (route) => NG.kbMethods.render(route) },
    { id: 'metodychky', label: 'Методички й вимоги', render: (route) => NG.kbManuals.render(route) },
    { id: 'shablony', label: 'Шаблони', render: () => NG.kbTexts.templates() },
    { id: 'pravyla', label: 'Правила співпраці', render: () => NG.kbTexts.rules() },
    { id: 'premii', label: 'Премії', render: () => NG.kbPremiums.render() },
    { id: 'roli', label: 'Марта і ролі', render: () => NG.kbTexts.roles() }
  ];

  // ---------- Спільне для вкладок ----------
  /** «додав Марко 18.12.2026 · змінив Назік 19.12.2026» під записом. */
  const meta = (r) => h('p', { class: 'kb-meta muted' }, NG.knowledge.metaText(r));

  /** Скопіювати посилання в буфер → «Посилання скопійовано.» */
  async function copyLink(url) {
    const ok = await NG.tplWindow.copyText(url);
    if (ok) NG.ui.toast('Посилання скопійовано.', { type: 'success' });
    else NG.ui.toast('Не вдалося скопіювати — браузер не дав доступу до буфера обміну.', { type: 'error' });
    return ok;
  }

  /** Зовнішнє посилання — у новій вкладці. */
  const extLink = (url, label, cls) => h('a', { class: cls || 'btn btn-sm btn-quiet kb-open', href: url, target: '_blank', rel: 'noopener noreferrer' },
    NG.icon('external', { size: 'sm' }), h('span', null, label || 'Відкрити'));

  /** «Відкрити» і «Скопіювати посилання»; посилання немає — none (текст) або нічого. */
  function linkActions(url, none, key) {
    if (!url) return none ? h('span', { class: 'muted kb-no-link' }, none) : null;
    return h('span', { class: 'kb-link-actions', dataset: key ? { link: key } : null },
      extLink(url),
      NG.ui.button({ label: 'Скопіювати посилання', icon: 'copy', size: 'sm', className: 'btn-quiet btn-copy-link', onClick: (e) => { e.stopPropagation(); copyLink(url); } }));
  }

  /** Перевірка посилання у формі: порожнє — можна (якщо не required), інакше — https://. → текст помилки або ''. */
  function checkUrl(v, required) {
    const s = String(v || '').trim();
    if (!s) return required ? BAD_URL : '';
    return NG.knowledge.isUrl(s) ? '' : BAD_URL;
  }

  /** Порожній стан: значок і текст (і, за потреби, дія). */
  function empty(icon, text, action, key) {
    return h('div', { class: 'price-empty kb-empty', dataset: key ? { block: key } : null },
      h('span', { class: 'later-icon' }, NG.icon(icon, { size: 'lg' })),
      h('div', null, h('p', { class: 'later-text' }, text), action ? h('div', { class: 'price-empty-actions' }, action) : null));
  }

  const loading = () => h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую…'));

  /** Пошук у вкладці: значення — у state[key] (не губиться, коли список перемальовується). */
  function searchInput(state, key, placeholder, onChange) {
    const inp = NG.form.input({ type: 'search', name: 'kbSearch-' + key, value: state[key] || '', placeholder, 'aria-label': placeholder, class: 'input kb-search' });
    inp.addEventListener('input', () => { state[key] = inp.value; onChange(); });
    return inp;
  }

  /** Поле, у якому видно весь текст (висота — за текстом). */
  function autoArea(ta, min) {
    const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.max(ta.scrollHeight + 2, min || 96) + 'px'; };
    ta.addEventListener('input', fit);
    requestAnimationFrame(fit);
    setTimeout(fit, 60);
    return ta;
  }

  // ---------- Розділ ----------
  function render(container, route) {
    const tab = TABS.find((t) => t.id === route.sub) || TABS[0];
    const body = h('div', { class: 'kb-body', dataset: { tab: tab.id } });
    const tabs = h('div', { class: 'tabs kb-tabs', role: 'tablist', 'aria-label': 'Розділи Бази знань' },
      TABS.map((t) => h('a', {
        class: 'tab-link' + (t === tab ? ' is-active' : ''), href: '#/knowledge/' + t.id, role: 'tab', dataset: { tab: t.id },
        'aria-selected': t === tab ? 'true' : 'false'
      }, t.label)));
    NG.ui.mount(container, h('div', { class: 'kb' }, NG.ui.pageHead({ title: 'База знань' }), tabs, body));
    // Активна вкладка — у полі зору (на телефоні смуга прокручується вбік)
    requestAnimationFrame(() => {
      const a = tabs.querySelector('.is-active');
      if (a && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft = Math.max(0, a.offsetLeft - 16);
    });
    const node = tab.render(route);
    NG.ui.mount(body, node);
    return () => { if (node && node._destroy) node._destroy(); };
  }

  NG.router.register('knowledge', { render });
  NG.kb = { TABS, BAD_URL, meta, copyLink, extLink, linkActions, checkUrl, empty, loading, searchInput, autoArea };
  NG.kbUi = { render };
})(window.NG);
