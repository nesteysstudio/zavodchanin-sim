import { state, data } from './state.js';
import { getDateInfo } from './calendar.js';
import { getFactory, isNightShift, finishShift } from './loop.js';

export function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(screenId).classList.add('active');
}

export function renderFactories(onSelect) {
  const wrap = document.getElementById('factories-list');
  wrap.innerHTML = '';
  data.factories.forEach(f => {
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
      <button class="btn primary">Устроиться сюда</button>
    `;
    div.querySelector('button').addEventListener('click', () => onSelect(f));
    wrap.appendChild(div);
  });
}

export function renderGameScreen() {
  const info = getDateInfo(state.date);
  const f = getFactory();
  const night = isNightShift();

  document.getElementById('ui-date').textContent = info.formatted;
  const sEl = document.getElementById('ui-season');
  sEl.textContent = data.config.seasons[info.season].label;
  sEl.className = `badge season-${info.season}`;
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
  for (const id of state.statuses) {
    const st = data.statuses[id];
    if (!st) continue;
    const pill = document.createElement('span');
    pill.className = `status-pill ${st.type}`;
    pill.textContent = st.name;
    pill.title = st.desc;
    statusEl.appendChild(pill);
  }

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
    actDesc.textContent = 'Выбери стратегию у станка (или нажми «Промотать время» для работы в обычном темпе):';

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
      ? 'Сегодня выходной. Отдыхай, восстанавливай силы или промотай время к следующему дню.'
      : 'Нажми «Промотать время» внизу, чтобы перейти к следующему этапу дня.';
  }

  renderRelations();
  renderProfile();
}

export function showEventModal(evt, onDone) {
  const modal = document.getElementById('event-modal');
  const ch = data.characters[evt.charId];

  const img = document.getElementById('ev-img');
  if (ch?.portrait) {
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
    btn.className = 'btn primary';
    btn.textContent = c.text;
    btn.addEventListener('click', () => {
      modal.classList.add('hidden');
      if (onDone) onDone(c);
    });
    wrap.appendChild(btn);
  });

  modal.classList.remove('hidden');
}

function renderRelations() {
  const list = document.getElementById('relations-list');
  const metEntries = Object.entries(state.relations).filter(([, r]) => r.met);
  list.innerHTML = metEntries.map(([id, r]) => {
    const ch = data.characters[id];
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
}

function renderProfile() {
  const labels = {
    health: '❤️ Здоровье',
    energy: '⚡ Энергия',
    mood: '🧠 Настроение',
    reputation: '🏭 Репутация',
    skill: '🔧 Навык',
    alcohol: '🍺 Тяга к алкоголю'
  };
  document.getElementById('full-stats').innerHTML = Object.entries(labels).map(([k, l]) => `
    <div class="stat-row">
      <div class="stat-row-head"><span>${l}</span><span class="mono">${state.stats[k]}/100</span></div>
      <div class="bar"><div class="fill neutral" style="width:${state.stats[k]}%"></div></div>
    </div>
  `).join('');

  document.getElementById('history-log').innerHTML = state.history.map(h => `<div>• ${h}</div>`).join('');
}

export function renderGameOver() {
  const m = document.getElementById('gameover-modal');
  m.classList.remove('hidden');
  document.getElementById('go-title').textContent = state.gameOver.title;
  document.getElementById('go-desc').textContent = state.gameOver.desc;
  document.getElementById('go-summary').textContent = `Прожито дней: ${state.dayCount} · Денег: ${state.stats.money} ₽`;
} 