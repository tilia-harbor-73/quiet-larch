/* ==========================================================================
   js/alerts.js — сповіщення, які залежать від дат (ТЗ 5.2), і перевірка
   їх щоразу, коли хтось відкриває CRM (3.9, 5.1), а далі — поки CRM
   відкрита (кожні 5 хвилин і після кожної зміни даних).

   Етап 2, крок 2:
   • до дедлайну замовлення чи частини (теорія й емпірика повних пакетів, 8.4)
     лишилося 48 годин — поки роботу (частину) не здано; дата без години —
     дедлайн сьогодні, завтра чи післязавтра, як «горить» (2.8). Етапи — ні
     (рішення Е2-2);
   • клієнт затримує матеріали: «отримати до» минуло, а таблиці з результатами
     чи план-графіка ще немає (4.5, рішення Е2-1);
   • оплата прострочена: минуло 2 дні від здачі роботи чи частини, а повністю
     не оплачено — «не оплачено» або «оплачено частково» (26.12; рішення Е2-10 —
     так само, як «не оплачено» горить у 2.8);
   • настав день «повернутися до» відкладеної задачі (6.9).
   Про замовлення — обом (спільні, рішення Е2-5); про задачу — тому, кому
   вона (обом, якщо спільна).
   Кожне сповіщення приходить один раз: у нього сталий номер (з типу, запису
   й дати), і CRM створює його «транзакцією» лише тоді, коли такого ще немає, —
   тож навіть якщо CRM одночасно відкрита в Марка й Назіка (чи на кількох
   пристроях), дубля не буде. Змінилася дата (дедлайн, «отримати до», день
   здачі, «повернутися до») — і сповіщення може прийти знову, вже про нову дату.
   Етап 2, крок 3: настав час щорічного нагадування (7.2, рішення Е2-6) —
   спершу CRM ставить спільну задачу від CRM (js/calendar/reminders.js),
   потім обом приходить сповіщення з посиланням на неї; 1 вересня (перехід
   курсу, CRM робить його сама) — лише сповіщення. Того дня або протягом
   7 днів, якщо CRM ніхто не відкривав.
   Етап 3, крок 2: ранній тариф (13.2а) — до кінця 14-денного строку на тему
   й методичку лишилося 3 дні (і менше), а їх ще немає; строк минув — «ранній
   тариф перестав діяти». Лише курсові й дипломи з раннім записом, ще не
   здані; особистих клієнтів Марка це не стосується (Е3-18). Обом.
   Етап 3, крок 7 (js/money/kasa.js), обом:
   • час закривати місяць — місяць скінчився, а в касі є що ділити (3.9, 16.7);
     один раз на місяць;
   • резерв нижчий за ліміт (15.3, 15.5) — після кожного закриття, яке лишило
     резерв нижчим за ліміт (і після «Стартових залишків», поки закриттів
     немає): наступний розподіл — економний.
   Етап 4, крок 2: у клієнта за 2 тижні згорить купон (5.2, 11.6 — правило 4) —
   окремо для строку на наукову і для строку на курсову чи диплом
   (js/rating/referral.js); обом; про заморожений купон «проблемного» — теж,
   з позначкою (11.8, «Без питань» плану етапу 4). Використаний купон — ні.
   Етап 5, крок 4: досягнуто milestone (5.2, 20.2; js/money/premiums.js) —
   спершу CRM звіряє й записує премії (NG.prem.sync: нараховує, знімає ще не
   виплачені, якщо умова більше не виконується, змінює рівень сильного місяця
   попереднього місяця), потім обом — «Премію нараховано», «Сильний місяць»,
   «Премію знято». Номер сповіщення — з номера премії й лічильника нарахувань
   (після зняття й нового нарахування приходить нове, дубля немає).
   Етап 5, крок 6: доки на будь-якому пристрої триває відновлення з копії
   (NG.backup.restoring), перевірка чекає: за наполовину відновленими даними
   вона нарахувала б чи зняла премію й написала зайве сповіщення.
   Оновлено: 22.12.2026 · Етап 5, крок 6
   ========================================================================== */
window.NG = window.NG || {};

