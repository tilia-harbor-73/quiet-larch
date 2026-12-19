/* ==========================================================================
   js/pages/knowledge-texts.js — вкладки Бази знань, що показують тексти й
   числа з Налаштувань (ТЗ 19.1, 19.2, 21, 23, 20; «Вирішив будівник» ґ, д, е
   кроку 3 етапу 5; зміна до ТЗ 19.2 від 18.12.2026 — довідку можна
   редагувати):
   • «Шаблони» — усі шаблони повідомлень з [дужками], як вони записані
     (чинні тексти, і свої теж), двома групами; рядок розгортається: «Від
     Марти» / «Від Назіка» з «Скопіювати» (у 8 і 15а — кожна частина з міткою
     й своїми кнопками; копіюється лише сам текст). Тут нічого не
     редагується й нічого не пишеться в базу.
   • «Правила співпраці» — чинна версія: посилання для клієнтів і на прайс,
     «Скопіювати текст» (та сама дія, що в Налаштуваннях), повний текст з
     нікнеймом; «Інші версії» з «Показати текст». Тут нічого не редагується.
   • «Премії» — milestones і сильний місяць з числами з бази
     (NG.premiums.current(): база + зміни — крок 4 їх додасть).
   • «Марта і ролі» — довідка 19.2 з бази (settings/roles): назва й пункти;
     «Редагувати» — вікно «Редагувати довідку»; у history — що було до правки.
   Етап 5, крок 3 (новий файл).
   Оновлено: 18.12.2026 · Етап 5, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const F = () => NG.form;
  const KB = () => NG.kb;
  const T = () => NG.templates;
  const R = () => NG.rules;
  const P = () => NG.premiums;
  const name = (p) => (NG.dict.people[p] || {}).name || '';

  /** Вкладка, що перемальовується від змін колекції settings (лише коли змінився її документ). */
  function tab(cls, sign, content) {
    const box = h('div', { class: 'kb-tab ' + cls });
    let sig = null;
    const draw = () => {
      const s = JSON.stringify([NG.store.loaded('settings'), NG.store.synced('settings'), sign()]);
      if (s === sig) return;
      sig = s;
      NG.ui.mount(box, content());
    };
    draw();
    const off = NG.store.on('settings', draw);
    box._destroy = off;
    box._redraw = () => { sig = null; draw(); };
    return box;
  }
  const waiting = (ready) => !NG.store.loaded('settings') || (!NG.store.synced('settings') && !ready);
  const docSign = (d) => (d ? [d.updatedAt, JSON.stringify(d.changes || []).length, JSON.stringify(d.own || {}).length, (d.history || []).length] : null);

  // ---------- «Шаблони» ----------
  /** Кнопка «Скопіювати» для тексту шаблону: на 2,5 с — «Скопійовано»; з [дужками] — нагадування їх заповнити. */
  function copyBtn(text, key) {
    const btn = NG.ui.button({ label: 'Скопіювати', icon: 'copy', size: 'sm', className: 'btn-kb-copy', onClick: async () => {
      const ok = await NG.tplWindow.copyText(text);
      if (!ok) { NG.ui.toast('Не вдалося скопіювати — браузер не дав доступу до буфера обміну.', { type: 'error' }); return; }
      btn.querySelector('span').textContent = 'Скопійовано';
      setTimeout(() => { if (btn.isConnected) btn.querySelector('span').textContent = 'Скопіювати'; }, 2500);
      NG.ui.toast(T().brackets(text).length ? 'Скопійовано з дужками — заповни їх перед надсиланням.' : 'Повідомлення скопійовано.', { type: 'success' });
    } });
    btn.dataset.copy = key;
    return btn;
  }

  const openTpl = new Set();
  function tplItem(t) {
    const det = h('details', { class: 'tpl-item kb-tpl' + (t.own ? ' is-own' : ''), dataset: { id: t.id, num: t.num }, open: openTpl.has(t.id) },
      h('summary', { class: 'tpl-head' },
        h('span', { class: 'tpl-name' }, h('span', { class: 'tpl-num' }, t.num + '.'), ' ', h('span', { class: 'tpl-title' }, t.title),
          t.note ? h('span', { class: 'tpl-note muted' }, ' - ' + t.note) : null),
        h('span', { class: 'tpl-meta' },
          t.own ? h('span', { class: 'tag tag-plain tpl-own' }, 'свій') : null,
          h('span', { class: 'tpl-rec muted' }, 'рекомендовано: ' + t.rec))),
      h('div', { class: 'tpl-body' },
        t.parts.map((p, i) => h('div', { class: 'tpl-part-view kb-tpl-part', dataset: { part: i } },
          p.label ? h('div', { class: 'tpl-part-label' }, p.label) : null,
          ['marta', 'nazik'].map((w) => h('div', { class: 'kb-tpl-text', dataset: { who: w } },
            h('div', { class: 'kb-tpl-who' }, w === 'marta' ? 'Від Марти' : 'Від Назіка'),
            h('div', { class: 'tpl-t' }, p[w]),
            copyBtn(p[w], `${i}.${w}`)))))));
    det.querySelector('summary').addEventListener('click', () => { if (det.open) openTpl.delete(t.id); else openTpl.add(t.id); });
    det.addEventListener('toggle', () => { if (det.open) openTpl.add(t.id); else openTpl.delete(t.id); });
    return det;
  }

  function templates() {
    return tab('kb-templates', () => docSign(T().doc()), () => {
      if (waiting(T().ready())) return KB().loading();
      const intro = h('div', { class: 'kb-intro' },
        h('p', { class: 'rem-intro' }, 'Усі шаблони повідомлень — з [дужками], як вони записані. Готовий текст з даними клієнта — у картці замовлення чи клієнта, кнопка «Шаблони».'),
        h('a', { class: 'kb-to-settings', href: '#/settings/shablony' }, 'Змінити тексти — Налаштування → «Шаблони»'));
      if (!T().ready()) return [intro, KB().empty('message', 'Шаблонів ще немає. Вони приходять із файлу стартового вмісту: Налаштування → Копії → «Завантажити стартовий вміст».', null, 'kb-tpl-empty')];
      const { groups, list } = T().all();
      return [intro, groups.map((g) => {
        const items = list.filter((t) => t.group === g.id);
        return h('section', { class: 'tpl-group', dataset: { group: g.id } },
          g.title ? h('h3', { class: 'tpl-group-title' }, g.title) : null,
          g.note ? h('p', { class: 'tpl-group-note muted' }, g.note) : null,
          h('div', { class: 'tpl-list', role: 'list' }, items.map(tplItem)));
      })];
    });
  }

  // ---------- «Правила співпраці» ----------
  /** «Скопіювати текст» — та сама дія, що в Налаштуваннях → «Правила»: оформлений текст з нікнеймом «Марти». */
  async function copyRules(id, btn) {
    if (!R().nick()) {
      const go = await new Promise((resolve) => {
        let ans = null;
        const c = NG.ui.modal({
          title: 'Нікнейма ще немає', text: 'У тексті лишиться [нікнейм]. Скопіювати так чи спершу вписати нікнейм?', className: 'modal-nick-ask',
          footer: [NG.ui.button({ label: 'Вписати нікнейм', className: 'btn-nick-first', onClick: () => { ans = 'nick'; c.close(); } }),
            NG.ui.button({ label: 'Скопіювати так', variant: 'primary', className: 'btn-copy-anyway', onClick: () => { ans = 'copy'; c.close(); } })],
          onClose: () => resolve(ans)
        });
      });
      if (go === 'nick') {
        location.hash = '#/settings/pravyla';
        setTimeout(() => { const el = document.querySelector('.rules-set input[name="rulesNick"]'); if (el) { el.scrollIntoView({ block: 'center' }); el.focus(); } }, 300);
        return;
      }
      if (go !== 'copy') return;
    }
    try {
      if (!(await R().copy(id))) throw new Error('copy');
      btn.querySelector('span').textContent = 'Скопійовано';
      setTimeout(() => { if (btn.isConnected) btn.querySelector('span').textContent = 'Скопіювати текст'; }, 2500);
      NG.ui.toast('Скопійовано: тепер встав текст у Google Документ (Ctrl V).', { type: 'success' });
    } catch (e) {
      NG.ui.toast('Не вдалося скопіювати — браузер не дав доступу до буфера обміну.', { type: 'error' });
    }
  }

  function rules() {
    return tab('kb-rules', () => [docSign(R().doc()), U.today()], () => {
      if (waiting(R().ready())) return KB().loading();
      if (!R().ready()) return KB().empty('book', 'Правил ще немає. Вони приходять із файлу стартового вмісту: Налаштування → Копії → «Завантажити стартовий вміст».', null, 'kb-rules-empty');
      const id = R().currentId() || R().idOn();
      const v = R().version(id);
      const copy = NG.ui.button({ label: 'Скопіювати текст', icon: 'copy', variant: 'primary', size: 'sm', className: 'btn-rules-copy', onClick: () => copyRules(id, copy) });
      const none = h('span', { class: 'muted kb-no-link' }, 'ще немає: ', h('a', { href: '#/settings/pravyla' }, 'Налаштування → «Правила»'));
      const linkRow = (label, url, key) => h('div', { class: 'kb-kv', dataset: { row: key } },
        h('div', { class: 'kb-kv-label' }, label), h('div', { class: 'kb-kv-value' }, url ? KB().linkActions(url, null, key) : none.cloneNode(true)));
      const others = R().list().filter((x) => x.id !== id);
      return [
        h('div', { class: 'kb-intro' },
          h('p', { class: 'rem-intro' }, 'Правила для клієнтів. Клієнт погоджується словами «Погоджуюсь з правилами співпраці» — дату й версію записуємо в замовленні.'),
          h('a', { class: 'kb-to-settings', href: '#/settings/pravyla' }, 'Змінити правила чи додати версію — Налаштування → «Правила»')),
        h('section', { class: 'kb-card kb-rules-current', dataset: { v: id } },
          h('h3', { class: 'kb-card-title' }, 'Чинна версія — від ' + U.dateShort(v ? v.date : id)),
          linkRow('Посилання для клієнтів', v ? v.url : '', 'rules'),
          linkRow('Прайс для клієнтів', R().priceUrl(), 'price'),
          h('div', { class: 'kb-actions' }, copy),
          R().render(R().textOf(id))),
        others.length ? h('section', { class: 'kb-rules-others' },
          h('h3', { class: 'kb-sub' }, 'Інші версії'),
          h('div', { class: 'kb-rows', role: 'list' }, others.map((x) => {
            const st = R().state(x.id);
            return h('div', { class: 'kb-ver-row', role: 'listitem', dataset: { v: x.id } },
              h('span', null, 'від ' + U.dateShort(x.date) + ' · ', st === 'future' ? 'діятиме з ' + U.dateShort(x.date) : 'попередня'),
              NG.ui.button({ label: 'Показати текст', icon: 'book', size: 'sm', className: 'btn-rules-show', onClick: () => NG.rulesSettings.showText(x.id) }));
          }))) : null
      ];
    });
  }

  // ---------- «Премії» ----------
  const sum = (v) => U.num(Number(v) || 0, 0);
  function premiums() {
    return tab('kb-premiums', () => docSign(P().doc()), () => {
      if (waiting(P().ready())) return KB().loading();
      if (!P().ready()) return KB().empty('star', 'Премій ще немає. Вони приходять із файлу стартового вмісту: Налаштування → Копії → «Завантажити стартовий вміст».', null, 'kb-premiums-empty');
      const c = P().current();
      const ms = c.milestones || {};
      const st = c.strong || {};
      const months = Number(st.avgMonths) || 0;
      return [
        h('p', { class: 'rem-intro kb-intro' }, `Премії нараховуються, щойно умову виконано, а виплачуються раз на рік — під час закриття ${P().monthGen(c.payoutMonth)}. Премія — витрата спільної каси.`),
        h('h3', { class: 'kb-sub' }, 'Milestones'),
        h('div', { class: 'table-scroll' }, h('table', { class: 'kb-table kb-milestones' },
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Milestone'), h('th', { scope: 'col' }, 'Кому'), h('th', { scope: 'col', class: 'num' }, 'Премія, грн'))),
          h('tbody', null, P().MILESTONES.filter((k) => ms[k]).map((k) => h('tr', { dataset: { key: k } },
            h('td', null, P().milestoneLabel(k, Number(ms[k].n) || 0)), h('td', null, P().whom(k)), h('td', { class: 'num mono' }, sum(ms[k].sum))))))),
        h('p', { class: 'kb-note muted' }, `Відмінна оцінка — ${U.num(c.excellentPct)}% і більше від максимуму.`),
        h('h3', { class: 'kb-sub' }, 'Сильний місяць'),
        h('div', { class: 'table-scroll' }, h('table', { class: 'kb-table kb-strong' },
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Рівень місяця'), h('th', { scope: 'col' }, 'Закритих робіт'), h('th', { scope: 'col' }, 'Поріг доходу'), h('th', { scope: 'col', class: 'num' }, 'Премія кожному, грн'))),
          h('tbody', null, P().LEVELS.filter((l) => st[l.id]).map((l) => {
            const n = Number(st[l.id].n) || 0;
            return h('tr', { dataset: { key: l.id } }, h('td', null, l.label), h('td', { class: 'mono' }, n + '+'), h('td', null, n + ' × середній чек'), h('td', { class: 'num mono' }, sum(st[l.id].sum)));
          })))),
        h('p', { class: 'kb-note muted' }, `За місяць треба закрити й отримати оплату за N робіт, і дохід має бути не менший за N × середній чек за останні ${months} ${U.plural(months, ['місяць', 'місяці', 'місяців'])}. Нараховується лише найвищий досягнутий рівень.`),
        h('p', { class: 'kb-note kb-premiums-later muted' }, 'Числа й суми змінюватимуться в Налаштуваннях → «Премії» — з наступного кроку.')
      ];
    });
  }

  // ---------- «Марта і ролі» ----------
  const rolesDoc = () => NG.store.get('settings', 'roles');
  const rolesReady = () => { const d = rolesDoc(); return !!(d && !d.deletedAt && typeof d.title === 'string' && Array.isArray(d.items)); };
  const MAX_ITEMS = 30;
  const MAX_ITEM = 600;

  function editRoles() {
    const d = rolesDoc();
    if (!rolesReady()) return null;
    const title = F().input({ name: 'rolesTitle', value: d.title, maxlength: 120, 'data-autofocus': '' });
    const fTitle = F().field({ label: 'Назва', control: title, required: true, wide: true });
    const items = KB().autoArea(F().textarea({ name: 'rolesItems', rows: 10, 'aria-label': 'Пункти' }), 180);
    items.value = d.items.join('\n');
    const fItems = F().field({ label: 'Пункти', control: items, required: true, wide: true, hint: 'Кожен пункт — з нового рядка.' });
    function save() {
      const t = String(title.value || '').replace(/\s+/g, ' ').trim();
      if (!t) { fTitle.setError('Впиши назву.'); return; }
      const list = String(items.value || '').replace(/\r\n?/g, '\n').split('\n').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
      if (!list.length) { fItems.setError('Додай хоча б один пункт.'); return; }
      if (list.length > MAX_ITEMS) { fItems.setError(`Пунктів — не більше ${MAX_ITEMS}.`); return; }
      const long = list.findIndex((x) => x.length > MAX_ITEM);
      if (long >= 0) { fItems.setError(`Пункт ${long + 1} задовгий — до ${MAX_ITEM} знаків.`); return; }
      const cur = rolesDoc();
      if (t === cur.title && JSON.stringify(list) === JSON.stringify(cur.items)) { m.close(); return; }
      NG.store.update('settings', 'roles', { title: t, items: list, editedAt: new Date().toISOString(), editedBy: NG.session.state.person || 'auto' },
        NG.store.entry('roles-edit', null, { wasTitle: cur.title, wasItems: cur.items }));
      m.close();
      NG.ui.toast('Довідку збережено.', { type: 'success' });
    }
    const m = NG.ui.modal({
      title: 'Редагувати довідку', className: 'modal-form modal-roles',
      body: h('form', { class: 'form', novalidate: true, onSubmit: (e) => { e.preventDefault(); save(); } }, fTitle.el, fItems.el),
      footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), NG.ui.button({ label: 'Зберегти', variant: 'primary', className: 'btn-roles-save', onClick: save })]
    });
    title.focus();
    return m;
  }

  function roles() {
    return tab('kb-roles', () => { const d = rolesDoc(); return d ? [d.updatedAt, d.title, d.items, d.editedAt] : null; }, () => {
      if (waiting(rolesReady())) return KB().loading();
      if (!rolesReady()) return KB().empty('users', 'Довідки ще немає. Вона приходить із файлу стартового вмісту: Налаштування → Копії → «Завантажити стартовий вміст».', null, 'kb-roles-empty');
      const d = rolesDoc();
      return h('section', { class: 'kb-card kb-roles-card' },
        h('div', { class: 'kb-card-head' },
          h('h3', { class: 'kb-card-title kb-roles-title' }, d.title),
          NG.ui.button({ label: 'Редагувати', icon: 'pencil', size: 'sm', className: 'btn-roles-edit', onClick: editRoles })),
        h('ul', { class: 'kb-roles-list' }, d.items.map((x) => h('li', null, x))),
        d.editedAt ? h('p', { class: 'kb-meta muted' }, `змінив ${name(d.editedBy) || '—'} ${U.dateShort(U.kyivDay(d.editedAt))}`) : null);
    });
  }

  NG.kbTexts = { templates, rules, premiums, roles, editRoles, copyBtn };
})(window.NG);
