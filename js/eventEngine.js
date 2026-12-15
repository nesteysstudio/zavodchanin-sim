import { state, data, clampStats, addHistory } from './state.js';
import { getDateInfo } from './calendar.js';

export function checkConditions(cond = {}) {
  const info = getDateInfo(state.date);
  if (cond.seasons && !cond.seasons.includes(info.season)) return false;
  if (cond.jobId && state.jobId !== cond.jobId) return false;

  if (cond.minStats) {
    for (const [k, v] of Object.entries(cond.minStats)) {
      if ((state.stats[k] ?? 0) < v) return false;
    }
  }
  if (cond.maxStats) {
    for (const [k, v] of Object.entries(cond.maxStats)) {
      if ((state.stats[k] ?? 0) > v) return false;
    }
  }
  if (cond.requiredFlags) {
    for (const f of cond.requiredFlags) {
      if (!state.flags[f]) return false;
    }
  }
  if (cond.forbiddenFlags) {
    for (const f of cond.forbiddenFlags) {
      if (state.flags[f]) return false;
    }
  }
  return true;
}

export function pickEventForPhase(phase) {
  const pool = data.events.filter(e => e.phase === phase && checkConditions(e.conditions));
  if (pool.length === 0) return null;
  // 55% шанс выпадения события в фазе, чтобы будни были динамичными
  if (Math.random() > 0.55) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function applyEffects(effects = {}) {
  const logs = [];
  for (const [key, val] of Object.entries(effects)) {
    if (key in state.stats) {
      state.stats[key] += val;
      const sign = val > 0 ? '+' : '';
      logs.push(`${key === 'money' ? '₽' : key}: ${sign}${val}`);
    } else if (key === 'addStatus') {
      if (!state.statuses.includes(val)) state.statuses.push(val);
    } else if (key === 'setFlag') {
      state.flags[val] = true;
    } else if (key === 'studyProgress' && state.uni.enrolled) {
      state.uni.studyProgress += val;
    } else if (key === 'enrollUni') {
      state.uni.enrolled = true;
      state.uni.semester = 1;
      state.uni.studyProgress = 0;
      addHistory('Поступил на заочку в ВУЗ!');
    }
  }
  clampStats();
  return logs;
}