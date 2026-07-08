// ─── MAZE GENERATION (recursive backtracker + BFS farthest-cell exit) ────────
export function generateMaze(cols, rows) {
  const grid = [];
  for (let z = 0; z < rows; z++) {
    for (let x = 0; x < cols; x++) {
      grid.push({ x, z, walls: { N: true, S: true, E: true, W: true }, visited: false });
    }
  }
  const idx = (x, z) => z * cols + x;
  const cell = (x, z) => (x >= 0 && x < cols && z >= 0 && z < rows) ? grid[idx(x, z)] : null;

  const DIRS = [
    { dx: 0, dz: -1, wall: 'N', opp: 'S' },
    { dx: 0, dz:  1, wall: 'S', opp: 'N' },
    { dx: 1, dz:  0, wall: 'E', opp: 'W' },
    { dx:-1, dz:  0, wall: 'W', opp: 'E' },
  ];

  const stack = [grid[0]];
  grid[0].visited = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const neighbors = [];
    for (const d of DIRS) {
      const nb = cell(cur.x + d.dx, cur.z + d.dz);
      if (nb && !nb.visited) neighbors.push({ nb, d });
    }
    if (neighbors.length > 0) {
      const { nb, d } = neighbors[Math.floor(Math.random() * neighbors.length)];
      cur.walls[d.wall] = false;
      nb.walls[d.opp] = false;
      nb.visited = true;
      stack.push(nb);
    } else {
      stack.pop();
    }
  }

  // BFS from start to find farthest cell (exit placement)
  const dist = new Array(cols * rows).fill(-1);
  dist[0] = 0;
  const queue = [0];
  let farthestIdx = 0;
  while (queue.length > 0) {
    const ci = queue.shift();
    const cx = ci % cols, cz = Math.floor(ci / cols);
    for (const d of DIRS) {
      if (!grid[ci].walls[d.wall]) {
        const ni = idx(cx + d.dx, cz + d.dz);
        if (dist[ni] === -1) {
          dist[ni] = dist[ci] + 1;
          if (dist[ni] > dist[farthestIdx]) farthestIdx = ni;
          queue.push(ni);
        }
      }
    }
  }

  const deadEnds = grid.filter(c =>
    ['N','S','E','W'].filter(w => !c.walls[w]).length === 1
  );

  return { grid, cols, rows, start: { x: 0, z: 0 }, exit: grid[farthestIdx], deadEnds, dist,
    openDirs(x, z) {
      const c = cell(x, z);
      if (!c) return [];
      return DIRS.filter(d => !c.walls[d.wall]);
    },
  };
}
