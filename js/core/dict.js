/* ==========================================================================
   js/core/dict.js — довідники: палітра з 10 кольорів (ТЗ 2.3, 2.7),
   кольори «горить» (2.8), теми (2.2), Марко й Назік, розділи меню
   (1.10, порядок і групи — за макетом, рішення П1).
   Самі значення кольорів — у css/base.css (окремо для темної й світлої теми).
   Етап 2, крок 1: «Задачі» готові (ready). Крок 3: «Календар» готовий.
   Крок 4: «Головна» готова, і CRM відкривається на ній (ТЗ 2.5).
   Етап 3, крок 1: «Прайс» готовий. Крок 5: «Фінанси» готові (готівка й
   розрахунки; каса й витрати — наступні кроки).
   Етап 4, крок 2: «Рефералка» готова.
   Етап 5, крок 3: «База знань» готова (19, 1.10).
   Етап 5, крок 5: «Аналітика» готова (18, 1.10) — заглушок у меню більше немає.
   Оновлено: 21.12.2026 · Етап 5, крок 5
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const dict = {
    // Порядок і назви — як у ТЗ 2.3
    palette: [
      { id: 'blue', name: 'синій' },
      { id: 'indigo', name: 'індиго' },
      { id: 'violet', name: 'фіолетовий' },
      { id: 'pink', name: 'малиновий' },
      { id: 'red', name: 'червоний' },
      { id: 'terracotta', name: 'теракотовий' },
      { id: 'amber', name: 'бурштиновий' },
      { id: 'green', name: 'зелений' },
      { id: 'teal', name: 'бірюзовий' },
      { id: 'slate', name: 'сіро-синій' }
    ],

    // ТЗ 2.8: кораловий (за замовчуванням), червоний, малиновий, помаранчевий
    hot: [
      { id: 'coral', name: 'кораловий' },
      { id: 'red', name: 'червоний' },
      { id: 'crimson', name: 'малиновий' },
      { id: 'orange', name: 'помаранчевий' }
    ],

    themes: [
      { id: 'dark', label: 'Темна', icon: 'moon' },
      { id: 'light', label: 'Світла', icon: 'sun' },
      { id: 'system', label: 'Як у системі' }
    ],

    // ТЗ 2.2 (темна), 2.3 (бурштиновий), 2.8 (кораловий)
    defaults: { theme: 'dark', accent: 'amber', hot: 'coral' },

    // ТЗ 2.7: за замовчуванням Марко — бурштиновий, Назік — бірюзовий
    people: {
      marko: { id: 'marko', name: 'Марко', initial: 'М', color: 'amber', partner: 'nazik' },
      nazik: { id: 'nazik', name: 'Назік', initial: 'Н', color: 'teal', partner: 'marko' }
    },

    /* Розділи меню. stage — етап, на якому розділ з’явиться (ТЗ 27.1);
       step — крок етапу; ready — розділ уже працює. */
    sections: [
      {
        group: 'Робота',
        items: [
          { id: 'home', label: 'Головна', icon: 'house', stage: 2, step: 4, ready: true },
          { id: 'tasks', label: 'Задачі', icon: 'tasks', stage: 2, step: 1, ready: true },
          { id: 'orders', label: 'Замовлення', icon: 'orders', stage: 1, step: 3, ready: true },
          { id: 'clients', label: 'Клієнти', icon: 'users', stage: 1, step: 2, ready: true },
          { id: 'calendar', label: 'Календар', icon: 'calendar', stage: 2, step: 3, ready: true }
        ]
      },
      {
        group: 'Гроші',
        items: [
          { id: 'finance', label: 'Фінанси', icon: 'wallet', stage: 3, step: 5, ready: true },
          { id: 'price', label: 'Прайс', icon: 'tag', stage: 3, step: 1, ready: true },
          { id: 'referral', label: 'Рефералка', icon: 'link', stage: 4, step: 2, ready: true }
        ]
      },
      {
        group: 'Інше',
        items: [
          { id: 'analytics', label: 'Аналітика', icon: 'chart', stage: 5, step: 5, ready: true },
          { id: 'knowledge', label: 'База знань', icon: 'book', stage: 5, step: 3, ready: true },
          { id: 'settings', label: 'Налаштування', icon: 'sliders', ready: true }
        ]
      }
    ],

    // Телефон (ТЗ 2.10): меню внизу — ці чотири + «Ще»
    mobileNav: ['home', 'tasks', 'orders', 'clients'],

    // CRM відкривається на Головній (ТЗ 2.5; до етапу 2, кроку 4 — на «Замовленнях», рішення П1)
    startRoute: 'home'
  };

  dict.section = (id) => {
    for (const g of dict.sections) {
      const it = g.items.find((x) => x.id === id);
      if (it) return it;
    }
    return null;
  };
  dict.paletteName = (id) => (dict.palette.find((c) => c.id === id) || {}).name || '';
  dict.hotName = (id) => (dict.hot.find((c) => c.id === id) || {}).name || '';
  dict.isColor = (id) => dict.palette.some((c) => c.id === id);
  dict.isHot = (id) => dict.hot.some((c) => c.id === id);
  dict.isTheme = (id) => dict.themes.some((t) => t.id === id);

  NG.dict = dict;
})(window.NG);
