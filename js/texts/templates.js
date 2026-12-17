/* ==========================================================================
   js/texts/templates.js — шаблони повідомлень як дані (ТЗ 21.1, 21.3, 21.5,
   21.6, 25; зміна до ТЗ 21.3 і 25 від 16.12.2026 — свої шаблони). Лише
   дані й розрахунки, без екранів: екран — Налаштування → «Шаблони»
   (js/pages/settings-templates.js); вікно з даними замовлення — крок 2.

   Тексти в коді сайту не лежать (ТЗ 3.6): 23 шаблони додатка А приходять
   у документ settings/templates із файлу стартового вмісту етапу 5 (зміна
   П9) і далі змінюються лише в Налаштуваннях.
   Документ settings/templates:
   • base — як у файлі, не змінюється: { groups: [{ id: 'main' }, { id:
     'problem', title, note }], order: ['t1', 't2', 't2a', …, 't18a'],
     items: { t2a: { num: '2а', group, title, note, rec ('Назік'), parts:
     [{ label, marta, nazik }] } } }; у 8 і 15а — по дві частини з мітками;
   • changes — правки по черзі (arrayUnion, тож одночасні правки Марка й
     Назіка одна одну не затирають): { id, f, was, to, by, at }; f —
     't7.title' (назва), 't7.0.marta' / 't7.0.nazik' (шаблон, частина,
     версія); у своїх — ще 'o….rec' і 'o….group'. Чинне значення = base
     (чи own) + усі зміни по черзі за at. Діє одразу, без дати «від»;
   • own — свої шаблони (зміна до ТЗ від 16.12.2026): own[o…] = { num ('19'),
     title, rec ('marta' | 'nazik'), group, parts: [{ label: '', marta,
     nazik }], by, at, deletedAt, deletedBy }. Номер — наступний після
     найбільшого (19, 20, …), номер видаленого не повертається: видалений
     шаблон лишається в own з deletedAt, на екранах його немає. Запис —
     по полю (own.o…), щоб не затерти чужу правку. Файл стартового вмісту
     своїх шаблонів не містить і не чіпає.
   • history — «додано» (tpl-add) і «видалено» (tpl-delete) свої шаблони.
   У 23 шаблонах з додатка А змінюються назва й тексти обох версій; номер,
   група й «рекомендовано» — ні; видалити їх не можна (до них прив’язані
   кнопки CRM, напр. «Нагадати» — шаблон 5). Свої — змінюються повністю.
   Етап 5, крок 1 (новий файл).
   Етап 5, крок 2: дужки в текстах (завдання кроку 2, 3.1 і 3.3) —
   brackets() (дужки верхнього рівня: «[Ціна … до [дата].]» — одна дужка з
   вкладеною), bkind() (значення, вибір через « / » чи речення),
   sameBrackets() (та сама кількість, дужки-значення — ті самі назви без
   різниці великої літери й виду апострофа; вибір і речення — лише місце),
   bracketsDiff() (чого бракує й що зайве — для питання під час «Зберегти»)
   і в all() — позначка brChanged (дужки хоч в одній версії не такі, як у
   стартовому). CRM заповнює шаблони за місцем дужки — js/texts/fill.js.
   Оновлено: 17.12.2026 · Етап 5, крок 2
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const S = () => NG.store;
  const COL = 'settings';
  const DOC = 'templates';
  const WHO = { marta: 'Марта', nazik: 'Назік' };
  const GROUPS = [{ id: 'main', label: 'основні' }, { id: 'problem', label: 'Для проблемних клієнтів' }];
  const DASH = /[—–]/;
  const clone = (v) => JSON.parse(JSON.stringify(v));

  const doc = () => S().get(COL, DOC);
  const ready = () => { const d = doc(); return !!(d && !d.deletedAt && d.base && d.base.items && Array.isArray(d.base.order)); };
  const isOwn = (id) => /^o/.test(String(id || ''));

  /** Зміни по черзі (за часом, потім за номером запису). */
  function changesOf(d) {
    return ((d && d.changes) || []).filter((c) => c && c.f)
      .slice().sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')) || String(a.id || '').localeCompare(String(b.id || '')));
  }

  /** Застосувати зміну f до шаблону t (копії). */
  function applyTo(t, f, to) {
    const rest = f.slice(f.indexOf('.') + 1);
    if (rest === 'rec') { if (t.own) t.recId = to; return; } // «хто зазвичай надсилає» змінюється лише у своїх
    if (rest === 'group') { if (t.own) t.group = to; return; }
    if (rest === 'title') { t.title = to; return; }
    const m = /^(\d+)\.(marta|nazik)$/.exec(rest);
    if (m && t.parts[Number(m[1])]) t.parts[Number(m[1])][m[2]] = to;
  }

  /**
   * Усі чинні шаблони: { groups, list } — list за порядком: шаблони додатка А за order, свої — у кінці
   * своєї групи за номером. Елемент: { id, num, group, title, note, rec (як показати), recId, parts, own,
   * changed (текст чи назва не як стартові), start (стартовий — для «Повернути стартовий текст») }.
   */
  function all(dIn) {
    const d = dIn || doc();
    if (!d || !d.base || !d.base.items) return { groups: [], list: [] };
    const map = {};
    (d.base.order || []).forEach((id) => {
      const b = d.base.items[id];
      if (!b) return;
      map[id] = Object.assign(clone(b), { id, own: false, recId: '', start: clone(b) });
    });
    const own = d.own || {};
    Object.keys(own).forEach((id) => {
      const o = own[id];
      if (!o || o.deletedAt || !isOwn(id)) return;
      map[id] = { id, num: String(o.num || ''), group: o.group === 'problem' ? 'problem' : 'main', title: o.title || '', note: '', recId: o.rec === 'nazik' ? 'nazik' : 'marta',
        parts: clone(o.parts || [{ label: '', marta: '', nazik: '' }]), own: true, by: o.by || '', at: o.at || '', start: null };
    });
    changesOf(d).forEach((c) => {
      const id = c.f.slice(0, c.f.indexOf('.'));
      if (map[id]) applyTo(map[id], c.f, c.to);
    });
    Object.values(map).forEach((t) => {
      if (t.own) { t.recId = t.recId === 'nazik' ? 'nazik' : 'marta'; t.rec = WHO[t.recId]; t.group = t.group === 'problem' ? 'problem' : 'main'; }
      t.changed = !t.own && !!t.start && (t.title !== t.start.title || t.parts.some((p, i) => p.marta !== t.start.parts[i].marta || p.nazik !== t.start.parts[i].nazik));
      t.brChanged = bracketsChanged(t);
    });
    const numOf = (t) => Number(String(t.num).replace(/\D/g, '')) || 0;
    const ownList = Object.values(map).filter((t) => t.own).sort((a, b) => numOf(a) - numOf(b) || String(a.at).localeCompare(String(b.at)));
    const list = [];
    const groups = (d.base.groups || [{ id: 'main' }]).map((g) => g.id);
    groups.forEach((g) => {
      (d.base.order || []).forEach((id) => { if (map[id] && map[id].group === g) list.push(map[id]); });
      ownList.filter((t) => t.group === g).forEach((t) => list.push(t));
    });
    return { groups: clone(d.base.groups || []), list };
  }
  const get = (id) => all().list.find((t) => t.id === id) || null;

  /** Наступний номер свого шаблону: після 18а — 19, далі за найбільшим (і видаленим теж). */
  function nextNum(dIn) {
    const d = dIn || doc();
    let max = 18;
    (d && d.base ? d.base.order || [] : []).forEach((id) => { const n = parseInt((d.base.items[id] || {}).num, 10); if (n > max) max = n; });
    Object.values((d && d.own) || {}).forEach((o) => { const n = parseInt(o && o.num, 10); if (n > max) max = n; });
    return String(max + 1);
  }

  /** Історія правок одного шаблону — від найновішої: [{ f, part, who, field, was, to, by, at }]. */
  function historyOf(id) {
    const t = get(id);
    return changesOf(doc()).filter((c) => c.f.startsWith(id + '.')).reverse().map((c) => {
      const rest = c.f.slice(id.length + 1);
      const m = /^(\d+)\.(marta|nazik)$/.exec(rest);
      return Object.assign({}, c, m ? { part: Number(m[1]), who: m[2], label: t && t.parts[Number(m[1])] ? t.parts[Number(m[1])].label : '' } : { field: rest });
    });
  }

  // ---------- Тексти ----------
  /** Пробіли на початку й у кінці зрізаються; рядки — як є. */
  const clean = (s) => String(s == null ? '' : s).replace(/\r\n?/g, '\n').trim();
  const hasDash = (s) => DASH.test(String(s || ''));
  /** Довге тире → дефіс; пробіли довкола не чіпаємо (21.5). */
  const fixDash = (s) => String(s || '').replace(/[—–]/g, '-');

  // ---------- Дужки (етап 5, крок 2) ----------
  /**
   * Дужки верхнього рівня: [{ raw, inner, start, end }] — від «[» до парної «]». Вкладена дужка —
   * частина зовнішньої («[Ціна … надішлеш до [дата].]» — одна дужка). Дужка без пари — звичайний текст.
   */
  function brackets(text) {
    const s = String(text == null ? '' : text);
    const out = [];
    let depth = 0;
    let from = -1;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '[') { if (!depth) from = i; depth++; } else if (s[i] === ']' && depth) {
        depth--;
        if (!depth) out.push({ raw: s.slice(from, i + 1), inner: s.slice(from + 1, i), start: from, end: i + 1 });
      }
    }
    return out;
  }
  /** Назва дужки для порівняння: без різниці великої літери, виду апострофа й зайвих пробілів. */
  const bname = (inner) => U.norm(inner);
  /**
   * Вид дужки (завдання кроку 2, 3.1): sentence — речення (вкладена дужка або крапка, знак питання в кінці);
   * choice — варіанти через « / » (крім «[бонус / пріоритет у черзі]» — це значення, Е5-3); value — решта.
   */
  function bkind(inner) {
    const s = String(inner || '').trim();
    if (s.includes('[') || /[.?!]$/.test(s)) return 'sentence';
    if (s.includes(' / ') && bname(s) !== 'бонус / пріоритет у черзі') return 'choice';
    return 'value';
  }
  /** Дужки тексту — як у стартовому (3.3): та сама кількість, дужки-значення — ті самі назви, вибір і речення — те саме місце. */
  function sameBrackets(startText, text) {
    const a = brackets(startText);
    const b = brackets(text);
    if (a.length !== b.length) return false;
    return a.every((x, i) => bkind(x.inner) !== 'value' || bname(x.inner) === bname(b[i].inner));
  }
  /** Чим дужки тексту відрізняються від стартових: { missing: ['[сума]'], extra: ['[вартість]'] } (за назвами). */
  function bracketsDiff(startText, text) {
    const a = brackets(startText);
    const b = brackets(text).slice();
    const missing = [];
    a.forEach((x) => {
      const i = b.findIndex((y) => bname(y.inner) === bname(x.inner));
      if (i >= 0) b.splice(i, 1); else missing.push(x.raw);
    });
    const uniq = (l) => Array.from(new Set(l));
    return { missing: uniq(missing), extra: uniq(b.map((y) => y.raw)) };
  }
  /** Шаблон з додатка А, у якому хоч в одній версії дужки не такі, як у стартовому. */
  function bracketsChanged(t) {
    if (!t || t.own || !t.start) return false;
    return t.parts.some((p, i) => t.start.parts[i] && ['marta', 'nazik'].some((w) => !sameBrackets(t.start.parts[i][w], p[w])));
  }

  // ---------- Запис ----------
  const me = () => NG.session.state.person || 'auto';

  /**
   * Зберегти шаблон: next = { title, parts: [{ marta, nazik }], rec?, group? } (rec і group — лише свої).
   * Записує лише змінене. Повертає кількість змін.
   */
  function save(id, next) {
    const t = get(id);
    if (!t) return 0;
    const now = new Date().toISOString();
    const items = [];
    const push = (f, was, to) => { if (was !== to) items.push({ id: U.uid(), f: id + '.' + f, was: was == null ? null : was, to, by: me(), at: now }); };
    if (next.title != null) push('title', t.title, clean(next.title));
    (next.parts || []).forEach((p, i) => {
      if (!t.parts[i]) return;
      if (p.marta != null) push(`${i}.marta`, t.parts[i].marta, clean(p.marta));
      if (p.nazik != null) push(`${i}.nazik`, t.parts[i].nazik, clean(p.nazik));
    });
    if (t.own) {
      if (next.rec && next.rec !== t.recId) push('rec', t.recId, next.rec === 'nazik' ? 'nazik' : 'marta');
      if (next.group && next.group !== t.group) push('group', t.group, next.group === 'problem' ? 'problem' : 'main');
    }
    if (!items.length) return 0;
    S().update(COL, DOC, {}, null, { union: { changes: items } });
    return items.length;
  }

  /** Новий свій шаблон: { title, rec, group, marta, nazik } → { id, num }. */
  function add(o) {
    const d = doc();
    if (!ready()) return null;
    const id = 'o' + U.uid();
    const num = nextNum(d);
    const rec = {
      num, title: clean(o.title), rec: o.rec === 'nazik' ? 'nazik' : 'marta', group: o.group === 'problem' ? 'problem' : 'main',
      parts: [{ label: '', marta: clean(o.marta), nazik: clean(o.nazik) }], by: me(), at: new Date().toISOString(), deletedAt: null, deletedBy: null
    };
    S().update(COL, DOC, { ['own.' + id]: rec }, S().entry('tpl-add', null, { tpl: id, num, title: rec.title }));
    return { id, num };
  }

  /** Видалити свій шаблон (лишається з deletedAt — номер не повертається). */
  function remove(id) {
    const t = get(id);
    if (!t || !t.own) return false;
    S().update(COL, DOC, { [`own.${id}.deletedAt`]: new Date().toISOString(), [`own.${id}.deletedBy`]: me() },
      S().entry('tpl-delete', null, { tpl: id, num: t.num, title: t.title }));
    return true;
  }

  NG.templates = {
    COL, DOC, WHO, GROUPS, doc, ready, isOwn, all, get, nextNum, historyOf, changesOf, clean, hasDash, fixDash, save, add, remove,
    brackets, bname, bkind, sameBrackets, bracketsDiff, bracketsChanged
  };
})(window.NG);
