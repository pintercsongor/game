import * as THREE from 'three';
import { COLS, ROWS, TILE, WARP_ROW, BOARD_W, BOARD_D, cellToWorld } from './mazes.js';

function matStd(color, emissive = 0x000000, emissiveIntensity = 0.0, roughness = 0.35, metalness = 0.45) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity,
    roughness,
    metalness,
  });
}

function addBox(parent, w, h, d, x, y, z, mat, castShadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  parent.add(m);
  return m;
}

// Procedural subtle grid texture for the dungeon floor
function createFloorTexture(accentHex = '#2cf2ff') {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#070d1f';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(59, 156, 255, 0.22)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, size - 8, size - 8);

  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.2;
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, size - 48, size - 48);

  ctx.globalAlpha = 0.05;
  ctx.fillStyle = '#8ac4ff';
  ctx.fillRect(0, 0, size, size / 2);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(COLS, ROWS);
  tex.anisotropy = 4;
  return tex;
}

export function buildMazeGroup(maze, theme) {
  const group = new THREE.Group();
  const accentHex = '#' + theme.accent.toString(16).padStart(6, '0');

  const floorGeo = new THREE.PlaneGeometry(BOARD_W + 0.6, BOARD_D + 0.6);
  const floorMat = new THREE.MeshStandardMaterial({
    map: createFloorTexture(accentHex),
    roughness: 0.58,
    metalness: 0.35,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  floor.receiveShadow = true;
  group.add(floor);

  const deckGeo = new THREE.BoxGeometry(BOARD_W + 1.8, 0.6, BOARD_D + 1.8);
  const deckMat = matStd(0x091024, theme.color, 0.12, 0.5, 0.65);
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = -0.32;
  group.add(deck);

  const wallH = 1.0;
  const wallT = 0.2;
  const wallBodyMat = matStd(0x0b1f48, theme.color, 0.55, 0.3, 0.6);
  const wallCapMat = matStd(theme.accent, theme.accent, 0.95, 0.2, 0.4);
  const pillarMat = matStd(0x17326e, theme.accent, 0.45, 0.25, 0.7);

  const hGeo = new THREE.BoxGeometry(TILE + wallT * 0.6, wallH, wallT);
  const hCapGeo = new THREE.BoxGeometry(TILE + wallT * 0.6, 0.08, wallT + 0.06);
  const vGeo = new THREE.BoxGeometry(wallT, wallH, TILE + wallT * 0.6);
  const vCapGeo = new THREE.BoxGeometry(wallT + 0.06, 0.08, TILE + wallT * 0.6);
  const pillarGeo = new THREE.BoxGeometry(wallT + 0.1, wallH + 0.1, wallT + 0.1);

  const halfW = BOARD_W / 2;
  const halfD = BOARD_D / 2;

  for (let r = 0; r <= ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (!maze.h[r][c]) continue;
      const x = -halfW + (c + 0.5) * TILE;
      const z = -halfD + r * TILE;
      const w = new THREE.Mesh(hGeo, wallBodyMat);
      w.position.set(x, wallH / 2, z);
      w.castShadow = true;
      w.receiveShadow = true;
      group.add(w);

      const cap = new THREE.Mesh(hCapGeo, wallCapMat);
      cap.position.set(x, wallH + 0.02, z);
      group.add(cap);
    }
  }

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c <= COLS; c++) {
      if (!maze.v[r][c]) continue;
      const x = -halfW + c * TILE;
      const z = -halfD + (r + 0.5) * TILE;
      const w = new THREE.Mesh(vGeo, wallBodyMat);
      w.position.set(x, wallH / 2, z);
      w.castShadow = true;
      w.receiveShadow = true;
      group.add(w);

      const cap = new THREE.Mesh(vCapGeo, wallCapMat);
      cap.position.set(x, wallH + 0.02, z);
      group.add(cap);
    }
  }

  for (let r = 0; r <= ROWS; r++) {
    for (let c = 0; c <= COLS; c++) {
      const touches =
        (c < COLS && maze.h[r][c]) ||
        (c > 0 && maze.h[r][c - 1]) ||
        (r < ROWS && maze.v[r][c]) ||
        (r > 0 && maze.v[r - 1][c]);
      if (!touches) continue;
      const p = new THREE.Mesh(pillarGeo, pillarMat);
      p.position.set(-halfW + c * TILE, (wallH + 0.1) / 2, -halfD + r * TILE);
      group.add(p);
    }
  }

  // Side Warp Portals on WARP_ROW
  const portals = [];
  const portalGeo = new THREE.TorusGeometry(0.68, 0.09, 10, 24);
  const portalMat = matStd(0xb84dff, 0xc86bff, 1.3, 0.2, 0.3);
  const portalInnerGeo = new THREE.CircleGeometry(0.62, 20);
  const portalInnerMat = new THREE.MeshBasicMaterial({
    color: 0x9b3dff,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
  });

  const warpZ = cellToWorld(0, WARP_ROW).z;
  [-1, 1].forEach((side) => {
    const px = side * (halfW + 0.12);
    const pg = new THREE.Group();
    pg.position.set(px, 0.74, warpZ);
    pg.rotation.y = Math.PI / 2;

    const ring = new THREE.Mesh(portalGeo, portalMat);
    const inner = new THREE.Mesh(portalInnerGeo, portalInnerMat);
    pg.add(ring, inner);
    group.add(pg);
    portals.push(ring);

    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 1.3),
      new THREE.MeshBasicMaterial({ color: 0xb84dff, transparent: true, opacity: 0.18 })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(side * (halfW - 0.5), 0.02, warpZ);
    group.add(pad);
  });

  // Spawn pads (P1 bottom-left, P2 bottom-right)
  [
    { col: 0, row: ROWS - 1, color: 0xffd93d },
    { col: COLS - 1, row: ROWS - 1, color: 0x2cf2ff },
  ].forEach(({ col, row, color }) => {
    const pos = cellToWorld(col, row);
    const pad = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.7, 20),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.38, side: THREE.DoubleSide })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(pos.x, 0.025, pos.z);
    group.add(pad);
  });

  group.userData.portals = portals;
  return group;
}

