/* ==========================================================================
   js/pages/settings-price.js — Налаштування → «Прайс» (ТЗ 25.1, 12.1; план
   етапу 3, крок 1): ціни пакетів курсових і дипломів, add-ons (і базова ціна
   презентації, 12.5а), наукових робіт і презентацій до них — з історією змін.
   Нова ціна діє для замовлень із датою запису від дня зміни; замовлення з
   ранішою датою запису лишаються за старими цінами (12.1). Прайс спільний
   для обох; кожна зміна — в історії (хто, що, коли, з якої дати).
   Поки стартового вмісту немає — кнопка «Завантажити стартовий вміст».
   Розрахунки — js/price/model.js, таблиці перегляду — js/pages/price.js.
   Етап 3, крок 1 (новий файл).
   Етап 5, крок 2а: рядок «Гугл-опитувальник під ключ» — ціна послуги в гривнях
   (поле survey); зберігається разом з іншими цінами («Змінити ціни?», діє від
   сьогодні); якщо ціни ще не було — у підтвердженні «—».
   Оновлено: 17.12.2026 · Етап 5, крок 2а
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const P = () => NG.price;
  const W = () => NG.work;

  function row(title, desc, control, key) {
    return h('div', { class: 'set-row', dataset: key ? { block: key } : null },
      h('div', { class: 'set-text' }, h('div', { class: 'set-title' }, title), desc ? h('div', { class: 'set-desc' }, desc) : null),
      h('div', { class: 'set-control' }, control));
  }

  function render() {
    const box = h('div', { class: 'set-list price-set' });
    const draft = new Map(); // поле → введений текст (лише змінені)
    let saving = false;

    const cur = () => P().current();
    const fmt = (v) => (v == null ? '' : String(v).replace('.', ','));
    /** Поле ціни: показує збережене або введене; змінене й неправильне — підсвічені. */
    function money(f, label) {
      const base = cur();
      const saved = P().get(base, f);
      const val = draft.has(f) ? draft.get(f) : fmt(saved);
      const parsed = P().parseMoney(val);
      const changed = draft.has(f) && parsed !== saved;
      const bad = draft.has(f) && parsed == null;
      const inp = h('input', {
        class: 'input input-price' + (changed ? ' is-changed' : '') + (bad ? ' is-invalid' : ''), type: 'text', inputmode: 'decimal', autocomplete: 'off',
        name: 'p-' + f, value: val, 'aria-label': label, 'aria-invalid': bad ? 'true' : 'false', dataset: { f }
      });
      inp.addEventListener('input', () => {
        if (inp.value === fmt(saved)) draft.delete(f); else draft.set(f, inp.value);
        const p = P().parseMoney(inp.value);
        inp.classList.toggle('is-changed', draft.has(f) && p !== saved);
        inp.classList.toggle('is-invalid', draft.has(f) && p == null);
        inp.setAttribute('aria-invalid', draft.has(f) && p == null ? 'true' : 'false');
        bar();
      });
      return inp;
    }

    // Рядок збереження
    const barEl = h('div', { class: 'price-save', hidden: true, role: 'region', 'aria-label': 'Зберегти нові ціни' });
    function pending() {
      const base = cur();
      const out = [];
      let bad = 0;
      draft.forEach((text, f) => {
        const to = P().parseMoney(text);
        if (to == null) { bad++; return; }
        if (to !== P().get(base, f)) out.push({ f, to, was: P().get(base, f) });
      });
      return { list: out, bad };
    }
    function bar() {
      const p = pending();
      barEl.hidden = !draft.size;
      if (!draft.size) { barEl.replaceChildren(); return; }
      NG.ui.mount(barEl,
        h('div', { class: 'price-save-text' },
          p.bad ? h('strong', { class: 'text-hot' }, 'Ціна — число більше нуля, до двох знаків після коми. ') : null,
          `Нові ціни діятимуть для замовлень із датою запису від сьогодні (${U.dateShort(U.today())}); старі замовлення лишаться за старими цінами.`),
        h('div', { class: 'price-save-actions' },
          NG.ui.button({ label: 'Скасувати зміни', size: 'sm', className: 'btn-price-reset', onClick: () => { draft.clear(); draw(true); } }),
          NG.ui.button({ label: 'Зберегти', variant: 'primary', size: 'sm', className: 'btn-price-save', disabled: !!p.bad || !p.list.length || saving, onClick: save })));
    }

    async function save() {
      const p = pending();
      if (p.bad || !p.list.length || saving) return;
      const day = U.today();
      const ok = await NG.ui.confirm({
        title: 'Змінити ціни?',
        text: `Нові ціни діятимуть для замовлень із датою запису від ${U.dateShort(day)}. Замовлення з ранішою датою запису лишаться за старими цінами.`,
        body: h('ul', { class: 'price-confirm' }, p.list.map((x) => h('li', { dataset: { f: x.f } },
          `${P().field(x.f).label}: ${x.was == null ? '—' : U.money(x.was, P().field(x.f).cur)} → ${U.money(x.to, P().field(x.f).cur)}`))),
        confirmText: 'Змінити ціни', cancelText: 'Не зараз'
      });
      if (!ok) return;
      saving = true;
      const count = P().setPrices(p.list.map((x) => ({ f: x.f, to: x.to })));
      draft.clear();
      saving = false;
      draw(true);
      if (count) NG.ui.toast(`Змінено ${count} ${U.plural(count, ['ціну', 'ціни', 'цін'])}: діють для замовлень із датою запису від ${U.dateShort(day)}.`, { type: 'success', duration: 6000 });
    }

    function grid(items) {
      return h('div', { class: 'price-fields' }, items.map((x) => h('label', { class: 'price-field' }, h('span', { class: 'price-field-label' }, x.label), x.input)));
    }

    function content() {
      if (!P().ready() || (!NG.store.synced(P().COL) && !P().has('price'))) {
        return h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую…'));
      }
      if (!P().has('price')) return [NG.priceUi.emptyState()];
      const courses = h('div', { class: 'ptable-wrap' }, h('table', { class: 'ptable ptable-edit' },
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Рівень'), W().PACKAGES.map((p) => h('th', { scope: 'col', class: 'num' }, p.label)))),
        h('tbody', null, W().LEVELS.map((l) => h('tr', { dataset: { level: l.id } }, h('th', { scope: 'row' }, l.label),
          W().PACKAGES.map((p) => h('td', { class: 'num' }, money(`course.${l.id}.${p.id}`, `${U.cap(l.label)} ${p.label}, USD`))))))));
      const addons = grid(P().ADDONS.map((a) => ({ label: a.id === 'presentation' ? 'Презентація — базова ціна' : a.short, input: money('addons.' + a.id, a.short + ', USD') })));
      const sci = grid(P().URGENCY.map((u) => ({ label: U.cap(u.label), input: money('science.' + u.id, `Наукова, ${u.label}, грн`) })));
      const pres = grid(P().URGENCY.map((u) => ({ label: U.cap(u.label), input: money('sciencePresentation.' + u.id, `Презентація до наукової, ${u.label}, грн`) })));
      const survey = grid([{ label: 'Гугл-опитувальник під ключ', input: money('survey', 'Гугл-опитувальник під ключ, грн') }]);
      return [
        h('p', { class: 'rem-intro' }, 'Прайс спільний для вас обох. Нова ціна діє для замовлень із датою запису від дня зміни; старі замовлення лишаються за старими цінами, а в історії видно, хто, що й коли змінив.'),
        row('Курсові й дипломи', 'Ціни пакетів, USD. Націнки за запис і строк CRM додає до них сама.', courses, 'courses'),
        row('Add-ons', 'USD, без націнок. Презентація до курсової чи диплома дорожчає разом із роботою від цієї базової ціни.', addons, 'addons'),
        row('Наукові роботи', 'Ціна за терміновістю, грн.', sci, 'science'),
        row('Презентації до наукових', 'Ціна за терміновістю, грн.', pres, 'sciencePresentation'),
        row('Гугл-опитувальник під ключ', 'Окрема послуга, грн. Знижки, купони, бонуси, рейтинг і націнки на неї не діють.', survey, 'survey'),
        barEl,
        row('Історія змін', 'Усі зміни цін — від найновішої.', NG.priceUi.historyList(), 'history')
      ];
    }

    /** force — після власних дій; інакше, поки є незбережені зміни, не перемальовуємо. */
    function draw(force) {
      if (draft.size && force !== true) return;
      const act = box.contains(document.activeElement) && document.activeElement.name ? document.activeElement.name : null;
      NG.ui.mount(box, content());
      bar();
      if (act) { const el = box.querySelector(`[name="${act}"]`); if (el) el.focus(); }
    }
    draw(true);
    const off = NG.store.on(P().COL, () => draw());
    box._destroy = off;
    return box;
  }

  NG.priceSettings = { render };
})(window.NG);
