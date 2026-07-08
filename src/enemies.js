// ─── ENEMIES (levels 5+) ─────────────────────────────────────────────────────
// Patrollers that roam the maze corridors cell-to-cell. On contact the ball is
// knocked back to the start cell and loses points.

import { CONFIG } from './config.js';

export class Enemy {
  constructor(mazeData, cellX, cellZ, speed, offX, offZ, palette) {
    this.maze = mazeData;
    this.cellX = cellX;
    this.cellZ = cellZ;
    this.speed = speed;
    this.offX = offX;
    this.offZ = offZ;
    this.prevDir = null;

    const CS = CONFIG.CELL_SIZE;
    this.x = offX + cellX * CS + CS / 2;
    this.z = offZ + cellZ * CS + CS / 2;
    this._pickTarget();

    const geo = new THREE.OctahedronGeometry(CONFIG.ENEMY_RADIUS, 0);
    const mat = new THREE.MeshToonMaterial({ color: 0x111111 });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.set(this.x, CONFIG.ENEMY_RADIUS + 0.15, this.z);

    const outGeo = new THREE.OctahedronGeometry(CONFIG.ENEMY_RADIUS * 1.15, 0);
    const outMat = new THREE.MeshToonMaterial({ color: new THREE.Color(palette.orb), side: THREE.BackSide });
    this.outline = new THREE.Mesh(outGeo, outMat);
    this.outline.position.copy(this.mesh.position);
  }

  _pickTarget() {
    const dirs = this.maze.openDirs(this.cellX, this.cellZ);
    // Avoid immediately reversing unless dead end
    let options = dirs;
    if (this.prevDir && dirs.length > 1) {
      options = dirs.filter(d => !(d.dx === -this.prevDir.dx && d.dz === -this.prevDir.dz));
    }
    const d = options[Math.floor(Math.random() * options.length)];
    this.prevDir = d;
    this.cellX += d.dx;
    this.cellZ += d.dz;
    const CS = CONFIG.CELL_SIZE;
    this.targetX = this.offX + this.cellX * CS + CS / 2;
    this.targetZ = this.offZ + this.cellZ * CS + CS / 2;
  }

  update(dt, time) {
    const dx = this.targetX - this.x;
    const dz = this.targetZ - this.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    const step = this.speed * dt;
    if (dist <= step) {
      this.x = this.targetX;
      this.z = this.targetZ;
      this._pickTarget();
    } else {
      this.x += (dx / dist) * step;
      this.z += (dz / dist) * step;
    }
    // Menacing spin + pulse
    this.mesh.rotation.y += dt * 3;
    const pulse = 1 + Math.sin(time * 0.006) * 0.08;
    this.mesh.scale.setScalar(pulse);
    this.mesh.position.set(this.x, CONFIG.ENEMY_RADIUS + 0.15, this.z);
    this.outline.rotation.copy(this.mesh.rotation);
    this.outline.scale.setScalar(pulse);
    this.outline.position.copy(this.mesh.position);
  }

  hits(ballX, ballZ) {
    const dx = ballX - this.x, dz = ballZ - this.z;
    return Math.sqrt(dx * dx + dz * dz) < CONFIG.ENEMY_HIT_DIST;
  }
}

// Spawn enemies in cells far from the start so the player isn't hit instantly
export function spawnEnemies(mazeData, count, speed, offX, offZ, palette) {
  if (count <= 0) return [];
  const { cols, dist } = mazeData;
  const candidates = mazeData.grid
    .map((c, i) => ({ c, d: dist[i] }))
    .filter(({ d }) => d >= 4)
    .sort((a, b) => b.d - a.d);
  const enemies = [];
  for (let i = 0; i < count && candidates.length > 0; i++) {
    const pickIdx = Math.floor(Math.random() * Math.min(candidates.length, 8));
    const { c } = candidates.splice(pickIdx, 1)[0];
    enemies.push(new Enemy(mazeData, c.x, c.z, speed, offX, offZ, palette));
  }
  return enemies;
}
