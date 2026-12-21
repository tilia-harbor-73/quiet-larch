/* ==========================================================================
   js/pages/analytics-report.js — «Аналітика» → «Звіт» (#/analytics/zvit; ТЗ 17.3;
   Е3-33, Е5-8, Е5-43; завдання кроку 5 етапу 5, розділ 9.1). Переїхав сюди з
   «Фінанси» → «Звіт» (js/pages/finance-expenses.js) — ті самі чотири секції
   з лінією між ними, тепер за обраний період:
   • «Чистий прибуток» — дохід (оплати клієнтів мінус повернення) мінус
     витрати, крім особистих; грн і $ окремо й разом у гривнях за курсом НБУ
     на останній день періоду (для поточного — на сьогодні); премії, взяті
     закриттями місяців періоду, — окремим рядком, прибуток не зменшують (Е5-43 — А);
   • «Витрати по категоріях» — таблиця і кругова діаграма п'яти категорій без
     особистих в обраній валюті (перемикач «грн / $» — той самий, що на графіках);
   • «Витрати по кожному з вас» — хто заплатив;
   • «Баланс розрахунків» — на кінець періоду (для поточного — на сьогодні).
   Порожні клітинки — дефіс «-» (завдання 2.4). Праворуч від рядка періоду —
   «Список витрат (N) →» (місяць) або «Список витрат — «Фінанси» → «Витрати» →».
   Етап 5, крок 5 (новий файл; секції — з finance-expenses.js).
   Оновлено: 21.12.2026 · Етап 5, крок 5
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const A = () => NG.analytics;
  const N = () => NG.an;
  const X = () => NG.expenses;
  const WL = () => NG.wallets;
  const CURS = ['UAH', 'USD'];
  const has = (v) => Math.round(Number(v) * 100) !== 0;
  const mm = (v, cur) => (v < 0 ? '−' + U.money(-v, cur) : U.money(v, cur));
  const pm = (v, cur) => (v > 0 ? '+' + U.money(v, cur) : mm(v, cur));
  const both = (s) => CURS.filter((c) => has(s[c])).map((c) => U.money(s[c], c)).join(' · ') || '0';
  const who = (p) => (p === 'kasa' ? 'каса' : (NG.dict.people[p] || {}).name || '');
  const rates = {}; // день → { rate } | { error } | { loading }

  function section(title, body, opts) {
    const o = opts || {};
    return h('section', { class: 'fsec' + (o.className ? ' ' + o.className : '') },
      h('h2', { class: 'fsec-title' }, title, o.note ? h('span', { class: 'csec-note' }, o.note) : null, o.action || null), body);
  }
  function table(head, rows, foot, cls) {
    const cell = (s, c) => h('td', { class: 'num mono' }, has(s[c]) ? U.money(s[c], c) : '-');
    return h('table', { class: 'exp-table' + (cls ? ' ' + cls : '') },
      h('thead', null, h('tr', null, head.map((x, i) => h('th', { scope: 'col', class: i ? 'num' : '' }, x)))),
      h('tbody', null, rows.map((r) => h('tr', { class: r.cls || '', dataset: r.data || {} }, h('th', { scope: 'row' }, r.label), CURS.map((c) => cell(r.s, c))))),
      foot ? h('tfoot', null, foot.map((r) => h('tr', { class: r.cls || '', dataset: r.data || {} }, h('th', { scope: 'row' }, r.label), CURS.map((c) => cell(r.s, c))))) : null);
  }

  // ---------- Чистий прибуток (17.3, Е3-33, Е5-43) ----------
  function profitCard(pr, premiums, draw) {
    const day = pr.day;
    if (!rates[day]) {
      rates[day] = { loading: true };
      NG.rates.get(day).then((v) => { rates[day] = { rate: v }; draw(); }).catch((e) => { rates[day] = { error: e.message }; draw(); });
    }
    const x = rates[day] || {};
    const uah = x.rate ? pr.inUah(x.rate) : null;
    return h('article', { class: 'profit-card' },
      h('div', { class: 'profit-nets' }, CURS.map((c) => h('div', { class: 'profit-net mono' + (pr.net[c] < 0 ? ' is-neg' : ''), dataset: { cur: c } }, pm(pr.net[c], c)))),
      h('div', { class: 'profit-uah', dataset: { k: 'uah' } }, uah != null
        ? [h('span', { class: 'muted' }, 'Разом у гривнях: '), h('strong', { class: 'mono' }, pm(uah, 'UAH')), h('span', { class: 'muted' }, ` (курс НБУ на ${U.dateShort(day)} — ${NG.rates.text(x.rate)})`)]
        : h('span', { class: 'muted' }, x.error ? 'Разом у гривнях — не пораховано: ' + x.error.replace(' Впиши курс вручну.', '') : 'Разом у гривнях — отримую курс НБУ…')),
      table(['', 'грн', '$'], [
        { label: 'Дохід: оплати клієнтів мінус повернення', s: pr.income.net, data: { k: 'income' } },
        { label: 'Витрати, крім особистих', s: pr.spent, data: { k: 'spent' } }
      ], null, 'profit-table'),
      has(premiums) ? h('p', { class: 'muted profit-prem' }, `Премії вам двом за цей період: ${U.money(premiums, 'UAH')} — це не витрата бізнесу, прибуток вони не зменшують.`) : null);
  }

  // ---------- Баланс розрахунків ----------
  function debtsAt(day) {
    const s = WL().summary(WL().moves(null, day));
    const list = s.debts;
    if (!list.length) return h('p', { class: 'muted fin-empty' }, 'Розрахунки закрито: ніхто нікому нічого не винен.');
    const pair = list.filter((d) => d.from !== 'kasa' && d.to !== 'kasa');
    const kasa = list.filter((d) => d.from === 'kasa' || d.to === 'kasa');
    const item = (d) => h('div', { class: 'debt exp-debt', dataset: { from: d.from, to: d.to, cur: d.cur } },
      h('span', { class: 'debt-who' }, d.from === 'kasa' ? NG.icon('wallet', { size: 'sm' }) : NG.ui.avatar(d.from, { size: 'sm' }), h('span', null, `${U.cap(who(d.from))} → ${NG.financeForms.toName(d.to)}`)),
      h('strong', { class: 'mono debt-sum' }, U.money(d.amount, d.cur)));
    return h('div', { class: 'debts' }, pair.length ? pair.map(item) : h('p', { class: 'muted' }, 'Між Марком і Назіком — нуль.'),
      kasa.length ? h('div', { class: 'exp-debt-kasa' }, h('div', { class: 'muted exp-debt-note' }, 'І з касою:'), kasa.map(item)) : null);
  }

  // ---------- Витрати по категоріях: кругова діаграма (2.4) ----------
  function catsPie(rep, draw) {
    const cur = A().chartCur();
    if (!X().CATS.some((c) => c.id !== 'personal' && CURS.some((k) => Number(rep.byCat[c.id][k]) > 0))) return null;
    const cats = X().CATS.filter((c) => c.id !== 'personal');
    const colors = N().colorsFor(cats.map((c) => c.id), false);
    const chart = N().pie(cats.map((c) => ({ id: c.id, label: U.cap(c.label), value: Math.max(0, Number(rep.byCat[c.id][cur]) || 0), text: U.money(rep.byCat[c.id][cur], cur), color: colors[c.id] })),
      { big: U.money(rep.biz[cur], cur), small: 'витрати, крім особистих' }, { key: 'cats', cls: 'an-pie-cats' });
    return h('div', { class: 'an-cats-chart' }, h('div', { class: 'an-chart-head' }, N().curSeg(draw)), chart || N().note(cur === 'UAH' ? 'У гривнях витрат немає.' : 'У доларах витрат немає.', 'an-none'));
  }

  /** Чотири секції звіту за період. */
  function render(R, ctx) {
    const p = ctx.p;
    const rep = X().reportRange(p.from, p.to);
    const pr = X().profitRange(p.from, p.to);
    const catRows = X().CATS.filter((c) => c.id !== 'personal').map((c) => ({ label: U.cap(c.label), s: rep.byCat[c.id], data: { cat: c.id } }));
    const perRows = [
      { label: 'Марко', s: rep.byPayer.marko, data: { who: 'marko' } },
      { label: 'Назік', s: rep.byPayer.nazik, data: { who: 'nazik' } },
      { label: 'З каси', s: rep.byPayer.kasa, data: { who: 'kasa' } }
    ];
    const pers = ['marko', 'nazik'].filter((x) => has(rep.personal[x].UAH) || has(rep.personal[x].USD));
    const narrow = (...els) => h('div', { class: 'exp-narrow' }, els);
    return h('div', { class: 'exp-report fsec-report an-report' },
      section('Чистий прибуток', profitCard(pr, R.premiums, ctx.draw), { className: 'fsec-profit', note: '17.3' }),
      section('Витрати по категоріях', h('div', { class: 'an-cats' },
        narrow(table(['Категорія', 'грн', '$'], catRows, [{ label: 'Разом, крім особистих', s: rep.biz, cls: 'is-total' }, { label: 'Особисті', s: rep.byCat.personal, cls: 'is-personal' }])),
        catsPie(rep, ctx.draw)),
      { className: 'fsec-cats', note: '17.2' }),
      section('Витрати по кожному з вас', narrow(
        table(['Хто', 'грн', '$'], perRows),
        pers.length ? h('p', { class: 'muted exp-pers-note' }, 'З них особисті: ' + pers.map((x) => `${who(x)} ${both(rep.personal[x])}`).join('; ') + '.') : null),
      { className: 'fsec-payers', note: 'хто заплатив' }),
      section('Баланс розрахунків', narrow(debtsAt(pr.day)), { className: 'fsec-balance', note: 'на ' + U.dateShort(pr.day) }));
  }

  /** Праворуч від рядка періоду: посилання на список витрат. */
  function extra(R, ctx) {
    const p = ctx.p;
    if (p.kind === 'm') {
      const n = X().reportRange(p.from, p.to).list.length;
      return n ? h('a', { class: 'link-btn exp-to-list', href: '#/finance/vytraty?m=' + p.d }, `Список витрат (${n}) →`) : null;
    }
    return h('a', { class: 'link-btn exp-to-list', href: '#/finance/vytraty' }, 'Список витрат — «Фінанси» → «Витрати» →');
  }

  NG.anReport = { render, extra };
})(window.NG);
