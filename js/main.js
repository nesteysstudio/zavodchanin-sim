(function () {
  const SAVE_KEY = 'zavodchanin_save_v5';
  const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const DAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

  const DATA = {
    config: {
      startDate: '2025-09-01',
      startStats: { money: 6500, health: 90, energy: 85, mood: 75, reputation: 40, skill: 15, alcohol: 10 },
      seasons: {
        autumn: { label: 'Осень' },
        winter: { label: 'Зима' },
        spring: { label: 'Весна' },
        summer: { label: 'Лето' }
      }
    },
    factories: [
      {
        id: 'rzm',
        name: 'РМЗ «Красный болт» (рядом с домом)',
        schedule: '5/2',
        scheduleLabel: '5/2 (только дневные)',
        payType: 'salary',
        payLabel: 'Оклад 32 000 ₽ + премия до 10 000 ₽',
        baseSalary: 32000,
        bonus: 10000,
        wakeTime: '06:30',
        commuteEnergy: 5,
        desc: 'Спокойный старый завод в 20 минутах на автобусе. Платят скромно, зато высыпаешься.'
      },
      {
        id: 'mashzavod',
        name: 'МашЗавод №4 (промзона на окраине)',
        schedule: '2/2_day',
        scheduleLabel: '2/2 (только дневные по 11 ч)',
        payType: 'piece',
        payLabel: 'Сделка: оплата за каждую деталь',
        baseSalary: 14000,
        bonus: 0,
        wakeTime: '05:30',
        commuteEnergy: 12,
        desc: 'Ехать через весь город — вставать в 5:30. Чем выше навык, тем дороже детали даёт мастер.'
      },
      {
        id: 'metkombinat',
        name: 'МетКомбинат «Сталь» (за городом)',
        schedule: '2/2_night',
        scheduleLabel: '2/2 (день / ночь, ночные +25%)',
        payType: 'salary',
        payLabel: 'Оклад 46 000 ₽ + премия 12 000 ₽ + ночные',
        baseSalary: 46000,
        bonus: 12000,
        wakeTime: '05:15',
        commuteEnergy: 15,
        desc: 'Высокая зарплата с первого месяца, но ночные смены и долгая дорога быстро жрут здоровье.'
      }
    ],
    characters: {
      mom: {
        id: 'mom',
        name: 'Галина Петровна',
        role: 'Мама',
        portrait: 'assets/portraits/mom.jpg',
        startMet: true,
        startRel: 75,
        introText: ''
      },
      master: {
        id: 'master',
        name: 'Виктор Иванович',
        role: 'Мастер цеха',
        portrait: 'assets/portraits/master.jpg',
        startMet: false,
        startRel: 45,
        introText: '«Новенький? Я Виктор Иванович, твой мастер. Слушай сюда: я выдаю партии деталей. Успеваешь в срок — живём дружно. Не успеваешь — остаёшься вечерить или выходишь в выходной».'
      },
      partner: {
        id: 'partner',
        name: 'Серёга «Болт»',
        role: 'Напарник у соседнего станка',
        portrait: 'assets/portraits/partner.jpg',
        startMet: false,
        startRel: 50,
        introText: '«Здорово, студент! Я Серёга, тут меня Болтом кличут. Совет на первый день: если на смене попёрло и сделал больше нормы — лучше припрячь лишнее в заначку. Сдашь Иванычу два раза сверх плана — он норму задерет».'
      }
    },
    statuses: {
      sleep_deprived: { name: 'Недосып', type: 'debuff', desc: 'Меньше деталей за смену и выше риск брака' },
      hungry: { name: 'Голод', type: 'debuff', desc: 'Нет денег на еду: -10 здоровья каждый день' }
    },
    parts: [
      { id: 1, name: 'Шайба стопорная М12', tier: 1, price: 65, daily: 24, scrapFine: 120 },
      { id: 5, name: 'Втулка распорная простая', tier: 1, price: 80, daily: 22, scrapFine: 140 }
    ],
    events: []
  };

  let state = null;

  async function loadExternalData() {
    try {
      const [partsRes, eventsRes] = await Promise.all([
        fetch('./data/parts.json?v=5'),
        fetch('./data/events.json?v=5')
      ]);
      if (partsRes.ok) {
        const p = await partsRes.json();
        if (Array.isArray(p) && p.length > 0) DATA.parts = p;
      }
      if (eventsRes.ok) {
        const e = await eventsRes.json();
        if (Array.isArray(e) && e.length > 0) DATA.events = e;
      }
    } catch {}
  }

  function getDateInfo(isoDate) {
    const d = new Date(isoDate + 'T12:00:00');
    const month = d.getMonth();
    const dayOfWeek = d.getDay();
    let season = 'autumn';
    if (month === 11 || month <= 1) season = 'winter';
    else if (month >= 2 && month <= 4) season = 'spring';
    else if (month >= 5 && month <= 7) season = 'summer';
    return {
      day: d.getDate(),
      month,
      dayOfWeek,
      season,
      formatted: `${d.getDate()} ${MONTHS[month]}, ${DAYS[dayOfWeek]}`
    };
  }

  function addDays(isoDate, days) {
    const d = new Date(isoDate + 'T12:00:00');
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function hasSave() {
    try { return Boolean(localStorage.getItem(SAVE_KEY)); } catch { return false; }
  }
  function saveGame() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch {}
  }
  function loadSavedGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      state = JSON.parse(raw);
      return true;
    } catch { return false; }
  }

  // Генерация партии: сложные детали имеют крупные партии до 1000 шт., счётчик переработки сбрасывается
  function createNewBatch(skill) {
    let maxTier = 1;
    if (skill >= 75) maxTier = 4;
    else if (skill >= 50) maxTier = 3;
    else if (skill >= 25) maxTier = 2;

    const pool = DATA.parts.filter(p => p.tier <= maxTier);
    const topPool = pool.filter(p => p.tier === maxTier);
    const chosenPool = (topPool.length > 0 && Math.random() < 0.7) ? topPool : pool;
    const part = chosenPool[Math.floor(Math.random() * chosenPool.length)] || DATA.parts[0];

    // Норма за смену ~18–26 шт.
    const dailyNorm = Math.max(18, Math.min(26, part.daily));

    // Размер партии зависит от сложности детали
    const tierRanges = {
      1: [80, 160],
      2: [200, 360],
      3: [450, 700],
      4: [750, 1000]
    };
    const [minTotal, maxTotal] = tierRanges[part.tier] || [100, 160];
    const rawTotal = minTotal + Math.floor(Math.random() * (maxTotal - minTotal + 1));
    const total = Math.round(rawTotal / 10) * 10;
    const shiftsTotal = Math.ceil(total / dailyNorm);

    return {
      part,
      dailyNorm,
      total,
      done: 0,
      shiftsTotal,
      shiftsLeft: shiftsTotal,
      overworkCount: 0 // сбрасывается на каждой новой партии
    };
  }

  function startNewGame(factory) {
    const relations = {};
    for (const [id, ch] of Object.entries(DATA.characters)) {
      relations[id] = { met: ch.startMet, value: ch.startRel };
    }
    const startSkill = DATA.config.startStats.skill;
    state = {
      date: DATA.config.startDate,
      dayCount: 1,
      factoryId: factory.id,
      phase: 'morning',
      livesWithMom: true,
      extraShiftOwed: false,
      stats: { ...DATA.config.startStats },
      relations,
      batch: createNewBatch(startSkill),
      quota: {
        todayDone: 0,
        stash: 0,
        monthPiecePay: 0,
        monthBonusPenalty: 0,
        nightShiftsMonth: 0
      },
      statuses: [],
      lastEventIds: [],
      history: [`1 сен: Устроился на ${factory.name}.`],
      gameOver: null
    };
    addHistory(`Партия: ${state.batch.part.name} (${state.batch.total} шт., норма ${state.batch.dailyNorm}/см.).`);
    saveGame();
  }

  function clampStats() {
    ['health', 'energy', 'mood', 'reputation', 'skill', 'alcohol'].forEach(k => {
      state.stats[k] = Math.max(0, Math.min(100, Math.round(state.stats[k])));
    });
    Object.values(state.relations).forEach(r => {
      r.value = Math.max(0, Math.min(100, Math.round(r.value)));
    });
    state.stats.money = Math.round(state.stats.money);
  }

  function addHistory(text) {
    state.history.unshift(text);
    if (state.history.length > 50) state.history.pop();
  }

  function getFactory() {
    return DATA.factories.find(f => f.id === state.factoryId) || DATA.factories[0];
  }

  function isWorkDay(dayCount, schedule, dayOfWeek) {
    if (state.extraShiftOwed) return true;
    if (schedule === '5/2') return dayOfWeek >= 1 && dayOfWeek <= 5;
    return ((dayCount - 1) % 4) < 2;
  }

  function isNightShift() {
    const f = getFactory();
    if (f.schedule !== '2/2_night') return false;
    return Math.floor((state.dayCount - 1) / 4) % 2 === 1;
  }

  function checkGameOver() {
    const s = state.stats;
    if (s.health <= 0) {
      state.gameOver = {
        title: 'Здоровье на нуле',
        desc: s.alcohol >= 60 ? 'Алкоголь добил организм.' : 'Недосып, голод и смены довели до реанимации.'
      };
    } else if (s.reputation <= 0) {
      state.gameOver = {
        title: 'Увольнение по статье',
        desc: 'Виктор Иванович подписал приказ об увольнении. Заводская проходная закрыта.'
      };
    } else if (state.livesWithMom && state.relations.mom.value <= 0) {
      state.gameOver = {
        title: 'Выгнали из дома',
        desc: 'Мама больше не готова тебя терпеть. Жить негде.'
      };
    }
    if (state.gameOver) {
      saveGame();
      renderGameOver();
      return true;
    }
    return false;
  }

  function applyEffects(eff = {}) {
    for (const [k, v] of Object.entries(eff)) {
      if (k in state.stats) state.stats[k] += v;
      else if (state.relations[k]) state.relations[k].value += v;
    }
    clampStats();
  }

  function triggerMeetIfNeeded(charId) {
    const rel = state.relations[charId];
    const ch = DATA.characters[charId];
    if (rel && !rel.met) {
      rel.met = true;
      saveGame();
      showEventModal({
        charId,
        isFirstMeet: true,
        title: `Знакомство: ${ch.name}`,
        text: ch.introText,
        choices: [{ text: 'Понял, будем знакомы' }]
      }, () => renderGameScreen());
      return true;
    }
    return false;
  }

  function tryTriggerRandomEvent(phase, onAfter) {
    if (Math.random() > 0.60 || DATA.events.length === 0) return false;

    const pool = DATA.events.filter(ev => {
      if (!ev.phases.includes(phase)) return false;
      if (ev.charId && state.relations[ev.charId] && !state.relations[ev.charId].met) return false;
      if (typeof ev.livesWithMom === 'boolean' && ev.livesWithMom !== state.livesWithMom) return false;
      if (state.lastEventIds.includes(ev.id)) return false;
      return true;
    });

    if (pool.length === 0) return false;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    state.lastEventIds.push(picked.id);
    if (state.lastEventIds.length > 12) state.lastEventIds.shift();

    showEventModal(picked, (choice) => {
      if (choice && choice.effects) applyEffects(choice.effects);
      saveGame();
      renderGameScreen();
      if (onAfter) onAfter();
    });
    return true;
  }

  function advanceTime() {
    if (!state || checkGameOver()) return;
    const f = getFactory();
    const info = getDateInfo(state.date);

    if (state.phase === 'dayoff') {
      if (tryTriggerRandomEvent('dayoff', () => {
        endDayRoutine();
        nextCalendarDay();
        saveGame();
        renderGameScreen();
      })) return;
      endDayRoutine();
      nextCalendarDay();
      saveGame();
      renderGameScreen();
      return;
    }

    if (state.phase === 'morning') {
      state.phase = 'commute';
      if (state.stats.energy < 30 && !state.statuses.includes('sleep_deprived')) {
        state.statuses.push('sleep_deprived');
      }
    } else if (state.phase === 'commute') {
      state.stats.energy -= f.commuteEnergy;
      const busCost = info.season === 'winter' ? 100 : 90;
      if (state.stats.money >= busCost) state.stats.money -= busCost;
      state.phase = 'shift1';
      clampStats();
      saveGame();
      renderGameScreen();
      if (triggerMeetIfNeeded('master')) return;
      if (state.dayCount >= 2 && triggerMeetIfNeeded('partner')) return;
      tryTriggerRandomEvent('shift1');
      return;
    } else if (state.phase === 'shift1') {
      state.stats.energy -= 10;
      state.phase = 'shift2';
    } else if (state.phase === 'shift2') {
      workShiftAuto();
      return;
    } else if (state.phase === 'evening') {
      if (tryTriggerRandomEvent('evening', () => {
        endDayRoutine();
        nextCalendarDay();
        saveGame();
        renderGameScreen();
      })) return;
      endDayRoutine();
      nextCalendarDay();
    }

    clampStats();
    saveGame();
    renderGameScreen();
  }

  // Автоматический расчёт выработки строго по показателям героя
  function calcShiftOutput(dailyNorm) {
    const s = state.stats;
    const sleepBad = state.statuses.includes('sleep_deprived');

    // Плохое состояние -> меньше нормы
    if (sleepBad || s.energy < 40 || s.mood < 30) {
      let mult = 0.80;
      if (s.energy < 25) mult -= 0.20;
      if (sleepBad) mult -= 0.12;
      if (s.mood < 30) mult -= 0.08;
      const produced = Math.max(4, Math.round(dailyNorm * mult));

      let scrap = 0;
      const scrapChance = 0.08 + (sleepBad ? 0.07 : 0);
      if (Math.random() < scrapChance) scrap = 1;
      return { good: Math.max(1, produced - scrap), scrap };
    }

    // Отличное состояние -> перевыполнение нормы!
    if (s.energy >= 70 && s.mood >= 60) {
      const extra = 3 + Math.floor(s.skill / 25) + (s.energy >= 85 ? 2 : 0);
      return { good: dailyNorm + extra, scrap: 0 };
    }

    // Среднее состояние -> ровно норма (с минимальным шансом случайного брака 2%)
    const scrap = Math.random() < 0.02 ? 1 : 0;
    return { good: dailyNorm - scrap, scrap };
  }

  // Автоматическая отработка смены
  function workShiftAuto() {
    const f = getFactory();
    const night = isNightShift();
    const b = state.batch;
    const part = b.part;
    state.extraShiftOwed = false;

    const res = calcShiftOutput(b.dailyNorm);
    state.stats.energy -= night ? 28 : 18;
    if (night) { state.stats.health -= 4; state.quota.nightShiftsMonth += 1; }
    state.stats.skill += 2;

    if (res.scrap > 0) {
      const fine = res.scrap * part.scrapFine;
      if (f.payType === 'piece') {
        state.quota.monthPiecePay = Math.max(0, state.quota.monthPiecePay - fine);
      } else {
        state.quota.monthBonusPenalty += fine;
      }
      state.stats.reputation -= 2 * res.scrap;
      addHistory(`Брак (${res.scrap} шт. «${part.name}»): вычет ${fine} ₽.`);
    }

    // Если по показателям вышло БОЛЬШЕ нормы — даём выбор: заначка или сдать мастеру
    if (res.good > b.dailyNorm) {
      const extra = res.good - b.dailyNorm;
      showEventModal({
        charId: 'partner',
        title: `Отличная смена! (+${extra} шт. сверх нормы)`,
        text: `Ты сегодня в отличной форме: сделал ${res.good} шт. при норме ${b.dailyNorm} шт. Куда деть лишние ${extra} шт.?`,
        choices: [
          {
            text: `Спрятать ${extra} шт. в заначку`,
            hint: `В план пойдёт ровно ${b.dailyNorm} шт., а ${extra} шт. останутся на чёрный день.`,
            action: 'stash'
          },
          {
            text: `Сдать всё мастеру (${res.good} шт.)`,
            hint: `Быстрее закроешь партию, +3 Мастер. Внимание: 2 раза за партию = поднимут норму! (${b.overworkCount}/2)`,
            action: 'give_master'
          }
        ]
      }, (ch) => {
        b.shiftsLeft -= 1;
        if (ch.action === 'stash') {
          state.quota.todayDone = b.dailyNorm;
          b.done += b.dailyNorm;
          state.quota.stash += extra;
          if (f.payType === 'piece') state.quota.monthPiecePay += b.dailyNorm * part.price;
          addHistory(`Смена: ${b.dailyNorm} шт. в план, ${extra} шт. в заначку.`);
          checkBatchEnd();
        } else {
          state.quota.todayDone = res.good;
          b.done += res.good;
          state.relations.master.value += 3;
          state.stats.reputation += 2;
          b.overworkCount += 1;
          if (f.payType === 'piece') state.quota.monthPiecePay += res.good * part.price;
          addHistory(`Сдал мастеру сверх нормы: ${res.good} шт.`);

          if (b.overworkCount >= 2) {
            b.dailyNorm += 3;
            b.overworkCount = 0;
            addHistory(`Мастер поднял дневную норму по партии до ${b.dailyNorm} шт./см.!`);
            showEventModal({
              charId: 'master',
              title: 'Норма выработки повышена',
              text: `«Молодец, вижу — можешь делать больше. По этой партии твоя новая норма — ${b.dailyNorm} шт. в смену!»`,
              choices: [{ text: 'Попал...' }]
            }, () => checkBatchEnd());
            return;
          }
          checkBatchEnd();
        }
      });
      return;
    }

    // Обычная или слабая выработка (<= нормы)
    state.quota.todayDone = res.good;
    b.done += res.good;
    b.shiftsLeft -= 1;
    if (f.payType === 'piece') state.quota.monthPiecePay += res.good * part.price;

    if (res.good < b.dailyNorm) {
      addHistory(`Усталость сказалась: сделал ${res.good} из ${b.dailyNorm} шт.`);
    } else {
      state.stats.reputation += 1;
      addHistory(`Смена закрыта ровно в норму: ${res.good} шт.`);
    }

    checkBatchEnd();
  }

  // Поспать на смене за счёт заначки
  function sleepWithStash() {
    const f = getFactory();
    const b = state.batch;
    const need = b.dailyNorm;
    state.extraShiftOwed = false;

    state.quota.stash -= need;
    state.quota.todayDone = need;
    b.done += need;
    b.shiftsLeft -= 1;
    state.stats.energy += 22;
    state.stats.mood += 10;
    if (f.payType === 'piece') state.quota.monthPiecePay += need * b.part.price;

    if (Math.random() < 0.35) {
      const isGood = state.relations.master.value >= 65;
      showEventModal({
        charId: 'master',
        title: 'Спалился со сном в цеху!',
        text: isGood
          ? 'Виктор Иванович растолкал тебя за станком: «Ты чё творишь? Ладно, я к тебе хорошо отношусь — на первый раз промолчу, но больше не попадайся».'
          : 'Виктор Иванович в ярости: «Спишь на смене?! Да ещё и детали мухлюешь! Лишаю премии и пишу докладную!»',
        choices: [{ text: 'Виноват, Иваныч...' }]
      }, () => {
        if (isGood) state.relations.master.value -= 10;
        else {
          state.relations.master.value -= 18;
          state.stats.reputation -= 15;
          state.quota.monthBonusPenalty += 3000;
        }
        checkBatchEnd();
      });
      return;
    } else {
      addHistory('Удачно поспал на смене и сдал план из заначки!');
    }

    checkBatchEnd();
  }

  function checkBatchEnd() {
    const b = state.batch;
    const f = getFactory();

    if (b.done >= b.total) {
      addHistory(`Партия «${b.part.name}» (${b.total} шт.) успешно сдана!`);
      state.stats.reputation += 5;
      state.relations.master.value += 5;
      state.batch = createNewBatch(state.stats.skill);
      addHistory(`Новая партия: ${state.batch.part.name} (${state.batch.total} шт., норма ${state.batch.dailyNorm}/см.).`);
      state.phase = 'evening';
      clampStats(); saveGame(); renderGameScreen();
      return;
    }

    if (b.shiftsLeft <= 0) {
      const rem = b.total - b.done;
      showEventModal({
        charId: 'master',
        title: 'Срок партии вышел!',
        text: `Партия «${b.part.name}» не закрыта — не хватает ${rem} шт. Виктор Иванович ждёт решения:`,
        choices: [
          {
            text: `Остаться вечерить (добить ${rem} шт. сейчас)`,
            hint: '-28 Энергия, -8 Настроение, завтра Недосып. Партия закрыта без штрафа.',
            action: 'overtime_night'
          },
          {
            text: 'Выйти в доп. смену в свой выходной',
            hint: 'Ближайший выходной станет рабочим, -6 Настроение. Без штрафа.',
            action: 'extra_shift'
          },
          {
            text: 'Сдать сколько есть',
            hint: '-12 Репутация, -10 Мастер, штраф 1 500 ₽ из премии.',
            action: 'give_up'
          }
        ]
      }, (ch) => {
        if (ch.action === 'overtime_night') {
          state.stats.energy -= 28;
          state.stats.mood -= 8;
          if (!state.statuses.includes('sleep_deprived')) state.statuses.push('sleep_deprived');
          if (f.payType === 'piece') state.quota.monthPiecePay += rem * b.part.price;
          addHistory(`Остался вечерить и добил партию «${b.part.name}».`);
          state.batch = createNewBatch(state.stats.skill);
        } else if (ch.action === 'extra_shift') {
          state.extraShiftOwed = true;
          b.shiftsLeft = 1;
          state.stats.mood -= 6;
          addHistory('Договорился выйти в дополнительную смену в выходной.');
        } else {
          state.stats.reputation -= 12;
          state.relations.master.value -= 10;
          state.quota.monthBonusPenalty += 1500;
          addHistory(`Сдал партию с недобором (-${rem} шт.). Штраф и выговор.`);
          state.batch = createNewBatch(state.stats.skill);
        }
        state.phase = 'evening';
        clampStats(); saveGame(); renderGameScreen();
      });
      return;
    }

    state.phase = 'evening';
    clampStats();
    saveGame();
    renderGameScreen();
  }

  function endDayRoutine() {
    if (state.stats.money >= 350) {
      state.stats.money -= 350;
      state.statuses = state.statuses.filter(s => s !== 'hungry');
    } else {
      if (!state.statuses.includes('hungry')) state.statuses.push('hungry');
      state.stats.health -= 10;
    }
    if (state.stats.alcohol >= 50) state.stats.health -= 3;
    state.stats.energy += 32;
    if (state.stats.energy >= 45) state.statuses = state.statuses.filter(s => s !== 'sleep_deprived');
    clampStats();
  }

  function nextCalendarDay() {
    state.date = addDays(state.date, 1);
    state.dayCount += 1;
    state.quota.todayDone = 0;

    const info = getDateInfo(state.date);
    const f = getFactory();

    if (info.day === 25) {
      const pay = Math.round(f.baseSalary * 0.4);
      state.stats.money += pay;
      addHistory(`${info.formatted}: Аванс +${pay.toLocaleString('ru-RU')} ₽.`);
    } else if (info.day === 10) {
      let pay = 0;
      if (f.payType === 'piece') {
        pay = Math.round(f.baseSalary * 0.6 + state.quota.monthPiecePay);
      } else {
        const finalBonus = Math.max(0, f.bonus - state.quota.monthBonusPenalty);
        pay = Math.round(f.baseSalary * 0.6 + finalBonus);
      }
      pay += state.quota.nightShiftsMonth * 1200;
      state.stats.money += pay;
      state.quota.monthPiecePay = 0;
      state.quota.monthBonusPenalty = 0;
      state.quota.nightShiftsMonth = 0;
      addHistory(`${info.formatted}: Зарплата +${pay.toLocaleString('ru-RU')} ₽.`);
    }

    const workToday = isWorkDay(state.dayCount, f.schedule, info.dayOfWeek);
    state.phase = workToday ? 'morning' : 'dayoff';
  }

  // --- ОТРИСОВКА UI ---
  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
  }

  function renderFactories(onSelect) {
    const wrap = document.getElementById('factories-list');
    wrap.innerHTML = '';
    DATA.factories.forEach(f => {
      const div = document.createElement('div');
      div.className = 'factory-card';
      div.innerHTML = `
        <h3>${f.name}</h3>
        <div class="factory-meta">
          <span>🕒 График: <strong>${f.scheduleLabel}</strong></span>
          <span>💰 Оплата: <strong>${f.payLabel}</strong></span>
          <span>⏰ Подъём: <strong>${f.wakeTime}</strong></span>
        </div>
        <p class="muted">${f.desc}</p>
        <button class="btn primary pixel">УСТРОИТЬСЯ СЮДА</button>
      `;
      div.querySelector('button').addEventListener('click', () => onSelect(f));
      wrap.appendChild(div);
    });
  }

  function renderGameScreen() {
    const info = getDateInfo(state.date);
    const f = getFactory();
    const night = isNightShift();
    const b = state.batch;

    document.getElementById('ui-date').textContent = info.formatted;
    const sEl = document.getElementById('ui-season');
    sEl.textContent = DATA.config.seasons[info.season].label;
    sEl.className = `badge season-${info.season} pixel`;
    document.getElementById('ui-money').textContent = state.stats.money.toLocaleString('ru-RU');
    document.getElementById('ui-job').textContent = f.name.split('(')[0].trim();

    const phaseMeta = {
      morning: { time: night ? '17:30' : f.wakeTime, act: state.extraShiftOwed ? 'Подъём (ДОП. СМЕНА)' : 'Подъём и сборы дома' },
      commute: { time: night ? '19:00' : '07:15', act: 'Дорога на автобусе до завода' },
      shift1:  { time: night ? '20:00' : '08:00', act: night ? 'Ночная смена (1-я половина)' : 'Смена у станка (1-я половина)' },
      shift2:  { time: night ? '02:00' : '13:00', act: 'Смена (2-я половина · выработка)' },
      evening: { time: night ? '08:30' : '18:30', act: night ? 'Отсыпной после ночи' : 'Вечер дома' },
      dayoff:  { time: '10:00', act: 'Выходной день' }
    }[state.phase];

    document.getElementById('ui-clock').textContent = phaseMeta.time;
    document.getElementById('banner-time').textContent = phaseMeta.time;
    document.getElementById('banner-activity').textContent = phaseMeta.act;

    document.getElementById('bar-health').style.width = `${state.stats.health}%`;
    document.getElementById('bar-energy').style.width = `${state.stats.energy}%`;
    document.getElementById('bar-mood').style.width = `${state.stats.mood}%`;
    document.getElementById('bar-alcohol').style.width = `${state.stats.alcohol}%`;

    const statusEl = document.getElementById('ui-statuses');
    statusEl.innerHTML = '';
    state.statuses.forEach(id => {
      const st = DATA.statuses[id];
      if (!st) return;
      const pill = document.createElement('span');
      pill.className = `status-pill ${st.type}`;
      pill.textContent = st.name;
      statusEl.appendChild(pill);
    });

    document.getElementById('ui-part-name').textContent = `${b.part.name} (${b.part.price} ₽/шт)`;
    document.getElementById('ui-quota').textContent = `${b.done} / ${b.total} шт. (ост. ${b.shiftsLeft} см.)`;
    document.getElementById('ui-stash').textContent = `${state.quota.stash} шт. · Норма: ${b.dailyNorm}/см.`;
    document.getElementById('ui-schedule').textContent = f.scheduleLabel;
    document.getElementById('ui-shift-type').textContent = state.phase === 'dayoff' ? 'Выходной' : (night ? 'Ночная (+25%)' : 'Дневная');

    const actTitle = document.getElementById('action-title');
    const actDesc = document.getElementById('action-desc');
    const actChoices = document.getElementById('action-choices');
    actChoices.innerHTML = '';

    if (state.phase === 'shift2') {
      actTitle.textContent = `Станок: ${b.part.name}`;
      actDesc.textContent = `Выработка зависит от твоей энергии, сна и настроения. Жми «Промотать время», чтобы отработать смену.`;

      if (state.quota.stash >= b.dailyNorm) {
        const btn = document.createElement('button');
        btn.className = 'btn ochre';
        btn.innerHTML = `😴 Поспать на смене (сдать ${b.dailyNorm} шт. из заначки)<span class="choice-hint">+22 Энергия, +10 Настроение. Риск 35% попасться мастеру!</span>`;
        btn.addEventListener('click', sleepWithStash);
        actChoices.appendChild(btn);
      }
    } else {
      actTitle.textContent = phaseMeta.act;
      actDesc.textContent = state.phase === 'dayoff'
        ? 'Сегодня выходной. Нажми «Промотать время», чтобы провести день и отдохнуть.'
        : 'Нажми «Промотать время» внизу, чтобы перейти к следующему этапу дня.';
    }

    const list = document.getElementById('relations-list');
    const metEntries = Object.entries(state.relations).filter(([, r]) => r.met);
    list.innerHTML = metEntries.map(([id, r]) => {
      const ch = DATA.characters[id];
      return `
        <div class="rel-item">
          <img class="rel-avatar" src="${ch.portrait}" alt="${ch.name}" onerror="this.style.display='none'" />
          <div class="rel-info">
            <div class="stat-row-head"><strong>${ch.name}</strong><span class="mono">${r.value}/100</span></div>
            <div class="muted" style="margin-bottom:4px">${ch.role}</div>
            <div class="bar"><div class="fill neutral" style="width:${r.value}%"></div></div>
          </div>
        </div>
      `;
    }).join('');

    const labels = {
      health: '❤️ Здоровье', energy: '⚡ Энергия', mood: '🧠 Настроение',
      reputation: '🏭 Репутация', skill: '🔧 Навык', alcohol: '🍺 Тяга к алкоголю'
    };
    document.getElementById('full-stats').innerHTML = Object.entries(labels).map(([k, l]) => `
      <div class="stat-row">
        <div class="stat-row-head"><span>${l}</span><span class="mono">${state.stats[k]}/100</span></div>
        <div class="bar"><div class="fill neutral" style="width:${state.stats[k]}%"></div></div>
      </div>
    `).join('');

    document.getElementById('history-log').innerHTML = state.history.map(h => `<div>• ${h}</div>`).join('');
  }

  function showEventModal(evt, onDone) {
    const modal = document.getElementById('event-modal');
    const ch = DATA.characters[evt.charId];
    const img = document