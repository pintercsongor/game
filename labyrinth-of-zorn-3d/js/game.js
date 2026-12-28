import * as THREE from 'three';
import {
  COLS,
  ROWS,
  TILE,
  WARP_ROW,
  BOARD_W,
  BOARD_D,
  DIRS,
  DIR_KEYS,
  MAZE_DEFS,
  cellToWorld,
  worldToCell,
  hasWall,
  getNextCell,
} from './mazes.js';
import { sound } from './audio.js';
import { buildMazeGroup, createPlayerMesh, createEnemyMesh, setMeshOpacity } from './models.js';

// ── DOM References ─────────────────────────────────────────────────────────────
const canvasContainer = document.getElementById('canvas-container');
const popupLayer = document.getElementById('popup-layer');
const hudEl = document.getElementById('hud');
const radarBar = document.getElementById('radar-bar');
const radarCanvas = document.getElementById('radar-canvas');
const radarCtx = radarCanvas.getContext('2d');

const scoreP1El = document.getElementById('score-p1');
const scoreP2El = document.getElementById('score-p2');
const livesP1El = document.getElementById('lives-p1');
const livesP2El = document.getElementById('lives-p2');
const hudP2El = document.getElementById('hud-p2');
const dungeonLabelEl = document.getElementById('dungeon-label');
const highScoreEl = document.getElementById('high-score');
const titleHighScoreEl = document.getElementById('title-high-score');
const enemiesLeftEl = document.getElementById('enemies-left');
const levelNameEl = document.getElementById('level-name');
const doubleBadgeEl = document.getElementById('double-badge');
const bossBadgeEl = document.getElementById('boss-badge');

const bannerEl = document.getElementById('banner');
const bannerTitleEl = document.getElementById('banner-title');
const bannerSubEl = document.getElementById('banner-sub');

const titleScreen = document.getElementById('title-screen');
const pauseScreen = document.getElementById('pause-screen');
const gameoverScreen = document.getElementById('gameover-screen');
const goScoreP1 = document.getElementById('go-score-p1');
const goScoreP2 = document.getElementById('go-score-p2');
const goStatP2 = document.getElementById('go-stat-p2');
const goHigh = document.getElementById('go-high');
const goExtra = document.getElementById('go-extra');
const gameoverEyebrow = document.getElementById('gameover-eyebrow');

const btnCamera = document.getElementById('btn-camera');
const btnMute = document.getElementById('btn-mute');
const btnPause = document.getElementById('btn-pause');
const touchControls = document.getElementById('touch-controls');
const fpsCrosshair = document.getElementById('fps-crosshair');

// ── Constants ──────────────────────────────────────────────────────────────────
const HIGH_SCORE_KEY = 'wizard_of_wor_3d_highscore';
const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
const TURN_LEFT_DIR = { up: 'left', left: 'down', down: 'right', right: 'up' };
const TURN_RIGHT_DIR = { up: 'right', right: 'down', down: 'left', left: 'up' };
const CAM_MODES = ['arcade', 'follow', 'fps'];
const CAM_LABELS = { arcade: '🎥 3D', follow: '🎥 Köv.', fps: '👁 Belső' };

const ENEMY_SCORES = {
  burwor: 100,
  garwor: 200,
  thorwor: 500,
  worluk: 1000,
  wizard: 2500,
};

const ENEMY_COLORS = {
  burwor: '#3b9cff',
  garwor: '#ffd93d',
  thorwor: '#ff3e55',
  worluk: '#7bff5e',
  wizard: '#c55bff',
};

// ── Three.js Scene Setup ───────────────────────────────────────────────────────
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x040712);
scene.fog = new THREE.FogExp2(0x040712, 0.018);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 140);
camera.position.set(0, 18, 17);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
canvasContainer.appendChild(renderer.domElement);

// First-person laser blaster attached to the camera (visible only in 'fps' mode)
const fpsGunGroup = new THREE.Group();
{
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffd93d, emissive: 0xff9900, emissiveIntensity: 0.25, roughness: 0.3, metalness: 0.65 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x162238, roughness: 0.4, metalness: 0.7 });
  const tipMat = new THREE.MeshBasicMaterial({ color: 0x2cf2ff });
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.65), darkMat);
  barrel.position.set(0, 0, -0.35);
  const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.36), bodyMat);
  shroud.position.set(0, 0.03, -0.2);
  const tip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), tipMat);
  tip.position.set(0, 0.01, -0.68);
  fpsGunGroup.add(barrel, shroud, tip);
  fpsGunGroup.position.set(0.32, -0.26, -0.46);
  fpsGunGroup.visible = false;
  camera.add(fpsGunGroup);
  scene.add(camera);
}
let fpsRecoil = 0;
let fpsYawCurrent = Math.PI / 2;
let fpsTurnLatch = { left: false, right: false };

// Lighting
const hemiLight = new THREE.HemisphereLight(0x88baff, 0x0b1024, 0.78);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xdff0ff, 1.15);
dirLight.position.set(10, 22, 12);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 1024;
dirLight.shadow.mapSize.height = 1024;
dirLight.shadow.camera.near = 4;
dirLight.shadow.camera.far = 55;
const sc = 15;
dirLight.shadow.camera.left = -sc;
dirLight.shadow.camera.right = sc;
dirLight.shadow.camera.top = sc;
dirLight.shadow.camera.bottom = -sc;
scene.add(dirLight);

const rimLight = new THREE.PointLight(0xb84dff, 2.2, 34);
rimLight.position.set(-13, 6, -9);
scene.add(rimLight);

const rimLight2 = new THREE.PointLight(0x2cf2ff, 2.0, 34);
rimLight2.position.set(13, 6, 9);
scene.add(rimLight2);

// Cosmic Starfield backdrop
function createStarfield() {
  const count = 420;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 90;
    pos[i * 3 + 1] = -6 + (Math.random() - 0.2) * 32;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 75;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: 0x99ccff, size: 0.22, transparent: true, opacity: 0.65 });
  return new THREE.Points(geo, mat);
}
const starfield = createStarfield();
scene.add(starfield);

// ── Game State ─────────────────────────────────────────────────────────────────
let state = 'title'; // 'title' | 'intro' | 'playing' | 'paused' | 'clearing' | 'gameover'
let numPlayers = 1;
let cameraMode = 'arcade'; // 'arcade' | 'follow'
let dungeon = 1;
let mazeIndex = 0;
let mazeData = null;
let mazeTheme = MAZE_DEFS[0];
let mazeGroup = null;
let highScore = Number(localStorage.getItem(HIGH_SCORE_KEY) || 0);

let doubleScoreNext = false;
let doubleScoreActive = false;
let stagePhase = 'wave'; // 'wave' | 'worluk' | 'wizard'
let phaseTimer = 0;
let bannerTimer = 0;
let shakeIntensity = 0;
let globalTime = 0;

let players = [];
let enemies = [];
let bullets = [];
let particles = [];
let pendingSpawns = [];

const entityGroup = new THREE.Group();
const fxGroup = new THREE.Group();
scene.add(entityGroup);
scene.add(fxGroup);

