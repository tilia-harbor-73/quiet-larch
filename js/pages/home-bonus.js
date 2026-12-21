/* ==========================================================================
   js/pages/home-bonus.js — блок Головної «До наступної премії» (ТЗ 4.10, 4.11,
   2.3, 2.5; макети dyzain-golovna-kompiuter.png і dyzain-golovna-telefon.png;
   завдання кроку 4 етапу 5, розділ 6). Розрахунки — js/money/premiums.js.
   • Найближчий milestone з усіх увімкнених, які ще можна взяти: найбільша
     частка «є ÷ треба» (однаково — той, що вище в таблиці 20.2): «18/25
     закритих замовлень · ще 7», клітинки (до 30) або суцільна смужка;
     праворуч від назви — «по 500 грн кожному» («500 грн тобі» — привів і
     «як виконавець», свої лічильники того, хто увійшов).
   • «Нараховано до червневої виплати» — усі премії, що чекають виплати
     (посилання в Базу знань → «Премії»).
   • «Сильний місяць · жовтень» — закрито й оплачено K робіт і три картки
     рівнів: акцентним кольором — лише найвищий досягнутий (за нього й буде
     премія, Е5-40), нижчі досягнуті — звичайні, «5+ робіт»; у першого
     недосягнутого — «ще N роботи» чи «ще 1,4 чека доходу» і смужка;
     досягнуто золотий — виділено лише його, смужки немає.
   • Телефон (до 599 px): коротші підписи, без карток рівнів.
   Блок малює js/pages/home.js (shell, згортання, порядок — js/home/model.js).
   Етап 5, крок 4 (новий файл). Правка Е5-40 (21.12.2026): виділено лише
   найвищий досягнутий рівень (клас is-top; is-reached — лише позначка).
   Оновлено: 21.12.2026 · Етап 5, крок 4 (Е5-40)
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const P = () => NG.premiums;
  const PR = () => NG.prem;
  const me = () => NG.session.state.person;
  const n0 = (v) => (v == null || v === '' || isNaN(Number(v)) ? 0 : Number(v));
  const money = (v) => U.money(v, 'UAH');
  const dat = (p) => (p === 'marko' ? 'Маркові' : 'Назікові');
  const other = (p) => (p === 'marko' ? 'nazik' : 'marko');
  const EPS = 1e-6;
  const CELLS_MAX = 30;
  // Підписи під числом (6, таблиця «Вид — Підпис»)
  function caption(kind, month) {
    if (/^closed\d$/.test(kind)) return 'закритих замовлень';
    if (kind === 'noLate') return 'замовлень поспіль без прострочки';
    if (kind === 'grades') return 'відмінних оцінок поспіль';
    if (kind === 'regulars') return 'постійних клієнтів';
    if (kind === 'referrals') return 'рекомендацій за ' + P().monthNom(Number(month.slice(5, 7)));
    if (kind === 'brought') return 'клієнтів привів ти';
    if (kind === 'executed') return 'робіт закрив ти як виконавець';
    return '';
  }
  /** Текст лише для комп’ютера / лише для телефона. */
  const dOnly = (...c) => h('span', { class: 'hbn-d' }, ...c);
  const mOnly = (...c) => h('span', { class: 'hbn-m' }, ...c);

  /** Найближчий milestone (6): { kind, have, need, sum, own, month } або null — узяти нічого. */
  function nearest(st, p) {
    const cur = st.cur;
    const ms = cur.milestones || {};
    const live = st.plan.live;
    const F = st.F;
    const on = (k) => P().isOn(cur, k) && n0(ms[k].n) > 0;
    const month = PR().thisMonth(st.S.today);
    const out = [];
    const add = (kind, have, extra) => out.push(Object.assign({ kind, have, need: n0(ms[kind].n), sum: n0(ms[kind].sum), idx: P().MILESTONES.indexOf(kind) }, extra || {}));
    // Пороги — лише найменший ще не нарахований
    const th = P().MILESTONES.filter((k) => /^closed\d$/.test(k) && on(k) && !live.has(PR().pid(k))).sort((a, b) => n0(ms[a].n) - n0(ms[b].n) || P().MILESTONES.indexOf(a) - P().MILESTONES.indexOf(b));
    if (th.length) add(th[0], F.closed.length);
    if (on('noLate')) add('noLate', st.plan.counters.noLate || 0);
    if (on('grades')) add('grades', st.plan.counters.grades || 0);
    if (on('regulars') && !live.has(PR().pid('regulars'))) add('regulars', F.regulars);
    if (on('referrals') && !live.has(PR().pid('referrals', month))) add('referrals', F.refDays.filter((d) => d.slice(0, 7) === month).length, { month });
    ['brought', 'executed'].forEach((k) => { if (on(k) && !live.has(PR().pid(k, p))) add(k, (F[k][p] || []).length, { own: true }); });
    if (!out.length) return null;
    out.forEach((x) => { x.ratio = x.need > 0 ? x.have / x.need : 0; });
    out.sort((a, b) => b.ratio - a.ratio || a.idx - b.idx);
    return out[0];
  }

  function cells(have, need) {
    const got = Math.max(0, Math.min(have, need));
    if (need <= CELLS_MAX) {
      return h('div', { class: 'hbn-cells', role: 'img', 'aria-label': `${got} з ${need}`, style: { '--cells': String(need) } },
        Array.from({ length: need }, (_, i) => h('span', { class: 'hbn-cell' + (i < got ? ' is-on' : '') })));
    }
    return h('div', { class: 'hbn-line', role: 'img', 'aria-label': `${got} з ${need}` }, h('span', { style: { width: (need ? got / need * 100 : 0).toFixed(1) + '%' } }));
  }

  /** Сума «нараховано до виплати»: «250 грн кожному», «тобі 750 грн · Назікові 250 грн», «поки нічого». */
  function accruedText(p) {
    const w = PR().waitingTotals();
    if (w.total < 0.005) return [h('span', { class: 'hbn-none' }, 'поки нічого')];
    if (Math.abs(w.marko - w.nazik) < 0.005) return [h('b', null, money(w.marko)), ' кожному'];
    const o = other(p);
    return ['тобі ', h('b', null, money(w[p])), ` · ${dat(o)} `, h('b', null, money(w[o]))];
  }

  /** Сильний місяць поточного місяця: рядок і картки рівнів (на телефоні — один рядок). */
  function strongPart(st) {
    const cur = st.cur;
    if (!P().strongOn(cur)) return null;
    const s = st.now;
    const lv = cur.strong || {};
    const levels = P().LEVELS.filter((l) => lv[l.id] && n0(lv[l.id].n) > 0).map((l) => {
      const n = n0(lv[l.id].n);
      return { id: l.id, label: l.label, n, sum: n0(lv[l.id].sum), reached: s.K >= n && s.D >= n - EPS };
    });
    const next = levels.find((l) => !l.reached) || null;
    const top = levels.filter((l) => l.reached).pop() || null;
    const month = P().monthNom(Number(s.month.slice(5, 7)));
    const works = (n) => `${n} ${U.plural(n, ['робота', 'роботи', 'робіт'])}`;
    const roundUp1 = (v) => Math.ceil(Math.max(0, v) * 10 - 1e-9) / 10;
    const dText = U.num(Math.round(s.D * 10) / 10, 1);
    const avgText = `${U.money(Math.round(s.avg.USD.v), 'USD')} і ${money(Math.round(s.avg.UAH.v))}`;
    const tip = `Закрито й оплачено ${s.K} ${U.plural(s.K, ['роботу', 'роботи', 'робіт'])}; дохід місяця — ${dText} середнього чека (середній чек — ${avgText}).`;
    // Телефон: «7 робіт · до срібного ще 3» / «… — дохід» / «20 робіт · золотий рівень»
    let phone;
    if (!next) phone = `${works(s.K)} · ${top ? top.label : ''} рівень`;
    else if (s.K < next.n) phone = `${works(s.K)} · до ${P().levelGen(next.id)} ще ${next.n - s.K}`;
    else phone = `${works(s.K)} · до ${P().levelGen(next.id)} — дохід`;
    const cards = h('div', { class: 'hbn-levels hbn-d', title: tip, dataset: { k: String(s.K), d: String(Math.round(s.D * 1000) / 1000) } }, levels.map((l) => {
      let second;
      let bar = null;
      if (l.reached) second = `${l.n}+ ${U.plural(l.n, ['робота', 'роботи', 'робіт'])}`;
      else if (l === next) {
        second = s.K < l.n ? `ще ${works(l.n - s.K)}` : `ще ${U.num(roundUp1(l.n - s.D), 1)} чека доходу`;
        const pr = Math.max(0, Math.min(1, Math.min(s.K / l.n, s.D / l.n)));
        bar = h('span', { class: 'hbn-lvl-bar', 'aria-hidden': 'true' }, h('span', { style: { width: (pr * 100).toFixed(1) + '%' } }));
      } else second = `${l.n}+ ${U.plural(l.n, ['робота', 'роботи', 'робіт'])}`;
      // Акцентний колір — лише в найвищого досягнутого (is-top, Е5-40); is-reached — позначка без власного вигляду
      return h('div', { class: 'hbn-lvl' + (l.reached ? ' is-reached' : '') + (top && l.id === top.id ? ' is-top' : '') + (l === next ? ' is-next' : ''), dataset: { level: l.id } },
        h('div', { class: 'hbn-lvl-name' }, l.label), h('div', { class: 'hbn-lvl-need' }, second), h('div', { class: 'hbn-lvl-sum' }, `${U.num(l.sum)} грн`), bar);
    }));
    return [
      h('div', { class: 'hbn-row hbn-strong', title: tip },
        h('span', { class: 'hbn-row-label' }, dOnly(`Сильний місяць · ${month}`), mOnly('Сильний місяць')),
        h('span', { class: 'hbn-row-val' }, dOnly(h('b', null, String(s.K)), ' ' + U.plural(s.K, ['закрита робота', 'закриті роботи', 'закритих робіт'])), mOnly(phone))),
      cards
    ];
  }

  /** Блок: shell — з js/pages/home.js (згортання, назва). */
  function block(f, shell) {
    const p = me();
    const ready = NG.store.loaded('settings') && NG.store.loaded('money');
    let near = null;
    let st = null;
    if (ready && P().ready()) {
      st = PR().state();
      near = nearest(st, p);
    }
    const tools = near ? h('span', { class: 'hbn-each' }, near.own
      ? [h('b', null, money(near.sum)), ' тобі']
      : [dOnly('по ', h('b', null, money(near.sum)), ' кожному'), mOnly('по ', h('b', null, money(near.sum)))]) : null;
    return shell('bonus', {
      card: true,
      tools,
      body: () => {
        if (!ready) return h('p', { class: 'muted hb-empty' }, 'Завантажую премії…');
        if (!P().ready()) return h('p', { class: 'muted hb-empty hbn-nostart' }, 'Премії з’являться після стартового вмісту (Налаштування → Копії).');
        const cur = st.cur;
        const top = near ? h('div', { class: 'hbn-near', dataset: { kind: near.kind } },
          h('div', { class: 'hbn-num-row' },
            h('span', { class: 'hbn-num' }, String(near.have)), h('span', { class: 'hbn-of' }, '/' + near.need),
            h('span', { class: 'hbn-cap' }, caption(near.kind, near.month || ''), dOnly(` · ще ${Math.max(0, near.need - near.have)}`))),
          cells(near.have, near.need))
          : h('p', { class: 'hbn-all muted' }, 'Усі milestones узято або вимкнено.');
        const adj = P().monthAdj(cur.payoutMonth);
        return h('div', { class: 'hbn' }, top,
          h('div', { class: 'hbn-rows' },
            h('a', { class: 'hbn-row hbn-acc', href: '#/knowledge/premii', dataset: { key: 'bonus-acc' } },
              h('span', { class: 'hbn-row-label' }, dOnly(`Нараховано до ${adj} виплати`), mOnly(`До ${adj} виплати`)),
              h('span', { class: 'hbn-row-val' }, accruedText(p))),
            strongPart(st)));
      }
    });
  }

  NG.homeBonus = { block, nearest, caption, cells, strongPart };
})(window.NG);
