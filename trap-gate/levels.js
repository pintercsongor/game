// Tile size = 32px, Viewport = 25 x 14 (800 x 448)
// Levels are now 48–60 tiles long (~1536–1920 px) with deceptive hidden traps!
const TILE = 32;
const COLS = 25;
const ROWS = 14;
const WORLD_W = COLS * TILE;
const WORLD_H = ROWS * TILE;

const blk = (tx, ty, tw = 1, th = 1, opts = {}) => ({
  x: tx * TILE,
  y: ty * TILE,
  w: tw * TILE,
  h: th * TILE,
  ...opts,
});

const spk = (tx, ty, dir = 'up', opts = {}) => ({
  x: tx * TILE,
  y: ty * TILE,
  w: TILE,
  h: TILE,
  dir,
  ...opts,
});

const saw = (tx, ty, opts = {}) => ({
  x: tx * TILE + TILE / 2,
  y: ty * TILE + TILE / 2,
  r: opts.r || 16,
  ...opts,
});

const zone = (tx, ty, tw, th, kind, opts = {}) => ({
  x: tx * TILE,
  y: ty * TILE,
  w: tw * TILE,
  h: th * TILE,
  kind,
  stealth: opts.stealth !== undefined ? opts.stealth : true,
  ...opts,
});

const rect = (x1, x2, y1, y2) => ({
  xMin: x1 * TILE,
  xMax: x2 * TILE,
  yMin: y1 * TILE,
  yMax: y2 * TILE,
});

const sign = (tx, ty, text, color = '#9c92b8') => ({
  x: tx * TILE,
  y: ty * TILE,
  text,
  color,
});

const cp = (tx, ty, opts = {}) => ({ tx, ty, ...opts });

const PALETTES = {
  castle: {
    bg: '#161124',
    bgGrid: '#221a36',
    wall: '#5a436e',
    wallHi: '#7e6196',
    wallLo: '#332440',
    accent: '#ff4769',
    spike: '#ff5270',
    door: '#ffd447',
  },
  sewer: {
    bg: '#0c1c18',
    bgGrid: '#132b24',
    wall: '#2f6e59',
    wallHi: '#4da083',
    wallLo: '#193d31',
    accent: '#63ff8d',
    spike: '#a6ff4d',
    door: '#ffd447',
  },
  lava: {
    bg: '#1f0d12',
    bgGrid: '#30151c',
    wall: '#7a2c2f',
    wallHi: '#ad4448',
    wallLo: '#451618',
    accent: '#ff8a2b',
    spike: '#ff5f2b',
    door: '#ffe066',
  },
  ice: {
    bg: '#0f1829',
    bgGrid: '#192942',
    wall: '#3c6b94',
    wallHi: '#6ca4d4',
    wallLo: '#213c54',
    accent: '#57e8ff',
    spike: '#a6f6ff',
    door: '#ffd447',
  },
  cyber: {
    bg: '#110c21',
    bgGrid: '#20153d',
    wall: '#4d2b8a',
    wallHi: '#7948cf',
    wallLo: '#28154a',
    accent: '#ff3dc7',
    spike: '#ff3dc7',
    door: '#38f2ff',
  },
  gold: {
    bg: '#1d160c',
    bgGrid: '#2e2313',
    wall: '#8c6528',
    wallHi: '#bd8f3e',
    wallLo: '#4f3813',
    accent: '#ffd447',
    spike: '#ff4769',
    door: '#4dff9e',
  },
};

function borderWalls(cols, { top = true, bottom = false, left = true, right = true } = {}) {
  const arr = [];
  if (top) arr.push(blk(0, 0, cols, 1));
  if (left) arr.push(blk(0, 0, 1, ROWS));
  if (right) arr.push(blk(cols - 1, 0, 1, ROWS));
  if (bottom) arr.push(blk(0, ROWS - 1, cols, 1));
  return arr;
}

function pitSpikes(fromX, toX, y = 13) {
  const arr = [];
  for (let x = fromX; x < toX; x++) arr.push(spk(x, y, 'up'));
  return arr;
}

