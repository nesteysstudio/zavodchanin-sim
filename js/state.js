const SAVE_KEY = 'zavodchanin_save_v2';

export let state = null;
export let data = {};

export function hasSave() {
  return Boolean(localStorage.getItem(SAVE_KEY));
}

export function createInitialState(config, factory) {
  const relations = {};
  for (const [id, ch] of Object.entries(data.characters)) {
    relations[id] = { met: ch.startMet, value: ch.startRel };
  }

  return {
    date: config.startDate,
    dayCount: 1,
    factoryId: factory.id,
    phase: 'morning',
    jobId: 'apprentice',
    stats: { ...config.startStats },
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
    flags: {},
    uni: { enrolled: false, semester: 0, studyProgress: 0, graduated: false },
    history: [`1 сен: Устроился на ${factory.name}.`],
    gameOver: null
  };
}

export function clampStats() {
  const keys = ['health', 'energy', 'mood', 'reputation', 'skill', 'alcohol'];
  for (const k of keys) {
    state.stats[k] = Math.max(0, Math.min(100, Math.round(state.stats[k])));
  }
  for (const r of Object.values(state.relations)) {
    r.value = Math.max(0, Math.min(100, Math.round(r.value)));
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

export function loadSavedGame() {
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) return false;
  state = JSON.parse(raw);
  return true;
}

export function startNewGame(config, factory) {
  state = createInitialState(config, factory);
  saveGame();
} 