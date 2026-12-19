/* ==========================================================================
   js/texts/quotes.js — цитати як дані й цитата дня (ТЗ 22.1–22.2, 4.1, 4.9;
   «Вирішив будівник» є і ж кроку 3 етапу 5). Лише дані й розрахунки, без
   екранів: екрани — Головна (js/pages/home.js) і Налаштування → «Цитати»
   (js/pages/settings-quotes.js).

   Тексти цитат у коді сайту не лежать (ТЗ 3.6): стартові 100 (додаток Б)
   приходять у документ settings/quotes із файлу стартового вмісту етапу 5.
   Документ settings/quotes:
   • items[id] = { n, text, author } — стартові (id q001…q100); у вірші
     рядки розділено « / » (так записано в додатку Б). Свої: id — 'q' +
     випадковий рядок (два одночасні «Додати» не затирають одне одного),
     ще own: true, by, at. Змінена — editedAt, editedBy. Видалена —
     deletedAt, deletedBy (номер n лишається зайнятим: новий — наступний
     після найбільшого, і видаленого теж). Запис — по полю (items.<id>…).
   • history — стартовий вміст, відновлення з копії, quote-add (додав),
     quote-edit (змінив — з текстом і автором «до»), quote-delete (видалив —
     з текстом і автором): текст видаленої лишається в «Історії змін».
   Цитата дня — одна на київський день, однакова в обох і на всіх
   пристроях; вибір у базу не пишеться (26.9), а рахується з дати й списку:
   номер дня від сталої дати (EPOCH) → коло = ціла частина від ділення на
   кількість цитат, місце = остача; порядок кола — перетасовка списку зі
   сталим «зерном» = номер кола. Поки коло не скінчилось, жодна цитата не
   повторюється; остання цитата кола й перша наступного не збігаються.
   Список змінили — порядок перераховується з цього дня.
   Етап 5, крок 3 (новий файл).
   Оновлено: 18.12.2026 · Етап 5, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const S = () => NG.store;
  const COL = 'settings';
  const DOC = 'quotes';
  const EPOCH = '2026-01-01';
  const SEP = ' / ';
  const MAX_TEXT = 600;
  const MAX_AUTHOR = 200;
  const LONG_CHARS = 160;
  const LONG_LINES = 4;

  const doc = () => S().get(COL, DOC);
  /** Документ цитат є (стартовий вміст завантажено). */
  const exists = () => { const d = doc(); return !!(d && !d.deletedAt && d.items && typeof d.items === 'object'); };

  /** Усі цитати (з видаленими, якщо withDeleted) — за номером. */
  function all(withDeleted, dIn) {
    const d = dIn || doc();
    if (!d || d.deletedAt || !d.items) return [];
    return Object.keys(d.items).map((id) => {
      const q = d.items[id];
      if (!q || typeof q.text !== 'string') return null;
      return {
        id, n: Number(q.n) || 0, text: q.text, author: typeof q.author === 'string' ? q.author : '',
        own: !!q.own, by: q.by || '', at: q.at || '', editedAt: q.editedAt || '', editedBy: q.editedBy || '', deletedAt: q.deletedAt || null
      };
    }).filter((q) => q && (withDeleted || !q.deletedAt))
      .sort((a, b) => a.n - b.n || a.id.localeCompare(b.id));
  }
  const list = (dIn) => all(false, dIn);
  const get = (id) => all(true).find((q) => q.id === id) || null;

  // ---------- Текст ----------
  /** Рядки цитати: « / » — новий рядок (вірш). */
  const lines = (text) => String(text || '').split(SEP).map((l) => l.trim()).filter(Boolean);
  /** Довга цитата (від 160 знаків або вірш від 4 рядків) — меншим шрифтом; текст не обрізається. */
  const isLong = (q) => !!q && (String(q.text).length >= LONG_CHARS || lines(q.text).length >= LONG_LINES);
  /** Текст із вікна (рядки — з нового рядка) → для бази (рядки через « / »). */
  function fromInput(text) {
    return String(text || '').replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join(SEP);
  }
  /** Текст із бази → для вікна: « / » — новий рядок. */
  const toInput = (text) => lines(text).join('\n');
  /** Ключ для «така цитата вже є»: без великих літер, пробілів і розділових знаків. */
  const key = (text) => String(text || '').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
  /** Та сама цитата вже є (без урахування видалених): цитата або null. */
  function findDup(text, exceptId) {
    const k = key(fromInput(text));
    if (!k) return null;
    return list().find((q) => q.id !== exceptId && key(q.text) === k) || null;
  }
  /** Наступний номер: після найбільшого (і видаленої теж). */
  function nextN(dIn) {
    return all(true, dIn).reduce((m, q) => Math.max(m, q.n), 0) + 1;
  }

  // ---------- Цитата дня ----------
  /** Псевдовипадкові числа зі «зерном» (mulberry32): однакові на всіх пристроях. */
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /** Перетасовка номерів 0…n-1 зі «зерном» (Фішер — Єйтс). */
  function shuffle(n, seed) {
    const r = rng(seed);
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  /**
   * Порядок кола c для n цитат. Остання цитата попереднього кола й перша цього не збігаються:
   * якщо збіглися — перша міняється з другою (для n ≥ 3 остання цитата кола від цього не змінюється).
   * Для двох цитат порядок один на всі кола (інакше повтор на межі неминучий).
   */
  function cycleOrder(c, n) {
    if (n <= 1) return [0];
    if (n === 2) return shuffle(2, 0);
    const cur = shuffle(n, c);
    const prevLast = shuffle(n, c - 1)[n - 1];
    if (cur[0] === prevLast) { const t = cur[0]; cur[0] = cur[1]; cur[1] = t; }
    return cur;
  }
  /** Номер дня від сталої дати. */
  const dayNum = (day) => U.daysBetween(EPOCH, day);
  /** Коло й місце дня: { cycle, pos, n }. */
  function place(day, listIn) {
    const L = listIn || list();
    const n = L.length;
    if (!n) return null;
    const k = dayNum(day);
    const cycle = Math.floor(k / n);
    return { cycle, pos: k - cycle * n, n };
  }
  /** Цитата дня (РРРР-ММ-ДД за Києвом) або null, якщо цитат немає. */
  function forDay(day, listIn) {
    const L = listIn || list();
    const p = place(day, L);
    if (!p) return null;
    return L[cycleOrder(p.cycle, p.n)[p.pos]];
  }
  const today = () => forDay(U.today());

  // ---------- Запис ----------
  const me = () => NG.session.state.person || 'auto';
  /** Нова своя цитата: { text, author } → { id, n } або null. */
  function add(o) {
    if (!exists()) return null;
    const id = 'q' + U.uid();
    const n = nextN();
    const rec = { n, text: fromInput(o.text), author: String(o.author || '').trim(), own: true, by: me(), at: new Date().toISOString() };
    S().update(COL, DOC, { ['items.' + id]: rec }, S().entry('quote-add', null, { qid: id, n, text: rec.text, author: rec.author }));
    return { id, n };
  }
  /** Змінити цитату (будь-яку, і стартову): { text, author } → true, якщо щось змінилось. */
  function save(id, o) {
    const q = get(id);
    if (!q || q.deletedAt) return false;
    const text = fromInput(o.text);
    const author = String(o.author || '').trim();
    if (text === q.text && author === q.author) return false;
    S().update(COL, DOC, {
      [`items.${id}.text`]: text, [`items.${id}.author`]: author, [`items.${id}.editedAt`]: new Date().toISOString(), [`items.${id}.editedBy`]: me()
    }, S().entry('quote-edit', null, { qid: id, n: q.n, was: q.text, wasAuthor: q.author, text, author }));
    return true;
  }
  /** Видалити цитату: лишається з deletedAt (номер не повертається), текст — в «Історії змін». */
  function remove(id) {
    const q = get(id);
    if (!q || q.deletedAt) return false;
    S().update(COL, DOC, { [`items.${id}.deletedAt`]: new Date().toISOString(), [`items.${id}.deletedBy`]: me() },
      S().entry('quote-delete', null, { qid: id, n: q.n, text: q.text, author: q.author }));
    return true;
  }

  NG.quotes = {
    COL, DOC, EPOCH, SEP, MAX_TEXT, MAX_AUTHOR, doc, exists, all, list, get, lines, isLong, fromInput, toInput, key, findDup, nextN,
    shuffle, cycleOrder, dayNum, place, forDay, today, add, save, remove
  };
})(window.NG);
