/* ==========================================================================
   js/pages/settings-reminders.js — Налаштування → «Нагадування» (ТЗ 7.2, 25):
   щорічні нагадування й їхні дати. Дати спільні для обох (документ
   settings/reminders); зміна записується в історію документа (хто, що, коли).
   Дата — день і місяць (рік не потрібен: нагадування щорічні); у лютому —
   не пізніше 28 числа. Перехід на наступний курс — лише в серпні чи вересні
   (рішення Е2-12), і CRM переводить курси саме в цей день.
   Що робить кожне нагадування — js/calendar/reminders.js.
   Оновлено: 05.12.2026 · Етап 2, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const R = () => NG.reminders;

  function row(r, onSaved) {
    const cur = R().md(r.id);
    const day = h('select', { class: 'input select select-day', name: 'remDay-' + r.id, 'aria-label': 'День: ' + r.title },
      Array.from({ length: 31 }, (_, i) => h('option', { value: NG.utils.pad(i + 1) }, String(i + 1))));
    const month = h('select', { class: 'input select select-month', name: 'remMonth-' + r.id, 'aria-label': 'Місяць: ' + r.title },
      R().MONTHS.map((m, i) => h('option', { value: NG.utils.pad(i + 1), disabled: r.months && !r.months.includes(NG.utils.pad(i + 1)) }, m)));
    day.value = cur.slice(3);
    month.value = cur.slice(0, 2);
    const err = h('div', { class: 'rem-error', role: 'alert', hidden: true });
    async function save() {
      const v = `${month.value}-${day.value}`;
      const ok = R().check(r.id, v);
      if (!ok.ok) { err.textContent = ok.error; err.hidden = false; return; }
      err.hidden = true;
      const res = await R().setDate(r.id, v);
      if (res.error) { err.textContent = res.error; err.hidden = false; return; }
      if (!res.same) NG.ui.toast(`Дату змінено: ${R().mdLabel(v)}.`);
      onSaved();
    }
    day.addEventListener('change', save);
    month.addEventListener('change', save);
    const desc = [h('span', null, r.short || r.text),
      h('span', { class: 'rem-kind' }, r.kind === 'auto' ? [NG.icon('refresh', { size: 'sm' }), 'Без задачі: CRM робить це сама, коли хтось відкриває CRM цього дня чи пізніше.']
        : [NG.icon('repeat', { size: 'sm' }), 'Цього дня CRM ставить спільну задачу обом і надсилає сповіщення.'])];
    return h('div', { class: 'set-row rem-row', dataset: { rem: r.id } },
      h('div', { class: 'set-text' }, h('div', { class: 'set-title' }, r.title), h('div', { class: 'set-desc rem-desc' }, desc)),
      h('div', { class: 'set-control' },
        h('div', { class: 'rem-date' }, day, month),
        R().isDefault(r.id) ? null : h('div', { class: 'rem-default' }, 'За замовчуванням — ' + R().mdLabel(r.md) + '.'),
        err));
  }

  function render() {
    const box = h('div', { class: 'set-list rem-list' });
    /** force — після власної зміни (курсор лишається в тому самому полі). */
    function draw(force) {
      if (!NG.store.loaded('settings')) {
        NG.ui.mount(box, h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую…')));
        return;
      }
      const act = box.contains(document.activeElement) && document.activeElement.tagName === 'SELECT' ? document.activeElement.name : null;
      if (act && force !== true) return; // поки людина обирає дату — не перемальовуємо
      NG.ui.mount(box,
        h('p', { class: 'rem-intro' }, 'Щорічні нагадування CRM сама ставить у календар. Дати спільні для вас обох; змінена дата діє з найближчого разу.'),
        R().LIST.map((r) => row(r, () => draw(true))));
      if (act) { const el = box.querySelector(`[name="${act}"]`); if (el) el.focus(); }
    }
    draw();
    const off = NG.store.on('settings', () => draw());
    box._destroy = off;
    return box;
  }

  NG.remindersPage = { render };
})(window.NG);
