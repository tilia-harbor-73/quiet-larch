/* ==========================================================================
   js/knowledge/model.js — записи Бази знань як дані (ТЗ 19.1, 3.7, 26.10
   зі зміною від 29.10.2026; зміни до ТЗ від 18.12.2026 — Е5-30 (кошик),
   Е5-31 (збіг назв методик, підказки, «Є в замовленнях, але без картки»);
   «Вирішив будівник» б, в, ї кроку 3 етапу 5). Лише дані й розрахунки, без
   екранів: екрани — js/pages/knowledge*.js.

   Колекція knowledge (відкривається разом з іншими — js/app.js: читається
   з кешу, з бази дочитується лише змінене, 26.9). Записи трьох видів:
   • page — сторінка «Концепція й правила»: title, text (оформлення, як у
     правилах співпраці), url (посилання на документ);
   • method — картка методики: title, what (що вимірює), formUrl, keyUrl;
   • manual — методичка: title, univ, fac, type, year ('2025' або ''), url
     (посилання для перегляду), file — { id, name, size, mime } для
     завантажених через CRM (сам файл — на Google Диску бізнес-акаунта,
     «NewGen CRM» → «Методички», js/knowledge/files.js) або null.
   У кожному — createdAt / createdBy (хто додав), editedAt / editedBy (хто
   змінив — лише правки самого запису, не кошик), updatedAt, deletedAt
   (кошик, js/backup/trash.js — «м’яке» видалення, щоб воно дійшло до
   іншого пристрою), history — що змінено (у сторінки — лише назви полів:
   старий текст не зберігається, щоб запис не розрісся; документ — до 1 МБ).
   Методика ↔ замовлення — за назвою (поле methods замовлення): без різниці
   великих і малих літер, виду лапок і апострофів, довгого чи короткого тире
   замість дефіса, пробілів навколо дефіса й зайвих пробілів (nameKey).
   Записи в кошику ніде не враховуються (ні в картках, ні в підказках).
   Етап 5, крок 3 (новий файл).
   Оновлено: 18.12.2026 · Етап 5, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const S = () => NG.store;
  const COL = 'knowledge';
  const KINDS = ['page', 'method', 'manual'];
  const TYPES = ['курсова', 'бакалаврська', 'магістерська', 'реферат', 'практична', 'наукова доповідь', 'ІНДЗ'];
  const LIMITS = { pageTitle: 120, pageText: 100000, methodTitle: 120, what: 1000, manualTitle: 160, univ: 80, fac: 80, type: 60, url: 500 };

  const me = () => NG.session.state.person || 'auto';
  const clean = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const isUrl = (s) => /^https:\/\/\S+$/.test(String(s || '').trim());

  /** Записи виду kind (без кошика). */
  const list = (kind) => S().list(COL).filter((r) => r && r.kind === kind);
  const get = (id) => { const r = S().get(COL, id); return r && !r.deletedAt ? r : null; };
  const byCreated = (a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || String(a.id).localeCompare(String(b.id));

  // ---------- Сторінки ----------
  /** Сторінки — у порядку додавання. */
  const pages = () => list('page').slice().sort(byCreated);

  // ---------- Методики ----------
  /** Ключ назви методики для збігу (Е5-31): «Шкала Спілбергера - Ханіна» = «шкала спілбергера-ханіна». */
  function nameKey(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[«»"“”„‟″]/g, '')
      .replace(/[’ʼ`´‘′]/g, '\'')
      .replace(/[‐‑‒–—―−]/g, '-')
      .replace(/\s*-\s*/g, '-')
      .replace(/\s+/g, ' ')
      .trim();
  }
  /** Картки методик — за назвою (за абеткою). */
  const methods = () => list('method').slice().sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'uk') || byCreated(a, b));
  /** Картка за назвою (не в кошику) або null; exceptId — крім цієї. */
  function methodByName(name, exceptId) {
    const k = nameKey(name);
    if (!k) return null;
    return methods().find((m) => m.id !== exceptId && nameKey(m.title) === k) || null;
  }
  /** Назви всіх карток — для підказок у формі замовлення. */
  const methodNames = () => methods().map((m) => m.title);
  /** Замовлення (не в кошику), де є методика з такою назвою — від найновішого за датою запису. */
  function ordersOf(name) {
    const k = nameKey(name);
    if (!k) return [];
    return S().list('orders').filter((o) => Array.isArray(o.methods) && o.methods.some((x) => nameKey(x) === k))
      .sort((a, b) => String(b.recordDate || '').localeCompare(String(a.recordDate || '')) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }
  /**
   * «Є в замовленнях, але без картки» (Е5-31 — В): [{ title, key, count }] — назва, що трапилась першою
   * (замовлення — у порядку створення), і в скількох замовленнях. Картка в кошику — не картка.
   */
  function missing() {
    const have = new Set(methods().map((m) => nameKey(m.title)));
    const out = new Map();
    S().list('orders').slice().sort(byCreated).forEach((o) => {
      if (!Array.isArray(o.methods)) return;
      const seen = new Set();
      o.methods.forEach((x) => {
        const k = nameKey(x);
        if (!k || have.has(k) || seen.has(k)) return;
        seen.add(k);
        if (!out.has(k)) out.set(k, { title: clean(x), key: k, count: 0 });
        out.get(k).count += 1;
      });
    });
    return Array.from(out.values()).sort((a, b) => a.title.localeCompare(b.title, 'uk'));
  }

  // ---------- Методички ----------
  const tagKey = (s) => clean(s).toLowerCase();
  /** Методички: спершу новіший рік (без року — наприкінці), однаковий рік — за назвою. */
  const manuals = () => list('manual').slice().sort((a, b) => {
    const ya = a.year || '';
    const yb = b.year || '';
    if (ya !== yb) { if (!ya) return 1; if (!yb) return -1; return yb.localeCompare(ya); }
    return String(a.title || '').localeCompare(String(b.title || ''), 'uk') || byCreated(a, b);
  });
  /**
   * «є новіша — [рік]»: інша методичка з тими самими університетом, факультетом і типом роботи (усі три
   * заповнені; без різниці великих літер і зайвих пробілів) і більшим роком → найбільший такий рік або ''.
   */
  function newer(r) {
    if (!r || !r.year || !clean(r.univ) || !clean(r.fac) || !clean(r.type)) return '';
    let best = '';
    manuals().forEach((x) => {
      if (x.id === r.id || !x.year || x.year <= r.year) return;
      if (tagKey(x.univ) !== tagKey(r.univ) || tagKey(x.fac) !== tagKey(r.fac) || tagKey(x.type) !== tagKey(r.type)) return;
      if (x.year > best) best = x.year;
    });
    return best;
  }
  /** Значення тегу, які вже є в записах (без повторів, за абеткою; рік — від новішого). */
  function values(field) {
    const m = new Map();
    manuals().forEach((r) => { const v = clean(r[field]); if (v && !m.has(tagKey(v))) m.set(tagKey(v), v); });
    const arr = Array.from(m.values());
    return field === 'year' ? arr.sort((a, b) => b.localeCompare(a)) : arr.sort((a, b) => a.localeCompare(b, 'uk'));
  }
  /** Підказки «Тип роботи»: ті, що вже є, і стандартні. */
  function typeHints() {
    const out = values('type');
    TYPES.forEach((t) => { if (!out.some((x) => tagKey(x) === tagKey(t))) out.push(t); });
    return out;
  }
  /** Рік: чотири цифри, від 2000 до наступного року (порожнє — можна). */
  function yearOk(y) {
    const s = String(y || '').trim();
    if (!s) return true;
    if (!/^\d{4}$/.test(s)) return false;
    const n = Number(s);
    return n >= 2000 && n <= Number(U.today().slice(0, 4)) + 1;
  }
  /** Розмір файлу: «2,4 МБ» (від 1 МБ) або «350 КБ». */
  function size(bytes) {
    const b = Number(bytes) || 0;
    if (b >= 1024 * 1024) return U.num(Math.round(b / 1024 / 1024 * 10) / 10, 1) + ' МБ';
    return Math.max(1, Math.round(b / 1024)) + ' КБ';
  }

  // ---------- Пошук ----------
  const has = (hay, q) => U.norm(hay).includes(U.norm(q));

  // ---------- Запис ----------
  /** Новий запис: kind + поля → id. */
  function add(kind, data) {
    const rec = Object.assign({ kind }, data, { editedAt: null, editedBy: null });
    return S().create(COL, rec, S().entry('create', null, { kind }));
  }
  /** Змінити запис: лише змінені поля; в історії — назви полів (у сторінки текст не зберігається). */
  function save(id, data) {
    const r = get(id);
    if (!r) return Promise.resolve(false);
    const changes = {};
    const hist = [];
    Object.keys(data).forEach((k) => {
      const was = r[k] == null ? null : r[k];
      const to = data[k] == null ? null : data[k];
      if (JSON.stringify(was) === JSON.stringify(to)) return;
      changes[k] = to;
      // Старий текст сторінки в історії не зберігаємо («Вирішив будівник» ї)
      hist.push(k === 'text' || k === 'file' ? { f: k } : { f: k, from: was, to });
    });
    if (!hist.length) return Promise.resolve(false);
    changes.editedAt = new Date().toISOString();
    changes.editedBy = me();
    return S().update(COL, id, changes, S().entry('edit', hist)).then(() => true);
  }

  /** «додав Марко 18.12.2026 · змінив Назік 19.12.2026» */
  function metaText(r) {
    const name = (p) => (NG.dict.people[p] || {}).name || '';
    const parts = [];
    if (r.createdAt) parts.push(`додав ${name(r.createdBy) || '—'} ${U.dateShort(U.kyivDay(r.createdAt))}`);
    if (r.editedAt) parts.push(`змінив ${name(r.editedBy) || '—'} ${U.dateShort(U.kyivDay(r.editedAt))}`);
    return parts.join(' · ');
  }

  /** Як назвати запис: «Сторінка Бази знань», «Методика», «Методичка». */
  const kindLabel = (kind) => (kind === 'page' ? 'Сторінка Бази знань' : kind === 'method' ? 'Методика' : kind === 'manual' ? 'Методичка' : 'Запис Бази знань');
  /** Вкладка Бази знань для запису. */
  const tabOf = (kind) => (kind === 'page' ? 'kontseptsiia' : kind === 'method' ? 'metodyky' : 'metodychky');
  /** Адреса запису. */
  function href(r) {
    if (!r) return '#/knowledge';
    if (r.kind === 'page') return '#/knowledge/kontseptsiia?p=' + encodeURIComponent(r.id);
    if (r.kind === 'method') return '#/knowledge/metodyky?m=' + encodeURIComponent(r.id);
    return '#/knowledge/metodychky';
  }

  NG.knowledge = {
    COL, KINDS, TYPES, LIMITS, clean, isUrl, list, get, pages, nameKey, methods, methodByName, methodNames, ordersOf, missing,
    tagKey, manuals, newer, values, typeHints, yearOk, size, has, add, save, metaText, kindLabel, tabOf, href
  };
})(window.NG);
