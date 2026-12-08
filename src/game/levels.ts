import { Coord, LevelDef, TileType } from './types';

const CHAR_TO_TILE: Record<string, TileType> = {
  '.': 'empty',
  S: 'start',
  G: 'goal',
  '#': 'obstacle',
  W: 'wisp',
  L: 'lotus',
  A: 'portalA',
  B: 'portalB',
  K: 'switch',
  D: 'gate',
};

function parseGrid(lines: string[]): TileType[][] {
  return lines.map((line) =>
    line
      .trim()
      .split(/\s+/)
      .map((ch) => CHAR_TO_TILE[ch] ?? 'empty')
  );
}

export const CAMPAIGN_LEVELS: LevelDef[] = [
  {
    id: 'stage-1',
    number: 1,
    name: 'Whispering Shallows',
    subtitle: 'Trace a glowing path to the Crystal Pavilion',
    rows: 5,
    cols: 5,
    parSteps: 8,
    grid: parseGrid([
      'S . W # .',
      '# . . . .',
      '. . # . W',
      '. # . . .',
      '. . . # G',
    ]),
  },
  {
    id: 'stage-2',
    number: 2,
    name: 'Moonwell Crossing',
    subtitle: 'Step into Moonwells to bridge divided waters',
    rows: 5,
    cols: 5,
    parSteps: 14,
    grid: parseGrid([
      'S . . W .',
      '. # . # .',
      '. L . # A',
      '# # # # #',
      'A . W L G',
    ]),
  },
  {
    id: 'stage-3',
    number: 3,
    name: 'Sun-Dial Locks',
    subtitle: 'Awaken the Sun-Dial to unseal the Crystal Gate',
    rows: 6,
    cols: 6,
    parSteps: 18,
    grid: parseGrid([
      'S . W . . K',
      '# # # # # .',
      'G . L # D .',
      '# # . # . #',
      '# # . . . #',
      '# # # W . #',
    ]),
  },
  {
    id: 'stage-4',
    number: 4,
    name: 'Dewdrop Sanctuary',
    subtitle: 'Bloom every Lotus before seeking the Sanctuary',
    rows: 6,
    cols: 6,
    parSteps: 14,
    grid: parseGrid([
      'S . L # . .',
      '. # . # . .',
      'A . K # . .',
      '# # # # # #',
      'A . . W D G',
      '. W L . . #',
    ]),
  },
  {
    id: 'stage-5',
    number: 5,
    name: 'Starry Aegis',
    subtitle: 'Unite twin Moonwells and all starlight relics',
    rows: 7,
    cols: 7,
    parSteps: 26,
    grid: parseGrid([
      'S . W # B # G',
      '. # . # . # D',
      '. . L # L . .',
      'A # # # # # #',
      '. . . K . W A',
      '# # # . . # .',
      'B . L . W . .',
    ]),
  },
];

export function sameCoord(a: Coord, b: Coord): boolean {
  return a.r === b.r && a.c === b.c;
}

export function isAdjacent(a: Coord, b: Coord): boolean {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
}

export function findTileCoords(grid: TileType[][], target: TileType): Coord[] {
  const result: Coord[] = [];
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] === target) {
        result.push({ r, c });
      }
    }
  }
  return result;
}

export function getPortalTwin(grid: TileType[][], pos: Coord): Coord | null {
  const tile = grid[pos.r]?.[pos.c];
  if (tile !== 'portalA' && tile !== 'portalB') return null;
  const pairs = findTileCoords(grid, tile);
  for (const p of pairs) {
    if (!sameCoord(p, pos)) return p;
  }
  return null;
}

/**
 * BFS/DFS solver that finds a valid optimal path collecting ALL lotuses & wisps
 * and activating switches as needed to reach the goal.
 */
