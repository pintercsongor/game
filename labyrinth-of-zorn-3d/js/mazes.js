export const COLS = 13;
export const ROWS = 9;
export const TILE = 1.85;
export const WARP_ROW = 4;

export const BOARD_W = COLS * TILE;
export const BOARD_D = ROWS * TILE;

export const DIRS = {
  up:    { dc: 0, dr: -1, angle: Math.PI },
  down:  { dc: 0, dr: 1,  angle: 0 },
  left:  { dc: -1, dr: 0, angle: -Math.PI / 2 },
  right: { dc: 1, dr: 0,  angle: Math.PI / 2 },
};

export const DIR_KEYS = ['up', 'down', 'left', 'right'];

export function cellToWorld(col, row) {
  return {
    x: (col - (COLS - 1) / 2) * TILE,
    z: (row - (ROWS - 1) / 2) * TILE,
  };
}

export function worldToCell(x, z) {
  return {
    col: Math.max(0, Math.min(COLS - 1, Math.round(x / TILE + (COLS - 1) / 2))),
    row: Math.max(0, Math.min(ROWS - 1, Math.round(z / TILE + (ROWS - 1) / 2))),
  };
}

function createEmptyWalls() {
  const h = Array.from({ length: ROWS + 1 }, () => Array(COLS).fill(false));
  const v = Array.from({ length: ROWS }, () => Array(COLS + 1).fill(false));

  for (let c = 0; c < COLS; c++) {
    h[0][c] = true;
    h[ROWS][c] = true;
  }
  for (let r = 0; r < ROWS; r++) {
    v[r][0] = r !== WARP_ROW;
    v[r][COLS] = r !== WARP_ROW;
  }
  return { h, v };
}

function addH(maze, r, cStart, cEnd) {
  for (let c = cStart; c <= cEnd; c++) maze.h[r][c] = true;
}

function addV(maze, c, rStart, rEnd) {
  for (let r = rStart; r <= rEnd; r++) maze.v[r][c] = true;
}

