const screens = [...document.querySelectorAll('.screen')];
const loadingBar = document.getElementById('loading-bar');
const menuMessage = document.getElementById('menu-message');
const canvas = document.getElementById('world');
const ctx = canvas.getContext('2d');
const hudCharacter = document.getElementById('hud-character');
const hudMoney = document.getElementById('hud-money');
const hudStars = document.getElementById('hud-stars');
const hudObjective = document.getElementById('hud-objective');
const gameMessage = document.getElementById('game-message');
const missionButtons = [...document.querySelectorAll('[data-mission]')];

function showScreen(id) {
  screens.forEach((screen) => screen.classList.toggle('hidden', screen.id !== id));
}

let loadingProgress = 0;
const loadingTimer = setInterval(() => {
  loadingProgress += 10;
  loadingBar.style.width = `${loadingProgress}%`;
  if (loadingProgress >= 100) {
    clearInterval(loadingTimer);
    setTimeout(() => showScreen('menu-screen'), 250);
  }
}, 120);

const bankPoint = { x: 460, y: 100 };
const exitPoint = { x: 80, y: 480 };
const bridgePoint = { x: 680, y: 390 };
const missions = {
  exploration: {
    title: 'Exploration',
    reward: 1000,
    stars: 1,
    target: { x: 850, y: 90 },
    objective: 'Atteins la tour Eiffel.'
  },
  braquage: {
    title: 'Braquage',
    reward: 5000,
    stars: 2,
    objective: 'Atteins la banque.'
  },
  poursuite: {
    title: 'Poursuite',
    reward: 2500,
    stars: 5,
    duration: 10,
    objective: 'Survis 10 secondes.'
  },
  cascade: {
    title: 'Cascade',
    reward: 1500,
    stars: 0,
    target: bridgePoint,
    objective: 'Va sur le pont et appuie sur Espace.'
  }
};

const state = {
  running: false,
  character: 'bruno',
  player: { x: 100, y: 100, r: 14 },
  keys: {},
  missionId: null,
  stage: 0,
  timer: 0,
  money: 0,
  police: { x: 0, y: 0, active: false },
  jumpTimer: 0,
  lastTime: 0,
  animationId: null
};

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function setMessage(text) {
  gameMessage.textContent = text;
}

function currentTarget() {
  if (!state.missionId) return null;
  if (state.missionId === 'braquage') return state.stage === 0 ? bankPoint : exitPoint;
  if (state.missionId === 'poursuite') return null;
  return missions[state.missionId].target;
}

function updateHud() {
  hudCharacter.textContent = state.character === 'bruno' ? 'Bruno' : 'Lena';
  hudMoney.textContent = `$${state.money.toLocaleString('fr-FR')}`;
  const mission = state.missionId ? missions[state.missionId] : null;
  hudStars.textContent = mission ? '★'.repeat(mission.stars) : '';
  let objective = mission ? mission.objective : 'Choisis une mission avec les boutons ou les touches 1 à 4.';
  if (state.missionId === 'braquage' && state.stage === 1) objective = 'Rejoins la zone verte de sortie en bas à gauche.';
  if (state.missionId === 'poursuite') objective = `Survis encore ${Math.ceil(state.timer)} secondes.`;
  if (state.jumpTimer > 0) objective = 'En l’air !';
  hudObjective.textContent = objective;
  missionButtons.forEach((button) => button.classList.toggle('active', button.dataset.mission === state.missionId));
}

function startMission(id) {
  if (!state.running || !missions[id]) return;
  state.missionId = id;
  state.stage = 0;
  state.timer = missions[id].duration || 0;
  state.jumpTimer = 0;
  state.police.active = id === 'poursuite';
  if (id === 'poursuite') {
    state.police.x = clamp(state.player.x - 120, 20, 940);
    state.police.y = state.player.y;
  }
  setMessage(`${missions[id].title} commencée !`);
  updateHud();
}

