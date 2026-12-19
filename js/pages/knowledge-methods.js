/* ==========================================================================
   js/pages/knowledge-methods.js — База знань → «Методики» (ТЗ 19.1, 8.3;
   зміни до ТЗ від 18.12.2026 — Е5-31 — В: збіг назв, підказки у формі
   замовлення, «Є в замовленнях, але без картки»; Е5-30 — Б: кошик).
   Дані — js/knowledge/model.js; тут лише вигляд.
   • Картки психодіагностичних методик без файлів: назва, що вимірює,
     посилання на гугл-форму й ключ обробки, у яких замовленнях
     використовувалась.
   • Над списком — «Є в замовленнях, але без картки» (методики з замовлень,
     для яких картки немає; «Створити картку» — вікно з уже вписаною назвою),
     пошук «назва чи що вимірює» і «Додати методику».
   • Список за абеткою: назва, «що вимірює» одним рядком, «Форма» і «Ключ»,
     «у 3 замовленнях» / «ще не використовувалась». Клік — картка (вікно,
     адреса #/knowledge/metodyky?m=<id>): що вимірює, «Відкрити» і
     «Скопіювати посилання», замовлення від найновішого за датою запису
     (рядок веде в картку замовлення), хто додав і змінив, «Редагувати»,
     «Видалити» (у кошик), «Закрити».
   • Замовлення знаходяться за назвою (NG.knowledge.nameKey): літери, лапки,
     дефіси й зайві пробіли — без різниці. Перейменували картку, а під старою
     назвою вона є в замовленнях, — CRM питає «Змінити назву?».
   Етап 5, крок 3 (новий файл).
   Оновлено: 18.12.2026 · Етап 5, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const F = () => NG.form;
  const K = () => NG.knowledge;
  const KB = () => NG.kb;
  const BASE = '#/knowledge/metodyky';
  const INTRO = 'Картки психодіагностичних методик: що вимірює, де гугл-форма і ключ обробки, у яких замовленнях була. Файлів тут немає — лише посилання.';
  const NO_ORDERS = 'Ще в жодному замовленні. CRM шукає за назвою: у замовленні методика має бути записана так само, як тут.';
  const inOrders = (n) => `у ${n} ${U.plural(n, ['замовленні', 'замовленнях', 'замовленнях'])}`;
  // Пошук — на весь час роботи сторінки
  const state = { q: '' };

  // ---------- Вікно «Нова методика» / «Редагувати методику» ----------
  /** r — картка (редагувати) або null; preset — { title } для «Створити картку». */
  function open(r, preset) {
    const L = K().LIMITS;
    const title = F().input({ name: 'methodTitle', value: r ? r.title : (preset && preset.title) || '', maxlength: L.methodTitle, 'data-autofocus': '' });
    const fTitle = F().field({ label: 'Назва', control: title, required: true, wide: true });
    const what = KB().autoArea(F().textarea({ name: 'methodWhat', rows: 3, maxlength: L.what, 'aria-label': 'Що вимірює' }), 80);
    what.value = r ? r.what || '' : '';
    const fWhat = F().field({ label: 'Що вимірює', control: what, wide: true });
    const form = F().input({ name: 'methodForm', type: 'url', value: r ? r.formUrl || '' : '', maxlength: L.url, placeholder: 'https://docs.google.com/forms/…' });
    const fForm = F().field({ label: 'Посилання на гугл-форму', control: form, wide: true });
    const key = F().input({ name: 'methodKey', type: 'url', value: r ? r.keyUrl || '' : '', maxlength: L.url, placeholder: 'https://…' });
    const fKey = F().field({ label: 'Посилання на ключ обробки', control: key, wide: true });

    async function save() {
      const t = K().clean(title.value);
      if (!t) { fTitle.setError('Впиши назву.'); return; }
      if (K().methodByName(t, r ? r.id : null)) { fTitle.setError('Така методика вже є.'); return; }
      const fu = form.value.trim();
      const ku = key.value.trim();
      let bad = KB().checkUrl(fu);
      if (bad) { fForm.setError(bad); return; }
      bad = KB().checkUrl(ku);
      if (bad) { fKey.setError(bad); return; }
      const data = { title: t, what: String(what.value || '').replace(/\r\n?/g, '\n').trim(), formUrl: fu, keyUrl: ku };
      if (!r) {
        try { K().add('method', data); } catch (e) { return; }
        m.close();
        NG.ui.toast('Методику додано.', { type: 'success' });
        return;
      }
      // Перейменували, а під старою назвою методика є в замовленнях — спитати
      if (K().nameKey(r.title) !== K().nameKey(t)) {
        const n = K().ordersOf(r.title).length;
        if (n) {
          const ok = await NG.ui.confirm({
            title: 'Змінити назву?',
            text: `У ${n} ${U.plural(n, ['замовленні', 'замовленнях', 'замовленнях'])} методика записана як «${r.title}». Вони перестануть показуватися в цій картці, доки не зміниш назву і в них.`,
            confirmText: 'Змінити назву', cancelText: 'Скасувати'
          });
          if (!ok) return;
        }
      }
      m.close();
      if (await K().save(r.id, data)) NG.ui.toast('Методику збережено.', { type: 'success' });
    }

    const m = NG.ui.modal({
      title: r ? 'Редагувати методику' : 'Нова методика', className: 'modal-form modal-kb-method-form',
      body: h('form', { class: 'form', novalidate: true, onSubmit: (e) => { e.preventDefault(); save(); } }, fTitle.el, fWhat.el, fForm.el, fKey.el),
      footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), NG.ui.button({ label: 'Зберегти', variant: 'primary', className: 'btn-method-save', onClick: save })]
    });
    title.focus();
    return m;
  }

  // ---------- Картка методики ----------
  let card = null;
  function cardBody(r) {
    const orders = K().ordersOf(r.title);
    const kv = (label, value, key) => h('div', { class: 'kb-kv', dataset: { row: key } }, h('div', { class: 'kb-kv-label' }, label), h('div', { class: 'kb-kv-value' }, value));
    return [
      kv('Що вимірює', r.what ? h('div', { class: 'kb-what' }, r.what) : h('span', { class: 'muted' }, 'не вказано'), 'what'),
      kv('Гугл-форма', KB().linkActions(r.formUrl, 'посилання ще немає', 'form'), 'form'),
      kv('Ключ обробки', KB().linkActions(r.keyUrl, 'посилання ще немає', 'key'), 'key'),
      h('div', { class: 'kb-kv kb-kv-orders', dataset: { row: 'orders' } },
        h('div', { class: 'kb-kv-label' }, 'У яких замовленнях використовувалась'),
        orders.length
          ? h('div', { class: 'kb-orders', role: 'list' }, orders.map((o) => h('a', {
            class: 'kb-order-row', role: 'listitem', href: '#/orders/' + encodeURIComponent(o.id), dataset: { id: o.id },
            onClick: () => { if (card) card.close(); }
          },
            h('span', { class: 'kb-order-title' }, NG.orders.title(o)),
            h('span', { class: 'kb-order-sub muted' }, NG.orders.statusText(o) + (o.recordDate ? ' · ' + U.dateShort(o.recordDate) : '')))))
          : h('p', { class: 'muted kb-no-orders' }, NO_ORDERS)),
      KB().meta(r)
    ];
  }

  /** Картка методики (вікно); адреса — #/knowledge/metodyky?m=<id>. */
  function openCard(id) {
    const r = K().get(id);
    if (!r) return null;
    if (card) card.close();
    const want = BASE + '?m=' + encodeURIComponent(id);
    if (location.hash !== want) history.replaceState(null, '', want);
    const body = h('div', { class: 'kb-method-card', dataset: { id } });
    let offs = [];
    const draw = () => {
      const cur = K().get(id);
      if (!cur) { m.close(); return; }
      m.el.querySelector('.modal-title').textContent = cur.title;
      NG.ui.mount(body, cardBody(cur));
    };
    const m = NG.ui.modal({
      title: r.title, className: 'modal-form modal-kb-method', body,
      footer: [
        NG.ui.button({ label: 'Редагувати', icon: 'pencil', className: 'btn-method-edit', onClick: () => open(K().get(id)) }),
        NG.ui.button({ label: 'Видалити', icon: 'trash', className: 'btn-quiet btn-method-remove', onClick: async () => { const cur = K().get(id); if (cur && (await NG.trash.deleteKb(cur))) m.close(); } }),
        NG.ui.button({ label: 'Закрити', className: 'btn-method-close', onClick: () => m.close() })
      ],
      onClose: () => {
        offs.forEach((f) => f());
        if (card === m) card = null;
        if (location.hash === want) history.replaceState(null, '', BASE);
      }
    });
    card = m;
    NG.ui.mount(body, cardBody(r));
    offs = [NG.store.on(K().COL, draw), NG.store.on('orders', draw)];
    return m;
  }

  // ---------- Вкладка ----------
  function missingEl() {
    const list = K().missing();
    if (!list.length) return null;
    return h('section', { class: 'kb-missing', dataset: { block: 'missing' } },
      h('h3', { class: 'kb-sub' }, 'Є в замовленнях, але без картки'),
      h('div', { class: 'kb-rows', role: 'list' }, list.map((x) => h('div', { class: 'kb-missing-row', role: 'listitem', dataset: { key: x.key } },
        h('span', { class: 'kb-missing-name' }, x.title, h('span', { class: 'muted' }, ' · ' + inOrders(x.count))),
        NG.ui.button({ label: 'Створити картку', icon: 'plus', size: 'sm', className: 'btn-method-create', onClick: () => open(null, { title: x.title }) })))));
  }

  function row(r) {
    const n = K().ordersOf(r.title).length;
    const el = h('div', { class: 'kb-method-row', role: 'listitem', tabIndex: 0, dataset: { id: r.id } },
      h('div', { class: 'kb-method-main' },
        h('div', { class: 'kb-method-title' }, r.title),
        r.what ? h('div', { class: 'kb-method-what muted' }, r.what.replace(/\s+/g, ' ')) : null,
        r.formUrl || r.keyUrl ? h('div', { class: 'kb-method-links' },
          r.formUrl ? h('a', { href: r.formUrl, target: '_blank', rel: 'noopener noreferrer', class: 'kb-method-form', onClick: (e) => e.stopPropagation() }, 'Форма') : null,
          r.keyUrl ? h('a', { href: r.keyUrl, target: '_blank', rel: 'noopener noreferrer', class: 'kb-method-key', onClick: (e) => e.stopPropagation() }, 'Ключ') : null) : null),
      h('div', { class: 'kb-method-count muted' }, n ? inOrders(n) : 'ще не використовувалась'));
    el.addEventListener('click', () => openCard(r.id));
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCard(r.id); } });
    return el;
  }

  function listEl() {
    const all = K().methods();
    if (!all.length) return h('p', { class: 'muted kb-none' }, 'Карток ще немає.');
    const q = state.q;
    const shown = q ? all.filter((r) => K().has(r.title + ' ' + (r.what || ''), q)) : all;
    if (!shown.length) return h('p', { class: 'muted kb-none' }, 'Нічого не знайдено.');
    return h('div', { class: 'kb-method-list', role: 'list' }, shown.map(row));
  }

  function render(route) {
    const box = h('div', { class: 'kb-tab kb-methods-tab' });
    const missBox = h('div', { class: 'kb-missing-box' });
    const listBox = h('div', { class: 'kb-list-box' });
    const search = KB().searchInput(state, 'q', 'Пошук: назва чи що вимірює', () => NG.ui.mount(listBox, listEl()));
    let built = false;
    let sig = null;
    const want = route && route.params ? route.params.m : '';
    let shown = false;
    function draw() {
      const ready = NG.store.loaded(K().COL) && (NG.store.synced(K().COL) || K().methods().length);
      const s = JSON.stringify([ready, K().methods().map((r) => [r.id, r.updatedAt]), NG.store.list('orders').map((o) => [o.id, o.methods || null])]);
      if (s === sig) return;
      sig = s;
      if (!ready) { built = false; NG.ui.mount(box, KB().loading()); return; }
      if (!built) {
        built = true;
        NG.ui.mount(box, h('p', { class: 'rem-intro kb-intro' }, INTRO), missBox,
          h('div', { class: 'kb-top' }, search, NG.ui.button({ label: 'Додати методику', icon: 'plus', variant: 'primary', size: 'sm', className: 'btn-method-add', onClick: () => open(null) })),
          listBox);
      }
      NG.ui.mount(missBox, missingEl());
      NG.ui.mount(listBox, listEl());
      if (want && !shown && K().get(want)) { shown = true; openCard(want); }
    }
    draw();
    const offK = NG.store.on(K().COL, draw);
    const offO = NG.store.on('orders', draw);
    box._destroy = () => { offK(); offO(); if (card) card.close(); };
    return box;
  }

  NG.kbMethods = { render, open, openCard };
})(window.NG);
