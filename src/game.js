// ─── GAME: scene, level building, physics, main loop ─────────────────────────
import { CONFIG, paletteForLevel, difficultyForLevel } from './config.js';
import { generateMaze } from './maze.js';
import { spawnEnemies } from './enemies.js';
import { hud } from './hud.js';

export class Game {
  constructor({ audio, input, onLevelComplete }) {
    this.audio = audio;
    this.input = input;
    this.onLevelComplete = onLevelComplete || (() => {});

    // Physics / game state
    this.vx = 0; this.vz = 0;
    this.ax = 0; this.az = 0;
    this.wallAABBs = [];
    this.exitWorldPos = { x: 0, z: 0 };
    this.startWorldPos = { x: 0, z: 0 };
    this.currentLevel = 1;
    this.orbsCollected = 0;
    this.totalOrbs = 0;
    this.totalScore = 0;
    this.gamePaused = true;
    this.transitioning = false;
    this.levelStartTime = 0;
    this.levelElapsed = 0;
    this.invulnUntil = 0;

    // Camera / effects
    this.camLeadX = 0; this.camLeadZ = 0;
    this.shakeX = 0; this.shakeZ = 0;
    this.shakeDecay = 0;

    // Scene objects
    this.levelGroup = null;
    this.ballMesh = null;
    this.ballOutlineMesh = null;
    this.orbMeshes = [];
    this.portalRing = null;
    this.enemies = [];

    this._setupScene();

    // Let the audio engine react to game state
    audio.getSpeedRatio = () => Math.sqrt(this.vx ** 2 + this.vz ** 2) / CONFIG.MAX_SPEED;
    audio.isPaused = () => this.gamePaused;

    hud.onBannerClick(() => {
      if (this.gamePaused && !this.transitioning) this.initLevel(this.currentLevel);
    });
  }