// Shared geometries
const particleGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
const bulletGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.62, 8);
bulletGeo.rotateX(Math.PI / 2);

// ── Input Handling ─────────────────────────────────────────────────────────────
const keys = new Set();
const touchDirs = { up: false, down: false, left: false, right: false };
let touchFire = false;

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
    e.preventDefault();
  }
  keys.add(code);

  if (code === 'KeyC') toggleCameraMode();
  if (code === 'KeyM') toggleMute();
  if (code === 'KeyP' || code === 'Escape') {
    if (state === 'playing' || state === 'intro') setPaused(true);
    else if (state === 'paused') setPaused(false);
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

// Touch controls wiring
const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
if (isTouch) {
  touchControls.classList.remove('hidden');
}

document.querySelectorAll('.t-btn').forEach((btn) => {
  const dir = btn.dataset.dir;
  const on = (ev) => { ev.preventDefault(); touchDirs[dir] = true; };
  const off = (ev) => { ev.preventDefault(); touchDirs[dir] = false; };
  btn.addEventListener('touchstart', on, { passive: false });
  btn.addEventListener('touchend', off, { passive: false });
  btn.addEventListener('touchcancel', off, { passive: false });
  btn.addEventListener('mousedown', on);
  btn.addEventListener('mouseup', off);
  btn.addEventListener('mouseleave', off);
});

const touchFireBtn = document.getElementById('touch-fire');
if (touchFireBtn) {
  const on = (ev) => { ev.preventDefault(); touchFire = true; };
  const off = (ev) => { ev.preventDefault(); touchFire = false; };
  touchFireBtn.addEventListener('touchstart', on, { passive: false });
  touchFireBtn.addEventListener('touchend', off, { passive: false });
  touchFireBtn.addEventListener('touchcancel', off, { passive: false });
  touchFireBtn.addEventListener('mousedown', on);
  touchFireBtn.addEventListener('mouseup', off);
}

// ── UI Helpers ─────────────────────────────────────────────────────────────────
function fmtScore(n) {
  return String(Math.max(0, Math.floor(n))).padStart(5, '0');
}

function updateHighScore(score) {
  if (score > highScore) {
    highScore = score;
    localStorage.setItem(HIGH_SCORE_KEY, String(highScore));
  }
  highScoreEl.textContent = fmtScore(highScore);
  titleHighScoreEl.textContent = fmtScore(highScore);
}

function updateHUD() {
  const p1 = players[0];
  const p2 = players[1];

  scoreP1El.textContent = fmtScore(p1 ? p1.score : 0);
  renderLives(livesP1El, p1 ? p1.lives : 0, false);

  if (numPlayers === 2 && p2) {
    hudP2El.classList.remove('hidden');
    scoreP2El.textContent = fmtScore(p2.score);
    renderLives(livesP2El, p2.lives, true);
  } else {
    hudP2El.classList.add('hidden');
  }

  dungeonLabelEl.textContent = `${dungeon}. LABIRINTUS`;
  levelNameEl.textContent = mazeTheme.name;
  enemiesLeftEl.textContent = String(enemies.length + pendingSpawns.length);

  doubleBadgeEl.classList.toggle('hidden', !doubleScoreActive);
  if (stagePhase === 'worluk') {
    bossBadgeEl.textContent = 'WORLUK';
    bossBadgeEl.classList.remove('hidden');
  } else if (stagePhase === 'wizard') {
    bossBadgeEl.textContent = 'WIZARD';
    bossBadgeEl.classList.remove('hidden');
  } else {
    bossBadgeEl.classList.add('hidden');
  }
}

function renderLives(el, lives, isP2) {
  el.innerHTML = '';
  for (let i = 0; i < Math.max(0, lives); i++) {
    const pip = document.createElement('span');
    pip.className = isP2 ? 'life-pip p2' : 'life-pip';
    el.appendChild(pip);
  }
}

function showBanner(title, sub = '', duration = 1.8) {
  bannerTitleEl.textContent = title;
  bannerSubEl.textContent = sub;
  bannerEl.classList.remove('hidden');
  bannerTimer = duration;
}

function spawnPopup(worldPos, text, cls = '') {
  const v = worldPos.clone();
  v.y += 1.4;
  v.project(camera);
  if (v.z > 1) return;
  const x = (v.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
  const div = document.createElement('div');
  div.className = `score-popup ${cls}`;
  div.textContent = text;
  div.style.left = `${x}px`;
  div.style.top = `${y}px`;
  popupLayer.appendChild(div);
  setTimeout(() => div.remove(), 980);
}

// ── Effects (Particles) ────────────────────────────────────────────────────────
function spawnBurst(x, y, z, color, count = 14, speed = 5.5) {
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
    const mesh = new THREE.Mesh(particleGeo, mat);
    mesh.position.set(x, y, z);
    const angle = Math.random() * Math.PI * 2;
    const spd = (0.4 + Math.random() * 0.9) * speed;
    fxGroup.add(mesh);
    particles.push({
      mesh,
      vx: Math.cos(angle) * spd,
      vy: 1.8 + Math.random() * 3.8,
      vz: Math.sin(angle) * spd,
      life: 0.35 + Math.random() * 0.35,
      maxLife: 0.7,
    });
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      fxGroup.remove(p.mesh);
      p.mesh.material.dispose();
      particles.splice(i, 1);
      continue;
    }
    p.vy -= 12 * dt;
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y = Math.max(0.08, p.mesh.position.y + p.vy * dt);
    p.mesh.position.z += p.vz * dt;
    p.mesh.rotation.x += 6 * dt;
    p.mesh.rotation.y += 5 * dt;
    const t = Math.max(0, p.life / p.maxLife);
    p.mesh.scale.setScalar(0.5 + t * 0.8);
    p.mesh.material.opacity = t;
  }
}

// ── Maze & Entity Management ───────────────────────────────────────────────────
function clearEntities() {
  while (entityGroup.children.length > 0) entityGroup.remove(entityGroup.children[0]);
  while (fxGroup.children.length > 0) fxGroup.remove(fxGroup.children[0]);
  enemies = [];
  bullets = [];
  particles = [];
  pendingSpawns = [];
}

function loadMaze(index) {
  if (mazeGroup) {
    scene.remove(mazeGroup);
    mazeGroup = null;
  }
  mazeIndex = index % MAZE_DEFS.length;
  mazeTheme = MAZE_DEFS[mazeIndex];
  mazeData = mazeTheme.build();
  mazeGroup = buildMazeGroup(mazeData, mazeTheme);
  scene.add(mazeGroup);
}

function createPlayer(index) {
  const spawnCol = index === 0 ? 0 : COLS - 1;
  const spawnRow = ROWS - 1;
  const pos = cellToWorld(spawnCol, spawnRow);
  const mesh = createPlayerMesh(index);
  mesh.position.set(pos.x, 0, pos.z);
  entityGroup.add(mesh);

  return {
    index,
    mesh,
    score: 0,
    lives: 3,
    alive: true,
    respawnTimer: 0,
    invulnTimer: 2.2,
    x: pos.x,
    z: pos.z,
    col: spawnCol,
    row: spawnRow,
    dir: index === 0 ? 'right' : 'left',
    facing: index === 0 ? 'right' : 'left',
    turnHoldTimer: 0,
    turnPendingDir: null,
    speed: 4.5,
    fireCooldown: 0,
    animPhase: 0,
  };
}

