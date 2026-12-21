/* ==========================================================================
   js/pages/analytics-money.js — «Аналітика» → «Гроші» (#/analytics/hroshi;
   ТЗ 18.2; Е5-43; завдання кроку 5 етапу 5, розділ 8):
   • «Дохід кожного з вас» — частки з замовлень (у день поділу), з каси й
     премії (за місяцем, який закрито); для семестру й року — «По місяцях» (8.1);
   • «Каса, резерв і чорний день» — за закриттями місяців періоду: прийшло,
     витрати, премії, скільки взяли, чорний день, резерв; ще не закрите; стан
     на кінець періоду, для поточного — зараз (8.2).
   Етап 5, крок 5 (новий файл).
   Оновлено: 21.12.2026 · Етап 5, крок 5
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const A = () => NG.analytics;
  const N = () => NG.an;
  const CURS = ['UAH', 'USD'];
  const has = (v) => Math.round(Number(v) * 100) !== 0;
  /** Сума зі знаком мінус як у «Фінансах»: «−300 грн». */
  const mm = (v, c) => (v < 0 ? '−' + U.money(-v, c) : U.money(v, c));
  /** «3 400 грн і $50» (нуль — «0 грн»). */
  const two = (s) => CURS.filter((c) => has(s[c])).map((c) => mm(s[c], c)).join(' і ') || U.money(0, 'UAH');

  // ---------- Дохід кожного з вас (8.1) ----------
  function people(R, ctx) {
    const P = R.people;
    const cells = (x) => [N().money(x.marko.UAH, 'UAH'), N().money(x.marko.USD, 'USD'), N().money(x.nazik.UAH, 'UAH'), N().money(x.nazik.USD, 'USD')];
    const head = ['', 'Марко, грн', 'Марко, $', 'Назік, грн', 'Назік, $'];
    const rows = [
      { label: 'Частки з замовлень', data: { k: 'split' }, cells: cells(P.split) },
      { label: 'З каси (закриття місяців)', data: { k: 'kasa' }, cells: cells(P.kasa) },
      { label: 'Премії', data: { k: 'prem' }, cells: cells(P.prem) },
      { label: 'Разом', cls: 'is-total', data: { k: 'total' }, cells: cells(P.total) }
    ];
    const months = ctx.p.kind !== 'm' ? h('details', { class: 'an-by-month' },
      h('summary', null, `По місяцях (${P.months.length})`),
      N().table(['Місяць', 'Марко, грн', 'Марко, $', 'Назік, грн', 'Назік, $'], P.months.map((x) => ({ label: A().monthName(x.month), data: { month: x.month }, cells: cells(x) })), { cls: 'an-people-months' })) : null;
    return N().section('Дохід кожного з вас', 'зароблене за період', h('div', null,
      N().table(head, rows, { cls: 'an-people' }),
      months,
      h('p', { class: 'muted an-note' }, 'Частка з замовлення рахується в день, коли замовлення (чи його частину) оплачено повністю й поділено; з каси й премії — за місяцем, який закрито. Це зароблене, а не «на руках»: що ще не передано — ',
        h('a', { href: '#/finance', class: 'an-fin-link' }, '«Фінанси» → «Готівка»'), '.')), { key: 'people' });
  }

  // ---------- Каса, резерв і чорний день (8.2) ----------
  function kasa(R) {
    const K = R.kasa;
    if (!K.ready) return N().section('Каса, резерв і чорний день', 'за закриттями місяців', N().note('Каса з\'явиться після стартового вмісту (Налаштування → Копії).', 'an-none'), { key: 'kasa' });
    const r = K.rows;
    const cells = (s) => [N().money(s.UAH, 'UAH'), N().money(s.USD, 'USD')];
    const rows = [
      { label: 'Прийшло в касу', data: { k: 'income' }, cells: cells(r.income) },
      { label: 'Витрати каси', data: { k: 'expense' }, cells: cells(r.expense) }
    ];
    if (has(r.premium.UAH)) rows.push({ label: 'Премії вам двом', data: { k: 'premium' }, cells: [N().money(r.premium.UAH, 'UAH'), '-'] });
    rows.push({ label: 'Взяв Марко', data: { k: 'marko' }, cells: cells(r.marko) }, { label: 'Взяв Назік', data: { k: 'nazik' }, cells: cells(r.nazik) });
    rows.push({ label: 'У чорний день', data: { k: 'toBD' }, cells: cells(r.toBD) });
    if (has(r.fromBD.UAH) || has(r.fromBD.USD)) rows.push({ label: 'З чорного дня', data: { k: 'fromBD' }, cells: cells(r.fromBD) });
    rows.push({ label: 'У резерв', data: { k: 'reserve' }, cells: [N().signed(r.reserve.UAH, 'UAH'), N().signed(r.reserve.USD, 'USD')] });
    const lines = [];
    if (K.moved) {
      lines.push(N().note(`Закрито місяців: ${K.closed} з ${K.months}. Розподіл: звичайний — ${K.modes.normal}, економний — ${K.modes.economy}.`, 'an-kasa-closed'));
      if (K.pend) {
        const parts = [];
        if (CURS.some((c) => has(K.pend.in[c]))) parts.push('прийшло ' + two(K.pend.in));
        if (CURS.some((c) => has(K.pend.out[c]))) parts.push('витрати ' + two(K.pend.out));
        lines.push(N().note(`Ще не закрито: ${K.pend.months.map((m) => NG.kasa.monthWord(m)).join(', ')} — ${parts.join(', ')}. Це піде в розподіл під час закриття.`, 'an-kasa-pend'));
      }
    }
    const state = K.now
      ? `Зараз: каса ${two(K.now.kasa)} · резерв ${two(K.now.reserve)} (ліміт ${U.money(K.now.limit, 'UAH')}) · чорний день ${two(K.now.blackDay)}.`
      : `На кінець періоду: резерв ${two(K.end.reserve)} · чорний день ${two(K.end.blackDay)}.`;
    return N().section('Каса, резерв і чорний день', 'за закриттями місяців', h('div', null,
      K.moved ? N().table(['', 'грн', '$'], rows, { cls: 'an-kasa', wrap: 'an-narrow' }) : N().note('За цей період у касі руху не було.', 'an-none'),
      lines,
      h('p', { class: 'an-kasa-state' }, state),
      h('p', { class: 'an-link-row' }, h('a', { class: 'link-btn an-kasa-link', href: '#/finance/kasa' }, 'Закриті місяці й рух каси — «Фінанси» → «Каса» →'))), { key: 'kasa' });
  }

  function render(R, ctx) {
    return h('div', { class: 'an-tab' }, people(R, ctx), kasa(R));
  }

  NG.anMoney = { render };
})(window.NG);