export function solveOptimalPath(
  level: LevelDef,
  currentPath: Coord[]
): Coord[] | null {
  const { grid, rows, cols } = level;
  const lotuses = findTileCoords(grid, 'lotus');
  const wisps = findTileCoords(grid, 'wisp');
  const switches = findTileCoords(grid, 'switch');

  const lotusIdx = new Map<string, number>();
  lotuses.forEach((p, i) => lotusIdx.set(`${p.r},${p.c}`, i));

  const wispIdx = new Map<string, number>();
  wisps.forEach((p, i) => wispIdx.set(`${p.r},${p.c}`, i));

  const targetLotusMask = (1 << lotuses.length) - 1;
  const targetWispMask = (1 << wisps.length) - 1;

  const visitedSet = new Set<string>();
  let lotusMask = 0;
  let wispMask = 0;
  let switchOn = switches.length === 0;

  for (const p of currentPath) {
    const key = `${p.r},${p.c}`;
    visitedSet.add(key);
    const li = lotusIdx.get(key);
    if (li !== undefined) lotusMask |= 1 << li;
    const wi = wispIdx.get(key);
    if (wi !== undefined) wispMask |= 1 << wi;
    if (grid[p.r][p.c] === 'switch') switchOn = true;
  }

  const head = currentPath[currentPath.length - 1];
  if (!head) return null;

  // If already at goal with everything collected, return empty extension
  if (
    grid[head.r][head.c] === 'goal' &&
    lotusMask === targetLotusMask &&
    wispMask === targetWispMask
  ) {
    return currentPath;
  }

  const dirs = [
    { dr: -1, dc: 0 },
    { dr: 1, dc: 0 },
    { dr: 0, dc: -1 },
    { dr: 0, dc: 1 },
  ];

  // Iterative deepening / bounded DFS for shortest full-collection path
  let bestSolution: Coord[] | null = null;
  const maxAllowedSteps = rows * cols;
  let iterations = 0;
  const MAX_ITER = 35000;

  function dfs(
    curr: Coord,
    path: Coord[],
    visited: Set<string>,
    lMask: number,
    wMask: number,
    sw: boolean
  ) {
    if (iterations++ > MAX_ITER) return;
    if (bestSolution && path.length >= bestSolution.length) return;
    if (path.length > maxAllowedSteps) return;

    if (grid[curr.r][curr.c] === 'goal') {
      if (lMask === targetLotusMask && wMask === targetWispMask) {
        bestSolution = [...path];
      }
      return;
    }

    for (const { dr, dc } of dirs) {
      const nr = curr.r + dr;
      const nc = curr.c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;

      const nKey = `${nr},${nc}`;
      if (visited.has(nKey)) continue;

      const tile = grid[nr][nc];
      if (tile === 'obstacle') continue;
      if (tile === 'gate' && !sw) continue;
      if (tile === 'goal' && (lMask !== targetLotusMask || wMask !== targetWispMask)) {
        continue;
      }

      const nextVisited = new Set(visited);
      nextVisited.add(nKey);

      let nextL = lMask;
      const li = lotusIdx.get(nKey);
      if (li !== undefined) nextL |= 1 << li;

      let nextW = wMask;
      const wi = wispIdx.get(nKey);
      if (wi !== undefined) nextW |= 1 << wi;

      const nextSw = sw || tile === 'switch';
      const nextStep: Coord = { r: nr, c: nc };

      // Check portal warp
      const twin = getPortalTwin(grid, nextStep);
      if (twin) {
        const twinKey = `${twin.r},${twin.c}`;
        if (nextVisited.has(twinKey)) continue;
        nextVisited.add(twinKey);
        dfs(
          twin,
          [...path, nextStep, twin],
          nextVisited,
          nextL,
          nextW,
          nextSw
        );
      } else {
        dfs(nextStep, [...path, nextStep], nextVisited, nextL, nextW, nextSw);
      }
    }
  }

  dfs(head, currentPath, visitedSet, lotusMask, wispMask, switchOn);

  // Fallback: if all wisps + lotuses from current position isn't reachable, solve for lotuses + goal
  if (!bestSolution) {
    iterations = 0;
    function dfsMin(
      curr: Coord,
      path: Coord[],
      visited: Set<string>,
      lMask: number,
      sw: boolean
    ) {
      if (iterations++ > MAX_ITER) return;
      if (bestSolution && path.length >= bestSolution.length) return;
      if (grid[curr.r][curr.c] === 'goal') {
        if (lMask === targetLotusMask) {
          bestSolution = [...path];
        }
        return;
      }
      for (const { dr, dc } of dirs) {
        const nr = curr.r + dr;
        const nc = curr.c + dc;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
        const nKey = `${nr},${nc}`;
        if (visited.has(nKey)) continue;
        const tile = grid[nr][nc];
        if (tile === 'obstacle') continue;
        if (tile === 'gate' && !sw) continue;
        if (tile === 'goal' && lMask !== targetLotusMask) continue;

        const nextVisited = new Set(visited);
        nextVisited.add(nKey);
        let nextL = lMask;
        const li = lotusIdx.get(nKey);
        if (li !== undefined) nextL |= 1 << li;
        const nextSw = sw || tile === 'switch';
        const nextStep: Coord = { r: nr, c: nc };
        const twin = getPortalTwin(grid, nextStep);
        if (twin) {
          const twinKey = `${twin.r},${twin.c}`;
          if (nextVisited.has(twinKey)) continue;
          nextVisited.add(twinKey);
          dfsMin(twin, [...path, nextStep, twin], nextVisited, nextL, nextSw);
        } else {
          dfsMin(nextStep, [...path, nextStep], nextVisited, nextL, nextSw);
        }
      }
    }
    dfsMin(head, currentPath, visitedSet, lotusMask, switchOn);
  }

  return bestSolution;
}