function resetPlayerPos(p) {
  const spawnCol = p.index === 0 ? 0 : COLS - 1;
  const spawnRow = ROWS - 1;
  const pos = cellToWorld(spawnCol, spawnRow);
  p.x = pos.x;
  p.z = pos.z;
  p.col = spawnCol;
  p.row = spawnRow;
  p.dir = p.index === 0 ? 'right' : 'left';
  p.facing = p.dir;
  p.turnHoldTimer = 0;
  p.turnPendingDir = null;
  p.invulnTimer = 2.4;
  p.alive = true;
  p.mesh.visible = true;
  p.mesh.position.set(pos.x, 0, pos.z);
  p.mesh.rotation.y = DIRS[p.facing].angle;
  spawnBurst(pos.x, 0.7, pos.z, p.index === 0 ? 0xffd93d : 0x2cf2ff, 12, 4.0);
}

function pickEnemySpawnCell() {
  // Spawn away from players, mostly in top / middle rows
  for (let tries = 0; tries < 40; tries++) {
    const col = Math.floor(Math.random() * COLS);
    const row = Math.floor(Math.random() * (ROWS - 2)); // rows 0..4
    const occupied = enemies.some((e) => Math.abs(e.col - col) + Math.abs(e.row - row) < 2);
    const nearPlayer = players.some(
      (p) => p.alive && Math.abs(p.col - col) + Math.abs(p.row - row) < 3
    );
    if (!occupied && !nearPlayer) return { col, row };
  }
  return { col: Math.floor(COLS / 2), row: 0 };
}

function spawnEnemy(type, col = null, row = null) {
  const cell = col !== null && row !== null ? { col, row } : pickEnemySpawnCell();
  const pos = cellToWorld(cell.col, cell.row);
  const mesh = createEnemyMesh(type);
  mesh.position.set(pos.x, 0, pos.z);
  entityGroup.add(mesh);

  const speedScale = 1 + Math.min(0.65, (dungeon - 1) * 0.08);
  let speed = 2.0 * speedScale;
  if (type === 'garwor') speed = 2.55 * speedScale;
  if (type === 'thorwor') speed = 3.05 * speedScale;
  if (type === 'worluk') speed = 4.25 * speedScale;
  if (type === 'wizard') speed = 2.9 * speedScale;

  const canCloak = type === 'garwor' || type === 'thorwor';
  const canShoot = type === 'thorwor' || type === 'wizard';

  const e = {
    type,
    mesh,
    col: cell.col,
    row: cell.row,
    targetCol: cell.col,
    targetRow: cell.row,
    moving: false,
    moveProgress: 0,
    dir: DIR_KEYS[Math.floor(Math.random() * DIR_KEYS.length)],
    speed,
    canCloak,
    canShoot,
    cloaked: false,
    cloakTimer: canCloak ? 2.5 + Math.random() * 3.5 : 999,
    revealFlash: 0,
    shootTimer: canShoot ? 1.4 + Math.random() * 2.2 : 999,
    teleportTimer: type === 'wizard' ? 3.2 : 999,
    escapeTimer: type === 'worluk' ? 16 : 999,
    hp: 1,
    animPhase: Math.random() * 10,
  };
  enemies.push(e);
  spawnBurst(pos.x, 0.7, pos.z, parseInt(ENEMY_COLORS[type].slice(1), 16), 10, 3.8);
  return e;
}

function buildWaveQueue(d) {
  const q = [];
  const burwors = Math.max(2, 6 - Math.floor((d - 1) * 0.6));
  const garwors = d >= 1 ? Math.min(5, Math.floor(d * 0.9) + (d > 1 ? 1 : 0)) : 0;
  const thorwors = d >= 2 ? Math.min(4, Math.floor((d - 1) * 0.7) + 1) : 0;

  for (let i = 0; i < burwors; i++) q.push('burwor');
  for (let i = 0; i < garwors; i++) q.push('garwor');
  for (let i = 0; i < thorwors; i++) q.push('thorwor');
  return q;
}

function startDungeon(num) {
  dungeon = num;
  stagePhase = 'wave';
  doubleScoreActive = doubleScoreNext;
  doubleScoreNext = false;

  // Remove old enemies & bullets, keep player scores/lives
  enemies.forEach((e) => entityGroup.remove(e.mesh));
  enemies = [];
  bullets.forEach((b) => fxGroup.remove(b.mesh));
  bullets = [];
  pendingSpawns = [];

  loadMaze(dungeon - 1);

  if (players.length === 0) {
    for (let i = 0; i < numPlayers; i++) {
      players.push(createPlayer(i));
    }
  } else {
    players.forEach((p) => {
      if (!entityGroup.children.includes(p.mesh)) entityGroup.add(p.mesh);
      if (p.lives > 0) resetPlayerPos(p);
    });
  }

  const wave = buildWaveQueue(dungeon);
  // Spawn up to 5 immediately, stagger the rest
  const initialCount = Math.min(5, wave.length);
  for (let i = 0; i < initialCount; i++) {
    spawnEnemy(wave.shift());
  }
  pendingSpawns = wave;

  state = 'intro';
  phaseTimer = 1.65;
  showBanner(
    `${dungeon}. LABIRINTUS`,
    doubleScoreActive ? `${mazeTheme.name} • 2× DUPLA PONT!` : mazeTheme.name,
    1.6
  );
  sound.dungeonStart();
  updateHUD();
}

function startNewGame(playerCount) {
  sound.unlock();
  numPlayers = playerCount;
  clearEntities();
  players = [];
  doubleScoreNext = false;
  doubleScoreActive = false;

  titleScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  gameoverScreen.classList.add('hidden');
  hudEl.classList.remove('hidden');
  radarBar.classList.remove('hidden');

  startDungeon(1);
}

function returnToMenu() {
  state = 'title';
  clearEntities();
  players = [];
  loadMaze(0);
  titleScreen.classList.remove('hidden');
  pauseScreen.classList.add('hidden');
  gameoverScreen.classList.add('hidden');
  hudEl.classList.add('hidden');
  radarBar.classList.add('hidden');
  bannerEl.classList.add('hidden');
}

function setPaused(paused) {
  if (paused) {
    state = 'paused';
    pauseScreen.classList.remove('hidden');
  } else {
    state = 'playing';
    pauseScreen.classList.add('hidden');
  }
}