  _setupScene() {
    const canvas = document.getElementById('c');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = false;
    this.renderer.setClearColor(0x000000, 1);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 500);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.6);
    dirLight.position.set(10, 20, 10);
    this.scene.add(dirLight);

    window.addEventListener('resize', () => {
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
    });
  }

  _makeToon(color, opts = {}) {
    return new THREE.MeshToonMaterial({ color: new THREE.Color(color), ...opts });
  }

  _makeOutline(geo, scale = CONFIG.OUTLINE_SCALE) {
    const mat = new THREE.MeshToonMaterial({ color: 0x000000, side: THREE.BackSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.scale.setScalar(scale);
    return mesh;
  }

  // ── LEVEL BUILD ──
  buildLevel(mazeData, palette, diff) {
    if (this.levelGroup) {
      this.scene.remove(this.levelGroup);
      this.levelGroup.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach(m => m.dispose());
          else o.material.dispose();
        }
      });
    }
    this.levelGroup = new THREE.Group();
    this.scene.add(this.levelGroup);
    this.scene.background = new THREE.Color(palette.bg);

    const { grid, cols, rows, exit, deadEnds } = mazeData;
    const CS = CONFIG.CELL_SIZE, WH = CONFIG.WALL_HEIGHT, WT = CONFIG.WALL_THICKNESS;
    const offX = -(cols * CS) / 2;
    const offZ = -(rows * CS) / 2;

    // Floor
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(cols * CS, rows * CS), this._makeToon(palette.floor));
    floorMesh.rotation.x = -Math.PI / 2;
    this.levelGroup.add(floorMesh);

    // Lichtenstein dot pattern
    const dotGeo = new THREE.CylinderGeometry(CONFIG.DOT_RADIUS, CONFIG.DOT_RADIUS, CONFIG.DOT_HEIGHT, 6);
    const dotColor = new THREE.Color(palette.floor);
    dotColor.offsetHSL(0, 0, -0.12);
    const sp = CONFIG.DOT_SPACING;
    const nx = Math.floor((cols * CS) / sp), nz = Math.floor((rows * CS) / sp);
    const dots = new THREE.InstancedMesh(dotGeo, new THREE.MeshToonMaterial({ color: dotColor }), nx * nz);
    const dummy = new THREE.Object3D();
    let di = 0;
    for (let dx = 0; dx < nx; dx++) {
      for (let dz = 0; dz < nz; dz++) {
        dummy.position.set(offX + dx * sp + sp / 2, 0.02, offZ + dz * sp + sp / 2);
        dummy.updateMatrix();
        dots.setMatrixAt(di++, dummy.matrix);
      }
    }
    dots.instanceMatrix.needsUpdate = true;
    this.levelGroup.add(dots);

    // Walls + collision AABBs
    const wallMat = this._makeToon(palette.wall);
    this.wallAABBs = [];
    const addWall = (w, d, px, pz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, WH, d), wallMat);
      m.position.set(px, WH / 2, pz);
      this.levelGroup.add(m);
      this.wallAABBs.push(new THREE.Box3(
        new THREE.Vector3(px - w / 2, 0, pz - d / 2),
        new THREE.Vector3(px + w / 2, WH, pz + d / 2)
      ));
    };
    for (const c of grid) {
      const cx = offX + c.x * CS + CS / 2;
      const cz = offZ + c.z * CS + CS / 2;
      if (c.walls.N) addWall(CS + WT, WT, cx, offZ + c.z * CS);
      if (c.walls.W) addWall(WT, CS + WT, offX + c.x * CS, cz);
      if (c.walls.S && c.z === rows - 1) addWall(CS + WT, WT, cx, offZ + (c.z + 1) * CS);
      if (c.walls.E && c.x === cols - 1) addWall(WT, CS + WT, offX + (c.x + 1) * CS, cz);
    }

    // Orbs in dead ends (excluding start and exit)
    this.orbMeshes = [];
    const orbGeo = new THREE.SphereGeometry(CONFIG.ORB_RADIUS, 8, 8);
    const orbMat = this._makeToon(palette.orb, { emissive: new THREE.Color(palette.orb), emissiveIntensity: 0.4 });
    const exitKey = `${exit.x},${exit.z}`;
    for (const c of deadEnds) {
      if ((c.x === 0 && c.z === 0) || `${c.x},${c.z}` === exitKey) continue;
      const ox = offX + c.x * CS + CS / 2;
      const oz = offZ + c.z * CS + CS / 2;
      const om = new THREE.Mesh(orbGeo, orbMat);
      om.position.set(ox, CONFIG.BALL_RADIUS + 0.3, oz);
      om.userData = { collected: false, worldX: ox, worldZ: oz };
      this.levelGroup.add(om);
      const oo = this._makeOutline(orbGeo);
      oo.position.copy(om.position);
      this.levelGroup.add(oo);
      om.userData.outline = oo;
      this.orbMeshes.push(om);
    }

    // Exit portal
    const exitX = offX + exit.x * CS + CS / 2;
    const exitZ = offZ + exit.z * CS + CS / 2;
    const exitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(CONFIG.EXIT_RADIUS, CONFIG.EXIT_RADIUS, 0.2, 16),
      this._makeToon(palette.exit, { emissive: new THREE.Color(palette.exit), emissiveIntensity: 0.6 }));
    exitMesh.position.set(exitX, 0.1, exitZ);
    this.levelGroup.add(exitMesh);

    const exitOutline = new THREE.Mesh(
      new THREE.CylinderGeometry(CONFIG.EXIT_RADIUS * 1.3, CONFIG.EXIT_RADIUS * 1.3, 0.25, 16),
      new THREE.MeshToonMaterial({ color: 0x000000 }));
    exitOutline.position.set(exitX, 0.08, exitZ);
    this.levelGroup.add(exitOutline);

    this.portalRing = new THREE.Mesh(
      new THREE.TorusGeometry(CONFIG.EXIT_RADIUS * 1.1, 0.12, 8, 24),
      this._makeToon(palette.exit));
    this.portalRing.position.set(exitX, 1.0, exitZ);
    this.levelGroup.add(this.portalRing);

    // Ball
    const ballGeo = new THREE.SphereGeometry(CONFIG.BALL_RADIUS, 12, 12);
    this.ballMesh = new THREE.Mesh(ballGeo, this._makeToon(palette.ball));
    this.ballMesh.position.set(offX + CS / 2, CONFIG.BALL_RADIUS, offZ + CS / 2);
    this.scene.add(this.ballMesh);
    this.ballOutlineMesh = this._makeOutline(ballGeo);
    this.ballOutlineMesh.position.copy(this.ballMesh.position);
    this.scene.add(this.ballOutlineMesh);

    // Enemies (levels 5+)
    this.enemies = spawnEnemies(mazeData, diff.enemyCount, diff.enemySpeed, offX, offZ, palette);
    for (const e of this.enemies) {
      this.levelGroup.add(e.mesh);
      this.levelGroup.add(e.outline);
    }

    this.exitWorldPos = { x: exitX, z: exitZ };
    this.startWorldPos = { x: offX + CS / 2, z: offZ + CS / 2 };
  }

  // ── LEVEL LIFECYCLE ──
  initLevel(levelNumber) {
    this.gamePaused = true;
    this.transitioning = false;
    this.vx = 0; this.vz = 0; this.ax = 0; this.az = 0;
    this.camLeadX = 0; this.camLeadZ = 0;
    this.shakeDecay = 0;
    this.orbsCollected = 0;
    this.levelElapsed = 0;
    this.currentLevel = levelNumber;

    const diff = difficultyForLevel(levelNumber);
    const mazeData = generateMaze(diff.mazeSize, diff.mazeSize);
    const palette = paletteForLevel(levelNumber);

    if (this.ballMesh) { this.scene.remove(this.ballMesh); this.ballMesh = null; }
    if (this.ballOutlineMesh) { this.scene.remove(this.ballOutlineMesh); this.ballOutlineMesh = null; }

    this.buildLevel(mazeData, palette, diff);

    this.totalOrbs = this.orbMeshes.length;
    this._updateHUD();
    this.audio.setLevel(levelNumber, diff.musicIntensity);

    // Random accent ball color from thecolorapi.com (best-effort)
    fetch('https://www.thecolorapi.com/random?format=json')
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data && this.ballMesh) this.ballMesh.material.color.set(data.hex.value);
      })
      .catch(() => {});

    hud.showBanner('LEVEL ' + levelNumber);
    setTimeout(() => {
      hud.hideBanner();
      this.gamePaused = false;
      this.levelStartTime = performance.now();
      this.invulnUntil = performance.now() + 1000;
    }, 1200);
  }

  _updateHUD() {
    hud.update({
      level: this.currentLevel,
      orbsCollected: this.orbsCollected,
      totalOrbs: this.totalOrbs,
      score: this.totalScore,
      elapsed: this.levelElapsed,
    });
  }

  _scoreLevelComplete() {
    const timeBonus = Math.max(0, 120 - this.levelElapsed) * 5;
    const orbBonus = this.totalOrbs > 0 ? Math.round((this.orbsCollected / this.totalOrbs) * 500) : 0;
    this.totalScore += timeBonus + orbBonus + this.currentLevel * 100;
  }

  // ── PHYSICS TICK ──
  _updateBall(dt) {
    if (!this.ballMesh || this.gamePaused) return;

    this.vx += this.ax * CONFIG.TILT_FORCE * dt;
    this.vz += this.az * CONFIG.TILT_FORCE * dt;
    this.vx *= CONFIG.FRICTION;
    this.vz *= CONFIG.FRICTION;

    const speed = Math.sqrt(this.vx ** 2 + this.vz ** 2);
    if (speed > CONFIG.MAX_SPEED) {
      this.vx = (this.vx / speed) * CONFIG.MAX_SPEED;
      this.vz = (this.vz / speed) * CONFIG.MAX_SPEED;
    }

    let nx = this.ballMesh.position.x + this.vx * dt;
    let nz = this.ballMesh.position.z + this.vz * dt;

    const br = CONFIG.BALL_RADIUS;
    const ballBox = new THREE.Box3(
      new THREE.Vector3(nx - br, 0, nz - br),
      new THREE.Vector3(nx + br, CONFIG.WALL_HEIGHT, nz + br));

    for (const wall of this.wallAABBs) {
      if (!ballBox.intersectsBox(wall)) continue;
      const boxX = new THREE.Box3(
        new THREE.Vector3(nx - br, 0, this.ballMesh.position.z - br),
        new THREE.Vector3(nx + br, CONFIG.WALL_HEIGHT, this.ballMesh.position.z + br));
      if (boxX.intersectsBox(wall)) {
        const hitSpeed = Math.abs(this.vx);
        nx = this.ballMesh.position.x;
        this.vx = 0;
        if (hitSpeed > 3) this._triggerWallHit(hitSpeed);
      }
      const boxZ = new THREE.Box3(
        new THREE.Vector3(this.ballMesh.position.x - br, 0, nz - br),
        new THREE.Vector3(this.ballMesh.position.x + br, CONFIG.WALL_HEIGHT, nz + br));
      if (boxZ.intersectsBox(wall)) {
        const hitSpeed = Math.abs(this.vz);
        nz = this.ballMesh.position.z;
        this.vz = 0;
        if (hitSpeed > 3) this._triggerWallHit(hitSpeed);
      }
    }

    this.ballMesh.position.set(nx, CONFIG.BALL_RADIUS, nz);
    this.ballOutlineMesh.position.copy(this.ballMesh.position);
    this.ballMesh.rotation.x += this.vz * dt * 1.5;
    this.ballMesh.rotation.z -= this.vx * dt * 1.5;

    // Orb collection
    for (const orb of this.orbMeshes) {
      if (orb.userData.collected) continue;
      const dx = nx - orb.userData.worldX;
      const dz = nz - orb.userData.worldZ;
      if (Math.sqrt(dx * dx + dz * dz) < CONFIG.ORB_COLLECT_DIST) {
        orb.userData.collected = true;
        orb.visible = false;
        if (orb.userData.outline) orb.userData.outline.visible = false;
        this.orbsCollected++;
        this.totalScore += 50;
        this._updateHUD();
        this.audio.orbCollect();
      }
    }

    // Enemy contact
    if (performance.now() > this.invulnUntil) {
      for (const e of this.enemies) {
        if (e.hits(nx, nz)) { this._onEnemyHit(); break; }
      }
    }

    // Exit detection
    if (!this.transitioning) {
      const ex = nx - this.exitWorldPos.x;
      const ez = nz - this.exitWorldPos.z;
      if (Math.sqrt(ex * ex + ez * ez) < CONFIG.EXIT_RADIUS + CONFIG.BALL_RADIUS) {
        this.transitioning = true;
        this._scoreLevelComplete();
        this.audio.levelComplete();
        this.onLevelComplete({ level: this.currentLevel, score: this.totalScore });
        hud.showBanner('LEVEL ' + (this.currentLevel + 1), 'SCORE ' + this.totalScore);
        setTimeout(() => this.initLevel(this.currentLevel + 1), 1500);
      }
    }

    // Camera: velocity lead + shake
    this.camLeadX += (this.vx * CONFIG.CAM_LEAD_X - this.camLeadX) * CONFIG.CAM_LERP;
    this.camLeadZ += (this.vz * CONFIG.CAM_LEAD_Z - this.camLeadZ) * CONFIG.CAM_LERP;
    if (this.shakeDecay > 0) {
      this.shakeX = (Math.random() - 0.5) * this.shakeDecay;
      this.shakeZ = (Math.random() - 0.5) * this.shakeDecay;
      this.shakeDecay *= 0.85;
      if (this.shakeDecay < 0.01) this.shakeDecay = 0;
    } else {
      this.shakeX = 0; this.shakeZ = 0;
    }
    this.camera.position.set(
      nx + this.camLeadX + this.shakeX,
      CONFIG.CAM_HEIGHT,
      nz + CONFIG.CAM_HEIGHT * 0.55 + this.camLeadZ + this.shakeZ);
    this.camera.lookAt(nx + this.camLeadX * 0.5, 0, nz + this.camLeadZ * 0.5);
  }

  _triggerWallHit(hitSpeed) {
    const intensity = Math.min(hitSpeed / CONFIG.MAX_SPEED, 1);
    this.shakeDecay = intensity * 1.2;
    if (navigator.vibrate) navigator.vibrate(Math.floor(intensity * 40 + 10));
    this.audio.wallHit(intensity);
  }

  _onEnemyHit() {
    this.totalScore = Math.max(0, this.totalScore - CONFIG.ENEMY_PENALTY);
    this.shakeDecay = 2.0;
    if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
    this.audio.enemyHit();
    // Knock back to start with brief invulnerability
    this.ballMesh.position.set(this.startWorldPos.x, CONFIG.BALL_RADIUS, this.startWorldPos.z);
    this.ballOutlineMesh.position.copy(this.ballMesh.position);
    this.vx = 0; this.vz = 0;
    this.invulnUntil = performance.now() + 1500;
    this._updateHUD();
  }

  // ── MAIN LOOP ──
  start() {
    this.initLevel(1);
    let lastTime = performance.now();
    const animate = time => {
      requestAnimationFrame(animate);
      const dt = Math.min((time - lastTime) / 1000, 0.05);
      lastTime = time;

      if (this.portalRing) {
        this.portalRing.rotation.y += dt * 2.5;
        this.portalRing.rotation.x = Math.sin(time * 0.001) * 0.3;
      }
      for (const orb of this.orbMeshes) {
        if (!orb.userData.collected) {
          orb.position.y = CONFIG.BALL_RADIUS + 0.3 + Math.sin(time * 0.002 + orb.userData.worldX) * 0.15;
          if (orb.userData.outline) orb.userData.outline.position.y = orb.position.y;
        }
      }
      if (!this.gamePaused) {
        for (const e of this.enemies) e.update(dt, time);
      }

      const { ax, az } = this.input.update(dt);
      this.ax = ax; this.az = az;

      if (!this.gamePaused && this.levelStartTime > 0) {
        this.levelElapsed = Math.floor((performance.now() - this.levelStartTime) / 1000);
        hud.updateTime(this.levelElapsed);
      }

      this._updateBall(dt);
      this.renderer.render(this.scene, this.camera);
    };
    requestAnimationFrame(animate);
  }
}
