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
        introText: '«Здорово, студент! Я Серёга, тут меня Болтом кличут. Совет на первый день: если на смене попрёт и сделаешь больше нормы — не спеши всё сдавать Иванычу, а то норму задерет. Лишнее лучше припрячь в заначку».'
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

  // --- ЗАГРУЗКА JSON В ФОНЕ ---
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

  // --- СОХРАНЕНИЕ ---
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

  // --- ГЕНЕРАЦИЯ ПАРТИИ ДЕТАЛЕЙ ПО НАВЫКУ ---
  function createNewBatch(skill, normBonus = 0) {
    let maxTier = 1;
    if (skill >= 75) maxTier = 4;
    else if (skill >= 50) maxTier = 3;
    else if (skill >= 25) maxTier = 2;

    const pool = DATA.parts.filter(p => p.tier <= maxTier);
    const topPool = pool.filter(p => p.tier === maxTier);
    const chosenPool = (topPool.length > 0 && Math.random() < 0.7) ? topPool : pool;
    const part = chosenPool[Math.floor(Math.random() * chosenPool.length)] || DATA.parts[0];

    // Дневная норма около 18-26 шт. (на сложных ~20 шт.), но размер партии сильно растёт с уровнем
    const baseDaily = part.tier >= 3 ? 20 : part.daily;
    const dailyNorm = baseDaily + normBonus;

    let shiftsTotal = 4;
    if (part.tier === 1) shiftsTotal = 3 + Math.floor(Math.random() * 3);       // 3–5 смен (~80–140 шт.)
    else if (part.tier === 2) shiftsTotal = 8 + Math.floor(Math.random() * 5);  // 8–12 смен (~160–260 шт.)
    else if (part.tier === 3) shiftsTotal = 20 + Math.floor(Math.random() * 11);// 20–30 смен (~400–650 шт.)
    else shiftsTotal = 40 + Math.floor(Math.random() * 11);                     // 40–50 смен (~800–1000 шт.)

    return {
      part,
      dailyNorm,
      total: dailyNorm * shiftsTotal,
      done: 0,
      shiftsTotal,
      shiftsLeft: shiftsTotal,
      overworkStreak: 0 // Сбрасывается на каждой новой партии!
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
      batch: createNewBatch(startSkill, 0),
      quota: {
        normBonus: 0,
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
    addHistory(`Новая партия: ${state.batch.part.name} (${state.batch.total} шт. за ${state.batch.shiftsTotal} см.).`);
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

  // --- ЛОГИКА СМЕНЫ И СОБЫТИЙ ---
  function getFactory() {
    return DATA.factories.find(f => f.id === state.factoryId) || DATA.factories[0];