function triggerGameOver() {
  state = 'gameover';
  const p1Score = players[0] ? players[0].score : 0;
  const p2Score = players[1] ? players[1].score : 0;
  const best = Math.max(p1Score, p2Score);
  updateHighScore(best);

  goScoreP1.textContent = fmtScore(p1Score);
  if (numPlayers === 2) {
    goStatP2.classList.remove('hidden');
    goScoreP2.textContent = fmtScore(p2Score);
    gameoverEyebrow.textContent =
      p1Score === p2Score
        ? 'DÖNTETLEN!'
        : p1Score > p2Score
        ? '1. JÁTÉKOS NYERT!'
        : '2. JÁTÉKOS NYERT!';
  } else {
    goStatP2.classList.add('hidden');
    gameoverEyebrow.textContent = best >= highScore && best > 0 ? 'ÚJ REKORD!' : 'A LABIRINTUS GYŐZÖTT';
  }
  goHigh.textContent = fmtScore(highScore);
  goExtra.textContent = `Elért szint: ${dungeon}. labirintus (${mazeTheme.name})`;

  gameoverScreen.classList.remove('hidden');
  bannerEl.classList.add('hidden');
}

// ── Shooting ───────────────────────────────────────────────────────────────────
function fireBullet(owner, x, z, dir, isPlayer, playerIndex = -1, color = 0xffe855) {
  const mesh = new THREE.Mesh(
    bulletGeo,
    new THREE.MeshBasicMaterial({ color })
  );
  mesh.position.set(x, 0.62, z);
  mesh.rotation.y = DIRS[dir].angle;
  fxGroup.add(mesh);

  const d = DIRS[dir];
  const speed = isPlayer ? 15.5 : 8.8;
  bullets.push({
    owner,
    playerIndex,
    isPlayer,
    mesh,
    x,
    z,
    vx: d.dc * speed,
    vz: d.dr * speed,
    dir,
    color,
    life: 2.2,
  });

  sound.laser(!isPlayer);
}

function bulletHitsWall(x, z, dir) {
  const halfW = BOARD_W / 2;
  const halfD = BOARD_D / 2;
  // Convert to continuous grid cell
  const col = Math.floor((x + halfW) / TILE);
  const row = Math.floor((z + halfD) / TILE);

  // Allow exiting warp row bounds to despawn cleanly
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) {
    return true;
  }

  const cellCenter = cellToWorld(col, row);
  const margin = 0.72;
  if (dir === 'left' && x < cellCenter.x - margin && mazeData.v[row][col]) return true;
  if (dir === 'right' && x > cellCenter.x + margin && mazeData.v[row][col + 1]) return true;
  if (dir === 'up' && z < cellCenter.z - margin && mazeData.h[row][col]) return true;
  if (dir === 'down' && z > cellCenter.z + margin && mazeData.h[row + 1][col]) return true;
  return false;
}

// ── Player Input & Movement ────────────────────────────────────────────────────
function getDesiredDir(pIndex) {
  if (pIndex === 0) {
    if (touchDirs.up || keys.has('KeyW') || keys.has('ArrowUp')) return 'up';
    if (touchDirs.down || keys.has('KeyS') || keys.has('ArrowDown')) return 'down';
    if (touchDirs.left || keys.has('KeyA') || keys.has('ArrowLeft')) return 'left';
    if (touchDirs.right || keys.has('KeyD') || keys.has('ArrowRight')) return 'right';
  } else {
    if (keys.has('KeyI')) return 'up';
    if (keys.has('KeyK')) return 'down';
    if (keys.has('KeyJ')) return 'left';
    if (keys.has('KeyL')) return 'right';
  }
  return null;
}

function isFirePressed(pIndex) {
  if (pIndex === 0) {
    return touchFire || keys.has('Space');
  }
  return keys.has('Enter') || keys.has('ShiftRight');
}

// Smooth continuous wall collision for free movement
const TURN_GRACE_SEC = 0.14; // quick tap turns in place without walking
const PLAYER_WALL_MARGIN = 0.48;

function movePlayerContinuous(p, dir, dt) {
  const d = DIRS[dir];
  const halfW = BOARD_W / 2;
  const halfD = BOARD_D / 2;
  const cell = worldToCell(p.x, p.z);
  const center = cellToWorld(cell.col, cell.row);

  let nx = p.x + d.dc * p.speed * dt;
  let nz = p.z + d.dr * p.speed * dt;

  // Gentle corridor centering (lane assist) so players never snag on thin walls
  const alignSpeed = p.speed * 1.15 * dt;
  if (dir === 'left' || dir === 'right') {
    const dz = center.z - p.z;
    if (Math.abs(dz) > 0.01) nz += Math.sign(dz) * Math.min(Math.abs(dz), alignSpeed);
  } else {
    const dx = center.x - p.x;
    if (Math.abs(dx) > 0.01) nx += Math.sign(dx) * Math.min(Math.abs(dx), alignSpeed);
  }

  // Clamp against thin horizontal/vertical walls of the current cell
  const wallLimit = TILE / 2 - PLAYER_WALL_MARGIN;

  if (dir === 'left') {
    if (cell.row === WARP_ROW && cell.col === 0) {
      // Side warp portal exit!
      if (nx < -halfW - 0.15) {
        const dest = cellToWorld(COLS - 1, WARP_ROW);
        spawnBurst(p.x, 0.7, p.z, 0xb84dff, 10, 4.0);
        spawnBurst(dest.x, 0.7, dest.z, 0xb84dff, 10, 4.0);
        nx = halfW - 0.25;
        nz = dest.z;
        sound.warp();
      }
    } else if (mazeData.v[cell.row][cell.col]) {
      nx = Math.max(nx, center.x - wallLimit);
    }
  } else if (dir === 'right') {
    if (cell.row === WARP_ROW && cell.col === COLS - 1) {
      if (nx > halfW + 0.15) {
        const dest = cellToWorld(0, WARP_ROW);
        spawnBurst(p.x, 0.7, p.z, 0xb84dff, 10, 4.0);
        spawnBurst(dest.x, 0.7, dest.z, 0xb84dff, 10, 4.0);
        nx = -halfW + 0.25;
        nz = dest.z;
        sound.warp();
      }
    } else if (mazeData.v[cell.row][cell.col + 1]) {
      nx = Math.min(nx, center.x + wallLimit);
    }
  } else if (dir === 'up') {
    if (mazeData.h[cell.row][cell.col]) {
      nz = Math.max(nz, center.z - wallLimit);
    }
  } else if (dir === 'down') {
    if (mazeData.h[cell.row + 1][cell.col]) {
      nz = Math.min(nz, center.z + wallLimit);
    }
  }

  // Also prevent drifting into perpendicular side walls of the current cell
  if (mazeData.h[cell.row][cell.col]) nz = Math.max(nz, center.z - wallLimit);
  if (mazeData.h[cell.row + 1][cell.col]) nz = Math.min(nz, center.z + wallLimit);
  if (!(cell.row === WARP_ROW && cell.col === 0) && mazeData.v[cell.row][cell.col]) {
    nx = Math.max(nx, center.x - wallLimit);
  }
  if (!(cell.row === WARP_ROW && cell.col === COLS - 1) && mazeData.v[cell.row][cell.col + 1]) {
    nx = Math.min(nx, center.x + wallLimit);
  }

  // Outer vertical safety clamp (except warp row)
  if (cell.row !== WARP_ROW) {
    nx = Math.max(-halfW + PLAYER_WALL_MARGIN, Math.min(halfW - PLAYER_WALL_MARGIN, nx));
  }
  nz = Math.max(-halfD + PLAYER_WALL_MARGIN, Math.min(halfD - PLAYER_WALL_MARGIN, nz));

  const movedDist = Math.hypot(nx - p.x, nz - p.z);
  p.x = nx;
  p.z = nz;

  const updated = worldToCell(p.x, p.z);
  p.col = updated.col;
  p.row = updated.row;
  return movedDist > 0.002;
}

