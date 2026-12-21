/* ==========================================================================
   js/pages/analytics-clients.js — «Аналітика» → «Клієнти» (#/analytics/kliienty;
   ТЗ 18.2; Е5-26, Е5-42; завдання кроку 5 етапу 5, розділ 7):
   • «Звідки клієнти» — кругова діаграма за «Записано» і таблиця: привів Марко,
     привів Назік, за рекомендацією, прийшов сам, повторні, гугл-опитувальники
     (перша робота — за тим, хто привів; наступні після оплаченої — повторні,
     як у поділі) (7.1);
   • «Повторні клієнти» — частка серед тих, хто записався в періоді (7.2);
   • «Запити, що не відбулись» — від усіх запитів, причини, пояснення «інше»
     і посилання на список у «Замовленнях» (7.3).
   Етап 5, крок 5 (новий файл).
   Оновлено: 21.12.2026 · Етап 5, крок 5
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const N = () => NG.an;

  // ---------- Звідки клієнти (7.1) ----------
  function sources(R) {
    const list = R.sources.filter((s) => s.id !== 'none' || s.rec || s.paid || s.inc.USD || s.inc.UAH);
    const cells = (r) => [N().count(r.rec), N().count(r.clients), N().count(r.paid), N().money(r.inc.USD, 'USD'), N().money(r.inc.UAH, 'UAH')];
    const rows = list.map((s) => ({ label: s.label, data: { src: s.id }, cells: cells(s) }));
    rows.push({ label: 'Разом', cls: 'is-total', data: { k: 'total' }, cells: cells(R.srcTotal) });
    const colors = N().colorsFor(list.map((s) => s.id), true);
    const chart = N().pie(list.map((s) => ({ id: s.id, label: s.label, value: s.rec, text: String(s.rec), color: colors[s.id] })),
      { big: String(R.srcTotal.rec), small: 'записано робіт' }, { key: 'sources' });
    return N().section('Звідки клієнти', 'за першою роботою', h('div', null,
      chart,
      N().table(['Звідки', 'Записано', 'Клієнтів', 'Оплачено', 'Дохід, $', 'Дохід, грн'], rows, { cls: 'an-sources' }),
      N().note('Перша робота клієнта — за тим, хто його привів; кожна наступна після оплаченої — «повторні» (як у поділі доходу). Гугл-опитувальник повторним не рахується.')), { key: 'sources' });
  }

  // ---------- Повторні клієнти (7.2) ----------
  function repeat(R) {
    const r = R.repeat;
    const body = !r.clients ? N().note('За цей період ніхто не записався.', 'an-none')
      : h('div', { class: 'an-repeat' },
        h('div', { class: 'an-progress', role: 'img', 'aria-label': `Повторні клієнти: ${r.pctClients}%` }, h('span', { style: { width: r.pctClients + '%' } })),
        h('p', { class: 'an-repeat-line', dataset: { k: 'clients' } }, `${r.repClients} з ${r.clients} клієнтів, які записалися в цьому періоді, — повторні: ${r.pctClients}%.`),
        h('p', { class: 'an-repeat-line muted', dataset: { k: 'works' } }, `Повторних робіт: ${r.repWorks} з ${r.works} — ${r.pctWorks}%.`));
    return N().section('Повторні клієнти', 'частка', body, { key: 'repeat' });
  }

  // ---------- Запити, що не відбулись (7.3) ----------
  function requests(R) {
    const q = R.req;
    const link = h('a', { class: 'link-btn an-failed-link', href: '#/orders?tab=failed' }, 'Список запитів, що не відбулись →');
    if (!q.all) return N().section('Запити, що не відбулись', 'від усіх запитів', N().note('За цей період запитів не було.', 'an-none'), { key: 'requests' });
    const rows = q.reasons.filter((x) => x.id !== 'none' || x.n).map((x) => ({ label: x.label, data: { reason: x.id }, cells: [N().count(x.n), x.n ? x.pct + '%' : '-'] }));
    return N().section('Запити, що не відбулись', 'від усіх запитів', h('div', null,
      h('p', { class: 'an-req-line' }, `Запитів за період: ${q.all}. Не відбулось: ${q.failed} — ${q.pct}%.`),
      N().table(['Причина', 'Скільки', 'Частка'], rows, { cls: 'an-reasons', wrap: 'an-narrow' }),
      q.notes.length ? N().note('Інше: ' + q.notes.map((x) => `«${x}»`).join(', ') + '.', 'an-req-notes') : null,
      h('p', { class: 'an-link-row' }, link)), { key: 'requests' });
  }

  function render(R) {
    return h('div', { class: 'an-tab' }, sources(R), repeat(R), requests(R));
  }

  NG.anClients = { render };
})(window.NG);