// ── Classic Arcade-Inspired Voxel/Retro 3D Player (Worrior) ────────────────────
export function createPlayerMesh(playerIndex = 0) {
  const g = new THREE.Group();
  const mainColor = playerIndex === 0 ? 0xffdd33 : 0x33ddff;
  const trimColor = playerIndex === 0 ? 0xff8800 : 0x1177ff;

  const armorMat = matStd(mainColor, mainColor, 0.28, 0.32, 0.45);
  const trimMat = matStd(trimColor, trimColor, 0.35, 0.3, 0.55);
  const darkMat = matStd(0x111a2e, 0x000000, 0, 0.48, 0.4);
  const visorMat = matStd(0x0b1122, trimColor, 0.45, 0.15, 0.7);
  const gunMat = matStd(0xe8f2ff, mainColor, 0.4, 0.22, 0.75);

  // Classic chunky boots & legs
  const legL = new THREE.Group();
  legL.position.set(-0.19, 0.36, 0);
  addBox(legL, 0.22, 0.28, 0.24, 0, -0.14, 0, armorMat);
  addBox(legL, 0.24, 0.12, 0.34, 0, -0.3, 0.06, darkMat);

  const legR = new THREE.Group();
  legR.position.set(0.19, 0.36, 0);
  addBox(legR, 0.22, 0.28, 0.24, 0, -0.14, 0, armorMat);
  addBox(legR, 0.24, 0.12, 0.34, 0, -0.3, 0.06, darkMat);

  // Blocky armored waist & chest (classic wide silhouette)
  addBox(g, 0.56, 0.14, 0.38, 0, 0.42, 0, darkMat);
  addBox(g, 0.68, 0.42, 0.42, 0, 0.68, 0, armorMat);
  // Chest emblem stripe
  addBox(g, 0.36, 0.14, 0.06, 0, 0.72, 0.22, trimMat);

  // Classic bulky shoulder pads
  addBox(g, 0.2, 0.28, 0.4, -0.44, 0.78, 0, trimMat);
  addBox(g, 0.2, 0.28, 0.4, 0.44, 0.78, 0, trimMat);

  // Classic arcade wide helmet with T-visor slot
  addBox(g, 0.56, 0.38, 0.52, 0, 1.09, 0.02, armorMat);
  addBox(g, 0.42, 0.1, 0.42, 0, 1.31, 0.02, armorMat); // rounded voxel dome top
  addBox(g, 0.44, 0.14, 0.08, 0, 1.08, 0.27, visorMat); // visor band
  addBox(g, 0.14, 0.2, 0.08, 0, 1.02, 0.27, visorMat);  // T-visor vertical
  // Glowing eyes behind visor
  const eyeGlow = matStd(0xffffff, 0xffffff, 1.6);
  addBox(g, 0.08, 0.06, 0.04, -0.1, 1.09, 0.3, eyeGlow, false);
  addBox(g, 0.08, 0.06, 0.04, 0.1, 1.09, 0.3, eyeGlow, false);

  // Retro backpack oxygen unit
  addBox(g, 0.4, 0.36, 0.18, 0, 0.7, -0.28, darkMat);
  addBox(g, 0.12, 0.24, 0.08, -0.12, 0.72, -0.38, trimMat);
  addBox(g, 0.12, 0.24, 0.08, 0.12, 0.72, -0.38, trimMat);

  // Classic long horizontal laser rifle on right side
  addBox(g, 0.14, 0.22, 0.26, 0.42, 0.58, 0.12, armorMat); // gloved arm
  addBox(g, 0.1, 0.12, 0.68, 0.42, 0.6, 0.48, gunMat);     // barrel
  addBox(g, 0.14, 0.14, 0.12, 0.42, 0.6, 0.82, matStd(0xffffff, mainColor, 2.0), false); // muzzle

  // Left arm brace
  addBox(g, 0.14, 0.24, 0.22, -0.42, 0.58, 0.08, armorMat);

  // Subtle facing pointer chevron at feet for ultra-clear aiming when turning in place!
  const aimArrow = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.32, 3),
    new THREE.MeshBasicMaterial({ color: mainColor, transparent: true, opacity: 0.7 })
  );
  aimArrow.rotation.x = Math.PI / 2;
  aimArrow.position.set(0, 0.05, 0.78);
  g.add(aimArrow);

  // Invulnerability shield ring
  const shield = new THREE.Mesh(
    new THREE.TorusGeometry(0.72, 0.045, 8, 24),
    new THREE.MeshBasicMaterial({ color: mainColor, transparent: true, opacity: 0.75 })
  );
  shield.rotation.x = Math.PI / 2;
  shield.position.y = 0.55;
  shield.visible = false;

  g.add(legL, legR, shield);
  g.userData = { legL, legR, shield, body: g };
  return g;
}

