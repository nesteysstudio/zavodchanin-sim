const SAVE_KEY = 'zavodchanin_save_v1';

export let state = null;
export let data = {};

export function createInitialState(config) {
  return {
    date: config.startDate,
    dayCount: 1,
    phase: 'morning', // morning, commute, shift, evening, weekend
    weekendSlotsLeft: 0,
    jobId: 'apprentice',
    stats: { ...config.startStats },
    statuses: [], // массив id статусов
    weeklyModifier: null,
    flags: {}, // память мира для будущих веток
    housing: 'mom_flat', // задел на Этап 2
    car: null,           // задел на Этап 2
    relationship: null,  // задел на Этап 2
    uni: {
      enrolled: false,
      semester: 0,
      studyProgress: 0,
      graduated: false
    },
    history: ['1 сен: Первый день после колледжа. Выход на завод.'],
    gameOver: null
  };
}

export function clampStats() {
  const keys = ['health', 'energy', 'mood', 'mom', 'colleagues', 'reputation', 'skill', 'alcohol'];
  for (const k of keys) {
    state.stats[k] = Math.max(0, Math.min(100, Math.round(state.stats[k])));
  }
  state.stats.money = Math.round(state.stats.money);
}

export function addHistory(text) {
  state.history.unshift(text);
  if (state.history.length > 40) state.history.pop();
}

export function saveGame() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

export function loadGame(config) {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) {
    try {
      state = JSON.parse(raw);
      return;
    } catch {
      // битое сохранение -> сброс
    }
  }
  state = createInitialState(config);
  saveGame();
}

export function resetGame(config) {
  state = createInitialState(config);
  saveGame();
}

export function exportSave() {
  return JSON.stringify(state);
}

export function importSave(jsonStr) {
  const parsed = JSON.parse(jsonStr);
  if (!parsed || !parsed.stats || !parsed.date) throw new Error('Неверный формат сохранения');
  state = parsed;
  saveGame();
}