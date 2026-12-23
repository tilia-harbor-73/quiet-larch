/* ==========================================================================
   js/core/store.js — спільні дані CRM (клієнти, замовлення, сповіщення,
   далі — задачі) з бази Firestore.

   Як економимо читання бази (ТЗ 26.9, рішення кроку 1):
   • при відкритті CRM усе, що пристрій уже бачив, береться з локальної
     копії Firestore на пристрої (кеш, без читань бази);
   • з бази дочитується лише змінене — записи з полем updatedAt, новішим
     за найновіший запис у кеші (із запасом 10 хвилин);
   • раз на добу на кожному пристрої — повне звіряння колекції (на випадок,
     якщо кеш щось загубив).
   Тож кожен запис має поле updatedAt (час сервера), а видалення —
   «м’яке» (поле deletedAt; кошик — крок 5), щоб воно теж дійшло до
   іншого пристрою як зміна.

   Історія змін (ТЗ 1.5) — масив history у самому записі: хто, що і коли
   змінив. Додається через arrayUnion, тож одночасні зміни Марка й Назіка
   одна одну не затирають.

   Зміни показуються на екрані одразу, не чекаючи відповіді бази; без
   інтернету вони чекають у Firestore і надсилаються, щойно з’явиться зв’язок.
   З кроку 4: у update() ключ із крапкою ('stages.theory.done') змінює лише
   вкладене поле — як update() у Firestore, щоб не затерти сусідні поля.
   З кроку 5 (копії й кошик, ТЗ 24):
   • removeHard() — остаточне видалення (кошик через 30 днів, відновлення
     з копії); putAll() — записати записи цілком (відновлення з копії);
   • resync() — перечитати всі колекції з бази (після відновлення з копії
     на будь-якому пристрої: інший пристрій дочитує лише змінене й не
     помітив би записів, яких у копії не було);
   • повне звіряння прибирає з пам’яті записи, яких у базі вже немає.
   Етап 2, крок 2: createMissing() — створити записи зі сталими номерами,
   лише якщо таких ще немає (транзакцією: сповіщення за часом, js/alerts.js —
   так дубля не буде, навіть коли CRM відкрита на кількох пристроях одночасно).
   Етап 3, крок 5 (правка 08.12.2026):
   • Firestore не приймає порожніх назв полів, навіть вкладених («Document
     fields must not be empty»), а CRM усередині позначає «усе замовлення»
     ключем '' (напр., splitCalc.blocks['']). Тож у базу такий ключ іде як
     EMPTY_KEY ('_all'), а при читанні повертається назад — решта коду
     нічого про це не знає;
   • create() і update() спершу віддають запис базі, а вже потім показують
     його на екрані: якщо база одразу відкинула дані, на екрані нічого не
     з’являється (раніше лишався «привид», якого в базі немає), CRM показує
     помилку, а create() / update() повідомляють про неї тому, хто записував
     (вікно форми лишається відкритим).
   Етап 5, крок 4: update(…, { quiet: true }) — фоновий запис CRM (звірка
   премій, js/money/premiums.js): якщо база не прийняла зміну (запис щойно
   остаточно видалило відновлення з копії на іншому пристрої), повідомлення
   «Не вдалося зберегти…» не показується — запис перечитується, а наступна
   звірка все зробить заново.
   Етап 5, крок 6: updateMany() — ті самі поля в кількох записах одним пакетом
   (сповіщення «прочитано»: раніше — окремий запис і перемальовування на кожне).
   Оновлено: 22.12.2026 · Етап 5, крок 6
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const FULL_EVERY = 24 * 3600 * 1000;  // повне звіряння — раз на добу
  const MARGIN = 10 * 60 * 1000;        // запас для «змінено після…»
  const BATCH = 400;                    // записів за один пакет (Firestore — до 500)
  const cols = new Map();               // назва колекції → стан

  // ---------- Перетворення даних із бази ----------
  /** Порожня назва поля ('') у базі — під цією назвою (Firestore порожніх не приймає). */
  const EMPTY_KEY = '_all';

  /** Мітки часу Firestore → ISO-рядок; EMPTY_KEY → ''; решта — як є (рекурсивно). */
  function plain(v) {
    if (v == null) return v;
    if (typeof v.toDate === 'function') return v.toDate().toISOString();
    if (Array.isArray(v)) return v.map(plain);
    if (typeof v === 'object') {
      const o = {};
      Object.keys(v).forEach((k) => { o[k === EMPTY_KEY ? '' : k] = plain(v[k]); });
      return o;
    }
    return v;
  }

  /** Дані CRM → для бази: вкладений ключ '' → EMPTY_KEY. Мітки й знаки Firestore (не звичайні об’єкти) — як є. */
  function toDb(v) {
    if (v == null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(toDb);
    const proto = Object.getPrototypeOf(v);
    if (proto !== Object.prototype && proto !== null) return v;
    const o = {};
    Object.keys(v).forEach((k) => { o[k === '' ? EMPTY_KEY : k] = toDb(v[k]); });
    return o;
  }

  function fromDoc(doc) {
    return Object.assign(plain(doc.data({ serverTimestamps: 'estimate' })) || {}, { id: doc.id });
  }

  const ms = (iso) => { const t = iso ? Date.parse(iso) : NaN; return isNaN(t) ? 0 : t; };

  // ---------- Стан колекції ----------
  function state(name) {
    let st = cols.get(name);
    if (!st) {
      st = { name, map: new Map(), loaded: false, synced: false, error: null, unsub: null, listeners: new Set(), ready: null, queued: false };
      cols.set(name, st);
    }
    return st;
  }

  function emit(st) {
    if (st.queued) return;
    st.queued = true;
    queueMicrotask(() => {
      st.queued = false;
      st.listeners.forEach((fn) => { try { fn(st.name); } catch (e) { console.error(e); } });
      document.dispatchEvent(new CustomEvent('ng:data', { detail: { name: st.name } }));
    });
  }

  /** Підключити колекцію: спершу кеш пристрою, потім лише зміни з бази. */
  function open(name) {
    const st = state(name);
    if (st.ready) return st.ready;
    const gen = (st.gen = (st.gen || 0) + 1); // після resync() відповіді старого слухача не враховуються
    st.ready = (async () => {
      const { db } = await NG.fb.ready();
      const ref = db.collection(name);
      let maxMs = 0;
      try {
        const snap = await ref.get({ source: 'cache' });
        snap.forEach((d) => {
          const r = fromDoc(d);
          st.map.set(d.id, r);
          if (!d.metadata.hasPendingWrites) maxMs = Math.max(maxMs, ms(r.updatedAt));
        });
      } catch (e) { /* кешу ще немає — усе прийде з бази */ }
      st.loaded = true;
      emit(st);

      const uid = (NG.session.state.user || {}).uid || 'x';
      const fullKey = `sync.${uid}.${name}`;
      const full = !maxMs || Date.now() - (U.ls.get(fullKey, 0) || 0) > FULL_EVERY;
      const q = full ? ref : ref.where('updatedAt', '>=', NG.fb.timestamp(maxMs - MARGIN));
      let first = true;
      st.unsub = q.onSnapshot({ includeMetadataChanges: true }, (snap) => {
        if (st.gen !== gen) return;
        let changed = false;
        snap.docChanges().forEach((c) => {
          if (c.type === 'removed') {
            // У запиті «змінено після…» запис «зникає», поки його нова зміна летить до бази, — це не видалення
            if (full) { st.map.delete(c.doc.id); changed = true; }
            return;
          }
          st.map.set(c.doc.id, fromDoc(c.doc));
          changed = true;
        });
        if (!snap.metadata.fromCache && first) {
          first = false;
          // Повне звіряння: чого немає у відповіді бази, того немає й у базі
          // (видалено назавжди з кошика чи під час відновлення з копії)
          if (full) {
            const ids = new Set(snap.docs.map((d) => d.id));
            Array.from(st.map.keys()).forEach((id) => { if (!ids.has(id)) st.map.delete(id); });
          }
          if (!st.synced) changed = true;
          st.synced = true;
          st.error = null;
          if (full) U.ls.set(fullKey, Date.now());
        }
        if (changed) emit(st);
      }, (e) => {
        if (st.gen !== gen) return;
        console.error(name, e);
        st.error = e;
        emit(st);
      });
    })();
    st.ready.catch((e) => { st.error = e; st.ready = null; emit(st); });
    return st.ready;
  }

  function stopAll() {
    cols.forEach((st) => { if (st.unsub) { try { st.unsub(); } catch (e) { /* уже зупинено */ } } });
    cols.clear();
  }

  // ---------- Читання ----------
  /** Записи колекції (без видалених). opts.deleted: true — разом із видаленими. */
  function list(name, opts) {
    const st = cols.get(name);
    if (!st) return [];
    const all = Array.from(st.map.values());
    return opts && opts.deleted ? all : all.filter((r) => !r.deletedAt);
  }

  function get(name, id) {
    const st = cols.get(name);
    return (st && st.map.get(id)) || null;
  }

  /** Підписка на зміни колекції. Повертає функцію відписки. */
  function on(name, fn) {
    const st = state(name);
    st.listeners.add(fn);
    return () => st.listeners.delete(fn);
  }

  const loaded = (name) => !!(cols.get(name) && cols.get(name).loaded);
  const synced = (name) => !!(cols.get(name) && cols.get(name).synced);
  const error = (name) => (cols.get(name) ? cols.get(name).error : null);

  // ---------- Історія змін (ТЗ 1.5) ----------
  /** Запис історії: entry('edit', [{ f, from, to }], { reason }). by — хто (marko | nazik | auto). */
  function entry(type, changes, extra) {
    return Object.assign({ id: U.uid(), at: new Date().toISOString(), by: NG.session.state.person || 'auto', type }, changes ? { changes } : {}, extra || {});
  }

  function writeError(e, what) {
    console.error(e);
    NG.ui.toast(`Не вдалося зберегти ${what}` + (e && e.code ? ` (${e.code})` : '') + '. Онови сторінку й спробуй ще раз.', { type: 'error' });
  }

  /** База одразу відкинула дані (до відправки): на екрані нічого не змінюємо, показуємо помилку. */
  function refused(e, what) {
    console.error(e);
    NG.ui.toast(`Не вдалося зберегти ${what}: база не прийняла дані` + (e && e.code ? ` (${e.code})` : '') + '. Нічого не записано — напиши Claude, що саме ти зберігав.', { type: 'error' });
  }

  async function reread(name, id) {
    try {
      const d = await NG.fb.api.db.collection(name).doc(id).get();
      const st = state(name);
      if (d.exists) st.map.set(id, fromDoc(d)); else st.map.delete(id);
      emit(st);
    } catch (e) { /* лишаємо як є */ }
  }

  // ---------- Запис ----------
  /** Новий запис. Повертає його id одразу (запис на екрані з’являється без очікування бази). */
  function create(name, data, hist) {
    const st = state(name);
    const me = NG.session.state.person;
    const ref = NG.fb.api.db.collection(name).doc();
    const now = new Date().toISOString();
    const h = hist || entry('create');
    const remote = Object.assign(toDb(data), {
      createdAt: NG.fb.serverTime(), createdBy: me, updatedAt: NG.fb.serverTime(), updatedBy: me, deletedAt: null, history: [toDb(h)]
    });
    // Спершу — базі: якщо вона одразу відкине дані, на екрані не з’явиться запис, якого в базі немає
    let p;
    try { p = ref.set(remote); } catch (e) { refused(e, 'запис'); throw e; }
    st.map.set(ref.id, Object.assign({}, data, { id: ref.id, createdAt: now, createdBy: me, updatedAt: now, updatedBy: me, deletedAt: null, history: [h] }));
    emit(st);
    p.catch((e) => { writeError(e, 'запис'); reread(name, ref.id); });
    return ref.id;
  }

  /**
   * Створити записи зі сталими номерами, яких ще немає в базі: recs — [{ id, data }].
   * Транзакція: спершу читає кожен номер, записує лише відсутні (Firestore: до 500 записів).
   * Повертає номери створених. Без зв’язку з базою — помилка (спробувати пізніше).
   */
  async function createMissing(name, recs) {
    const st = state(name);
    const me = NG.session.state.person || 'auto';
    const { db } = NG.fb.api;
    const list = recs.filter((r) => !st.map.has(r.id)).slice(0, BATCH);
    if (!list.length) return [];
    let made = [];
    await db.runTransaction(async (tx) => {
      made = [];
      const refs = list.map((r) => db.collection(name).doc(r.id));
      const snaps = [];
      for (const ref of refs) snaps.push(await tx.get(ref));
      snaps.forEach((snap, i) => {
        if (snap.exists) return;
        const h = entry('create', null, { by: list[i].data.by || me });
        tx.set(refs[i], Object.assign(toDb(list[i].data), {
          createdAt: NG.fb.serverTime(), createdBy: me, updatedAt: NG.fb.serverTime(), updatedBy: me, deletedAt: null, history: [toDb(h)]
        }));
        made.push({ r: list[i], h });
      });
    });
    const now = new Date().toISOString();
    made.forEach(({ r, h }) => {
      if (!st.map.has(r.id)) st.map.set(r.id, Object.assign({}, r.data, { id: r.id, createdAt: now, createdBy: me, updatedAt: now, updatedBy: me, deletedAt: null, history: [h] }));
    });
    if (made.length) emit(st);
    return made.map((x) => x.r.id);
  }

  /** Поле за шляхом: 'parts.theory.price' — вкладене (вкладені об’єкти копіюються, не змінюються). */
  function setPath(obj, key, val) {
    if (!key.includes('.')) { obj[key] = val; return; }
    const ks = key.split('.');
    let o = obj;
    ks.slice(0, -1).forEach((k) => { o[k] = o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? Object.assign({}, o[k]) : {}; o = o[k]; });
    o[ks[ks.length - 1]] = val;
  }
  /** Значення за шляхом: getPath(o, 'parts.theory.price'). */
  const getPath = (obj, key) => key.split('.').reduce((a, k) => (a == null ? undefined : a[k]), obj);

  /**
   * Змінити поля запису й додати запис в історію (hist може бути масивом).
   * opts.union = { поле: [елементи] } — додати до масиву, не затираючи
   * одночасних змін партнера (напр., оплати в замовленні).
   */
  function update(name, id, changes, hist, opts) {
    const st = state(name);
    const me = NG.session.state.person;
    const cur = st.map.get(id) || { id };
    const hs = hist ? (Array.isArray(hist) ? hist : [hist]) : [];
    const union = (opts && opts.union) || {};
    const now = new Date().toISOString();
    const remote = { updatedAt: NG.fb.serverTime(), updatedBy: me };
    Object.keys(changes).forEach((k) => { remote[k] = toDb(changes[k]); }); // ключі — шляхи ('parts.theory.price'), змінюються лише значення
    const local = Object.assign({}, changes);
    Object.keys(union).forEach((k) => {
      remote[k] = NG.fb.arrayUnion(...union[k].map(toDb));
      local[k] = (Array.isArray(cur[k]) ? cur[k] : []).concat(union[k]);
    });
    if (hs.length) remote.history = NG.fb.arrayUnion(...hs.map(toDb));
    // Спершу — базі: якщо вона одразу відкине дані, на екрані нічого не зміниться
    let p;
    try { p = NG.fb.api.db.collection(name).doc(id).update(remote); } catch (e) {
      refused(e, 'зміни');
      const r = Promise.reject(e);
      r.catch(() => {}); // помилку вже показано; хто чекає — теж отримає її
      return r;
    }
    const next = Object.assign({}, cur);
    Object.keys(local).forEach((k) => setPath(next, k, local[k]));
    st.map.set(id, Object.assign(next, { updatedAt: now, updatedBy: me, history: (cur.history || []).concat(hs) }));
    emit(st);
    p.catch((e) => { if (!(opts && opts.quiet)) writeError(e, 'зміни'); reread(name, id); });
    return p;
  }

  /**
   * Змінити поля кількох записів одним пакетом, без історії змін: list — [{ id, changes }]. Записів у базу стільки ж,
   * скільки змінено, але відправлення й перемальовування — одне. Пакет не пройшов (напр., один із записів остаточно
   * видалено) — кожен окремо, без повідомлення про помилку.
   */
  function updateMany(name, list) {
    const st = state(name);
    const items = list.filter((x) => st.map.has(x.id)).slice(0, BATCH);
    if (!items.length) return Promise.resolve();
    const me = NG.session.state.person;
    const now = new Date().toISOString();
    const col = NG.fb.api.db.collection(name);
    const b = NG.fb.batch();
    items.forEach((x) => b.update(col.doc(x.id), Object.assign(toDb(x.changes), { updatedAt: NG.fb.serverTime(), updatedBy: me })));
    const p = b.commit();
    items.forEach((x) => st.map.set(x.id, Object.assign({}, st.map.get(x.id), x.changes, { updatedAt: now, updatedBy: me })));
    emit(st);
    return p.catch((e) => {
      console.warn('NewGen: пакет змін не пройшов — записую по одному', e && (e.code || e.message));
      items.forEach((x) => update(name, x.id, x.changes, null, { quiet: true }).catch(() => {}));
    });
  }

  // ---------- Копії й кошик (крок 5) ----------
  /** Остаточно видалити записи (кошик через 30 днів, відновлення з копії) — пакетами. */
  async function removeHard(name, ids) {
    if (!ids.length) return;
    const st = state(name);
    const { db } = NG.fb.api;
    for (let i = 0; i < ids.length; i += BATCH) {
      const b = NG.fb.batch();
      ids.slice(i, i + BATCH).forEach((id) => b.delete(db.collection(name).doc(id)));
      await b.commit();
    }
    ids.forEach((id) => st.map.delete(id));
    emit(st);
  }

  /**
   * Записати записи цілком (відновлення з копії). recs — записи з копії (з id);
   * createdAt — як у копії, updatedAt — час сервера (щоб інший пристрій їх дочитав);
   * hist — запис історії змін, що додається до історії з копії.
   */
  async function putAll(name, recs, hist) {
    const st = state(name);
    const me = NG.session.state.person || 'auto';
    const { db } = NG.fb.api;
    const now = new Date().toISOString();
    for (let i = 0; i < recs.length; i += BATCH) {
      const b = NG.fb.batch();
      recs.slice(i, i + BATCH).forEach((r) => {
        const data = toDb(r);
        delete data.id;
        data.history = toDb((Array.isArray(r.history) ? r.history : []).concat(hist ? [hist] : []));
        data.createdAt = r.createdAt ? NG.fb.fromIso(r.createdAt) : NG.fb.serverTime();
        data.updatedAt = NG.fb.serverTime();
        data.updatedBy = me;
        if (data.deletedAt === undefined) data.deletedAt = null;
        b.set(db.collection(name).doc(r.id), data);
        st.map.set(r.id, Object.assign({}, r, { history: (Array.isArray(r.history) ? r.history : []).concat(hist ? [hist] : []), updatedAt: now, updatedBy: me, deletedAt: data.deletedAt }));
      });
      await b.commit();
    }
    emit(st);
  }

  /** Перечитати всі відкриті колекції з бази (після відновлення з копії). Підписки розділів лишаються. */
  function resync() {
    const uid = (NG.session.state.user || {}).uid || 'x';
    const names = Array.from(cols.keys());
    cols.forEach((st) => {
      if (st.unsub) { try { st.unsub(); } catch (e) { /* уже зупинено */ } }
      Object.assign(st, { unsub: null, ready: null, loaded: false, synced: false, error: null, map: new Map() });
      U.ls.set(`sync.${uid}.${st.name}`, 0);
      emit(st);
    });
    names.forEach((n) => open(n).catch((e) => console.error(n, e)));
  }

  NG.store = { open, stopAll, list, get, on, loaded, synced, error, entry, create, createMissing, update, updateMany, plain, getPath, setPath, removeHard, putAll, resync, BATCH };
})(window.NG);
