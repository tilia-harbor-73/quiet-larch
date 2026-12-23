/* ==========================================================================
   js/backup/backup.js — щоденна копія на Google Диск бізнес-акаунта
   (ТЗ 24.1–24.3, 3.9, 5.2; рішення П8, К5-1…К5-4).

   • Копія = Google Таблиця (для перегляду, js/backup/sheet.js) + технічний
     файл .json (з нього CRM точно все відновлює, js/backup/restore.js).
     Обидва — у папці «NewGen CRM» → «Копії» на Диску бізнес-акаунта.
     Зберігаються останні 30 копій, старіші — у кошик Google Диска.
   • Одна копія на день (К5-2): «Зробити копію зараз» оновлює сьогоднішню.
     Копія «перед відновленням» — завжди окрема.
   • Копію робить пристрій, де підключено Диск бізнес-акаунта (П8, К5-4).
     Поки ключ доступу діє (≈ година) — сама, коли відкрили CRM (3.9);
     інакше — плашка «Сьогоднішня копія ще не зроблена · Зробити копію»
     (один клік, К5-1).
   • «Щоденна копія не зробилася» (5.2, К5-3): коли CRM відкривають уперше
     за день, вона дивиться на попередній день, коли CRM відкривали; якщо
     копії того дня немає — сповіщення обом (один раз за день).
   • Стан копій — у базі, документ meta/backup: account (пошта бізнес-акаунта —
     запам’ятовується під час першого підключення, у код не потрапляє),
     rootId, folderId, lastDay, lastAt, lastBy, lastCounts, seenDay,
     missedDay, running. Документ meta/sync — останнє відновлення з копії.
   • Читань бази копія не додає: дані беруться з тих, що CRM уже має (26.9).
   • Етап 2, крок 1: у копії — ще й задачі (вкладка «Задачі» в Таблиці,
     розділ tasks у технічному файлі, кількість — у ngTasks).
   • Етап 3, крок 1: у технічному файлі — ще й налаштування (розділ settings:
     прайс з історією змін, націнки, поділ, каса, передоплата, дати щорічних
     нагадувань), щоб CRM відновлювала все (24.2). У Таблиці окремої вкладки
     для них немає (вкладки — за 24.2).
   • Етап 3, крок 5: у технічному файлі — ще й колекція money (стартові
     залишки, «Передав»); у Таблиці — вкладка «Фінанси» (24.2): рух грошей
     і гаманці (js/backup/sheet.js).
   • Етап 3, крок 6: у технічному файлі — ще й колекція expenses (витрати);
     у Таблиці — вкладка «Витрати» (24.2). Фото чеків — окремо, у папці
     «NewGen CRM» → «Чеки» (subFolder, js/money/receipts.js; після щоденної
     копії CRM переносить туди фото, що чекають).
   • Етап 5, крок 3: у технічному файлі — ще й колекція knowledge (База знань:
     сторінки, картки методик, методички — разом із тими, що в кошику); у
     Таблиці вкладки для неї немає (вкладки — за 24.2). Файли методичок —
     окремо, у «NewGen CRM» → «Методички» (subFolder, js/knowledge/files.js).
   • Етап 5, крок 6: meta/sync.restoringAt — відновлення з копії ще триває
     (його ставить і знімає js/backup/restore.js). Доки воно є (не довше
     10 хвилин — на випадок, якщо пристрій вимкнули посеред відновлення),
     restoring() = true на всіх пристроях, і js/alerts.js не звіряє премій і
     не пише сповіщень за наполовину відновленими даними.
   Оновлено: 22.12.2026 · Етап 5, крок 6
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const { h } = NG.ui;
  const U = NG.utils;
  const G = () => NG.google;
  const APP = 'newgen-crm';
  const FORMAT = 1;
  const KEEP = 30;
  const ROOT_NAME = 'NewGen CRM';
  const FOLDER_NAME = 'Копії';
  const FOLDER_MIME = 'application/vnd.google-apps.folder';
  const MULTIPART_MAX = 4.5 * 1024 * 1024;
  const RETRY_MS = 10 * 60 * 1000;
  const RUNNING_MS = 10 * 60 * 1000;
  // Що потрапляє в копію й відновлюється (задачі — з етапу 2; фінанси тощо — з наступних етапів)
  const COLLECTIONS = ['clients', 'orders', 'tasks'];
  // Лише в технічному файлі, без кошика й без лічильників (етап 3, крок 1; money — крок 5:
  // стартові залишки й «Передав»; у Таблиці — вкладка «Фінанси», js/backup/sheet.js;
  // expenses — крок 6: витрати, у Таблиці — вкладка «Витрати»; knowledge — етап 5, крок 3: База знань,
  // без вкладки в Таблиці, з кошиком)
  const EXTRA = ['settings', 'money', 'expenses', 'knowledge'];

  const meta = { backup: {}, sync: {} };
  let metaReady = false;
  let unsubMeta = null;
  let started = false;
  let running = null;
  let lastError = null;
  let lastTry = 0;
  let dismissed = false;
  let bannerEl = null;
  let checkedDay = null;

  const me = () => NG.session.state.person;
  const B = () => meta.backup || {};
  const q = encodeURIComponent;
  function err(code, text) { const e = new Error(text || code); e.code = code; e.silent = !text; return e; }
  function changed() { document.dispatchEvent(new CustomEvent('ng:backup')); renderBanner(); }
  function deviceId() {
    let id = U.ls.get('device.id', null);
    if (!id) { id = U.uid(); U.ls.set('device.id', id); }
    return id;
  }
  const metaRef = (id) => NG.fb.api.db.collection('meta').doc(id);
  function saveMeta(id, changes) { return metaRef(id).set(changes, { merge: true }); }

  // ---------- Стан ----------
  const dataSynced = () => COLLECTIONS.concat(EXTRA).every((n) => NG.store.synced(n));
  const doneToday = () => B().lastDay === U.today();
  /** Диск бізнес-акаунта підключено на цьому пристрої. */
  function connectedHere() {
    const d = G().device();
    return !!(d && B().account && d.email === B().account);
  }
  /** off — Диск ще не підключали; running; error; done — сьогодні збережено; waiting — ще ні. */
  function status() {
    if (!B().account) return 'off';
    if (running) return 'running';
    if (lastError) return 'error';
    return doneToday() ? 'done' : 'waiting';
  }

  // ---------- Папки на Диску ----------
  async function folderOk(id) {
    if (!id) return false;
    const f = await G().api('GET', `${G().DRIVE}/files/${q(id)}?fields=id,trashed`, { allow404: true });
    return !!(f && !f.trashed);
  }
  async function findFolder(tag, parent) {
    const query = `mimeType='${FOLDER_MIME}' and trashed=false and appProperties has { key='ngFolder' and value='${tag}' }` + (parent ? ` and '${parent}' in parents` : '');
    const r = await G().api('GET', `${G().DRIVE}/files?q=${q(query)}&fields=${q('files(id,name)')}&spaces=drive`);
    return (r && r.files && r.files[0] && r.files[0].id) || null;
  }
  async function createFolder(name, tag, parent) {
    const body = { name, mimeType: FOLDER_MIME, appProperties: { ngFolder: tag } };
    if (parent) body.parents = [parent];
    const r = await G().api('POST', `${G().DRIVE}/files?fields=id`, { json: body });
    return r.id;
  }
  /** Папка «NewGen CRM» → «Копії»; створюється, якщо її немає (або її видалили). */
  async function ensureFolders() {
    let { rootId, folderId } = B();
    if (await folderOk(folderId)) return folderId;
    if (!(await folderOk(rootId))) rootId = (await findFolder('root')) || (await createFolder(ROOT_NAME, 'root'));
    folderId = (await findFolder('copies', rootId)) || (await createFolder(FOLDER_NAME, 'copies', rootId));
    await saveMeta('backup', { rootId, folderId });
    meta.backup = Object.assign({}, meta.backup, { rootId, folderId });
    return folderId;
  }
  /** Інша папка в «NewGen CRM» (напр., «Чеки» — етап 3, крок 6); створюється, якщо її немає. Номер — у meta/backup (<tag>Id). */
  async function subFolder(tag, name) {
    const key = tag + 'Id';
    let rootId = B().rootId;
    let id = B()[key];
    if (await folderOk(id)) return id;
    if (!(await folderOk(rootId))) rootId = (await findFolder('root')) || (await createFolder(ROOT_NAME, 'root'));
    id = (await findFolder(tag, rootId)) || (await createFolder(name, tag, rootId));
    await saveMeta('backup', { rootId, [key]: id });
    meta.backup = Object.assign({}, meta.backup, { rootId, [key]: id });
    return id;
  }

  // ---------- Список копій ----------
  function fromFile(f) {
    const p = f.appProperties || {};
    return {
      id: f.id, name: f.name, sheetId: p.ngSheet || null, kind: p.ngKind || 'daily', day: p.ngDay || '',
      madeAt: p.ngAt || f.createdTime || '', by: p.ngBy || '', size: Number(f.size) || 0,
      counts: { clients: Number(p.ngClients) || 0, orders: Number(p.ngOrders) || 0, tasks: p.ngTasks == null ? null : Number(p.ngTasks) || 0, trash: Number(p.ngTrash) || 0 }
    };
  }
  /** Копії в папці, найновіші спершу (технічні файли; таблиця — sheetId). */
  async function listCopies(folderIn) {
    const folder = folderIn || (await ensureFolders());
    const query = `'${folder}' in parents and trashed=false and appProperties has { key='ngRole' and value='json' }`;
    const r = await G().api('GET', `${G().DRIVE}/files?q=${q(query)}&fields=${q('files(id,name,createdTime,size,appProperties)')}&orderBy=createdTime%20desc&pageSize=200&spaces=drive`);
    return ((r && r.files) || []).map(fromFile).sort((a, b) => String(b.madeAt).localeCompare(String(a.madeAt)));
  }
  async function trashFile(id) {
    if (id) await G().api('PATCH', `${G().DRIVE}/files/${q(id)}?fields=id`, { json: { trashed: true }, allow404: true });
  }
  async function trashCopy(c) { await trashFile(c.sheetId); await trashFile(c.id); }

  // ---------- Вміст копії ----------
  /** Дані для копії: усі записи, разом із кошиком (без тих, що вже мали б видалитися назавжди). */
  function buildDump(kind) {
    const data = {};
    COLLECTIONS.forEach((n) => {
      data[n] = NG.store.list(n, { deleted: true }).filter((r) => !NG.trash.expired(r)).map((r) => JSON.parse(JSON.stringify(r)));
    });
    EXTRA.forEach((n) => { data[n] = NG.store.list(n, { deleted: true }).map((r) => JSON.parse(JSON.stringify(r))); });
    return { app: APP, format: FORMAT, version: NG.pwa.VERSION, kind, madeAt: new Date().toISOString(), madeBy: me(), day: U.today(), counts: countsOf(data), data };
  }
  /** Скільки замовлень, клієнтів і задач (без кошика) і скільки в кошику. Задач немає в копіях до етапу 2 — тоді null. */
  function countsOf(data) {
    const live = (n) => (data[n] || []).filter((r) => !r.deletedAt).length;
    const del = COLLECTIONS.reduce((s, n) => s + (data[n] || []).filter((r) => r.deletedAt).length, 0);
    return { clients: live('clients'), orders: live('orders'), tasks: Array.isArray(data.tasks) ? live('tasks') : null, trash: del };
  }

  async function waitData() {
    for (let i = 0; i < 40 && !dataSynced(); i++) await new Promise((r) => setTimeout(r, 500));
    if (!dataSynced()) throw err('data', 'Дані ще не завантажилися з бази. Перевір інтернет і спробуй за хвилину.');
  }

  async function uploadJson(name, folder, content, props) {
    const metaBody = { name, parents: [folder], mimeType: 'application/json', appProperties: props, description: 'Технічна копія NewGen CRM: з неї CRM відновлює дані (Налаштування → Копії).' };
    const blob = new Blob([content], { type: 'application/json' });
    if (blob.size <= MULTIPART_MAX) {
      const boundary = 'ng' + U.uid();
      const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metaBody)}\r\n` +
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${content}\r\n--${boundary}--`;
      return G().api('POST', `${G().UPLOAD}/files?uploadType=multipart&fields=id`, { headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body });
    }
    // Великий файл — частинами (resumable)
    const start = await G().api('POST', `${G().UPLOAD}/files?uploadType=resumable&fields=id`, { json: metaBody, raw: true, headers: { 'X-Upload-Content-Type': 'application/json' } });
    const url = start.headers.get('Location');
    if (!url) throw err('http', 'Google Диск не дав адреси для завантаження копії.');
    return G().api('PUT', url, { headers: { 'Content-Type': 'application/json' }, body: blob });
  }

  async function createSheet(title, folder, dump, props) {
    const ss = await G().api('POST', `${G().SHEETS}/spreadsheets?fields=spreadsheetId`, { json: NG.backupSheet.spreadsheet(title, dump) });
    const id = ss.spreadsheetId;
    const f = await G().api('GET', `${G().DRIVE}/files/${q(id)}?fields=parents`);
    const from = ((f && f.parents) || []).join(',');
    await G().api('PATCH', `${G().DRIVE}/files/${q(id)}?addParents=${q(folder)}` + (from ? `&removeParents=${q(from)}` : '') + '&fields=id', {
      json: { appProperties: Object.assign({}, props, { ngRole: 'sheet' }), description: 'Копія NewGen CRM для перегляду. Зміни тут у CRM не потрапляють.' }
    });
    return id;
  }

  /** Зробити копію (Таблиця + технічний файл). kind — daily | before-restore. → { jsonId, sheetId, counts, madeAt } */
  async function makeCopy(kind) {
    await waitData();
    const folder = await ensureFolders();
    const dump = buildDump(kind);
    const p = U.kyivParts(new Date(dump.madeAt));
    const title = kind === 'daily'
      ? `Копія NewGen CRM ${dump.day}`
      : `Копія NewGen CRM ${dump.day} ${U.pad(p.hour)}-${U.pad(p.minute)} перед відновленням`;
    const props = {
      ngKind: kind, ngDay: dump.day, ngAt: dump.madeAt, ngBy: me() || '', ngFormat: String(FORMAT),
      ngClients: String(dump.counts.clients), ngOrders: String(dump.counts.orders), ngTasks: String(dump.counts.tasks || 0), ngTrash: String(dump.counts.trash)
    };
    const before = await listCopies(folder);
    const sheetId = await createSheet(title, folder, dump, props);
    const json = await uploadJson(title + '.json', folder, JSON.stringify(dump), Object.assign({}, props, { ngRole: 'json', ngSheet: sheetId }));
    // Одна щоденна копія на день (К5-2): попередню сьогоднішню — у кошик Диска
    if (kind === 'daily') {
      for (const c of before.filter((x) => x.kind === 'daily' && x.day === dump.day)) await trashCopy(c);
    }
    // Лише 30 останніх копій (24.2)
    const all = await listCopies(folder);
    for (const c of all.slice(KEEP)) await trashCopy(c);
    return { jsonId: json.id, sheetId, counts: dump.counts, madeAt: dump.madeAt, day: dump.day };
  }

  /** Лише один пристрій робить щоденну копію одночасно. */
  async function claim(manual) {
    const ref = metaRef('backup');
    const dev = deviceId();
    let ok = false;
    await NG.fb.api.db.runTransaction(async (tx) => {
      const s = await tx.get(ref);
      const d = (s.exists && NG.store.plain(s.data())) || {};
      const busy = d.running && d.running.device !== dev && Date.now() - (Date.parse(d.running.at) || 0) < RUNNING_MS;
      ok = !busy && (manual || d.lastDay !== U.today());
      if (ok) tx.set(ref, { running: { by: me(), device: dev, at: new Date().toISOString() } }, { merge: true });
    });
    return ok;
  }

  /** Щоденна копія. opts.manual — «Зробити копію зараз». */
  function run(opts) {
    const o = opts || {};
    if (running) return running;
    running = (async () => {
      lastTry = Date.now();
      lastError = null;
      changed();
      try {
        if (!(await claim(o.manual))) return false;
        const r = await makeCopy('daily');
        await saveMeta('backup', {
          lastDay: r.day, lastAt: r.madeAt, lastBy: me(), lastCounts: r.counts, lastJsonId: r.jsonId, lastSheetId: r.sheetId, running: null
        });
        if (o.manual) NG.ui.toast('Копію збережено на Google Диск', { type: 'success' });
        if (NG.receipts) NG.receipts.flush(); // фото чеків, що чекають, — у «Чеки» (етап 3, крок 6)
        return true;
      } catch (e) {
        console.warn('копія', e);
        saveMeta('backup', { running: null }).catch(() => {});
        if (e.code === 'no-token') return false;  // плашка запропонує «Зробити копію»
        lastError = { code: e.code, text: e.message };
        if (o.manual) NG.ui.toast(e.message, { type: 'error', duration: 10000 });
        return false;
      } finally {
        running = null;
        changed();
      }
    })();
    return running;
  }

  // ---------- Підключення Диска ----------
  /**
   * Вікно Google → доступ до Диска (з натискання кнопки). Перший раз CRM запам’ятовує
   * акаунт (бізнес-акаунт, П8); інший акаунт потім підключити не дасть.
   */
  async function connect() {
    const acc = B().account || '';
    const t = await G().requestToken(acc || null);
    const email = await G().whoami();
    if (acc && email !== acc) {
      G().revoke(t);
      G().dropToken();
      throw err('account', `Це Google Диск акаунта ${email}. Копії CRM зберігаються на Диску бізнес-акаунта ${acc} — у вікні Google обери його.`);
    }
    if (!acc) {
      const ok = await NG.ui.confirm({
        title: 'Підключити цей Google Диск?',
        text: `Акаунт ${email}. Копії CRM зберігатимуться на Диску цього акаунта, і CRM запам’ятає його: інший акаунт для копій підключити не вийде. Підключай бізнес-акаунт.`,
        confirmText: 'Підключити'
      });
      if (!ok) { G().dropToken(); return false; }
      await saveMeta('backup', { account: email, accountAt: new Date().toISOString(), accountBy: me() });
      meta.backup = Object.assign({}, meta.backup, { account: email });
    }
    G().setDevice(email);
    changed();
    return true;
  }

  /** Є доступ до Диска (за потреби — вікно Google). Викликати з натискання кнопки. → true / false */
  async function ensureAccess() {
    try {
      if (connectedHere() && G().token()) return true;
      return await connect();
    } catch (e) {
      if (!e.silent) NG.ui.toast(e.message, { type: 'error', duration: 10000 });  // закрите вікно Google — без повідомлення
      return false;
    }
  }

  /** Кнопка «Зробити копію зараз» / «Зробити копію» на плашці. */
  async function copyNow() {
    if (!(await ensureAccess())) return false;
    return run({ manual: true });
  }

  /** «Відключити на цьому пристрої»: CRM забуває доступ до Диска тут (на інших пристроях і в акаунті — без змін). */
  function disconnectHere() {
    G().dropToken();
    G().setDevice(null);
    lastError = null;
    changed();
  }

  // ---------- Щодня (3.9, 5.2) ----------
  /** Уперше за день: позначити день і, якщо в попередній день копії не було, — сповіщення обом (К5-3). */
  async function checkDay() {
    const day = U.today();
    if (checkedDay === day || !metaReady) return;
    checkedDay = day;
    if (B().seenDay === day) return;
    const ref = metaRef('backup');
    let missed = null;
    try {
      await NG.fb.api.db.runTransaction(async (tx) => {
        const s = await tx.get(ref);
        const d = (s.exists && NG.store.plain(s.data())) || {};
        missed = null;
        if (d.seenDay === day) return;
        const prev = d.seenDay || '';
        if (d.account && prev && prev < day && (d.lastDay || '') < prev && d.missedDay !== prev) missed = prev;
        tx.set(ref, Object.assign({ seenDay: day }, missed ? { missedDay: missed } : {}), { merge: true });
      });
    } catch (e) {
      console.error('копія: день', e);
      checkedDay = null;
      return;
    }
    if (!missed) return;
    Object.keys(NG.dict.people).forEach((p) => NG.notify.send(p, {
      type: 'backup-missed', by: 'auto', href: '#/settings/kopii',
      title: 'Щоденна копія не зробилася',
      text: `Копії за ${U.dateShort(missed)} на Google Диску немає. Копію робить пристрій, де підключено Диск бізнес-акаунта: Налаштування → Копії.`
    }));
  }

  /** Коли відкрили CRM (і далі щохвилини): щоденна перевірка, копія сама, якщо ключ доступу ще діє. */
  function tick() {
    if (!started || !metaReady || !dataSynced()) { renderBanner(); return; }
    checkDay();
    if (connectedHere() && !doneToday() && !running && G().token() && Date.now() - lastTry > RETRY_MS) run();
    renderBanner();
  }

  // ---------- Плашка «Сьогоднішня копія ще не зроблена» (К5-1) ----------
  function mountBanner(el) { bannerEl = el; renderBanner(); }
  function renderBanner() {
    if (!bannerEl) return;
    const show = started && metaReady && dataSynced() && connectedHere() && !doneToday() && !dismissed && (running || lastError || !G().token());
    if (!show) { bannerEl.hidden = true; bannerEl.replaceChildren(); return; }
    G().loadGis().catch(() => {}); // щоб вікно Google відкрилося одразу після натискання
    const text = running ? 'Роблю сьогоднішню копію на Google Диск…'
      : lastError ? 'Сьогоднішня копія не зробилася: ' + lastError.text
        : 'Сьогоднішня копія на Google Диск ще не зроблена.';
    bannerEl.hidden = false;
    NG.ui.mount(bannerEl, h('div', { class: 'backup-banner' + (lastError && !running ? ' is-error' : ''), role: 'status' },
      NG.icon(running ? 'loader' : 'cloud', { size: 'sm', className: running ? 'spin' : null }),
      h('span', { class: 'backup-banner-text' }, text),
      running ? null : NG.ui.button({ label: 'Зробити копію', size: 'sm', variant: 'primary', onClick: () => copyNow() }),
      running ? null : h('button', { type: 'button', class: 'icon-btn backup-banner-x', 'aria-label': 'Сховати до наступного відкриття', title: 'Сховати до наступного відкриття', onClick: () => { dismissed = true; renderBanner(); } }, NG.icon('x', { size: 'sm' }))));
  }

  // ---------- Відновлення на іншому пристрої: перечитати дані ----------
  let holdSync = false;
  function onSync() {
    // Поки цей пристрій сам відновлює — проміжні знімки бази не враховуємо
    if (holdSync) return;
    // Лише відповідь бази (не кеш пристрою); «none» — відновлень ще не було
    const id = (meta.sync && meta.sync.resetId) || 'none';
    const key = 'sync.reset.' + ((NG.session.state.user || {}).uid || 'x');
    const seen = U.ls.get(key, null);
    U.ls.set(key, id);
    if (seen && seen !== id) {
      NG.store.resync();
      NG.ui.toast('Дані відновлено з копії на іншому пристрої — CRM перечитала їх.', { duration: 6000 });
    }
  }
  /** Відновлення на цьому пристрої: hold(true) — на час запису; потім мітка нового відновлення, щоб не перечитувати вдруге. */
  function hold(on, id) {
    if (id) U.ls.set('sync.reset.' + ((NG.session.state.user || {}).uid || 'x'), id);
    holdSync = !!on;
  }

  /** Відновлення з копії триває — тут (hold) чи на іншому пристрої (meta/sync.restoringAt, не старіше 10 хвилин). */
  function restoring() {
    const from = Date.parse((meta.sync || {}).restoringAt || '') || 0;
    return holdSync || (from > 0 && Date.now() - from < RUNNING_MS);
  }

  // ---------- Запуск ----------
  function start() {
    if (started) return;
    started = true;
    const { db } = NG.fb.api;
    unsubMeta = db.collection('meta').onSnapshot({ includeMetadataChanges: true }, (snap) => {
      snap.forEach((d) => { meta[d.id] = NG.store.plain(d.data({ serverTimestamps: 'estimate' })) || {}; });
      if (!snap.metadata.fromCache) { metaReady = true; onSync(); }
      changed();
      tick();
    }, (e) => console.error('meta', e));
    let soon = null;
    COLLECTIONS.forEach((n) => NG.store.on(n, () => { clearTimeout(soon); soon = setTimeout(tick, 500); }));
    document.addEventListener('ng:drive', changed);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') tick(); });
    document.addEventListener('ng:daychange', () => { dismissed = false; tick(); });
    setInterval(tick, 60 * 1000);
    setTimeout(tick, 3000);
  }

  NG.backup = {
    APP, FORMAT, KEEP, COLLECTIONS, EXTRA, ROOT_NAME, FOLDER_NAME,
    start, status, connectedHere, doneToday, connect, ensureAccess, copyNow, disconnectHere, run, makeCopy,
    listCopies, ensureFolders, subFolder, countsOf, buildDump, saveMeta, hold, restoring, mountBanner, tick,
    get meta() { return meta; }, get running() { return !!running; }, get lastError() { return lastError; }, get ready() { return metaReady; }
  };
})(window.NG);
