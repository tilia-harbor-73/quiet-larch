/* ==========================================================================
   js/texts/rules.js — правила співпраці як дані (ТЗ 23.1–23.4, 8.2, 26.5;
   зміни до ТЗ Е5-1 від 16.12.2026; рішення Е5-12, Е5-13, «Вирішив
   будівник» ґ–ж кроку 1 етапу 5). Лише дані й розрахунки, без екранів:
   екран — Налаштування → «Правила» (js/pages/settings-rules.js).

   Текст правил у коді сайту не лежить (ТЗ 3.6): версії приходять у документ
   settings/rules із файлу стартового вмісту етапу 5 (зміна П9).
   Документ settings/rules:
   • title — «Правила співпраці»;
   • versions[id] = { date, text, url, from, by, at, editedAt, editedBy };
     id = дата «від» (РРРР-ММ-ДД). Стартові версії — '2026-10-29' (текст ТЗ)
     і '2026-12-16' (Е5-1). Нова версія — копія останньої з новою датою
     (from — з якої версії), її дата пізніша за останню. Видалена версія —
     versions[id] = null (видаляти можна лише ту, на яку ніхто не
     погодився, і не останню);
   • nick — Telegram-нікнейм «Марти» замість [нікнейм] (23.4);
   • priceUrl — «Посилання на прайс для клієнтів» (шаблон 2, Е5-13);
     у кожної версії — своє url (шаблон 3);
   • history — нікнейм, посилання, «створено версію», «змінено текст»,
     «видалено версію» (повний текст в історію не йде — він великий).
   Запис — по полю (versions.<id>.url тощо), щоб не затерти чужу правку.
   • Чинна версія — та, в якої найпізніша дата «від», що вже настала (за
     Києвом); версія з датою в майбутньому — «діятиме з …».
   • Текст збереженої версії можна правити, доки на неї не погодився жоден
     клієнт (Е5-12); далі — лише новою версією (23.2).
   • Текст — з позначками, як у ТЗ: «### » — заголовок, «- » і «1. » —
     списки, рядки «|» — таблиця, «**…**» — жирний. render() — свій простий
     перетворювач без бібліотек, увесь текст екранується.
   • Поки правил у базі немає, у замовленні лишається одна версія
     «від 29.10.2026» (FIRST — id першої версії, 23.1).
   Етап 5, крок 1 (новий файл).
   Оновлено: 16.12.2026 · Етап 5, крок 1
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const S = () => NG.store;
  const COL = 'settings';
  const DOC = 'rules';
  const FIRST = '2026-10-29';
  const NICK = '[нікнейм]';
  const VERSION_RE = /Версія від \d\d\.\d\d\.\d{4}\./;
  const isDay = (s) => /^\d{4}-\d\d-\d\d$/.test(String(s || ''));

  const doc = () => S().get(COL, DOC);
  /** Версії, що є (без видалених), — від найновішої. */
  function list(dIn) {
    const d = dIn || doc();
    if (!d || d.deletedAt || !d.versions) return [];
    return Object.keys(d.versions).filter((id) => d.versions[id] && isDay(d.versions[id].date) && typeof d.versions[id].text === 'string')
      .map((id) => Object.assign({ id }, d.versions[id]))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }
  const ready = () => list().length > 0;
  const version = (id) => list().find((v) => v.id === id) || null;

  /** «від 16.12.2026» — з дати версії, а якщо її немає в базі — з самого id. */
  function label(id) {
    const v = version(id);
    if (v) return 'від ' + U.dateShort(v.date);
    if (isDay(id)) return 'від ' + U.dateShort(id);
    return id || '';
  }

  /** Версія, чинна на день: найпізніша дата «від», що вже настала; до першої — перша. */
  function idOn(day, dIn) {
    const all = list(dIn);
    if (!all.length) return FIRST;
    const d = day || U.today();
    const hit = all.find((v) => v.date <= d);
    return (hit || all[all.length - 1]).id;
  }
  /** Чинна сьогодні (для «діє для нових замовлень»); null — жодна ще не настала. */
  function currentId() {
    const t = U.today();
    const hit = list().find((v) => v.date <= t);
    return hit ? hit.id : null;
  }
  /** 'current' — діє для нових замовлень, 'future' — діятиме з дати, 'previous' — попередня. */
  function state(id) {
    const v = version(id);
    if (!v) return '';
    if (v.date > U.today()) return 'future';
    return id === currentId() ? 'current' : 'previous';
  }

  /** Скільки замовлень погодилися на версію (і ті, що в кошику). */
  function agreed(id) {
    return S().list('orders', { deleted: true }).filter((o) => o && o.rulesAgreed && o.rulesAgreed.version === id).length;
  }
  const locked = (id) => agreed(id) > 0;

  /** Варіанти для поля «Версія правил» у замовленні — від найновішої; keep — записана версія (навіть якщо її вже немає). */
  function options(keep) {
    const all = list();
    const out = all.length ? all.map((v) => ({ id: v.id, label: 'від ' + U.dateShort(v.date) })) : [{ id: FIRST, label: 'від ' + U.dateShort(FIRST) }];
    if (keep && !out.some((x) => x.id === keep)) out.push({ id: keep, label: label(keep) });
    return out;
  }

  const nick = () => { const d = doc(); return d && d.nick ? String(d.nick) : ''; };
  const priceUrl = () => { const d = doc(); return d && d.priceUrl ? String(d.priceUrl) : ''; };
  /** Текст версії з нікнеймом замість [нікнейм] (поки нікнейма немає — лишається [нікнейм]). */
  function textOf(id) {
    const v = version(id);
    if (!v) return '';
    const n = nick();
    return n ? v.text.split(NICK).join(n) : v.text;
  }

  // ---------- Текст з позначками → блоки ----------
  /** [{ t: 'h', text } | { t: 'p', text } | { t: 'ul', items } | { t: 'ol', start, items } | { t: 'table', head, rows }] */
  function blocks(text) {
    const out = [];
    let cur = null;
    const cells = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
    String(text || '').replace(/\r\n?/g, '\n').split('\n').forEach((raw) => {
      const l = raw.replace(/\s+$/, '');
      if (!l.trim()) { cur = null; return; }
      let m;
      if ((m = /^#{1,6}\s+(.*)$/.exec(l))) { out.push({ t: 'h', text: m[1] }); cur = null; return; }
      if (/^\s*\|/.test(l)) {
        if (/^\s*\|(\s*:?-{3,}:?\s*\|)+\s*$/.test(l)) return; // рядок «| --- | --- |»
        if (!cur || cur.t !== 'table') { cur = { t: 'table', head: cells(l), rows: [] }; out.push(cur); } else cur.rows.push(cells(l));
        return;
      }
      if ((m = /^\s*[-*]\s+(.*)$/.exec(l))) {
        if (!cur || cur.t !== 'ul') { cur = { t: 'ul', items: [] }; out.push(cur); }
        cur.items.push(m[1]);
        return;
      }
      if ((m = /^\s*(\d+)\.\s+(.*)$/.exec(l))) {
        if (!cur || cur.t !== 'ol') { cur = { t: 'ol', start: Number(m[1]), items: [] }; out.push(cur); }
        cur.items.push(m[2]);
        return;
      }
      if (cur && cur.t === 'p') { cur.text += ' ' + l.trim(); return; }
      cur = { t: 'p', text: l.trim() };
      out.push(cur);
    });
    return out;
  }
  /** Рядок → шматки [{ b: true|false, s }] за «**…**». */
  function inline(s) {
    const parts = [];
    const re = /\*\*(.+?)\*\*/g;
    let last = 0;
    let m;
    while ((m = re.exec(s))) {
      if (m.index > last) parts.push({ b: false, s: s.slice(last, m.index) });
      parts.push({ b: true, s: m[1] });
      last = re.lastIndex;
    }
    if (last < s.length) parts.push({ b: false, s: s.slice(last) });
    return parts;
  }

  /** Текст → елементи сторінки (усе — текстом, без innerHTML). */
  function render(text) {
    const { h } = NG.ui;
    const span = (s) => inline(s).map((x) => (x.b ? h('strong', null, x.s) : x.s));
    return h('div', { class: 'rules-text' }, blocks(text).map((b) => {
      if (b.t === 'h') return h('h3', { class: 'rules-h' }, span(b.text));
      if (b.t === 'p') return h('p', null, span(b.text));
      if (b.t === 'ul') return h('ul', null, b.items.map((x) => h('li', null, span(x))));
      if (b.t === 'ol') return h('ol', { start: b.start !== 1 ? String(b.start) : null }, b.items.map((x) => h('li', null, span(x))));
      return h('div', { class: 'table-scroll' }, h('table', { class: 'rules-table' },
        h('thead', null, h('tr', null, b.head.map((c) => h('th', { scope: 'col' }, span(c))))),
        h('tbody', null, b.rows.map((r) => h('tr', null, r.map((c) => h('td', null, span(c))))))));
    }));
  }

  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  /** Текст → HTML для буфера обміну (Google Документ: заголовки, списки, таблиці лишаються). */
  function html(text, title) {
    const span = (s) => inline(s).map((x) => (x.b ? `<strong>${esc(x.s)}</strong>` : esc(x.s))).join('');
    const td = 'border:1px solid #999;padding:4px 8px;vertical-align:top';
    const body = blocks(text).map((b) => {
      if (b.t === 'h') return `<h3>${span(b.text)}</h3>`;
      if (b.t === 'p') return `<p>${span(b.text)}</p>`;
      if (b.t === 'ul') return `<ul>${b.items.map((x) => `<li>${span(x)}</li>`).join('')}</ul>`;
      if (b.t === 'ol') return `<ol${b.start !== 1 ? ` start="${b.start}"` : ''}>${b.items.map((x) => `<li>${span(x)}</li>`).join('')}</ol>`;
      return `<table style="border-collapse:collapse"><thead><tr>${b.head.map((c) => `<th style="${td}">${span(c)}</th>`).join('')}</tr></thead>` +
        `<tbody>${b.rows.map((r) => `<tr>${r.map((c) => `<td style="${td}">${span(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    }).join('\n');
    return (title ? `<h2>${esc(title)}</h2>\n` : '') + body;
  }
  /** Текст → простий текст (без позначок): списки з «- » і «1. », клітинки таблиць — через табуляцію. */
  function plainText(text, title) {
    const strip = (s) => s.replace(/\*\*(.+?)\*\*/g, '$1');
    const lines = blocks(text).map((b) => {
      if (b.t === 'h' || b.t === 'p') return strip(b.text);
      if (b.t === 'ul') return b.items.map((x) => '- ' + strip(x)).join('\n');
      if (b.t === 'ol') return b.items.map((x, i) => `${b.start + i}. ${strip(x)}`).join('\n');
      return [b.head].concat(b.rows).map((r) => r.map(strip).join('\t')).join('\n');
    });
    return (title ? title + '\n\n' : '') + lines.join('\n\n');
  }

  /** Скопіювати текст версії у буфер: і оформлений (text/html), і простий (text/plain). */
  async function copy(id) {
    const v = version(id);
    if (!v) return false;
    const d = doc();
    const title = (d && d.title) || '';
    const t = textOf(id);
    const htm = html(t, title);
    const txt = plainText(t, title);
    if (navigator.clipboard && window.ClipboardItem) {
      await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([htm], { type: 'text/html' }), 'text/plain': new Blob([txt], { type: 'text/plain' }) })]);
      return true;
    }
    // Запасний спосіб: виділити оформлений текст і скопіювати
    const box = document.createElement('div');
    box.contentEditable = 'true';
    box.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    box.innerHTML = htm; // htm — з екранованого тексту (esc)
    document.body.appendChild(box);
    const r = document.createRange();
    r.selectNodeContents(box);
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
    const ok = document.execCommand('copy');
    sel.removeAllRanges();
    box.remove();
    return ok;
  }

  // ---------- Нова версія ----------
  /** Речення «Версія від ДД.ММ.РРРР.» → з новою датою (якщо речення є). */
  const withDate = (text, day) => (VERSION_RE.test(text) ? text.replace(VERSION_RE, `Версія від ${U.dateShort(day)}.`) : text);
  /** Текст той самий, не рахуючи речення про версію і пробілів на краях рядків. */
  const norm = (t) => String(t || '').replace(/\r\n?/g, '\n').replace(new RegExp(VERSION_RE.source, 'g'), '').split('\n').map((l) => l.trim()).join('\n').trim();
  const sameText = (a, b) => norm(a) === norm(b);
  /** Дата за замовчуванням для нової версії: сьогодні, а якщо остання вже від сьогодні чи пізніша — наступний день після неї. */
  function nextDay() {
    const last = list()[0];
    const t = U.today();
    if (!last || last.date < t) return t;
    const d = new Date(last.date + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  }
  /** Перевірка дати нової версії: '' — гаразд, інакше текст помилки. */
  function checkDate(day) {
    if (!isDay(day)) return 'Вкажи дату версії.';
    if (version(day)) return `Версія від ${U.dateShort(day)} уже є.`;
    const last = list()[0];
    if (last && day <= last.date) return `Нова версія має бути пізнішою за останню (від ${U.dateShort(last.date)}).`;
    return '';
  }
  const isUrl = (s) => /^https:\/\/\S+$/.test(String(s || '').trim());

  // ---------- Запис ----------
  const me = () => NG.session.state.person || 'auto';
  function setNick(v) {
    const to = String(v || '').trim();
    const from = nick();
    if (to === from) return false;
    S().update(COL, DOC, { nick: to }, S().entry('nick', null, { from, to }));
    return true;
  }
  function setPriceUrl(v) {
    const to = String(v || '').trim();
    const from = priceUrl();
    if (to === from) return false;
    S().update(COL, DOC, { priceUrl: to }, S().entry('price-url', null, { from, to }));
    return true;
  }
  function setUrl(id, v) {
    const ver = version(id);
    if (!ver) return false;
    const to = String(v || '').trim();
    const from = ver.url || '';
    if (to === from) return false;
    S().update(COL, DOC, { [`versions.${id}.url`]: to }, S().entry('url', null, { ver: id, date: ver.date, from, to }));
    return true;
  }
  /** Нова версія: { date, text, url } → id. */
  function add(o) {
    const last = list()[0];
    const id = o.date;
    const rec = { date: o.date, text: String(o.text || '').replace(/\r\n?/g, '\n').replace(/\s+$/, ''), url: String(o.url || '').trim(), from: last ? last.id : '', by: me(), at: new Date().toISOString() };
    S().update(COL, DOC, { [`versions.${id}`]: rec }, S().entry('version-add', null, { ver: id, date: o.date, from: rec.from }));
    return id;
  }
  /** Змінити текст версії, на яку ще ніхто не погодився (Е5-12). */
  function editText(id, text) {
    const ver = version(id);
    if (!ver || locked(id)) return false;
    const to = String(text || '').replace(/\r\n?/g, '\n').replace(/\s+$/, '');
    if (to === ver.text) return false;
    S().update(COL, DOC, { [`versions.${id}.text`]: to, [`versions.${id}.editedAt`]: new Date().toISOString(), [`versions.${id}.editedBy`]: me() },
      S().entry('version-text', null, { ver: id, date: ver.date }));
    return true;
  }
  /** Видалити версію: ніхто не погодився і версій більше однієї (є). */
  const canRemove = (id) => !!version(id) && !locked(id) && list().length > 1;
  function remove(id) {
    const ver = version(id);
    if (!canRemove(id)) return false;
    S().update(COL, DOC, { [`versions.${id}`]: null }, S().entry('version-delete', null, { ver: id, date: ver.date }));
    return true;
  }

  NG.rules = {
    COL, DOC, FIRST, NICK, VERSION_RE, doc, list, ready, version, label, idOn, currentId, state, agreed, locked, options,
    nick, priceUrl, textOf, blocks, render, html, plainText, copy, withDate, sameText, nextDay, checkDate, isUrl,
    setNick, setPriceUrl, setUrl, add, editText, canRemove, remove
  };
})(window.NG);
