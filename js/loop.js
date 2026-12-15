import { state, data, clampStats, addHistory, saveGame } from './state.js';
import { getDateInfo, addDays } from './calendar.js';
import { renderGameScreen, showEventModal, renderGameOver } from './ui.js';

export function getFactory() {
  return data.factories.find(f => f.id === state.factoryId);
}

export function isWorkDay(dayCount, schedule, dayOfWeek) {
  if (schedule === '5/2') return dayOfWeek >= 1 && dayOfWeek <= 5;
  return ((dayCount - 1) % 4) < 2;
}

export function isNightShift() {
  const f = getFactory();
  if (f.schedule !== '2/2_night') return false;
  return Math.floor((state.dayCount - 1) / 4) % 2 === 1;
}

export function checkGameOver() {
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

function triggerMeetIfNeeded(charId, onDone) {
  const rel = state.relations[charId];
  const ch = data.characters[charId];
  if (rel && !rel.met) {
    rel.met = true;
    saveGame();
    showEventModal({
      charId,
      isFirstMeet: true,
      title: `Знакомство: ${ch.name}`,
      text: ch.introText,
      choices: [{ text: 'Понял, будем знакомы' }]
    }, () => {
      renderGameScreen();
      if (onDone) onDone();
    });
    return true;
  }
  return false;
}

export function advanceTime() {
  if (checkGameOver()) return;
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

export function finishShift(mode) {
  const night = isNightShift();
  const maxOutput = Math.max(8, Math.round(
    (state.stats.energy * 0.15) + (state.stats.skill * 0.25) + 10
  ));

  if (mode === 'normal') {
    const made = Math.min(state.quota.dailyNorm, maxOutput);
    state.quota.todayDone = made;
    state.quota.monthPieces += made;
    state.stats.energy -= night ? 28 : 18;
    if (night) {
      state.stats.health -= 4;
      state.quota.nightShiftsMonth += 1;
    }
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
        clampStats();
        saveGame();
        renderGameScreen();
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
      const mRel = state.relations.master.value;
      const isGood = mRel >= 65;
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
        clampStats();
        saveGame();
        renderGameScreen();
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
  if (state.stats.energy >= 45) {
    state.statuses = state.statuses.filter(s => s !== 'sleep_deprived');
  }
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