function updatePlayers(dt) {
  players.forEach((p) => {
    if (!p.alive) {
      if (p.lives > 0) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          resetPlayerPos(p);
        }
      }
      return;
    }

    if (p.invulnTimer > 0) {
      p.invulnTimer -= dt;
      p.mesh.userData.shield.visible = true;
      p.mesh.userData.shield.rotation.z += 5 * dt;
      p.mesh.visible = cameraMode === 'fps' && p.index === 0 ? false : Math.sin(globalTime * 22) > -0.35;
    } else {
      p.mesh.userData.shield.visible = false;
      p.mesh.visible = !(cameraMode === 'fps' && p.index === 0);
    }

    if (p.fireCooldown > 0) p.fireCooldown -= dt;

    let isWalking = false;

    if (cameraMode === 'fps' && p.index === 0) {
      // Intuitive First-Person controls: A/← turns left 90°, D/→ turns right 90°, W/↑ walks forward, S/↓ steps back
      const turnL = touchDirs.left || keys.has('KeyA') || keys.has('ArrowLeft');
      const turnR = touchDirs.right || keys.has('KeyD') || keys.has('ArrowRight');
      const fwd = touchDirs.up || keys.has('KeyW') || keys.has('ArrowUp');
      const back = touchDirs.down || keys.has('KeyS') || keys.has('ArrowDown');

      if (turnL && !fpsTurnLatch.left) {
        p.facing = TURN_LEFT_DIR[p.facing];
        p.dir = p.facing;
      }
      if (turnR && !fpsTurnLatch.right) {
        p.facing = TURN_RIGHT_DIR[p.facing];
        p.dir = p.facing;
      }
      fpsTurnLatch.left = turnL;
      fpsTurnLatch.right = turnR;

      if (fwd) {
        isWalking = movePlayerContinuous(p, p.facing, dt);
      } else if (back) {
        isWalking = movePlayerContinuous(p, OPPOSITE[p.facing], dt);
      }
    } else {
      const want = getDesiredDir(p.index);

      if (!want) {
        // Released all direction keys: stop immediately right here!
        p.turnPendingDir = null;
        p.turnHoldTimer = 0;
      } else if (want !== p.facing) {
        // Pressing a new direction: immediately pivot in place!
        // Only start walking after holding longer than TURN_GRACE_SEC (quick tap = turn only)
        p.facing = want;
        p.dir = want;
        p.turnPendingDir = want;
        p.turnHoldTimer = TURN_GRACE_SEC;
      } else {
        // Holding the direction we're already facing
        if (p.turnHoldTimer > 0) {
          p.turnHoldTimer -= dt;
        } else {
          p.turnPendingDir = null;
          isWalking = movePlayerContinuous(p, want, dt);
        }
      }
    }

    p.mesh.position.x = p.x;
    p.mesh.position.z = p.z;
    p.mesh.rotation.y = DIRS[p.facing].angle;

    if (isWalking) {
      p.animPhase += dt * 15;
      p.mesh.userData.legL.rotation.x = Math.sin(p.animPhase) * 0.5;
      p.mesh.userData.legR.rotation.x = -Math.sin(p.animPhase) * 0.5;
    } else {
      p.mesh.userData.legL.rotation.x = 0;
      p.mesh.userData.legR.rotation.x = 0;
    }

    // Shooting (1 active bullet per player, classic arcade rule)
    const activeOwned = bullets.some((b) => b.isPlayer && b.playerIndex === p.index);
    if (isFirePressed(p.index) && p.fireCooldown <= 0 && !activeOwned) {
      const d = DIRS[p.facing];
      const bx = p.x + d.dc * 0.62;
      const bz = p.z + d.dr * 0.62;
      const col = p.index === 0 ? 0xffe855 : 0x4df4ff;
      fireBullet(p, bx, bz, p.facing, true, p.index, col);
      p.fireCooldown = 0.2;
      shakeIntensity = Math.max(shakeIntensity, 0.08);
      if (cameraMode === 'fps' && p.index === 0) fpsRecoil = 1.0;
    }
  });
}

function handleWarp(entity, destCol, destRow, dir) {
  const dest = cellToWorld(destCol, destRow);
  spawnBurst(entity.mesh.position.x, 0.7, entity.mesh.position.z, 0xb84dff, 10, 4.0);
  spawnBurst(dest.x, 0.7, dest.z, 0xb84dff, 10, 4.0);
  entity.col = destCol;
  entity.row = destRow;
  entity.targetCol = destCol;
  entity.targetRow = destRow;
  entity.moving = false;
  entity.moveProgress = 0;
  entity.mesh.position.set(dest.x, 0, dest.z);
  sound.warp();
}

