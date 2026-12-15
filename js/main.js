import { data, loadGame, resetGame, exportSave, importSave } from './state.js';
import { runCurrentPhase } from './loop.js';

async function loadJSON(path) {
  const res = await fetch(path);
  return res.json();
}

async function init() {
  // Инициализация Telegram Mini App
  const tg = window.Telegram?.WebApp;
  if (tg) {
    tg.ready();
    tg.expand();
  }

  // Загрузка всех данных из JSON
  const [config, jobs, statuses, weekendActions, events] = await Promise.all([
    loadJSON('./data/config.json'),
    loadJSON('./data/jobs.json'),
    loadJSON('./data/statuses.json'),
    loadJSON('./data/weekend_actions.json'),
    loadJSON('./data/events.json')
  ]);

  Object.assign(data, { config, jobs, statuses, weekendActions, events });

  loadGame(config);
  setupUIHandlers(config);
  runCurrentPhase();
}

function setupUIHandlers(config) {
  // Переключение вкладок
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(btn.dataset.tab).classList.add('active');
    });
  });

  // Экспорт сохранения
  document.getElementById('btn-export').addEventListener('click', async () => {
    const json = exportSave();
    try {
      await navigator.clipboard.writeText(json);
      alert('Сохранение скопировано в буфер обмена!');
    } catch {
      prompt('Скопируй JSON сохранения:', json);
    }
  });

  // Импорт сохранения
  const importBox = document.getElementById('import-box');
  document.getElementById('btn-import-toggle').addEventListener('click', () => {
    importBox.classList.toggle('hidden');
  });

  document.getElementById('btn-import-confirm').addEventListener('click', () => {
    try {
      importSave(document.getElementById('import-text').value.trim());
      importBox.classList.add('hidden');
      runCurrentPhase();
      alert('Сохранение загружено!');
    } catch (e) {
      alert('Ошибка: ' + e.message);
    }
  });

  // Сброс
  const doReset = () => {
    resetGame(config);
    runCurrentPhase();
  };
  document.getElementById('btn-reset').addEventListener('click', () => {
    if (confirm('Точно начать игру заново?')) doReset();
  });
  document.getElementById('btn-go-restart').addEventListener('click', doReset);
}

init();