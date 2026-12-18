/* ==========================================================================
   js/pages/templates-window.js — вікно «Шаблони повідомлень» з даними
   замовлення чи клієнта (ТЗ 21.2, 21.3, 21.4; завдання кроку 2 етапу 5,
   розділ 5.1): CRM підставляє дані замість [дужок], усе підставлене видно в
   полях і можна виправити, «Скопіювати» кладе в буфер готовий текст.
   Чим заповнити дужки — js/texts/fill.js; тексти — у базі (js/texts/templates.js).
   • Список — як у Налаштуваннях → «Шаблони»: двома групами, перед другою —
     «Для проблемних клієнтів» і примітка; «рекомендовано: …», «свій». З картки
     клієнта — лише 1, 10, 17, 18 і свої. На комп’ютері список ліворуч, шаблон
     праворуч; на телефоні — спершу список, після вибору — шаблон і «← Усі шаблони».
   • Шаблон: перемикач «Від Марти» / «Від Назіка» (спершу — Марко «Від Марти»,
     Назік «Від Назіка»; не запам’ятовується), «Що підставити» (поля спільні
     для обох версій), «Повідомлення» (підставлене — ледь помітно, порожні
     дужки — помітніше), «Скопіювати». Шаблони 8 і 15а — два тексти, у кожного
     своя «Скопіювати»; першим — той, що підходить замовленню.
   • Звідки відкривається (5.2): картка замовлення, картка клієнта, «Нагадати»
     на Головній (шаблон 5 з цим очікуванням), «Шаблон 10» у списку «Кому
     скоро курсова», «Змінити строк» (шаблон 15а з числами обраного варіанта).
   Вікно нічого не записує в базу (ні «скопійовано», ні «надіслано»).
   Етап 5, крок 2 (новий файл).
   Етап 5, крок 2а: поле «Пакет» шаблону 3 сховане й у гугл-опитувальника під ключ
   (x.noPkg — наукова або опитувальник).
   Оновлено: 17.12.2026 · Етап 5, крок 2а
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const F = () => NG.form;
  const T = () => NG.templates;
  const FL = () => NG.fill;
  const O = () => NG.orders;
  const W = () => NG.work;

  const CLIENT_TPLS = ['t1', 't10', 't17', 't18'];
  const NONE = 'Шаблонів ще немає. Вони приходять із файлу стартового вмісту: Налаштування → Копії → «Завантажити стартовий вміст».';
  const CHANGED = 'Дужки в цьому тексті змінено, тож CRM заповнила лише ті, які знає за назвою. Решту впиши сам або поверни стартовий текст у Налаштуваннях → «Шаблони».';
  const head = (t) => `${t.num}. ${t.title}`;

  /** Скопіювати простий текст у буфер (і запасний спосіб — виділити й скопіювати). */
  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; }
    } catch (e) { /* запасний спосіб нижче */ }
    const ta = h('textarea', { style: { position: 'fixed', left: '-9999px', top: '0', opacity: '0' }, readonly: true });
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }

  /** Порядок частин: 8 — «У межах пакета» першим, якщо правки керівника є в замовленні; 15а — за «Змінити строк». */
  function partOrder(t, x) {
    const n = t.parts.length;
    const idx = Array.from({ length: n }, (_, i) => i);
    if (n < 2) return idx;
    if (t.id === 't8') {
      const o = x.o;
      const rev = !!o && (W().hasAddon(o, 'revisions') || !!(o.free || {}).revisions);
      return rev ? [0, 1] : [1, 0];
    }
    if (t.id === 't15a' && x.term && !x.term.faster) return [1, 0];
    return idx;
  }

  /**
   * Відкрити вікно. opts — { order (замовлення чи id), client, tpl ('t5'), wait (id очікування), term ({ part, due, sum, faster }) }.
   */
  function open(opts0) {
    const opts = opts0 || {};
    const o = opts.order ? (typeof opts.order === 'string' ? NG.store.get('orders', opts.order) : NG.store.get('orders', opts.order.id) || opts.order) : null;
    const c = opts.client || (o ? O().clientOf(o) : null);
    const forClient = !o;
    const x = FL().context({ order: o, client: c, wait: opts.wait, term: opts.term });
    const me = NG.session.state.person;
    let who = me === 'nazik' ? 'nazik' : 'marta';
    const store = {}; // id шаблону → { vals, touched }
    let curId = null;

    const sub = o ? O().title(o) : c ? NG.clients.fullName(c) : '';
    const box = h('div', { class: 'tw' });
    const listEl = h('div', { class: 'tw-list', role: 'list' });
    const pane = h('div', { class: 'tw-pane', 'aria-live': 'polite' });

    if (!T().ready()) {
      const m0 = NG.ui.modal({
        title: 'Шаблони повідомлень', className: 'modal-form modal-tw',
        body: h('div', null, sub ? h('p', { class: 'tw-sub muted' }, sub) : null, h('p', { class: 'tw-none' }, NONE)),
        footer: [NG.ui.button({ label: 'Закрити', onClick: () => m0.close() })]
      });
      return m0;
    }

    const all = T().all();
    const list = all.list.filter((t) => !forClient || t.own || CLIENT_TPLS.includes(t.id));
    const byId = (id) => list.find((t) => t.id === id) || null;

    // ---------- Список ----------
    function drawList() {
      NG.ui.mount(listEl, all.groups.map((g) => {
        const items = list.filter((t) => t.group === g.id);
        if (!items.length) return null;
        return h('div', { class: 'tw-group', dataset: { group: g.id } },
          g.title ? h('div', { class: 'tw-group-title' }, g.title) : null,
          g.note ? h('div', { class: 'tw-group-note muted' }, g.note) : null,
          items.map((t) => h('button', {
            type: 'button', class: 'tw-row' + (t.id === curId ? ' is-on' : ''), role: 'listitem', dataset: { id: t.id, num: t.num },
            'aria-current': t.id === curId ? 'true' : null, onClick: () => pick(t.id)
          },
          h('span', { class: 'tw-row-name' }, h('span', { class: 'tw-row-num' }, t.num + '.'), ' ', t.title),
          h('span', { class: 'tw-row-meta' }, t.own ? h('span', { class: 'tag tag-plain tw-own' }, 'свій') : null, h('span', { class: 'muted' }, 'рекомендовано: ' + t.rec)))));
      }));
    }

    function pick(id) {
      curId = id;
      box.classList.add('is-picked');
      drawList();
      drawPane();
      const top = pane.closest('.modal');
      if (top && window.matchMedia && window.matchMedia('(max-width: 899px)').matches) top.scrollTop = 0;
    }

    // ---------- Поля й текст ----------
    /** Поля шаблону для поточної версії: { parts: [{ idx, label, mode, slots }], fields: [поле], name (є версія за назвою) }. */
    function layout(t) {
      const parts = partOrder(t, x).map((i) => Object.assign({ idx: i, label: (t.parts[i] || {}).label || '' }, FL().slotsFor(t, i, who, x)));
      const seen = new Set();
      const fields = [];
      const add = (s, parent) => {
        if (seen.has(s.key)) return;
        seen.add(s.key);
        fields.push(Object.assign({}, s, { parent: parent || null }));
      };
      parts.forEach((p) => p.slots.forEach((s) => { add(s); (s.nested || []).forEach((n) => add(n, s.key)); }));
      return { parts, fields, name: !t.own && parts.some((p) => p.mode === 'name') };
    }
    function stateOf(t) {
      if (!store[t.id]) store[t.id] = { vals: {}, touched: {} };
      return store[t.id];
    }
    /** Значення від CRM для полів, яких не правили вручну (по черзі: вибір — раніше за суму, що від нього залежить). */
    function recompute(L, st) {
      L.fields.forEach((f) => { if (!st.touched[f.key]) st.vals[f.key] = FL().compute(f, x, st.vals); });
    }

    function drawPane() {
      const t = byId(curId);
      if (!t) {
        NG.ui.mount(pane, h('p', { class: 'muted tw-empty' }, 'Обери шаблон зі списку.'));
        return;
      }
      const st = stateOf(t);
      const L = layout(t);
      recompute(L, st);
      const controls = {};
      const msgBox = h('div', { class: 'tw-msgs' });

      // Тексти повідомлення — частина за частиною
      function drawMsgs() {
        NG.ui.mount(msgBox, L.parts.map((p) => {
          const text = (t.parts[p.idx] || {})[who] || '';
          const r = FL().render(text, p.slots, st.vals, st.touched, x);
          const btn = NG.ui.button({ label: 'Скопіювати', icon: 'copy', className: 'btn-tw-copy', onClick: () => doCopy(r, btn) });
          return h('div', { class: 'tw-msg-part', dataset: { part: p.idx } },
            p.label ? h('div', { class: 'tw-msg-label' }, p.label) : null,
            h('div', { class: 'tw-msg', dataset: { part: p.idx } }, r.segs.map((s) => (s.t === 'text' ? s.s : h('span', { class: s.t === 'fill' ? 'tw-fill' : 'tw-gap' }, s.s)))),
            h('div', { class: 'tw-msg-actions' }, btn));
        }));
      }
      async function doCopy(r, btn) {
        const ok = await copyText(r.text);
        if (!ok) { NG.ui.toast('Не вдалося скопіювати: виділи текст і скопіюй вручну.', { type: 'error' }); return; }
        const span = btn.querySelector('span');
        if (span) {
          span.textContent = 'Скопійовано';
          setTimeout(() => { if (btn.isConnected) span.textContent = 'Скопіювати'; }, 2500);
        }
        NG.ui.toast(r.gaps.length ? `Скопійовано. У тексті лишилися дужки: ${r.gaps.join(', ')} — допиши перед надсиланням.` : 'Повідомлення скопійовано.', { type: 'success' });
      }

      /** Після зміни поля: значення від CRM для залежних полів і текст. */
      function changed(key, v, redrawFields) {
        st.vals[key] = v;
        st.touched[key] = true;
        recompute(L, st);
        Object.keys(controls).forEach((k) => { if (k !== key && !st.touched[k] && controls[k].set) controls[k].set(st.vals[k]); });
        if (redrawFields) drawFields();
        drawMsgs();
      }

      // Варіанти дужки-вибору — із самої дужки поточної версії
      const choiceOpts = (key) => {
        for (const p of L.parts) {
          const i = p.slots.findIndex((s) => s.key === key);
          if (i >= 0) {
            const b = T().brackets((t.parts[p.idx] || {})[who] || '')[i];
            if (b) return b.inner.split(' / ').map((y) => y.trim());
          }
        }
        return [];
      };
      const fieldsBox = h('div', { class: 'tw-fields form-grid' });
      function control(f) {
        const v = st.vals[f.key];
        if (f.kind === 'choice') {
          const opts = choiceOpts(f.key).map((label, i) => ({ id: String(i), label }));
          const seg = F().segmented({ value: v == null ? '' : String(v), options: opts, label: f.label, onChange: (id) => changed(f.key, Number(id), true) });
          controls[f.key] = { set: (nv) => { seg.value = nv == null ? '' : String(nv); } };
          const el = F().field({ label: f.label, control: seg, wide: true, className: 'tw-field tw-choice' }).el;
          el.dataset.key = f.key;
          return el;
        }
        if (f.kind === 'sentence') {
          const cb = F().checkbox({ label: f.label, checked: !!v });
          cb.input.addEventListener('change', () => changed(f.key, cb.input.checked, true));
          controls[f.key] = { set: (nv) => { cb.input.checked = !!nv; } };
          return h('div', { class: 'field field-wide tw-field tw-sentence', dataset: { key: f.key } }, cb);
        }
        if (f.kind === 'parts') {
          const avail = x.cancelParts();
          const names = { theory: 'теорія', empirics: 'емпірика' };
          const boxes = avail.map((p) => {
            const cb = F().checkbox({ label: names[p], checked: !!(v && v[p]) });
            cb.dataset.part = p;
            cb.input.addEventListener('change', () => {
              const nv = {};
              boxes.forEach((b) => { nv[b.dataset.part] = b.input.checked; });
              changed(f.key, nv, false);
            });
            return cb;
          });
          return h('div', { class: 'field field-wide tw-field tw-parts', dataset: { key: f.key } }, h('div', { class: 'field-label' }, f.label), h('div', { class: 'tw-parts-row' }, boxes));
        }
        // Значення: текст, посилання, число, дата, сума
        const date = f.input === 'date';
        const isMoney = f.input === 'money';
        const show = (nv) => (isMoney ? (nv == null || nv === '' ? '' : typeof nv === 'number' ? String(nv).replace('.', ',') : String(nv)) : nv == null ? '' : String(nv));
        const inp = F().input({
          type: date ? 'date' : 'text', name: 'tw-' + f.key, value: show(v), placeholder: date ? null : 'впиши сам',
          inputmode: isMoney || f.input === 'num' ? 'decimal' : f.input === 'url' ? 'url' : null, class: 'input' + (isMoney ? ' input-num' : '')
        });
        inp.value = show(v);
        inp.addEventListener('input', () => {
          let nv = inp.value;
          if (isMoney) { const n = O().parseAmount(nv); nv = nv.trim() === '' ? null : n != null && !isNaN(n) ? n : nv; }
          changed(f.key, nv, false);
          drawHint();
        });
        controls[f.key] = { set: (nv) => { if (document.activeElement !== inp) inp.value = show(nv); drawHint(); } };
        const fld = F().field({ label: f.label, control: inp, wide: !date && !isMoney && f.input !== 'num', className: 'tw-field tw-' + (f.input || 'text') });
        if (isMoney) {
          // Сума — число з валютою замовлення поруч
          const wrap = h('div', { class: 'tw-money' });
          fld.el.replaceChild(wrap, inp);
          wrap.append(inp, h('span', { class: 'tw-cur muted' }, (f.cur || x.cur) === 'USD' ? '$' : 'грн'));
        }
        // Підказка, де вписати, коли даних бракує (посилання, передоплата)
        const hintEl = h('div', { class: 'field-hint tw-hint' });
        fld.el.insertBefore(hintEl, fld.el.querySelector('.field-error'));
        function drawHint() {
          const txt = f.hint ? f.hint(x) : '';
          const empty = st.vals[f.key] == null || st.vals[f.key] === '';
          hintEl.textContent = txt && empty ? txt : '';
          hintEl.hidden = !(txt && empty);
        }
        drawHint();
        fld.el.dataset.key = f.key;
        return fld.el;
      }
      function drawFields() {
        Object.keys(controls).forEach((k) => delete controls[k]);
        const shownFields = L.fields.filter((f) => !(f.drop && x.noPkg) && !(f.parent && !st.vals[f.parent]));
        NG.ui.mount(fieldsBox, shownFields.map(control));
      }
      drawFields();
      drawMsgs();

      const verSeg = F().segmented({
        value: who, label: 'Версія', options: [{ id: 'marta', label: 'Від Марти' }, { id: 'nazik', label: 'Від Назіка' }],
        onChange: (v) => { who = v; drawPane(); }
      });
      verSeg.classList.add('tw-who');
      NG.ui.mount(pane,
        h('button', { type: 'button', class: 'link-btn tw-back', onClick: () => { box.classList.remove('is-picked'); drawList(); } }, NG.icon('arrowLeft', { size: 'sm' }), 'Усі шаблони'),
        h('div', { class: 'tw-head' },
          h('h3', { class: 'tw-title' }, head(t)),
          h('span', { class: 'tw-rec muted' }, 'рекомендовано: ' + t.rec)),
        verSeg,
        L.name ? h('div', { class: 'callout tw-changed' }, NG.icon('info', { size: 'sm' }), h('span', { class: 'callout-text' }, CHANGED)) : null,
        L.fields.length ? h('section', { class: 'tw-sec tw-sec-fields' }, h('h4', { class: 'tw-sec-title' }, 'Що підставити'), fieldsBox) : null,
        h('section', { class: 'tw-sec tw-sec-msg' }, h('h4', { class: 'tw-sec-title' }, 'Повідомлення'), msgBox),
        h('a', { class: 'tw-edit-link', href: '#/settings/shablony', onClick: () => m.close() }, 'Змінити текст шаблону — Налаштування → «Шаблони»'));
    }

    // Хто й для кого
    NG.ui.mount(box, h('div', { class: 'tw-cols' }, listEl, pane));
    const start = opts.tpl && byId(opts.tpl) ? opts.tpl : null;
    if (start) pick(start); else { drawList(); drawPane(); }

    const m = NG.ui.modal({
      title: 'Шаблони повідомлень', className: 'modal-form modal-tw',
      body: h('div', { class: 'tw-wrap' }, sub ? h('p', { class: 'tw-sub muted' }, sub) : null, box),
      footer: [NG.ui.button({ label: 'Закрити', className: 'btn-tw-close', onClick: () => m.close() })],
      onClose: () => {
        // Відкрили з іншого вікна («Змінити строк») — воно лишається, сторінка під ним не прокручується
        setTimeout(() => { if (document.querySelector('.overlay:not(.is-leaving)')) document.body.classList.add('no-scroll'); }, 0);
        if (opts.onClose) opts.onClose();
      }
    });
    return m;
  }

  NG.tplWindow = { open, copyText, CLIENT_TPLS };
})(window.NG);