/**
 * Generates a guaranteed-solvable 6x6 Endless Sanctuary puzzle by carving a random
 * self-avoiding walk from Start to Goal, placing Lotuses & Wisps on the walk,
 * and adding Shadow Briars off the walk.
 */
export function generateEndlessLevel(roundNumber: number): LevelDef {
  const rows = 6;
  const cols = 6;
  const dirs = [
    { dr: -1, dc: 0 },
    { dr: 1, dc: 0 },
    { dr: 0, dc: -1 },
    { dr: 0, dc: 1 },
  ];

  // Carve a randomized self-avoiding walk of decent length (13–18 tiles)
  let walk: Coord[] = [];
  for (let attempt = 0; attempt < 40; attempt++) {
    const startR = Math.floor(Math.random() * 2);
    const startC = Math.floor(Math.random() * 2);
    const currWalk: Coord[] = [{ r: startR, c: startC }];
    const used = new Set<string>([`${startR},${startC}`]);

    for (let step = 0; step < 22; step++) {
      const head = currWalk[currWalk.length - 1];
      const candidates = dirs
        .map((d) => ({ r: head.r + d.dr, c: head.c + d.dc }))
        .filter(
          (p) =>
            p.r >= 0 &&
            p.r < rows &&
            p.c >= 0 &&
            p.c < cols &&
            !used.has(`${p.r},${p.c}`)
        );
      if (candidates.length === 0) break;
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      currWalk.push(pick);
      used.add(`${pick.r},${pick.c}`);
    }

    if (currWalk.length >= 13) {
      walk = currWalk;
      break;
    }
  }

  // Fallback walk if RNG somehow didn't hit length >= 13
  if (walk.length < 13) {
    walk = [
      { r: 0, c: 0 },
      { r: 0, c: 1 },
      { r: 0, c: 2 },
      { r: 1, c: 2 },
      { r: 2, c: 2 },
      { r: 2, c: 3 },
      { r: 3, c: 3 },
      { r: 4, c: 3 },
      { r: 4, c: 4 },
      { r: 4, c: 5 },
      { r: 3, c: 5 },
      { r: 2, c: 5 },
      { r: 1, c: 5 },
      { r: 0, c: 5 },
    ];
  }

  const grid: TileType[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => 'empty' as TileType)
  );

  const walkSet = new Set(walk.map((p) => `${p.r},${p.c}`));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!walkSet.has(`${r},${c}`) && Math.random() < 0.42) {
        grid[r][c] = 'obstacle';
      }
    }
  }

  const start = walk[0];
  const goal = walk[walk.length - 1];
  grid[start.r][start.c] = 'start';
  grid[goal.r][goal.c] = 'goal';

  // Place 2 Lotuses and 2 Wisps along interior points of the walk
  const interiorIndices = Array.from({ length: walk.length - 2 }, (_, i) => i + 1);
  // Shuffle interior indices
  for (let i = interiorIndices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [interiorIndices[i], interiorIndices[j]] = [interiorIndices[j], interiorIndices[i]];
  }

  const lotus1 = walk[interiorIndices[0]];
  const lotus2 = walk[interiorIndices[1]];
  const wisp1 = walk[interiorIndices[2]];
  const wisp2 = walk[interiorIndices[3]];
  grid[lotus1.r][lotus1.c] = 'lotus';
  grid[lotus2.r][lotus2.c] = 'lotus';
  grid[wisp1.r][wisp1.c] = 'wisp';
  grid[wisp2.r][wisp2.c] = 'wisp';

  const level: LevelDef = {
    id: `endless-${roundNumber}`,
    number: 5 + roundNumber,
    name: `Endless Sanctuary ${roundNumber}`,
    subtitle: 'Illuminated lagoon woven anew from starlight',
    rows,
    cols,
    grid,
    parSteps: walk.length - 1,
    isEndless: true,
  };

  // Tighten parSteps to actual optimal solution if shorter
  const opt = solveOptimalPath(level, [start]);
  if (opt) {
    level.parSteps = opt.length - 1;
  }

  return level;
}
