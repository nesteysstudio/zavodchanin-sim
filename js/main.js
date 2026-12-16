(function () {
  const SAVE_KEY = 'zavodchanin_save_main';
  const LEGACY_KEYS = ['zavodchanin_save_v5', 'zavodchanin_save_v4', 'zavodchanin_save_v3', 'zavodchanin_save_v2'];
  const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const DAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

  const DATA = {
    config: {
      startDate: '2025-09-01',
      startStats: { money: 6500, health: 90, energy: 85, satiety: 80, mood: 75, reputation: 40, skill: 15, alcohol: 10 },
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
        payLabel: 'Оклад 35 000 ₽ + премия до 11 000 ₽',
        baseSalary: 35000,
        bonus: 11000,
        wakeTime: '06:30',
        commuteEnergy: 6,
        desc: 'Спокойный старый завод в 20 минутах на автобусе. Платят скромно, зато есть больничный (60% по стажу) и высыпаешься.'
      },
      {
        id: 'mashzavod',
        name: 'МашЗавод №4 (промзона на окраине)',
        schedule: '2/2_day',
        scheduleLabel: '2/2 (только дневные по 11 ч)',
        payType: 'piece',
        payLabel: 'Сделка: оплата за каждую деталь (больничный 0 ₽)',
        baseSalary: 0,
        bonus: 0,
        wakeTime: '05:30',
        commuteEnergy: 12,
        desc: 'Чистая сделка: сколько наточил — столько и получил. Больничный не оплачивается вообще.'
      },
      {
        id: 'metkombinat',
        name: 'МетКомбинат «Сталь» (за городом)',
        schedule: '2/2_night',
        scheduleLabel: '2/2 (день / ночь, ночные +25%)',
        payType: 'salary',
        payLabel: 'Оклад 50 000 ₽ + премия 13 000 ₽ + ночные',
        baseSalary: 50000,
        bonus: 13000,
        wakeTime: '05:15',
        commuteEnergy: 15,
        desc: 'Высокая зарплата и официальный больничный, но ночные смены и дорога сильно выматывают.'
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
        introText: '«Новенький? Я Виктор Иванович, твой мастер. Слушай сюда: я выдаю партии деталей. Не просыпай смены и не тащи в цех температуру — если заболел, оформляй больничный».'
      },
      partner: {
        id: 'partner',
        name: 'Серёга «Болт»',
        role: 'Напарник у соседнего станка',
        portrait: 'assets/portraits/partner.jpg',
        startMet: false,
        startRel: 50,
        introText: '«Здорово, студент! Я Серёга, тут меня Болтом кличут. Совет: следи за сытостью и сном — на голодный желудок у станка сдохнешь, а лишние детали лучше прячь в заначку».'
      }
    },
    statuses: {
      sleep_deprived: { name: 'Недосып', type: 'debuff', desc: 'Меньше деталей и риск проспать утро' },
      hungry: { name: 'Голод', type: 'debuff', desc: 'Сытость на нуле: -20% к выработке и -5 здоровья в день' },
      energy_crash: { name: 'Откат от энергетика', type: 'debuff', desc: 'После стимуляторов сильнее клонит в сон' }
    },
    parts: [
      { id: 1, name: 'Шайба стопорная М12', tier: 1, price: 75, daily: 25, scrapFine: 120 },
      { id: 5, name: 'Втулка распорная простая', tier: 1, price: 90, daily: 22, scrapFine: 140 }
    ],
    food: [
      { id: 'c01', cat: 'canteen', name: 'Комплексный обед в столовой', price: 320, satiety: 60, health: 4, energy: 6, mood: 4 },
      { id: 'e01', cat: 'energy', name: 'Энергетик «Торнадо» 0.45л', price: 95, satiety: 4, health: -4, energy: 18, mood: 4 },
      { id: 'm01', cat: 'medicine', name: 'Парацетамол и чай с лимоном', price: 180, satiety: 0, health: 6, energy: 0, mood: 0, cureStage: 1 }
    ],
    events: [],
    modifiers: []
  };

  let state = null;
  let activeFoodCat = 'home';

  // --- ЗАГРУЗКА JSON В ФОНЕ ---
  async function loadExternalData() {
    try {
      const [partsRes, eventsRes, foodRes] = await Promise.all([
        fetch('./data/parts.json?v=7'),
        fetch('./data/events.json?v=7'),
        fetch('./data/food.json?v=7')
      ]);
      if (partsRes.ok) {
        const p = await partsRes.json();
        if (Array.isArray(p) && p.length > 0) DATA.parts = p;
      }
      if (eventsRes.ok) {
        const e = await eventsRes.json();
        if (e && Array.isArray(e.events)) {
          DATA.events = e.events;
          DATA.modifiers = Array.isArray(e.modifiers) ? e.modifiers : [];
        } else if (Array.isArray(e)) {
          DATA.events = e;
        }
      }
      if (foodRes.ok) {
        const f = await foodRes.json();
        if (Array.isArray(f) && f.length > 0) DATA.food = f;
      }
    } catch {}
  }

  // --- КАЛЕНДАРЬ ---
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

  // --- СОХРАНЕНИЕ И МИГРАЦИЯ ---
  function migrateSave(loaded) {
    if (!loaded || typeof loaded !== 'object') return null;
    loaded.stats = { ...DATA.config.startStats, ...(loaded.stats || {}) };
    if (typeof loaded.stats.satiety !== 'number') loaded.stats.satiety = 80;
    loaded.relations = loaded.relations || {};
    for (const [id, ch] of Object.entries(DATA.characters)) {
      if (!loaded.relations[id]) loaded.relations[id] = { met: ch.startMet, value: ch.startRel };
    }
    if (!loaded.batch || !loaded.batch.part) loaded.batch = createNewBatch(loaded.stats.skill || 15, 0);
    if (typeof loaded.batch.overworkCount !== 'number') loaded.batch.overworkCount = 0;
    loaded.quota = {
      normBonus: 0,
      todayDone: 0,
      stash: 0,
      monthPiecePay: 0,
      monthBonusPenalty: 0,
      monthTruancyFines: 0,
      nightShiftsMonth: 0,
      workShiftsMonth: 0,
      sickDaysMonth: 0,
      advancePaid: 0,
      ...loaded.quota
    };
    loaded.statuses = Array.isArray(loaded.statuses) ? loaded.statuses : [];
    loaded.lastEventIds = Array.isArray(loaded.lastEventIds) ? loaded.lastEventIds : [];
    loaded.history = Array.isArray(loaded.history) ? loaded.history : [];
    if (typeof loaded.livesWithMom !== 'boolean') loaded.livesWithMom = true;
    if (typeof loaded.morningChecked !== 'boolean') loaded.morningChecked = false;
    if (typeof loaded.eveningEventChecked !== 'boolean') loaded.eveningEventChecked = false;
    if (loaded.illness === undefined) loaded.illness = null;
    if (loaded.lunchContainer === undefined) loaded.lunchContainer = null;
    return loaded;
  }

  function hasSave() {
    try {
      if (localStorage.getItem(SAVE_KEY)) return true;
      return LEGACY_KEYS.some(k => Boolean(localStorage.getItem(k)));
    } catch { return false; }
  }

  function saveGame() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch {}
  }

  function loadSavedGame() {
    try {
      let raw = localStorage.getItem(SAVE_KEY);
      if (!raw) {
        for (const k of LEGACY_KEYS) {
          raw = localStorage.getItem(k);
          if (raw) break;
        }
      }
      if (!raw) return false;
      state = migrateSave(JSON.parse(raw));
      if (!state) return false;
      saveGame();
      return true;
    } catch { return false; }
  }

  // --- ПАРТИЯ ДЕТАЛЕЙ ---
  function createNewBatch(skill, normBonus = 0) {
    let maxTier = 1;
    if (skill >= 75) maxTier = 4;
    else if (skill >= 50) maxTier = 3;
    else if (skill >= 25) maxTier = 2;

    const pool = DATA.parts.filter(p => p.tier <= maxTier);
    const topPool = pool.filter(p => p.tier === maxTier);
    const chosenPool = (topPool.length > 0 && Math.random() < 0.7) ? topPool : pool;
    const part = chosenPool[Math.floor(Math.random() * chosenPool.length)] || DATA.parts[0];

    let dailyNorm = Math.max(18, Math.min(26, part.daily)) + normBonus;
    let shiftsTotal = 4;
    if (part.tier === 1) shiftsTotal = 4 + Math.floor(Math.random() * 3);
    else if (part.tier === 2) shiftsTotal = 8 + Math.floor(Math.random() * 7);
    else if (part.tier === 3) shiftsTotal = 18 + Math.floor(Math.random() * 13);
    else { dailyNorm = 20 + normBonus; shiftsTotal = 35 + Math.floor(Math.random() * 16); }

    return { part, dailyNorm, total: dailyNorm * shiftsTotal, done: 0, shiftsTotal, shiftsLeft: shiftsTotal, overworkCount: 0 };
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
      morningChecked: false,
      eveningEventChecked: false,
      illness: null,
      lunchContainer: { name: 'Гречка с котлетой (от мамы)', satiety: 48, health: 4, mood: 4 },
      stats: { ...DATA.config.startStats },
      relations,
      batch: createNewBatch(startSkill, 0),
      quota: {
        normBonus: 0,
        todayDone: 0,
        stash: 0,
        monthPiecePay: 0,
        monthBonusPenalty: 0,
        monthTruancyFines: 0,
        nightShiftsMonth: 0,
        workShiftsMonth: 0,
        sickDaysMonth: 0,
        advancePaid: 0
      },
      statuses: [],
      lastEventIds: [],
      history: [`1 сен: Устроился на ${factory.name}.`],
      gameOver: null
    };
    addHistory(`Новая партия: ${state.batch.part.name} (${state.batch.total} шт., норма ${state.batch.dailyNorm}/см.).`);
    saveGame();
  }

  function clampStats() {
    ['health', 'energy', 'satiety', 'mood', 'reputation', 'skill', 'alcohol'].forEach(k => {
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

  // --- ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ---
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
        desc: s.alcohol >= 60 ? 'Алкоголь добил организм.' : 'Болезни, голод и смены без отдыха довели до реанимации.'
      };
    } else if (s.reputation <= 0) {
      state.gameOver = {
        title: 'Увольнение по статье',
        desc: 'Виктор Иванович подписал приказ об увольнении за прогулы и провалы плана.'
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

  // --- СЛУЧАЙНЫЕ СОБЫТИЯ (40% НА КАЖДОЙ ФАЗЕ, 200+ ВАРИАЦИЙ) ---
  function tryTriggerRandomEvent(phase, onAfter) {
    if (Math.random() > 0.40 || DATA.events.length === 0) return false;

    const pool = DATA.events.filter(ev => {
      if (!ev.phases.includes(phase)) return false;
      if (ev.charId && state.relations[ev.charId] && !state.relations[ev.charId].met) return false;
      if (typeof ev.livesWithMom === 'boolean' && ev.livesWithMom !== state.livesWithMom) return false;
      if (state.lastEventIds.includes(ev.id)) return false;
      return true;
    });

    if (pool.length === 0) return false;
    const base = pool[Math.floor(Math.random() * pool.length)];
    state.lastEventIds.push(base.id);
    if (state.lastEventIds.length > 14) state.lastEventIds.shift();

    // Подмешиваем контекстный модификатор ситуации
    let text = base.text;
    if (DATA.modifiers.length > 0 && Math.random() < 0.75) {
      const mod = DATA.modifiers[Math.floor(Math.random() * DATA.modifiers.length)];
      text = mod.prefix + text;
    }

    showEventModal({ ...base, text }, (choice) => {
      if (choice && choice.effects) applyEffects(choice.effects);
      saveGame();
      renderGameScreen();
      if (onAfter) onAfter();
    });
    return true;
  }

  // --- УТРЕННИЙ ПОДЪЁМ И ШАНС ПРОСПАТЬ ---
  function handleMorningWake(action) {
    const f = getFactory();
    const info = getDateInfo(state.date);

    // Шанс, что мама соберёт контейнер с обедом
    if (state.livesWithMom && !state.lunchContainer) {
      const chance = state.relations.mom.value >= 75 ? 0.65 : (state.relations.mom.value >= 45 ? 0.35 : 0.1);
      if (Math.random() < chance) {
        const momMeals = DATA.food.filter(x => x.cat === 'home');
        const picked = momMeals[Math.floor(Math.random() * momMeals.length)];
        state.lunchContainer = {
          name: `${picked.name} (от мамы)`,
          satiety: picked.satiety,
          health: picked.health,
          mood: picked.mood
        };
        addHistory(`Мама собрала тебе контейнер на смену: ${picked.name}.`);
      }
    }

    if (action === 'wake_normal') {
      if (state.stats.energy >= 40) {
        state.morningChecked = true;
        state.phase = 'commute';
        state.stats.energy -= f.commuteEnergy;
        state.stats.satiety -= 8;
        const busCost = info.season === 'winter' ? 100 : 90;
        if (state.stats.money >= busCost) state.stats.money -= busCost;
        clampStats();
        saveGame();
        renderGameScreen();
        tryTriggerRandomEvent('commute');
      } else {
        // ПРОСПАЛ РАБОТУ!
        state.stats.reputation -= 12;
        state.relations.master.value -= 12;
        state.quota.monthTruancyFines += 1500;
        state.stats.energy += 15;
        state.stats.mood -= 10;
        state.phase = 'evening';
        state.morningChecked = true;
        addHistory(`${info.formatted}: ПРОСПАЛ СМЕНУ! Прогул, штраф 1 500 ₽ и -12 Репутации.`);
        clampStats();
        saveGame();
        showEventModal({
          charId: 'master',
          title: 'ТЫ ПРОСПАЛ РАБОТУ!',
          text: 'Из-за сильной усталости ты выключил будильник во сне и открыл глаза только в полдень. На телефоне 5 пропущенных от Виктора Ивановича: «Ставлю тебе прогул и лишаю 1 500 ₽ премии!»',
          choices: [{ text: 'Чёрт, надо следить за энергией...' }]
        }, () => renderGameScreen());
      }
    } else if (action === 'wake_coffee') {
      if (state.stats.money >= 120) state.stats.money -= 120;
      state.stats.energy += 20;
      state.stats.health -= 4;
      state.statuses.push('energy_crash');
      state.morningChecked = true;
      state.phase = 'commute';
      state.stats.energy -= f.commuteEnergy;
      state.stats.satiety -= 8;
      addHistory('Выпил энергетик с утра, чтобы не проспать.');
      clampStats();
      saveGame();
      renderGameScreen();
      tryTriggerRandomEvent('commute');
    } else if (action === 'take_sick_leave') {
      if (state.illness) {
        state.illness.onSickLeave = true;
        state.phase = 'evening';
        state.morningChecked = true;
        addHistory(`${info.formatted}: Оформил официальный больничный лист у врача.`);
        clampStats();
        saveGame();
        renderGameScreen();
      }
    }
  }

  // --- ГЛАВНАЯ КНОПКА ПЕРЕМОТКИ ВРЕМЕНИ ---
  function advanceTime() {
    if (!state || checkGameOver()) return;
    const info = getDateInfo(state.date);

    // Если на официальном больничном — день проходит дома в лечении
    if (state.illness && state.illness.onSickLeave) {
      state.quota.sickDaysMonth += 1;
      state.illness.daysSick += 1;
      state.stats.energy += 15;
      state.stats.health += 4;
      addHistory(`${info.formatted}: День на больничном (дней: ${state.quota.sickDaysMonth}).`);
      endDayRoutine(true);
      nextCalendarDay();
      saveGame();
      renderGameScreen();
      return;
    }

    if (state.phase === 'dayoff') {
      if (!state.eveningEventChecked) {
        state.eveningEventChecked = true;
        saveGame();
        if (tryTriggerRandomEvent('dayoff', () => renderGameScreen())) return;
      }
      endDayRoutine(true);
      nextCalendarDay();
      saveGame();
      renderGameScreen();
      return;
    }

    if (state.phase === 'morning') {
      if (!state.morningChecked) {
        state.morningChecked = true;
        saveGame();
        if (tryTriggerRandomEvent('morning', () => renderGameScreen())) return;
      }
      handleMorningWake('wake_normal');
      return;
    } else if (state.phase === 'commute') {
      state.phase = 'shift1';
      state.stats.satiety -= 10;
      clampStats();
      saveGame();
      renderGameScreen();
      if (triggerMeetIfNeeded('master')) return;
      if (state.dayCount >= 2 && triggerMeetIfNeeded('partner')) return;
      tryTriggerRandomEvent('shift1');
      return;
    } else if (state.phase === 'shift1') {
      // На голодный желудок энергия тратится вдвое сильнее!
      const hungerDrain = state.stats.satiety < 25 ? 20 : 12;
      state.stats.energy -= hungerDrain;
      state.stats.satiety -= 12;
      state.phase = 'shift2';
      clampStats();
      saveGame();
      renderGameScreen();
      tryTriggerRandomEvent('shift2');
      return;
    } else if (state.phase === 'shift2') {
      runAutoShift();
      return;
    } else if (state.phase === 'evening') {
      if (!state.eveningEventChecked) {
        state.eveningEventChecked = true;
        saveGame();
        if (tryTriggerRandomEvent('evening', () => renderGameScreen())) return;
      }
      endDayRoutine(false);
      nextCalendarDay();
    }

    clampStats();
    saveGame();
    renderGameScreen();
  }

  // --- РАСЧЁТ ВЫРАБОТКИ (ЭНЕРГИЯ + СЫТОСТЬ + БОЛЕЗНЬ) ---
  function getPerformanceMultiplier() {
    let mult = 1.0;
    const e = state.stats.energy;
    const sat = state.stats.satiety;
    const m = state.stats.mood;

    if (e < 25) mult -= 0.25;
    else if (e < 45) mult -= 0.12;
    else if (e >= 75) mult += 0.12;

    if (sat < 15) mult -= 0.35;
    else if (sat < 35) mult -= 0.20;
    else if (sat >= 70) mult += 0.08;

    if (state.illness) {
      mult -= (0.20 * state.illness.stage);
    }

    if (state.statuses.includes('sleep_deprived')) mult -= 0.12;
    if (m < 30) mult -= 0.08;
    else if (m >= 75) mult += 0.08;

    mult += Math.floor(state.stats.skill / 25) * 0.05;
    return Math.max(0.2, mult);
  }

  function runAutoShift() {
    const f = getFactory();
    const night = isNightShift();
    const b = state.batch;
    const part = b.part;
    state.extraShiftOwed = false;

    const mult = getPerformanceMultiplier();
    const produced = Math.max(3, Math.round(b.dailyNorm * mult));

    let scrapChance = 0.03;
    if (state.statuses.includes('sleep_deprived')) scrapChance += 0.06;
    if (state.illness) scrapChance += 0.06 * state.illness.stage;
    scrapChance = Math.max(0.01, scrapChance - state.stats.skill * 0.0004);

    let scrap = 0;
    if (Math.random() < scrapChance) scrap = 1;
    if (scrap === 1 && Math.random() < scrapChance) scrap = 2;

    const good = Math.max(1, produced - scrap);

    // На голодный желудок тратится сильно больше сил!
    const hungerExtraDrain = state.stats.satiety < 20 ? 14 : (state.stats.satiety < 40 ? 6 : 0);
    state.stats.energy -= (night ? 28 : 20) + hungerExtraDrain;
    state.stats.satiety -= 14;

    if (night) {
      state.stats.health -= 4;
      state.quota.nightShiftsMonth += 1;
    }
    state.quota.workShiftsMonth += 1;
    state.stats.skill += 2;
    b.shiftsLeft -= 1;

    if (scrap > 0) {
      const fine = scrap * part.scrapFine;
      if (f.payType === 'piece') state.quota.monthPiecePay = Math.max(0, state.quota.monthPiecePay - fine);
      else state.quota.monthBonusPenalty += fine;
      state.stats.reputation -= 2 * scrap;
      addHistory(`Брак (${scrap} шт. «${part.name}»): вычет ${fine} ₽.`);
    }

    if (good > b.dailyNorm) {
      const surplus = good - b.dailyNorm;
      showEventModal({
        charId: 'partner',
        title: `Отличная смена! Сделано ${good} шт. (норма ${b.dailyNorm})`,
        text: `Ты сегодня в ударе — вышло на ${surplus} шт. больше плана. Что делать с лишними деталями?`,
        choices: [
          {
            text: `Сдать всё мастеру (${good} шт.)`,
            hint: `Быстрее закроешь партию, +3 Мастер. 2 раза за партию = поднимет норму!`,
            action: 'give_master'
          },
          {
            text: `Сдать норму (${b.dailyNorm} шт.), а ${surplus} шт. спрятать в заначку`,
            hint: 'Норму не поднимут, а заначка пригодится, чтобы поспать на смене.',
            action: 'to_stash'
          }
        ]
      }, (ch) => {
        if (ch.action === 'give_master') {
          state.quota.todayDone = good;
          b.done += good;
          if (f.payType === 'piece') state.quota.monthPiecePay += good * part.price;
          state.relations.master.value += 3;
          state.stats.reputation += 2;
          b.overworkCount += 1;
          addHistory(`Сдал сверх нормы (${good}/${b.dailyNorm} шт.).`);

          if (b.overworkCount >= 2) {
            b.overworkCount = 0;
            b.dailyNorm += 3;
            state.quota.normBonus += 3;
            addHistory(`Мастер поднял твою норму на этой партии до ${b.dailyNorm} шт/см.!`);
            showEventModal({
              charId: 'master',
              title: 'Норма выработки повышена!',
              text: `«Вижу, станок у тебя летает. Раз второй раз на этой партии делаешь сверх плана — ставлю тебе новую норму: ${b.dailyNorm} деталей в смену!»`,
              choices: [{ text: 'Попал...' }]
            }, () => checkBatchEnd());
            return;
          }
        } else {
          state.quota.todayDone = b.dailyNorm;
          b.done += b.dailyNorm;
          state.quota.stash += surplus;
          if (f.payType === 'piece') state.quota.monthPiecePay += b.dailyNorm * part.price;
          addHistory(`Сдал норму (${b.dailyNorm} шт.) и спрятал ${surplus} шт. в заначку.`);
        }
        checkBatchEnd();
      });
      return;
    }

    state.quota.todayDone = good;
    b.done += good;
    if (f.payType === 'piece') state.quota.monthPiecePay += good * part.price;

    if (good < b.dailyNorm) {
      addHistory(`Выработка ниже нормы: сделано ${good} из ${b.dailyNorm} шт.`);
    } else {
      state.stats.reputation += 1;
      addHistory(`Спокойно выполнил норму (${good} шт.).`);
    }

    checkBatchEnd();
  }

  function sleepWithStash() {
    const f = getFactory();
    const b = state.batch;
    const need = b.dailyNorm;
    state.extraShiftOwed = false;

    state.quota.stash -= need;
    state.quota.todayDone = need;
    b.done += need;
    b.shiftsLeft -= 1;
    state.quota.workShiftsMonth += 1;
    state.stats.energy += 24;
    state.stats.mood += 10;
    if (f.payType === 'piece') state.quota.monthPiecePay += need * b.part.price;

    if (Math.random() < 0.35) {
      const isGood = state.relations.master.value >= 65;
      showEventModal({
        charId: 'master',
        title: 'Спалился со сном в цеху!',
        text: isGood
          ? 'Виктор Иванович растолкал тебя за станком: «Ладно, на первый раз промолчу, но больше не попадайся».'
          : 'Виктор Иванович в ярости: «Спишь на смене?! Лишаю премии и пишу докладную!»',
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
      state.stats.reputation += 4;
      state.relations.master.value += 4;
      state.batch = createNewBatch(state.stats.skill, state.quota.normBonus);
      addHistory(`Новая партия: ${state.batch.part.name} (${state.batch.total} шт., норма ${state.batch.dailyNorm}/см.).`);
      state.phase = 'evening';
      state.eveningEventChecked = false;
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
            hint: '-28 Энергия, -12 Сытость, завтра Недосып. Партия закрыта без штрафа.',
            action: 'overtime_night'
          },
          {
            text: 'Выйти в доп. смену в свой выходной',
            hint: 'Ближайший выходной станет рабочим, -6 Настроение.',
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
          state.stats.satiety -= 12;
          state.stats.mood -= 8;
          if (!state.statuses.includes('sleep_deprived')) state.statuses.push('sleep_deprived');
          if (f.payType === 'piece') state.quota.monthPiecePay += rem * b.part.price;
          addHistory(`Остался вечерить и добил партию «${b.part.name}».`);
          state.batch = createNewBatch(state.stats.skill, state.quota.normBonus);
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
          state.batch = createNewBatch(state.stats.skill, state.quota.normBonus);
        }
        state.phase = 'evening';
        state.eveningEventChecked = false;
        clampStats(); saveGame(); renderGameScreen();
      });
      return;
    }

    state.phase = 'evening';
    state.eveningEventChecked = false;
    clampStats();
    saveGame();
    renderGameScreen();
  }

  // --- КОНЕЦ ДНЯ, БОЛЕЗНИ, ГОСПИТАЛИЗАЦИЯ ---
  function endDayRoutine(isDayOff) {
    const info = getDateInfo(state.date);

    // Голод бьёт по здоровью
    if (state.stats.satiety < 15) {
      if (!state.statuses.includes('hungry')) state.statuses.push('hungry');
      state.stats.health -= 5;
      addHistory('Сильный голод! Здоровье снижается.');
    } else {
      state.statuses = state.statuses.filter(s => s !== 'hungry');
    }

    // Откат от энергетиков
    if (state.statuses.includes('energy_crash')) {
      state.stats.energy -= 10;
      state.statuses = state.statuses.filter(s => s !== 'energy_crash');
    }

    if (state.stats.alcohol >= 50) state.stats.health -= 3;

    // Прогрессия болезни или шанс заболеть
    if (state.illness) {
      state.stats.health -= (3 * state.illness.stage);
      if (!state.illness.treatedToday) {
        state.illness.stage += 1;
        addHistory(`Болезнь «${state.illness.name}» усилилась (стадия ${state.illness.stage}/3)! Прими лекарства в Аптеке.`);
      }
      state.illness.treatedToday = false;

      // Стадия 4 -> ГОСПИТАЛИЗАЦИЯ В БОЛЬНИЦУ!
      if (state.illness.stage >= 4) {
        const hospCost = Math.min(state.stats.money, 4500);
        state.stats.money -= hospCost;
        state.stats.health = 65;
        state.stats.energy = 60;
        state.quota.sickDaysMonth += 5;
        state.illness = null;
        addHistory(`ГОСПИТАЛИЗАЦИЯ! Попал в больницу на 5 дней с осложнением (-${hospCost} ₽ на лекарства).`);
        showEventModal({
          charId: 'mom',
          title: '🏥 ТЫ ПОПАЛ В БОЛЬНИЦУ!',
          text: `Ты запустил болезнь и свалился с высокой температурой. Врачи положили тебя в стационар на 5 дней (оформлен больничный). На лекарства ушло ${hospCost} ₽. Не тяни с таблетками в следующий раз!`,
          choices: [{ text: 'Выписаться и вернуться домой' }]
        }, () => renderGameScreen());
        for (let i = 0; i < 4; i++) {
          state.date = addDays(state.date, 1);
          state.dayCount += 1;
        }
        return;
      }
    } else {
      // Шанс заболеть при низкой энергии/здоровье или холоде
      let sickChance = 0.02;
      if (info.season === 'winter' || info.season === 'autumn') sickChance += 0.03;
      if (state.stats.energy < 25) sickChance += 0.06;
      if (state.stats.health < 50) sickChance += 0.05;
      if (Math.random() < sickChance) {
        const names = ['ОРВИ / Простуда', 'Продуло спину в цеху', 'Острый бронхит'];
        const pickedName = names[Math.floor(Math.random() * names.length)];
        state.illness = { name: pickedName, stage: 1, onSickLeave: false, daysSick: 0, treatedToday: false };
        addHistory(`Ты заболел: ${pickedName} (стадия 1). Купи лекарства или возьми больничный!`);
      }
    }

    // Сон
    state.stats.energy += isDayOff ? 34 : 22;
    if (state.stats.energy < 35 && !state.statuses.includes('sleep_deprived')) {
      state.statuses.push('sleep_deprived');
    } else if (state.stats.energy >= 45) {
      state.statuses = state.statuses.filter(s => s !== 'sleep_deprived');
    }

    // Мама может подкинуть еды вечером, если совсем пусто
    if (state.livesWithMom && state.stats.satiety < 25 && state.relations.mom.value >= 50) {
      state.stats.satiety += 25;
      addHistory('Мама покормила тебя горячим супом перед сном.');
    }

    clampStats();
  }

  // --- СЛЕДУЮЩИЙ ДЕНЬ, АВАНС (25-е) И ПОЛНАЯ РАСЧЁТКА (10-е) ---
  function nextCalendarDay() {
    state.date = addDays(state.date, 1);
    state.dayCount += 1;
    state.quota.todayDone = 0;
    state.morningChecked = false;
    state.eveningEventChecked = false;

    const info = getDateInfo(state.date);
    const f = getFactory();

    // АВАНС 25-го числа (40% от оклада; на сделке — 0 ₽!)
    if (info.day === 25) {
      if (f.payType === 'piece') {
        showPayslipModal('АВАНС (25-е число)', `
          <div class="payslip-box">
            <div class="payslip-row"><span>Система оплаты:</span><span>Сдельная</span></div>
            <div class="payslip-row"><span>Аванс по договору:</span><span>0 ₽</span></div>
            <div class="payslip-row total"><span>К ВЫПЛАТЕ:</span><span>0 ₽</span></div>
          </div>
          <p class="muted">На сделке вся выплата приходит 10-го числа по закрытым деталям.</p>
        `);
      } else {
        const adv = Math.round(f.baseSalary * 0.4);
        state.stats.money += adv;
        state.quota.advancePaid = adv;
        addHistory(`${info.formatted}: Получен аванс +${adv.toLocaleString('ru-RU')} ₽.`);
        showPayslipModal('ПОЛУЧЕН АВАНС (25-е число)', `
          <div class="payslip-box">
            <div class="payslip-row"><span>Завод:</span><span>${f.name.split('(')[0]}</span></div>
            <div class="payslip-row"><span>Аванс (40% оклада):</span><span>+${adv.toLocaleString('ru-RU')} ₽</span></div>
            <div class="payslip-row total"><span>ЗАЧИСЛЕНО НА КАРТУ:</span><span>+${adv.toLocaleString('ru-RU')} ₽</span></div>
          </div>
        `);
      }
    }

    // ПОЛНАЯ РАСЧЁТКА 10-го числа
    if (info.day === 10) {
      let basePart = 0;
      let bonusPart = 0;
      let sickPay = 0;
      const nightPay = state.quota.nightShiftsMonth * 1200;
      const penalties = state.quota.monthBonusPenalty + state.quota.monthTruancyFines;

      if (f.payType === 'piece') {
        basePart = state.quota.monthPiecePay;
        // На сделке больничный = 0 ₽ по требованию игрока
        sickPay = 0;
      } else {
        // Остаток оклада за вычетом аванса (пропорционально сменам, минимум 60% оклада если без прогулов)
        basePart = Math.max(0, Math.round(f.baseSalary * 0.6));
        bonusPart = Math.max(0, f.bonus - penalties);
        // Больничный по закону РФ при стаже до 5 лет = 60% среднего дневного заработка
        const dailyAvg = Math.round(f.baseSalary / 22);
        sickPay = Math.round(dailyAvg * 0.6 * state.quota.sickDaysMonth);
      }

      const grossTotal = basePart + bonusPart + nightPay + sickPay;
      const ndfl = Math.round(grossTotal * 0.13);
      const netPay = Math.max(0, grossTotal - ndfl);

      state.stats.money += netPay;
      addHistory(`${info.formatted}: Зарплата по расчётке +${netPay.toLocaleString('ru-RU')} ₽.`);

      showPayslipModal('РАСЧЁТНЫЙ ЛИСТОК (ЗАРПЛАТА)', `
        <div class="payslip-box">
          <div class="payslip-row"><span>${f.payType === 'piece' ? 'Сдельная выработка:' : 'Оклад (остаток 60%):'}</span><span>+${basePart.toLocaleString('ru-RU')} ₽</span></div>
          ${f.payType === 'salary' ? `<div class="payslip-row"><span>Премия (с учётом вычетов):</span><span>+${bonusPart.toLocaleString('ru-RU')} ₽</span></div>` : ''}
          <div class="payslip-row"><span>Ночные смены (${state.quota.nightShiftsMonth} шт.):</span><span>+${nightPay.toLocaleString('ru-RU')} ₽</span></div>
          <div class="payslip-row"><span>Больничный (${state.quota.sickDaysMonth} дн., ${f.payType === 'piece' ? 'сделка 0%' : 'стаж <5 лет: 60%'}):</span><span>+${sickPay.toLocaleString('ru-RU')} ₽</span></div>
          <div class="payslip-row"><span>Штрафы / брак / прогулы:</span><span>-${penalties.toLocaleString('ru-RU')} ₽</span></div>
          <div class="payslip-row"><span>НДФЛ (13%):</span><span>-${ndfl.toLocaleString('ru-RU')} ₽</span></div>
          <div class="payslip-row total"><span>К ВЫПЛАТЕ НА КАРТУ:</span><span>+${netPay.toLocaleString('ru-RU')} ₽</span></div>
        </div>
      `);

      state.quota.monthPiecePay = 0;
      state.quota.monthBonusPenalty = 0;
      state.quota.monthTruancyFines = 0;
      state.quota.nightShiftsMonth = 0;
      state.quota.workShiftsMonth = 0;
      state.quota.sickDaysMonth = 0;
      state.quota.advancePaid = 0;
    }

    const workToday = isWorkDay(state.dayCount, f.schedule, info.dayOfWeek);
    state.phase = workToday ? 'morning' : 'dayoff';
  }

  // --- ЕДА, КОНТЕЙНЕР И АПТЕКА ---
  function openFoodModal(defaultCat = 'home') {
    activeFoodCat = defaultCat;
    renderFoodModal();
    document.getElementById('food-modal').classList.remove('hidden');
  }

  function renderFoodModal() {
    document.getElementById('food-modal-stats').textContent =
      `Деньги: ${state.stats.money.toLocaleString('ru-RU')} ₽ · Сытость: ${state.stats.satiety}/100 · Здоровье: ${state.stats.health}/100 · Энергия: ${state.stats.energy}/100`;

    document.querySelectorAll('.food-tab').forEach(t => {
      t.classList.toggle('active', t.dataset.cat === activeFoodCat);
    });

    const list = document.getElementById('food-list');
    list.innerHTML = '';

    // Если есть контейнер от мамы — показываем его первым!
    if (state.lunchContainer && (activeFoodCat === 'home' || activeFoodCat === 'canteen')) {
      const c = state.lunchContainer;
      const btn = document.createElement('button');
      btn.className = 'btn ochre';
      btn.innerHTML = `🥡 Съесть контейнер: ${c.name}<span class="choice-hint">Бесплатно! +${c.satiety} Сытость, +${c.health} Здоровье, +${c.mood} Настроение</span>`;
      btn.addEventListener('click', () => {
        state.stats.satiety += c.satiety;
        state.stats.health += c.health;
        state.stats.mood += c.mood;
        state.lunchContainer = null;
        addHistory(`Съел домашний контейнер: ${c.name}.`);
        clampStats(); saveGame(); renderGameScreen(); renderFoodModal();
      });
      list.appendChild(btn);
    }

    const items = DATA.food.filter(item => item.cat === activeFoodCat);
    items.forEach(item => {
      if (item.needMom && !state.livesWithMom) return;
      const btn = document.createElement('button');
      btn.className = 'btn';
      const canAfford = state.stats.money >= item.price;
      const isHomeNoMomRel = item.cat === 'home' && state.relations.mom.value < 25;
      btn.disabled = !canAfford || isHomeNoMomRel;

      const priceLabel = item.price === 0 ? 'Бесплатно (дома)' : `${item.price} ₽`;
      const parts = [];
      if (item.satiety) parts.push(`+${item.satiety} Сытость`);
      if (item.energy) parts.push(`${item.energy > 0 ? '+' : ''}${item.energy} Энергия`);
      if (item.health) parts.push(`${item.health > 0 ? '+' : ''}${item.health} Здоровье`);
      if (item.cureStage) parts.push(`Лечит болезнь (-${item.cureStage} ст.)`);

      btn.innerHTML = `${item.name} — <strong>${priceLabel}</strong><span class="choice-hint">${parts.join(' · ')}</span>`;
      btn.addEventListener('click', () => {
        if (item.price > 0) state.stats.money -= item.price;
        state.stats.satiety += item.satiety || 0;
        state.stats.health += item.health || 0;
        state.stats.energy += item.energy || 0;
        state.stats.mood += item.mood || 0;
        if (item.sober) state.stats.alcohol -= item.sober;
        if (item.cat === 'energy' && item.energy >= 15) {
          if (!state.statuses.includes('energy_crash')) state.statuses.push('energy_crash');
        }
        if (item.cureStage && state.illness) {
          state.illness.treatedToday = true;
          state.illness.stage -= item.cureStage;
          if (state.illness.stage <= 0) {
            addHistory(`Вылечился от «${state.illness.name}»!`);
            state.illness = null;
          } else {
            addHistory(`Принял «${item.name}» — болезнь отступает (стадия ${state.illness.stage}).`);
          }
        } else {
          addHistory(`Употребил: ${item.name}.`);
        }
        clampStats(); saveGame(); renderGameScreen(); renderFoodModal();
      });
      list.appendChild(btn);
    });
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
      morning: { time: night ? '17:30' : f.wakeTime, act: state.extraShiftOwed ? 'Подъём (ДОП. СМЕНА)' : 'Утро: подъём и сборы' },
      commute: { time: night ? '19:00' : '07:15', act: 'Дорога на автобусе до завода' },
      shift1:  { time: night ? '20:00' : '08:00', act: night ? 'Ночная смена (1-я половина)' : 'Смена у станка (1-я половина)' },
      shift2:  { time: night ? '02:00' : '13:00', act: 'Смена (2-я половина · выработка)' },
      evening: { time: night ? '08:30' : '18:30', act: night ? 'Отсыпной после ночи' : 'Вечер дома' },
      dayoff:  { time: '10:00', act: 'Выходной день' }
    }[state.phase];

    document.getElementById('ui-clock').textContent = phaseMeta.time;
    document.getElementById('banner-time').textContent = phaseMeta.time;
    document.getElementById('banner-activity').textContent =
      (state.illness && state.illness.onSickLeave) ? `🏥 На больничном (${state.illness.name})` : phaseMeta.act;

    // 5 шкал + точные цифры
    document.getElementById('bar-health').style.width = `${state.stats.health}%`;
    document.getElementById('bar-energy').style.width = `${state.stats.energy}%`;
    document.getElementById('bar-satiety').style.width = `${state.stats.satiety}%`;
    document.getElementById('bar-mood').style.width = `${state.stats.mood}%`;
    document.getElementById('bar-alcohol').style.width = `${state.stats.alcohol}%`;

    document.getElementById('val-health').textContent = state.stats.health;
    document.getElementById('val-energy').textContent = state.stats.energy;
    document.getElementById('val-satiety').textContent = state.stats.satiety;
    document.getElementById('val-mood').textContent = state.stats.mood;
    document.getElementById('val-alcohol').textContent = state.stats.alcohol;

    // Статусы + болезнь
    const statusEl = document.getElementById('ui-statuses');
    statusEl.innerHTML = '';
    if (state.illness) {
      const illPill = document.createElement('span');
      illPill.className = 'status-pill debuff';
      illPill.textContent = `🤒 ${state.illness.name} (ст.${state.illness.stage}${state.illness.onSickLeave ? ' · Больничный' : ''})`;
      statusEl.appendChild(illPill);
    }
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
    document.getElementById('ui-lunch-box').textContent = state.lunchContainer ? `🥡 ${state.lunchContainer.name}` : 'Нет контейнера';
    document.getElementById('ui-schedule').textContent = f.scheduleLabel;
    document.getElementById('ui-shift-type').textContent = state.phase === 'dayoff' ? 'Выходной' : (night ? 'Ночная (+25%)' : 'Дневная');

    const actTitle = document.getElementById('action-title');
    const actDesc = document.getElementById('action-desc');
    const actChoices = document.getElementById('action-choices');
    const advBtn = document.getElementById('btn-advance-time');
    actChoices.innerHTML = '';

    if (state.illness && state.illness.onSickLeave) {
      actTitle.textContent = `🏥 Официальный больничный (${state.illness.name})`;
      actDesc.textContent = f.payType === 'piece'
        ? 'Ты лечишься дома. На сделке больничный не оплачивается (0 ₽), не забудь принять лекарства в Аптеке!'
        : 'Ты лечишься дома. По ТК РФ (стаж < 5 лет) оплачивается 60% оклада. Принимай таблетки в Аптеке, чтобы быстрее закрыть больничный.';
      if (!state.illness) {
        advBtn.textContent = '✅ ЗАКРЫТЬ БОЛЬНИЧНЫЙ';
      } else {
        advBtn.textContent = '⏩ ПРОВЕСТИ ДЕНЬ НА БОЛЬНИЧНОМ';
      }
    } else if (state.phase === 'morning') {
      actTitle.textContent = '⏰ Утро: подъём и сборы';
      const lowEnergy = state.stats.energy < 40;
      actDesc.textContent = lowEnergy
        ? `ВНИМАНИЕ! Энергия низкая (${state.stats.energy}/100). Если попытаться встать просто так — велик риск вырубиться и проспать смену!`
        : `Энергия в норме (${state.stats.energy}/100). Можно спокойно вставать, позавтракать и выходить на остановку.`;

      const btnWake = document.createElement('button');
      btnWake.className = 'btn primary pixel';
      btnWake.textContent = lowEnergy ? '⏰ ПОПЫТАТЬСЯ ВСТАТЬ СРАЗУ (РИСК ПРОСПАТЬ!)' : '⏰ ВСТАТЬ ПО БУДИЛЬНИКУ И ВЫЙТИ';
      btnWake.addEventListener('click', () => handleMorningWake('wake_normal'));
      actChoices.appendChild(btnWake);

      if (lowEnergy) {
        const btnCoffee = document.createElement('button');
        btnCoffee.className = 'btn ochre';
        btnCoffee.disabled = state.stats.money < 120;
        btnCoffee.innerHTML = `⚡ Выпить энергетик / крепкий кофе (120 ₽)<span class="choice-hint">+20 Энергия, -4 Здоровье. Гарантированно не проспишь!</span>`;
        btnCoffee.addEventListener('click', () => handleMorningWake('wake_coffee'));
        actChoices.appendChild(btnCoffee);
      }

      if (state.illness && !state.illness.onSickLeave) {
        const btnSick = document.createElement('button');
        btnSick.className = 'btn';
        btnSick.innerHTML = `🏥 Пойти в поликлинику и взять больничный<span class="choice-hint">${f.payType === 'piece' ? 'На сделке оплата 0 ₽, но не будет прогула' : 'Оплата 60% оклада по закону, без прогула'}</span>`;
        btnSick.addEventListener('click', () => handleMorningWake('take_sick_leave'));
        actChoices.appendChild(btnSick);
      }
      advBtn.textContent = '⏩ ВСТАТЬ И ПОЙТИ НА ЗАВОД';
    } else if (state.phase === 'shift2') {
      const mult = getPerformanceMultiplier();
      let forecast = 'Средний темп — выйдешь примерно в норму.';
      if (mult < 0.90) forecast = 'Низкая продуктивность (усталость / голод / болезнь) — сделаешь меньше нормы.';
      else if (mult > 1.05) forecast = 'Бодрое состояние и сытость — есть шанс перевыполнить норму!';

      actTitle.textContent = `Станок: ${b.part.name}`;
      actDesc.textContent = `Дневная норма: ${b.dailyNorm} шт.\nПрогноз смены: ${forecast}`;

      const btnWork = document.createElement('button');
      btnWork.className = 'btn primary pixel';
      btnWork.textContent = '⚙ ОТРАБОТАТЬ СМЕНУ';
      btnWork.addEventListener('click', runAutoShift);
      actChoices.appendChild(btnWork);

      if (state.quota.stash >= b.dailyNorm) {
        const btnSleep = document.createElement('button');
        btnSleep.className = 'btn';
        btnSleep.innerHTML = `😴 Поспать на смене (сдать ${b.dailyNorm} шт. из заначки)<span class="choice-hint">+24 Энергия, +10 Настроение. Риск 35% попасться мастеру!</span>`;
        btnSleep.addEventListener('click', sleepWithStash);
        actChoices.appendChild(btnSleep);
      }
      advBtn.textContent = '⏩ ЗАКРЫТЬ СМЕНУ';
    } else if (state.phase === 'evening' && state.eveningEventChecked) {
      actTitle.textContent = 'Пора ложиться спать';
      actDesc.textContent = 'Поешь перед сном, если голоден, и ложись спать (+22 Энергия).';
      advBtn.textContent = '🛏 ЛЕЧЬ СПАТЬ (СЛЕД. ДЕНЬ)';
    } else if (state.phase === 'dayoff' && state.eveningEventChecked) {
      actTitle.textContent = 'Выходной подходит к концу';
      actDesc.textContent = 'Ложись спать, чтобы набраться сил (+34 Энергия).';
      advBtn.textContent = '🛏 ЛЕЧЬ СПАТЬ (СЛЕД. ДЕНЬ)';
    } else {
      actTitle.textContent = phaseMeta.act;
      actDesc.textContent = state.phase === 'dayoff'
        ? 'Сегодня выходной. Можно поесть, полечиться в аптеке или промотать время.'
        : 'Нажми «Промотать время» внизу, чтобы перейти к следующему этапу дня.';
      advBtn.textContent = '⏩ ПРОМОТАТЬ ВРЕМЯ';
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
      health: '❤️ Здоровье', energy: '⚡ Энергия', satiety: '🍽️ Сытость', mood: '🧠 Настроение',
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
    const img = document.getElementById('ev-img');

    if (ch && ch.portrait) {
      img.src = ch.portrait;
      img.style.display = 'block';
    } else {
      img.style.display = 'none';
    }

    document.getElementById('ev-char-name').textContent = ch ? ch.name : 'Событие';
    document.getElementById('ev-char-role').textContent = ch ? ch.role : '';
    document.getElementById('ev-first-meet').classList.toggle('hidden', !evt.isFirstMeet);
    document.getElementById('ev-title').textContent = evt.title;
    document.getElementById('ev-text').textContent = evt.text;

    const wrap = document.getElementById('ev-choices');
    wrap.innerHTML = '';
    evt.choices.forEach(c => {
      const btn = document.createElement('button');
      btn.className = 'btn';
      const disabled = c.minMoney && state.stats.money < c.minMoney;
      btn.disabled = Boolean(disabled);
      btn.innerHTML = `${c.text}${c.hint ? `<span class="choice-hint">${c.hint}</span>` : ''}`;
      btn.addEventListener('click', () => {
        modal.classList.add('hidden');
        if (onDone) onDone(c);
      });
      wrap.appendChild(btn);
    });
    modal.classList.remove('hidden');
  }

  function showPayslipModal(title, htmlBody) {
    document.getElementById('payslip-title').textContent = title;
    document.getElementById('payslip-body').innerHTML = htmlBody;
    document.getElementById('payslip-modal').classList.remove('hidden');
  }

  function renderGameOver() {
    const m = document.getElementById('gameover-modal');
    m.classList.remove('hidden');
    document.getElementById('go-title').textContent = state.gameOver.title;
    document.getElementById('go-desc').textContent = state.gameOver.desc;
    document.getElementById('go-summary').textContent = `Прожито дней: ${state.dayCount} · Денег: ${state.stats.money} ₽`;
  }

  // --- ИНИЦИАЛИЗАЦИЯ ---
  function init() {
    try {
      const tg = window.Telegram && window.Telegram.WebApp;
      if (tg) { tg.ready(); tg.expand(); }
    } catch {}

    loadExternalData();

    const btnContinue = document.getElementById('btn-menu-continue');
    btnContinue.disabled = !hasSave();

    btnContinue.addEventListener('click', () => {
      if (loadSavedGame()) {
        showScreen('screen-game');
        renderGameScreen();
      }
    });

    document.getElementById('btn-menu-new').addEventListener('click', () => {
      showScreen('screen-intro');
    });

    document.getElementById('btn-intro-next').addEventListener('click', () => {
      renderFactories((factory) => {
        startNewGame(factory);
        btnContinue.disabled = false;
        showScreen('screen-game');
        renderGameScreen();
      });
      showScreen('screen-jobs');
    });

    const infoModal = document.getElementById('info-modal');
    document.getElementById('btn-menu-settings').addEventListener('click', () => {
      document.getElementById('info-modal-title').textContent = 'Настройки';
      document.getElementById('info-modal-body').innerHTML =
        '<p class="muted">Звук и выбор языка появятся в следующих обновлениях.</p>';
      infoModal.classList.remove('hidden');
    });

    document.getElementById('btn-menu-about').addEventListener('click', () => {
      document.getElementById('info-modal-title').textContent = 'О игре';
      document.getElementById('info-modal-body').innerHTML =
        '<p><strong>Симулятор заводчанина</strong><br/>Версия: 0.4 MVP<br/>72 вида еды и аптеки · Больничный по ТК РФ · Полная расчётка · 200+ ситуаций на каждый этап</p>';
      infoModal.classList.remove('hidden');
    });

    document.getElementById('btn-info-close').addEventListener('click', () => {
      infoModal.classList.add('hidden');
    });

    // Еда и аптека
    document.getElementById('btn-open-food').addEventListener('click', () => {
      const defaultTab = (state.phase === 'morning' || state.phase === 'evening' || state.phase === 'dayoff') ? 'home' : 'canteen';
      openFoodModal(defaultTab);
    });
    document.getElementById('btn-open-pharmacy').addEventListener('click', () => openFoodModal('medicine'));
    document.getElementById('btn-food-close').addEventListener('click', () => {
      document.getElementById('food-modal').classList.add('hidden');
    });
    document.querySelectorAll('.food-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        activeFoodCat = tab.dataset.cat;
        renderFoodModal();
      });
    });

    // Расчётка
    document.getElementById('btn-payslip-close').addEventListener('click', () => {
      document.getElementById('payslip-modal').classList.add('hidden');
    });

    document.getElementById('btn-advance-time').addEventListener('click', advanceTime);

    document.querySelectorAll('.nav-btn[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(btn.dataset.tab).classList.add('active');
      });
    });

    document.getElementById('btn-to-menu').addEventListener('click', () => showScreen('screen-menu'));
    document.getElementById('btn-go-restart').addEventListener('click', () => {
      document.getElementById('gameover-modal').classList.add('hidden');
      showScreen('screen-menu');
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();