function completeMission() {
  if (!state.missionId) return;
  const mission = missions[state.missionId];
  state.money += mission.reward;
  setMessage(`${mission.title} terminée ! +$${mission.reward.toLocaleString('fr-FR')}`);
  state.missionId = null;
  state.stage = 0;
  state.police.active = false;
  updateHud();
}

function failMission() {
  const title = missions[state.missionId]?.title || 'Mission';
  state.missionId = null;
  state.stage = 0;
  state.police.active = false;
  state.player.x = 100;
  state.player.y = 100;
  setMessage(`${title} échouée. Réessaie !`);
  updateHud();
}

function triggerJump() {
  if (!state.running || state.jumpTimer > 0) return;
  if (state.missionId === 'cascade' && distance(state.player, bridgePoint) < 70) {
    state.jumpTimer = 1;
    setMessage('Saut depuis le pont !');
  } else if (state.missionId === 'cascade') {
    setMessage('Approche du pont avant de sauter.');
  }
}

function update(dt) {
  if (state.jumpTimer > 0) {
    state.jumpTimer -= dt;
    if (state.jumpTimer <= 0) {
      state.player.x = bridgePoint.x;
      state.player.y = 470;
      if (state.missionId === 'cascade') completeMission();
    }
    updateHud();
    return;
  }

  const oldX = state.player.x;
  const oldY = state.player.y;
  let dx = 0;
  let dy = 0;
  if (state.keys.KeyA || state.keys.ArrowLeft) dx -= 1;
  if (state.keys.KeyD || state.keys.ArrowRight) dx += 1;
  if (state.keys.KeyW || state.keys.ArrowUp) dy -= 1;
  if (state.keys.KeyS || state.keys.ArrowDown) dy += 1;
  if (dx || dy) {
    const length = Math.hypot(dx, dy);
    state.player.x = clamp(state.player.x + (dx / length) * 190 * dt, 20, 940);
    state.player.y = clamp(state.player.y + (dy / length) * 190 * dt, 20, 520);
    const inRiver = state.player.y > 350 && state.player.y < 460;
    const onBridge = state.player.x > 640 && state.player.x < 720;
    if (inRiver && !onBridge) {
      state.player.x = oldX;
      state.player.y = oldY;
    }
  }

  if (!state.missionId) return;

  if (state.missionId === 'exploration' && distance(state.player, missions.exploration.target) < 28) {
    completeMission();
  }

  if (state.missionId === 'braquage') {
    if (state.stage === 0 && distance(state.player, bankPoint) < 28) {
      state.stage = 1;
      setMessage('Banque atteinte ! Rejoins la zone de sortie.');
    } else if (state.stage === 1 && distance(state.player, exitPoint) < 28) {
      completeMission();
    }
  }

  if (state.missionId === 'poursuite') {
    state.timer -= dt;
    const angle = Math.atan2(state.player.y - state.police.y, state.player.x - state.police.x);
    state.police.x += Math.cos(angle) * 135 * dt;
    state.police.y += Math.sin(angle) * 135 * dt;
    if (distance(state.player, state.police) < 22) {
      failMission();
    } else if (state.timer <= 0) {
      completeMission();
    }
  }

  updateHud();
}

