// PIXEL DEVIL — Enhanced scrolling rage platformer engine
(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const VIEW_W = 800;
  const VIEW_H = 448;

  // UI refs
  const hudLevel = document.getElementById('hud-level');
  const hudLevelName = document.getElementById('hud-level-name');
  const hudDeaths = document.getElementById('hud-deaths');
  const hudTime = document.getElementById('hud-time');
  const footerMsg = document.getElementById('footer-msg');
  const modBadges = document.getElementById('mod-badges');
  const scanlines = document.getElementById('scanlines');
  const overlayTitle = document.getElementById('overlay-title');
  const overlaySelect = document.getElementById('overlay-select');
  const overlayVictory = document.getElementById('overlay-victory');
  const levelGrid = document.getElementById('level-grid');
  const titleStats = document.getElementById('title-stats');
  const victoryStats = document.getElementById('victory-stats');

  // Physics constants
  const GRAVITY = 1800;
  const MOVE_SPEED = 265;
  const JUMP_VEL = 605;
  const COYOTE_TIME = 0.095;
  const JUMP_BUFFER = 0.11;
  const PLAYER_W = 20;
  const PLAYER_H = 26;
  const STORAGE_KEY = 'pixel_devil_save_v2';

  const TAUNTS = [
    'NEM VOLT ODAÍRVA!',
    'SEMMI SEM AZ, AMINEK LÁTSZIK.',
    'PRÓBÁLD ÚJRA!',
    'EZT NEM LÁTTAD JÖNNI.',
    'BÍZTÁL A PADLÓBAN?',
    'A TÜSKE ÜDVÖZÖL.',
    'MAJDNEM!',
    'CSAK EGY LÉPÉSSEL ODÉBB...',
    'MÉG EGYET!',
    'HEHEHE.',
    'NEM VOLT CSAPDA. DE.',
  ];

  // Progress / save
  let save = loadSave();
  function loadSave() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            cleared: parsed.cleared || {},
            totalDeaths: parsed.totalDeaths || 0,
            bestTime: parsed.bestTime || null,
            lastLevel: parsed.lastLevel || 0,
          };
        }
      }
    } catch (_) {}
    return { cleared: {}, totalDeaths: 0, bestTime: null, lastLevel: 0 };
  }

  function persistSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch (_) {}
  }

  // Input state
  const keys = { left: false, right: false, jump: false };
  let jumpPressedEdge = false;

  // Game state
  let mode = 'title';
  let currentIdx = 0;
  let totalRunTime = 0;
  let runDeaths = 0;
  let levelTimer = 0;
  let deathTimer = 0;
  let winTimer = 0;
  let shakeTime = 0;
  let shakeMag = 0;
  let hitstop = 0;
  let bannerText = '';
  let bannerTimer = 0;
  let bannerColor = '#ffd447';
  let globalTime = 0;
  let cameraX = 0;
  let worldW = VIEW_W;
  let particles = [];
  let confetti = [];
  let activeCheckpoint = null; // { x, y, gravDir, inverted }

  // Active level runtime entities
  let levelDef = null;
  let blocks = [];
  let spikes = [];
  let saws = [];
  let zones = [];
  let signs = [];
  let checkpoints = [];
  let door = null;
  let fakeDoors = [];
  let player = null;
  let pitMasks = [];
  let freezeTimer = 0;
  let blueprintMode = false;

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function showBanner(text, color = '#ffd447', duration = 1.35) {
    bannerText = text;
    bannerColor = color;
    bannerTimer = duration;
  }

  function triggerShake(mag = 6, dur = 0.16) {
    shakeMag = Math.max(shakeMag, mag);
    shakeTime = Math.max(shakeTime, dur);
  }

  function spawnParticles(x, y, color, count = 14, speed = 220) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.9) * speed;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 60,
        size: 3 + Math.floor(Math.random() * 5),
        color,
        life: 0.35 + Math.random() * 0.45,
        maxLife: 0.8,
        gravity: 650,
      });
    }
  }

  function spawnConfetti() {
    confetti = [];
    const colors = ['#ff4769', '#ffd447', '#38f2ff', '#4dff9e', '#c084fc', '#fff'];
    for (let i = 0; i < 95; i++) {
      confetti.push({
        x: Math.random() * VIEW_W,
        y: -Math.random() * 200,
        vx: (Math.random() - 0.5) * 90,
        vy: 80 + Math.random() * 140,
        size: 4 + Math.floor(Math.random() * 5),
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI,
      });
    }
  }

  function loadLevel(idx, showIntro = true, fullReset = false) {
    currentIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
    save.lastLevel = currentIdx;
    persistSave();

    const changingLevel = !levelDef || levelDef.id !== LEVELS[currentIdx].id || fullReset;
    if (changingLevel) {
      activeCheckpoint = null;
    }

    levelDef = LEVELS[currentIdx];
    worldW = (levelDef.cols || COLS) * TILE;
    levelTimer = 0;
    deathTimer = 0;
    winTimer = 0;
    freezeTimer = 0;
    particles = [];
    pitMasks = [];

    // Clone blocks (keep traps visually identical to normal bricks!)
    blocks = levelDef.blocks.map((b) => ({
      ...b,
      origX: b.x,
      origY: b.y,
      solid: !b.hidden && !b.fake,
      revealed: !b.hidden,
      broken: false,
      state: 'idle', // idle | shaking | falling | moving | gone
      timer: 0,
      vy: 0,
      moveDone: false,
      springUsed: false,
      stickyUsed: false,
      oscT: b.oscillate ? b.oscillate.phase || 0 : 0,
      dxFrame: 0,
      dyFrame: 0,
    }));

    // Auto-mask ALL gaps/pits in rows 11..13 cell-by-cell so not even sub-floor cutouts show!
    const totalCols = levelDef.cols || COLS;
    for (let col = 1; col < totalCols - 1; col++) {
      for (let row = 11; row < ROWS; row++) {
        const cx = col * TILE + TILE / 2;
        const cy = row * TILE + TILE / 2;
        let covered = false;
        for (const b of blocks) {
          if (b.hidden) continue;
          if (cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h) {
            covered = true;
            break;
          }
        }
        if (!covered) {
          pitMasks.push({
            col,
            x: col * TILE,
            y: row * TILE,
            w: TILE,
            h: TILE,
            broken: false,
            breakAnim: 0,
          });
        }
      }
    }

    // Clone spikes — ALL traps stay completely hidden until triggered!
    spikes = levelDef.spikes.map((s) => ({
      ...s,
      origX: s.x,
      origY: s.y,
      active: false,
      popAnim: 0,
      falling: false,
      fallDelayTimer: -1,
      moveTriggered: false,
      moveDone: false,
      vy: 0,
    }));

    // Clone saws — ALL saws stay completely hidden until activated!
    saws = (levelDef.saws || []).map((sw) => ({
      ...sw,
      x1: sw.x,
      y1: sw.y,
      x2: sw.x2 !== undefined ? sw.x2 : sw.x,
      y2: sw.y2 !== undefined ? sw.y2 : sw.y,
      t: sw.phase || 0,
      angle: 0,
      active: false,
      popScale: 0,
      rushing: false,
      rushDone: false,
    }));

    // Clone zones (stealth by default — no spoiling outline!)
    zones = (levelDef.zones || []).map((z) => ({
      ...z,
      stealth: z.stealth !== undefined ? z.stealth : true,
      cooldown: 0,
    }));

    signs = levelDef.signs || [];

    // Checkpoints
    checkpoints = (levelDef.checkpoints || []).map((cp) => ({
      x: cp.tx * TILE,
      y: cp.ty * TILE,
      w: 24,
      h: 40,
      activated: activeCheckpoint ? Math.abs(activeCheckpoint.x - cp.tx * TILE) < 4 : false,
      gravDir: cp.gravDir || 1,
      inverted: !!cp.inverted,
    }));

    // Real door
    door = {
      x: levelDef.door.tx * TILE,
      y: levelDef.door.ty * TILE,
      w: 30,
      h: 48,
      targetX: levelDef.door.tx * TILE,
      targetY: levelDef.door.ty * TILE,
      dodgeTriggers: (levelDef.door.dodgeTriggers || []).map((d) => ({ ...d, used: false })),
      pulse: 0,
    };

    // Fake doors (identical appearance to real door!)
    fakeDoors = (levelDef.fakeDoors || []).map((fd) => ({
      x: fd.tx * TILE,
      y: fd.ty * TILE,
      w: 30,
      h: 48,
      msg: fd.msg || 'ÁTVERÉS!',
      triggered: false,
    }));

    // Spawn position (checkpoint or level spawn)
    const sx = activeCheckpoint ? activeCheckpoint.x : levelDef.spawn.tx * TILE + (TILE - PLAYER_W) / 2;
    const sy = activeCheckpoint ? activeCheckpoint.y : levelDef.spawn.ty * TILE + (TILE - PLAYER_H);

    player = {
      x: sx,
      y: sy,
      w: PLAYER_W,
      h: PLAYER_H,
      vx: 0,
      vy: 0,
      facing: 1,
      gravDir: activeCheckpoint ? activeCheckpoint.gravDir : (levelDef.startGrav || 1),
      inverted: activeCheckpoint ? activeCheckpoint.inverted : !!levelDef.startInverted,
      onGround: false,
      coyote: 0,
      jumpBuf: 0,
      dead: false,
      won: false,
      walkAnim: 0,
      squashX: 1,
      squashY: 1,
    };

    // Snap camera immediately to player
    cameraX = Math.max(0, Math.min(worldW - VIEW_W, player.x + player.w / 2 - VIEW_W * 0.35));

    updateHUD();
    updateModBadges();

    if (showIntro && levelDef.intro) {
      showBanner(levelDef.intro, levelDef.palette.accent, 1.5);
    }
    footerMsg.textContent = `HOSSZ: ${levelDef.cols || COLS} BLOKK · ${activeCheckpoint ? 'CHECKPOINT MENTVE' : 'NINCS KEGYELEM.'}`;
  }

  function updateHUD() {
    if (!levelDef) return;
    hudLevel.textContent = `PÁLYA ${String(levelDef.id).padStart(2, '0')}/${LEVELS.length}`;
    hudLevelName.textContent = levelDef.name;
    hudDeaths.textContent = runDeaths;
    hudTime.textContent = formatTime(totalRunTime);
  }

  function updateModBadges() {
    modBadges.innerHTML = '';
    if (!player || mode !== 'playing') return;
    if (player.inverted) {
      const el = document.createElement('div');
      el.className = 'mod-pill';
      el.textContent = '⇄ FORDÍTOTT IRÁNYÍTÁS';
      modBadges.appendChild(el);
    }
    if (player.gravDir < 0) {
      const el = document.createElement('div');
      el.className = 'mod-pill gravity';
      el.textContent = '↑ FORDÍTOTT GRAVITÁCIÓ';
      modBadges.appendChild(el);
    }
  }

  function renderTitleStats() {
    const clearedCount = Object.keys(save.cleared).length;
    const parts = [`TELJESÍTVE: ${clearedCount}/${LEVELS.length}`];
    if (save.totalDeaths > 0) parts.push(`ÖSSZ. HALÁL: ${save.totalDeaths}`);
    if (save.bestTime !== null) parts.push(`LEGJOBB IDŐ: ${formatTime(save.bestTime)}`);
    titleStats.textContent = parts.join('  ·  ');
  }

  function renderLevelGrid() {
    levelGrid.innerHTML = '';
    LEVELS.forEach((lvl, idx) => {
      const btn = document.createElement('button');
      const cleared = !!save.cleared[lvl.id];
      btn.className = 'lvl-card' + (cleared ? ' cleared' : '') + (idx === currentIdx ? ' current' : '');
      const num = document.createElement('span');
      num.className = 'lvl-num';
      num.textContent = String(lvl.id).padStart(2, '0');
      const meta = document.createElement('span');
      meta.className = 'lvl-meta';
      meta.textContent = cleared ? '✓ KÉSZ' : `${lvl.cols || COLS}T`;
      btn.appendChild(num);
      btn.appendChild(meta);
      btn.addEventListener('click', () => {
        RetroAudio.select();
        startLevel(idx);
      });
      levelGrid.appendChild(btn);
    });
  }

  function setMode(newMode) {
    mode = newMode;
    overlayTitle.classList.toggle('hidden', mode !== 'title');
    overlaySelect.classList.toggle('hidden', mode !== 'select');
    overlayVictory.classList.toggle('hidden', mode !== 'victory');
    if (mode === 'title') renderTitleStats();
    if (mode === 'select') renderLevelGrid();
    updateModBadges();
  }

  function startLevel(idx) {
    setMode('playing');
    loadLevel(idx, true, true);
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function pointInRect(px, py, r) {
    return px >= r.xMin && px <= r.xMax && py >= r.yMin && py <= r.yMax;
  }

  function killPlayer(customMsg = null) {
    if (!player || player.dead || player.won) return;
    player.dead = true;
    deathTimer = 0.48;
    runDeaths++;
    save.totalDeaths++;
    persistSave();
    hitstop = 0.05;
    triggerShake(9, 0.22);
    RetroAudio.death();
    spawnParticles(player.x + player.w / 2, player.y + player.h / 2, '#ff4769', 22, 260);
    spawnParticles(player.x + player.w / 2, player.y + player.h / 2, '#ffd447', 10, 180);
    const msg = customMsg || TAUNTS[Math.floor(Math.random() * TAUNTS.length)];
    showBanner(msg, '#ff4769', 0.85);
    footerMsg.textContent = msg;
    updateHUD();
  }

  function completeLevel() {
    if (!player || player.dead || player.won) return;
    player.won = true;
    winTimer = 0.65;
    save.cleared[levelDef.id] = true;
    persistSave();
    RetroAudio.winLevel();
    spawnParticles(door.x + door.w / 2, door.y + door.h / 2, '#ffd447', 26, 210);
    showBanner('TÚLÉLTED!', '#4dff9e', 0.8);
  }

  function update(dt) {
    globalTime += dt;

    if (hitstop > 0) {
      hitstop -= dt;
      return;
    }

    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
      if (shakeTime === 0) shakeMag = 0;
    }

    if (bannerTimer > 0) {
      bannerTimer = Math.max(0, bannerTimer - dt);
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    if (mode === 'victory') {
      confetti.forEach((c) => {
        c.y += c.vy * dt;
        c.x += Math.sin(globalTime * 2 + c.rot) * 35 * dt + c.vx * dt * 0.2;
        if (c.y > VIEW_H + 10) {
          c.y = -12;
          c.x = Math.random() * VIEW_W;
        }
      });
      return;
    }

    if (mode !== 'playing' || !player) return;

    if (!player.won) {
      totalRunTime += dt;
      levelTimer += dt;
      hudTime.textContent = formatTime(totalRunTime);
    }

    if (player.dead) {
      deathTimer -= dt;
      if (deathTimer <= 0) {
        loadLevel(currentIdx, false, false);
      }
      return;
    }

    if (player.won) {
      winTimer -= dt;
      if (winTimer <= 0) {
        if (currentIdx + 1 >= LEVELS.length) {
          if (save.bestTime === null || totalRunTime < save.bestTime) {
            save.bestTime = totalRunTime;
            persistSave();
          }
          victoryStats.innerHTML =
            `<div>ÖSSZES HALÁL: <span style="color:#ff4769">${runDeaths}</span></div>` +
            `<div>TELJES IDŐ: <span style="color:#38f2ff">${formatTime(totalRunTime)}</span></div>`;
          spawnConfetti();
          RetroAudio.victory();
          setMode('victory');
        } else {
          loadLevel(currentIdx + 1, true, true);
        }
      }
      return;
    }

    const pcx = player.x + player.w / 2;
    const pcy = player.y + player.h / 2;

    // 1. Update dynamic blocks
    for (const b of blocks) {
      const prevX = b.x;
      const prevY = b.y;
      b.dxFrame = 0;
      b.dyFrame = 0;

      // Fake block crumbles the moment player touches it!
      if (b.fake && !b.broken && rectsOverlap(player, b)) {
        b.broken = true;
        RetroAudio.crumble();
        spawnParticles(b.x + b.w / 2, b.y + b.h / 2, levelDef.palette.wallHi, 10, 120);
        if (b.msg) showBanner(b.msg, '#ff4769', 0.9);
      }

      // Hidden block reveal (stealth — no outline until triggered!)
      if (b.hidden && !b.revealed) {
        const triggerHit = b.revealZone
          ? pointInRect(pcx, pcy, b.revealZone)
          : Math.hypot(pcx - (b.x + b.w / 2), pcy - (b.y + b.h / 2)) <= (b.revealDist || 76);
        if (triggerHit) {
          b.revealed = true;
          b.solid = true;
          RetroAudio.reveal();
          spawnParticles(b.x + b.w / 2, b.y + b.h / 2, levelDef.palette.accent, 9, 95);
        }
      }

      // Oscillating blocks
      if (b.oscillate) {
        b.oscT += dt * b.oscillate.speed;
        const factor = (Math.sin(b.oscT) + 1) / 2;
        b.x = b.origX + (b.oscillate.dx || 0) * factor;
        b.y = b.origY + (b.oscillate.dy || 0) * factor;
      }

      // Trigger fallOnApproach
      if (b.fallOnApproach && b.state === 'idle' && pointInRect(pcx, pcy, b.fallOnApproach)) {
        b.state = 'shaking';
        b.timer = b.shake !== undefined ? b.shake : 0.06;
        RetroAudio.crumble();
        if (b.msg) showBanner(b.msg, '#ffd447', 0.9);
      }

      // Trigger moveOnApproach
      if (b.moveOnApproach && !b.moveDone && b.state === 'idle' && pointInRect(pcx, pcy, b.moveOnApproach)) {
        b.state = 'moving';
        RetroAudio.trap();
        if (b.msg) showBanner(b.msg, '#ffd447', 0.9);
      }

      if (b.state === 'shaking') {
        b.timer -= dt;
        if (b.timer <= 0) {
          b.state = 'falling';
          b.vy = (b.fallSpeedInit || 140) * (b.fallDir || 1);
          triggerShake(3, 0.09);
        }
      } else if (b.state === 'falling') {
        const dir = b.fallDir || 1;
        b.vy += 1500 * dt * dir;
        b.y += b.vy * dt;
        if (b.killOnFall && rectsOverlap(player, { x: b.x + 2, y: b.y + 2, w: b.w - 4, h: b.h - 4 })) {
          killPlayer('LAPOSRA!');
          return;
        }
        if (b.y > VIEW_H + 140 || b.y < -140) {
          b.solid = false;
          b.state = 'gone';
        }
      } else if (b.state === 'moving') {
        const m = b.moveOnApproach;
        const tx = b.origX + m.dx;
        const ty = b.origY + m.dy;
        const ddx = tx - b.x;
        const ddy = ty - b.y;
        const dist = Math.hypot(ddx, ddy);
        const step = (m.speed || 320) * dt;
        if (dist <= step) {
          b.x = tx;
          b.y = ty;
          b.state = 'idle';
          b.moveDone = true;
        } else {
          b.x += (ddx / dist) * step;
          b.y += (ddy / dist) * step;
        }
      }

      b.dxFrame = b.x - prevX;
      b.dyFrame = b.y - prevY;
    }

    // Reveal/crumble illusory pit masks when player steps onto/into that column or trap breaks!
    for (const pm of pitMasks) {
      if (pm.broken) continue;
      if (rectsOverlap(player, { x: pm.x + 2, y: 10.6 * TILE, w: pm.w - 4, h: 3.4 * TILE })) {
        // Also collapse the rest of this column only when player enters the actual pit below row 11
        if (player.y + player.h > pm.y - 2) {
          pm.broken = true;
          RetroAudio.crumble();
          spawnParticles(pm.x + pm.w / 2, pm.y + 10, levelDef.palette.wallHi, 6, 95);
        }
      }
    }

    // 2. Player movement & physics
    let moveInput = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (player.inverted) moveInput *= -1;

    if (freezeTimer > 0) {
      freezeTimer -= dt;
      player.vx = moveInput * MOVE_SPEED * 0.22; // sticky trap slows you down dramatically!
    } else {
      player.vx = moveInput * MOVE_SPEED;
    }
    if (moveInput !== 0) {
      player.facing = moveInput > 0 ? 1 : -1;
      player.walkAnim += dt * 13;
    } else {
      player.walkAnim = 0;
    }

    if (jumpPressedEdge) {
      player.jumpBuf = JUMP_BUFFER;
      jumpPressedEdge = false;
    } else if (player.jumpBuf > 0) {
      player.jumpBuf -= dt;
    }

    if (player.onGround) {
      player.coyote = COYOTE_TIME;
    } else if (player.coyote > 0) {
      player.coyote -= dt;
    }

    if (player.jumpBuf > 0 && player.coyote > 0) {
      player.vy = -JUMP_VEL * player.gravDir;
      player.onGround = false;
      player.coyote = 0;
      player.jumpBuf = 0;
      player.squashX = 0.78;
      player.squashY = 1.24;
      RetroAudio.jump();
    }

    if (!keys.jump && player.vy * player.gravDir < -180) {
      player.vy *= 0.86;
    }

    player.vy += GRAVITY * player.gravDir * dt;
    const maxFall = 780;
    if (player.vy > maxFall) player.vy = maxFall;
    if (player.vy < -maxFall) player.vy = -maxFall;

    // Move X
    player.x += player.vx * dt;
    for (const b of blocks) {
      if (!b.solid || b.state === 'gone') continue;
      if (rectsOverlap(player, b)) {
        if (player.vx > 0) player.x = b.x - player.w;
        else if (player.vx < 0) player.x = b.x + b.w;
        player.vx = 0;
      }
    }

    // Move Y
    const wasOnGround = player.onGround;
    player.onGround = false;
    player.y += player.vy * dt;
    let standingBlock = null;
    for (const b of blocks) {
      if (!b.solid || b.state === 'gone') continue;
      if (rectsOverlap(player, b)) {
        if (player.vy * player.gravDir > 0) {
          if (player.gravDir > 0) player.y = b.y - player.h;
          else player.y = b.y + b.h;
          player.vy = 0;
          player.onGround = true;
          standingBlock = b;
        } else if (player.vy * player.gravDir < 0) {
          if (player.gravDir > 0) player.y = b.y + b.h;
          else player.y = b.y - player.h;
          player.vy = 0;
        }
      }
    }

    if (standingBlock) {
      player.x += standingBlock.dxFrame;
      player.y += standingBlock.dyFrame;
      if (standingBlock.fallOnStep && standingBlock.state === 'idle') {
        standingBlock.state = 'shaking';
        standingBlock.timer = standingBlock.shake !== undefined ? standingBlock.shake : 0.25;
        RetroAudio.crumble();
      }
      // Hidden spring trap launches you violently upward (often into a combo hazard!)
      if (standingBlock.springTrap && !standingBlock.springUsed) {
        standingBlock.springUsed = true;
        player.vy = -(standingBlock.springPower || 820) * player.gravDir;
        player.onGround = false;
        player.squashX = 0.65;
        player.squashY = 1.4;
        RetroAudio.flip();
        triggerShake(5, 0.14);
        spawnParticles(standingBlock.x + standingBlock.w / 2, standingBlock.y, '#ffd447', 12, 180);
        showBanner(standingBlock.msg || 'BOING!', '#ffd447', 0.9);
      }
      // Hidden sticky/freeze trap slows you while ceiling traps or saws close in!
      if (standingBlock.stickyTrap && !standingBlock.stickyUsed) {
        standingBlock.stickyUsed = true;
        freezeTimer = standingBlock.stickyTime || 0.75;
        RetroAudio.trap();
        spawnParticles(player.x + player.w / 2, player.y + player.h, '#38f2ff', 10, 90);
        showBanner(standingBlock.msg || 'RAGADTÁL!', '#38f2ff', 0.95);
      }
    }

    if (!wasOnGround && player.onGround) {
      player.squashX = 1.25;
      player.squashY = 0.78;
      RetroAudio.land();
    }

    player.squashX += (1 - player.squashX) * Math.min(1, dt * 16);
    player.squashY += (1 - player.squashY) * Math.min(1, dt * 16);

    if (player.y > VIEW_H + 28 || player.y + player.h < -36) {
      killPlayer();
      return;
    }

    // Smooth horizontal camera follow (shows slightly more ahead!)
    const targetCamX = Math.max(0, Math.min(worldW - VIEW_W, player.x + player.w / 2 - VIEW_W * 0.36));
    cameraX += (targetCamX - cameraX) * Math.min(1, dt * 8.5);

    const ncx = player.x + player.w / 2;
    const ncy = player.y + player.h / 2;

    // 3. Checkpoints
    for (const cp of checkpoints) {
      if (!cp.activated && rectsOverlap(player, cp)) {
        cp.activated = true;
        activeCheckpoint = {
          x: cp.x,
          y: cp.y + cp.h - player.h,
          gravDir: cp.gravDir || 1,
          inverted: !!cp.inverted,
        };
        RetroAudio.winLevel();
        spawnParticles(cp.x + cp.w / 2, cp.y + 10, '#4dff9e', 16, 150);
        showBanner('CHECKPOINT!', '#4dff9e', 1.1);
        footerMsg.textContent = 'CHECKPOINT MENTVE.';
      }
    }

    // 4. Update zones (gravity / invert / wind / teleport / combo — ALL hidden!)
    for (const z of zones) {
      if (z.cooldown > 0) z.cooldown -= dt;
      if (z.cooldown <= 0 && rectsOverlap(player, z)) {
        if (z.kind === 'gravity' && player.gravDir !== z.value) {
          player.gravDir = z.value;
          player.vy = 0;
          player.onGround = false;
          z.cooldown = 0.55;
          RetroAudio.flip();
          triggerShake(4, 0.12);
          showBanner(z.label || 'GRAVITÁCIÓ!', '#c084fc', 1.0);
          updateModBadges();
        } else if (z.kind === 'invert' && player.inverted !== z.value) {
          player.inverted = z.value;
          z.cooldown = 0.55;
          RetroAudio.invert();
          showBanner(z.label || 'FORDÍTOTT!', '#ff4769', 1.0);
          updateModBadges();
        } else if (z.kind === 'wind') {
          // Sudden invisible gust pushes player (strong, but ALWAYS beatable against MOVE_SPEED=265!)
          player.x += (z.pushX || -120) * dt;
          player.vy += (z.pushY || 0) * dt;
          if (!z.windBannerShown) {
            z.windBannerShown = true;
            RetroAudio.trap();
            showBanner(z.label || 'SZÉLLÖKÉS!', '#38f2ff', 0.9);
            spawnParticles(player.x + player.w / 2, player.y + player.h / 2, '#38f2ff', 10, 160);
          }
        } else if (z.kind === 'teleport') {
          // Stealth warp back/forward!
          player.x = z.toX * TILE;
          player.y = z.toY * TILE;
          player.vx = 0;
          player.vy = 0;
          z.cooldown = 0.85;
          RetroAudio.doorDodge();
          triggerShake(6, 0.16);
          spawnParticles(player.x + player.w / 2, player.y + player.h / 2, '#c084fc', 18, 200);
          showBanner(z.label || 'HOPP, VISSZA!', '#c084fc', 1.0);
        } else if (z.kind === 'combo') {
          // Multi-trap combo trigger!
          z.cooldown = 999;
          RetroAudio.trap();
          triggerShake(7, 0.18);
          if (z.setGrav !== undefined) {
            player.gravDir = z.setGrav;
            player.vy = 0;
            player.onGround = false;
          }
          if (z.setInvert !== undefined) {
            player.inverted = z.setInvert;
          }
          if (z.launchY) {
            player.vy = z.launchY;
            player.onGround = false;
          }
          if (z.spawnSpikes) {
            z.spawnSpikes.forEach((ns) => {
              spikes.push({
                ...ns, origX: ns.x, origY: ns.y, active: true, popAnim: 0.25,
                falling: !!ns.fallSpeed, fallDelayTimer: -1, moveTriggered: false, moveDone: false, vy: 0,
              });
            });
          }
          if (z.spawnSaws) {
            z.spawnSaws.forEach((nsw) => {
              saws.push({
                ...nsw, x1: nsw.x, y1: nsw.y, x2: nsw.x2 || nsw.x, y2: nsw.y2 || nsw.y,
                t: 0, angle: 0, active: true, popScale: 0.35, rushing: !!nsw.rushToX, rushDone: false,
              });
            });
          }
          if (z.label) showBanner(z.label, '#ff4769', 1.1);
          updateModBadges();
        }
      }
    }

    // 5. Update spikes & check collision (ALL spikes hidden until activated!)
    for (const s of spikes) {
      if (!s.active && !s.falling && !s.moveTriggered) {
        if (s.trigger && pointInRect(ncx, ncy, s.trigger)) {
          s.active = true;
          RetroAudio.trap();
          triggerShake(3, 0.08);
          spawnParticles(s.x + s.w / 2, s.y + s.h / 2, levelDef.palette.spike, 6, 90);
          if (s.msg) showBanner(s.msg, '#ff4769', 0.8);
        } else if (!s.trigger && !s.fallOnZone && !s.moveOnZone) {
          // Static spikes (including pit/ceiling spikes) stay invisible until player nears!
          const dist = Math.hypot(ncx - (s.x + s.w / 2), ncy - (s.y + s.h / 2));
          if (dist <= (s.revealDist || 96)) {
            s.active = true;
            RetroAudio.trap();
            spawnParticles(s.x + s.w / 2, s.y + s.h / 2, levelDef.palette.spike, 5, 80);
          }
        }
      }
      if (s.active && s.popAnim < 1) {
        s.popAnim = Math.min(1, s.popAnim + dt * 12);
      }

      if (s.moveOnZone && !s.moveTriggered && pointInRect(ncx, ncy, s.moveOnZone)) {
        s.moveTriggered = true;
        s.active = true;
        s.popAnim = 1;
        RetroAudio.trap();
        spawnParticles(s.x + s.w / 2, s.y + s.h / 2, levelDef.palette.spike, 7, 100);
        if (s.msg) showBanner(s.msg, '#ff4769', 0.8);
      }
      if (s.moveTriggered && !s.moveDone) {
        const tx = s.origX + (s.dx || 0);
        const ty = s.origY + (s.dy || 0);
        const ddx = tx - s.x;
        const ddy = ty - s.y;
        const dist = Math.hypot(ddx, ddy);
        const step = (s.speed || 420) * dt;
        if (dist <= step) {
          s.x = tx;
          s.y = ty;
          s.moveDone = true;
        } else {
          s.x += (ddx / dist) * step;
          s.y += (ddy / dist) * step;
        }
      }

      if (s.fallOnZone && !s.falling && s.fallDelayTimer < 0 && pointInRect(ncx, ncy, s.fallOnZone)) {
        if (s.delay && s.delay > 0) {
          s.fallDelayTimer = s.delay;
          if (s.msg) showBanner(s.msg, '#ffd447', 0.9);
        } else {
          s.active = true;
          s.popAnim = 1;
          s.falling = true;
          RetroAudio.trap();
          spawnParticles(s.x + s.w / 2, s.y + s.h / 2, levelDef.palette.spike, 6, 90);
          if (s.msg) showBanner(s.msg, '#ff4769', 0.8);
        }
      }
      if (s.fallDelayTimer > 0) {
        s.fallDelayTimer -= dt;
        if (s.fallDelayTimer <= 0) {
          s.active = true;
          s.popAnim = 1;
          s.falling = true;
          RetroAudio.trap();
          spawnParticles(s.x + s.w / 2, s.y + s.h / 2, levelDef.palette.spike, 6, 90);
        }
      }
      if (s.falling) {
        s.vy += 1500 * dt;
        s.y += Math.min(s.fallSpeed || 620, s.vy) * dt;
        for (const b of blocks) {
          if (!b.solid || b.state === 'gone') continue;
          if (s.x + 6 < b.x + b.w && s.x + s.w - 6 > b.x && s.y + s.h >= b.y && s.y < b.y) {
            s.y = b.y - s.h;
            s.falling = false;
            triggerShake(4, 0.09);
            break;
          }
        }
      }

      if (s.active && s.popAnim > 0.25) {
        let hb;
        if (s.dir === 'up') hb = { x: s.x + 7, y: s.y + 10, w: s.w - 14, h: s.h - 12 };
        else if (s.dir === 'down') hb = { x: s.x + 7, y: s.y + 2, w: s.w - 14, h: s.h - 12 };
        else if (s.dir === 'left') hb = { x: s.x + 10, y: s.y + 7, w: s.w - 12, h: s.h - 14 };
        else hb = { x: s.x + 2, y: s.y + 7, w: s.w - 12, h: s.h - 14 };
        if (rectsOverlap(player, hb)) {
          killPlayer();
          return;
        }
      }
    }

    // 6. Update saws (ALL saws hidden until activated!)
    for (const sw of saws) {
      if (sw.rushZone && !sw.rushing && !sw.rushDone && pointInRect(ncx, ncy, sw.rushZone)) {
        sw.active = true;
        sw.rushing = true;
        RetroAudio.trap();
        triggerShake(4, 0.1);
        spawnParticles(sw.x, sw.y, levelDef.palette.accent, 10, 140);
        if (sw.msg) showBanner(sw.msg, '#ff4769', 0.85);
      } else if (!sw.rushZone && !sw.active) {
        // Patrol saws stay invisible until player gets close!
        const dist = Math.hypot(ncx - sw.x, ncy - sw.y);
        if (dist <= (sw.revealDist || 128)) {
          sw.active = true;
          RetroAudio.trap();
          spawnParticles(sw.x, sw.y, levelDef.palette.accent, 8, 120);
        }
      }

      if (!sw.active) continue;

      sw.popScale = Math.min(1, sw.popScale + dt * 10);
      sw.angle += dt * (sw.rushing ? 19 : 10);

      if (sw.rushing) {
        const tx = sw.rushToX !== undefined ? sw.rushToX : sw.x2;
        const ty = sw.rushToY !== undefined ? sw.rushToY : sw.y2;
        const ddx = tx - sw.x;
        const ddy = ty - sw.y;
        const dist = Math.hypot(ddx, ddy);
        const step = (sw.rushSpeed || 480) * dt;
        if (dist <= step) {
          sw.x = tx;
          sw.y = ty;
          sw.rushing = false;
          sw.rushDone = true;
        } else {
          sw.x += (ddx / dist) * step;
          sw.y += (ddy / dist) * step;
        }
      } else if (!sw.rushDone && !sw.rushZone) {
        const dist = Math.hypot(sw.x2 - sw.x1, sw.y2 - sw.y1);
        if (dist > 1) {
          sw.t += dt * (sw.speed || 2);
          const f = (Math.sin(sw.t) + 1) / 2;
          sw.x = sw.x1 + (sw.x2 - sw.x1) * f;
          sw.y = sw.y1 + (sw.y2 - sw.y1) * f;
        }
      }

      if (sw.popScale > 0.3) {
        const r = sw.r - 3;
        const closestX = Math.max(player.x, Math.min(sw.x, player.x + player.w));
        const closestY = Math.max(player.y, Math.min(sw.y, player.y + player.h));
        const dx = sw.x - closestX;
        const dy = sw.y - closestY;
        if (dx * dx + dy * dy < r * r) {
          killPlayer('FŰRÉSZELVE!');
          return;
        }
      }
    }

    // 7. Fake doors (identical to real door!)
    for (const fd of fakeDoors) {
      if (rectsOverlap(player, fd)) {
        fd.triggered = true;
        killPlayer(fd.msg);
        return;
      }
    }

    // 8. Real door dodge & win
    door.pulse += dt * 5;
    for (const d of door.dodgeTriggers) {
      if (!d.used && pointInRect(ncx, ncy, d)) {
        d.used = true;
        door.targetX = d.toX;
        door.targetY = d.toY;
        RetroAudio.doorDodge();
        triggerShake(5, 0.14);
        if (d.msg) showBanner(d.msg, '#ffd447', 1.15);
        spawnParticles(door.x + door.w / 2, door.y + door.h / 2, '#ffd447', 12, 160);
        if (d.spawnSpikes) {
          d.spawnSpikes.forEach((ns) => {
            spikes.push({
              ...ns, origX: ns.x, origY: ns.y, active: true, popAnim: 0.2,
              falling: false, fallDelayTimer: -1, moveTriggered: false, moveDone: false, vy: 0,
            });
          });
        }
        if (d.spawnBlocks) {
          d.spawnBlocks.forEach((nb) => {
            blocks.push({
              ...nb, origX: nb.x, origY: nb.y, solid: true, revealed: true, broken: false,
              state: 'idle', timer: 0, vy: 0, moveDone: false, oscT: 0, dxFrame: 0, dyFrame: 0,
            });
          });
        }
      }
    }

    door.x += (door.targetX - door.x) * Math.min(1, dt * 18);
    door.y += (door.targetY - door.y) * Math.min(1, dt * 18);

    if (Math.hypot(door.x - door.targetX, door.y - door.targetY) < 12 && rectsOverlap(player, door)) {
      completeLevel();
    }
  }

  // Rendering
  function drawBackground(pal) {
    if (blueprintMode) {
      ctx.fillStyle = '#0a2b57';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Fine blueprint millimeter grid
      const subOffset = -(Math.floor(cameraX * 0.5) % 8);
      ctx.strokeStyle = 'rgba(130, 195, 255, 0.14)';
      ctx.lineWidth = 1;
      for (let x = subOffset; x <= VIEW_W + 8; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, VIEW_H);
        ctx.stroke();
      }
      for (let y = 0; y <= VIEW_H; y += 8) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(VIEW_W, y + 0.5);
        ctx.stroke();
      }

      // Major tile grid
      const offset = -(Math.floor(cameraX) % TILE);
      ctx.strokeStyle = 'rgba(200, 232, 255, 0.3)';
      ctx.lineWidth = 1;
      for (let x = offset; x <= VIEW_W + TILE; x += TILE) {
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, VIEW_H);
        ctx.stroke();
      }
      for (let y = 0; y <= VIEW_H; y += TILE) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(VIEW_W, y + 0.5);
        ctx.stroke();
      }
      return;
    }

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Subtle parallax background grid
    const offset = -(Math.floor(cameraX * 0.5) % TILE);
    ctx.strokeStyle = pal.bgGrid;
    ctx.lineWidth = 1;
    for (let x = offset; x <= VIEW_W + TILE; x += TILE) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, VIEW_H);
      ctx.stroke();
    }
    for (let y = 0; y <= VIEW_H; y += TILE) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(VIEW_W, y + 0.5);
      ctx.stroke();
    }
  }

  function bpLabel(text, x, y, color = '#ffffff') {
    ctx.save();
    ctx.font = '6px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#071f40';
    ctx.fillText(text, x + 1, y + 1);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function drawBlueprintBlock(b) {
    if (b.state === 'gone' || b.broken) return;
    const x = Math.round(b.x);
    const y = Math.round(b.y);
    if (x + b.w < cameraX - 40 || x > cameraX + VIEW_W + 40) return;

    const isTrap = !!(b.hidden || b.fake || b.fallOnApproach || b.fallOnStep || b.moveOnApproach || b.springTrap || b.stickyTrap);
    ctx.save();
    if (b.fake) {
      ctx.fillStyle = 'rgba(255, 110, 130, 0.22)';
      ctx.strokeStyle = '#ff9eb0';
      ctx.setLineDash([4, 3]);
    } else if (b.hidden) {
      ctx.fillStyle = 'rgba(120, 240, 255, 0.2)';
      ctx.strokeStyle = '#9cf5ff';
      ctx.setLineDash([4, 3]);
    } else if (isTrap) {
      ctx.fillStyle = 'rgba(255, 225, 120, 0.2)';
      ctx.strokeStyle = '#fff0a6';
      ctx.setLineDash([5, 3]);
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.strokeStyle = '#ffffff';
    }
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, b.w, b.h);
    ctx.strokeRect(x + 0.5, y + 0.5, b.w - 1, b.h - 1);
    ctx.setLineDash([]);

    // Label special traps
    const cx = x + b.w / 2;
    const cy = y + b.h / 2;
    if (b.fake) bpLabel('FAKE', cx, cy, '#ffb8c4');
    else if (b.hidden) bpLabel('REJT', cx, cy, '#b5f7ff');
    else if (b.springTrap) bpLabel('↑RUGÓ', cx, cy, '#ffe97d');
    else if (b.stickyTrap) bpLabel('RAGAD', cx, cy, '#9cf5ff');
    else if (b.fallOnApproach || b.fallOnStep) bpLabel('↓ESŐ', cx, cy, '#ffe97d');
    else if (b.moveOnApproach) {
      bpLabel('MOZGÓ', cx, cy, '#ffe97d');
      ctx.strokeStyle = '#ffe97d';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(b.origX + b.moveOnApproach.dx + b.w / 2, b.origY + b.moveOnApproach.dy + b.h / 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBlueprintPitMask(pm) {
    if (pm.broken) return;
    if (pm.x + pm.w < cameraX - 40 || pm.x > cameraX + VIEW_W + 40) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 160, 175, 0.75)';
    ctx.fillStyle = 'rgba(255, 80, 100, 0.1)';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1;
    ctx.fillRect(pm.x, pm.y, pm.w, pm.h);
    ctx.strokeRect(pm.x + 0.5, pm.y + 0.5, pm.w - 1, pm.h - 1);
    ctx.beginPath();
    ctx.moveTo(pm.x + 3, pm.y + 3);
    ctx.lineTo(pm.x + pm.w - 3, pm.y + pm.h - 3);
    ctx.moveTo(pm.x + pm.w - 3, pm.y + 3);
    ctx.lineTo(pm.x + 3, pm.y + pm.h - 3);
    ctx.stroke();
    ctx.restore();
  }

  function drawBlock(b, pal) {
    if (blueprintMode) {
      drawBlueprintBlock(b);
      return;
    }
    if (b.state === 'gone' || b.broken) return;
    if (b.hidden && !b.revealed) {
      // Stealth hidden block: completely invisible unless explicitly flagged
      if (b.showOutline) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
        ctx.restore();
      }
      return;
    }

    const ox = b.state === 'shaking' ? (Math.random() - 0.5) * 4 : 0;
    const oy = b.state === 'shaking' ? (Math.random() - 0.5) * 3 : 0;
    const x = Math.round(b.x + ox);
    const y = Math.round(b.y + oy);

    // Cull offscreen
    if (x + b.w < cameraX - 40 || x > cameraX + VIEW_W + 40) return;

    for (let tx = 0; tx < b.w; tx += TILE) {
      for (let ty = 0; ty < b.h; ty += TILE) {
        const bw = Math.min(TILE, b.w - tx);
        const bh = Math.min(TILE, b.h - ty);
        const bx = x + tx;
        const by = y + ty;

        // Keep fake, falling, moving & solid blocks IDENTICAL so traps stay deceptive!
        ctx.fillStyle = b.style === 'platform' ? pal.accent : pal.wall;
        ctx.fillRect(bx, by, bw, bh);

        ctx.fillStyle = b.style === 'platform' ? '#ffffff55' : pal.wallHi;
        ctx.fillRect(bx, by, bw, 4);
        ctx.fillRect(bx, by, 3, bh);

        ctx.fillStyle = pal.wallLo;
        ctx.fillRect(bx, by + bh - 4, bw, 4);
        ctx.fillRect(bx + bw - 3, by, 3, bh);

        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(bx, by + Math.floor(bh / 2), bw, 2);
        ctx.fillRect(bx + Math.floor(bw / 2), by, 2, Math.floor(bh / 2));
        ctx.fillRect(bx + 6, by + Math.floor(bh / 2), 2, bh - Math.floor(bh / 2));
      }
    }
  }

  function drawSpike(s, pal) {
    if (!blueprintMode && !s.active) return;
    if (s.x + s.w < cameraX - 40 || s.x > cameraX + VIEW_W + 40) return;

    ctx.save();
    const x = s.x;
    const y = s.y;
    const w = s.w;
    const h = s.h;
    const pop = blueprintMode ? 1 : s.popAnim;

    if (blueprintMode) {
      ctx.fillStyle = s.active ? 'rgba(255, 255, 255, 0.45)' : 'rgba(255, 130, 150, 0.25)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      if (s.fallOnZone) {
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = '#ffe97d';
        ctx.beginPath();
        ctx.moveTo(x + w / 2, y + h);
        ctx.lineTo(x + w / 2, y + h + 85);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (s.moveOnZone) {
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = '#ffb8c4';
        ctx.beginPath();
        ctx.moveTo(x + w / 2, y + h / 2);
        ctx.lineTo(s.origX + (s.dx || 0) + w / 2, s.origY + (s.dy || 0) + h / 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else {
      ctx.fillStyle = pal.spike;
    }

    ctx.beginPath();
    if (s.dir === 'up') {
      const sh = (h - 4) * pop;
      const baseY = y + h;
      ctx.moveTo(x + 2, baseY);
      ctx.lineTo(x + w * 0.27, baseY - sh);
      ctx.lineTo(x + w * 0.5, baseY);
      ctx.lineTo(x + w * 0.73, baseY - sh);
      ctx.lineTo(x + w - 2, baseY);
    } else if (s.dir === 'down') {
      const sh = (h - 4) * pop;
      ctx.moveTo(x + 2, y);
      ctx.lineTo(x + w * 0.27, y + sh);
      ctx.lineTo(x + w * 0.5, y);
      ctx.lineTo(x + w * 0.73, y + sh);
      ctx.lineTo(x + w - 2, y);
    } else if (s.dir === 'left') {
      const sw = (w - 4) * pop;
      ctx.moveTo(x + w, y + 2);
      ctx.lineTo(x + w - sw, y + h * 0.27);
      ctx.lineTo(x + w, y + h * 0.5);
      ctx.lineTo(x + w - sw, y + h * 0.73);
      ctx.lineTo(x + w, y + h - 2);
    } else if (s.dir === 'right') {
      const sw = (w - 4) * pop;
      ctx.moveTo(x, y + 2);
      ctx.lineTo(x + sw, y + h * 0.27);
      ctx.lineTo(x, y + h * 0.5);
      ctx.lineTo(x + sw, y + h * 0.73);
      ctx.lineTo(x, y + h - 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff88';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function drawSaw(sw, pal) {
    if (!blueprintMode && !sw.active) return;
    if (sw.x + sw.r < cameraX - 50 || sw.x - sw.r > cameraX + VIEW_W + 50) return;

    if (blueprintMode) {
      ctx.save();
      // Draw patrol or rush trajectory
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (sw.rushZone && sw.rushToX !== undefined) {
        ctx.moveTo(sw.x, sw.y);
        ctx.lineTo(sw.rushToX, sw.rushToY !== undefined ? sw.rushToY : sw.y);
      } else if (Math.hypot(sw.x2 - sw.x1, sw.y2 - sw.y1) > 1) {
        ctx.moveTo(sw.x1, sw.y1);
        ctx.lineTo(sw.x2, sw.y2);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = '#ffffff';
      ctx.fillStyle = 'rgba(255, 110, 130, 0.2)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      bpLabel('FŰRÉSZ', sw.x, sw.y - sw.r - 8, '#ffb8c4');
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(sw.x, sw.y);
    ctx.scale(sw.popScale, sw.popScale);
    ctx.rotate(sw.angle);

    const teeth = 10;
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const rad = i % 2 === 0 ? sw.r + 3 : sw.r - 4;
      const a = (i / (teeth * 2)) * Math.PI * 2;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.arc(0, 0, sw.r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(0, 0, sw.r * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawZone(z) {
    if (!blueprintMode && z.stealth) return;
    if (z.x + z.w < cameraX - 60 || z.x > cameraX + VIEW_W + 60) return;

    if (blueprintMode) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeRect(z.x + 0.5, z.y + 0.5, z.w - 1, z.h - 1);
      ctx.setLineDash([]);

      let label = 'ZÓNA';
      let color = '#ffffff';
      if (z.kind === 'gravity') { label = z.value < 0 ? '↑GRAV' : '↓GRAV'; color = '#d9b3ff'; }
      else if (z.kind === 'invert') { label = z.value ? '⇄INV' : '⇄NORM'; color = '#ffb8c4'; }
      else if (z.kind === 'wind') { label = (z.pushX || 0) < 0 ? '←SZÉL' : '→SZÉL'; color = '#9cf5ff'; }
      else if (z.kind === 'teleport') {
        label = 'TEL';
        color = '#d9b3ff';
        ctx.strokeStyle = '#d9b3ff';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(z.x + z.w / 2, z.y + z.h / 2);
        ctx.lineTo(z.toX * TILE + 10, z.toY * TILE + 13);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (z.kind === 'combo') {
        label = 'KOMBÓ';
        color = '#ffe97d';
      }
      bpLabel(label, z.x + z.w / 2, z.y + z.h / 2, color);
      ctx.restore();
      return;
    }

    const col = z.kind === 'gravity' ? 'rgba(168, 85, 247, 0.2)' : 'rgba(255, 71, 105, 0.2)';
    const border = z.kind === 'gravity' ? '#c084fc' : '#ff4769';
    ctx.save();
    ctx.fillStyle = col;
    ctx.fillRect(z.x, z.y, z.w, z.h);
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(z.x + 1, z.y + 1, z.w - 2, z.h - 2);
    ctx.restore();
  }

  function drawCheckpoint(cp) {
    const x = Math.round(cp.x);
    const y = Math.round(cp.y);
    ctx.save();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x + 4, y, 4, cp.h);
    ctx.fillStyle = cp.activated ? '#4dff9e' : '#64748b';
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 2);
    ctx.lineTo(x + 24, y + 10);
    ctx.lineTo(x + 8, y + 18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawDoor(d, isFake = false) {
    if (d.x + d.w < cameraX - 50 || d.x > cameraX + VIEW_W + 50) return;
    const x = Math.round(d.x);
    const y = Math.round(d.y);

    if (blueprintMode) {
      ctx.save();
      ctx.strokeStyle = isFake ? '#ff9eb0' : '#ffffff';
      ctx.fillStyle = isFake ? 'rgba(255, 80, 100, 0.22)' : 'rgba(100, 255, 180, 0.18)';
      ctx.lineWidth = 2;
      ctx.fillRect(x, y, d.w, d.h);
      ctx.strokeRect(x, y, d.w, d.h);
      if (isFake) {
        ctx.beginPath();
        ctx.moveTo(x + 4, y + 4);
        ctx.lineTo(x + d.w - 4, y + d.h - 4);
        ctx.moveTo(x + d.w - 4, y + 4);
        ctx.lineTo(x + 4, y + d.h - 4);
        ctx.stroke();
        bpLabel('HAMIS', x + d.w / 2, y - 9, '#ffb8c4');
      } else {
        bpLabel('CÉL ✓', x + d.w / 2, y - 9, '#8affc4');
        // Show dodge path arrows in blueprint mode
        if (d.dodgeTriggers) {
          let fromX = x + d.w / 2;
          let fromY = y + d.h / 2;
          ctx.strokeStyle = 'rgba(255, 240, 150, 0.7)';
          ctx.setLineDash([4, 4]);
          d.dodgeTriggers.forEach((dt) => {
            const tx = dt.toX + d.w / 2;
            const ty = dt.toY + d.h / 2;
            ctx.beginPath();
            ctx.moveTo(fromX, fromY);
            ctx.lineTo(tx, ty);
            ctx.stroke();
            fromX = tx;
            fromY = ty;
          });
          ctx.setLineDash([]);
        }
      }
      ctx.restore();
      return;
    }

    const glow = Math.sin(globalTime * 6) * 0.14 + 0.86;

    ctx.save();
    // Real and fake doors look 100% IDENTICAL!
    ctx.fillStyle = '#09070f';
    ctx.fillRect(x - 3, y - 3, d.w + 6, d.h + 3);
    ctx.fillStyle = levelDef.palette.door;
    ctx.globalAlpha = glow;
    ctx.fillRect(x, y, d.w, d.h);
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#1b1429';
    ctx.fillRect(x + 4, y + 4, d.w - 8, d.h - 4);
    ctx.fillStyle = 'rgba(255,212,71,0.22)';
    ctx.fillRect(x + 6, y + 6, d.w - 12, d.h - 8);
    ctx.fillStyle = levelDef.palette.door;
    ctx.fillRect(x + d.w - 10, y + d.h / 2, 4, 4);

    ctx.font = '7px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = levelDef.palette.door;
    ctx.fillText('CÉL', x + d.w / 2, y - 8);
    ctx.restore();
  }

  function drawPlayer() {
    if (!player || player.dead) return;
    ctx.save();
    const cx = player.x + player.w / 2;
    const cy = player.y + player.h / 2;
    ctx.translate(cx, cy);
    ctx.scale(player.squashX * player.facing, player.squashY * player.gravDir);

    const w = player.w;
    const h = player.h;

    ctx.fillStyle = '#09070f';
    ctx.fillRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4);
    ctx.fillStyle = player.inverted ? '#ff3dc7' : '#f8fafc';
    ctx.fillRect(-w / 2, -h / 2, w, h);

    ctx.fillStyle = '#ff4769';
    ctx.fillRect(-w / 2, -h / 2 + 4, w, 4);

    ctx.fillStyle = '#09070f';
    ctx.fillRect(1, -h / 2 + 9, 4, 5);
    ctx.fillRect(-5, -h / 2 + 9, 3, 5);

    const step = player.onGround && Math.abs(player.vx) > 10 ? Math.sin(player.walkAnim) * 2.5 : 0;
    ctx.fillStyle = '#ffd447';
    ctx.fillRect(-w / 2 + 2, h / 2 - 3 + step, 6, 3);
    ctx.fillRect(w / 2 - 8, h / 2 - 3 - step, 6, 3);

    ctx.restore();
  }

  function drawSigns() {
    ctx.save();
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    for (const sg of signs) {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillText(sg.text, sg.x + 2, sg.y + 2);
      ctx.fillStyle = sg.color || '#ffd447';
      ctx.fillText(sg.text, sg.x, sg.y);
    }
    ctx.restore();
  }

  function drawProgressBar() {
    if (!levelDef || mode !== 'playing' || worldW <= VIEW_W) return;
    const frac = Math.max(0, Math.min(1, (player.x) / Math.max(1, worldW - 80)));
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(20, VIEW_H - 12, VIEW_W - 40, 5);
    ctx.fillStyle = levelDef.palette.accent;
    ctx.fillRect(20, VIEW_H - 12, (VIEW_W - 40) * frac, 5);
    ctx.restore();
  }

  function drawBanner() {
    if (bannerTimer <= 0 || !bannerText) return;
    const alpha = Math.min(1, bannerTimer * 3);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '11px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    const textW = ctx.measureText(bannerText).width;
    const padX = 16;
    const boxW = textW + padX * 2;
    const boxX = (VIEW_W - boxW) / 2;
    const boxY = 22;

    ctx.fillStyle = 'rgba(10, 8, 18, 0.9)';
    ctx.fillRect(boxX, boxY, boxW, 28);
    ctx.strokeStyle = bannerColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(boxX, boxY, boxW, 28);

    ctx.fillStyle = bannerColor;
    ctx.fillText(bannerText, VIEW_W / 2, boxY + 19);
    ctx.restore();
  }

  function render() {
    if (!levelDef) {
      drawBackground(PALETTES.castle);
      return;
    }

    ctx.save();
    if (shakeTime > 0) {
      ctx.translate((Math.random() - 0.5) * shakeMag * 2, (Math.random() - 0.5) * shakeMag * 2);
    }

    drawBackground(levelDef.palette);

    // World space
    ctx.save();
    ctx.translate(-Math.round(cameraX), 0);

    drawSigns();
    zones.forEach(drawZone);
    blocks.forEach((b) => drawBlock(b, levelDef.palette));
    // Draw illusory pit masks identically to normal bricks so gaps are 100% hidden!
    pitMasks.forEach((pm) => {
      if (blueprintMode) drawBlueprintPitMask(pm);
      else if (!pm.broken) drawBlock({ ...pm, state: 'idle', hidden: false }, levelDef.palette);
    });
    checkpoints.forEach(drawCheckpoint);
    spikes.forEach((s) => drawSpike(s, levelDef.palette));
    saws.forEach((sw) => drawSaw(sw, levelDef.palette));
    fakeDoors.forEach((fd) => drawDoor(fd, true));
    drawDoor(door, false);
    drawPlayer();

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Screen space
    if (mode === 'victory') {
      for (const c of confetti) {
        ctx.fillStyle = c.color;
        ctx.fillRect(c.x, c.y, c.size, c.size);
      }
    }

    drawProgressBar();
    drawBanner();
    ctx.restore();
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  function handleKeyDown(e) {
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) {
      e.preventDefault();
    }
    if (k === 'arrowleft' || k === 'a') keys.left = true;
    if (k === 'arrowright' || k === 'd') keys.right = true;
    if (k === 'arrowup' || k === 'w' || k === ' ') {
      if (!keys.jump) jumpPressedEdge = true;
      keys.jump = true;
      if (mode === 'playing' && player && player.dead) {
        loadLevel(currentIdx, false, false);
      }
    }
    if (k === 'r' && mode === 'playing') {
      RetroAudio.select();
      loadLevel(currentIdx, false, e.shiftKey);
    }
    if (k === 'm') toggleMute();
    if (k === 'c') toggleCRT();
    if (k === 'b') toggleBlueprint();
    if (k === 'escape') {
      if (mode === 'playing') setMode('select');
      else if (mode === 'select') setMode('playing');
    }
  }

  function handleKeyUp(e) {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') keys.left = false;
    if (k === 'arrowright' || k === 'd') keys.right = false;
    if (k === 'arrowup' || k === 'w' || k === ' ') keys.jump = false;
  }

  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);

  function bindTouch(id, prop, isJump = false) {
    const el = document.getElementById(id);
    if (!el) return;
    const start = (ev) => {
      ev.preventDefault();
      el.classList.add('pressed');
      if (isJump && !keys[prop]) jumpPressedEdge = true;
      keys[prop] = true;
    };
    const end = (ev) => {
      ev.preventDefault();
      el.classList.remove('pressed');
      keys[prop] = false;
    };
    el.addEventListener('touchstart', start, { passive: false });
    el.addEventListener('touchend', end, { passive: false });
    el.addEventListener('touchcancel', end, { passive: false });
    el.addEventListener('mousedown', start);
    el.addEventListener('mouseup', end);
    el.addEventListener('mouseleave', end);
  }
  bindTouch('touch-left', 'left');
  bindTouch('touch-right', 'right');
  bindTouch('touch-jump', 'jump', true);

  function toggleMute() {
    const muted = RetroAudio.toggleMute();
    const btn = document.getElementById('btn-mute');
    btn.textContent = muted ? '✕' : '♪';
    btn.classList.toggle('active', muted);
  }

  function toggleCRT() {
    const off = scanlines.classList.toggle('off');
    document.getElementById('btn-crt').classList.toggle('active', !off);
  }

  function toggleBlueprint() {
    blueprintMode = !blueprintMode;
    document.getElementById('btn-blueprint').classList.toggle('bp-active', blueprintMode);
    RetroAudio.select();
    showBanner(blueprintMode ? 'TERVRAJZ MÓD: BE' : 'TERVRAJZ MÓD: KI', '#9cf5ff', 0.9);
  }

  document.getElementById('btn-start').addEventListener('click', () => {
    RetroAudio.select();
    runDeaths = 0;
    totalRunTime = 0;
    startLevel(0);
  });
  document.getElementById('btn-open-select').addEventListener('click', () => {
    RetroAudio.select();
    setMode('select');
  });
  document.getElementById('btn-close-select').addEventListener('click', () => {
    RetroAudio.select();
    setMode(levelDef ? 'playing' : 'title');
  });
  document.getElementById('btn-reset-progress').addEventListener('click', () => {
    save = { cleared: {}, totalDeaths: 0, bestTime: null, lastLevel: 0 };
    persistSave();
    renderLevelGrid();
    renderTitleStats();
    RetroAudio.trap();
  });
  document.getElementById('btn-restart').addEventListener('click', () => {
    if (mode === 'playing') {
      RetroAudio.select();
      loadLevel(currentIdx, false, false);
    }
  });
  document.getElementById('btn-levels').addEventListener('click', () => {
    RetroAudio.select();
    setMode(mode === 'select' ? 'playing' : 'select');
  });
  document.getElementById('btn-blueprint').addEventListener('click', toggleBlueprint);
  document.getElementById('btn-crt').addEventListener('click', toggleCRT);
  document.getElementById('btn-mute').addEventListener('click', toggleMute);
  document.getElementById('btn-play-again').addEventListener('click', () => {
    RetroAudio.select();
    runDeaths = 0;
    totalRunTime = 0;
    startLevel(0);
  });
  document.getElementById('btn-victory-select').addEventListener('click', () => {
    RetroAudio.select();
    setMode('select');
  });

  loadLevel(0, false, true);
  setMode('title');
  requestAnimationFrame(loop);
})();