(function (NG) {
  'use strict';

  const U = NG.utils;
  const O = () => NG.orders;
  const W = () => NG.work;
  const T = () => NG.tasks;
  const COLLS = ['clients', 'orders', 'tasks', 'notifications', 'settings', 'money', 'expenses'];
  const EVERY = 5 * 60 * 1000;
  const MAX = 100;            // за один раз — не більше 100 нових сповіщень
  const PEOPLE = () => Object.keys(NG.dict.people);
  const inflight = new Set(); // номери, які вже записуються
  let started = false;
  let running = false;
  let again = false;
  let soon = null;

  const days = (n) => `${n} ${U.plural(n, ['день', 'дні', 'днів'])}`;
  const EARLY_WARN = 3; // за скільки днів до кінця строку на тему й методичку попередити (5.2)
  /** Сталий номер сповіщення: a-тип-ключ-кому (лише літери, цифри, «-» і «_»). */
  const idOf = (type, key, to) => ('a-' + type + '-' + key + '-' + to).replace(/[^A-Za-z0-9_-]+/g, '_');

  // ---------- Що має бути сповіщенням зараз ----------
  /** [{ id, data }] — кандидати; ті, що вже є в базі, відсіюються в run(). */
  function candidates(nowIn) {
    const now = nowIn == null ? Date.now() : nowIn;
    const today = U.kyivDay(now);
    const out = [];
    const push = (type, key, to, data) => to.forEach((p) => out.push({
      id: idOf(type, key, p),
      data: Object.assign({ to: p, by: 'auto', type, key, at: new Date(now).toISOString(), readAt: null }, to.length > 1 ? { shared: true } : {}, data)
    }));

    NG.store.list('orders').forEach((o) => {
      const title = O().title(o);
      const two = W().isTwoPart(o);

      // 48 годин до дедлайну замовлення чи частини (5.2, рішення Е2-2)
      if (O().TO_SUBMIT.includes(o.status)) {
        const dl = [];
        if (two && !W().partDone(o, 'theory') && W().partDeadline(o, 'theory')) dl.push({ part: 'theory', date: W().partDeadline(o, 'theory'), time: '', pre: 'теорія: ' });
        if (o.deadline) dl.push({ part: two ? 'empirics' : 'order', date: o.deadline, time: o.deadlineTime || '', pre: two ? 'емпірика: ' : '' });
        dl.forEach((d) => {
          const x = O().deadlineHot(d.date, d.time, now, d.pre);
          if (!x || x.id !== 'soon') return;
          push('deadline48', `${o.id}_${d.part}_${d.date}_${d.time}`, PEOPLE(), {
            orderId: o.id, part: d.part === 'order' ? null : d.part,
            title: 'До дедлайну — 48 годин',
            text: `${title} — ${x.text} (${U.dateShort(d.date)}${d.time ? ', ' + d.time : ''}).`
          });
        });
      }

      // Клієнт затримує матеріали (4.5, 5.2, рішення Е2-1)
      NG.waits.openOf(o, today).forEach((v) => {
        if (!v.late) return;
        push('materials', `${o.id}_${v.id}_${v.due}`, PEOPLE(), {
          orderId: o.id, waitId: v.id,
          title: 'Клієнт затримує матеріали',
          text: `${title} — ${v.label}: мали надіслати до ${U.dateShort(v.due)}, чекаємо ${days(v.days)} (з ${U.dateShort(v.since)}).`
        });
      });

      // Ранній тариф: строк на тему й методичку (13.2а, 5.2) — обом
      if (NG.waits.orderOpen(o) && !o.materialsAt && NG.period.ready()) {
        const inf = NG.period.info(o, { today });
        if (inf && inf.early) {
          const until = inf.early.until;
          const left = U.daysBetween(today, until);
          const n = NG.period.markups().earlyDays;
          if (left >= 0 && left <= EARLY_WARN) {
            push('early3', `${o.id}_${until}`, PEOPLE(), {
              orderId: o.id,
              title: 'Тема й методичка: ранній тариф',
              text: `${title} — до кінця ${n}-денного строку на тему й методичку ${left === 0 ? 'лишився останній день' : 'лишилося ' + days(left)}, а їх ще немає. Ранній тариф — якщо надійдуть до ${U.dateShort(until)}.`
            });
          } else if (left < 0) {
            push('earlyoff', `${o.id}_${until}`, PEOPLE(), {
              orderId: o.id,
              title: 'Ранній тариф перестав діяти',
              text: `${title} — тема й методичка не надійшли до ${U.dateShort(until)}: ранній тариф не діє, період визначиться за датою отримання матеріалів.`
            });
          }
        }
      }

      // Оплата прострочена: 2 дні від здачі роботи чи частини (26.12)
      const payLate = (part, day) => {
        if (!day || U.daysBetween(day, today) < 2) return;
        const st = O().payStatusOf(o, part || undefined);
        if (st === 'paid') return;
        const pay = O().toPay(o, part || undefined);
        const what = part === 'theory' ? 'Теорію' : part === 'empirics' ? 'Емпірику' : 'Роботу';
        push('paylate', `${o.id}_${part || 'order'}_${day}`, PEOPLE(), {
          orderId: o.id, part: part || null,
          title: 'Оплата прострочена',
          text: `${title} — ${what} здано ${U.dateShort(day)}, ${st === 'partial' ? 'оплачено лише частково' : 'оплати ще немає'}` + (pay != null ? ` (до сплати ${U.money(pay, o.currency)}).` : '.')
        });
      };
      if (two) {
        if (W().partDone(o, 'theory') && (O().TO_SUBMIT.includes(o.status) || o.status === 'submitted')) payLate('theory', o.stages.theory.done);
        payLate('empirics', O().submittedDay(o));
      } else payLate('', O().submittedDay(o));
    });

    // «Повернутися до» відкладеної задачі (6.9)
    NG.store.list('tasks').forEach((t) => {
      if (t.status !== 'postponed' || !t.returnOn || t.returnOn > today) return;
      const to = T().whoOf(t);
      if (!to.length) return;
      push('taskreturn', `${t.id}_${t.returnOn}`, to, {
        taskId: t.id, href: '#/tasks/' + t.id,
        title: 'Час повернутися до задачі',
        text: `«${t.title}» — відкладено до ${U.dateShort(t.returnOn)}.`
      });
    });

    // Щорічні нагадування (7.2, 5.2): задача вже поставлена — сповіщення обом
    NG.reminders.dueNow(today).forEach(({ r, day }) => {
      const tid = NG.reminders.taskId(r.id, day);
      const t = r.kind === 'task' ? NG.store.get('tasks', tid) : null;
      if (r.kind === 'task' && (!t || t.deletedAt)) return;
      const when = NG.reminders.mdLabel(day.slice(5));
      push('yearly', `${r.id}_${day}`, PEOPLE(), t ? {
        taskId: tid, href: '#/tasks/' + tid,
        title: 'Щорічне нагадування',
        text: `${when}: ${r.title.charAt(0).toLowerCase() + r.title.slice(1)}. CRM поставила вам обом задачу.`
      } : {
        href: '#/clients',
        title: 'Щорічне нагадування',
        text: `${when}: перехід клієнтів на наступний курс — CRM робить це сама.`
      });
    });

    // Купони (5.2, 11.6.4): за 2 тижні згорить — окремо строк на наукову і на курсову чи диплом; обом
    const RF = NG.referral;
    if (RF && RF.ready()) {
      const X = NG.rating.context({ today });
      RF.expiring(X).forEach((x) => {
        const c = x.owner;
        const f = X.byId.get(x.k.friendId);
        const what = x.kind === 'science' ? `купон на наукову роботу (${NG.rating.MINUS}${U.num(x.k.science.pct)}%)` : `купон на курсову чи диплом (${RF.addonsText(x.k)})`;
        const also = x.kind === 'science' && today <= x.k.course.until ? ` На курсову чи диплом він діє до ${U.dateShort(x.k.course.until)}.` : '';
        push('coupon', `${x.k.id}_${x.kind}_${x.until}`, PEOPLE(), {
          clientId: c.id, href: '#/clients/' + c.id, couponId: x.k.id, kind: x.kind, frozen: x.frozen,
          title: x.frozen ? 'Згорить купон (заморожений)' : 'Згорить купон',
          text: `${NG.clients.fullName(c)} — ${what} за друга ${f ? NG.clients.fullName(f) : ''} діє до ${U.dateShort(x.until)}: ${x.left === 0 ? 'сьогодні останній день' : 'лишилося ' + days(x.left)}.${also}` +
            (x.frozen ? ' Купон заморожений: клієнт «проблемний», користуватися ним не можна, а строк іде далі (11.8).' : '')
        });
      });
    }

    // Премії (5.2, 20.2): нараховано, сильний місяць, знято — обом (js/money/premiums.js)
    if (NG.prem && NG.premiums && NG.premiums.ready()) {
      try { NG.prem.notices(push, NG.premiums.current()); } catch (e) { console.warn('NewGen: сповіщення про премії', e); }
    }

    // Каса (5.2, 16.7, 15.3): час закривати місяць; резерв нижчий за ліміт — обом
    const KS = NG.kasa;
    if (KS && KS.ready()) {
      const pend = KS.pendingMonth(today);
      if (pend) {
        push('closemonth', pend, PEOPLE(), {
          href: '#/finance/kasa',
          title: 'Час закривати місяць',
          text: `${U.cap(KS.monthWord(pend))} скінчився: CRM підготувала розподіл каси — перевір і підтверди «Закрити ${KS.monthWord(pend)}» (Фінанси → Каса).`
        });
      }
      const last = KS.lastClosing();
      const st = NG.wallets.startDoc();
      const key = last ? last.month : st ? 'start_' + (st.date || '') : '';
      if (key) {
        const rs = KS.reserveState();
        if (!rs.full) {
          const resText = ['UAH', 'USD'].filter((c) => Math.round(rs.reserve[c] * 100)).map((c) => U.money(rs.reserve[c], c)).join(' і ') || '0 грн';
          push('reserve', key, PEOPLE(), {
            href: '#/finance/kasa',
            title: 'Резерв нижчий за ліміт',
            text: `Резерв ${resText}${Math.round(rs.reserve.USD * 100) && rs.rate ? ` (≈ ${U.money(rs.value, 'UAH')})` : ''} з ліміту ${U.money(rs.limit.value, 'UAH')} — поки він не заповнений, касу ділимо економно (15.5).`
          });
        }
      }
    }
    return out;
  }

  // ---------- Перевірка ----------
  const ready = () => NG.session.state.phase === 'ready' && !!NG.session.state.person && COLLS.every((n) => NG.store.synced(n));

  async function run() {
    if (!ready()) return;
    if (NG.backup && NG.backup.restoring()) { schedule(5000); return; }
    if (running) { again = true; return; }
    running = true;
    try {
      // Спершу — задачі щорічних нагадувань (сповіщення посилається на задачу)
      try {
        await NG.reminders.ensureTasks();
      } catch (e) {
        console.warn('NewGen: задачі нагадувань — спробую пізніше', e && (e.code || e.message));
      }
      // Премії: звірити й записати до сповіщень (сповіщення беруться із записів премій)
      try {
        if (NG.prem) await NG.prem.sync();
      } catch (e) {
        console.warn('NewGen: премії — спробую пізніше', e && (e.code || e.message || e));
      }
      const fresh = candidates().filter((c) => !NG.store.get('notifications', c.id) && !inflight.has(c.id)).slice(0, MAX);
      if (fresh.length) {
        fresh.forEach((c) => inflight.add(c.id));
        try {
          await NG.store.createMissing('notifications', fresh);
        } catch (e) {
          console.warn('NewGen: сповіщення за часом — спробую пізніше', e && (e.code || e.message));
        } finally {
          fresh.forEach((c) => inflight.delete(c.id));
        }
      }
    } finally {
      running = false;
      if (again) { again = false; schedule(); }
    }
  }

  /** Перевірити трохи згодом; якщо перевірку вже заплановано — не відкладати її (дані можуть мінятися безперервно). */
  function schedule(ms) {
    if (soon) return;
    soon = setTimeout(() => { soon = null; run(); }, ms == null ? 1500 : ms);
  }

  /** Коли хтось увійшов (js/app.js): перша перевірка — щойно дані звірено з базою. */
  function start() {
    if (started) return;
    started = true;
    COLLS.forEach((n) => NG.store.on(n, () => schedule()));
    setInterval(run, EVERY);
    document.addEventListener('ng:daychange', () => schedule(0));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') schedule(500); });
    schedule(1000);
  }

  NG.alerts = { start, run, candidates, idOf };
})(window.NG);
