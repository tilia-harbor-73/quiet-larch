/* ==========================================================================
   js/pages/analytics-works.js — «Аналітика» → «Роботи» (#/analytics/roboty;
   ТЗ 18.2; Е5-26, Е5-42, Е5-44, Е5-46, Е5-48; завдання кроку 5 етапу 5, розділ 6):
   • «Роботи за типами» — записано, оплачено, дохід за валютою ціни; групи
     «Курсові», «Дипломи», «Наукові», «Гугл-опитувальники» і «Разом»; під
     таблицею — скільки оплачено не у валюті ціни (6.1);
   • «Середній чек» — курсові й дипломи окремо від наукових (6.2);
   • «Націнки за запис і строк» — зі знімка ціни CRM (6.3); окремим реченням —
     скільки робіт особистих клієнтів Марка: націнки на них не діють (Е5-44);
   • «Знижки й бонуси» — за причинами і подаровані add-ons (6.4).
   Роботу «оплачено» без жодного запису оплати три останні секції не беруть
   (Е5-46) і кажуть про це: «Оплачених без запису оплати: N — запиши оплату в
   замовленні»; у «Середньому чеку» — з назвами замовлень-посиланнями, від
   найновішої, більше п'яти — «і ще N» (Е5-48).
   Етап 5, крок 5 (новий файл).
   Оновлено: 22.12.2026 · Етап 5, крок 6
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const N = () => NG.an;
  const has = (v) => Math.round(Number(v) * 100) !== 0;
  const any = (r) => !!(r.rec || r.paid || has(r.inc.USD) || has(r.inc.UAH));

  // ---------- Роботи за типами (6.1) ----------
  function byType(R) {
    const cells = (r) => [N().count(r.rec), N().count(r.paid), N().money(r.inc.USD, 'USD'), N().money(r.inc.UAH, 'UAH')];
    const rows = [];
    R.works.forEach((g) => {
      rows.push({ label: g.label, cls: 'is-group', data: { group: g.id }, cells: cells(g.row) });
      g.types.filter(any).forEach((t) => rows.push({ label: t.label, cls: 'is-sub', data: { type: t.id }, cells: cells(t) }));
    });
    rows.push({ label: 'Разом', cls: 'is-total', data: { k: 'total' }, cells: cells(R.worksTotal) });
    const o = R.otherCur;
    const extra = [];
    if (has(o.USD.eq) || has(o.USD.got)) extra.push(`З них оплачено гривнями: ${U.money(o.USD.eq, 'USD')} (${U.money(o.USD.got, 'UAH')}).`);
    if (has(o.UAH.eq) || has(o.UAH.got)) extra.push(`З них оплачено доларами: ${U.money(o.UAH.eq, 'UAH')} (${U.money(o.UAH.got, 'USD')}).`);
    return N().section('Роботи за типами', 'записано, оплачено, дохід', h('div', null,
      N().table(['Тип', 'Записано', 'Оплачено', 'Дохід, $', 'Дохід, грн'], rows, { cls: 'an-types' }),
      N().note('Записано — за датою запису (без запитів, що не відбулись, і скасованих до початку роботи). Оплачено — роботи, оплачені повністю в цьому періоді; повний пакет бакалаврської чи магістерської — коли оплачено обидві частини. Дохід — гроші, що прийшли за ці роботи в цьому періоді, за валютою ціни.'),
      extra.length ? N().note(extra.join(' '), 'an-other-cur') : null), { key: 'types' });
  }

  // ---------- «Оплачено» без запису оплати (Е5-46, Е5-48) ----------
  const NAMES_MAX = 5;
  const noPayText = (n) => `Оплачених без запису оплати: ${n} — запиши оплату в замовленні`;
  /** Коротке речення («Націнки», «Знижки»); таких робіт немає — нічого. */
  const noPayNote = (n) => (n ? N().note(noPayText(n) + '.', 'an-nopay') : null);
  /** Речення з назвами замовлень («Середній чек»): перші п'ять — посилання на картки, далі «і ще N». */
  function noPayNames(x) {
    if (!x.n) return null;
    const more = x.n - NAMES_MAX;
    const links = [];
    x.orders.slice(0, NAMES_MAX).forEach((o, i) => { if (i) links.push(', '); links.push(h('a', { class: 'an-nopay-link', href: '#/orders/' + o.id, dataset: { id: o.id } }, NG.orders.title(o))); });
    return h('p', { class: 'muted an-note an-nopay an-nopay-names' }, noPayText(x.n) + ': ', links, more > 0 ? ` і ще ${more}` : '', '.');
  }

  // ---------- Середній чек (6.2) ----------
  function avgLine(label, a, order, key) {
    const cs = order.filter((c) => a[c]);
    let val;
    if (!cs.length) val = 'немає';
    else if (cs.length === 1) val = `${U.money(a[cs[0]].v, cs[0])} · робіт: ${a[cs[0]].n}`;
    else val = cs.map((c) => `${U.money(a[c].v, c)} (${a[c].n})`).join(' · ');
    return h('p', { class: 'an-avg-line', dataset: { k: key } }, h('span', null, label + ' — '), h('strong', null, val));
  }
  function avg(R) {
    return N().section('Середній чек', 'з робіт, оплачених повністю', h('div', null,
      avgLine('Курсові й дипломи', R.avg.course, ['USD', 'UAH'], 'course'),
      avgLine('Наукові', R.avg.science, ['UAH', 'USD'], 'science'),
      noPayNames(R.noPay),
      h('p', { class: 'muted an-note' }, 'Середній чек — скільки в середньому заплатили за роботу, оплачену повністю в цьому періоді: разом з add-ons і презентацією, після знижок. Гугл-опитувальник не входить — у нього одна ціна. Для премії «сильний місяць» середній чек рахується інакше — за три місяці: ',
        h('a', { href: '#/knowledge/premii', class: 'an-kb-link' }, 'База знань → «Премії»'), '.')), { key: 'avg' });
  }

  // ---------- Націнки (6.3) ----------
  function markups(R) {
    const m = R.markups;
    const usd = (v) => N().money(v, 'USD');
    const tail = [];
    if (m.works) tail.push(N().note(`Робіт із націнками: ${m.total.n} з ${m.works} оплачених курсових і дипломів.`, 'an-mk-count'));
    if (R.noPay.course) tail.push(noPayNote(R.noPay.course));
    if (m.manual) tail.push(N().note(`З ціною, вписаною вручну: ${m.manual} — у націнки не входять.`, 'an-mk-manual'));
    if (m.personal) tail.push(N().note(`Особистих клієнтів Марка: ${m.personal} — націнки на них не діють.`, 'an-mk-personal'));
    tail.push(N().note('Рахуються курсові й дипломи, оплачені повністю в цьому періоді. Ціна округлюється вгору до 5 доларів, а презентація дорожчає разом із роботою — це останній рядок. У наукових націнок немає: там терміновість і ціни з прайсу.'));
    let body;
    if (!m.total.n) body = h('div', null, N().note('За цей період націнок не було.', 'an-none'), tail);
    else {
      const rows = [{ label: 'За запис', cls: 'is-group', data: { k: 'rec' }, cells: [N().count(m.rec.n), usd(m.rec.v)] }];
      m.rec.rows.forEach((x) => rows.push({ label: x.label, cls: 'is-sub', data: { period: x.period }, cells: [N().count(x.n), usd(x.v)] }));
      rows.push({ label: 'За строк', cls: 'is-group', data: { k: 'term' }, cells: [N().count(m.term.n), usd(m.term.v)] });
      m.term.rows.forEach((x) => rows.push({ label: x.label, cls: 'is-sub', data: { term: x.term }, cells: [N().count(x.n), usd(x.v)] }));
      rows.push({ label: 'Округлення цін і дорожча презентація', data: { k: 'round' }, cells: [N().count(m.round.n), usd(m.round.v)] });
      rows.push({ label: 'Разом', cls: 'is-total', data: { k: 'total' }, cells: [N().count(m.total.n), usd(m.total.v)] });
      body = h('div', null, N().table(['Націнка', 'Робіт', '$'], rows, { cls: 'an-markups', wrap: 'an-narrow' }), tail);
    }
    return N().section('Націнки за запис і строк', 'скільки принесли', body, { key: 'markups' });
  }

  // ---------- Знижки й бонуси (6.4) ----------
  function discounts(R) {
    const d = R.discounts;
    if (!d.total.n) {
      const none = N().note('За цей період знижок і бонусів не було.', 'an-none');
      return N().section('Знижки й бонуси', 'скільки коштували', R.noPay.n ? h('div', null, none, noPayNote(R.noPay.n)) : none, { key: 'discounts' });
    }
    const cells = (x) => [N().count(x.n), N().money(x.s.USD, 'USD'), N().money(x.s.UAH, 'UAH')];
    const rows = [];
    if (d.disc.rows.length) {
      rows.push({ label: 'Знижки', cls: 'is-group', data: { k: 'disc' }, cells: cells(d.disc) });
      d.disc.rows.forEach((x) => rows.push({ label: x.label, cls: 'is-sub', data: { disc: x.id }, cells: cells(x) }));
    }
    if (d.gifts.rows.length) {
      rows.push({ label: 'Подаровані add-ons, за ціною з прайсу', cls: 'is-group', data: { k: 'gifts' }, cells: cells(d.gifts) });
      d.gifts.rows.forEach((x) => rows.push({ label: x.label, cls: 'is-sub', data: { gift: x.id }, cells: cells(x) }));
    }
    rows.push({ label: 'Разом', cls: 'is-total', data: { k: 'total' }, cells: cells(d.total) });
    const sci = ['UAH', 'USD'].filter((c) => has(d.science[c])).map((c) => U.money(d.science[c], c)).join(' і ');
    return N().section('Знижки й бонуси', 'скільки коштували', h('div', null,
      N().table(['За що', 'Робіт', '$', 'грн'], rows, { cls: 'an-discounts', wrap: 'an-narrow' }),
      noPayNote(R.noPay.n),
      N().note(`Знижка на курсову чи диплом зменшує ціну до поділу — її «оплачуєте» ви обидва й каса, кожен зі своєї частки. Знижку на наукову оплачує каса${sci ? ': за цей період — ' + sci : ''}. Подарований add-on ніхто не оплачує — тут він за ціною з прайсу.`, 'an-disc-note')), { key: 'discounts' });
  }

  function render(R) {
    return h('div', { class: 'an-tab' }, byType(R), avg(R), markups(R), discounts(R));
  }

  NG.anWorks = { render };
})(window.NG);
