/* ==========================================================================
   js/pages/finance-kasa.js — «Фінанси» → «Каса» (#/finance/kasa; ТЗ 15, 16.6,
   16.7, 3.9; рішення Е3-10, Е3-35…Е3-37). Розрахунки — js/money/kasa.js.
   • Скільки грошей у касі (ще не поділено), у резерві (ліміт і наскільки
     заповнений; режим — звичайний чи економний) і в чорному дні — гривні й
     долари окремо; готівкою в гаманці каси й хто ще має передати в касу.
   • Закриття місяця (16.7): CRM сама готує розподіл за місяць, що скінчився
     (3.9), — звичайний чи економний (15.4, 15.5), з курсом НБУ дня закриття
     (Е3-10, можна виправити вручну); «Закрити [місяць]» — одна кнопка, далі
     частки Марка й Назіка — «Передав», коли гроші взяли. Поки місяць не
     скінчився — «скільки наприкінці місяця піде на розподіл» (16.6, поки що).
     Скасувати можна лише останнє закриття.
   • «Обмін валют» (15.4.5): у касі, резерві чи чорному дні, за курсом НБУ дня.
   • Рух каси (16.6): надходження з оплат замовлень, витрати каси, повернення
     через помилку виконавця, закриття, обмін, «Передав» у касу й з каси.
   Етап 3, крок 7 (новий файл).
   Правка за переглядом кроку 7: «Закриті місяці» — у .table-scroll (на
   телефоні гортається сама таблиця, сторінка не ширшає).
   Етап 5, крок 4 — премії (20.1, 16.7, 15.2; зміни до ТЗ Е5-33, Е5-34, Е5-36):
   над карткою — «Премії чекають виплати…» і «Список»; у картці закриття
   (і «Наприкінці … піде на розподіл») — рядок «Премії (20.1)» за чотирма
   випадками (усі входять, частина, економний, жодна), «Показати премії»,
   посилання «Обмін валют» з датою кінця місяця; у таблиці розподілу —
   «Премії (20.1)», «Марко — премії», «Назік — премії»; у підтвердженні,
   «Останньому закритті», «Закритих місяцях» і «Русі каси» — премії;
   «Скасувати закриття» повертає їх у «чекають виплати».
   Оновлено: 19.12.2026 · Етап 5, крок 4
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const F = NG.form;
  const K = () => NG.kasa;
  const WL = () => NG.wallets;
  const O = () => NG.orders;
  const FF = () => NG.financeForms;
  const X = () => NG.expenses;
  const CURS = ['UAH', 'USD'];
  const PAGE = 50;
  const has = (v) => Math.round(Number(v) * 100) !== 0;
  const mm = (v, cur) => (v < 0 ? '−' + U.money(-v, cur) : U.money(v, cur));
  const pm = (v, cur) => (v > 0 ? '+' + U.money(v, cur) : mm(v, cur));
  const both = (s, f) => CURS.filter((c) => has(s[c])).map((c) => (f || mm)(s[c], c)).join(' і ') || '0';
  const who = (p) => (p === 'kasa' ? 'каса' : (NG.dict.people[p] || {}).name || '');
  const dat = (p) => (p === 'marko' ? 'Марку' : p === 'nazik' ? 'Назіку' : 'касі');
  const pctText = (n) => U.num(n) + '%';
  const FILTERS = [
    { id: 'all', label: 'Усе' }, { id: 'in', label: 'Надходження' }, { id: 'out', label: 'Витрати' },
    { id: 'close', label: 'Закриття' }, { id: 'exchange', label: 'Обмін' }, { id: 'transfer', label: 'Передав' }
  ];
  let filter = 'all';
  let shown = PAGE;
  const rateUi = { month: '', text: '', src: '', state: '', error: '' }; // курс для закриття

  /** 'листопада' — родовий для заголовка «Закриття листопада». */
  const GEN = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
  const monthGen = (m) => GEN[Number(m.slice(5, 7)) - 1] + (m.slice(0, 4) !== U.today().slice(0, 4) ? ' ' + m.slice(0, 4) : '');

  function section(title, body, opts) {
    const o = opts || {};
    return h('section', { class: 'fsec' + (o.className ? ' ' + o.className : '') },
      h('h2', { class: 'fsec-title' }, title, o.note ? h('span', { class: 'csec-note' }, o.note) : null, o.action || null), body);
  }
  const curLines = (sum, cls) => h('div', { class: 'kasa-curs' + (cls ? ' ' + cls : '') }, CURS.map((c) => h('div', { class: 'kasa-cur mono' + (sum[c] < -0.004 ? ' is-neg' : ''), dataset: { cur: c } }, mm(sum[c], c))));

  // ---------- Каса, резерв, чорний день (16.6) ----------
  function potsBlock(draw) {
    const rs = K().reserveState();
    const p = rs.pots;
    if (!rs.rate) ensureRate(draw);
    const un = K().unclosed();
    const inSum = { UAH: 0, USD: 0 };
    const outSum = { UAH: 0, USD: 0 };
    un.forEach((x) => { inSum[x.cur] += x.in + x.conv; outSum[x.cur] += x.out; });
    const pend = K().pendingMonth();
    const s = WL().summary();
    const phys = { UAH: s.UAH.kasa.total, USD: s.USD.kasa.total };
    const toCome = { UAH: s.UAH.kasa.toCome, USD: s.USD.kasa.toCome };
    // Каса (гаманець) = каса + резерв + чорний день + прямі витрати з каси, що ще повернуться з оплати замовлень
    const other = {};
    CURS.forEach((c) => { other[c] = Math.round((phys[c] + toCome[c] - p.kasa[c] - p.reserve[c] - p.blackDay[c]) * 100) / 100; });
    const lim = rs.limit;
    const limNote = lim.src === 'start'
      ? `стартовий (15.3): поки закрито менше ${U.num((K().settings() || {}).reserveMonths || 3)} місяців`
      : `витрати каси за ${lim.months.map((m) => K().monthWord(m)).join(', ')}`;
    const resUsd = has(p.reserve.USD);
    return h('div', { class: 'kasa-pots' },
      h('article', { class: 'kasa-pot', dataset: { pot: 'kasa' } },
        h('header', { class: 'kasa-pot-head' }, NG.icon('wallet', { size: 'sm' }), 'Каса', h('span', { class: 'csec-note' }, 'ще не поділено')),
        curLines(p.kasa, 'is-big'),
        h('div', { class: 'kasa-pot-note muted' }, un.length ? `прийшло ${both(inSum)}, витрати ${both(outSum)}` : 'Усе поділено.'),
        pend ? h('div', { class: 'kasa-pot-note kasa-pend' }, `${U.cap(K().monthWord(pend))} скінчився — закрий місяць нижче.`) : null),
      h('article', { class: 'kasa-pot', dataset: { pot: 'reserve' } },
        h('header', { class: 'kasa-pot-head' }, NG.icon('shield', { size: 'sm' }), 'Резерв', h('span', { class: 'csec-note' }, 'запас на витрати')),
        curLines(p.reserve, 'is-big'),
        h('div', { class: 'kasa-fill' },
          h('div', { class: 'kasa-fill-text' }, (resUsd ? (rs.rate ? `≈ ${U.money(rs.value, 'UAH')}` : 'долари — без курсу') : U.money(rs.value, 'UAH')) + ` з ${U.money(lim.value, 'UAH')}`,
            h('span', { class: 'muted' }, ` · ${Math.floor(rs.pct)}%`)),
          h('div', { class: 'bar kasa-bar', role: 'img', 'aria-label': `Резерв заповнено на ${Math.floor(rs.pct)}%` }, h('span', { style: { width: rs.pct.toFixed(1) + '%' } })),
          h('div', { class: 'kasa-pot-note muted' }, 'Ліміт — ' + limNote + (resUsd && rs.rate ? `; долари — за курсом ${NG.rates.text(rs.rate)}` : '') + '.')),
        h('div', { class: 'kasa-mode', dataset: { mode: rs.mode } }, rs.full
          ? [h('b', null, 'Звичайний розподіл'), ': резерв заповнений (15.4).']
          : [h('b', null, 'Економний розподіл'), ', поки резерв не повний (15.5).'])),
      h('article', { class: 'kasa-pot', dataset: { pot: 'blackDay' } },
        h('header', { class: 'kasa-pot-head' }, NG.icon('umbrella', { size: 'sm' }), 'Чорний день', h('span', { class: 'csec-note' }, 'подушка безпеки')),
        curLines(p.blackDay, 'is-big'),
        h('div', { class: 'kasa-pot-note muted' }, 'З неї — лише коли витрат більше, ніж прийшло, а резерву не вистачило (15.4).')),
      h('div', { class: 'kasa-phys muted' },
        h('span', null, 'Готівкою в гаманці каси: ', h('b', { class: 'mono' }, both(phys))),
        CURS.some((c) => has(toCome[c])) ? h('span', null, ` · ще мають передати в касу: ${both(toCome)}`) : null,
        CURS.some((c) => has(other[c])) ? h('span', { class: 'kasa-other' }, ` · прямі витрати, оплачені з каси, що повернуться з оплати замовлень: ${both(other)}`) : null));
  }

  // ---------- Курс НБУ ----------
  const rates = {};
  function ensureRate(draw) {
    const d = U.today();
    if (rates[d]) return;
    rates[d] = 'loading';
    NG.rates.get(d).then((v) => { rates[d] = v; draw(); }).catch(() => { rates[d] = 'error'; });
  }

  // ---------- Розподіл (16.7) ----------
  function modeText(calc) {
    const p = calc.pct;
    const rest = 100 - (p.marko || 0) - (p.nazik || 0) - (p.blackDay || 0);
    const resText = has(calc.reserveBefore.USD) ? `${both(calc.reserveBefore)} (≈ ${U.money(calc.reserveValue, 'UAH')})` : U.money(calc.reserveValue, 'UAH');
    const why = `Резерв ${resText} ${calc.mode === 'normal' ? 'не нижчий за' : 'нижчий за'} ліміт ${U.money(calc.limit.value, 'UAH')}`;
    const how = `по ${pctText(p.marko)} Марку${p.nazik !== p.marko ? ` і ${pctText(p.nazik)} Назіку` : ' й Назіку'}, ${pctText(p.blackDay)} у чорний день, ${pctText(rest)} — на витрати, залишок — у резерв; якщо витрат більше — спершу витрати, решта в тій самій пропорції`;
    return [why + ' — ', h('b', null, calc.mode === 'normal' ? 'звичайний розподіл (15.4)' : 'економний розподіл (15.5)'), ': ' + how + '.'];
  }
  function calcTable(calc) {
    const a = K().afterClose(calc);
    const rows = [
      { k: 'income', label: 'Прийшло в касу', f: (c) => calc.cur[c].income },
      { k: 'expense', label: 'Витрати каси', f: (c) => calc.cur[c].expense },
      { k: 'premium', label: 'Премії (20.1)', f: (c) => (c === 'UAH' ? (calc.prem || {}).P || 0 : 0), opt: true },
      { k: 'marko', label: 'Марко бере', f: (c) => calc.cur[c].marko, strong: true },
      { k: 'nazik', label: 'Назік бере', f: (c) => calc.cur[c].nazik, strong: true },
      { k: 'premMarko', label: 'Марко — премії', f: (c) => (c === 'UAH' ? (calc.prem || {}).marko || 0 : 0), strong: true, opt: true },
      { k: 'premNazik', label: 'Назік — премії', f: (c) => (c === 'UAH' ? (calc.prem || {}).nazik || 0 : 0), strong: true, opt: true },
      { k: 'blackDay', label: 'У чорний день', f: (c) => calc.cur[c].blackDay },
      { k: 'reserve', label: 'У резерв', f: (c) => calc.cur[c].reserve, sign: true },
      { k: 'fromBD', label: 'З чорного дня (не вистачило резерву)', f: (c) => -calc.cur[c].fromBD, sign: true, opt: true },
      { k: 'over', label: 'Резерв понад ліміт → у чорний день', f: (c) => calc.cur[c].over, opt: true }
    ].filter((r) => !r.opt || CURS.some((c) => has(r.f(c))));
    const cell = (r, c) => { const v = r.f(c); return h('td', { class: 'num mono' }, has(v) ? (r.sign ? pm(v, c) : mm(v, c)) : '—'); };
    return h('table', { class: 'exp-table kasa-table' },
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, ''), h('th', { scope: 'col', class: 'num' }, 'грн'), h('th', { scope: 'col', class: 'num' }, '$'))),
      h('tbody', null, rows.map((r) => h('tr', { class: r.strong ? 'is-total' : '', dataset: { k: r.k } }, h('th', { scope: 'row' }, r.label), CURS.map((c) => cell(r, c))))),
      h('tfoot', null,
        h('tr', { dataset: { k: 'reserveAfter' } }, h('th', { scope: 'row' }, 'Резерв після закриття'), CURS.map((c) => h('td', { class: 'num mono' }, has(a.reserve[c]) ? mm(a.reserve[c], c) : '—'))),
        h('tr', { dataset: { k: 'blackDayAfter' } }, h('th', { scope: 'row' }, 'Чорний день після закриття'), CURS.map((c) => h('td', { class: 'num mono' }, has(a.blackDay[c]) ? mm(a.blackDay[c], c) : '—')))));
  }
  function shortNote(calc) {
    const s = CURS.filter((c) => has(calc.cur[c].short));
    if (!s.length) return null;
    return h('p', { class: 'kasa-warn' }, NG.icon('alert', { size: 'sm' }),
      `Витрат більше, ніж є в касі, резерві й чорному дні в ${s.map((c) => (c === 'UAH' ? 'гривнях' : 'доларах')).join(' і ')}: не вистачає ${s.map((c) => U.money(calc.cur[c].short, c)).join(' і ')} — резерв піде в мінус. Якщо міняли валюту — запиши «Обмін валют» і повернися сюди.`);
  }

  // ---------- Премії в закритті (20.1, Е5-33, Е5-36) ----------
  const uah = (v) => U.money(v, 'UAH');
  /** «Обмін валют» — посилання: форма з датою (кінець місяця, що закривається; для «Наприкінці…» — сьогодні). */
  const exLink = (date) => h('a', { href: '#', class: 'kasa-ex-link', onClick: (e) => { e.preventDefault(); openExchange({ date }); } }, 'Обмін валют');
  /** Рядок «Премії (20.1)» і «Показати премії» — або null, якщо премій до виплати немає. */
  function premPart(calc, exDate) {
    const pr = calc.prem;
    if (!pr || !pr.due || !pr.due.length) return null;
    const all = pr.take.length === pr.due.length && !pr.take.some((x) => x.part);
    const dd = U.dateShort(X().monthEnd(calc.month)).slice(0, 5);
    let line;
    if (pr.mode !== 'normal') line = [`Премії (20.1): ${uah(pr.dueTotal)} чекають — резерв не заповнений, розподіл економний. Виплата — у першому закритті зі звичайним розподілом.`];
    else if (all) line = [`Премії (20.1): ${uah(pr.P)} — Маркові ${uah(pr.marko)}, Назікові ${uah(pr.nazik)}. Це витрата каси; свої премії кожен бере разом із часткою.`];
    else if (pr.P > 0) {
      line = [`Премії (20.1): до виплати ${uah(pr.dueTotal)}, у цьому закритті — ${uah(pr.P)} (Маркові ${uah(pr.marko)}, Назікові ${uah(pr.nazik)}). На решту ${uah(Math.round((pr.dueTotal - pr.P) * 100) / 100)} вільних гривень каси за місяць не вистачає — вона піде в наступні закриття. Якщо в касі є долари, можна записати «`,
        exLink(exDate), `» з датою не пізніше ${dd} і повернутися сюди.`];
    } else line = [`Премії (20.1): ${uah(pr.dueTotal)} чекають — вільних гривень каси за місяць не вистачає. Якщо в касі є долари, можна записати «`, exLink(exDate), `» з датою не пізніше ${dd} і повернутися сюди.`];
    const taken = new Map(pr.take.map((x) => [x.id, x]));
    const num = (v) => (Math.round(Number(v) * 100) ? U.num(v) : '—');
    const list = h('details', { class: 'kasa-prem-list' },
      h('summary', null, `Показати премії (${pr.due.length})`),
      h('div', { class: 'table-scroll' }, h('table', { class: 'kb-table kasa-prem-table' },
        h('thead', null, h('tr', null, ['Дата', 'За що', 'Маркові, грн', 'Назікові, грн'].map((x, i) => h('th', { scope: 'col', class: i > 1 ? 'num' : '' }, x)))),
        h('tbody', null, pr.due.map((r) => {
          const t = taken.get(r.id);
          const wait = !t || pr.mode !== 'normal';
          return h('tr', { class: wait ? 'is-wait' : '', dataset: { id: r.id } },
            h('td', { class: 'mono' }, U.dateShort(r.date)),
            h('td', null, h('div', null, NG.prem.labelOf(r)),
              wait ? h('div', { class: 'muted kbp-part' }, 'чекає') : t.part ? h('div', { class: 'muted kbp-part' }, `частина: ${U.num(t.marko + t.nazik)} з ${U.num(r.restTotal)} грн`) : null),
            h('td', { class: 'num mono' }, num(wait ? r.rest.marko : t.marko)), h('td', { class: 'num mono' }, num(wait ? r.rest.nazik : t.nazik)));
        })))));
    return h('div', { class: 'kasa-prem', dataset: { all: String(all), mode: pr.mode } }, h('p', { class: 'kasa-prem-line' }, line), list);
  }
  /** Над карткою: «Премії чекають виплати: … — Маркові …, Назікові ….» і «Список». */
  function premWaitNote() {
    if (!NG.prem || !NG.premiums.ready()) return null;
    const w = NG.prem.waitingTotals();
    if (w.total < 0.005) return null;
    return h('p', { class: 'kasa-prem-wait' }, `Премії чекають виплати: ${uah(w.total)} — Маркові ${uah(w.marko)}, Назікові ${uah(w.nazik)}. `,
      h('a', { href: '#/knowledge/premii', class: 'kasa-prem-link' }, 'Список'));
  }

  /** Картка закриття місяця m, що скінчився. */
  function closeCard(m, draw) {
    if (rateUi.month !== m) Object.assign(rateUi, { month: m, text: '', src: '', state: '', error: '' });
    const today = U.today();
    if (!rateUi.state) {
      rateUi.state = 'loading';
      NG.rates.get(today).then((v) => { if (rateUi.month === m && !rateUi.text) { rateUi.text = NG.rates.text(v); rateUi.src = 'nbu'; } rateUi.state = 'ok'; draw(); })
        .catch((e) => { rateUi.state = 'error'; rateUi.error = e.message; draw(); });
    }
    const rate = NG.rates.parse(rateUi.text);
    const calc = K().prepare(m, rate > 0 ? rate : null);
    const rateIn = F.input({ name: 'closeRate', inputmode: 'decimal', value: rateUi.text, placeholder: rateUi.state === 'loading' ? 'отримую…' : 'курс', 'aria-label': 'Курс НБУ дня закриття, гривень за $1' });
    rateIn.addEventListener('change', () => { rateUi.text = rateIn.value.trim(); rateUi.src = 'manual'; draw(); });
    const rateBad = rateUi.text && !(rate > 0);
    const btn = NG.ui.button({
      label: `Закрити ${K().monthWord(m)}`, variant: 'primary', className: 'btn-close-month', disabled: calc.needRate || !!rateBad,
      onClick: () => doClose(m, draw)
    });
    return h('article', { class: 'kasa-close', dataset: { month: m } },
      h('header', { class: 'kasa-close-head' }, h('h3', { class: 'exp-h3' }, `Закриття ${monthGen(m)}`, h('span', { class: 'csec-note' }, '16.7')),
        h('span', { class: 'muted' }, 'CRM підготувала розподіл каси — перевір і підтверди.')),
      h('div', { class: 'kasa-rate rate-row' }, h('span', null, 'Курс НБУ дня закриття, грн за $1:'), rateIn,
        h('span', { class: 'muted rate-note' + (rateUi.state === 'error' && !rateUi.text ? ' is-error' : '') },
          rateBad ? 'Курс — число, напр., 44,85.' : rateUi.state === 'error' && !rateUi.text ? rateUi.error : rateUi.src === 'manual' ? 'вписано вручну' : rateUi.src === 'nbu' ? `НБУ на ${U.dateShort(today)}` : '')),
      calc.needRate ? h('p', { class: 'kasa-warn' }, NG.icon('alert', { size: 'sm' }), 'Без курсу CRM не порахує долари в резерві й ліміті (Е3-10) — впиши курс.') : null,
      h('p', { class: 'kasa-mode-text' }, modeText(calc)),
      premPart(calc, X().monthEnd(m)),
      calc.limit.src === 'start' ? h('p', { class: 'muted kasa-small' }, `Ліміт — стартовий: закрито менше ${U.num((K().settings() || {}).reserveMonths || 3)} місяців (15.3, Е3-36).`)
        : h('p', { class: 'muted kasa-small' }, `Ліміт — витрати каси за ${calc.limit.months.map((x) => K().monthWord(x)).join(', ')} (15.3).`),
      calcTable(calc),
      shortNote(calc),
      calc.late ? h('p', { class: 'muted kasa-small' }, `Разом із ${calc.late} ${U.plural(calc.late, ['записом', 'записами', 'записами'])} за попередні місяці, внесеними чи зміненими після їх закриття.`) : null,
      h('div', { class: 'kasa-close-actions' }, btn));
  }
  async function doClose(m, draw) {
    const rate = NG.rates.parse(rateUi.text);
    const calc = K().prepare(m, rate > 0 ? rate : null);
    if (calc.needRate) return;
    const line = (p) => both({ UAH: calc.cur.UAH[p], USD: calc.cur.USD[p] });
    const ok = await NG.ui.confirm({
      title: `Закрити ${K().monthWord(m)}?`,
      text: `${calc.mode === 'normal' ? 'Звичайний' : 'Економний'} розподіл. Марко бере ${line('marko')}, Назік — ${line('nazik')}, у чорний день — ${line('blackDay')}, у резерв — ${both({ UAH: calc.cur.UAH.reserve, USD: calc.cur.USD.reserve }, pm)}. ` +
        (calc.prem && calc.prem.P > 0 ? `Премії: ${[['marko', 'Маркові'], ['nazik', 'Назікові']].filter(([k]) => calc.prem[k] > 0).map(([k, w]) => `${w} ${uah(calc.prem[k])}`).join(', ')}. ` : '') + 'Коли гроші візьмете — «Передав».',
      confirmText: `Закрити ${K().monthWord(m)}`, cancelText: 'Не зараз'
    });
    if (!ok) return;
    try {
      const made = await K().close(calc, rateUi.src || 'nbu');
      NG.ui.toast(made ? `${U.cap(K().monthWord(m))} закрито. Коли візьмете свої частки з каси — «Передав».` : `${U.cap(K().monthWord(m))} уже закрив партнер.`, { type: made ? 'success' : 'info', duration: 6000 });
    } catch (e) {
      NG.ui.toast('Не вдалося закрити місяць: ' + (e && e.message ? e.message : 'помилка') + '. Спробуй ще раз.', { type: 'error' });
    }
    rateUi.month = '';
    draw();
  }

  /** Поки місяць не скінчився: скільки наприкінці піде на розподіл (16.6) — поки що. */
  function previewCard(draw) {
    const today = U.today();
    const m = today.slice(0, 7);
    const rate = K().rateNow();
    if (!rate) ensureRate(draw);
    const calc = K().prepare(m, rate);
    return h('article', { class: 'kasa-close is-preview', dataset: { month: m } },
      h('header', { class: 'kasa-close-head' }, h('h3', { class: 'exp-h3' }, `Наприкінці ${monthGen(m)} піде на розподіл`, h('span', { class: 'csec-note' }, 'поки що, 16.6')),
        h('span', { class: 'muted' }, `Закрити ${K().monthWord(m)} можна з 1 ${GEN[Number(X().shiftMonth(m, 1).slice(5, 7)) - 1]}.`)),
      calc.empty ? h('p', { class: 'muted fin-empty' }, 'Цього місяця в касу ще нічого не прийшло й витрат не було.')
        : [h('p', { class: 'kasa-mode-text' }, modeText(calc)), premPart(calc, today), calcTable(calc), shortNote(calc)],
      calc.empty ? premPart(calc, today) : null);
  }

  /** Останнє закриття: що взяли Марко й Назік, «Передав», «Скасувати закриття». */
  function lastCard(cl, draw) {
    const s = WL().summary();
    const owed = s.debts.filter((d) => d.from === 'kasa');
    const pay = K().payouts(cl);
    const st = (cl.cur || {});
    const by = NG.dict.people[cl.createdBy] ? NG.dict.people[cl.createdBy].name : '';
    return h('article', { class: 'kasa-last', dataset: { month: cl.month } },
      h('div', { class: 'kasa-last-head' },
        h('span', null, h('b', null, `${U.cap(K().monthWord(cl.month))} закрито`), ` ${U.dateShort(cl.date)}${by ? ' · ' + by : ''} · ${K().modeLabel(cl.mode)} розподіл`),
        NG.ui.button({ label: 'Скасувати закриття', size: 'sm', className: 'btn-quiet btn-undo-close', onClick: () => undoClose(cl) })),
      h('div', { class: 'kasa-last-lines' },
        pay.map((x) => h('span', { class: 'kasa-last-line', dataset: { who: x.who } }, NG.ui.avatar(x.who, { size: 'sm' }), `${who(x.who)} бере ${both(x.sum)}` + (x.prem > 0 ? ` і премії ${uah(x.prem)}` : ''))),
        h('span', { class: 'kasa-last-line muted' }, `у чорний день ${both({ UAH: (st.UAH || {}).blackDay || 0, USD: (st.USD || {}).blackDay || 0 })}, у резерв ${both({ UAH: (st.UAH || {}).reserve || 0, USD: (st.USD || {}).reserve || 0 }, pm)}`)),
      owed.length ? h('div', { class: 'debts kasa-owed' }, h('div', { class: 'muted kasa-small' }, 'Каса винна (16.7 — коли гроші взяли, натисни «Передав»):'),
        owed.map((d) => h('div', { class: 'debt', dataset: { from: d.from, to: d.to, cur: d.cur } },
          h('span', { class: 'debt-who' }, NG.icon('wallet', { size: 'sm' }), h('span', null, `Каса → ${FF().toName(d.to)}`)),
          h('strong', { class: 'mono debt-sum' }, U.money(d.amount, d.cur)),
          NG.ui.button({ label: 'Передав', size: 'sm', variant: 'primary', className: 'btn-transfer', onClick: () => FF().openTransfer(d) }))))
        : h('p', { class: 'muted kasa-small' }, 'Каса нікому нічого не винна — усе взяли.'));
  }
  async function undoClose(cl) {
    const withPrem = K().premiumsOf(cl).total > 0;
    const ok = await NG.ui.confirm({
      title: `Скасувати закриття: ${K().monthWord(cl.month)}?`, danger: true, confirmText: 'Скасувати закриття', cancelText: 'Не треба',
      text: 'Розподіл повернеться в касу, а місяць знову чекатиме закриття. Якщо частки вже взяли й записали «Передав» — CRM покаже їх як борг перед касою, поки ти не закриєш місяць знову (або не скасуєш ці «Передав»).' +
        (withPrem ? ' Премії цього закриття знову чекатимуть виплати.' : '')
    });
    if (!ok) return;
    try { await K().undoClose(cl); NG.ui.toast('Закриття скасовано.'); } catch (e) { NG.ui.toast(e.message, { type: 'error' }); }
  }

  function closingsList() {
    const list = K().closings().slice().reverse();
    if (!list.length) return h('p', { class: 'muted fin-empty' }, 'Ще жодного закриття.');
    const v = (cl, k, f) => both({ UAH: ((cl.cur || {}).UAH || {})[k] || 0, USD: ((cl.cur || {}).USD || {})[k] || 0 }, f);
    return h('div', { class: 'table-scroll' }, h('table', { class: 'exp-table kasa-closings' },
      h('thead', null, h('tr', null, ['Місяць', 'Режим', 'Прийшло', 'Витрати', 'Премії', 'Марко', 'Назік', 'Чорний день', 'Резерв'].map((x, i) => h('th', { scope: 'col', class: i > 1 ? 'num' : '' }, x)))),
      h('tbody', null, list.map((cl) => h('tr', { dataset: { month: cl.month } },
        h('th', { scope: 'row' }, U.cap(K().monthWord(cl.month, true))), h('td', null, K().modeLabel(cl.mode)),
        ['income', 'expense'].map((k) => h('td', { class: 'num mono' }, v(cl, k))),
        h('td', { class: 'num mono', dataset: { k: 'premiums' } }, K().premiumsOf(cl).total > 0 ? uah(K().premiumsOf(cl).total) : '—'),
        ['marko', 'nazik'].map((k) => h('td', { class: 'num mono' }, v(cl, k))),
        h('td', { class: 'num mono' }, v(cl, 'blackDay')), h('td', { class: 'num mono' }, v(cl, 'reserve', pm)))))));
  }

  // ---------- Обмін валют (15.4.5) ----------
  function openExchange(opts) {
    const today = U.today();
    const startDate = (opts && opts.date) || today;
    const pot = F.segmented({ value: 'kasa', options: K().POTS.map((p) => ({ id: p.id, label: U.cap(p.label) })), label: 'Де міняємо', onChange: hint });
    const from = F.segmented({ value: 'USD', options: [{ id: 'USD', label: '$ → грн' }, { id: 'UAH', label: 'грн → $' }], label: 'Що на що', onChange: calc });
    const amount = F.input({ name: 'exAmount', inputmode: 'decimal', 'data-autofocus': '' });
    const rate = F.input({ name: 'exRate', inputmode: 'decimal', placeholder: 'отримую…' });
    const got = F.input({ name: 'exGot', inputmode: 'decimal' });
    const date = F.input({ type: 'date', name: 'exDate', value: startDate });
    const note = F.input({ name: 'exNote', maxlength: 300, placeholder: 'необов’язково' });
    const fA = F.field({ label: 'Скільки міняємо', control: amount, required: true });
    const fR = F.field({ label: 'Курс, грн за $1', control: rate, required: true });
    const fG = F.field({ label: 'Отримали', control: got, required: true });
    const hintEl = h('div', { class: 'pay-hint' });
    let gotTouched = false;
    let rateSrc = '';
    got.addEventListener('input', () => { gotTouched = true; });
    rate.addEventListener('input', () => { rateSrc = 'manual'; calc(); });
    amount.addEventListener('input', calc);
    function calc() {
      const a = O().parseAmount(amount.value);
      const r = NG.rates.parse(rate.value);
      if (!gotTouched && a > 0 && r > 0) got.value = String(Math.round((from.value === 'USD' ? a * r : a / r) * 100) / 100).replace('.', ',');
      hint();
    }
    function hint() {
      const p = K().reserveState().pots[pot.value] || {};
      NG.ui.mount(hintEl, `Зараз у «${K().potLabel(pot.value)}»: ${both(p)}.`);
    }
    function loadRate(d) {
      NG.rates.get(d).then((v) => { if (rateSrc !== 'manual') { rate.value = NG.rates.text(v); rateSrc = 'nbu'; calc(); } })
        .catch((e) => { if (!rate.value) { rate.placeholder = 'впиши'; fR.setError(e.message); } });
    }
    date.addEventListener('change', () => { if (rateSrc !== 'manual') { rate.value = ''; loadRate(date.value || today); } });
    loadRate(startDate);
    hint();
    const save = () => {
      [fA, fR, fG].forEach((f) => f.setError(''));
      const a = O().parseAmount(amount.value);
      const r = NG.rates.parse(rate.value);
      const g = O().parseAmount(got.value);
      if (a == null || isNaN(a) || !(a > 0)) { fA.setError('Сума — число більше за 0.'); return; }
      if (!(r > 0)) { fR.setError('Курс — число, напр., 44,85.'); return; }
      if (g == null || isNaN(g) || !(g > 0)) { fG.setError('Сума — число більше за 0.'); return; }
      const to = from.value === 'USD' ? 'UAH' : 'USD';
      K().exchange({ date: date.value || today, pot: pot.value, from: from.value, amount: a, to, toAmount: g, rate: r, rateSrc: rateSrc || 'manual', note: note.value.trim() });
      m.close();
      NG.ui.toast(`Записано: обмін у «${K().potLabel(pot.value)}» ${U.money(a, from.value)} → ${U.money(g, to)}.`);
    };
    const m = NG.ui.modal({
      title: 'Обмін валют', className: 'modal-form modal-narrow modal-exchange',
      text: 'Якщо для витрати немає потрібної валюти — міняєте за курсом дня (15.4). CRM запише, що в касі (резерві, чорному дні) однієї валюти стало менше, а іншої — більше.',
      body: h('form', { class: 'form', novalidate: true, onSubmit: (e) => { e.preventDefault(); save(); } },
        F.field({ label: 'Де міняємо', control: pot }).el, F.field({ label: 'Що на що', control: from }).el, hintEl,
        h('div', { class: 'form-grid' }, fA.el, fR.el, fG.el),
        h('div', { class: 'form-grid' }, F.field({ label: 'Дата', control: date }).el, F.field({ label: 'Примітка', control: note }).el),
        h('button', { type: 'submit', hidden: true, tabIndex: -1 })),
      footer: [NG.ui.button({ label: 'Скасувати', onClick: () => m.close() }), NG.ui.button({ label: 'Записати обмін', variant: 'primary', onClick: save })]
    });
  }
  async function undoExchange(x) {
    const ok = await NG.ui.confirm({ title: 'Скасувати обмін?', danger: true, confirmText: 'Скасувати запис', text: `${U.money(x.amount, x.from)} → ${U.money(x.toAmount, x.to)} (${U.dateShort(x.date)}). Запис лишиться в історії бази.` });
    if (ok) K().undoExchange(x);
  }

  // ---------- Рух каси (16.6) ----------
  function history() {
    const out = [];
    K().ledger().forEach((x) => {
      if (x.kind === 'exchange') return; // обмін — окремим рядком нижче
      out.push({ id: x.key, date: x.date, kind: x.kind, cur: x.cur, x, sum: x.in - x.out, grp: x.in >= x.out ? 'in' : 'out' });
    });
    K().closings().forEach((cl) => {
      out.push({ id: cl.id, date: cl.date, kind: 'close', cl, grp: 'close' });
      if (K().premiumsOf(cl).total > 0) out.push({ id: cl.id + '-prem', date: cl.date, kind: 'premium', cl, grp: 'out' });
    });
    K().exchanges().forEach((e) => out.push({ id: e.id, date: e.date, kind: 'exchange', e, grp: 'exchange' }));
    WL().transfers().forEach((t) => { if (t.from === 'kasa' || t.to === 'kasa') out.push({ id: t.id, date: t.date, kind: 'transfer', t, grp: 'transfer' }); });
    const rank = { start: 0, split: 1, refund: 2, expense: 3, exchange: 4, premium: 5, close: 6, transfer: 7 };
    return out.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || rank[b.kind] - rank[a.kind]);
  }
  const KIND = { start: 'Стартова каса', split: 'Частка каси', refund: 'Повернення клієнту', expense: 'Витрата каси', exchange: 'Обмін валют', close: 'Закриття місяця', premium: 'Премії', transfer: 'Передав' };
  function orderLink(id, k) {
    const o = id ? NG.store.get('orders', id) : null;
    if (!o) return null;
    return h('a', { href: '#/orders/' + o.id, class: 'move-order' }, O().title(o) + (k === 'theory' ? ' · теорія' : k === 'empirics' ? ' · емпірика' : ''));
  }
  function rowText(r) {
    const x = r.x;
    if (r.kind === 'start') return `стартові залишки (Е3-2) — надходження ${K().monthWord(String(r.date).slice(0, 7))} (Е3-37)`;
    if (r.kind === 'split') return [orderLink(x.orderId, x.k), has(x.out) ? ` — у касу ${U.money(x.in, x.cur)}, з них знижка на наукову з каси −${U.money(x.out, x.cur)} (11.1, 15.2)` : ''];
    if (r.kind === 'refund') return [orderLink(x.orderId, x.k), ` — помилка виконавця (14.6), віддав: ${who(x.payer)}${x.note ? ' · ' + x.note : ''}`];
    if (r.kind === 'expense') return [`${X().catLabel(x.cat)}${x.note ? ' — ' + x.note : ''}, заплатив ${who(x.payer)}`, x.orderId ? [' · ', orderLink(x.orderId)] : null];
    if (r.kind === 'exchange') { const e = r.e; return `${U.cap(K().potLabel(e.pot))}: ${U.money(e.amount, e.from)} → ${U.money(e.toAmount, e.to)} (курс ${NG.rates.text(e.rate)})${e.note ? ' · ' + e.note : ''}`; }
    if (r.kind === 'close') {
      const cl = r.cl;
      const v = (k, f) => both({ UAH: ((cl.cur || {}).UAH || {})[k] || 0, USD: ((cl.cur || {}).USD || {})[k] || 0 }, f);
      return `${U.cap(K().monthWord(cl.month, true))}, ${K().modeLabel(cl.mode)}: Марко ${v('marko')}, Назік ${v('nazik')}, чорний день ${v('blackDay')}, резерв ${v('reserve', pm)}`;
    }
    if (r.kind === 'transfer') { const t = r.t; return `${U.cap(who(t.from))} → ${FF().toName(t.to)}${t.note ? ' · ' + t.note : ''}`; }
    if (r.kind === 'premium') { const p = K().premiumsOf(r.cl); return `Закриття ${monthGen(r.cl.month)}: Маркові ${uah(p.marko)}, Назікові ${uah(p.nazik)}`; }
    return '';
  }
  function rowSum(r) {
    if (r.kind === 'close' || r.kind === 'exchange') return '';
    if (r.kind === 'premium') return '−' + uah(K().premiumsOf(r.cl).total);
    if (r.kind === 'transfer') return (r.t.to === 'kasa' ? '+' : '−') + U.money(r.t.amount, r.t.currency);
    return pm(r.sum, r.cur);
  }
  function historyBlock(draw) {
    const all = history().filter((r) => filter === 'all' || r.grp === filter);
    const list = all.slice(0, shown);
    const seg = h('div', { class: 'segmented move-filter', role: 'radiogroup', 'aria-label': 'Що показати' }, FILTERS.map((f) => h('button', {
      type: 'button', role: 'radio', class: f.id === filter ? 'is-active' : '', dataset: { value: f.id }, 'aria-checked': f.id === filter ? 'true' : 'false',
      onClick: () => { filter = f.id; shown = PAGE; draw(); }
    }, f.label)));
    let month = '';
    const rows = [];
    list.forEach((r) => {
      const mo = String(r.date || '').slice(0, 7);
      if (mo !== month) { month = mo; rows.push(h('div', { class: 'move-month' }, mo ? X().monthName(mo) : 'Без дати')); }
      rows.push(h('div', { class: 'move kasa-move', dataset: { kind: r.kind } },
        h('span', { class: 'move-date mono' }, U.dateShort(r.date)),
        h('span', { class: 'move-kind' }, KIND[r.kind]),
        h('span', { class: 'move-text' }, rowText(r)),
        h('span', { class: 'kasa-move-sum mono' }, rowSum(r),
          r.kind === 'exchange' ? h('button', { type: 'button', class: 'tag-x', title: 'Скасувати обмін', 'aria-label': 'Скасувати обмін', onClick: () => undoExchange(r.e) }, NG.icon('x', { size: 'sm' })) : null)));
    });
    return h('div', null, seg,
      rows.length ? h('div', { class: 'moves' }, rows) : h('p', { class: 'muted fin-empty' }, 'Ще нічого немає.'),
      all.length > shown ? NG.ui.button({ label: `Показати ще (${all.length - shown})`, size: 'sm', className: 'btn-quiet', onClick: () => { shown += PAGE; draw(); } }) : null);
  }

  // ---------- Сторінка ----------
  function render(container, route, tabs) {
    function draw() {
      const ready = NG.store.loaded('orders') && NG.store.loaded(WL().COL) && NG.store.loaded(NG.price.COL);
      const head = h('header', { class: 'page-head finance-head' },
        h('div', null, h('h1', { class: 'page-title' }, 'Фінанси'), h('p', { class: 'page-sub' }, 'Каса: резерв, чорний день і закриття місяця (15, 16.6, 16.7). Гривні й долари — окремо.')),
        h('div', { class: 'finance-actions' }, K().ready() ? NG.ui.button({ label: 'Обмін валют', icon: 'refresh', className: 'btn-quiet btn-exchange', onClick: openExchange }) : null));
      if (!ready) { NG.ui.mount(container, h('div', { class: 'finance finance-kasa' }, head, tabs, h('div', { class: 'empty-small' }, NG.icon('loader', { size: 'lg', className: 'spin' }), h('div', null, 'Завантажую…')))); return; }
      if (!K().ready()) {
        NG.ui.mount(container, h('div', { class: 'finance finance-kasa' }, head, tabs,
          NG.priceUi.emptyState('Відсотки розподілу каси й стартовий ліміт резерву потрапляють у CRM із файлу стартового вмісту «' + NG.startContent.FILE + '» (папка NewGen-CRM → startovyi-vmist).')));
        return;
      }
      const pend = K().pendingMonth();
      const last = K().lastClosing();
      NG.ui.mount(container, h('div', { class: 'finance finance-kasa' }, head, tabs,
        section('Каса, резерв і чорний день', potsBlock(draw), { note: '15.3, 16.6', className: 'fsec-pots' }),
        section('Закриття місяця', h('div', { class: 'kasa-closing' },
          premWaitNote(),
          pend ? closeCard(pend, draw) : previewCard(draw),
          last ? lastCard(last, draw) : null), { note: '16.7', className: 'fsec-close' }),
        section('Закриті місяці', closingsList(), { className: 'fsec-closings' }),
        section('Рух каси', historyBlock(draw), { className: 'fsec-kasa-moves' })));
    }
    draw();
    const offs = ['orders', WL().COL, NG.price.COL, X().COL].map((n) => NG.store.on(n, draw));
    document.addEventListener('ng:daychange', draw);
    return () => { offs.forEach((f) => f()); document.removeEventListener('ng:daychange', draw); };
  }

  NG.kasaUi = { render, openExchange, monthGen, premPart };
})(window.NG);