// ── Enemy AI ───────────────────────────────────────────────────────────────────
function chooseEnemyDir(e) {
  const valid = DIR_KEYS.filter((d) => !hasWall(mazeData, e.col, e.row, d));
  if (valid.length === 0) return e.dir;
  const nonReverse = valid.filter((d) => d !== OPPOSITE[e.dir]);
  const pool = nonReverse.length > 0 ? nonReverse : valid;

  // Worluk tries to escape toward the warp tunnels on row 3!
  if (e.type === 'worluk') {
    if (e.escapeTimer < 11 && e.row === WARP_ROW) {
      if (e.col <= 1) return 'left';
      if (e.col >= COLS - 2) return 'right';
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // Bias toward nearest living player
  const alivePlayers = players.filter((p) => p.alive);
  if (alivePlayers.length > 0 && Math.random() < (e.type === 'burwor' ? 0.35 : 0.62)) {
    const target = alivePlayers[0];
    let bestDir = pool[0];
    let bestDist = Infinity;
    for (const d of pool) {
      const nc = e.col + DIRS[d].dc;
      const nr = e.row + DIRS[d].dr;
      const dist = Math.abs(nc - target.col) + Math.abs(nr - target.row);
      if (dist < bestDist) {
        bestDist = dist;
        bestDir = d;
      }
    }
    return bestDir;
  }

  return pool[Math.floor(Math.random() * pool.length)];
}

function updateEnemies(dt) {
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    e.animPhase += dt * 7;

    // Cloak logic for Garwor & Thorwor
    if (e.canCloak) {
      e.cloakTimer -= dt;
      if (e.cloakTimer <= 0) {
        e.cloaked = !e.cloaked;
        e.cloakTimer = e.cloaked ? 2.6 + Math.random() * 2.4 : 2.8 + Math.random() * 3.0;
      }
      if (e.revealFlash > 0) e.revealFlash -= dt;

      let opacity = 1;
      if (e.cloaked && e.revealFlash <= 0) {
        // Barely visible ghostly shimmer
        opacity = 0.08 + Math.sin(globalTime * 10 + i) * 0.04;
      }
      setMeshOpacity(e.mesh, opacity);
    }

    // Special animations
    if (e.type === 'worluk') {
      e.escapeTimer -= dt;
      const wings = e.mesh.userData.wings;
      if (wings) {
        const flap = Math.sin(globalTime * 28) * 0.45;
        wings[0].rotation.z = flap;
        wings[1].rotation.z = -flap;
      }
    } else if (e.type === 'wizard') {
      e.mesh.position.y = Math.sin(globalTime * 4) * 0.14;
      if (e.mesh.userData.halo) e.mesh.userData.halo.rotation.z += 3.5 * dt;
      e.teleportTimer -= dt;
      if (e.teleportTimer <= 0) {
        e.teleportTimer = 2.6 + Math.random() * 1.8;
        const nextCell = pickEnemySpawnCell();
        const oldPos = e.mesh.position.clone();
        spawnBurst(oldPos.x, 0.9, oldPos.z, 0xc55bff, 16, 5.2);
        e.col = nextCell.col;
        e.row = nextCell.row;
        e.targetCol = nextCell.col;
        e.targetRow = nextCell.row;
        e.moving = false;
        e.moveProgress = 0;
        const np = cellToWorld(e.col, e.row);
        e.mesh.position.set(np.x, 0, np.z);
        spawnBurst(np.x, 0.9, np.z, 0x2cf2ff, 16, 5.2);
        sound.teleport();
      }
    }

    // Shooting for Thorwor & Wizard
    if (e.canShoot) {
      e.shootTimer -= dt;
      if (e.shootTimer <= 0) {
        const aligned = players.find(
          (p) => p.alive && (p.col === e.col || p.row === e.row)
        );
        if (aligned) {
          let sDir = e.dir;
          if (aligned.col === e.col) sDir = aligned.row < e.row ? 'up' : 'down';
          else if (aligned.row === e.row) sDir = aligned.col < e.col ? 'left' : 'right';
          e.dir = sDir;
          e.revealFlash = 0.55;
          const d = DIRS[sDir];
          fireBullet(
            e,
            e.mesh.position.x + d.dc * 0.6,
            e.mesh.position.z + d.dr * 0.6,
            sDir,
            false,
            -1,
            e.type === 'wizard' ? 0xff4dff : 0xff4455
          );
          e.shootTimer = e.type === 'wizard' ? 1.2 + Math.random() * 0.9 : 1.9 + Math.random() * 1.4;
        } else {
          e.shootTimer = 0.45;
        }
      }
    }

    // Movement
    if (!e.moving) {
      const nextDir = chooseEnemyDir(e);
      if (!hasWall(mazeData, e.col, e.row, nextDir)) {
        const next = getNextCell(e.col, e.row, nextDir);
        if (next.warped && e.type === 'worluk' && e.escapeTimer < 11) {
          // Worluk ESCAPES!
          spawnBurst(e.mesh.position.x, 0.8, e.mesh.position.z, 0x7bff5e, 18, 5);
          entityGroup.remove(e.mesh);
          enemies.splice(i, 1);
          showBanner('A WORLUK ELMENEKÜLT!', 'NINCS DUPLA PONT', 1.6);
          stagePhase = 'clearing_delay';
          phaseTimer = 1.6;
          updateHUD();
          continue;
        }
        e.dir = nextDir;
        e.targetCol = next.col;
        e.targetRow = next.row;
        e.moving = true;
        e.moveProgress = 0;
        if (next.warped) {
          handleWarp(e, next.col, next.row, nextDir);
        }
      }
    }

    if (e.moving) {
      e.moveProgress += (e.speed * dt) / TILE;
      if (e.moveProgress >= 1) {
        e.col = e.targetCol;
        e.row = e.targetRow;
        e.moveProgress = 0;
        e.moving = false;
      }
      const from = cellToWorld(e.col, e.row);
      const to = cellToWorld(e.targetCol, e.targetRow);
      e.mesh.position.x = from.x + (to.x - from.x) * e.moveProgress;
      e.mesh.position.z = from.z + (to.z - from.z) * e.moveProgress;

      if (e.mesh.userData.legs) {
        const [ll, lr] = e.mesh.userData.legs;
        ll.rotation.x = Math.sin(e.animPhase * 1.8) * 0.4;
        lr.rotation.x = -Math.sin(e.animPhase * 1.8) * 0.4;
      }
    }

    e.mesh.rotation.y = DIRS[e.dir].angle;

    // Contact collision with players
    for (const p of players) {
      if (!p.alive || p.invulnTimer > 0) continue;
      const dx = p.mesh.position.x - e.mesh.position.x;
      const dz = p.mesh.position.z - e.mesh.position.z;
      if (dx * dx + dz * dz < 0.72 * 0.72) {
        killPlayer(p);
      }
    }
  }
}

function awardScore(playerIndex, amount, worldPos, labelSuffix = '') {
  const p = players[playerIndex];
  if (!p) return;
  const finalAmt = doubleScoreActive ? amount * 2 : amount;
  p.score += finalAmt;
  updateHighScore(p.score);
  const cls = amount >= 1000 ? 'purple' : doubleScoreActive ? 'big' : '';
  spawnPopup(worldPos, `+${finalAmt}${labelSuffix}`, cls);
}

function killEnemy(enemyIndex, killerPlayerIndex) {
  const e = enemies[enemyIndex];
  if (!e) return;
  const pos = e.mesh.position.clone();
  const basePts = ENEMY_SCORES[e.type] || 100;
  const colorInt = parseInt(ENEMY_COLORS[e.type].slice(1), 16);

  spawnBurst(pos.x, 0.75, pos.z, colorInt, e.type === 'wizard' || e.type === 'worluk' ? 28 : 16, 6.2);
  shakeIntensity = Math.max(shakeIntensity, e.type === 'wizard' || e.type === 'worluk' ? 0.55 : 0.25);

  sound.enemyDie(e.type === 'wizard' || e.type === 'worluk');
  entityGroup.remove(e.mesh);
  enemies.splice(enemyIndex, 1);

  if (killerPlayerIndex >= 0) {
    if (e.type === 'worluk') {
      awardScore(killerPlayerIndex, basePts, pos, ' • 2× KÖVETKEZŐ!');
      doubleScoreNext = true;
      showBanner('WORLUK LEGYŐZVE!', 'DUPLA PONT A KÖVETKEZŐ SZINTEN!', 1.8);
    } else if (e.type === 'wizard') {
      awardScore(killerPlayerIndex, basePts, pos, ' • WIZARD!');
      showBanner('WIZARD LEGYŐZVE!', '+2500 BÓNUSZ', 1.8);
    } else {
      awardScore(killerPlayerIndex, basePts, pos);
    }
  }

  // Spawn next queued enemy immediately if wave still has pending
  if (stagePhase === 'wave' && pendingSpawns.length > 0 && enemies.length < 5) {
    spawnEnemy(pendingSpawns.shift());
  }

  updateHUD();
}

function killPlayer(p) {
  if (!p.alive || p.invulnTimer > 0) return;
  p.alive = false;
  p.lives -= 1;
  p.respawnTimer = 2.0;
  spawnBurst(p.mesh.position.x, 0.8, p.mesh.position.z, p.index === 0 ? 0xffd93d : 0x2cf2ff, 26, 6.5);
  p.mesh.visible = false;
  shakeIntensity = Math.max(shakeIntensity, 0.5);
  sound.playerDie();
  updateHUD();

  const anyLeft = players.some((pl) => pl.alive || pl.lives > 0);
  if (!anyLeft) {
    setTimeout(() => triggerGameOver(), 900);
  }
}

// ── Bullets Update & Collisions ────────────────────────────────────────────────
function updateBullets(dt) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.life -= dt;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    b.mesh.position.set(b.x, 0.62, b.z);

    let remove = b.life <= 0 || bulletHitsWall(b.x, b.z, b.dir);
    if (remove) {
      spawnBurst(b.x, 0.62, b.z, b.color, 5, 3.0);
    }

    // Bullet vs Bullet cancellation
    if (!remove) {
      for (let j = i - 1; j >= 0; j--) {
        const o = bullets[j];
        if (o.isPlayer !== b.isPlayer) {
          const dx = b.x - o.x;
          const dz = b.z - o.z;
          if (dx * dx + dz * dz < 0.42 * 0.42) {
            spawnBurst(b.x, 0.62, b.z, 0xffffff, 8, 4.0);
            fxGroup.remove(o.mesh);
            bullets.splice(j, 1);
            if (j < i) i--;
            remove = true;
            break;
          }
        }
      }
    }

    // Player bullet vs Enemies
    if (!remove && b.isPlayer) {
      for (let k = enemies.length - 1; k >= 0; k--) {
        const e = enemies[k];
        const dx = b.x - e.mesh.position.x;
        const dz = b.z - e.mesh.position.z;
        if (dx * dx + dz * dz < 0.68 * 0.68) {
          killEnemy(k, b.playerIndex);
          remove = true;
          break;
        }
      }
    }

    // Enemy bullet vs Players
    if (!remove && !b.isPlayer) {
      for (const p of players) {
        if (!p.alive || p.invulnTimer > 0) continue;
        const dx = b.x - p.mesh.position.x;
        const dz = b.z - p.mesh.position.z;
        if (dx * dx + dz * dz < 0.56 * 0.56) {
          killPlayer(p);
          remove = true;
          break;
        }
      }
    }

    if (remove) {
      fxGroup.remove(b.mesh);
      bullets.splice(i, 1);
    }
  }
}