function drawTarget(target) {
  if (!target) return;
  ctx.save();
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(target.x, target.y, 24 + Math.sin(Date.now() / 180) * 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function draw() {
  ctx.fillStyle = '#cbd5b5';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 230, 960, 70);
  ctx.fillRect(280, 0, 70, 350);
  ctx.fillStyle = '#5aa9c9';
  ctx.fillRect(0, 350, 960, 110);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(640, 340, 80, 130);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 3;
  for (let y = 350; y < 470; y += 20) {
    ctx.beginPath();
    ctx.moveTo(640, y);
    ctx.lineTo(720, y);
    ctx.stroke();
  }

  const buildings = [
    { x: 40, y: 40, w: 180, h: 100, label: 'HOTEL' },
    { x: 400, y: 50, w: 120, h: 90, label: 'BANQUE' },
    { x: 600, y: 50, w: 180, h: 100, label: 'VILLE' },
    { x: 60, y: 250, w: 200, h: 60, label: 'RUE' }
  ];
  buildings.forEach((building) => {
    ctx.fillStyle = '#64748b';
    ctx.fillRect(building.x, building.y, building.w, building.h);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '16px sans-serif';
    ctx.fillText(building.label, building.x + 12, building.y + 28);
  });

  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(850, 35);
  ctx.lineTo(820, 145);
  ctx.moveTo(850, 35);
  ctx.lineTo(880, 145);
  ctx.moveTo(830, 110);
  ctx.lineTo(870, 110);
  ctx.stroke();

  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(exitPoint.x, exitPoint.y, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#052e16';
  ctx.font = '14px sans-serif';
  ctx.fillText('SORTIE', exitPoint.x - 24, exitPoint.y + 5);

  drawTarget(currentTarget());

  if (state.police.active) {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(state.police.x, state.police.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(state.police.x - 12, state.police.y - 4, 24, 8);
  }

  const jumpProgress = 1 - state.jumpTimer;
  const jumpHeight = state.jumpTimer > 0 ? Math.sin(jumpProgress * Math.PI) * 45 : 0;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.arc(state.player.x, state.player.y + 8, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = state.character === 'bruno' ? '#f97316' : '#a855f7';
  ctx.beginPath();
  ctx.arc(state.player.x, state.player.y - jumpHeight, state.player.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(state.character === 'bruno' ? 'B' : 'L', state.player.x - 5, state.player.y - jumpHeight + 5);
}

function loop(timestamp) {
  if (!state.running) return;
  const dt = Math.min((timestamp - state.lastTime) / 1000 || 0, 0.05);
  state.lastTime = timestamp;
  update(dt);
  draw();
  state.animationId = requestAnimationFrame(loop);
}

function startGame(character) {
  state.character = character;
  state.running = true;
  state.player = { x: 100, y: 100, r: 14 };
  state.keys = {};
  state.missionId = null;
  state.stage = 0;
  state.timer = 0;
  state.money = 0;
  state.police.active = false;
  state.jumpTimer = 0;
  showScreen('game-screen');
  setMessage('Choisis une mission avec les boutons ou les touches 1 à 4.');
  updateHud();
  cancelAnimationFrame(state.animationId);
  state.lastTime = performance.now();
  state.animationId = requestAnimationFrame(loop);
}

function exitGame() {
  state.running = false;
  cancelAnimationFrame(state.animationId);
  showScreen('menu-screen');
}

document.getElementById('free-mode').addEventListener('click', () => showScreen('character-screen'));
document.getElementById('multiplayer-mode').addEventListener('click', () => {
  menuMessage.textContent = 'Le multijoueur et les aéroports ne sont pas inclus dans cette démo.';
});
document.getElementById('back-menu').addEventListener('click', () => showScreen('menu-screen'));
document.getElementById('exit-game').addEventListener('click', exitGame);
document.querySelectorAll('[data-character]').forEach((button) => {
  button.addEventListener('click', () => startGame(button.dataset.character));
});
missionButtons.forEach((button) => {
  button.addEventListener('click', () => startMission(button.dataset.mission));
});
document.querySelectorAll('[data-touch-key]').forEach((button) => {
  const release = () => {
    state.keys[button.dataset.touchKey] = false;
  };
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    state.keys[button.dataset.touchKey] = true;
    if (button.dataset.touchKey === 'Space') triggerJump();
  });
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
});

window.addEventListener('keydown', (event) => {
  if (state.running && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
    event.preventDefault();
  }
  state.keys[event.code] = true;
  if (event.code === 'Space') triggerJump();
  if (event.code === 'Escape' && state.running) exitGame();
  const missionByKey = {
    Digit1: 'exploration',
    Digit2: 'braquage',
    Digit3: 'poursuite',
    Digit4: 'cascade'
  };
  if (missionByKey[event.code]) startMission(missionByKey[event.code]);
});

window.addEventListener('keyup', (event) => {
  state.keys[event.code] = false;
});
