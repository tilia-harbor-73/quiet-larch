/* ==========================================================================
   js/pages/analytics-income.js — «Аналітика» → «Дохід» (#/analytics; ТЗ 18.2;
   завдання кроку 5 етапу 5, розділ 5):
   • смуга з цифрами — дохід у гривнях і доларах з торішнім, записано й
     запитів, оплачено й середній чек (5.1);
   • «Дохід по місяцях» — стовпчики (як «Дохід» на Головній) з торішніми,
     перемикач «грн / $», таблиця з різницею; клік по місяцю відкриває його (5.2);
   • «Найсильніші місяці» — записи, оплати, дохід, найбільші виділено (5.3).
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
  const has = (v) => Math.round(Number(v) * 100) !== 0;

  /** Зміна у відсотках: «+25%», «−100%», «0%». */
  function pct(cur, ly) {
    const v = Math.round((cur - ly) / ly * 100);
    return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + '%';
  }
  /** «+2 250 грн · +25%» (торік нуль — дефіс). */
  function diff(cur, ly, c) {
    if (!(ly > 0)) return '-';
    const d = Math.round((cur - ly) * 100) / 100;
    return (has(d) ? N().signed(d, c) : U.money(0, c)) + ' · ' + pct(cur, ly);
  }

  // ---------- Смуга з цифрами (5.1) ----------
  function figs(R) {
    const fig = (k, label, val, sub) => h('div', { class: 'an-fig', dataset: { k } },
      h('div', { class: 'an-fig-label' }, label), h('div', { class: 'an-fig-val mono' }, val), h('div', { class: 'an-fig-sub muted' }, sub));
    const ly = (c) => (R.incomeLy[c] > 0 ? `торік: ${U.money(R.incomeLy[c], c)} · ${pct(R.income[c], R.incomeLy[c])}` : 'торік: немає даних');
    const avg = ['USD', 'UAH'].filter((c) => R.avg.all[c]).map((c) => U.money(R.avg.all[c].v, c));
    return h('div', { class: 'an-figs' },
      fig('uah', 'Дохід, грн', U.money(R.income.UAH, 'UAH'), ly('UAH')),
      fig('usd', 'Дохід, $', U.money(R.income.USD, 'USD'), ly('USD')),
      fig('rec', 'Записано робіт', String(R.recorded), `запитів ${R.requests} · не відбулось ${R.failed}`),
      fig('paid', 'Оплачено робіт', String(R.paid), avg.length ? 'середній чек: ' + avg.join(' · ') : 'середній чек: немає'));
  }

  // ---------- Дохід по місяцях (5.2) ----------
  function chart(R, ctx) {
    const cur = A().chartCur();
    const list = R.months;
    const max = Math.max(0, ...list.map((x) => Math.max(x.inc[cur], x.ly[cur])));
    const val = (v) => (cur === 'UAH' ? U.num(Math.round(v / 100) / 10) : U.num(Math.round(v)));
    const hgt = (v) => (max > 0 && v > 0 ? Math.max(3, v / max * 100) : 0).toFixed(1) + '%';
    return h('div', { class: 'an-chart' },
      h('div', { class: 'an-chart-head' }, h('span', { class: 'an-chart-title' }, cur === 'UAH' ? 'Дохід, тис. грн' : 'Дохід, $'), N().curSeg(ctx.draw)),
      h('div', { class: 'an-bars', role: 'list', style: { '--n': String(list.length) } }, list.map((x) => {
        const v = Math.max(0, x.inc[cur]);
        const l = Math.max(0, x.ly[cur]);
        return h('button', {
          type: 'button', role: 'listitem', class: 'an-bar-col' + (ctx.p.kind === 'm' && x.month === ctx.p.d ? ' is-sel' : ''), dataset: { month: x.month },
          'aria-label': `${A().monthName(x.month)}: ${U.money(x.inc.UAH, 'UAH')} і ${U.money(x.inc.USD, 'USD')}`, onClick: () => ctx.openMonth(x.month)
        },
        h('span', { class: 'an-bar-val mono' }, v ? val(v) : '0'),
        h('span', { class: 'an-bar-box' },
          l > 0 ? h('span', { class: 'an-bar-ly', style: { height: hgt(l) }, title: 'торік: ' + U.money(l, cur) }) : null,
          h('span', { class: 'an-bar-fill', style: { height: hgt(v) } })),
        h('span', { class: 'an-bar-mon' }, A().mon3(x.month)));
      })),
      h('div', { class: 'an-legend muted' }, h('span', { class: 'an-leg an-leg-now' }, 'цей рік'), h('span', { class: 'an-leg an-leg-ly' }, 'торік')));
  }
  function byMonths(R, ctx) {
    const p = ctx.p;
    const rows = R.months.map((x) => ({
      label: A().monthName(x.month), data: { month: x.month }, cls: p.kind === 'm' && x.month === p.d ? 'is-sel' : '', onClick: () => ctx.openMonth(x.month),
      cells: [N().money(x.inc.UAH, 'UAH'), x.ly.UAH > 0 ? U.money(x.ly.UAH, 'UAH') : '-', diff(x.inc.UAH, x.ly.UAH, 'UAH'),
        N().money(x.inc.USD, 'USD'), x.ly.USD > 0 ? U.money(x.ly.USD, 'USD') : '-', diff(x.inc.USD, x.ly.USD, 'USD')]
    }));
    if (p.kind !== 'm') {
      rows.push({
        label: 'Разом за ' + p.name, cls: 'is-total', data: { k: 'total' },
        cells: [N().money(R.income.UAH, 'UAH'), R.incomeLy.UAH > 0 ? U.money(R.incomeLy.UAH, 'UAH') : '-', diff(R.income.UAH, R.incomeLy.UAH, 'UAH'),
          N().money(R.income.USD, 'USD'), R.incomeLy.USD > 0 ? U.money(R.incomeLy.USD, 'USD') : '-', diff(R.income.USD, R.incomeLy.USD, 'USD')]
      });
    }
    return N().section('Дохід по місяцях', 'оплати клієнтів мінус повернення', h('div', null,
      chart(R, ctx),
      N().table(['Місяць', 'грн', 'торік, грн', 'різниця', '$', 'торік, $', 'різниця'], rows, { cls: 'an-months' }),
      N().note('Дохід — гроші, які реально прийшли від клієнтів, мінус повернення; у тій валюті, в якій їх заплатили. Те саме число — на Головній у «Гроші коротко».')),
    { key: 'months' });
  }

  // ---------- Найсильніші місяці (5.3) ----------
  function strongest(R) {
    const list = R.months;
    const withYear = list.length > 1 && list[0].month.slice(0, 4) !== list[list.length - 1].month.slice(0, 4);
    const cols = [(x) => x.recs, (x) => x.pays, (x) => x.inc.UAH, (x) => x.inc.USD];
    const maxes = cols.map((f) => Math.max(0, ...list.map(f)));
    const any = list.some((x) => x.recs || x.pays);
    let body;
    if (!any) body = N().note('За ці місяці ще немає ні записів, ні оплат.', 'an-none');
    else {
      const cell = (txt, v, i) => h('span', { class: v > 0 && v === maxes[i] ? 'an-max' : null }, txt);
      const rows = list.map((x) => ({
        label: A().monthName(x.month), data: { month: x.month },
        cells: [cell(N().count(x.recs), x.recs, 0), cell(N().count(x.pays), x.pays, 1), cell(N().money(x.inc.UAH, 'UAH'), x.inc.UAH, 2), cell(N().money(x.inc.USD, 'USD'), x.inc.USD, 3)]
      }));
      const first = (i) => list.find((x) => cols[i](x) > 0 && cols[i](x) === maxes[i]);
      const parts = [];
      const r = first(0);
      if (r) parts.push(`Найбільше записів — ${A().monthLoc(r.month, withYear)} (${r.recs}).`);
      const o = first(1);
      if (o) parts.push(`Найбільше оплат — ${A().monthLoc(o.month, withYear)} (${o.pays}).`);
      const g = [];
      const u = first(2);
      if (u) g.push(`у гривнях — ${A().monthLoc(u.month, withYear)} (${U.money(u.inc.UAH, 'UAH')})`);
      const d = first(3);
      if (d) g.push(`у доларах — ${A().monthLoc(d.month, withYear)} (${U.money(d.inc.USD, 'USD')})`);
      if (g.length) parts.push(`Найбільше грошей: ${g.join(', ')}.`);
      body = h('div', null, N().table(['Місяць', 'Записів', 'Оплат', 'Дохід, грн', 'Дохід, $'], rows, { cls: 'an-strong' }), parts.length ? N().note(parts.join(' '), 'an-strong-text') : null);
    }
    return N().section('Найсильніші місяці', 'записи й оплати', body, { key: 'strong' });
  }

  function render(R, ctx) {
    return h('div', { class: 'an-tab' }, figs(R), byMonths(R, ctx), strongest(R));
  }

  NG.anIncome = { render, pct, diff };
})(window.NG);