// ── Stage Progression ──────────────────────────────────────────────────────────
function checkStageProgression(dt) {
  if (stagePhase === 'clearing_delay') {
    phaseTimer -= dt;
    if (phaseTimer <= 0) {
      sound.dungeonClear();
      startDungeon(dungeon + 1);
    }
    return;
  }

  if (enemies.length === 0 && pendingSpawns.length === 0) {
    if (stagePhase === 'wave') {
      if (dungeon % 2 === 0 && dungeon >= 2) {
        stagePhase = 'worluk';
        spawnEnemy('worluk', Math.floor(COLS / 2), 0);
        showBanner('WORLUK MEGJELENT!', 'KAPDD EL A DUPLA PONTÉRT!', 1.8);
        sound.worlukAlert();
        updateHUD();
      } else if (dungeon >= 3) {
        stagePhase = 'wizard';
        spawnEnemy('wizard', Math.floor(COLS / 2), 1);
        showBanner('LORD OF ZORN!', 'VIGYÁZZ, TELEPORTÁL!', 2.0);
        sound.wizardAlert();
        updateHUD();
      } else {
        sound.dungeonClear();
        stagePhase = 'clearing_delay';
        phaseTimer = 1.3;
        showBanner('PÁLYA TISZTA!', 'KÖVETKEZŐ LABIRINTUS...', 1.3);
      }
    } else if (stagePhase === 'worluk') {
      if (dungeon >= 4) {
        stagePhase = 'wizard';
        spawnEnemy('wizard', Math.floor(COLS / 2), 1);
        showBanner('LORD OF ZORN!', 'VIGYÁZZ, TELEPORTÁL!', 2.0);
        sound.wizardAlert();
        updateHUD();
      } else {
        sound.dungeonClear();
        stagePhase = 'clearing_delay';
        phaseTimer = 1.5;
      }
    } else if (stagePhase === 'wizard') {
      sound.dungeonClear();
      stagePhase = 'clearing_delay';
      phaseTimer = 1.6;
    }
  }
}

// ── Radar Rendering ────────────────────────────────────────────────────────────
function drawRadar() {
  if (!mazeData) return;
  const w = radarCanvas.width;
  const h = radarCanvas.height;
  radarCtx.clearRect(0, 0, w, h);

  const pad = 8;
  const gw = w - pad * 2;
  const gh = h - pad * 2;
  const cw = gw / COLS;
  const ch = gh / ROWS;

  // Background grid glow
  radarCtx.fillStyle = '#02091a';
  radarCtx.fillRect(0, 0, w, h);

  // Draw walls
  radarCtx.strokeStyle = 'rgba(44, 156, 255, 0.55)';
  radarCtx.lineWidth = 1.5;
  radarCtx.beginPath();
  for (let r = 0; r <= ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (!mazeData.h[r][c]) continue;
      radarCtx.moveTo(pad + c * cw, pad + r * ch);
      radarCtx.lineTo(pad + (c + 1) * cw, pad + r * ch);
    }
  }
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c <= COLS; c++) {
      if (!mazeData.v[r][c]) continue;
      radarCtx.moveTo(pad + c * cw, pad + r * ch);
      radarCtx.lineTo(pad + c * cw, pad + (r + 1) * ch);
    }
  }
  radarCtx.stroke();

  // Warp tunnel markers
  radarCtx.fillStyle = '#b84dff';
  const wy = pad + (WARP_ROW + 0.5) * ch;
  radarCtx.fillRect(1, wy - 5, 4, 10);
  radarCtx.fillRect(w - 5, wy - 5, 4, 10);

  // Enemies (always visible on radar!)
  const pulse = 0.6 + Math.sin(globalTime * 10) * 0.4;
  for (const e of enemies) {
    const gx = (e.mesh.position.x + BOARD_W / 2) / BOARD_W;
    const gz = (e.mesh.position.z + BOARD_D / 2) / BOARD_D;
    const px = pad + gx * gw;
    const py = pad + gz * gh;
    radarCtx.fillStyle = ENEMY_COLORS[e.type];
    radarCtx.globalAlpha = e.cloaked ? pulse : 1;
    radarCtx.beginPath();
    radarCtx.arc(px, py, e.type === 'wizard' || e.type === 'worluk' ? 4.8 : 3.6, 0, Math.PI * 2);
    radarCtx.fill();
  }
  radarCtx.globalAlpha = 1;

  // Players
  for (const p of players) {
    if (!p.alive) continue;
    const gx = (p.mesh.position.x + BOARD_W / 2) / BOARD_W;
    const gz = (p.mesh.position.z + BOARD_D / 2) / BOARD_D;
    const px = pad + gx * gw;
    const py = pad + gz * gh;
    radarCtx.fillStyle = p.index === 0 ? '#ffd93d' : '#2cf2ff';
    radarCtx.fillRect(px - 3.5, py - 3.5, 7, 7);
  }
}

