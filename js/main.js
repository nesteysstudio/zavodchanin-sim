import { data, hasSave, loadSavedGame, startNewGame } from './state.js';
import { advanceTime } from './loop.js';
import { showScreen, renderFactories, renderGameScreen } from './ui.js';

async function loadJSON(path) {
  return (await fetch(path)).json();
}

async function init() {
  const tg = window.Telegram?.WebApp;
  if (tg) {
    tg.ready();
    tg.expand();
  }

  const [config, factories, characters, statuses] = await Promise.all([
    loadJSON('./data/config.json'),
    loadJSON('./data/factories.json'),
    loadJSON('./data/characters.json'),
    loadJSON('./data/statuses.json')
  ]);
  Object.assign(data, { config, factories, characters, statuses });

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
      startNewGame(config, factory);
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

init();