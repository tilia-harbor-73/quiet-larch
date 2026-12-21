/* ==========================================================================
   js/knowledge/files.js — файл методички на Google Диску бізнес-акаунта
   (ТЗ 19.1, 3.7, 26.10 зі зміною від 29.10.2026; рішення Е5-9 — А;
   «Вирішив будівник» в, г кроку 3 етапу 5).

   • Завантажити файл можна лише з пристрою, де підключено Диск
     бізнес-акаунта (NG.backup.connectedHere() — зараз комп’ютер Марка);
     з інших пристроїв у запис вставляють посилання на файл, що вже лежить
     на Диску (Е5-9).
   • Дозвіл той самий, що й для копій (drive.file): ключ доступу —
     NG.backup.ensureAccess() (вікно Google — лише від натискання
     «Зберегти», як «Зробити копію зараз»; закрили вікно — нічого не
     зберігається й без повідомлення про помилку).
   • Папку «NewGen CRM» → «Методички» CRM створює сама поруч із «Копіями» й
     «Чеками» (NG.backup.subFolder). Назва файлу на Диску — як у
     користувача; у властивостях — ngRole: 'manual' (як 'receipt' у чеків).
   • До 4,5 МБ — одним запитом, більший — частинами (так само, як технічний
     файл копії: сесія завантаження й сам файл). До 25 МБ.
   • Запис видалили — файл на Диску лишається (CRM його не чіпає).
   Етап 5, крок 3 (новий файл).
   Оновлено: 18.12.2026 · Етап 5, крок 3
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const G = () => NG.google;
  const BK = () => NG.backup;
  const FOLDER = 'Методички';
  const TAG = 'manuals';
  const MAX_BYTES = 25 * 1024 * 1024;
  const ONE_GO = 4.5 * 1024 * 1024;
  const q = encodeURIComponent;

  function err(code, text) { const e = new Error(text || code); e.code = code; e.silent = !text; return e; }
  /** Тут можна завантажувати файл: Диск бізнес-акаунта підключено на цьому пристрої. */
  const canHere = () => !!(BK() && BK().connectedHere());
  /** Посилання для перегляду файлу на Диску. */
  const viewUrl = (id) => `https://drive.google.com/file/d/${q(id)}/view`;
  const tooBig = (file) => !!file && file.size > MAX_BYTES;

  /** Сам файл → Google Диск: { id, name, size }. */
  async function put(file, folder) {
    const mime = file.type || 'application/octet-stream';
    const meta = { name: file.name, parents: [folder], mimeType: mime, appProperties: { ngRole: 'manual' }, description: 'Методичка NewGen CRM (База знань).' };
    const fields = '&fields=' + q('id,name,size');
    if (file.size <= ONE_GO) {
      const boundary = 'ng' + U.uid();
      const body = new Blob([
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`,
        file,
        `\r\n--${boundary}--`
      ]);
      return G().api('POST', `${G().UPLOAD}/files?uploadType=multipart${fields}`, { headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body });
    }
    // Більший — частинами (resumable), як технічний файл копії
    const start = await G().api('POST', `${G().UPLOAD}/files?uploadType=resumable${fields}`, { json: meta, raw: true, headers: { 'X-Upload-Content-Type': mime } });
    const url = start.headers.get('Location');
    if (!url) throw err('http', 'Google Диск не дав адреси для завантаження файлу.');
    return G().api('PUT', url, { headers: { 'Content-Type': mime }, body: file });
  }

  /**
   * Завантажити файл методички (викликати з натискання «Зберегти»).
   * → { id, name, size, mime, url } або null (вікно Google закрили — без повідомлення).
   * Помилка Диска — виняток із текстом для людини (e.message).
   */
  async function upload(file) {
    if (!file) throw err('nofile', 'Файл не обрано.');
    if (tooBig(file)) throw err('big', `Файл завеликий: ${NG.knowledge.size(file.size)}. Можна до 25 МБ.`);
    if (!(await BK().ensureAccess())) return null;
    const folder = await BK().subFolder(TAG, FOLDER);
    const r = await put(file, folder);
    if (!r || !r.id) throw err('http', 'Google Диск не повернув номер файлу.');
    return { id: r.id, name: r.name || file.name, size: Number(r.size) || file.size, mime: file.type || '', url: viewUrl(r.id) };
  }

  NG.kbFiles = { FOLDER, TAG, MAX_BYTES, ONE_GO, canHere, viewUrl, tooBig, upload };
})(window.NG);
