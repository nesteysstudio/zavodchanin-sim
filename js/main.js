(function () {
  const SAVE_KEY = 'zavodchanin_save_v3';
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
        payLabel: 'Оклад 32 000 ₽ + премия до 8 000 ₽',
        baseSalary: 32000,
        bonus: 8000,
        pieceRate: 0,
        wakeTime: '06:30',
        commuteEnergy: 5,
        dailyQuota: 18,
        desc: 'Спокойный старый завод в 20 минутах на автобусе. Платят скромно, зато высыпаешься.'
      },
      {
        id: 'mashzavod',
        name: 'МашЗавод №4 (промзона на окраине)',
        schedule: '2/2_day',
        scheduleLabel: '2/2 (только дневные по 11 ч)',
        payType: 'piece',
        payLabel: 'Сделка: 180 ₽ за деталь',
        baseSalary: 15000,
        bonus: 0,
        pieceRate: 180,
        wakeTime: '05:30',
        commuteEnergy: 12,
        dailyQuota: 22,
        desc: 'Ехать через весь город — вставать в 5:30. Но на сделке рукастый слесарь зарабатывает хорошо.'
      },
      {
        id: 'metkombinat',
        name: 'МетКомбинат «Сталь» (за городом)',
        schedule: '2/2_night',
        scheduleLabel: '2/2 (день / ночь, ночные +25%)',
        payType: 'salary',
        payLabel: 'Оклад 46 000 ₽ + ночные +25%',
        baseSalary: 46000,
        bonus: 10000,
        pieceRate: 0,
        wakeTime: '05:15',
        commuteEnergy: 15,
        dailyQuota: 24,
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
        introText: '«Новенький? Я Виктор Иванович, твой мастер. Слушай сюда: план — это закон. Делаешь норму — живём дружно. Косячишь — разговор короткий».'
      },
      partner: {
        id: 'partner',
        name: 'Серёга «Болт»',
        role: 'Напарник у соседнего станка',
        portrait: 'assets/portraits/partner.jpg',
        startMet: false,
        startRel: 50,
        introText: '«Здорово, студент! Я Серёга, тут меня Болтом кличут. Совет на первый день: не рви жилы сверх плана, а то Иваныч норму задерет. Лишние детали лучше припрячь».'
      }
    },
    statuses: {
      sleep_deprived: { name: 'Недосып', type: 'debuff', desc: 'Тяжело работать у станка' },
      hungry: { name: 'Голод', type: 'debuff', desc: 'Нет денег на еду: -10 здоровья каждый день' }
    }
  };

  let state = null;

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

  // --- СОХРАНЕНИЕ И СОСТОЯНИЕ ---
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
    } catch {
      return false;
    }
  }

  function startNewGame(factory) {
    const relations = {};
    for (const [id, ch] of Object.entries(DATA.characters)) {
      relations[id] = { met: ch.startMet, value: ch.startRel };
    }
    state = {
      date: DATA.config.startDate,
      dayCount: 1,
      factoryId: factory.id,
      phase: 'morning',
      jobId: 'apprentice',
      stats: { ...DATA.config.startStats },
      relations,
      quota: {
        dailyNorm: factory.dailyQuota,
        todayDone: 0,
        stash: 0,
        overworkStreak: 0,
        monthPieces: 0,
        nightShiftsMonth: 0
      },
      statuses: [],
      history: [`1 сен: Устроился на ${factory.name}.`],
      gameOver: null
    };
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
    if (state.history.length > 40) state.history.pop();
  }

  // --- ЛОГИКА СМЕНЫ ---
  function getFactory() {
    return DATA.factories.find(f => f.id === state.factoryId) || DATA.factories[0];
  }

  function isWorkDay(dayCount, schedule, dayOfWeek) {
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
    } else if (state.relations.mom.value <= 0) {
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

  function advanceTime() {
    if (!state || checkGameOver()) return;
    const f = getFactory();
    const info = getDateInfo(state.date);
    const workToday = isWorkDay(state.dayCount, f.schedule, info.dayOfWeek);

    if (!workToday) {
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
      return;
    } else if (state.phase === 'shift1') {
      state.stats.energy -= 10;
      state.phase = 'shift2';
    } else if (state.phase === 'shift2') {
      finishShift('normal');
      return;
    } else if (state.phase === 'evening') {
      endDayRoutine();
      nextCalendarDay();
    }

    clampStats();
    saveGame();
    renderGameScreen();
  }

  function finishShift(mode) {
    const night = isNightShift();
    const maxOutput = Math.max(8, Math.round((state.stats.energy * 0.15) + (state.stats.skill * 0.25) + 10));

    if (mode === 'normal') {
      const made = Math.min(state.quota.dailyNorm, maxOutput);
      state.quota.todayDone = made;
      state.quota.monthPieces += made;
      state.stats.energy -= night ? 28 : 18;
      if (night) { state.stats.health -= 4; state.quota.nightShiftsMonth += 1; }
      state.stats.skill += 2;
      if (made < state.quota.dailyNorm) {
        state.stats.reputation -= 4;
        state.relations.master.value -= 4;
        addHistory(`Недовыполнил план (${made}/${state.quota.dailyNorm}).`);
      } else {
        state.stats.reputation += 2;
        state.relations.master.value += 2;
      }
    } else if (mode === 'overwork') {
      const made = maxOutput + 5;
      state.quota.todayDone = made;
      state.quota.monthPieces += made;
      state.stats.energy -= night ? 38 : 28;
      state.stats.skill += 3;
      state.quota.overworkStreak += 1;
      state.relations.master.value += 4;
      if (state.quota.overworkStreak >= 2) {
        state.quota.dailyNorm += 3;
        state.quota.overworkStreak = 0;
        addHistory(`Мастер поднял твою норму до ${state.quota.dailyNorm} шт/день!`);
        showEventModal({
          charId: 'master',
          title: 'Новая норма выработки',
          text: `«Молодец, вижу — можешь делать больше. С завтрашнего дня твоя норма — ${state.quota.dailyNorm} деталей в смену. Не сбавляй!»`,
          choices: [{ text: 'Попал...' }]
        }, () => {
          state.phase = 'evening';
          clampStats(); saveGame(); renderGameScreen();
        });
        return;
      }
    } else if (mode === 'stash') {
      const extra = Math.max(3, Math.floor(maxOutput * 0.35));
      state.quota.todayDone = state.quota.dailyNorm;
      state.quota.monthPieces += state.quota.dailyNorm;
      state.quota.stash += extra;
      state.stats.energy -= night ? 35 : 25;
      addHistory(`Сделал норму и спрятал ${extra} дет. в заначку.`);
    } else if (mode === 'sleep_stash') {
      const need = state.quota.dailyNorm;
      state.quota.stash -= need;
      state.quota.todayDone = need;
      state.quota.monthPieces += need;
      state.stats.energy += 20;
      state.stats.mood += 10;

      if (Math.random() < 0.35) {
        const isGood = state.relations.master.value >= 65;
        showEventModal({
          charId: 'master',
          title: 'Спалился со сном в цеху!',
          text: isGood
            ? 'Виктор Иванович растолкал тебя за станком: «Ты чё творишь? Ладно, я к тебе хорошо отношусь — на первый раз промолчу, но ещё раз увижу — вылетишь».'
            : 'Виктор Иванович в ярости: «Спишь на смене?! Да ещё и детали мухлюешь! Лишаю премии и пишу докладную!»',
          choices: [{ text: 'Виноват, Иваныч...' }]
        }, () => {
          if (isGood) {
            state.relations.master.value -= 10;
          } else {
            state.relations.master.value -= 20;
            state.stats.reputation -= 18;
            state.stats.money = Math.max(0, state.stats.money - 3000);
          }
          state.phase = 'evening';
          clampStats(); saveGame(); renderGameScreen();
        });
        return;
      } else {
        addHistory('Удачно поспал на смене и сдал план из заначки!');
      }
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
      let pay = f.payType === 'piece'
        ? Math.round(f.baseSalary * 0.6 + state.quota.monthPieces * f.pieceRate)
        : Math.round(f.baseSalary * 0.6 + f.bonus);
      pay += state.quota.nightShiftsMonth * 1200;
      state.stats.money += pay;
      state.quota.monthPieces = 0;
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
          <span>⏰ Подъём: <strong>${f.wakeTime}</strong> · Норма: <strong>${f.dailyQuota} шт/день</strong></span>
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

    document.getElementById('ui-date').textContent = info.formatted;
    const sEl = document.getElementById('ui-season');
    sEl.textContent = DATA.config.seasons[info.season].label;
    sEl.className = `badge season-${info.season} pixel`;
    document.getElementById('ui-money').textContent = state.stats.money.toLocaleString('ru-RU');
    document.getElementById('ui-job').textContent = f.name.split('(')[0].trim();

    const phaseMeta = {
      morning: { time: night ? '17:30' : f.wakeTime, act: 'Подъём и сборы дома' },
      commute: { time: night ? '19:00' : '07:15', act: 'Дорога на автобусе до завода' },
      shift1:  { time: night ? '20:00' : '08:00', act: night ? 'Ночная смена (1-я половина)' : 'Смена у станка (1-я половина)' },
      shift2:  { time: night ? '02:00' : '13:00', act: 'Смена (2-я половина · сдача плана)' },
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

    document.getElementById('ui-quota').textContent = `${state.quota.todayDone} / ${state.quota.dailyNorm} шт.`;
    document.getElementById('ui-stash').textContent = `${state.quota.stash} шт.`;
    document.getElementById('ui-schedule').textContent = f.scheduleLabel;
    document.getElementById('ui-shift-type').textContent = state.phase === 'dayoff' ? 'Выходной' : (night ? 'Ночная (+25%)' : 'Дневная');

    const actTitle = document.getElementById('action-title');
    const actDesc = document.getElementById('action-desc');
    const actChoices = document.getElementById('action-choices');
    actChoices.innerHTML = '';

    if (state.phase === 'shift2') {
      actTitle.textContent = 'Как закрыть сегодняшнюю смену?';
      actDesc.textContent = 'Выбери стратегию у станка (или нажми «Промотать время»):';

      const opts = [
        { text: 'Работать ровно в норму', hint: 'Стабильно, без риска повышения плана', mode: 'normal' },
        { text: 'Вкалывать сверх плана', hint: '+навык и +отношения с мастером, но 2 дня подряд = поднимут норму!', mode: 'overwork' },
        { text: 'Сделать лишнее и спрятать в заначку', hint: 'Тратит больше сил, но детали останутся на чёрный день', mode: 'stash' }
      ];
      if (state.quota.stash >= state.quota.dailyNorm) {
        opts.push({
          text: `Поспать на смене (сдать ${state.quota.dailyNorm} шт. из заначки)`,
          hint: '+20 Энергия, +10 Настроение. Риск 35% попасться мастеру!',
          mode: 'sleep_stash'
        });
      }
      opts.forEach(o => {
        const btn = document.createElement('button');
        btn.className = 'btn';
        btn.innerHTML = `${o.text}<span class="choice-hint">${o.hint}</span>`;
        btn.addEventListener('click', () => finishShift(o.mode));
        actChoices.appendChild(btn);
      });
    } else {
      actTitle.textContent = phaseMeta.act;
      actDesc.textContent = state.phase === 'dayoff'
        ? 'Сегодня выходной. Отдыхай или промотай время к следующему дню.'
        : 'Нажми «Промотать время» внизу, чтобы перейти к следующему этапу дня.';
    }

    // Отношения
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

    // Профиль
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
      btn.className = 'btn primary pixel';
      btn.textContent = c.text;
      btn.addEventListener('click', () => {
        modal.classList.add('hidden');
        if (onDone) onDone(c);
      });
      wrap.appendChild(btn);
    });
    modal.classList.remove('hidden');
  }

  function renderGameOver() {
    const m = document.getElementById('gameover-modal');
    m.classList.remove('hidden');
    document.getElementById('go-title').textContent = state.gameOver.title;
    document.getElementById('go-desc').textContent = state.gameOver.desc;
    document.getElementById('go-summary').textContent = `Прожито дней: ${state.dayCount} · Денег: ${state.stats.money} ₽`;
  }

  // --- ИНИЦИАЛИЗАЦИЯ КНОПОК ---
  function init() {
    try {
      const tg = window.Telegram && window.Telegram.WebApp;
      if (tg) { tg.ready(); tg.expand(); }
    } catch {}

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
        '<p><strong>Симулятор заводчанина</strong><br/>Версия: 0.2 MVP<br/>Разработчик: Indie Factory Dev</p>';
      infoModal.classList.remove('hidden');
    });

    document.getElementById('btn-info-close').addEventListener('click', () => {
      infoModal.classList.add('hidden');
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
