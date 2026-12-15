import { state, data } from './state.js';
import { getDateInfo } from './calendar.js';

const PHASE_NAMES = {
  morning: 'УТРО',
  commute: 'ДОРОГА',
  shift: 'СМЕНА',
  evening: 'ВЕЧЕР',
  weekend: 'ВЫХОДНОЙ'
};

const LOCATION_LABELS = {
  morning: 'ДОМ',
  commute: 'АВТОБУС №14',
  shift: 'ЦЕХ №3',
  evening: 'ДОМ',
  weekend: 'ГОРОД / ДОМ'
};

export function renderAll() {
  const info = getDateInfo(state.date);
  const job = data.jobs.find(j => j.id === state.jobId);

  document.getElementById('ui-date').textContent = info.formatted;
  const seasonEl = document.getElementById('ui-season');
  seasonEl.textContent = data.config.seasons[info.season].label;
  seasonEl.className = `badge season-${info.season}`;

  document.getElementById('ui-money').textContent = state.stats.money.toLocaleString('ru-RU');
  document.getElementById('ui-job').textContent = job.title;
  document.getElementById('ui-phase').textContent =
    state.phase === 'weekend' ? `ВЫХОДНОЙ (слотов: ${state.weekendSlotsLeft})` : PHASE_NAMES[state.phase];

  // Быстрые полоски
  document.getElementById('bar-health').style.width = `${state.stats.health}%`;
  document.getElementById('bar-energy').style.width = `${state.stats.energy}%`;
  document.getElementById('bar-mood').style.width = `${state.stats.mood}%`;
  document.getElementById('bar-alcohol').style.width = `${state.stats.alcohol}%`;

  // Статусы
  const statusEl = document.getElementById('ui-statuses');
  statusEl.innerHTML = '';
  for (const id of state.statuses) {
    const st = data.statuses[id];
    if (!st) continue;
    const pill = document.createElement('span');
    pill.className = `status-pill ${st.type}`;
    pill.textContent = st.name;
    pill.title = st.desc;
    statusEl.appendChild(pill);
  }

  // Баннер локации
  document.getElementById('banner-label').textContent =
    `${LOCATION_LABELS[state.phase]} · ${data.config.seasons[info.season].label.toUpperCase()}`;

  renderProfile(job);
  renderHistory();
  renderGameOver();
}

export function renderEvent(evt, onChoose) {
  const charRow = document.getElementById('character-row');
  if (evt.character) {
    charRow.classList.remove('hidden');
    document.getElementById('char-portrait').textContent = evt.character.portrait || 'IMG';
    document.getElementById('char-name').textContent = evt.character.name;
    document.getElementById('char-role').textContent = evt.character.role;
  } else {
    charRow.classList.add('hidden');
  }

  document.getElementById('event-title').textContent = evt.title;
  document.getElementById('event-text').textContent = evt.text;

  const container = document.getElementById('choices-container');
  container.innerHTML = '';

  evt.choices.forEach(ch => {
    const btn = document.createElement('button');
    btn.className = 'btn';
    const disabled = ch.minMoney && state.stats.money < ch.minMoney;
    btn.disabled = Boolean(disabled);
    btn.innerHTML = `${ch.text}${ch.hint ? `<span class="choice-hint">${ch.hint}</span>` : ''}`;
    btn.addEventListener('click', () => onChoose(ch));
    container.appendChild(btn);
  });
}

export function renderWeekend(onSelectAction) {
  document.getElementById('character-row').classList.add('hidden');
  document.getElementById('event-title').textContent = 'Выходной день';
  document.getElementById('event-text').textContent =
    `Осталось слотов сегодня: ${state.weekendSlotsLeft}. Выбери, на что потратить время — это повлияет на следующую рабочую неделю.`;

  const container = document.getElementById('choices-container');
  container.innerHTML = '';

  data.weekendActions.forEach(act => {
    if (act.requiresUni && (!state.uni.enrolled || state.uni.graduated)) return;
    if (act.requiresNotUni && (state.uni.enrolled || state.uni.graduated)) return;

    const btn = document.createElement('button');
    btn.className = 'btn';
    const disabled = act.minMoney && state.stats.money < act.minMoney;
    btn.disabled = Boolean(disabled);
    btn.innerHTML = `${act.title}<span class="choice-hint">${act.hint}</span>`;
    btn.addEventListener('click', () => onSelectAction(act));
    container.appendChild(btn);
  });
}

function renderProfile(job) {
  const labels = {
    health: '❤️ Здоровье',
    energy: '⚡ Энергия / Сон',
    mood: '🧠 Настроение',
    mom: '🏠 Отношения с мамой',
    colleagues: '🤝 Коллектив',
    reputation: '🏭 Репутация на заводе',
    skill: '🔧 Проф. навык',
    alcohol: '🍺 Тяга к алкоголю'
  };

  const fullStats = document.getElementById('full-stats');
  fullStats.innerHTML = Object.entries(labels).map(([k, label]) => `
    <div class="stat-row">
      <div class="stat-row-head"><span>${label}</span><span class="mono">${state.stats[k]}/100</span></div>
      <div class="bar"><div class="fill neutral" style="width:${state.stats[k]}%"></div></div>
    </div>
  `).join('');

  const nextJob = data.jobs.find(j => j.id === job.nextJobId);
  document.getElementById('career-info').innerHTML = `
    <p><strong>Должность:</strong> ${job.title}</p>
    <p><strong>Оклад:</strong> ${job.salary.toLocaleString('ru-RU')} ₽/мес (аванс 25-го, зарплата 10-го)</p>
    ${nextJob
      ? `<p class="muted">До повышения (${nextJob.title}): Навык ${job.reqSkill}, Репутация ${job.reqReputation}</p>`
      : `<p class="muted">Максимальная должность Этапа 1 достигнута.</p>`}
  `;

  const u = state.uni;
  document.getElementById('uni-info').innerHTML = u.graduated
    ? `<p>🎓 Диплом получен! Открыты перспективы ИТР.</p>`
    : u.enrolled
      ? `<p>Семестр: <strong>${u.semester} / ${data.config.university.totalSemesters}</strong></p>
         <p>Прогресс сессии: <strong>${u.studyProgress} / ${data.config.university.studyRequiredPerSemester}</strong></p>
         <p class="muted">Сессии проходят 20 января и 20 июня (оплата ${data.config.university.tuitionPerSemester.toLocaleString('ru-RU')} ₽).</p>`
      : `<p class="muted">Не обучаешься. Поступить можно в выходной день (нужно 35 000 ₽ на первый семестр).</p>`;
}

function renderHistory() {
  document.getElementById('history-log').innerHTML = state.history
    .map(line => `<div>• ${line}</div>`)
    .join('');
}

function renderGameOver() {
  const modal = document.getElementById('gameover-modal');
  if (!state.gameOver) {
    modal.classList.add('hidden');
    return;
  }
  modal.classList.remove('hidden');
  document.getElementById('go-title').textContent = state.gameOver.title;
  document.getElementById('go-desc').textContent = state.gameOver.desc;
  document.getElementById('go-summary').textContent =
    `Прожито дней: ${state.dayCount} | Денег: ${state.stats.money} ₽ | Навык: ${state.stats.skill}`;
}