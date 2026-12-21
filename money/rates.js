/* ==========================================================================
   js/money/rates.js — курс НБУ на день оплати (ТЗ 16.2, 26.3): долар до
   гривні з відкритого сервісу НБУ; у вікні оплати його можна виправити
   вручну.

   • Запит — завжди з датою (без дати НБУ віддає курс, уже встановлений
     наперед, напр., у суботу — на понеділок; так само в особистій CRM).
   • Отриманий курс пам’ятається на пристрої (localStorage, ng.rate.USD.дата),
     тож ту саму дату вдруге не питаємо; у базу курс потрапляє лише разом
     з оплатою (поле rate у записі оплати), тому читань і записів Firebase
     курс не додає (26.9).
   • Курсу на майбутню дату НБУ ще не має — тоді вписують вручну.
   Джерело: https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange
   Етап 3, крок 5 (новий файл).
   Оновлено: 08.12.2026 · Етап 3, крок 5
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const API = 'https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange';
  const inflight = new Map();

  const key = (date) => 'rate.USD.' + date;
  /** Курс з пам’яті пристрою: число або null. */
  function cached(date) {
    const v = U.ls.get(key(date), null);
    return typeof v === 'number' && v > 0 ? v : null;
  }

  /** '08.12.2026' → '2026-12-08' */
  function nbuDate(s) {
    const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(s || ''));
    return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
  }

  /**
   * Курс долара НБУ на дату (РРРР-ММ-ДД): Promise<число>. Помилка — з текстом
   * для людини (немає інтернету, НБУ ще не встановив курс на цю дату).
   */
  function get(date) {
    const c = cached(date);
    if (c) return Promise.resolve(c);
    if (inflight.has(date)) return inflight.get(date);
    const p = (async () => {
      if (date > U.today()) throw new Error(`НБУ ще не встановив курс на ${U.dateShort(date)}. Впиши курс вручну.`);
      let res;
      try {
        res = await fetch(`${API}?valcode=USD&date=${date.replace(/-/g, '')}&json`, { cache: 'no-store' });
      } catch (e) {
        throw new Error('Не вдалося отримати курс НБУ (немає зв’язку з сервісом НБУ). Впиши курс вручну.');
      }
      if (!res.ok) throw new Error(`Сервіс НБУ відповів помилкою (${res.status}). Впиши курс вручну.`);
      let arr = null;
      try { arr = await res.json(); } catch (e) { arr = null; }
      const row = Array.isArray(arr) ? arr.find((x) => x && x.cc === 'USD') : null;
      const rate = row ? Number(row.rate) : NaN;
      if (!(rate > 0)) throw new Error(`НБУ не дав курсу на ${U.dateShort(date)}. Впиши курс вручну.`);
      const d = nbuDate(row.exchangedate);
      if (d && d !== date) throw new Error(`НБУ дав курс на іншу дату (${U.dateShort(d)}). Впиши курс вручну.`);
      U.ls.set(key(date), rate);
      return rate;
    })();
    inflight.set(date, p);
    p.finally(() => inflight.delete(date)).catch(() => {});
    return p;
  }

  /** Курс з поля: '44,85' → 44.85; порожньо → null; не число → NaN (до 4 знаків після коми). */
  function parse(s) {
    const t = String(s == null ? '' : s).replace(/[\s  ]/g, '').replace(',', '.');
    if (!t) return null;
    if (!/^\d+(\.\d{1,4})?$/.test(t)) return NaN;
    const n = Number(t);
    return n > 0 ? n : NaN;
  }
  /** 44.85 → '44,85' (до 4 знаків). */
  const text = (r) => U.num(r, 4);

  NG.rates = { API, get, cached, parse, text };
})(window.NG);