// ── Camera Update ──────────────────────────────────────────────────────────────
const camTargetPos = new THREE.Vector3();
const camLookTarget = new THREE.Vector3();

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function updateCamera(dt) {
  const showFps = cameraMode === 'fps' && state !== 'title' && players[0] && players[0].alive;
  fpsGunGroup.visible = !!showFps;
  fpsCrosshair.classList.toggle('hidden', !showFps);

  if (state === 'title') {
    const angle = globalTime * 0.18;
    camTargetPos.set(Math.sin(angle) * 21, 15.5 + Math.sin(globalTime * 0.35) * 1.5, Math.cos(angle) * 19);
    camLookTarget.set(0, 0.3, 0);
  } else if (showFps) {
    const p = players[0];
    const targetYaw = DIRS[p.facing].angle;
    fpsYawCurrent = lerpAngle(fpsYawCurrent, targetYaw, 1 - Math.exp(-dt * 12));

    const fx = Math.sin(fpsYawCurrent);
    const fz = Math.cos(fpsYawCurrent);
    const bob = Math.sin(p.animPhase) * 0.035;

    // Right inside the Worrior's helmet!
    camera.position.set(p.x - fx * 0.06, 0.96 + bob, p.z - fz * 0.06);
    if (shakeIntensity > 0.005) {
      camera.position.x += (Math.random() - 0.5) * shakeIntensity * 0.45;
      camera.position.y += (Math.random() - 0.5) * shakeIntensity * 0.35;
      shakeIntensity *= Math.exp(-dt * 12);
    } else {
      shakeIntensity = 0;
    }
    camera.lookAt(p.x + fx * 5, 0.72 + bob * 0.5, p.z + fz * 5);

    // Subtle FPS blaster recoil & bob
    fpsRecoil = Math.max(0, fpsRecoil - dt * 6.5);
    fpsGunGroup.position.set(0.32, -0.26 + bob * 0.45, -0.46 + fpsRecoil * 0.09);
    fpsGunGroup.rotation.x = fpsRecoil * 0.12;
    return;
  } else if (cameraMode === 'follow' && players.some((p) => p.alive)) {
    const alive = players.filter((p) => p.alive);
    let tx = 0;
    let tz = 0;
    alive.forEach((p) => { tx += p.mesh.position.x; tz += p.mesh.position.z; });
    tx /= alive.length;
    tz /= alive.length;
    camTargetPos.set(tx * 0.68, 12.6, tz * 0.55 + 11.6);
    camLookTarget.set(tx * 0.65, 0.4, tz * 0.55 - 0.6);
  } else {
    // Classic elevated 3D arcade view showing full 13x9 dungeon cleanly
    const aspect = window.innerWidth / window.innerHeight;
    const zDist = aspect < 1.1 ? 24.5 : 17.5;
    const yHeight = aspect < 1.1 ? 25.0 : 19.8;
    camTargetPos.set(0, yHeight, zDist);
    camLookTarget.set(0, -0.4, 0.7);
  }

  camera.position.lerp(camTargetPos, 1 - Math.exp(-dt * 4.5));

  if (shakeIntensity > 0.005) {
    camera.position.x += (Math.random() - 0.5) * shakeIntensity;
    camera.position.y += (Math.random() - 0.5) * shakeIntensity * 0.7;
    shakeIntensity *= Math.exp(-dt * 12);
  } else {
    shakeIntensity = 0;
  }

  camera.lookAt(camLookTarget);
}

// ── Controls / Toggles ─────────────────────────────────────────────────────────
function setCameraMode(mode) {
  cameraMode = mode;
  btnCamera.textContent = CAM_LABELS[cameraMode] || '🎥 3D';
  document.querySelectorAll('.camera-choice .chip').forEach((chip) => {
    chip.classList.toggle('active', chip.dataset.cam === cameraMode);
  });
  if (players[0]) {
    fpsYawCurrent = DIRS[players[0].facing].angle;
    players[0].mesh.visible = cameraMode !== 'fps' && players[0].alive;
  }
}

function toggleCameraMode() {
  const idx = CAM_MODES.indexOf(cameraMode);
  setCameraMode(CAM_MODES[(idx + 1) % CAM_MODES.length]);
}

function toggleMute() {
  sound.unlock();
  const muted = sound.toggleMute();
  btnMute.textContent = muted ? '🔇' : '🔊';
}

// Button bindings
document.getElementById('btn-start-1p').addEventListener('click', () => startNewGame(1));
document.getElementById('btn-start-2p').addEventListener('click', () => startNewGame(2));
document.getElementById('btn-resume').addEventListener('click', () => setPaused(false));
document.getElementById('btn-restart-pause').addEventListener('click', () => startNewGame(numPlayers));
document.getElementById('btn-menu-pause').addEventListener('click', returnToMenu);
document.getElementById('btn-retry').addEventListener('click', () => startNewGame(numPlayers));
document.getElementById('btn-menu-go').addEventListener('click', returnToMenu);

btnCamera.addEventListener('click', toggleCameraMode);
btnMute.addEventListener('click', toggleMute);
btnPause.addEventListener('click', () => {
  if (state === 'playing' || state === 'intro') setPaused(true);
  else if (state === 'paused') setPaused(false);
});

document.querySelectorAll('.camera-choice .chip').forEach((chip) => {
  chip.addEventListener('click', () => setCameraMode(chip.dataset.cam));
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ── Main Loop ──────────────────────────────────────────────────────────────────
let lastTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  globalTime += dt;

  // Rotate warp portal rings & gentle star drift
  if (mazeGroup && mazeGroup.userData.portals) {
    mazeGroup.userData.portals.forEach((r, idx) => {
      r.rotation.z += (idx === 0 ? 2.4 : -2.4) * dt;
    });
  }
  starfield.rotation.y += 0.008 * dt;

  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) bannerEl.classList.add('hidden');
  }

  if (state === 'intro') {
    phaseTimer -= dt;
    updateParticles(dt);
    drawRadar();
    if (phaseTimer <= 0) state = 'playing';
  } else if (state === 'playing') {
    updatePlayers(dt);
    updateEnemies(dt);
    updateBullets(dt);
    updateParticles(dt);
    checkStageProgression(dt);
    sound.updateBeat(dt, true, enemies.length, stagePhase === 'wizard' || stagePhase === 'worluk');
    drawRadar();
  } else if (state === 'title') {
    updateParticles(dt);
  }

  updateCamera(dt);
  renderer.render(scene, camera);
}

// ── Boot ───────────────────────────────────────────────────────────────────────
updateHighScore(highScore);
loadMaze(0);
requestAnimationFrame(animate);
