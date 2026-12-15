import { state, data, clampStats, addHistory, saveGame } from './state.js';
import { getDateInfo, addDays } from './calendar.js';
import { pickEventForPhase, applyEffects } from './eventEngine.js';
import { renderAll, renderEvent, renderWeekend } from './ui.js';

export function haptic(type = 'light') {
  const tg = window.Telegram?.WebApp;
  if (tg?.HapticFeedback) {
    if (['success', 'error', 'warning'].includes(type)) {
      tg.HapticFeedback.notificationOccurred(type);
    } else {
      tg.HapticFeedback.impactOccurred(type);
    }
  }
}

export function checkGameOver() {
  const s = state.stats;
  if (s.health <= 0) {
    const reason = s.alcohol >= 60
      ? 'Организм не выдержал постоянных возлияний. Скорая не успела.'
      : 'Истощение и голодуха добили организм. Тебя увезли на скорой без шансов вернуться на смену.';
    state.gameOver = { title: 'Здоровье на нуле', desc: reason };
  } else if (s.reputation <= 0) {
    state.gameOver = {
      title: 'Увольнение по статье',
      desc: 'Мастер Виктор Иванович положил на стол приказ. С такой записью в трудовой на завод дороги нет.'
    };
  } else if (s.mom <= 0) {
    state.gameOver = {
      title: 'Выгнали из дома',
      desc: 'Терпение Галины Петровны лопнуло. Вещи выставлены на лестничную клетку, а своего жилья нет.'
    };
  }
  if (state.gameOver) {
    haptic('error');
    saveGame();
    renderAll();
    return true;
  }
  return false;
}

export function checkPromotion() {
  const job = data.jobs.find(j => j.id === state.jobId);
  if (job && job.nextJobId && state.stats.skill >= job.reqSkill && state.stats.reputation >= job.reqReputation) {
    const nextJob = data.jobs.find(j => j.id === job.nextJobId);
    state.jobId = nextJob.id;
    addHistory(`Повышение! Новая должность: ${nextJob.title} (${nextJob.salary.toLocaleString('ru-RU')} ₽/мес).`);
    haptic('success');
  }
}

export function runCurrentPhase() {
  if (checkGameOver()) return;
  renderAll();

  const info = getDateInfo(state.date);
  if (info.isWeekend) {
    state.phase = 'weekend';
    if (state.weekendSlotsLeft <= 0) state.weekendSlotsLeft = 2; // 2 слота в Сб, 2 в Вс = 4 за выходные
    renderWeekend(handleWeekendAction);
    return;
  }

  const evt = pickEventForPhase(state.phase);
  if (evt) {
    renderEvent(evt, (choice) => {
      haptic('medium');
      applyEffects(choice.effects);
      advancePhase();
    });
    return;
  }

  // Базовая фаза без случайного события
  const phaseCards = {
    morning: {
      title: 'Подъём по будильнику',
      text: info.season === 'winter'
        ? 'За окном темень и мороз. Вылезать из-под одеяла мучительно тяжело.'
        : '6:30 утра. Кофе на скорую руку и сборы на завод.',
      actionText: 'Выйти на остановку',
      onNext: () => {
        if (state.stats.energy < 30 && !state.statuses.includes('sleep_deprived')) {
          state.statuses.push('sleep_deprived');
        }
      }
    },
    commute: {
      title: 'Автобус до проходной',
      text: 'Давка в салоне, запотевшие стёкла и сонные лица заводчан.',
      actionText: 'Пройти через проходную',
      onNext: () => {
        const busCost = info.season === 'winter' ? data.config.dailyCosts.busWinter : data.config.dailyCosts.bus;
        if (state.stats.money >= busCost) state.stats.money -= busCost;
        state.stats.energy -= (5 + data.config.seasons[info.season].energyDrain);
      }
    },
    shift: {
      title: 'Рабочая смена в цеху',
      text: 'Гул станков, запах масла и стружка под ногами. Работаешь по наряду.',
      actionText: 'Сдать смену',
      onNext: () => {
        const penalty = state.statuses.reduce((acc, id) => acc + (data.statuses[id]?.workPenalty || 0), 0);
        const failChance = Math.max(0.05, Math.min(0.8, 0.1 + penalty / 100));
        state.stats.energy -= 20;
        if (Math.random() < failChance) {
          state.stats.reputation -= 5;
          state.stats.mood -= 6;
          addHistory(`${info.formatted}: Допустил брак на смене (-5 Реп).`);
        } else {
          state.stats.skill += 2;
          state.stats.reputation += 2;
        }
        checkPromotion();
      }
    },
    evening: {
      title: 'Вечер дома',
      text: 'Смена позади. Ужин, душ и немного времени перед сном.',
      actionText: 'Лечь спать (следующий день)',
      onNext: () => endDayRoutine()
    }
  };

  const card = phaseCards[state.phase];
  renderEvent({
    title: card.title,
    text: card.text,
    choices: [{ text: card.actionText }]
  }, () => {
    haptic('light');
    card.onNext();
    clampStats();
    advancePhase();
  });
}

