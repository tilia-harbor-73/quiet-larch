/* ==========================================================================
   js/pages/knowledge-premiums.js — База знань → «Премії» (ТЗ 19.1, 20;
   завдання кроку 4 етапу 5, розділ 7). Тут нічого не редагується: числа й
   суми — Налаштування → «Премії» (js/pages/settings-premiums.js).
   • Вступ: коли нараховуються й виплачуються премії (20.1, зміни Е5-33, Е5-36).
   • «Milestones»: умова, кому, «Зараз» (прогрес, нараховано, вимкнено), сума;
     пояснення, що й як рахується (Е5-4, Е5-5, Е5-25, Е5-32).
   • «Сильний місяць»: рівні, поточний місяць у середніх чеках (Е5-6, Е5-7,
     Е5-37, Е5-38).
   • «Нараховані премії»: чекають виплати (з «Коли виплата») і виплачені —
     за закриттями місяця; зняті не показуються.
   Розрахунки — js/money/premiums.js (NG.prem.state()). Перемальовується від
   змін налаштувань, замовлень, клієнтів і грошей.
   Етап 5, крок 4 (новий файл; вкладка була в knowledge-texts.js, крок 3).
   Оновлено: 19.12.2026 · Етап 5, крок 4
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const P = () => NG.premiums;
  const PR = () => NG.prem;
  const KB = () => NG.kb;
  const n0 = (v) => (v == null || v === '' || isNaN(Number(v)) ? 0 : Number(v));
  const num = (v) => U.num(n0(v), 0);
  const money = (v) => U.money(v, 'UAH');
  const name = (p) => (NG.dict.people[p] || {}).name || '';
  const COLLS = ['settings', 'orders', 'clients', 'money'];
  let paidOpen = false;

  /** «Зараз» для рядка milestone (7.2). */
  function nowCell(k, st) {
    const cur = st.cur;
    const ms = (cur.milestones || {})[k] || {};
    const n = n0(ms.n);
    if (!P().isOn(cur, k)) return 'вимкнено';
    const F = st.F;
    const recs = st.recs.filter((r) => r.kind === k);
    const got = (r) => `нараховано ${U.dateShort(r.date)}`;
    if (/^closed\d$/.test(k) || k === 'regulars') {
      const r = recs[0];
      if (r) return got(r);
      return `${k === 'regulars' ? F.regulars : F.closed.length} з ${n}`;
    }
    if (k === 'noLate' || k === 'grades') {
      return `серія: ${st.plan.counters[k] || 0} з ${n}` + (recs.length ? ` · премій: ${recs.length}` : '');
    }
    if (k === 'referrals') {
      const m = PR().thisMonth(st.S.today);
      const c = F.refDays.filter((d) => d.slice(0, 7) === m).length;
      return `${P().monthNom(Number(m.slice(5, 7)))}: ${c} з ${n}` + (recs.length ? ` · премій: ${recs.length}` : '');
    }
    if (k === 'brought' || k === 'executed') {
      return ['marko', 'nazik'].map((p) => {
        const r = recs.find((x) => x.who === p);
        return r ? `${name(p)} — ${got(r)}` : `${name(p)} ${(F[k][p] || []).length} з ${n}`;
      }).join(' · ');
    }
    return '';
  }

  function milestonesPart(st) {
    const cur = st.cur;
    const ms = cur.milestones || {};
    return [
      h('h3', { class: 'kb-sub' }, 'Milestones'),
      h('div', { class: 'table-scroll' }, h('table', { class: 'kb-table kb-milestones' },
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Milestone'), h('th', { scope: 'col' }, 'Кому'), h('th', { scope: 'col' }, 'Зараз'), h('th', { scope: 'col', class: 'num' }, 'Премія, грн'))),
        h('tbody', null, P().MILESTONES.filter((k) => ms[k]).map((k) => h('tr', { class: P().isOn(cur, k) ? '' : 'is-off', dataset: { key: k } },
          h('td', null, P().milestoneLabel(k, n0(ms[k].n))), h('td', null, P().whom(k)),
          h('td', { class: 'kbp-now' }, nowCell(k, st)), h('td', { class: 'num mono' }, num(ms[k].sum))))))),
      h('p', { class: 'kb-note muted' }, 'Рахуються закриті замовлення — курсові, дипломи й наукові, і особистих клієнтів Марка теж. Гугл-опитувальники в преміях не рахуються.'),
      h('p', { class: 'kb-note muted' }, 'Один раз: закриті замовлення (кожен поріг), постійні клієнти, «привів клієнтів» і «закрив робіт як виконавець» (кожному свій раз). Щоразу: серії «поспіль» — після премії лічильник починається з нуля — і рекомендації за місяць.'),
      h('p', { class: 'kb-note muted' }, 'Без простроченого дедлайну — здано не пізніше дедлайну; у бакалаврській і магістерській із двома частинами — і теорію, і всю роботу. Прострочене замовлення обнуляє серію.'),
      h('p', { class: 'kb-note muted kbp-excellent' }, `Відмінна оцінка — ${U.num(cur.excellentPct)}% і більше від максимуму. Замовлення без оцінки серію не рве й не рахується; оцінки йдуть у тому порядку, в якому їх вписано.`),
      h('p', { class: 'kb-note muted' }, 'Постійний клієнт для премії — 3 і більше замовлень без гугл-опитувальників.')
    ];
  }

  function strongPart(st) {
    const cur = st.cur;
    const s = cur.strong || {};
    const months = n0(s.avgMonths);
    const table = h('div', { class: 'table-scroll' }, h('table', { class: 'kb-table kb-strong' + (P().strongOn(cur) ? '' : ' is-off') },
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Рівень місяця'), h('th', { scope: 'col' }, 'Закритих робіт'), h('th', { scope: 'col' }, 'Поріг доходу'), h('th', { scope: 'col', class: 'num' }, 'Премія кожному, грн'))),
      h('tbody', null, P().LEVELS.filter((l) => s[l.id]).map((l) => {
        const n = n0(s[l.id].n);
        return h('tr', { dataset: { key: l.id } }, h('td', null, l.label), h('td', { class: 'mono' }, n + '+'), h('td', null, n + ' × середній чек'), h('td', { class: 'num mono' }, num(s[l.id].sum)));
      }))));
    const out = [h('h3', { class: 'kb-sub' }, 'Сильний місяць'), table,
      h('p', { class: 'kb-note muted' }, `За місяць треба закрити й отримати оплату за N робіт, і дохід має бути не менший за N × середній чек за останні ${months} ${U.plural(months, ['місяць', 'місяці', 'місяців'])}. Нараховується лише найвищий досягнутий рівень.`)];
    if (!P().strongOn(cur)) { out.push(h('p', { class: 'kb-note kbp-strong-off' }, 'Сильний місяць вимкнено.')); return out; }
    const nw = st.now;
    const m = P().monthNom(Number(nw.month.slice(5, 7)));
    const usdP = nw.avg.USD.src === 'price';
    const uahP = nw.avg.UAH.src === 'price';
    const note = usdP && uahP ? ' (з прайсу — закритих робіт у цій валюті ще не було)' : usdP ? ' ($ — з прайсу)' : uahP ? ' (грн — з прайсу)' : '';
    out.push(
      h('p', { class: 'kb-note muted' }, 'Дохід рахується в середніх чеках: дохід у доларах ÷ середній чек у доларах + дохід у гривнях ÷ середній чек у гривнях. Оплата гривнями за роботу з ціною в доларах — це дохід у доларах.'),
      h('p', { class: 'kb-note kbp-month', dataset: { k: String(nw.K), level: nw.level || '' } },
        `${U.cap(m)}: закрито й оплачено ${nw.K} ${U.plural(nw.K, ['роботу', 'роботи', 'робіт'])}; дохід — ${U.num(Math.round(nw.D * 10) / 10, 1)} середнього чека. Середній чек — ${U.money(Math.round(nw.avg.USD.v), 'USD')} і ${money(Math.round(nw.avg.UAH.v))}${note}.`),
      h('p', { class: 'kb-note muted' }, `Середній чек — за ${months} останні ${U.plural(months, ['місяць', 'місяці', 'місяців'])}, у яких такі роботи були. Премія за місяць нараховується після його кінця — за найвищий досягнутий рівень.`),
      h('p', { class: 'kb-note muted' }, 'Робота рахується в тому місяці, коли її закрито, а гроші — коли їх оплачено: став «закрито» в місяці оплати.'));
    return out;
  }

  /** «Коли виплата» (7.5): у найближчому закритті — або «закриття [червня 2028]». */
  function whenPaid(r, cur) {
    const near = (NG.kasa.pendingMonth && NG.kasa.pendingMonth()) || PR().thisMonth();
    if (String(r.date || '') <= PR().bound(near, cur.payoutMonth)) return 'у найближчому закритті';
    const pm = PR().payMonthFor(r.date, cur.payoutMonth);
    return `закриття ${P().monthGen(Number(pm.slice(5, 7)))} ${pm.slice(0, 4)}`;
  }
  const cell = (v) => h('td', { class: 'num mono' }, n0(v) ? num(v) : '—');

  function accruedPart(st) {
    const cur = st.cur;
    const out = [h('h3', { class: 'kb-sub' }, 'Нараховані премії')];
    const recs = st.recs;
    if (!recs.length) { out.push(h('p', { class: 'muted kbp-none' }, 'Ще жодної премії.')); return out; }
    const wait = recs.filter((r) => (r.st === 'waiting' || r.st === 'partial') && r.restTotal > 0.004)
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.id).localeCompare(String(a.id)));
    if (wait.length) {
      const tm = wait.reduce((s, r) => s + r.rest.marko, 0);
      const tn = wait.reduce((s, r) => s + r.rest.nazik, 0);
      out.push(h('p', { class: 'kbp-wait-head' }, h('b', null, `Чекають виплати — ${money(tm + tn)}`), `: Маркові ${money(tm)}, Назікові ${money(tn)}`),
        h('div', { class: 'table-scroll' }, h('table', { class: 'kb-table kbp-wait' },
          h('thead', null, h('tr', null, ['Дата', 'За що', 'Маркові, грн', 'Назікові, грн', 'Коли виплата'].map((x, i) => h('th', { scope: 'col', class: i === 2 || i === 3 ? 'num' : '' }, x)))),
          h('tbody', null, wait.map((r) => h('tr', { dataset: { id: r.id, st: r.st } },
            h('td', { class: 'mono' }, U.dateShort(r.date)),
            h('td', null, h('div', null, PR().labelOf(r)), r.st === 'partial' ? h('div', { class: 'muted kbp-part' }, `виплачено ${num(r.paid.marko + r.paid.nazik)} з ${num(r.total)} грн`) : null),
            cell(r.rest.marko), cell(r.rest.nazik),
            h('td', { class: 'kbp-when' }, whenPaid(r, cur))))))));
    }
    // Виплачені — за закриттями місяця (згорнуто)
    const byClose = new Map();
    recs.forEach((r) => (r.closings || []).forEach((cl) => {
      const x = ((cl.premiums || {}).list || []).find((y) => y.id === r.id);
      if (!x) return;
      if (!byClose.has(cl.id)) byClose.set(cl.id, { cl, rows: [] });
      byClose.get(cl.id).rows.push({ r, x });
    }));
    const groups = Array.from(byClose.values()).sort((a, b) => b.cl.month.localeCompare(a.cl.month));
    if (groups.length) {
      const det = h('details', { class: 'kbp-paid', open: paidOpen },
        h('summary', null, `Виплачені (${groups.reduce((s, g) => s + g.rows.length, 0)})`),
        groups.map((g) => {
          const pm = NG.kasa.premiumsOf(g.cl);
          return h('div', { class: 'kbp-paid-group', dataset: { month: g.cl.month } },
            h('p', { class: 'kbp-paid-head' }, h('b', null, `Закриття ${P().monthGen(Number(g.cl.month.slice(5, 7)))} ${g.cl.month.slice(0, 4)} · ${U.dateShort(g.cl.date)}`),
              `: Маркові ${money(pm.marko)}, Назікові ${money(pm.nazik)}`),
            h('div', { class: 'table-scroll' }, h('table', { class: 'kb-table kbp-paid-table' },
              h('thead', null, h('tr', null, ['Дата', 'За що', 'Маркові, грн', 'Назікові, грн'].map((x, i) => h('th', { scope: 'col', class: i > 1 ? 'num' : '' }, x)))),
              h('tbody', null, g.rows.map(({ r, x }) => h('tr', { dataset: { id: r.id } },
                h('td', { class: 'mono' }, U.dateShort(r.date)),
                h('td', null, h('div', null, PR().labelOf(r)), x.part ? h('div', { class: 'muted kbp-part' }, `частина: ${num(n0(x.marko) + n0(x.nazik))} з ${num(r.total)} грн`) : null),
                cell(x.marko), cell(x.nazik)))))));
        }));
      det.addEventListener('toggle', () => { paidOpen = det.open; });
      out.push(det);
    }
    return out;
  }

  function content() {
    if (!NG.store.loaded('settings') || (!NG.store.synced('settings') && !P().ready()) || !NG.store.loaded('money') || !NG.store.loaded('orders')) return KB().loading();
    if (!P().ready()) return KB().empty('star', 'Премій ще немає. Вони приходять із файлу стартового вмісту: Налаштування → Копії → «Завантажити стартовий вміст».', null, 'kb-premiums-empty');
    const st = PR().state();
    const c = st.cur;
    const g = P().monthGen(c.payoutMonth);
    return [
      h('p', { class: 'rem-intro kb-intro' }, `Премії нараховуються, щойно умову виконано, а виплачуються раз на рік — під час закриття ${g}: усі, нараховані до кінця ${g}. Премія — витрата спільної каси. Якщо резерв не заповнений або вільних гривень каси не вистачає, премії (чи їхня решта) чекають наступних закриттів.`),
      milestonesPart(st),
      strongPart(st),
      accruedPart(st),
      h('p', { class: 'kb-note kbp-settings' }, h('a', { href: '#/settings/premii', class: 'kbp-link' }, 'Змінити числа й суми — Налаштування → «Премії»'))
    ];
  }

  function render() {
    const box = h('div', { class: 'kb-tab kb-premiums' });
    let sig = null;
    const draw = () => {
      const ok = ['settings', 'money', 'orders'].every((n) => NG.store.loaded(n)) && P().ready();
      const s = JSON.stringify([COLLS.map((n) => [NG.store.loaded(n), NG.store.synced(n)]), ok ? memoSig() : null, NG.kasa.pendingMonth ? NG.kasa.pendingMonth() : '']);
      if (s === sig) return;
      sig = s;
      NG.ui.mount(box, content());
    };
    const memoSig = () => {
      const st = PR().state();
      return JSON.stringify([st.recs.map((r) => [r.id, r.st, r.restTotal, r.date, r.level || '']), st.plan.counters, st.F.closed.length, st.F.regulars, st.F.refDays.length,
        st.F.brought, st.F.executed, st.now ? [st.now.K, st.now.D, st.now.level] : null, st.cur || null]);
    };
    draw();
    const offs = COLLS.map((n) => NG.store.on(n, draw));
    const onDay = () => { sig = null; draw(); };
    document.addEventListener('ng:daychange', onDay);
    box._destroy = () => { offs.forEach((f) => f()); document.removeEventListener('ng:daychange', onDay); };
    box._redraw = () => { sig = null; draw(); };
    return box;
  }

  NG.kbPremiums = { render, nowCell, whenPaid };
})(window.NG);
