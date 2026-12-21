/* ==========================================================================
   js/texts/premiums.js — числа премій як дані (ТЗ 20.1–20.4, 19.1).
   Лише дані й тексти умов, без екранів: екрани — База знань → «Премії»
   (js/pages/knowledge-premiums.js), Налаштування → «Премії»
   (js/pages/settings-premiums.js), блок Головної (js/pages/home-bonus.js);
   перевірка умов і нарахування — js/money/premiums.js.

   Числа в коді сайту не лежать (ТЗ 3.6): вони приходять у документ
   settings/premiums із файлу стартового вмісту етапу 5:
   • base — як у файлі: payoutMonth (6 — червень), excellentPct (90),
     milestones: closed1…closed5, noLate, grades, regulars, referrals,
     brought, executed — { n, sum }; strong: avgMonths (3), bronze, silver,
     gold — { n, sum };
   • changes — правки по черзі (крок 4): { id, f ('milestones.closed1.sum'),
     was, to, by, at }. Чинне = base + усі зміни по черзі за at — current()
     (одне місце, яке крок 4 розширить).
   Етап 5, крок 3 (новий файл).
   Етап 5, крок 4: вимкнення (milestones.<id>.off, strong.off), назви рівнів і
   місяців (родовий, називний, прикметник «червневої»), save() — правки
   Налаштувань → «Премії» записуються змінами через arrayUnion (одночасні
   правки Марка й Назіка в різних полях не затирають одна одну). Перевірка
   умов і нарахування — js/money/premiums.js (NG.prem).
   Оновлено: 20.12.2026 · Етап 5, крок 4
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const S = () => NG.store;
  const COL = 'settings';
  const DOC = 'premiums';
  const MONTHS_GEN = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
  const MONTHS_NOM = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'];
  const MONTHS_ADJ = ['січневої', 'лютневої', 'березневої', 'квітневої', 'травневої', 'червневої', 'липневої', 'серпневої', 'вересневої', 'жовтневої', 'листопадової', 'грудневої'];
  // Порядок рядків — як у таблиці 20.2
  const MILESTONES = ['closed1', 'closed2', 'closed3', 'closed4', 'closed5', 'noLate', 'grades', 'regulars', 'referrals', 'brought', 'executed'];
  const LEVELS = [{ id: 'bronze', label: 'бронзовий', gen: 'бронзового' }, { id: 'silver', label: 'срібний', gen: 'срібного' }, { id: 'gold', label: 'золотий', gen: 'золотого' }];
  const clone = (v) => JSON.parse(JSON.stringify(v));

  const doc = () => S().get(COL, DOC);
  const ready = () => { const d = doc(); return !!(d && !d.deletedAt && d.base && d.base.milestones && d.base.strong); };

  /** Чинні числа: base + зміни по черзі (за часом). */
  function current(dIn) {
    const d = dIn || doc();
    if (!d || !d.base) return null;
    const out = clone(d.base);
    ((d.changes || []).filter((c) => c && c.f).slice()
      .sort((a, b) => String(a.at || '').localeCompare(String(b.at || '')) || String(a.id || '').localeCompare(String(b.id || ''))))
      .forEach((c) => {
        const ks = String(c.f).split('.');
        let o = out;
        for (let i = 0; i < ks.length - 1; i++) { if (!o[ks[i]] || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; }
        o[ks[ks.length - 1]] = c.to;
      });
    return out;
  }

  /** Назва milestone за числом (20.2): «перше закрите замовлення», «10 закритих замовлень»… */
  function milestoneLabel(id, n) {
    const p = (forms) => `${n} ${U.plural(n, forms)}`;
    if (/^closed\d$/.test(id)) return n === 1 ? 'перше закрите замовлення' : p(['закрите замовлення', 'закриті замовлення', 'закритих замовлень']);
    if (id === 'noLate') return p(['замовлення', 'замовлення', 'замовлень']) + ' поспіль без простроченого дедлайну';
    if (id === 'grades') return p(['відмінна оцінка', 'відмінні оцінки', 'відмінних оцінок']) + ' поспіль';
    if (id === 'regulars') return p(['постійний клієнт', 'постійні клієнти', 'постійних клієнтів']);
    if (id === 'referrals') return p(['рекомендація', 'рекомендації', 'рекомендацій']) + ' за місяць';
    if (id === 'brought') return 'привів ' + p(['клієнта', 'клієнтів', 'клієнтів']);
    if (id === 'executed') return 'закрив ' + p(['роботу', 'роботи', 'робіт']) + ' як виконавець';
    return id;
  }
  /** Кому премія (20.2). */
  const whom = (id) => (id === 'brought' ? 'тому, хто привів' : id === 'executed' ? 'виконавцю' : 'кожному');
  /** Місяць виплати в родовому відмінку: 6 → «червня». */
  const monthGen = (m) => MONTHS_GEN[(Number(m) || 6) - 1] || '';
  /** 6 → «червень». */
  const monthNom = (m) => MONTHS_NOM[(Number(m) || 6) - 1] || '';
  /** 6 → «червневої» («Нараховано до червневої виплати»). */
  const monthAdj = (m) => MONTHS_ADJ[(Number(m) || 6) - 1] || '';
  const levelLabel = (id) => (LEVELS.find((l) => l.id === id) || {}).label || '';
  const levelGen = (id) => (LEVELS.find((l) => l.id === id) || {}).gen || '';
  /** Milestone діє (не вимкнено в Налаштуваннях). */
  const isOn = (c, id) => !!(c && c.milestones && c.milestones[id] && !c.milestones[id].off);
  const strongOn = (c) => !!(c && c.strong && !c.strong.off);

  /**
   * Записати правки Налаштувань → «Премії» (25): list — [{ f ('milestones.closed2.sum'), was, to }].
   * Кожна — окремий запис у changes (arrayUnion) і в історії; base не змінюється.
   */
  function save(list) {
    const d = doc();
    if (!d || !list.length) return Promise.resolve(0);
    const me = NG.session.state.person || '';
    const at = new Date().toISOString();
    const items = list.map((x) => ({ id: U.uid(), f: x.f, was: x.was == null ? null : x.was, to: x.to, by: me, at }));
    return S().update(COL, DOC, {}, S().entry('premiums', list.map((x) => ({ f: x.f, from: x.was == null ? null : x.was, to: x.to }))), { union: { changes: items } }).then(() => items.length);
  }

  NG.premiums = { COL, DOC, MILESTONES, LEVELS, MONTHS_NOM, doc, ready, current, milestoneLabel, whom, monthGen, monthNom, monthAdj, levelLabel, levelGen, isOn, strongOn, save };
})(window.NG);
