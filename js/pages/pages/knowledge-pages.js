/* ==========================================================================
   js/pages/knowledge-pages.js — База знань → «Концепція й правила» (ТЗ 19.1;
   «Вирішив будівник» б, ї кроку 3 етапу 5; зміна до ТЗ 24.6 від 18.12.2026 —
   Е5-30, кошик). Дані — js/knowledge/model.js; тут лише вигляд.
   • Вільні сторінки, які додають самі (CRM сама туди нічого не кладе):
     назва, текст з оформленням, як у правилах співпраці («###» — заголовок,
     «- » і «1. » — списки, «**…**» — жирний, рядки з «|» — таблиця;
     NG.rules.render), і/або посилання на документ.
   • Комп’ютер: ліворуч — назви сторінок у порядку додавання й «Додати
     сторінку», праворуч — обрана сторінка (спершу перша). Телефон: спершу
     список, після вибору — сторінка й «← Усі сторінки». Адреса сторінки —
     #/knowledge/kontseptsiia?p=<id>.
   • Під сторінкою — хто додав і змінив; «Редагувати», «Видалити» (у кошик
     на 30 днів, js/backup/trash.js).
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
  const BASE = '#/knowledge/kontseptsiia';
  const INTRO = 'Те, що не змінюється від замовлення до замовлення: концепція розвитку, стратегія, умови роботи й обов\'язки сторін, концепція CRM. Сторінки додаєте ви самі.';
  const EMPTY = 'Сторінок ще немає. Сюди вручну переносяться концепція розвитку, стратегія, умови роботи й обов\'язки сторін (з Легенди таблиці NewGen) і концепція CRM.';
  const MARKS = 'Оформлення — як у правилах співпраці: «### Заголовок», «- пункт списку», «1. пункт», «**жирний**», таблиця — рядки через «|».';
  const pageHref = (id) => BASE + '?p=' + encodeURIComponent(id);

  // ---------- Вікно сторінки ----------
  function open(r) {
    const L = K().LIMITS;
    const title = F().input({ name: 'pageTitle', value: r ? r.title : '', maxlength: L.pageTitle, 'data-autofocus': '' });
    const fTitle = F().field({ label: 'Назва', control: title, required: true, wide: true });
    const text = KB().autoArea(F().textarea({ name: 'pageText', rows: 10, maxlength: L.pageText, class: 'input textarea kb-page-area', 'aria-label': 'Текст' }), 200);
    text.value = r ? r.text || '' : '';
    const fText = F().field({ label: 'Текст', control: text, wide: true, hint: MARKS });
    const pv = h('div', { class: 'rules-preview kb-page-preview', hidden: true });
    const pvBtn = NG.ui.button({ label: 'Перегляд', size: 'sm', className: 'btn-quiet btn-page-preview', onClick: () => {
      pv.hidden = !pv.hidden;
      if (!pv.hidden) NG.ui.mount(pv, NG.rules.render(text.value));
      pvBtn.querySelector('span').textContent = pv.hidden ? 'Перегляд' : 'Сховати перегляд';
    } });
    text.addEventListener('input', () => { if (!pv.hidden) NG.ui.mount(pv, NG.rules.render(text.value)); });
    const url = F().input({ name: 'pageUrl', type: 'url', value: r ? r.url || '' : '', maxlength: L.url, placeholder: 'https://docs.google.com/…' });
    const fUrl = F().field({ label: 'Посилання на документ', control: url, wide: true, hint: 'Напр., Google Документ із повним текстом.' });

    async function save() {
      const t = K().clean(title.value);
      if (!t) { fTitle.setError('Впиши назву.'); return; }
      const body = String(text.value || '').replace(/\r\n?/g, '\n').replace(/\s+$/, '');
      const u = String(url.value || '').trim();
      if (!body.trim() && !u) { fText.setError('Додай текст або посилання на документ.'); return; }
      const bad = KB().checkUrl(u);
      if (bad) { fUrl.setError(bad); return; }
      const data = { title: t, text: body.trim() ? body : '', url: u };
      if (!r) {
        let id;
        try { id = K().add('page', data); } catch (e) { return; }
        m.close();
        NG.ui.toast('Сторінку додано.', { type: 'success' });
        location.hash = pageHref(id);
        return;
      }
      m.close();
      if (await K().save(r.id, data)) NG.ui.toast('Сторінку збережено.', { type: 'success' });
    }

    const m = NG.ui.modal({
      title: r ? 'Редагувати сторінку' : 'Нова сторінка', className: 'modal-form modal-kb-page',
      body: h('form', { class: 'form', novalidate: true, onSubmit: (e) => e.preventDefault() },
        fTitle.el, fText.el, h('div', { class: 'rules-pv-bar' }, pvBtn), pv, fUrl.el),
      footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), NG.ui.button({ label: 'Зберегти', variant: 'primary', className: 'btn-page-save', onClick: save })]
    });
    title.focus();
    return m;
  }

  async function remove(r) {
    if (await NG.trash.deleteKb(r)) location.hash = BASE;
  }

  // ---------- Вкладка ----------
  function pageView(r) {
    return h('article', { class: 'kb-page', dataset: { id: r.id } },
      h('a', { class: 'link-btn kb-back', href: BASE }, '← Усі сторінки'),
      h('div', { class: 'kb-page-head' },
        h('h2', { class: 'kb-page-title' }, r.title),
        r.url ? KB().extLink(r.url, 'Відкрити документ', 'btn btn-sm kb-open-doc') : null),
      r.text ? NG.rules.render(r.text) : null,
      KB().meta(r),
      h('div', { class: 'kb-actions' },
        NG.ui.button({ label: 'Редагувати', icon: 'pencil', size: 'sm', className: 'btn-page-edit', onClick: () => open(K().get(r.id)) }),
        NG.ui.button({ label: 'Видалити', icon: 'trash', size: 'sm', className: 'btn-quiet btn-page-remove', onClick: () => remove(r) })));
  }

  function render(route) {
    const box = h('div', { class: 'kb-tab kb-pages-tab' });
    const want = route && route.params ? route.params.p : '';
    let sig = null;
    function draw() {
      const s = JSON.stringify([NG.store.loaded(K().COL), NG.store.synced(K().COL), K().pages().map((r) => [r.id, r.updatedAt])]);
      if (s === sig) return;
      sig = s;
      const add = NG.ui.button({ label: 'Додати сторінку', icon: 'plus', variant: 'primary', size: 'sm', className: 'btn-page-add', onClick: () => open(null) });
      if (!NG.store.loaded(K().COL) || (!NG.store.synced(K().COL) && !K().pages().length)) { NG.ui.mount(box, KB().loading()); return; }
      const list = K().pages();
      if (!list.length) {
        NG.ui.mount(box, h('p', { class: 'rem-intro kb-intro' }, INTRO), KB().empty('book', EMPTY, add, 'kb-pages-empty'));
        return;
      }
      const cur = list.find((r) => r.id === want) || list[0];
      const picked = !!list.find((r) => r.id === want);
      NG.ui.mount(box,
        h('p', { class: 'rem-intro kb-intro' }, INTRO),
        h('div', { class: 'kb-pages' + (picked ? ' is-picked' : '') },
          h('nav', { class: 'kb-page-list', 'aria-label': 'Сторінки' },
            h('div', { class: 'kb-page-links', role: 'list' }, list.map((r) => h('a', {
              class: 'kb-page-link' + (r.id === cur.id ? ' is-active' : ''), href: pageHref(r.id), role: 'listitem', dataset: { id: r.id },
              'aria-current': r.id === cur.id ? 'page' : null
            }, r.title))),
            add),
          pageView(cur)));
    }
    draw();
    const off = NG.store.on(K().COL, draw);
    box._destroy = off;
    return box;
  }

  NG.kbPages = { render, open };
})(window.NG);
