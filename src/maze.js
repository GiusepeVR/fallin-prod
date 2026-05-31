// Part of Fallin — see /index.html and /README.md.
// ─── 3. MAZE GENERATION ──────────────────────────────────────────────────────
function generateMaze(cols, rows) {
  const grid = [];
  for (let z = 0; z < rows; z++) {
    for (let x = 0; x < cols; x++) {
      grid.push({ x, z, walls: { N: true, S: true, E: true, W: true }, visited: false });
    }
  }
  const idx = (x, z) => z * cols + x;
  const cell = (x, z) => (x >= 0 && x < cols && z >= 0 && z < rows) ? grid[idx(x, z)] : null;

  const stack = [];
  const start = grid[0];
  start.visited = true;
  stack.push(start);

  // BFS distance map for farthest cell
  const dist = new Array(cols * rows).fill(-1);
  dist[0] = 0;

  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const neighbors = [];
    const dirs = [
      { dx: 0, dz: -1, wall: 'N', opp: 'S' },
      { dx: 0, dz:  1, wall: 'S', opp: 'N' },
      { dx: 1, dz:  0, wall: 'E', opp: 'W' },
      { dx:-1, dz:  0, wall: 'W', opp: 'E' },
    ];
    for (const d of dirs) {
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

  // BFS from start to find farthest cell
  const queue = [0];
  dist[0] = 0;
  let farthestIdx = 0;
  const visited2 = new Array(cols * rows).fill(false);
  visited2[0] = true;
  while (queue.length > 0) {
    const ci = queue.shift();
    const cx = ci % cols, cz = Math.floor(ci / cols);
    const c = grid[ci];
    const dirs2 = [
      { dx: 0, dz: -1, wall: 'N' },
      { dx: 0, dz:  1, wall: 'S' },
      { dx: 1, dz:  0, wall: 'E' },
      { dx:-1, dz:  0, wall: 'W' },
    ];
    for (const d of dirs2) {
      if (!c.walls[d.wall]) {
        const ni = idx(cx + d.dx, cz + d.dz);
        if (!visited2[ni]) {
          visited2[ni] = true;
          dist[ni] = dist[ci] + 1;
          if (dist[ni] > dist[farthestIdx]) farthestIdx = ni;
          queue.push(ni);
        }
      }
    }
  }

  // Dead ends: cells with exactly 1 open wall
  const deadEnds = grid.filter(c => {
    const open = ['N','S','E','W'].filter(w => !c.walls[w]).length;
    return open === 1;
  });

  const exitCell = grid[farthestIdx];
  return { grid, cols, rows, start: { x: 0, z: 0 }, exit: exitCell, deadEnds };
}
