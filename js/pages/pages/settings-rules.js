/* ==========================================================================
   js/pages/settings-rules.js — Налаштування → «Правила» (ТЗ 25, 23.1–23.4,
   26.5; зміни до ТЗ Е5-1; рішення Е5-12 — правка тексту до першої згоди,
   Е5-13 — посилання на прайс і посилання кожної версії, Е5-14 — «Скопіювати
   текст»; завдання кроку 1 етапу 5, 5.3). Дані й розрахунки —
   js/texts/rules.js; тут лише вигляд.
   • Поки стартового вмісту етапу 5 немає — пояснення й посилання на «Копії».
   • Telegram-нікнейм «Марти» (замість [нікнейм], 23.4) і «Посилання на прайс
     для клієнтів» (шаблон 2).
   • «Версії правил» — від найновішої: «діє для нових замовлень» /
     «попередня» / «діятиме з …», скільки клієнтів погодилися, «Посилання
     для клієнтів» (шаблон 3), «Показати текст» (і адреса
     #/settings/pravyla?v=РРРР-ММ-ДД) зі «Скопіювати текст», «Редагувати
     текст» (поки ніхто не погодився), «Видалити версію».
   • «Нова версія» — копія останньої з новою датою; «Перегляд».
   • Унизу — «Історія змін».
   Етап 5, крок 1 (новий файл).
   Оновлено: 16.12.2026 · Етап 5, крок 1
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const F = () => NG.form;
  const R = () => NG.rules;
  const name = (p) => (NG.dict.people[p] || {}).name || '';
  const BAD_URL = 'Це не схоже на посилання: воно має починатися з https://';
  const MARKS = 'Текст — з позначками: рядок із «###» — заголовок, рядки з «|» — таблиця, «**слово**» — жирний, «- » і «1. » — списки. [нікнейм] лиши як є — CRM підставить нікнейм сама.';

  function row(title, desc, control, key) {
    return h('div', { class: 'set-row', dataset: key ? { block: key } : null },
      h('div', { class: 'set-text' }, h('div', { class: 'set-title' }, title), desc ? h('div', { class: 'set-desc' }, desc) : null),
      h('div', { class: 'set-control' }, control));
  }

  function emptyState() {
    return h('div', { class: 'price-empty', dataset: { block: 'rules-empty' } },
      h('span', { class: 'later-icon' }, NG.icon('book', { size: 'lg' })),
      h('div', null,
        h('div', { class: 'later-title' }, 'Правил співпраці ще немає'),
        h('p', { class: 'later-text' }, `Правил співпраці ще немає. Вони приходять із файлу стартового вмісту «${NG.startContent.FILE5}»: Налаштування → Копії → «Завантажити стартовий вміст».`),
        h('div', { class: 'price-empty-actions' },
          h('a', { class: 'btn btn-sm btn-primary btn-to-copies', href: '#/settings/kopii' }, NG.icon('fileUp', { size: 'sm' }), h('span', null, 'Відкрити «Копії»')))));
  }

  /** Поле з посиланням: «Зберегти» і «Відкрити»; перевірка https:// (порожнє дозволено). */
  function urlField(o) {
    const inp = F().input({ name: o.name, type: 'url', value: o.value || '', maxlength: 500, placeholder: 'https://docs.google.com/…', 'aria-label': o.label, dataset: o.data || null });
    const err = h('div', { class: 'field-error', role: 'alert', hidden: true });
    const saveBtn = NG.ui.button({ label: 'Зберегти', size: 'sm', className: 'btn-url-save', disabled: true, onClick: save });
    const openLink = o.value ? h('a', { class: 'btn btn-sm btn-quiet btn-url-open', href: o.value, target: '_blank', rel: 'noopener noreferrer' }, NG.icon('external', { size: 'sm' }), h('span', null, 'Відкрити')) : null;
    inp.addEventListener('input', () => { err.hidden = true; saveBtn.disabled = inp.value.trim() === (o.value || ''); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
    function save() {
      const v = inp.value.trim();
      if (v && !R().isUrl(v)) { err.textContent = BAD_URL; err.hidden = false; inp.focus(); return; }
      if (o.onSave(v)) NG.ui.toast('Посилання збережено.', { type: 'success' });
    }
    return h('div', { class: 'rules-url' + (o.className ? ' ' + o.className : '') },
      o.label ? h('div', { class: 'field-label' }, o.label) : null,
      h('div', { class: 'rules-url-row' }, inp, saveBtn, openLink), err, o.note ? h('div', { class: 'field-hint rules-url-note' }, o.note) : null);
  }

  // ---------- Текст версії ----------
  /** Перегляд тексту з позначками (вигляд, як у вікні з текстом). */
  function previewBox() {
    const box = h('div', { class: 'rules-preview', hidden: true });
    return {
      el: box,
      toggle(text, btn) {
        box.hidden = !box.hidden;
        if (!box.hidden) NG.ui.mount(box, R().render(R().nick() ? String(text).split(R().NICK).join(R().nick()) : text));
        if (btn) btn.querySelector('span').textContent = box.hidden ? 'Перегляд' : 'Сховати перегляд';
      },
      update(text) { if (!box.hidden) NG.ui.mount(box, R().render(R().nick() ? String(text).split(R().NICK).join(R().nick()) : text)); }
    };
  }

  function showText(id) {
    const v = R().version(id);
    if (!v) { NG.ui.toast('Такої версії правил немає.', { type: 'error' }); return null; }
    const copyBtn = NG.ui.button({ label: 'Скопіювати текст', icon: 'copy', variant: 'primary', className: 'btn-rules-copy', onClick: doCopy });
    async function doCopy() {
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
          m.close();
          setTimeout(() => { const el = document.querySelector('.rules-set input[name="rulesNick"]'); if (el) { el.scrollIntoView({ block: 'center' }); el.focus(); } }, 200);
          return;
        }
        if (go !== 'copy') return;
      }
      try {
        if (!(await R().copy(id))) throw new Error('copy');
        copyBtn.querySelector('span').textContent = 'Скопійовано';
        setTimeout(() => { if (copyBtn.isConnected) copyBtn.querySelector('span').textContent = 'Скопіювати текст'; }, 2500);
        NG.ui.toast('Скопійовано: тепер встав текст у Google Документ (Ctrl V).', { type: 'success' });
      } catch (e) {
        NG.ui.toast('Не вдалося скопіювати — браузер не дав доступу до буфера обміну.', { type: 'error' });
      }
    }
    const m = NG.ui.modal({
      title: `Правила співпраці · версія ${R().label(id)}`, className: 'modal-rules',
      body: h('div', { class: 'rules-view', dataset: { v: id } },
        !R().nick() ? h('p', { class: 'callout rules-nick-hint' }, NG.icon('info', { size: 'sm' }), h('span', null, 'Нікнейма «Марти» ще немає: у тексті лишається [нікнейм]. Впиши його вгорі вкладки «Правила».')) : null,
        R().render(R().textOf(id))),
      footer: [NG.ui.button({ label: 'Закрити', onClick: () => m.close() }), copyBtn],
      onClose: () => { if (/[?&]v=/.test(location.hash)) history.replaceState(null, '', '#/settings/pravyla'); }
    });
    return m;
  }

  function editText(id) {
    const v = R().version(id);
    if (!v || R().locked(id)) return null;
    const ta = F().textarea({ name: 'rulesText', rows: 18, class: 'input textarea rules-area', 'aria-label': 'Текст правил' });
    ta.value = v.text;
    const fText = F().field({ label: 'Текст', control: ta, required: true, wide: true, hint: MARKS });
    const pv = previewBox();
    const pvBtn = NG.ui.button({ label: 'Перегляд', size: 'sm', className: 'btn-quiet btn-rules-preview', onClick: () => pv.toggle(ta.value, pvBtn) });
    const saveBtn = NG.ui.button({ label: 'Зберегти', variant: 'primary', className: 'btn-rules-text-save', disabled: true, onClick: save });
    ta.addEventListener('input', () => { saveBtn.disabled = ta.value.replace(/\s+$/, '') === v.text; pv.update(ta.value); });
    function save() {
      if (!ta.value.trim()) { fText.setError('Текст не може бути порожнім.'); return; }
      if (R().locked(id)) { fText.setError('Текст заблоковано: на цю версію вже погодилися клієнти (23.2). Зміни — новою версією.'); return; }
      if (R().editText(id, ta.value)) NG.ui.toast(`Текст версії ${R().label(id)} збережено.`, { type: 'success' });
      m.close();
    }
    const m = NG.ui.modal({
      title: `Текст версії ${R().label(id)}`, className: 'modal-form modal-rules-edit',
      text: 'Поки на цю версію ніхто не погодився, її текст можна правити. Щойно буде хоч одна згода — лише новою версією (23.2).',
      body: h('form', { class: 'form', novalidate: true, onSubmit: (e) => e.preventDefault() }, fText.el, h('div', { class: 'rules-pv-bar' }, pvBtn), pv.el),
      footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), saveBtn]
    });
    ta.focus();
    return m;
  }

  function newVersion() {
    const last = R().list()[0];
    if (!last) return null;
    const date = F().input({ type: 'date', name: 'rulesDate', value: R().nextDay() });
    const fDate = F().field({ label: 'Версія від', control: date, required: true });
    const ta = F().textarea({ name: 'rulesNewText', rows: 18, class: 'input textarea rules-area', 'aria-label': 'Текст нової версії' });
    ta.value = R().withDate(last.text, date.value);
    const fText = F().field({ label: 'Текст', control: ta, required: true, wide: true, hint: MARKS });
    const url = F().input({ name: 'rulesNewUrl', type: 'url', maxlength: 500, placeholder: 'https://docs.google.com/…' });
    const fUrl = F().field({ label: 'Посилання для клієнтів', control: url, wide: true, hint: 'Нова версія — нове посилання (26.5): новий Google Документ із цим текстом. Можна додати пізніше.' });
    const pv = previewBox();
    const pvBtn = NG.ui.button({ label: 'Перегляд', size: 'sm', className: 'btn-quiet btn-rules-preview', onClick: () => pv.toggle(ta.value, pvBtn) });
    date.addEventListener('change', () => {
      if (/^\d{4}-\d\d-\d\d$/.test(date.value) && R().VERSION_RE.test(ta.value)) { ta.value = R().withDate(ta.value, date.value); pv.update(ta.value); }
    });
    ta.addEventListener('input', () => pv.update(ta.value));
    async function save() {
      const day = date.value;
      const bad = R().checkDate(day);
      if (bad) { fDate.setError(bad); return; }
      if (!ta.value.trim()) { fText.setError('Текст не може бути порожнім.'); return; }
      if (R().sameText(ta.value, last.text)) { fText.setError(`Текст не відрізняється від версії від ${U.dateShort(last.date)} — нову версію не створюю.`); return; }
      const u = url.value.trim();
      if (u && !R().isUrl(u)) { fUrl.setError(BAD_URL); return; }
      const when = day === U.today() ? 'від сьогодні' : 'з ' + U.dateShort(day);
      const ok = await NG.ui.confirm({
        title: 'Нова версія правил',
        text: `Зберегти версію від ${U.dateShort(day)}? Вона діятиме для нових замовлень ${when}; у поточних лишається та версія, на яку клієнт погодився (23.2).`,
        confirmText: 'Зберегти', cancelText: 'Не зараз'
      });
      if (!ok) return;
      R().add({ date: day, text: ta.value, url: u });
      m.close();
      NG.ui.toast(`Версію правил від ${U.dateShort(day)} збережено.`, { type: 'success' });
    }
    const m = NG.ui.modal({
      title: 'Нова версія правил', className: 'modal-form modal-rules-edit modal-rules-new',
      text: `Копія останньої версії (від ${U.dateShort(last.date)}). Зміни текст і збережи — CRM зберігає всі версії (23.2).`,
      body: h('form', { class: 'form', novalidate: true, onSubmit: (e) => e.preventDefault() },
        h('div', { class: 'form-grid' }, fDate.el), fText.el, h('div', { class: 'rules-pv-bar' }, pvBtn), pv.el, fUrl.el),
      footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), NG.ui.button({ label: 'Зберегти', variant: 'primary', className: 'btn-rules-new-save', onClick: save })]
    });
    date.focus();
    return m;
  }

  async function removeVersion(id) {
    if (!R().canRemove(id)) return;
    const ok = await NG.ui.confirm({ title: 'Видалити версію?', text: `Видалити версію ${R().label(id)}? На неї ніхто не погодився. Скасувати це не вийде.`, confirmText: 'Видалити', danger: true });
    if (!ok) return;
    const lbl = R().label(id);
    if (R().remove(id)) NG.ui.toast(`Версію ${lbl} видалено.`);
  }

  // ---------- Рядки вкладки ----------
  function nickRow() {
    const cur = R().nick();
    const inp = F().input({ name: 'rulesNick', value: cur, maxlength: 64, placeholder: '@…', 'aria-label': 'Telegram-нікнейм «Марти»' });
    const saveBtn = NG.ui.button({ label: 'Зберегти', size: 'sm', className: 'btn-nick-save', disabled: true, onClick: save });
    inp.addEventListener('input', () => { saveBtn.disabled = inp.value.trim() === cur; });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
    function save() { if (R().setNick(inp.value)) NG.ui.toast('Нікнейм збережено.', { type: 'success' }); }
    return row('Telegram-нікнейм «Марти»', 'Підставляється в текст правил замість [нікнейм] (23.4).',
      h('div', { class: 'rules-url' }, h('div', { class: 'rules-url-row' }, inp, saveBtn),
        !cur ? h('div', { class: 'field-hint rules-nick-empty' }, 'Нікнейма ще немає: у тексті правил лишається [нікнейм].') : null), 'nick');
  }

  function versionCard(v) {
    const st = R().state(v.id);
    const n = R().agreed(v.id);
    const tag = st === 'current' ? h('span', { class: 'tag tag-plain rules-state is-current' }, 'діє для нових замовлень')
      : st === 'future' ? h('span', { class: 'tag tag-plain rules-state is-future' }, 'діятиме з ' + U.dateShort(v.date))
        : h('span', { class: 'tag tag-plain rules-state is-previous' }, 'попередня');
    return h('div', { class: 'rules-ver', role: 'listitem', dataset: { v: v.id, state: st } },
      h('div', { class: 'rules-ver-head' }, h('strong', { class: 'rules-ver-title' }, 'Версія від ' + U.dateShort(v.date)), tag),
      h('div', { class: 'rules-ver-agreed muted' }, n ? `Погодилися в ${n} ${U.plural(n, ['замовленні', 'замовленнях', 'замовленнях'])}` : 'Ще ніхто не погодився'),
      urlField({
        name: 'rulesUrl-' + v.id, label: 'Посилання для клієнтів', value: v.url || '', className: 'rules-ver-url', data: { v: v.id },
        note: st === 'current' && !v.url ? 'Посилання ще немає: у шаблоні 3 лишиться [посилання].' : null,
        onSave: (x) => R().setUrl(v.id, x)
      }),
      h('div', { class: 'rules-ver-actions' },
        NG.ui.button({ label: 'Показати текст', icon: 'book', size: 'sm', className: 'btn-rules-show', onClick: () => showText(v.id) }),
        !R().locked(v.id) ? NG.ui.button({ label: 'Редагувати текст', icon: 'pencil', size: 'sm', className: 'btn-quiet btn-rules-edit', onClick: () => editText(v.id) }) : null,
        R().canRemove(v.id) ? NG.ui.button({ label: 'Видалити версію', icon: 'trash', size: 'sm', className: 'btn-quiet btn-rules-remove', onClick: () => removeVersion(v.id) }) : null),
      R().locked(v.id) ? h('div', { class: 'field-hint rules-locked' }, 'Текст заблоковано: на цю версію вже погодилися клієнти (23.2). Зміни — новою версією.') : null);
  }

  function historyList() {
    const d = R().doc();
    const list = ((d && d.history) || []).slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
    if (!list.length) return h('p', { class: 'muted' }, 'Змін ще не було.');
    const q = (s) => (s ? `«${s}»` : 'немає');
    const ver = (e) => 'від ' + U.dateShort(e.date || e.ver);
    return h('ol', { class: 'price-history rules-history' }, list.map((e) => {
      let what;
      if (e.type === 'nick') what = `Нікнейм «Марти»: ${q(e.from)} → ${q(e.to)}`;
      else if (e.type === 'price-url') what = `Посилання на прайс: ${q(e.from)} → ${q(e.to)}`;
      else if (e.type === 'url') what = `Посилання версії ${ver(e)}: ${q(e.from)} → ${q(e.to)}`;
      else if (e.type === 'version-add') what = `Створено версію ${ver(e)}` + (e.from ? ` (з версії від ${U.dateShort(e.from)})` : '');
      else if (e.type === 'version-text') what = `Змінено текст версії ${ver(e)}`;
      else if (e.type === 'version-delete') what = `Видалено версію ${ver(e)}`;
      else if (e.type === 'create') what = 'Правила: стартовий вміст завантажено' + (d.loaded && d.loaded.file ? ` (файл «${d.loaded.file}»)` : '') + '.';
      else if (e.type === 'load') what = 'Правила: доповнено зі стартового вмісту' + (e.file ? ` (файл «${e.file}»)` : '') + '.';
      else if (e.type === 'restore') what = 'Правила: відновлено з копії' + (e.fromAt ? ` від ${U.dateTimeShort(e.fromAt)}` : '') + '.';
      else what = 'Зміна';
      return h('li', { class: 'price-history-item', dataset: { type: e.type } },
        h('div', { class: 'price-history-when muted' }, [U.dateTimeShort(e.at), name(e.by)].filter(Boolean).join(' · ')), h('div', null, what));
    }));
  }

  // ---------- Вкладка ----------
  function render(route) {
    const box = h('div', { class: 'set-list rules-set' });
    let shown = false;
    function content() {
      if (!NG.store.loaded(R().COL) || (!NG.store.synced(R().COL) && !R().ready())) {
        return h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую…'));
      }
      if (!R().ready()) return [emptyState()];
      const all = R().list();
      return [
        nickRow(),
        row('Посилання на прайс для клієнтів', 'Google Документ на бізнес-диску з доступом «переглядати може кожен, хто має посилання» (26.5). Це посилання піде в шаблон 2.',
          urlField({ name: 'rulesPriceUrl', value: R().priceUrl(), label: null, onSave: (x) => R().setPriceUrl(x) }), 'price-url'),
        row('Версії правил', 'CRM зберігає всі версії. Нова версія діє для нових замовлень, а для поточних — та, на яку клієнт погодився (23.2).',
          h('div', { class: 'rules-versions' },
            h('div', { class: 'rules-top' }, NG.ui.button({ label: 'Нова версія', icon: 'plus', variant: 'primary', size: 'sm', className: 'btn-rules-new', onClick: newVersion })),
            h('div', { class: 'rules-ver-list', role: 'list' }, all.map(versionCard))), 'versions'),
        row('Історія змін', 'Нікнейм, посилання і версії — від найновішої.', historyList(), 'history')
      ];
    }
    function draw() {
      const act = box.contains(document.activeElement) && document.activeElement.name ? document.activeElement.name : null;
      const typed = {};
      box.querySelectorAll('input[name]').forEach((el) => { if (el.value !== el.defaultValue) typed[el.name] = el.value; });
      NG.ui.mount(box, content());
      // Те, що вже почали вводити, не губимо, коли партнер щось змінив
      Object.keys(typed).forEach((k) => { const el = box.querySelector(`input[name="${k}"]`); if (el) { el.value = typed[k]; el.dispatchEvent(new Event('input')); } });
      if (act) { const el = box.querySelector(`[name="${act}"]`); if (el) el.focus(); }
      const want = route && route.params && route.params.v;
      if (want && !shown && R().ready()) { shown = true; showText(want); }
    }
    draw();
    const off = NG.store.on(R().COL, draw);
    const offO = NG.store.on('orders', draw);
    box._destroy = () => { off(); offO(); };
    return box;
  }

  NG.rulesSettings = { render, showText, newVersion, editText };
})(window.NG);