// ── Classic Arcade-Inspired Voxel/Retro 3D Enemies ─────────────────────────────
export function createEnemyMesh(type) {
  const g = new THREE.Group();

  if (type === 'burwor') {
    // Classic blue chomping monster with tall stalk eyes & wide toothed mouth
    const blue = matStd(0x2d8cff, 0x1655cc, 0.45, 0.35, 0.4);
    const lightBlue = matStd(0x5eb8ff, 0x2277ff, 0.4);
    const mouthDark = matStd(0x2c0612, 0x000000, 0);
    const white = matStd(0xffffff, 0xffffff, 0.9);
    const pupil = matStd(0xff2244, 0xff2244, 1.5);

    // Wide squat arcade body
    addBox(g, 0.86, 0.42, 0.66, 0, 0.48, -0.06, blue);
    addBox(g, 0.72, 0.16, 0.54, 0, 0.76, -0.06, lightBlue);
    // Big gaping front jaw cavity
    addBox(g, 0.68, 0.24, 0.2, 0, 0.42, 0.28, mouthDark);
    // Teeth!
    [-0.22, -0.07, 0.08, 0.22].forEach((tx) => {
      addBox(g, 0.07, 0.08, 0.06, tx, 0.5, 0.38, white, false);
      addBox(g, 0.07, 0.07, 0.06, tx, 0.34, 0.38, white, false);
    });
    // Tall expressive eyes on top
    addBox(g, 0.22, 0.22, 0.18, -0.22, 0.9, 0.16, white, false);
    addBox(g, 0.22, 0.22, 0.18, 0.22, 0.9, 0.16, white, false);
    addBox(g, 0.1, 0.1, 0.06, -0.22, 0.9, 0.26, pupil, false);
    addBox(g, 0.1, 0.1, 0.06, 0.22, 0.9, 0.26, pupil, false);
    // Stubby walking legs
    const legL = addBox(g, 0.22, 0.28, 0.28, -0.28, 0.14, 0, blue);
    const legR = addBox(g, 0.22, 0.28, 0.28, 0.28, 0.14, 0, blue);
    g.userData.legs = [legL, legR];
  } else if (type === 'garwor') {
    // Classic yellow arched dragon-beast with fangs & dorsal spines
    const yellow = matStd(0xffcc22, 0xbb7700, 0.45, 0.32, 0.45);
    const orange = matStd(0xff7711, 0xcc4400, 0.6);
    const white = matStd(0xffffff, 0xffffff, 0.8);
    const eyeRed = matStd(0xff2222, 0xff2222, 1.6);

    // Body + arched back
    addBox(g, 0.7, 0.42, 0.72, 0, 0.46, -0.06, yellow);
    addBox(g, 0.54, 0.22, 0.54, 0, 0.74, -0.1, orange);
    // Dorsal dragon spikes
    [-0.24, 0, 0.22].forEach((sz) => {
      addBox(g, 0.12, 0.24, 0.12, 0, 0.94, sz - 0.08, orange);
    });
    // Snout & open jaw
    addBox(g, 0.48, 0.22, 0.42, 0, 0.56, 0.42, yellow);
    addBox(g, 0.42, 0.1, 0.34, 0, 0.36, 0.4, yellow);
    addBox(g, 0.08, 0.1, 0.08, -0.14, 0.44, 0.56, white, false);
    addBox(g, 0.08, 0.1, 0.08, 0.14, 0.44, 0.56, white, false);
    // Fierce eyes
    addBox(g, 0.14, 0.12, 0.08, -0.2, 0.7, 0.28, eyeRed, false);
    addBox(g, 0.14, 0.12, 0.08, 0.2, 0.7, 0.28, eyeRed, false);
    // Tail behind
    addBox(g, 0.2, 0.16, 0.36, 0, 0.42, -0.56, orange);
    // Clawed feet
    const legL = addBox(g, 0.2, 0.26, 0.28, -0.26, 0.13, 0.02, yellow);
    const legR = addBox(g, 0.2, 0.26, 0.28, 0.26, 0.13, 0.02, yellow);
    g.userData.legs = [legL, legR];
  } else if (type === 'thorwor') {
    // Classic red horned scorpion-demon with pincers & tail
    const red = matStd(0xff2e4a, 0xaa0022, 0.55, 0.3, 0.5);
    const darkRed = matStd(0x881122, 0x440011, 0.35);
    const gold = matStd(0xffe066, 0xffaa00, 0.7);
    const eyeCyan = matStd(0xffffff, 0x2cf2ff, 1.8);

    // Bulky wide thorax
    addBox(g, 0.86, 0.52, 0.68, 0, 0.54, 0, red);
    addBox(g, 0.68, 0.2, 0.52, 0, 0.86, 0, darkRed);
    // Iconic twin tall curved horns
    addBox(g, 0.14, 0.42, 0.14, -0.34, 1.04, 0.08, gold);
    addBox(g, 0.12, 0.16, 0.22, -0.34, 1.24, 0.2, gold);
    addBox(g, 0.14, 0.42, 0.14, 0.34, 1.04, 0.08, gold);
    addBox(g, 0.12, 0.16, 0.22, 0.34, 1.24, 0.2, gold);
    // Glowing eyes
    addBox(g, 0.16, 0.12, 0.08, -0.2, 0.66, 0.36, eyeCyan, false);
    addBox(g, 0.16, 0.12, 0.08, 0.2, 0.66, 0.36, eyeCyan, false);
    // Front pincers
    addBox(g, 0.18, 0.18, 0.42, -0.44, 0.42, 0.42, red);
    addBox(g, 0.18, 0.18, 0.42, 0.44, 0.42, 0.42, red);
    // Curled scorpion tail
    addBox(g, 0.18, 0.46, 0.16, 0, 0.82, -0.42, red);
    addBox(g, 0.14, 0.16, 0.28, 0, 1.06, -0.32, gold);
    // Legs
    const legL = addBox(g, 0.22, 0.28, 0.28, -0.28, 0.14, 0, darkRed);
    const legR = addBox(g, 0.22, 0.28, 0.28, 0.28, 0.14, 0, darkRed);
    g.userData.legs = [legL, legR];
  } else if (type === 'worluk') {
    // Classic oversized arcade butterfly/moth bug
    const bodyMat = matStd(0x283618, 0x33cc22, 0.5, 0.3, 0.6);
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xa8ff5e,
      emissive: 0x55ee22,
      emissiveIntensity: 0.95,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    });
    const spotMat = matStd(0xffee33, 0xffcc00, 1.1);
    const eyeMat = matStd(0xff2244, 0xff2244, 1.8);

    // Segmented fat thorax
    addBox(g, 0.42, 0.42, 0.96, 0, 0.82, 0, bodyMat);
    addBox(g, 0.48, 0.16, 0.22, 0, 0.84, -0.18, spotMat, false);
    addBox(g, 0.48, 0.16, 0.22, 0, 0.84, 0.18, spotMat, false);
    // Antennae
    addBox(g, 0.06, 0.36, 0.06, -0.14, 1.12, 0.42, spotMat, false);
    addBox(g, 0.06, 0.36, 0.06, 0.14, 1.12, 0.42, spotMat, false);
    // Eyes
    addBox(g, 0.14, 0.14, 0.1, -0.16, 0.86, 0.5, eyeMat, false);
    addBox(g, 0.14, 0.14, 0.1, 0.16, 0.86, 0.5, eyeMat, false);

    // Broad segmented wings
    const wingL = new THREE.Group();
    wingL.position.set(-0.22, 0.84, 0);
    addBox(wingL, 0.78, 0.08, 0.74, -0.4, 0, 0, wingMat, false);
    addBox(wingL, 0.28, 0.1, 0.28, -0.48, 0.02, 0.1, spotMat, false);

    const wingR = new THREE.Group();
    wingR.position.set(0.22, 0.84, 0);
    addBox(wingR, 0.78, 0.08, 0.74, 0.4, 0, 0, wingMat, false);
    addBox(wingR, 0.28, 0.1, 0.28, 0.48, 0.02, 0.1, spotMat, false);

    g.add(wingL, wingR);
    g.userData.wings = [wingL, wingR];
  } else if (type === 'wizard') {
    // Classic menacing hooded purple/crimson Wizard of Wor
    const robeMat = matStd(0x8822ee, 0x5500bb, 0.65, 0.35, 0.35);
    const capeMat = matStd(0xcc1155, 0x880033, 0.5);
    const goldMat = matStd(0xffd93d, 0xffaa00, 0.7);
    const eyeMat = matStd(0x2cf2ff, 0x2cf2ff, 2.2);
    const orbMat = matStd(0xff4da6, 0xff2e93, 1.8);

    // Tiered flared retro robe
    addBox(g, 0.96, 0.36, 0.78, 0, 0.24, 0, robeMat);
    addBox(g, 0.78, 0.42, 0.62, 0, 0.62, 0, robeMat);
    addBox(g, 0.64, 0.36, 0.48, 0, 0.98, 0, robeMat);
    // Crimson shoulder mantle / cape
    addBox(g, 1.04, 0.18, 0.56, 0, 1.06, -0.06, capeMat);
    // Hooded head with deep shadow & glowing cyan eyes
    addBox(g, 0.52, 0.38, 0.46, 0, 1.32, 0.02, robeMat);
    addBox(g, 0.36, 0.18, 0.34, 0, 1.56, -0.06, robeMat); // tall point
    addBox(g, 0.38, 0.22, 0.08, 0, 1.28, 0.24, matStd(0x090212, 0, 0), false); // dark face cavity
    addBox(g, 0.11, 0.08, 0.06, -0.1, 1.3, 0.28, eyeMat, false);
    addBox(g, 0.11, 0.08, 0.06, 0.1, 1.3, 0.28, eyeMat, false);

    // Raised casting staff
    addBox(g, 0.09, 1.38, 0.09, 0.56, 0.86, 0.2, goldMat);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), orbMat);
    orb.position.set(0.56, 1.62, 0.2);
    g.add(orb);

    // Left casting hand
    addBox(g, 0.18, 0.18, 0.32, -0.52, 0.92, 0.22, robeMat);
    addBox(g, 0.14, 0.14, 0.14, -0.52, 0.92, 0.42, eyeMat, false);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.04, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0x2cf2ff, transparent: true, opacity: 0.78 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.2;
    g.add(halo);
    g.userData.halo = halo;
    g.userData.orb = orb;
  }

  return g;
}

export function setMeshOpacity(root, opacity) {
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    if (opacity >= 0.99) {
      obj.visible = true;
      obj.material.transparent = false;
      obj.material.opacity = 1;
    } else if (opacity <= 0.02) {
      obj.visible = false;
    } else {
      obj.visible = true;
      obj.material.transparent = true;
      obj.material.opacity = opacity;
    }
  });
}