function advancePhase() {
  const order = ['morning', 'commute', 'shift', 'evening'];
  const idx = order.indexOf(state.phase);
  if (idx < order.length - 1) {
    state.phase = order[idx + 1];
  } else {
    nextCalendarDay();
  }
  saveGame();
  runCurrentPhase();
}

function handleWeekendAction(action) {
  haptic('medium');
  applyEffects(action.effects);
  if (action.weeklyModifier) state.weeklyModifier = action.weeklyModifier;
  state.weekendSlotsLeft -= 1;

  if (state.weekendSlotsLeft <= 0) {
    endDayRoutine();
    nextCalendarDay();
  }
  saveGame();
  runCurrentPhase();
}

function endDayRoutine() {
  // Питание и голод
  const foodCost = data.config.dailyCosts.food;
  if (state.stats.money >= foodCost) {
    state.stats.money -= foodCost;
    state.statuses = state.statuses.filter(s => s !== 'hungry');
  } else {
    if (!state.statuses.includes('hungry')) state.statuses.push('hungry');
    state.stats.health -= 10;
    state.stats.energy -= 10;
    addHistory('Нет денег на еду! Здоровье падает от голода.');
  }

  // Влияние алкоголя на здоровье
  if (state.stats.alcohol >= 50) {
    state.stats.health -= Math.floor((state.stats.alcohol - 40) / 10);
  }
  if (state.statuses.includes('hangover')) {
    state.stats.health -= 4;
    state.statuses = state.statuses.filter(s => s !== 'hangover');
  }

  // Восстановление сна
  state.stats.energy += 30;
  if (state.stats.energy >= 45) {
    state.statuses = state.statuses.filter(s => s !== 'sleep_deprived');
  }
  clampStats();
}

function nextCalendarDay() {
  state.date = addDays(state.date, 1);
  state.dayCount += 1;
  const info = getDateInfo(state.date);

  // Аванс (25-е) и Зарплата (10-е)
  const job = data.jobs.find(j => j.id === state.jobId);
  if (info.day === 25) {
    const advance = Math.round(job.salary * 0.4);
    state.stats.money += advance;
    addHistory(`${info.formatted}: Пришёл аванс +${advance.toLocaleString('ru-RU')} ₽.`);
    haptic('success');
  } else if (info.day === 10) {
    const mainPay = Math.round(job.salary * 0.6);
    state.stats.money += mainPay;
    addHistory(`${info.formatted}: Пришла зарплата +${mainPay.toLocaleString('ru-RU')} ₽.`);
    haptic('success');
  }

  // Проверка сессии на заочке (20 янв и 20 июн)
  if (state.uni.enrolled && !state.uni.graduated && info.day === 20 && (info.month === 0 || info.month === 5)) {
    const req = data.config.university.studyRequiredPerSemester;
    const tuition = data.config.university.tuitionPerSemester;
    if (state.uni.studyProgress >= req && state.stats.money >= tuition) {
      state.stats.money -= tuition;
      state.uni.semester += 1;
      state.uni.studyProgress = 0;
      if (state.uni.semester > data.config.university.totalSemesters) {
        state.uni.graduated = true;
        addHistory('ПОЗДРАВЛЯЕМ! Диплом ВУЗа получен!');
      } else {
        addHistory(`Сессия сдана! Оплачен ${state.uni.semester}-й семестр (-${tuition.toLocaleString('ru-RU')} ₽).`);
      }
    } else {
      state.uni.enrolled = false;
      state.stats.mood -= 15;
      addHistory('Отчислен с заочки (не сдана сессия или не хватило на оплату).');
    }
  }

  // Применение недельного модификатора в понедельник
  if (info.dayOfWeek === 1) {
    state.statuses = state.statuses.filter(s => !['fresh_head', 'no_rest', 'hard_monday'].includes(s));
    if (state.weeklyModifier) {
      state.statuses.push(state.weeklyModifier);
      state.weeklyModifier = null;
    }
  }

  state.phase = info.isWeekend ? 'weekend' : 'morning';
  if (info.isWeekend) state.weekendSlotsLeft = 2;
}