const LEVELS = [
  // =========================================================
  // 1. HAMIS BIZTONSÁG (50 tiles)
  // =========================================================
  {
    id: 1,
    name: 'HAMIS BIZTONSÁG',
    cols: 50,
    palette: PALETTES.castle,
    spawn: { tx: 2, ty: 10 },
    checkpoints: [cp(24.5, 9.75)],
    door: {
      tx: 46,
      ty: 9.2,
      dodgeTriggers: [
        {
          ...rect(43.8, 47.5, 7, 12),
          toX: 39.5 * TILE,
          toY: 9.2 * TILE,
          msg: 'NEM OLYAN GYORSAN.',
          spawnSpikes: [spk(46, 10, 'up')],
        },
        {
          ...rect(38.2, 41, 7, 12),
          toX: 46 * TILE,
          toY: 6.2 * TILE,
          msg: 'FENT.',
          spawnBlocks: [blk(42, 8, 5.5, 1)],
        },
      ],
    },
    intro: 'SEMMI NEM AZ, AMINEK LÁTSZIK',
    blocks: [
      ...borderWalls(50),
      blk(0, 11, 7, 3),
      // Hidden falling tiles (look identical!)
      blk(7, 11, 2, 1, { fallOnApproach: rect(6.2, 9.4, 8, 12), shake: 0.05 }),
      blk(9, 11, 4, 3),
      // Fake tile bridge that crumbles immediately on touch
      blk(13, 11, 2, 1, { fake: true }),
      blk(15, 11, 4, 3),
      // Moving gap block that slides right when you jump toward it
      blk(19, 11, 2, 1, { moveOnApproach: { ...rect(17.5, 20.5, 7, 12), dx: 1.8 * TILE, dy: 0, speed: 340 } }),
      blk(22, 11, 5, 3), // checkpoint area
      // Section 2
      blk(27, 11, 2, 1, { fallOnStep: true, shake: 0.14 }),
      blk(29, 11, 4, 3),
      blk(34, 9.5, 2, 1),
      blk(36, 9.5, 1.5, 1, { fake: true }), // trap step!
      blk(38, 11, 12, 3),
      // Stepping stone up to moved door
      blk(39, 9, 2, 1),
      // Deceptive ceiling drop block
      blk(31, 1, 1.5, 1, { fallOnApproach: rect(29.8, 32.8, 1, 12), fallDir: 1, shake: 0.08, killOnFall: true }),
    ],
    spikes: [
      ...pitSpikes(7, 9),
      ...pitSpikes(13, 15),
      ...pitSpikes(19, 22),
      ...pitSpikes(27, 29),
      ...pitSpikes(33, 38),
      // Hidden pop-up spikes
      spk(11, 10, 'up', { hidden: true, trigger: rect(9.5, 12.6, 7, 12) }),
      spk(17, 10, 'up', { hidden: true, trigger: rect(15.6, 18.6, 7, 12) }),
      spk(26, 10, 'up', { hidden: true, trigger: rect(25, 27.6, 7, 12) }),
      spk(41.5, 10, 'up', { hidden: true, trigger: rect(40, 43, 7, 12) }),
      // Ceiling falling spike
      spk(16, 1, 'down', { fallOnZone: rect(14.8, 17.4, 1, 12), fallSpeed: 640 }),
      spk(30, 1, 'down', { fallOnZone: rect(28.9, 31.4, 1, 12), fallSpeed: 640 }),
      // Side shooting spike
      spk(48, 10, 'left', { hidden: true, moveOnZone: rect(43, 47, 7, 12), dx: -3 * TILE, dy: 0, speed: 400 }),
    ],
    saws: [],
    zones: [
      // Level 1 combo: sudden wind gust + sticky floor + spring ambush!
      zone(16, 6.5, 2.2, 4.5, 'wind', { pushX: -120, label: 'SZÉLLÖKÉS!' }),
      zone(32, 6, 1.4, 5, 'combo', {
        label: 'KETTŐS CSAPDA!',
        setInvert: true,
        spawnSpikes: [spk(34, 1, 'down', { fallSpeed: 540 })],
      }),
      zone(37.5, 6, 1.2, 5, 'invert', { value: false, label: 'NORMÁL!' }),
    ],
    signs: [],
  },

  // =========================================================
  // 2. REJTETT TÜSKÉK (52 tiles)
  // =========================================================
  {
    id: 2,
    name: 'REJTETT TÜSKÉK',
    cols: 52,
    palette: PALETTES.sewer,
    spawn: { tx: 2, ty: 10 },
    checkpoints: [cp(26, 9.75)],
    door: { tx: 48.5, ty: 9.2 },
    fakeDoors: [{ tx: 37.8, ty: 9.2, msg: 'EZ NEM AZ.' }],
    intro: 'MINDEN LÉPÉS EGY CSAPDA',
    blocks: [
      ...borderWalls(52),
      blk(0, 11, 6, 3),
      blk(8, 11, 6, 3),
      blk(16, 10, 3, 4),
      blk(21, 11, 7, 3), // checkpoint
      blk(25, 11, 1.2, 1, { stickyTrap: true, stickyTime: 0.75, msg: 'RAGADTÁL!' }),
      blk(28, 11, 2, 1, { fallOnApproach: rect(27.2, 30.2, 8, 12), shake: 0.04 }),
      blk(30, 11, 3, 3),
      blk(35, 11, 5.5, 3), // fake door island
      blk(42, 10, 3, 1, { moveOnApproach: { ...rect(39.6, 42.4, 6, 11.5), dx: 0, dy: -1.5 * TILE, speed: 290 } }),
      blk(45, 11, 7, 3),
      // Hidden safety block well above fake door (64px clearance below it!)
      blk(37, 6.2, 2, 1, { hidden: true, revealDist: 80 }),
      // Upper trap slab that falls
      blk(10, 1, 2, 1, { fallOnApproach: rect(9, 12.2, 1, 12), fallDir: 1, shake: 0.06, killOnFall: true }),
      blk(23, 1, 1.5, 1, { fallOnApproach: rect(21.8, 24.8, 1, 12), fallDir: 1, shake: 0.06, killOnFall: true }),
    ],
    spikes: [
      ...pitSpikes(6, 8),
      ...pitSpikes(14, 16),
      ...pitSpikes(19, 21),
      ...pitSpikes(28, 30),
      ...pitSpikes(33, 35),
      ...pitSpikes(40, 45),
      // Hidden pop-ups
      spk(4.5, 10, 'up', { hidden: true, trigger: rect(3.2, 5.8, 7, 12) }),
      spk(9, 10, 'up', { hidden: true, trigger: rect(7.5, 10.6, 7, 12) }),
      spk(12.5, 10, 'up', { hidden: true, trigger: rect(11, 13.8, 7, 12) }),
      spk(17.5, 9, 'up', { hidden: true, trigger: rect(16, 18.8, 6, 11) }),
      spk(22.5, 10, 'up', { hidden: true, trigger: rect(21, 23.6, 7, 12) }),
      spk(30.8, 10, 'up', { hidden: true, trigger: rect(29.8, 32.0, 7, 12) }),
      spk(46.5, 10, 'up', { hidden: true, trigger: rect(45, 48, 7, 12) }),
      // Falling spikes
      spk(11.5, 1, 'down', { fallOnZone: rect(10.3, 12.8, 1, 12), fallSpeed: 650 }),
      // Side shooting spike right before door
      spk(50, 10, 'left', { hidden: true, moveOnZone: rect(46.2, 49.5, 7, 12), dx: -3.2 * TILE, dy: 0, speed: 440 }),
    ],
    saws: [
      saw(20, 6, { x2: 20 * TILE + 16, y2: 10.5 * TILE, speed: 2.3, r: 15 }),
    ],
    zones: [
      // Hidden teleport back right before fake door + spring ambush!
      zone(11, 6, 1.2, 5, 'wind', { pushX: 115, label: 'HÁTSZÉL!' }),
      zone(33.7, 9.6, 1, 1.4, 'teleport', { toX: 30.2, toY: 9.2, label: 'VISSZA!' }),
      zone(45.5, 6, 1.2, 5, 'combo', {
        label: 'MEGFORDUL!',
        setInvert: true,
        spawnSaws: [saw(47.8, 10.5, { rushToX: 44.5 * TILE, rushToY: 10.5 * TILE, rushSpeed: 390, r: 14 })],
      }),
      zone(47.6, 6, 1, 5, 'invert', { value: false, label: 'NORMÁL' }),
    ],
    signs: [],
  },

  // =========================================================
  // 3. MOZGÓ CSAPDÁK (54 tiles)
  // =========================================================
  {
    id: 3,
    name: 'MOZGÓ CSAPDÁK',
    cols: 54,
    palette: PALETTES.ice,
    spawn: { tx: 2, ty: 9 },
    checkpoints: [cp(26.5, 8.75)],
    door: {
      tx: 50,
      ty: 6.2,
      dodgeTriggers: [
        {
          ...rect(48.2, 51.8, 4.5, 8.5),
          toX: 50 * TILE,
          toY: 9.2 * TILE,
          msg: 'ALATTA!',
        },
      ],
    },
    intro: 'SEMMI NEM MARAD EGY HELYBEN',
    blocks: [
      ...borderWalls(54),
      blk(0, 10, 5, 4),
      blk(7, 10, 3, 1, { moveOnApproach: { ...rect(4.6, 7.6, 6, 11), dx: 0, dy: -2 * TILE, speed: 280 } }),
      blk(12, 8, 3, 1, { fallOnStep: true, shake: 0.22 }),
      blk(16.5, 8, 2, 1, { oscillate: { dx: 0, dy: -2.2 * TILE, speed: 2.2, phase: 0 } }),
      blk(20, 10, 2, 1, { fake: true }), // fake bridge!
      blk(22.5, 10, 6, 4), // checkpoint
      blk(23.5, 10, 1.5, 1, { springTrap: true, springPower: 760, msg: 'BOING!' }),
      // Section 2
      blk(30.5, 10, 2.5, 1, { oscillate: { dx: 2.2 * TILE, dy: 0, speed: 2.4, phase: 0.8 } }),
      blk(35.5, 9, 2.5, 1, { fallOnStep: true, shake: 0.2 }),
      blk(39.5, 10, 3, 1, { moveOnApproach: { ...rect(37.4, 40.4, 6, 11), dx: 1.5 * TILE, dy: -1.5 * TILE, speed: 320 } }),
      blk(44, 10, 2.5, 1, { fallOnApproach: rect(42.8, 46.2, 7, 11), shake: 0.1 }),
      // End tower (gap on right to drop to lower door!)
      blk(48, 8, 3.2, 1),
      blk(48, 11, 6, 3),
    ],
    spikes: [
      ...pitSpikes(5, 22),
      ...pitSpikes(28, 48),
      spk(25, 9, 'up', { hidden: true, trigger: rect(23.5, 26.2, 6, 11) }),
      spk(48.2, 7, 'up'),
      spk(49.5, 10, 'up', { hidden: true, trigger: rect(48, 51, 9, 12) }),
      // Falling spikes
      spk(13.5, 1, 'down', { fallOnZone: rect(12.2, 14.8, 1, 12), fallSpeed: 640 }),
      spk(36.5, 1, 'down', { fallOnZone: rect(35.2, 37.8, 1, 12), fallSpeed: 640 }),
    ],
    saws: [
      saw(15.2, 4.5, { x2: 15.2 * TILE + 16, y2: 10 * TILE, speed: 2.5, r: 15 }),
      saw(34, 10, { rushZone: rect(30, 33.8, 6, 12), rushToX: 34 * TILE, rushToY: 4 * TILE, rushSpeed: 480, r: 15 }),
      saw(46, 5.5, { x2: 46 * TILE + 16, y2: 10.2 * TILE, speed: 2.7, r: 15 }),
    ],
    zones: [
      // Level 3 combo: headwind over moving platforms + midair gravity ambush!
      zone(17, 4, 2, 5, 'wind', { pushX: -110, label: 'SZEMBESZÉL!' }),
      zone(36, 4.5, 1.5, 5, 'combo', {
        label: 'KOMBÓ!',
        setInvert: true,
        spawnSpikes: [spk(39.5, 1, 'down', { fallSpeed: 560 })],
      }),
      zone(42, 6, 1.5, 5, 'invert', { value: false, label: 'NORMÁL' }),
    ],
    signs: [],
  },

  // =========================================================
  // 4. LÁTHATATLAN GRAVITÁCIÓ (54 tiles)
  // =========================================================
  {
    id: 4,
    name: 'LÁTHATATLAN GRAVITÁCIÓ',
    cols: 54,
    palette: PALETTES.cyber,
    spawn: { tx: 2, ty: 10 },
    checkpoints: [cp(28, 9.75)],
    door: { tx: 50, ty: 9.2 },
    fakeDoors: [{ tx: 37, ty: 9.2, msg: 'NEM!' }],
    intro: 'NÉHA FELFELÉ VISZ AZ ÚT',
    blocks: [
      ...borderWalls(54, { bottom: true }),
      blk(0, 11, 9, 3),
      blk(9, 11, 8, 3, { style: 'lava' }),
      blk(17, 11, 14, 3), // checkpoint
      blk(31, 11, 5, 3, { style: 'lava' }),
      blk(36, 11, 3, 3),
      blk(39, 11, 6, 3, { style: 'lava' }),
      blk(45, 11, 9, 3),
      // Ceiling walkways
      blk(6, 1, 15, 1),
      blk(11.5, 1, 2, 1, { fallOnApproach: rect(10.2, 13.8, 1, 5), fallDir: 1, shake: 0.08 }),
      blk(29, 1, 18, 1),
      blk(35, 1, 2, 1, { fake: true }),
    ],
    spikes: [
      ...pitSpikes(9, 17, 10),
      ...pitSpikes(31, 36, 10),
      ...pitSpikes(39, 45, 10),
      // Ceiling spikes
      spk(8.5, 2, 'down'),
      spk(14.5, 2, 'down'),
      spk(18, 2, 'down', { hidden: true, trigger: rect(16.6, 19.6, 1, 5) }),
      spk(33, 2, 'down'),
      spk(38, 2, 'down', { hidden: true, trigger: rect(36.5, 39.5, 1, 5) }),
      spk(42, 2, 'down'),
      // Falling trap near finish
      spk(47, 1, 'down', { fallOnZone: rect(45.8, 48.2, 1, 12), fallSpeed: 640 }),
      // Floor pop-up
      spk(23, 10, 'up', { hidden: true, trigger: rect(21.5, 24.5, 7, 12) }),
    ],
    saws: [
      saw(25, 10, { rushZone: rect(22, 24.8, 7, 12), rushToX: 28 * TILE, rushToY: 10.5 * TILE, rushSpeed: 420, r: 15 }),
    ],
    zones: [
      // All STEALTH gravity zones!
      zone(6.2, 5, 1.5, 6, 'gravity', { value: -1, label: '↑ GRAVITÁCIÓ!' }),
      zone(18, 1.2, 1.5, 5, 'gravity', { value: 1, label: '↓ VISSZA!' }),
      zone(29.2, 5, 1.5, 6, 'gravity', { value: -1, label: '↑ ÚJRA!' }),
      zone(36.8, 1.2, 1.2, 4, 'combo', {
        label: '↑ + ⇄!',
        setInvert: true,
        spawnSaws: [saw(41, 2.5, { rushToX: 38 * TILE, rushToY: 2.5 * TILE, rushSpeed: 380, r: 14 })],
      }),
      zone(45.2, 1.2, 1.5, 5, 'gravity', { value: 1, label: '↓ LE!' }),
      zone(45.2, 6, 1.5, 5, 'invert', { value: false, label: 'NORMÁL' }),
    ],
    signs: [],
  },

  // =========================================================
  // 5. TÜKÖR LABIRINTUS (52 tiles)
  // =========================================================
  {
    id: 5,
    name: 'TÜKÖR LABIRINTUS',
    cols: 52,
    palette: PALETTES.gold,
    spawn: { tx: 2, ty: 10 },
    checkpoints: [cp(26, 9.75, { inverted: false })],
    door: { tx: 48, ty: 9.2 },
    intro: 'JOBB? BAL? MINDKETTŐ.',
    blocks: [
      ...borderWalls(52),
      blk(0, 11, 6, 3),
      blk(8, 10, 4, 4),
      blk(14, 9, 3, 5),
      blk(19, 10, 3, 4),
      blk(24, 11, 5, 3), // checkpoint
      blk(31, 10, 3, 4),
      blk(36, 9, 2.5, 1, { fallOnStep: true, shake: 0.2 }),
      blk(40.5, 10, 2.5, 4),
      blk(45, 11, 7, 3),
    ],
    spikes: [
      ...pitSpikes(6, 8),
      ...pitSpikes(12, 14),
      ...pitSpikes(17, 19),
      ...pitSpikes(22, 24),
      ...pitSpikes(29, 31),
      ...pitSpikes(34, 40),
      ...pitSpikes(43, 45),
      spk(10, 9, 'up', { hidden: true, trigger: rect(8.2, 11.4, 5, 11) }),
      spk(20.5, 9, 'up', { hidden: true, trigger: rect(19, 21.8, 5, 11) }),
      spk(32.5, 9, 'up', { hidden: true, trigger: rect(31, 33.8, 5, 11) }),
      spk(41.5, 9, 'up', { hidden: true, trigger: rect(40.2, 42.8, 5, 11) }),
      spk(46.5, 1, 'down', { fallOnZone: rect(45.2, 47.8, 1, 12), fallSpeed: 640 }),
    ],
    saws: [
      saw(16, 4.5, { x2: 16 * TILE + 16, y2: 8.5 * TILE, speed: 2.3, r: 14 }),
    ],
    zones: [
      // Stealth invert traps!
      zone(4, 5, 1.2, 6, 'invert', { value: true, label: '⇄ FORDÍTOTT!' }),
      zone(15.2, 4, 1.2, 5, 'invert', { value: false, label: '⇄ NORMÁL' }),
      zone(20, 5, 1.2, 5, 'invert', { value: true, label: '⇄ ÚJRA FORDÍTOTT!' }),
      zone(24.5, 6, 1.5, 5, 'invert', { value: false, label: '⇄ NORMÁL' }),
      zone(31.2, 5, 1.2, 5, 'invert', { value: true, label: '⇄ HAHA!' }),
      zone(34.5, 5, 1.5, 5, 'wind', { pushX: -120, label: 'SZÉL!' }),
      zone(41.2, 5, 1.2, 5, 'invert', { value: false, label: '⇄ NORMÁL' }),
      zone(45.4, 6, 0.9, 5, 'combo', {
        label: 'UTOLSÓ KOMBÓ!',
        setInvert: true,
        spawnSpikes: [spk(48.5, 1, 'down', { fallSpeed: 580 })],
      }),
    ],
    signs: [],
  },

  // =========================================================
  // 6. AZ ÖRÖK MENEKÜLÉS (56 tiles)
  // =========================================================
  {
    id: 6,
    name: 'AZ ÖRÖK MENEKÜLÉS',
    cols: 56,
    palette: PALETTES.lava,
    spawn: { tx: 2, ty: 10 },
    checkpoints: [cp(28, 9.75)],
    door: {
      tx: 9,
      ty: 9.2,
      dodgeTriggers: [
        { ...rect(7.2, 10.6, 7, 12), toX: 16 * TILE, toY: 7.2 * TILE, msg: 'FUTÁS!', spawnSpikes: [spk(9, 10, 'up')] },
        { ...rect(14.5, 17.8, 5, 9.5), toX: 25 * TILE, toY: 9.2 * TILE, msg: 'MÉG MINDIG!', spawnSpikes: [spk(16, 8, 'up')] },
        { ...rect(23.5, 26.8, 7, 12), toX: 35 * TILE, toY: 7.2 * TILE, msg: 'GYERE!', spawnSpikes: [spk(25, 10, 'up')] },
        { ...rect(33.5, 36.8, 5, 9.5), toX: 43 * TILE, toY: 9.2 * TILE, msg: 'MAJDNEM!' },
        { ...rect(41.5, 44.8, 7, 12), toX: 52 * TILE, toY: 6.2 * TILE, msg: 'ITT VÁRLAK.' },
      ],
    },
    intro: 'KAPJ EL, HA TUDSZ',
    blocks: [
      ...borderWalls(56),
      blk(0, 11, 12, 3),
      blk(14, 9, 5, 1),
      blk(21, 11, 10, 3), // checkpoint
      blk(33, 9, 5, 1),
      blk(40, 11, 8, 3),
      blk(49.5, 8.2, 6.5, 5.8),
      // Hidden falling trap tile
      blk(45, 11, 2, 1, { fallOnApproach: rect(44, 47.4, 8, 12), shake: 0.08 }),
    ],
    spikes: [
      ...pitSpikes(12, 14),
      ...pitSpikes(19, 21),
      ...pitSpikes(31, 33),
      ...pitSpikes(38, 40),
      ...pitSpikes(48, 50),
      spk(45, 13, 'up'), spk(46, 13, 'up'),
      spk(22.5, 1, 'down', { fallOnZone: rect(21.2, 23.8, 1, 12), fallSpeed: 640 }),
      spk(41.5, 1, 'down', { fallOnZone: rect(40.2, 42.8, 1, 12), fallSpeed: 640 }),
    ],
    saws: [
      saw(15, 11.5, { x2: 19 * TILE, y2: 11.5 * TILE, speed: 2.3, r: 15 }),
      saw(35, 11.5, { x2: 39 * TILE, y2: 11.5 * TILE, speed: 2.6, r: 15 }),
      saw(48.8, 4.5, { x2: 48.8 * TILE, y2: 8 * TILE, speed: 2.6, r: 14 }),
    ],
    zones: [
      zone(10.5, 6, 1.2, 5, 'wind', { pushX: 110, label: 'GYORSULJ!' }),
      zone(29, 6, 1.2, 5, 'combo', {
        label: 'FORDULAT!',
        setInvert: true,
        spawnSpikes: [spk(32, 1, 'down', { fallSpeed: 520 })],
      }),
      zone(33.5, 5, 1.2, 5, 'invert', { value: false, label: 'NORMÁL' }),
      zone(42.5, 9.4, 1.2, 1.6, 'teleport', { toX: 39.2, toY: 9.2, label: 'VISSZADOB!' }),
    ],
    signs: [],
  },

  // =========================================================
  // 7. VAKREPÜLÉS (50 tiles) — True stealth hidden blocks!
  // =========================================================
  {
    id: 7,
    name: 'VAKREPÜLÉS',
    cols: 50,
    palette: PALETTES.castle,
    spawn: { tx: 2, ty: 10 },
    checkpoints: [cp(24.5, 9.75)],
    door: { tx: 46, ty: 5.2 },
    fakeDoors: [
      { tx: 28, ty: 9.2, msg: 'BIZTOS?' },
      { tx: 46, ty: 9.2, msg: 'EZ IS HAMIS!' },
    ],
    intro: 'LÉPJ A SEMMIBE',
    blocks: [
      ...borderWalls(50),
      blk(0, 11, 5, 3),
      // Completely invisible hidden stepping stones!
      blk(6.5, 10, 2, 1, { hidden: true, revealDist: 92 }),
      blk(10, 9, 2, 1, { hidden: true, revealDist: 92 }),
      blk(13.5, 10, 2, 1, { hidden: true, revealDist: 92 }),
      blk(17, 11, 2, 1, { hidden: true, revealDist: 92 }),
      blk(21, 11, 8, 3), // checkpoint + fake door
      // Section 2: clean hidden stepping stones + decoy fake block above!
      blk(31, 10, 2, 1, { hidden: true, revealDist: 96 }),
      blk(31, 7.2, 2, 1, { fake: true }),
      blk(34.5, 10, 2, 1, { hidden: true, revealDist: 92 }),
      blk(38, 11, 12, 3), // floor with second fake door
      blk(40, 9, 2, 1, { hidden: true, revealDist: 96 }),
      blk(42.8, 7.5, 2, 1, { hidden: true, revealDist: 96 }),
      blk(45, 7, 4, 1), // real door platform
    ],
    spikes: [
      ...pitSpikes(5, 21),
      ...pitSpikes(29, 38),
      spk(22.5, 10, 'up', { hidden: true, trigger: rect(21.2, 23.6, 7, 12) }),
      spk(41, 10, 'up', { hidden: true, trigger: rect(39.6, 42.2, 7, 12) }),
    ],
    saws: [
      saw(36.5, 5, { x2: 36.5 * TILE, y2: 10 * TILE, speed: 2.3, r: 14 }),
    ],
    zones: [
      zone(25.6, 9.7, 1.0, 1.3, 'teleport', { toX: 21.2, toY: 9.2, label: 'CSAPDA PORTÁL!' }),
      zone(39, 5, 1.5, 5, 'combo', {
        label: 'SZÉL + FORDÍTOTT!',
        setInvert: true,
        spawnSaws: [saw(43.8, 10, { rushToX: 39.5 * TILE, rushToY: 10 * TILE, rushSpeed: 360, r: 14 })],
      }),
      zone(43.2, 6, 1.2, 4, 'invert', { value: false, label: 'NORMÁL' }),
    ],
    signs: [],
  },

  // =========================================================
  // 8. FŰRÉSZPOKOL (54 tiles)
  // =========================================================
  {
    id: 8,
    name: 'FŰRÉSZPOKOL',
    cols: 54,
    palette: PALETTES.lava,
    spawn: { tx: 2, ty: 10 },
    checkpoints: [cp(27, 9.75)],
    door: { tx: 50.5, ty: 9.2 },
    intro: 'NE ÁLLJ MEG',
    blocks: [
      ...borderWalls(54),
      blk(0, 11, 54, 3),
      // Hidden spring + sticky traps mixed with saws!
      blk(9, 11, 1.5, 1, { stickyTrap: true, stickyTime: 0.7, msg: 'LASSÚ!' }),
      blk(28.5, 11, 1.5, 1, { springTrap: true, springPower: 780, msg: 'BOING!' }),
      // Elevated "safe" islands (actually traps!)
      blk(13, 8, 3, 1),
      blk(35, 8, 3, 1),
      // Trap falling blocks in ceiling
      blk(22, 1, 2, 1, { fallOnApproach: rect(20.8, 24.2, 1, 12), fallDir: 1, shake: 0.08, killOnFall: true }),
      blk(42, 1, 2, 1, { fallOnApproach: rect(40.8, 44.2, 1, 12), fallDir: 1, shake: 0.08, killOnFall: true }),
    ],
    spikes: [
      // Island 1 ambush
      spk(13, 1, 'down', { fallOnZone: rect(12.6, 16.4, 1, 9.5), fallSpeed: 460, delay: 0.35 }),
      spk(14, 1, 'down', { fallOnZone: rect(12.6, 16.4, 1, 9.5), fallSpeed: 460, delay: 0.35 }),
      spk(15, 1, 'down', { fallOnZone: rect(12.6, 16.4, 1, 9.5), fallSpeed: 460, delay: 0.35 }),
      // Island 2 ambush
      spk(35, 1, 'down', { fallOnZone: rect(34.6, 38.4, 1, 9.5), fallSpeed: 460, delay: 0.35 }),
      spk(36, 1, 'down', { fallOnZone: rect(34.6, 38.4, 1, 9.5), fallSpeed: 460, delay: 0.35 }),
      spk(37, 1, 'down', { fallOnZone: rect(34.6, 38.4, 1, 9.5), fallSpeed: 460, delay: 0.35 }),
      // Hidden floor spikes between saws
      spk(10, 10, 'up', { hidden: true, trigger: rect(8.6, 11.4, 7, 12) }),
      spk(30.5, 10, 'up', { hidden: true, trigger: rect(29.2, 31.8, 7, 12) }),
      spk(48.5, 10, 'up', { hidden: true, trigger: rect(47.2, 49.8, 7, 12) }),
    ],
    saws: [
      saw(7, 10.5, { rushZone: rect(4.8, 8, 7, 12), rushToX: 11 * TILE, rushToY: 10.5 * TILE, rushSpeed: 460, r: 16 }),
      saw(18.5, 5, { x2: 18.5 * TILE, y2: 10.5 * TILE, speed: 2.5, r: 16 }),
      saw(24.5, 10.5, { x2: 26 * TILE, y2: 10.5 * TILE, speed: 3.1, r: 16 }),
      saw(32.5, 10.5, { rushZone: rect(29.5, 33.2, 7, 12), rushToX: 29 * TILE, rushToY: 10.5 * TILE, rushSpeed: 480, r: 16 }),
      saw(40.5, 4.5, { x2: 40.5 * TILE, y2: 10.5 * TILE, speed: 2.8, r: 16 }),
      saw(46, 10.5, { x2: 49.2 * TILE, y2: 10.5 * TILE, speed: 3.2, r: 16 }),
    ],
    zones: [
      zone(19.5, 6, 1.5, 5, 'wind', { pushX: 120, label: 'LÖKÉS!' }),
      zone(36.5, 5, 1.3, 6, 'combo', {
        label: 'KÁOSZ!',
        setInvert: true,
        spawnSpikes: [spk(39.5, 10, 'up')],
      }),
      zone(43, 6, 1.2, 5, 'invert', { value: false, label: 'NORMÁL' }),
    ],
    signs: [],
  },

  // =========================================================
  // 9. A NAGY CSAPDA (56 tiles)
  // =========================================================
  {
    id: 9,
    name: 'A NAGY CSAPDA',
    cols: 56,
    palette: PALETTES.cyber,
    spawn: { tx: 2, ty: 10 },
    checkpoints: [cp(28, 9.75)],
    door: { tx: 52, ty: 9.2 },
    fakeDoors: [
      { tx: 7, ty: 9.2, msg: 'HAHA! NEM EZ!' },
      { tx: 42, ty: 9.2, msg: 'SZINTÉN HAMIS!' },
    ],
    intro: 'MINDEN TRÜKK EGYSZERRE',
    blocks: [
      ...borderWalls(56),
      blk(0, 11, 9, 3),
      blk(9, 11, 8, 3, { style: 'lava' }),
      blk(17, 11, 13, 3), // checkpoint
      blk(30, 11, 6, 3, { style: 'lava' }),
      blk(36, 11, 10, 3),
      blk(46, 11, 3, 1, { fallOnStep: true, shake: 0.16 }),
      blk(49, 11, 7, 3),
      // Ceiling paths
      blk(8, 1, 12, 1),
      blk(29, 1, 10, 1),
      blk(33, 1, 2, 1, { fake: true }),
    ],
    spikes: [
      ...pitSpikes(9, 17, 10),
      ...pitSpikes(30, 36, 10),
      ...pitSpikes(46, 49, 13),
      spk(12, 2, 'down'),
      spk(15, 2, 'down', { hidden: true, trigger: rect(13.6, 16.5, 1, 5) }),
      spk(32, 2, 'down'),
      spk(22.5, 10, 'up', { hidden: true, trigger: rect(21, 24, 7, 12) }),
      spk(38.5, 10, 'up', { hidden: true, trigger: rect(37, 40, 7, 12) }),
      spk(50.5, 1, 'down', { fallOnZone: rect(49.2, 51.8, 1, 12), fallSpeed: 640 }),
    ],
    saws: [
      saw(25, 6, { x2: 25 * TILE, y2: 10.5 * TILE, speed: 2.6, r: 15 }),
      saw(45, 5, { x2: 45 * TILE, y2: 10.5 * TILE, speed: 2.8, r: 15 }),
    ],
    zones: [
      zone(8.4, 5, 1.3, 6, 'gravity', { value: -1, label: '↑ GRAVITÁCIÓ!' }),
      zone(11, 1.2, 1.2, 4, 'invert', { value: true, label: '⇄ FORDÍTOTT!' }),
      zone(17.5, 1.2, 1.5, 5, 'gravity', { value: 1, label: '↓ VISSZA!' }),
      zone(17.5, 6, 2.2, 5, 'invert', { value: false, label: '⇄ NORMÁL' }),
      zone(29.2, 5, 1.3, 6, 'gravity', { value: -1, label: '↑ ÚJRA!' }),
      zone(33, 1.2, 1.5, 4, 'wind', { pushX: -120, label: 'SZÉL!' }),
      zone(36.2, 1.2, 1.5, 5, 'gravity', { value: 1, label: '↓ LE!' }),
      zone(44.2, 9.4, 1.2, 1.6, 'teleport', { toX: 39.5, toY: 9.2, label: 'VISSZAKÜLDVE!' }),
    ],
    signs: [],
  },

  // =========================================================
  // 10. AZ ÖRDÖG VÁRA (60 tiles — Grand Finale!)
  // =========================================================
  {
    id: 10,
    name: 'AZ ÖRDÖG VÁRA',
    cols: 60,
    palette: PALETTES.gold,
    spawn: { tx: 2, ty: 10 },
    checkpoints: [cp(30, 9.75)],
    door: {
      tx: 55.5,
      ty: 6.2,
      dodgeTriggers: [
        {
          ...rect(53.5, 57.5, 4.5, 8.6),
          toX: 55.5 * TILE,
          toY: 9.2 * TILE,
          msg: 'UTOLSÓ TRÜKK!',
          spawnSpikes: [spk(55, 7.2, 'up')],
        },
        {
          ...rect(54.2, 57.5, 8.8, 12),
          toX: 50.5 * TILE,
          toY: 9.2 * TILE,
          msg: 'VISSZAFELÉ!',
          spawnSpikes: [spk(55.5, 10, 'up')],
        },
      ],
    },
    fakeDoors: [
      { tx: 19, ty: 9.2, msg: 'CSAK CSALÉTEK!' },
      { tx: 46, ty: 9.2, msg: 'MAJDNEM!' },
    ],
    intro: 'AZ UTOLSÓ PRÓBA',
    blocks: [
      ...borderWalls(60),
      // 1. Start + falling bridge + fake step
      blk(0, 11, 4, 3),
      blk(4, 11, 2, 1, { fallOnApproach: rect(3.4, 6.2, 8, 12), shake: 0.08 }),
      blk(6, 11, 4, 3),
      blk(10, 11, 2, 1, { fake: true }),
      blk(12, 11, 9, 3), // fake door at 19
      // 2. Gravity corridor
      blk(21, 11, 8, 3, { style: 'lava' }),
      blk(18, 1, 13, 1),
      // 3. Checkpoint safe island
      blk(29, 11, 5, 3),
      blk(31.5, 11, 1.5, 1, { stickyTrap: true, stickyTime: 0.65, msg: 'RAGADTÁL!' }),
      // 4. Invisible jump sequence
      blk(36, 10, 2, 1, { hidden: true, revealDist: 92 }),
      blk(39.5, 9, 2, 1, { hidden: true, revealDist: 92 }),
      blk(42.5, 10, 2, 1, { fake: true }),
      blk(44, 11, 16, 3),
      // Final upper ledge (reachable & drop-gap on left!)
      blk(53.5, 8.2, 4, 0.8),
    ],
    spikes: [
      ...pitSpikes(4, 6),
      ...pitSpikes(10, 12),
      ...pitSpikes(21, 29, 10),
      ...pitSpikes(34, 44),
      // Hidden pop-ups
      spk(8, 10, 'up', { hidden: true, trigger: rect(6.6, 9.4, 7, 12) }),
      spk(15, 10, 'up', { hidden: true, trigger: rect(13.6, 16.4, 7, 12) }),
      spk(32.5, 10, 'up', { hidden: true, trigger: rect(31.2, 33.8, 7, 12) }),
      spk(48.5, 10, 'up', { hidden: true, trigger: rect(47.2, 49.8, 7, 12) }),
      // Ceiling spikes
      spk(23, 2, 'down'),
      spk(26.5, 2, 'down', { hidden: true, trigger: rect(25.2, 28, 1, 5) }),
      // Falling ceiling spikes
      spk(13.5, 1, 'down', { fallOnZone: rect(12.2, 14.8, 1, 12), fallSpeed: 640 }),
      spk(47, 1, 'down', { fallOnZone: rect(45.8, 48.2, 1, 12), fallSpeed: 640 }),
      // Side shooting spike at finale
      spk(58, 10, 'left', { hidden: true, moveOnZone: rect(51, 56, 7, 12), dx: -3.5 * TILE, dy: 0, speed: 450 }),
    ],
    saws: [
      saw(17, 5, { x2: 17 * TILE, y2: 10.5 * TILE, speed: 2.5, r: 15 }),
      saw(52, 4.5, { x2: 52 * TILE, y2: 10.2 * TILE, speed: 2.8, r: 15 }),
    ],
    zones: [
      // Stealth gravity + invert!
      zone(18.2, 5, 1.3, 6, 'gravity', { value: -1, label: '↑ GRAVITÁCIÓ!' }),
      zone(29.2, 1.2, 1.5, 5, 'gravity', { value: 1, label: '↓ VISSZA!' }),
      zone(45.2, 6, 1.1, 5, 'combo', {
        label: 'FINÁLÉ KOMBÓ!',
        setInvert: true,
        spawnSaws: [saw(49, 10.5, { rushToX: 45 * TILE, rushToY: 10.5 * TILE, rushSpeed: 390, r: 14 })],
      }),
      zone(52.5, 6, 1.2, 5, 'invert', { value: false, label: '⇄ NORMÁL!' }),
    ],
    signs: [],
  },
];