// 6 complex, symmetric, tactical Wizard of Wor-inspired 13x9 arenas
export const MAZE_DEFS = [
  {
    name: 'ARÉNA',
    color: 0x2b8fff,
    accent: 0x2cf2ff,
    build() {
      const m = createEmptyWalls();
      // Warp lane lips
      addH(m, 4, 0, 1); addH(m, 5, 0, 1);
      addH(m, 4, 11, 12); addH(m, 5, 11, 12);

      // Upper bastions
      addH(m, 1, 2, 4); addH(m, 1, 8, 10);
      addV(m, 2, 1, 2); addV(m, 11, 1, 2);
      addV(m, 4, 2, 3); addV(m, 9, 2, 3);
      addH(m, 2, 5, 7);

      // Central sanctum (4-way entries)
      addH(m, 3, 5, 7);
      addH(m, 6, 5, 7);
      addV(m, 4, 4, 5);
      addV(m, 9, 4, 5);
      addH(m, 4, 6, 6);
      addH(m, 5, 6, 6);

      // Mid flank dividers
      addH(m, 3, 1, 2); addH(m, 3, 10, 11);
      addH(m, 6, 1, 2); addH(m, 6, 10, 11);
      addV(m, 3, 5, 6); addV(m, 10, 5, 6);

      // Lower cover & spawn alcoves
      addH(m, 7, 1, 3); addH(m, 7, 9, 11);
      addH(m, 8, 4, 5); addH(m, 8, 7, 8);
      addV(m, 6, 6, 7); addV(m, 7, 6, 7);
      return m;
    },
  },
  {
    name: 'KATAKOMBA',
    color: 0x3b6bff,
    accent: 0x7b61ff,
    build() {
      const m = createEmptyWalls();
      addH(m, 4, 0, 1); addH(m, 5, 0, 1);
      addH(m, 4, 11, 12); addH(m, 5, 11, 12);

      // Layered horizontal tomb corridors
      addH(m, 1, 1, 3); addH(m, 1, 5, 7); addH(m, 1, 9, 11);
      addV(m, 2, 1, 2); addV(m, 11, 1, 2);
      addH(m, 2, 3, 4); addH(m, 2, 8, 9);
      addV(m, 5, 1, 3); addV(m, 8, 1, 3);
      addH(m, 3, 1, 2); addH(m, 3, 10, 11);
      addH(m, 3, 6, 6);

      // Central crypt pillars
      addV(m, 3, 4, 5); addV(m, 10, 4, 5);
      addH(m, 4, 4, 5); addH(m, 4, 7, 8);
      addH(m, 5, 4, 5); addH(m, 5, 7, 8);

      // Lower chambers
      addV(m, 2, 6, 7); addV(m, 11, 6, 7);
      addH(m, 6, 2, 3); addH(m, 6, 9, 10);
      addV(m, 5, 6, 7); addV(m, 8, 6, 7);
      addH(m, 7, 4, 5); addH(m, 7, 7, 8);
      addH(m, 8, 1, 2); addH(m, 8, 10, 11);
      return m;
    },
  },
  {
    name: 'DUPLA ERŐD',
    color: 0x1ea3ff,
    accent: 0x00ffaa,
    build() {
      const m = createEmptyWalls();
      addH(m, 4, 0, 0); addH(m, 5, 0, 0);
      addH(m, 4, 12, 12); addH(m, 5, 12, 12);

      // Left fortress box (open top/bottom/right)
      addV(m, 2, 2, 3); addV(m, 2, 5, 6);
      addV(m, 5, 2, 3); addV(m, 5, 5, 6);
      addH(m, 2, 2, 3); addH(m, 7, 2, 3);
      addH(m, 4, 2, 3); addH(m, 5, 2, 3);

      // Right fortress box (mirror)
      addV(m, 8, 2, 3); addV(m, 8, 5, 6);
      addV(m, 11, 2, 3); addV(m, 11, 5, 6);
      addH(m, 2, 9, 10); addH(m, 7, 9, 10);
      addH(m, 4, 9, 10); addH(m, 5, 9, 10);

      // Central spine & bridges
      addH(m, 1, 4, 8);
      addV(m, 6, 1, 2); addV(m, 7, 1, 2);
      addH(m, 3, 6, 6);
      addH(m, 6, 6, 6);
      addV(m, 6, 7, 8); addV(m, 7, 7, 8);
      addH(m, 8, 4, 8);
      return m;
    },
  },
  {
    name: 'LABIRINTUS',
    color: 0x4f78ff,
    accent: 0xff5599,
    build() {
      const m = createEmptyWalls();
      addH(m, 4, 0, 1); addH(m, 5, 0, 1);
      addH(m, 4, 11, 12); addH(m, 5, 11, 12);

      addH(m, 1, 1, 2); addH(m, 1, 4, 5); addH(m, 1, 7, 8); addH(m, 1, 10, 11);
      addV(m, 1, 2, 2); addV(m, 12, 2, 2);
      addV(m, 3, 1, 3); addV(m, 10, 1, 3);
      addH(m, 2, 4, 4); addH(m, 2, 8, 8);
      addV(m, 6, 2, 3); addV(m, 7, 2, 3);
      addH(m, 3, 2, 2); addH(m, 3, 10, 10);
      addH(m, 3, 4, 5); addH(m, 3, 7, 8);

      addV(m, 4, 4, 5); addV(m, 9, 4, 5);
      addH(m, 4, 5, 5); addH(m, 4, 7, 7);
      addH(m, 5, 5, 5); addH(m, 5, 7, 7);

      addV(m, 2, 5, 7); addV(m, 11, 5, 7);
      addH(m, 6, 3, 4); addH(m, 6, 8, 9);
      addV(m, 6, 6, 7); addV(m, 7, 6, 7);
      addH(m, 7, 1, 2); addH(m, 7, 10, 11);
      addH(m, 8, 3, 5); addH(m, 8, 7, 9);
      return m;
    },
  },
  {
    name: 'KERESZTCSARNOK',
    color: 0x16a8ff,
    accent: 0xffd93d,
    build() {
      const m = createEmptyWalls();
      addH(m, 4, 0, 1); addH(m, 5, 0, 1);
      addH(m, 4, 11, 12); addH(m, 5, 11, 12);

      // Corner pockets
      addH(m, 2, 0, 1); addV(m, 2, 0, 1);
      addH(m, 2, 11, 12); addV(m, 11, 0, 1);
      addH(m, 7, 0, 1); addV(m, 2, 7, 8);
      addH(m, 7, 11, 12); addV(m, 11, 7, 8);

      // Outer ring baffles
      addH(m, 1, 3, 5); addH(m, 1, 7, 9);
      addH(m, 8, 3, 5); addH(m, 8, 7, 9);
      addV(m, 3, 2, 3); addV(m, 10, 2, 3);
      addV(m, 3, 5, 6); addV(m, 10, 5, 6);

      // Grand cross center
      addH(m, 3, 4, 5); addH(m, 3, 7, 8);
      addH(m, 6, 4, 5); addH(m, 6, 7, 8);
      addV(m, 5, 2, 3); addV(m, 8, 2, 3);
      addV(m, 5, 5, 6); addV(m, 8, 5, 6);
      addH(m, 4, 6, 6); addH(m, 5, 6, 6);
      return m;
    },
  },
  {
    name: 'CITADELLA',
    color: 0x6b5bff,
    accent: 0x2cf2ff,
    build() {
      const m = createEmptyWalls();
      addH(m, 4, 0, 1); addH(m, 5, 0, 1);
      addH(m, 4, 11, 12); addH(m, 5, 11, 12);

      // Citadel outer gates
      addH(m, 1, 2, 4); addH(m, 1, 8, 10);
      addV(m, 1, 2, 3); addV(m, 12, 2, 3);
      addV(m, 1, 5, 6); addV(m, 12, 5, 6);
      addH(m, 8, 2, 4); addH(m, 8, 8, 10);

      // Second defensive ring
      addH(m, 2, 3, 5); addH(m, 2, 7, 9);
      addV(m, 3, 3, 3); addV(m, 10, 3, 3);
      addV(m, 3, 5, 5); addV(m, 10, 5, 5);
      addH(m, 7, 3, 5); addH(m, 7, 7, 9);

      // Inner keep
      addV(m, 4, 3, 5); addV(m, 9, 3, 5);
      addH(m, 3, 5, 7);
      addH(m, 6, 5, 7);
      addV(m, 6, 4, 4); addV(m, 7, 4, 4);
      addH(m, 4, 4, 4); addH(m, 4, 8, 8);
      addH(m, 5, 4, 4); addH(m, 5, 8, 8);
      return m;
    },
  },
];

export function hasWall(maze, col, row, dir) {
  if (dir === 'up') {
    if (row < 0 || row > ROWS - 1 || col < 0 || col > COLS - 1) return true;
    return maze.h[row][col];
  }
  if (dir === 'down') {
    if (row < 0 || row > ROWS - 1 || col < 0 || col > COLS - 1) return true;
    return maze.h[row + 1][col];
  }
  if (dir === 'left') {
    if (row === WARP_ROW && col === 0) return false;
    if (row < 0 || row > ROWS - 1 || col < 0 || col > COLS - 1) return true;
    return maze.v[row][col];
  }
  if (dir === 'right') {
    if (row === WARP_ROW && col === COLS - 1) return false;
    if (row < 0 || row > ROWS - 1 || col < 0 || col > COLS - 1) return true;
    return maze.v[row][col + 1];
  }
  return true;
}

export function getNextCell(col, row, dir) {
  const d = DIRS[dir];
  let nc = col + d.dc;
  let nr = row + d.dr;
  let warped = false;

  if (row === WARP_ROW) {
    if (nc < 0) {
      nc = COLS - 1;
      warped = true;
    } else if (nc >= COLS) {
      nc = 0;
      warped = true;
    }
  }
  return { col: nc, row: nr, warped };
}
