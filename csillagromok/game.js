(() => {
  'use strict';

  // --- Constants & Configuration ---
  const WORLD_RADIUS = 3800; // Soft spawn/wrap horizon around player
  const CYCLE_SECONDS = 45;
  const REPAIR_COST = 10;
  const REPAIR_AMOUNT = 28;
  const STORM_ANGLE = -Math.PI * 0.72; // Solar rays come from upper-right

  const PRESETS = {
    research: {
      id: 'research',
      name: 'Sérült kutatóhajó',
      maxHull: 80,
      hull: 72,
      oxygen: 100,
      fuel: 90,
      energy: 95,
      scrap: 10,
      salvageRangeMult: 1.3,
      sensorMult: 1.35,
      energyRegenMult: 1.0,
      stormIntervalMult: 1.0,
      wreckDensityMult: 1.0,
      solarZoneCount: 3,
    },
    convoy: {
      id: 'convoy',
      name: 'Szétszórt konvoj',
      maxHull: 100,
      hull: 100,
      oxygen: 95,
      fuel: 42,
      energy: 85,
      scrap: 25,
      salvageRangeMult: 1.0,
      sensorMult: 1.0,
      energyRegenMult: 1.0,
      stormIntervalMult: 1.0,
      wreckDensityMult: 1.45,
      solarZoneCount: 3,
    },
    solar: {
      id: 'solar',
      name: 'Csillagközelben',
      maxHull: 95,
      hull: 95,
      oxygen: 100,
      fuel: 85,
      energy: 100,
      scrap: 12,
      salvageRangeMult: 1.05,
      sensorMult: 1.05,
      energyRegenMult: 1.55,
      stormIntervalMult: 0.62,
      wreckDensityMult: 1.05,
      solarZoneCount: 5,
    },
  };

  const UPGRADE_DEFS = [
    {
      id: 'o2Filter',
      name: 'Jobb O₂ szűrő',
      desc: 'Lassítja az oxigénfogyást és növeli az O₂ szintézis hatásfokát.',
      baseCost: 12,
      stepCost: 10,
      maxLevel: 5,
    },
    {
      id: 'engine',
      name: 'Hatékonyabb hajtómű',
      desc: 'Csökkenti az üzemanyag-fogyasztást és növeli a tolóerőt.',
      baseCost: 12,
      stepCost: 10,
      maxLevel: 5,
    },
    {
      id: 'hullArmor',
      name: 'Megerősített burkolat',
      desc: 'Növeli a maximális burkolatot (+20) és azonnal megerősíti (+15).',
      baseCost: 15,
      stepCost: 12,
      maxLevel: 5,
    },
    {
      id: 'salvageBeam',
      name: 'Erősebb bontósugár',
      desc: 'Nagyobb hatótáv, gyorsabb bontás és erősebb sebzés drónok ellen.',
      baseCost: 14,
      stepCost: 11,
      maxLevel: 5,
    },
  ];

  // --- DOM References ---
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const radarCanvas = document.getElementById('radar-canvas');
  const radarCtx = radarCanvas.getContext('2d');

  const ui = {
    hud: document.getElementById('hud'),
    startScreen: document.getElementById('start-screen'),
    gameoverScreen: document.getElementById('gameover-screen'),
    pauseModal: document.getElementById('pause-modal'),
    upgradesModal: document.getElementById('upgrades-modal'),
    upgradesList: document.getElementById('upgrades-list'),
    upgradeScrapVal: document.getElementById('upgrade-scrap-val'),
    upgradeDot: document.getElementById('upgrade-affordable-dot'),
    eventFeed: document.getElementById('event-feed'),
    vignette: document.getElementById('vignette-critical'),
    solarWash: document.getElementById('solar-wash'),
    damageFlash: document.getElementById('damage-flash'),
    solarBanner: document.getElementById('solar-banner'),
    solarBannerText: document.getElementById('solar-banner-text'),
    solarBannerTimer: document.getElementById('solar-banner-timer'),
    shadowBadge: document.getElementById('shadow-indicator'),
    statusBadge: document.getElementById('ship-status-badge'),

    barO2: document.getElementById('bar-oxygen'),
    barFuel: document.getElementById('bar-fuel'),
    barEnergy: document.getElementById('bar-energy'),
    barHull: document.getElementById('bar-hull'),
    valO2: document.getElementById('val-oxygen'),
    valFuel: document.getElementById('val-fuel'),
    valEnergy: document.getElementById('val-energy'),
    valHull: document.getElementById('val-hull'),
    noteO2: document.getElementById('note-oxygen'),
    noteFuel: document.getElementById('note-fuel'),
    noteEnergy: document.getElementById('note-energy'),
    noteHull: document.getElementById('note-hull'),
    valScrap: document.getElementById('val-scrap'),
    valCycle: document.getElementById('val-cycle'),
    valTime: document.getElementById('val-time'),
    valDistance: document.getElementById('val-distance'),
    valDrones: document.getElementById('val-drones'),

    btnStart: document.getElementById('btn-start'),
    btnRestart: document.getElementById('btn-restart'),
    btnRestartPause: document.getElementById('btn-restart-pause'),
    btnBackMenu: document.getElementById('btn-back-menu'),
    btnPause: document.getElementById('btn-pause'),
    btnResume: document.getElementById('btn-resume'),
    btnMute: document.getElementById('btn-mute'),
    muteIcon: document.getElementById('mute-icon'),
    btnRepair: document.getElementById('btn-repair'),
    btnUpgrades: document.getElementById('btn-upgrades'),
    btnCloseUpgrades: document.getElementById('btn-close-upgrades'),
    btnShieldToggle: document.getElementById('btn-shield-toggle'),
    shieldStatusText: document.getElementById('shield-status-text'),
    salvagePill: document.getElementById('btn-salvage-hint'),
    salvageStatusText: document.getElementById('salvage-status-text'),
    sysO2: document.getElementById('sys-o2'),
    sysShield: document.getElementById('sys-shield'),
    sysSensors: document.getElementById('sys-sensors'),

    goCause: document.getElementById('go-cause'),
    goTime: document.getElementById('go-time'),
    goCycle: document.getElementById('go-cycle'),
    goScrap: document.getElementById('go-scrap'),
    goDistance: document.getElementById('go-distance'),
    goDrones: document.getElementById('go-drones'),
    goStorms: document.getElementById('go-storms'),
  };

  // --- Utility Helpers ---
  const rand = (min, max) => min + Math.random() * (max - min);
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  const formatTime = (sec) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  };

  // --- Audio ---
  const audio = new window.SpaceAudio();

  // --- Game State ---
  let selectedPresetId = 'research';
  let mode = 'menu'; // 'menu' | 'playing' | 'paused' | 'upgrades' | 'gameover'
  let rafId = null;
  let lastFrameTime = 0;

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, worldX: 0, worldY: 0 };

  let stars = [];
  let nebulae = [];
  let dust = [];
  let state = null;

  function resize() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    canvas.style.width = `${viewW}px`;
    canvas.style.height = `${viewH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initBackdrop() {
    stars = [];
    for (let i = 0; i < 240; i++) {
      stars.push({
        x: Math.random(),
        y: Math.random(),
        size: rand(0.6, 2.2),
        depth: rand(0.08, 0.45),
        alpha: rand(0.35, 0.95),
        twinkle: rand(0, Math.PI * 2),
        hue: Math.random() < 0.18 ? '#bae6fd' : Math.random() < 0.12 ? '#fde68a' : '#f8fafc',
      });
    }
    nebulae = [
      { x: 0.22, y: 0.3, r: 420, color: 'rgba(14, 116, 144, 0.12)' },
      { x: 0.78, y: 0.68, r: 480, color: 'rgba(88, 28, 135, 0.11)' },
      { x: 0.65, y: 0.2, r: 340, color: 'rgba(180, 83, 9, 0.07)' },
    ];
    dust = [];
    for (let i = 0; i < 65; i++) {
      dust.push({
        x: Math.random(),
        y: Math.random(),
        r: rand(1, 2.4),
        speed: rand(0.5, 0.9),
        alpha: rand(0.08, 0.24),
      });
    }
  }

  function makeAsteroidPoly(radius, sides = 9) {
    const pts = [];
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const r = radius * rand(0.74, 1.14);
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    return pts;
  }

  function spawnAsteroid(px, py, minD, maxD, forceLarge = false) {
    const angle = rand(0, Math.PI * 2);
    const d = rand(minD, maxD);
    const roll = Math.random();
    const sizeType = forceLarge ? 'large' : roll < 0.22 ? 'large' : roll < 0.58 ? 'medium' : 'small';
    const radius = sizeType === 'large' ? rand(48, 76) : sizeType === 'medium' ? rand(26, 40) : rand(14, 22);
    const hasOre = Math.random() < (sizeType === 'small' ? 0.2 : 0.42);
    const oreType = hasOre ? (Math.random() < 0.62 ? 'scrap' : 'o2') : null;
    return {
      x: px + Math.cos(angle) * d,
      y: py + Math.sin(angle) * d,
      vx: rand(-22, 22),
      vy: rand(-22, 22),
      rot: rand(0, Math.PI * 2),
      vrot: rand(-0.6, 0.6),
      radius,
      sizeType,
      hp: sizeType === 'large' ? 120 : sizeType === 'medium' ? 55 : 24,
      poly: makeAsteroidPoly(radius, sizeType === 'large' ? 11 : 8),
      oreType,
      oreLeft: hasOre ? (sizeType === 'large' ? 18 : 10) : 0,
      tint: Math.random() < 0.35 ? '#3b4252' : '#334155',
    };
  }

  function spawnWreck(px, py, minD, maxD) {
    const angle = rand(0, Math.PI * 2);
    const d = rand(minD, maxD);
    const kindRoll = Math.random();
    const kind = kindRoll < 0.46 ? 'scrap' : kindRoll < 0.74 ? 'fuel' : 'o2';
    const shape = kindRoll < 0.5 ? 'crate' : 'panel';
    return {
      x: px + Math.cos(angle) * d,
      y: py + Math.sin(angle) * d,
      vx: rand(-10, 10),
      vy: rand(-10, 10),
      rot: rand(0, Math.PI * 2),
      vrot: rand(-0.5, 0.5),
      radius: shape === 'crate' ? 14 : 18,
      kind, // 'scrap' | 'fuel' | 'o2'
      shape,
      amount: kind === 'scrap' ? Math.round(rand(5, 11)) : kind === 'fuel' ? Math.round(rand(14, 24)) : Math.round(rand(18, 28)),
      pulse: rand(0, Math.PI * 2),
    };
  }

  function spawnSolarZone(px, py, minD, maxD) {
    const angle = rand(0, Math.PI * 2);
    const d = rand(minD, maxD);
    return {
      x: px + Math.cos(angle) * d,
      y: py + Math.sin(angle) * d,
      radius: rand(120, 195),
      phase: rand(0, Math.PI * 2),
    };
  }

  function spawnDrone(px, py) {
    const angle = rand(0, Math.PI * 2);
    const d = rand(520, 820);
    return {
      x: px + Math.cos(angle) * d,
      y: py + Math.sin(angle) * d,
      vx: 0,
      vy: 0,
      angle: 0,
      radius: 13,
      hp: 26 + state.cycle * 3,
      maxHp: 26 + state.cycle * 3,
      stealCooldown: 0,
      hitFlash: 0,
      wobble: rand(0, Math.PI * 2),
    };
  }

  function spawnPickupParticle(x, y, vx, vy, color, life, size = 2.5) {
    if (!state || state.particles.length > 260) return;
    state.particles.push({ x, y, vx, vy, color, life, maxLife: life, size });
  }

  function addToast(text, level = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${level}`;
    el.textContent = text;
    ui.eventFeed.prepend(el);
    while (ui.eventFeed.children.length > 4) {
      ui.eventFeed.removeChild(ui.eventFeed.lastChild);
    }
    setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 4200);
  }

  function createInitialState(presetId) {
    const p = PRESETS[presetId] || PRESETS.research;
    const s = {
      preset: p,
      time: 0,
      cycle: 1,
      distance: 0,
      totalScrapCollected: p.scrap,
      dronesDestroyed: 0,
      stormsSurvived: 0,
      shake: 0,
      damageFlash: 0,
      player: {
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 2,
        radius: 17,
        oxygen: p.oxygen,
        fuel: p.fuel,
        energy: p.energy,
        hull: p.hull,
        maxHull: p.maxHull,
        scrap: p.scrap,
        shieldActive: false,
        beaming: false,
        inShadow: false,
        inSolarZone: false,
        thrusting: false,
        boosting: false,
        invuln: 0,
        breachTimer: 0,
      },
      systems: {
        o2Synth: true,
        shieldMod: true,
        sensors: true,
      },
      upgrades: {
        o2Filter: 0,
        engine: 0,
        hullArmor: 0,
        salvageBeam: 0,
      },
      solar: {
        phase: 'calm', // 'calm' | 'warning' | 'active'
        timer: 26 * p.stormIntervalMult,
        duration: 13,
        overloadWarnCd: 0,
      },
      droneSpawnTimer: 22,
      asteroids: [],
      wrecks: [],
      drones: [],
      solarZones: [],
      particles: [],
      floaters: [],
      beamTarget: null,
      causeOfDeath: '',
    };

    // Populate initial sector around spawn
    for (let i = 0; i < 36; i++) {
      s.asteroids.push(spawnAsteroid(0, 0, 170, 1900, i < 6));
    }
    const wreckCount = Math.round(24 * p.wreckDensityMult);
    for (let i = 0; i < wreckCount; i++) {
      s.wrecks.push(spawnWreck(0, 0, i < 5 ? 95 : 190, i < 5 ? 360 : 1750));
    }
    for (let i = 0; i < p.solarZoneCount; i++) {
      s.solarZones.push(spawnSolarZone(0, 0, 260, 1450));
    }
    return s;
  }

  function addFloater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, life: 1.1, vy: -32 });
  }

  // --- Computed Stats with Upgrades ---
  function getSalvageRange() {
    return (155 + state.upgrades.salvageBeam * 34) * state.preset.salvageRangeMult * (state.systems.sensors ? 1 : 0.78);
  }
  function getSalvagePower() {
    return 1 + state.upgrades.salvageBeam * 0.32;
  }
  function getO2DrainMult() {
    return Math.pow(0.84, state.upgrades.o2Filter);
  }
  function getFuelCostMult() {
    return Math.pow(0.85, state.upgrades.engine);
  }
  function getThrustPower() {
    return 245 + state.upgrades.engine * 28;
  }
  function getSensorRange() {
    return 950 * state.preset.sensorMult * (state.systems.sensors ? 1 : 0.45);
  }

  // --- Actions ---
  function triggerRepair() {
    if (mode !== 'playing' || !state) return;
    const pl = state.player;
    if (pl.hull >= pl.maxHull) {
      addToast('A burkolat már teljes.', 'info');
      return;
    }
    if (pl.scrap < REPAIR_COST) {
      addToast(`Nincs elég alkatrész javításhoz (${REPAIR_COST}◈ kell).`, 'warn');
      audio.playWarning(false);
      return;
    }
    pl.scrap -= REPAIR_COST;
    const before = pl.hull;
    pl.hull = Math.min(pl.maxHull, pl.hull + REPAIR_AMOUNT);
    const healed = Math.round(pl.hull - before);
    addFloater(pl.x, pl.y - 24, `+${healed} BURKOLAT`, '#6ee7b7');
    addToast(`Gyors javítás elvégezve (+${healed} burkolat).`, 'good');
    audio.playRepair();
    for (let i = 0; i < 16; i++) {
      const a = rand(0, Math.PI * 2);
      spawnPickupParticle(pl.x, pl.y, Math.cos(a) * rand(30, 100), Math.sin(a) * rand(30, 100), '#34d399', rand(0.35, 0.75), 3);
    }
  }

  function toggleShield() {
    if (mode !== 'playing' || !state) return;
    if (!state.systems.shieldMod) {
      addToast('A pajzs modul ki van kapcsolva! [2]', 'warn');
      audio.playWarning(false);
      return;
    }
    if (!state.player.shieldActive && state.player.energy < 8) {
      addToast('Kevés az energia a pajzshoz!', 'warn');
      audio.playWarning(false);
      return;
    }
    state.player.shieldActive = !state.player.shieldActive;
    audio.playToggle(state.player.shieldActive);
  }

  function toggleSystem(sysKey) {
    if (!state || (mode !== 'playing' && mode !== 'upgrades')) return;
    state.systems[sysKey] = !state.systems[sysKey];
    if (sysKey === 'shieldMod' && !state.systems.shieldMod) {
      state.player.shieldActive = false;
    }
    const labels = {
      o2Synth: 'O₂ szintézis',
      shieldMod: 'Pajzs modul',
      sensors: 'Szenzorok',
    };
    addToast(`${labels[sysKey]}: ${state.systems[sysKey] ? 'BE' : 'KI'}`, state.systems[sysKey] ? 'info' : 'warn');
    audio.playToggle(state.systems[sysKey]);
    updateHUD();
  }

  function getUpgradeCost(def) {
    const lvl = state.upgrades[def.id];
    return def.baseCost + lvl * def.stepCost;
  }

  function buyUpgrade(id) {
    if (!state) return;
    const def = UPGRADE_DEFS.find((d) => d.id === id);
    if (!def) return;
    const lvl = state.upgrades[id];
    if (lvl >= def.maxLevel) return;
    const cost = getUpgradeCost(def);
    if (state.player.scrap < cost) return;

    state.player.scrap -= cost;
    state.upgrades[id] = lvl + 1;
    if (id === 'hullArmor') {
      state.player.maxHull += 20;
      state.player.hull = Math.min(state.player.maxHull, state.player.hull + 15);
    }
    audio.playUpgrade();
    addToast(`Fejlesztve: ${def.name} (${lvl + 1}. szint)`, 'good');
    renderUpgradesModal();
    updateHUD();
  }

  function renderUpgradesModal() {
    if (!state) return;
    ui.upgradeScrapVal.textContent = String(Math.floor(state.player.scrap));
    ui.upgradesList.innerHTML = '';
    for (const def of UPGRADE_DEFS) {
      const lvl = state.upgrades[def.id];
      const maxed = lvl >= def.maxLevel;
      const cost = getUpgradeCost(def);
      const canBuy = !maxed && state.player.scrap >= cost;

      const row = document.createElement('div');
      row.className = 'upgrade-item';

      let pips = '';
      for (let i = 0; i < def.maxLevel; i++) {
        pips += `<span class="lvl-pip ${i < lvl ? 'filled' : ''}"></span>`;
      }

      row.innerHTML = `
        <div>
          <h3>${def.name}</h3>
          <p>${def.desc}</p>
          <div class="upgrade-lvl">${pips}</div>
        </div>
        <button class="upgrade-buy-btn" type="button" ${canBuy ? '' : 'disabled'}>
          ${maxed ? 'MAX' : `${cost} ◈ FEJLESZTÉS`}
        </button>
      `;
      row.querySelector('button').addEventListener('click', () => buyUpgrade(def.id));
      ui.upgradesList.appendChild(row);
    }
  }

  function setMode(newMode) {
    mode = newMode;
    ui.startScreen.classList.toggle('hidden', mode !== 'menu');
    ui.hud.classList.toggle('hidden', mode === 'menu' || mode === 'gameover');
    ui.pauseModal.classList.toggle('hidden', mode !== 'paused');
    ui.upgradesModal.classList.toggle('hidden', mode !== 'upgrades');
    ui.gameoverScreen.classList.toggle('hidden', mode !== 'gameover');

    if (mode !== 'playing') {
      audio.silenceLoops();
      mouse.down = false;
    }
    if (mode === 'upgrades') {
      renderUpgradesModal();
    }
  }

  function startGame() {
    audio.init();
    ui.eventFeed.innerHTML = '';
    state = createInitialState(selectedPresetId);
    setMode('playing');
    addToast(`Küldetés elindítva: ${state.preset.name}.`, 'info');
    if (selectedPresetId === 'convoy') {
      addToast('Figyelem: alacsony üzemanyag! Gyűjts ÜZ tartályokat.', 'warn');
    } else if (selectedPresetId === 'solar') {
      addToast('Veszély: gyakori napviharok ebben a szektorban!', 'warn');
    }
    lastFrameTime = performance.now();
  }

  function triggerGameOver(cause) {
    state.causeOfDeath = cause;
    audio.silenceLoops();
    audio.playImpact(1.0);
    ui.goCause.textContent = cause;
    ui.goTime.textContent = formatTime(state.time);
    ui.goCycle.textContent = String(state.cycle);
    ui.goScrap.textContent = String(Math.floor(state.totalScrapCollected));
    ui.goDistance.textContent = `${Math.floor(state.distance)} m`;
    ui.goDrones.textContent = String(state.dronesDestroyed);
    ui.goStorms.textContent = String(state.stormsSurvived);
    setMode('gameover');
  }

  // --- Shadow check for solar flare ---
  function isInAsteroidShadow(px, py) {
    // Solar rays travel along direction (cos(STORM_ANGLE), sin(STORM_ANGLE)) inverted
    // STORM_ANGLE points from origin toward the sun. Rays travel opposite: (-cos, -sin).
    const sunDx = Math.cos(STORM_ANGLE);
    const sunDy = Math.sin(STORM_ANGLE);

    for (const ast of state.asteroids) {
      if (ast.sizeType !== 'large') continue;
      const vx = px - ast.x;
      const vy = py - ast.y;
      // Vector from asteroid to player projected onto ray-away direction (-sun)
      const along = vx * -sunDx + vy * -sunDy;
      if (along > ast.radius * 0.2 && along < ast.radius * 7.5) {
        const perp = Math.abs(vx * sunDy - vy * sunDx);
        if (perp < ast.radius * 0.98) {
          return true;
        }
      }
    }
    return false;
  }

  // --- Physics & Simulation Update ---
  function update(dt) {
    if (mode !== 'playing' || !state) return;

    const pl = state.player;
    state.time += dt;
    const newCycle = Math.floor(state.time / CYCLE_SECONDS) + 1;
    if (newCycle > state.cycle) {
      state.cycle = newCycle;
      addToast(`${state.cycle}. ciklus elérve! A veszély fokozódik.`, 'warn');
      // Reward small bonus scrap each cycle
      pl.scrap += 6;
      state.totalScrapCollected += 6;
      addFloater(pl.x, pl.y - 30, '+6◈ CIKLUS', '#fde68a');
    }

    if (pl.invuln > 0) pl.invuln = Math.max(0, pl.invuln - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
    if (state.damageFlash > 0) state.damageFlash = Math.max(0, state.damageFlash - dt * 2.8);

    // Update world mouse coordinates
    mouse.worldX = pl.x + (mouse.x - viewW / 2);
    mouse.worldY = pl.y + (mouse.y - viewH / 2);

    // Input vector
    let ix = 0;
    let iy = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;

    const inputLen = Math.hypot(ix, iy);
    if (inputLen > 0) {
      ix /= inputLen;
      iy /= inputLen;
    }

    const wantsBoost = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const canMove = pl.fuel > 0.2;
    pl.thrusting = inputLen > 0 && canMove;
    pl.boosting = pl.thrusting && wantsBoost && pl.fuel > 0.8;

    if (pl.thrusting) {
      const accel = getThrustPower() * (pl.boosting ? 1.72 : 1.0);
      pl.vx += ix * accel * dt;
      pl.vy += iy * accel * dt;
      const fuelDrain = (pl.boosting ? 10.5 : 3.4) * getFuelCostMult();
      pl.fuel = Math.max(0, pl.fuel - fuelDrain * dt);

      // Rotate ship toward thrust direction smoothly
      const targetAngle = Math.atan2(iy, ix);
      let diff = targetAngle - pl.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      pl.angle += diff * Math.min(1, dt * 10);

      // Thruster particles
      const exhaustAngle = Math.atan2(-iy, -ix) + rand(-0.28, 0.28);
      const count = pl.boosting ? 3 : 1;
      for (let i = 0; i < count; i++) {
        spawnPickupParticle(
          pl.x - ix * 16 + rand(-3, 3),
          pl.y - iy * 16 + rand(-3, 3),
          Math.cos(exhaustAngle) * rand(70, pl.boosting ? 190 : 120) + pl.vx * 0.25,
          Math.sin(exhaustAngle) * rand(70, pl.boosting ? 190 : 120) + pl.vy * 0.25,
          pl.boosting ? '#7dd3fc' : '#fbbf24',
          rand(0.18, 0.42),
          pl.boosting ? 3.5 : 2.5
        );
      }
    } else if (pl.fuel <= 0.2) {
      // Passive emergency trickle when completely empty
      pl.fuel = Math.min(100, pl.fuel + 1.15 * dt);
    }

    // Subtle space damping (Newtonian-lite)
    const damping = Math.pow(0.58, dt);
    pl.vx *= damping;
    pl.vy *= damping;

    const maxSpeed = pl.boosting ? 410 : 275;
    const speed = Math.hypot(pl.vx, pl.vy);
    if (speed > maxSpeed) {
      pl.vx = (pl.vx / speed) * maxSpeed;
      pl.vy = (pl.vy / speed) * maxSpeed;
    }

    const oldX = pl.x;
    const oldY = pl.y;
    pl.x += pl.vx * dt;
    pl.y += pl.vy * dt;
    state.distance += Math.hypot(pl.x - oldX, pl.y - oldY) * 0.12;

    // Solar Zones check (faster energy regen, slight heat risk)
    pl.inSolarZone = false;
    for (const z of state.solarZones) {
      z.phase += dt * 1.4;
      if (dist(pl.x, pl.y, z.x, z.y) < z.radius) {
        pl.inSolarZone = true;
      }
    }

    // Solar Flare State Machine
    const sol = state.solar;
    sol.timer -= dt;
    if (sol.overloadWarnCd > 0) sol.overloadWarnCd -= dt;

    if (sol.phase === 'calm' && sol.timer <= 0) {
      sol.phase = 'warning';
      sol.timer = 9;
      addToast('Napvihar közeleg! Bújj nagy aszteroida mögé vagy kapcsold ki a rendszereket [2][3]!', 'warn');
      audio.playWarning(true);
    } else if (sol.phase === 'warning' && sol.timer <= 0) {
      sol.phase = 'active';
      sol.timer = sol.duration + Math.min(5, state.cycle * 0.8);
      addToast('NAPVIHAR! Energiarendszerek veszélyben!', 'danger');
      audio.playWarning(true);
    } else if (sol.phase === 'active' && sol.timer <= 0) {
      sol.phase = 'calm';
      sol.timer = Math.max(18, (34 - state.cycle * 1.8) * state.preset.stormIntervalMult);
      state.stormsSurvived += 1;
      addToast('A napvihar elvonult.', 'good');
    }

    pl.inShadow = isInAsteroidShadow(pl.x, pl.y);

    // Shield upkeep
    if (pl.shieldActive) {
      if (!state.systems.shieldMod || pl.energy <= 0.5) {
        pl.shieldActive = false;
        audio.playToggle(false);
      } else {
        pl.energy = Math.max(0, pl.energy - 6.8 * dt);
      }
    }

    // Energy Recharge / Drain
    let energyRate = 4.6 * state.preset.energyRegenMult;
    if (pl.inSolarZone) energyRate += 9.5;
    if (!pl.thrusting) energyRate += 2.2;
    if (state.systems.o2Synth) energyRate -= 1.65;
    if (state.systems.sensors) energyRate -= 0.7;
    if (state.systems.shieldMod) energyRate -= 0.6;
    if (pl.beaming) energyRate -= 5.8;

    pl.energy = clamp(pl.energy + energyRate * dt, 0, 100);

    // Solar flare overload penalty
    if (sol.phase === 'active' && !pl.inShadow) {
      const activeNonEssential = (state.systems.shieldMod ? 1 : 0) + (state.systems.sensors ? 1 : 0);
      if (activeNonEssential > 0 || pl.shieldActive) {
        const overload = (activeNonEssential * 5.2 + (pl.shieldActive ? 6.5 : 0)) * dt;
        pl.energy = Math.max(0, pl.energy - overload);
        if (pl.energy < 14) {
          pl.hull = Math.max(0, pl.hull - (2.4 + activeNonEssential * 1.6) * dt);
          state.shake = Math.max(state.shake, 3.5);
          state.damageFlash = Math.max(state.damageFlash, 0.25);
          if (sol.overloadWarnCd <= 0) {
            addToast('Túlterhelés! Kapcsold ki a Pajzs/Szenzor modult [2][3]!', 'danger');
            audio.playWarning(true);
            sol.overloadWarnCd = 3.5;
          }
          if (pl.hull <= 0) {
            triggerGameOver('Napvihar túlterhelés megsemmisítette a burkolatot');
            return;
          }
        }
      }
    }

    // Oxygen Drain & Breach effect
    const breach = pl.hull < pl.maxHull * 0.5;
    let o2Rate = -2.25 * getO2DrainMult();
    if (breach) {
      o2Rate -= 1.9 * (1 - pl.hull / (pl.maxHull * 0.5));
      pl.breachTimer -= dt;
      if (pl.breachTimer <= 0) {
        pl.breachTimer = rand(0.12, 0.26);
        spawnPickupParticle(pl.x + rand(-8, 8), pl.y + rand(-8, 8), rand(-35, 35), rand(-35, 35), '#67e8f9', 0.4, 2);
      }
    }
    if (state.systems.o2Synth && pl.energy > 3) {
      o2Rate += 1.05 + state.upgrades.o2Filter * 0.22;
    }
    pl.oxygen = clamp(pl.oxygen + o2Rate * dt, 0, 100);

    if (pl.oxygen <= 22 || pl.hull <= pl.maxHull * 0.25) {
      audio.playWarning(pl.oxygen <= 12 || pl.hull <= pl.maxHull * 0.15);
    }

    if (pl.oxygen <= 0) {
      triggerGameOver('Elfogyott az oxigén');
      return;
    }
    if (pl.hull <= 0) {
      triggerGameOver('Megsemmisült a burkolat');
      return;
    }

    // --- Salvage Beam ---
    const wantsBeam = keys.has('Space') || mouse.down;
    pl.beaming = wantsBeam && pl.energy > 1.5;
    state.beamTarget = null;

    if (pl.beaming) {
      const range = getSalvageRange();
      const power = getSalvagePower();
      let best = null;
      let bestScore = range;

      // Priority 1: Drones inside range
      for (const dr of state.drones) {
        const d = dist(pl.x, pl.y, dr.x, dr.y);
        if (d < range && d * 0.8 < bestScore) {
          bestScore = d * 0.8;
          best = { type: 'drone', obj: dr };
        }
      }
      // Priority 2: Wrecks
      if (!best) {
        for (const w of state.wrecks) {
          const d = dist(pl.x, pl.y, w.x, w.y);
          if (d < range && d < bestScore) {
            bestScore = d;
            best = { type: 'wreck', obj: w };
          }
        }
      }
      // Priority 3: Ore-bearing asteroids
      if (!best) {
        for (const a of state.asteroids) {
          if (!a.oreType || a.oreLeft <= 0) continue;
          const d = dist(pl.x, pl.y, a.x, a.y) - a.radius;
          if (d < range && d < bestScore) {
            bestScore = d;
            best = { type: 'asteroid', obj: a };
          }
        }
      }

      if (best) {
        state.beamTarget = best;
        const obj = best.obj;
        const dx = pl.x - obj.x;
        const dy = pl.y - obj.y;
        const d = Math.max(1, Math.hypot(dx, dy));

        if (best.type === 'wreck') {
          const pull = (150 + 75 * power) * dt;
          obj.vx += (dx / d) * pull * 1.4;
          obj.vy += (dy / d) * pull * 1.4;
          if (Math.random() < 0.35) {
            spawnPickupParticle(obj.x, obj.y, (dx / d) * 140, (dy / d) * 140, '#7dd3fc', 0.25, 2.2);
          }
        } else if (best.type === 'asteroid') {
          obj.oreLeft -= 6.8 * power * dt;
          if (Math.random() < 0.28) {
            spawnPickupParticle(
              obj.x + (dx / d) * obj.radius * 0.8,
              obj.y + (dy / d) * obj.radius * 0.8,
              (dx / d) * 165,
              (dy / d) * 165,
              obj.oreType === 'o2' ? '#22d3ee' : '#fbbf24',
              0.3,
              2.5
            );
          }
          if (obj.oreLeft <= 0) {
            const reward = obj.sizeType === 'large' ? 14 : 9;
            if (obj.oreType === 'o2') {
              pl.oxygen = Math.min(100, pl.oxygen + 22);
              addFloater(pl.x, pl.y - 24, '+22% O₂', '#22d3ee');
              audio.playPickup('o2');
            } else {
              pl.scrap += reward;
              state.totalScrapCollected += reward;
              addFloater(pl.x, pl.y - 24, `+${reward}◈`, '#fde68a');
              audio.playPickup('scrap');
            }
            obj.oreType = null;
          }
        } else if (best.type === 'drone') {
          obj.hp -= 26 * power * dt;
          obj.hitFlash = 0.12;
          // Push drone back slightly
          obj.vx -= (dx / d) * 90 * dt;
          obj.vy -= (dy / d) * 90 * dt;
          if (Math.random() < 0.4) {
            spawnPickupParticle(obj.x, obj.y, rand(-70, 70), rand(-70, 70), '#f43f5e', 0.22, 2.5);
          }
          if (obj.hp <= 0) {
            destroyDrone(obj);
          }
        }
      }
    }

    // --- Wrecks Update & Pickup ---
    for (let i = state.wrecks.length - 1; i >= 0; i--) {
      const w = state.wrecks[i];
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.vx *= Math.pow(0.85, dt);
      w.vy *= Math.pow(0.85, dt);
      w.rot += w.vrot * dt;
      w.pulse += dt * 3;

      const d = dist(pl.x, pl.y, w.x, w.y);
      if (d < pl.radius + w.radius + 8) {
        if (w.kind === 'scrap') {
          pl.scrap += w.amount;
          state.totalScrapCollected += w.amount;
          addFloater(w.x, w.y - 10, `+${w.amount}◈`, '#fde68a');
        } else if (w.kind === 'fuel') {
          pl.fuel = Math.min(100, pl.fuel + w.amount);
          addFloater(w.x, w.y - 10, `+${w.amount}% ÜZ`, '#fbbf24');
        } else {
          pl.oxygen = Math.min(100, pl.oxygen + w.amount);
          addFloater(w.x, w.y - 10, `+${w.amount}% O₂`, '#22d3ee');
        }
        audio.playPickup(w.kind);
        state.wrecks.splice(i, 1);
      } else if (d > WORLD_RADIUS * 0.72) {
        state.wrecks.splice(i, 1);
      }
    }

    // --- Asteroids Update & Collisions ---
    for (let i = state.asteroids.length - 1; i >= 0; i--) {
      const a = state.asteroids[i];
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rot += a.vrot * dt;

      const d = dist(pl.x, pl.y, a.x, a.y);
      if (d < pl.radius + a.radius) {
        const nx = (pl.x - a.x) / Math.max(1, d);
        const ny = (pl.y - a.y) / Math.max(1, d);
        const overlap = pl.radius + a.radius - d;
        pl.x += nx * overlap;
        pl.y += ny * overlap;

        const relVx = pl.vx - a.vx;
        const relVy = pl.vy - a.vy;
        const impact = Math.hypot(relVx, relVy);
        pl.vx = nx * Math.max(110, impact * 0.65);
        pl.vy = ny * Math.max(110, impact * 0.65);

        if (pl.invuln <= 0) {
          pl.invuln = 0.42;
          const baseDmg = (a.sizeType === 'large' ? 18 : a.sizeType === 'medium' ? 12 : 7) + Math.min(12, impact * 0.04);
          if (pl.shieldActive) {
            pl.energy = Math.max(0, pl.energy - baseDmg * 0.9);
            audio.playShieldHit();
            addFloater(pl.x, pl.y - 24, 'ELHÁRÍTVA', '#c4b5fd');
            state.shake = Math.max(state.shake, 4);
          } else {
            pl.hull = Math.max(0, pl.hull - baseDmg);
            audio.playImpact(clamp(baseDmg / 24, 0.3, 1));
            state.shake = Math.max(state.shake, 8 + baseDmg * 0.35);
            state.damageFlash = 0.85;
            addFloater(pl.x, pl.y - 24, `-${Math.round(baseDmg)} BK`, '#fda4af');
            for (let s = 0; s < 14; s++) {
              const sa = Math.atan2(ny, nx) + rand(-1.2, 1.2);
              spawnPickupParticle(
                pl.x - nx * pl.radius,
                pl.y - ny * pl.radius,
                Math.cos(sa) * rand(50, 180),
                Math.sin(sa) * rand(50, 180),
                '#fbbf24',
                rand(0.25, 0.55),
                2.8
              );
            }
            if (pl.hull <= 0) {
              triggerGameOver('Aszteroida-ütközés megsemmisítette a burkolatot');
              return;
            }
          }
          // Large asteroids can split on very hard impact
          if (a.sizeType === 'large' && impact > 175) {
            for (let c = 0; c < 2; c++) {
              state.asteroids.push({
                x: a.x + rand(-20, 20),
                y: a.y + rand(-20, 20),
                vx: a.vx + rand(-55, 55),
                vy: a.vy + rand(-55, 55),
                rot: rand(0, Math.PI * 2),
                vrot: rand(-1.2, 1.2),
                radius: rand(22, 30),
                sizeType: 'medium',
                hp: 45,
                poly: makeAsteroidPoly(26, 8),
                oreType: Math.random() < 0.5 ? 'scrap' : null,
                oreLeft: 9,
                tint: '#3b4252',
              });
            }
            state.asteroids.splice(i, 1);
            continue;
          }
        }
      } else if (d > WORLD_RADIUS * 0.78) {
        state.asteroids.splice(i, 1);
      }
    }

    // --- Scavenger Drones AI ---
    state.droneSpawnTimer -= dt;
    const maxDrones = Math.min(6, Math.floor(state.cycle * 0.85) + 1);
    if (state.droneSpawnTimer <= 0 && state.drones.length < maxDrones) {
      state.drones.push(spawnDrone(pl.x, pl.y));
      addToast('Foszlány-drón észlelve!', 'warn');
      state.droneSpawnTimer = Math.max(12, 26 - state.cycle * 2);
    }

    for (let i = state.drones.length - 1; i >= 0; i--) {
      const dr = state.drones[i];
      dr.wobble += dt * 4;
      if (dr.hitFlash > 0) dr.hitFlash -= dt;
      if (dr.stealCooldown > 0) dr.stealCooldown -= dt;

      const dx = pl.x - dr.x;
      const dy = pl.y - dr.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      dr.angle = Math.atan2(dy, dx);

      const droneSpeed = 108 + state.cycle * 8;
      dr.vx += (dx / d) * droneSpeed * 1.4 * dt;
      dr.vy += (dy / d) * droneSpeed * 1.4 * dt;
      const sp = Math.hypot(dr.vx, dr.vy);
      if (sp > droneSpeed) {
        dr.vx = (dr.vx / sp) * droneSpeed;
        dr.vy = (dr.vy / sp) * droneSpeed;
      }
      dr.x += dr.vx * dt;
      dr.y += dr.vy * dt;

      if (d < pl.radius + dr.radius + 4) {
        if (pl.shieldActive) {
          destroyDrone(dr);
          audio.playShieldHit();
          continue;
        }
        if (dr.stealCooldown <= 0) {
          dr.stealCooldown = 1.25;
          pl.hull = Math.max(0, pl.hull - 9);
          const stolen = Math.min(pl.scrap, 3);
          pl.scrap -= stolen;
          state.shake = Math.max(state.shake, 7);
          state.damageFlash = 0.7;
          audio.playImpact(0.65);
          addFloater(pl.x, pl.y - 26, stolen > 0 ? `-9 BK / -${stolen}◈` : '-9 BK', '#fb7185');
          // Bounce drone away
          dr.vx = -(dx / d) * 190;
          dr.vy = -(dy / d) * 190;
          if (pl.hull <= 0) {
            triggerGameOver('Foszlány-drón támadása megsemmisítette a hajót');
            return;
          }
        }
      }
    }

    // --- Maintain World Density around Player ---
    while (state.asteroids.length < 36) {
      state.asteroids.push(spawnAsteroid(pl.x, pl.y, Math.max(viewW, viewH) * 0.65, WORLD_RADIUS * 0.68));
    }
    const targetWrecks = Math.round(24 * state.preset.wreckDensityMult);
    while (state.wrecks.length < targetWrecks) {
      state.wrecks.push(spawnWreck(pl.x, pl.y, Math.max(viewW, viewH) * 0.58, WORLD_RADIUS * 0.64));
    }
    for (let i = state.solarZones.length - 1; i >= 0; i--) {
      if (dist(pl.x, pl.y, state.solarZones[i].x, state.solarZones[i].y) > WORLD_RADIUS * 0.85) {
        state.solarZones.splice(i, 1);
      }
    }
    while (state.solarZones.length < state.preset.solarZoneCount) {
      state.solarZones.push(spawnSolarZone(pl.x, pl.y, 700, 1900));
    }

    // --- Particles & Floaters ---
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i--) {
      const f = state.floaters[i];
      f.y += f.vy * dt;
      f.life -= dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }

    // Update procedural audio loops
    audio.updateLoops(pl.thrusting ? 1 : 0, pl.boosting, pl.beaming, pl.shieldActive);
  }

  function destroyDrone(dr) {
    const idx = state.drones.indexOf(dr);
    if (idx === -1) return;
    state.drones.splice(idx, 1);
    state.dronesDestroyed += 1;
    audio.playDroneDestroy();
    state.shake = Math.max(state.shake, 5);
    for (let i = 0; i < 18; i++) {
      const a = rand(0, Math.PI * 2);
      spawnPickupParticle(dr.x, dr.y, Math.cos(a) * rand(40, 170), Math.sin(a) * rand(40, 170), i % 2 === 0 ? '#f97316' : '#fbbf24', rand(0.28, 0.65), 3);
    }
    // Drop scrap wreck
    state.wrecks.push({
      x: dr.x,
      y: dr.y,
      vx: rand(-25, 25),
      vy: rand(-25, 25),
      rot: rand(0, Math.PI * 2),
      vrot: rand(-1, 1),
      radius: 13,
      kind: 'scrap',
      shape: 'crate',
      amount: Math.round(rand(7, 13)),
      pulse: 0,
    });
    addFloater(dr.x, dr.y - 12, 'DRÓN MEGSEMMISÍTVE', '#fbbf24');
  }

  // --- Rendering ---
  function drawBackground(camX, camY) {
    ctx.fillStyle = '#040812';
    ctx.fillRect(0, 0, viewW, viewH);

    // Subtle nebulae
    for (const n of nebulae) {
      const nx = n.x * viewW - ((camX * 0.04) % viewW);
      const ny = n.y * viewH - ((camY * 0.04) % viewH);
      const g = ctx.createRadialGradient(nx, ny, 20, nx, ny, n.r);
      g.addColorStop(0, n.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(nx, ny, n.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Parallax starfield
    const t = performance.now() * 0.001;
    for (const s of stars) {
      let sx = (s.x * viewW - camX * s.depth) % viewW;
      let sy = (s.y * viewH - camY * s.depth) % viewH;
      if (sx < 0) sx += viewW;
      if (sy < 0) sy += viewH;
      const tw = 0.72 + Math.sin(t * 2 + s.twinkle) * 0.28;
      ctx.globalAlpha = s.alpha * tw;
      ctx.fillStyle = s.hue;
      ctx.fillRect(sx, sy, s.size, s.size);
    }
    ctx.globalAlpha = 1;

    // Drifting dust motes
    for (const d of dust) {
      let dx = (d.x * viewW - camX * d.speed) % viewW;
      let dy = (d.y * viewH - camY * d.speed) % viewH;
      if (dx < 0) dx += viewW;
      if (dy < 0) dy += viewH;
      ctx.globalAlpha = d.alpha;
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function render() {
    const pl = state ? state.player : { x: 0, y: 0, angle: -Math.PI / 2 };
    const shakeX = state && state.shake > 0 ? rand(-state.shake, state.shake) : 0;
    const shakeY = state && state.shake > 0 ? rand(-state.shake, state.shake) : 0;
    const camX = pl.x + shakeX;
    const camY = pl.y + shakeY;

    drawBackground(camX, camY);

    if (!state) return;

    ctx.save();
    ctx.translate(viewW / 2 - camX, viewH / 2 - camY);

    // Solar energy recharge zones
    for (const z of state.solarZones) {
      if (dist(pl.x, pl.y, z.x, z.y) > Math.max(viewW, viewH) + z.radius) continue;
      const pulse = 0.88 + Math.sin(z.phase) * 0.12;
      const g = ctx.createRadialGradient(z.x, z.y, 12, z.x, z.y, z.radius * pulse);
      g.addColorStop(0, 'rgba(251, 191, 36, 0.24)');
      g.addColorStop(0.6, 'rgba(167, 139, 250, 0.11)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(251, 191, 36, 0.26)';
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Draw asteroid shadow cones during solar storm warning / active
    if (state.solar.phase === 'warning' || state.solar.phase === 'active') {
      const sunDx = Math.cos(STORM_ANGLE);
      const sunDy = Math.sin(STORM_ANGLE);
      const rayX = -sunDx;
      const rayY = -sunDy;
      const perpX = -rayY;
      const perpY = rayX;
      for (const a of state.asteroids) {
        if (a.sizeType !== 'large') continue;
        if (dist(pl.x, pl.y, a.x, a.y) > Math.max(viewW, viewH) + 360) continue;
        const len = a.radius * 7.2;
        ctx.fillStyle = state.solar.phase === 'active' ? 'rgba(6, 78, 59, 0.34)' : 'rgba(15, 23, 42, 0.45)';
        ctx.beginPath();
        ctx.moveTo(a.x + perpX * a.radius * 0.96, a.y + perpY * a.radius * 0.96);
        ctx.lineTo(a.x + rayX * len + perpX * a.radius * 0.96, a.y + rayY * len + perpY * a.radius * 0.96);
        ctx.lineTo(a.x + rayX * len - perpX * a.radius * 0.96, a.y + rayY * len - perpY * a.radius * 0.96);
        ctx.lineTo(a.x - perpX * a.radius * 0.96, a.y - perpY * a.radius * 0.96);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Salvage range faint circle when beaming
    if (pl.beaming) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(pl.x, pl.y, getSalvageRange(), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Wrecks
    for (const w of state.wrecks) {
      if (dist(pl.x, pl.y, w.x, w.y) > Math.max(viewW, viewH) + 80) continue;
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.rotate(w.rot);

      const glowColor = w.kind === 'o2' ? '#22d3ee' : w.kind === 'fuel' ? '#f59e0b' : '#fbbf24';
      const glowAlpha = 0.28 + Math.sin(w.pulse) * 0.14;
      ctx.fillStyle = glowColor;
      ctx.globalAlpha = glowAlpha;
      ctx.beginPath();
      ctx.arc(0, 0, w.radius + 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      if (w.shape === 'crate') {
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = glowColor;
        ctx.lineWidth = 2;
        ctx.fillRect(-10, -10, 20, 20);
        ctx.strokeRect(-10, -10, 20, 20);
        ctx.fillStyle = glowColor;
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(w.kind === 'o2' ? 'O2' : w.kind === 'fuel' ? 'ÜZ' : '◈', 0, 1);
      } else {
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = glowColor;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-16, -7);
        ctx.lineTo(14, -10);
        ctx.lineTo(17, 6);
        ctx.lineTo(-10, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = glowColor;
        ctx.beginPath();
        ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Asteroids
    for (const a of state.asteroids) {
      if (dist(pl.x, pl.y, a.x, a.y) > Math.max(viewW, viewH) + a.radius + 60) continue;
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.rot);

      ctx.fillStyle = a.tint;
      ctx.strokeStyle = a.sizeType === 'large' ? '#64748b' : '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      a.poly.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing ore veins
      if (a.oreType && a.oreLeft > 0) {
        const oc = a.oreType === 'o2' ? '#22d3ee' : '#fbbf24';
        ctx.strokeStyle = oc;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-a.radius * 0.35, -a.radius * 0.15);
        ctx.lineTo(a.radius * 0.08, a.radius * 0.22);
        ctx.lineTo(a.radius * 0.4, -a.radius * 0.08);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Drones
    for (const dr of state.drones) {
      ctx.save();
      ctx.translate(dr.x, dr.y);
      ctx.rotate(dr.angle);

      // Hostile glow
      ctx.fillStyle = 'rgba(244, 63, 94, 0.24)';
      ctx.beginPath();
      ctx.arc(0, 0, dr.radius + 7 + Math.sin(dr.wobble) * 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = dr.hitFlash > 0 ? '#fecdd3' : '#1e293b';
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-9, -10);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-9, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(3, 0, 3, 0, Math.PI * 2);
      ctx.fill();

      // Health bar if damaged
      if (dr.hp < dr.maxHp) {
        ctx.rotate(-dr.angle);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(-14, -22, 28, 4);
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(-14, -22, 28 * clamp(dr.hp / dr.maxHp, 0, 1), 4);
      }
      ctx.restore();
    }

    // Salvage Beam Tether
    if (pl.beaming && state.beamTarget) {
      const target = state.beamTarget.obj;
      const beamColor = state.beamTarget.type === 'drone' ? '#fb7185' : '#38bdf8';
      ctx.save();
      ctx.strokeStyle = beamColor;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(pl.x, pl.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();

      ctx.globalAlpha = 0.92;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = -performance.now() * 0.08;
      ctx.beginPath();
      ctx.moveTo(pl.x, pl.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Particles
    for (const p of state.particles) {
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Player Spacecraft (modular design)
    ctx.save();
    ctx.translate(pl.x, pl.y);
    ctx.rotate(pl.angle);

    // Thruster glow cone when moving
    if (pl.thrusting) {
      const flameLen = pl.boosting ? 30 + Math.random() * 14 : 18 + Math.random() * 8;
      const fg = ctx.createLinearGradient(-14, 0, -14 - flameLen, 0);
      fg.addColorStop(0, pl.boosting ? '#e0f2fe' : '#fde047');
      fg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-13, -7);
      ctx.lineTo(-14 - flameLen, 0);
      ctx.lineTo(-13, 7);
      ctx.closePath();
      ctx.fill();
    }

    // Modular side wings
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, -16);
    ctx.lineTo(6, -9);
    ctx.lineTo(-12, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-10, 16);
    ctx.lineTo(6, 9);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Main fuselage
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-4, -10);
    ctx.lineTo(-14, -7);
    ctx.lineTo(-14, 7);
    ctx.lineTo(-4, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cockpit canopy
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.ellipse(5, 0, 6.5, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shield bubble
    if (pl.shieldActive) {
      ctx.strokeStyle = '#a78bfa';
      ctx.fillStyle = 'rgba(139, 92, 246, 0.16)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, pl.radius + 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Floating world labels
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    for (const f of state.floaters) {
      ctx.globalAlpha = clamp(f.life, 0, 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    renderRadar();
  }

  function renderRadar() {
    const rw = radarCanvas.width;
    const rh = radarCanvas.height;
    const cx = rw / 2;
    const cy = rh / 2;
    const r = rw / 2 - 4;
    const range = getSensorRange();

    radarCtx.clearRect(0, 0, rw, rh);
    radarCtx.fillStyle = 'rgba(4, 12, 26, 0.92)';
    radarCtx.beginPath();
    radarCtx.arc(cx, cy, r, 0, Math.PI * 2);
    radarCtx.fill();

    // Rings
    radarCtx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
    radarCtx.lineWidth = 1;
    for (const mult of [0.33, 0.66, 1]) {
      radarCtx.beginPath();
      radarCtx.arc(cx, cy, r * mult, 0, Math.PI * 2);
      radarCtx.stroke();
    }

    if (!state) return;
    const pl = state.player;
    const scale = r / range;

    // Wrecks
    for (const w of state.wrecks) {
      const dx = (w.x - pl.x) * scale;
      const dy = (w.y - pl.y) * scale;
      if (Math.hypot(dx, dy) > r) continue;
      radarCtx.fillStyle = w.kind === 'o2' ? '#22d3ee' : w.kind === 'fuel' ? '#f59e0b' : '#fde047';
      radarCtx.fillRect(cx + dx - 1.5, cy + dy - 1.5, 3, 3);
    }
    // Large asteroids
    for (const a of state.asteroids) {
      if (a.sizeType !== 'large') continue;
      const dx = (a.x - pl.x) * scale;
      const dy = (a.y - pl.y) * scale;
      if (Math.hypot(dx, dy) > r) continue;
      radarCtx.fillStyle = '#64748b';
      radarCtx.beginPath();
      radarCtx.arc(cx + dx, cy + dy, 2.5, 0, Math.PI * 2);
      radarCtx.fill();
    }
    // Drones
    for (const dr of state.drones) {
      const dx = (dr.x - pl.x) * scale;
      const dy = (dr.y - pl.y) * scale;
      if (Math.hypot(dx, dy) > r) continue;
      radarCtx.fillStyle = '#f43f5e';
      radarCtx.beginPath();
      radarCtx.arc(cx + dx, cy + dy, 3, 0, Math.PI * 2);
      radarCtx.fill();
    }
    // Player center dot
    radarCtx.fillStyle = '#e0f2fe';
    radarCtx.beginPath();
    radarCtx.arc(cx, cy, 3, 0, Math.PI * 2);
    radarCtx.fill();
  }

  // --- HUD Update ---
  function updateHUD() {
    if (!state) return;
    const pl = state.player;
    const o2 = Math.round(pl.oxygen);
    const fuel = Math.round(pl.fuel);
    const energy = Math.round(pl.energy);
    const hull = Math.round(pl.hull);
    const hullPct = (pl.hull / pl.maxHull) * 100;

    ui.valO2.textContent = `${o2}%`;
    ui.valFuel.textContent = `${fuel}%`;
    ui.valEnergy.textContent = `${energy}%`;
    ui.valHull.textContent = `${hull}/${pl.maxHull}`;
    ui.barO2.style.width = `${clamp(o2, 0, 100)}%`;
    ui.barFuel.style.width = `${clamp(fuel, 0, 100)}%`;
    ui.barEnergy.style.width = `${clamp(energy, 0, 100)}%`;
    ui.barHull.style.width = `${clamp(hullPct, 0, 100)}%`;

    ui.barO2.classList.toggle('critical', o2 < 25);
    ui.barFuel.classList.toggle('critical', fuel < 20);
    ui.barEnergy.classList.toggle('critical', energy < 20);
    ui.barHull.classList.toggle('critical', hullPct < 30);

    ui.noteO2.textContent = hullPct < 50 ? 'Szivárgás! (Burkolat sérült)' : o2 < 25 ? 'Kritikusan alacsony!' : '';
    ui.noteFuel.textContent = fuel <= 1 ? 'Üres! Vész-visszatöltés...' : '';
    ui.noteEnergy.textContent = pl.inSolarZone ? '+ Napelem bónusz aktív' : '';
    ui.noteHull.textContent = hullPct < 30 ? 'Sürgős javítás szükséges!' : '';

    ui.valScrap.textContent = String(Math.floor(pl.scrap));
    ui.valCycle.textContent = String(state.cycle);
    ui.valTime.textContent = formatTime(state.time);
    ui.valDistance.textContent = `${Math.floor(state.distance)} m`;
    ui.valDrones.textContent = String(state.drones.length);

    // Status badge
    const isCrit = o2 < 25 || hullPct < 30;
    const isWarn = !isCrit && (o2 < 45 || hullPct < 55 || fuel < 22 || state.solar.phase !== 'calm');
    ui.statusBadge.className = `status-badge ${isCrit ? 'crit' : isWarn ? 'warn' : 'ok'}`;
    ui.statusBadge.textContent = isCrit ? 'KRITIKUS' : isWarn ? 'FIGYELEM' : 'STABIL';

    // Critical vignette & flashes
    ui.vignette.classList.toggle('pulse', isCrit);
    ui.damageFlash.style.opacity = String(state.damageFlash);

    // Solar flare wash & banner
    const sol = state.solar;
    ui.solarWash.style.opacity = sol.phase === 'active' ? (pl.inShadow ? '0.28' : '0.88') : sol.phase === 'warning' ? '0.18' : '0';
    ui.solarBanner.classList.toggle('hidden', sol.phase === 'calm');
    ui.solarBanner.classList.toggle('active', sol.phase === 'active');
    if (sol.phase === 'warning') {
      ui.solarBannerText.textContent = 'Napvihar közeleg!';
      ui.solarBannerTimer.textContent = `${Math.ceil(sol.timer)}s`;
    } else if (sol.phase === 'active') {
      ui.solarBannerText.textContent = pl.inShadow ? 'NAPVIHAR — Árnyékban vagy' : 'NAPVIHAR AKTÍV!';
      ui.solarBannerTimer.textContent = `${Math.ceil(sol.timer)}s`;
    }
    ui.shadowBadge.classList.toggle('hidden', !(sol.phase !== 'calm' && pl.inShadow));

    // Systems toggles
    const setSysBtn = (btn, active) => {
      btn.classList.toggle('active', active);
      btn.querySelector('.sys-state').textContent = active ? 'BE' : 'KI';
    };
    setSysBtn(ui.sysO2, state.systems.o2Synth);
    setSysBtn(ui.sysShield, state.systems.shieldMod);
    setSysBtn(ui.sysSensors, state.systems.sensors);

    ui.btnShieldToggle.classList.toggle('on', pl.shieldActive);
    ui.shieldStatusText.textContent = pl.shieldActive ? 'BE' : 'KI';
    ui.salvagePill.classList.toggle('on', pl.beaming);
    ui.salvageStatusText.textContent = pl.beaming ? 'AKTÍV' : 'KÉSZ';

    ui.btnRepair.classList.toggle('disabled', pl.scrap < REPAIR_COST || pl.hull >= pl.maxHull);

    // Upgrade affordable indicator
    const anyAffordable = UPGRADE_DEFS.some((d) => state.upgrades[d.id] < d.maxLevel && pl.scrap >= getUpgradeCost(d));
    ui.upgradeDot.classList.toggle('hidden', !anyAffordable);
  }

  // --- Main Loop ---
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    if (mode === 'playing') {
      update(dt);
      updateHUD();
    }
    render();
    rafId = requestAnimationFrame(loop);
  }

  // --- Event Listeners ---
  window.addEventListener('resize', resize);

  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);

    if (e.repeat) return;

    if (e.code === 'KeyM') {
      const muted = audio.toggleMute();
      ui.muteIcon.textContent = muted ? '🔇' : '🔊';
      return;
    }

    if (mode === 'playing') {
      if (e.code === 'KeyE') triggerRepair();
      else if (e.code === 'KeyQ') toggleShield();
      else if (e.code === 'Digit1') toggleSystem('o2Synth');
      else if (e.code === 'Digit2') toggleSystem('shieldMod');
      else if (e.code === 'Digit3') toggleSystem('sensors');
      else if (e.code === 'KeyU') setMode('upgrades');
      else if (e.code === 'KeyP' || e.code === 'Escape') setMode('paused');
    } else if (mode === 'paused') {
      if (e.code === 'KeyP' || e.code === 'Escape') setMode('playing');
    } else if (mode === 'upgrades') {
      if (e.code === 'KeyU' || e.code === 'Escape') setMode('playing');
    }
  });

  window.addEventListener('keyup', (e) => keys.delete(e.code));

  canvas.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0 && mode === 'playing') {
      audio.init();
      mouse.down = true;
    }
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });

  // Preset cards
  document.querySelectorAll('.preset-card').forEach((card) => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.preset-card').forEach((c) => c.classList.remove('selected'));
      card.classList.add('selected');
      selectedPresetId = card.dataset.preset;
    });
  });

  // UI Buttons
  ui.btnStart.addEventListener('click', startGame);
  ui.btnRestart.addEventListener('click', startGame);
  ui.btnRestartPause.addEventListener('click', startGame);
  ui.btnBackMenu.addEventListener('click', () => setMode('menu'));
  ui.btnPause.addEventListener('click', () => setMode(mode === 'paused' ? 'playing' : 'paused'));
  ui.btnResume.addEventListener('click', () => setMode('playing'));
  ui.btnMute.addEventListener('click', () => {
    audio.init();
    const muted = audio.toggleMute();
    ui.muteIcon.textContent = muted ? '🔇' : '🔊';
  });
  ui.btnRepair.addEventListener('click', triggerRepair);
  ui.btnUpgrades.addEventListener('click', () => setMode(mode === 'upgrades' ? 'playing' : 'upgrades'));
  ui.btnCloseUpgrades.addEventListener('click', () => setMode('playing'));
  ui.btnShieldToggle.addEventListener('click', toggleShield);
  ui.sysO2.addEventListener('click', () => toggleSystem('o2Synth'));
  ui.sysShield.addEventListener('click', () => toggleSystem('shieldMod'));
  ui.sysSensors.addEventListener('click', () => toggleSystem('sensors'));

  // Init
  resize();
  initBackdrop();
  lastFrameTime = performance.now();
  rafId = requestAnimationFrame(loop);

  window.addEventListener('beforeunload', () => {
    if (rafId) cancelAnimationFrame(rafId);
  });
})();
