/* ==========================================================================
   js/pages/home-settings.js — вікно «Налаштувати Головну» (ТЗ 4.11, 25;
   макет dyzain-nalashtuvannia-vyhliadu.png): кожен вмикає й вимикає блоки і
   перетягуванням міняє їхній порядок; «Як було спочатку» повертає
   стандартний вигляд (усі блоки, порядок за замовчуванням, нічого не
   згорнуто). Зміни зберігаються одразу — у people/{я}.home (js/home/model.js),
   тож так само виглядає і на телефоні; «Готово» закриває вікно.
   Перетягувати можна мишкою й пальцем (за ⋮⋮), а з клавіатури — стрілками
   вгору й униз на ⋮⋮. Відкривається кнопкою на Головній і з Налаштувань →
   «Вигляд». Блоки наступних етапів з’являться тут разом зі своїми розділами.
   Етап 5, крок 3: примітка — привітання й цитата дня завжди вгорі (4.11: вони
   не вимикаються, тож у списку блоків їх немає).
   Оновлено: 18.12.2026 · Етап 5, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const HM = () => NG.home;
  let open = null;

  function openDialog() {
    if (open) return open;
    let draft = HM().prefs();
    let timer = null;
    const list = h('div', { class: 'hs-list', role: 'list', 'aria-label': 'Блоки Головної' });
    const resetBtn = NG.ui.button({ label: 'Як було спочатку', className: 'hs-reset', onClick: resetAll });
    const status = h('p', { class: 'hs-note' }, 'Привітання й цитата дня завжди вгорі. Кожен блок, крім цифр дня, також згортається стрілкою біля назви.');

    /** Зберегти (кілька швидких змін поспіль — одним записом). */
    function commit(now) {
      clearTimeout(timer);
      const go = () => { timer = null; HM().save(draft); };
      if (now) go(); else timer = setTimeout(go, 400);
      resetBtn.disabled = HM().isDefault(draft);
    }
    function resetAll() {
      draft = HM().defaults();
      draw();
      commit(true);
      const first = list.querySelector('.hs-grip');
      if (first) first.focus();
    }

    function orderFromDom() {
      draft = Object.assign({}, draft, { order: Array.from(list.children).map((r) => r.dataset.block) });
      commit();
    }

    // ---------- Перетягування (мишка й палець) ----------
    function drag(row, grip, e) {
      if (e.button != null && e.button !== 0) return;
      e.preventDefault();
      const id = e.pointerId;
      row.classList.add('is-drag');
      const before = Array.from(list.children).map((r) => r.dataset.block).join();
      const move = (ev) => {
        if (ev.pointerId !== id) return;
        const y = ev.clientY;
        const others = Array.from(list.children).filter((r) => r !== row);
        let next = null;
        for (const r of others) {
          const b = r.getBoundingClientRect();
          if (y < b.top + b.height / 2) { next = r; break; }
        }
        if (next) { if (row.nextElementSibling !== next) list.insertBefore(row, next); } else if (list.lastElementChild !== row) list.appendChild(row);
      };
      // Слухаємо все вікно: рядок під час перетягування переставляється, і браузер
      // перестає надсилати події саме йому
      const up = (ev) => {
        if (ev.pointerId !== id) return;
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        row.classList.remove('is-drag');
        if (Array.from(list.children).map((r) => r.dataset.block).join() !== before) orderFromDom();
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    }
    // ---------- Клавіатура: ↑ ↓ на ⋮⋮ ----------
    function keys(row, grip, e) {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      if (e.key === 'ArrowUp' && row.previousElementSibling) list.insertBefore(row, row.previousElementSibling);
      else if (e.key === 'ArrowDown' && row.nextElementSibling) list.insertBefore(row.nextElementSibling, row);
      else return;
      grip.focus();
      orderFromDom();
    }

    function rowEl(id) {
      const b = HM().block(id);
      const on = !draft.off.includes(id);
      const grip = h('button', {
        type: 'button', class: 'hs-grip', 'aria-label': `Перетягнути «${b.title}» (стрілки вгору й униз)`, title: 'Перетягни, щоб змінити порядок'
      }, NG.icon('grip'));
      const sw = h('button', {
        type: 'button', class: 'switch', role: 'switch', 'aria-checked': on ? 'true' : 'false', 'aria-label': b.title,
        onClick: () => {
          const now = draft.off.includes(id);
          draft = Object.assign({}, draft, { off: now ? draft.off.filter((x) => x !== id) : draft.off.concat(id) });
          sw.setAttribute('aria-checked', now ? 'true' : 'false');
          row.classList.toggle('is-off', !now);
          commit(true);
        }
      });
      const row = h('div', { class: 'hs-row' + (on ? '' : ' is-off'), role: 'listitem', dataset: { block: id } },
        grip,
        h('span', { class: 'hs-text' }, h('span', { class: 'hs-title' }, b.title), h('span', { class: 'hs-desc' }, b.desc)),
        sw);
      grip.addEventListener('pointerdown', (e) => drag(row, grip, e));
      grip.addEventListener('keydown', (e) => keys(row, grip, e));
      return row;
    }

    function draw() {
      NG.ui.mount(list, draft.order.map(rowEl));
      resetBtn.disabled = HM().isDefault(draft);
    }
    draw();

    const done = NG.ui.button({ label: 'Готово', variant: 'primary', className: 'hs-done', onClick: () => m.close() });
    const m = NG.ui.modal({
      title: 'Налаштувати Головну',
      text: 'Увімкни потрібні блоки і перетягни їх у зручному порядку. Це бачиш лише ти.',
      body: h('div', { class: 'hs' }, list, status),
      footer: [resetBtn, done],
      className: 'modal-home',
      onClose: () => { if (timer) commit(true); open = null; }
    });
    open = m;
    return m;
  }

  NG.homeSettings = { open: openDialog };
})(window.NG);
