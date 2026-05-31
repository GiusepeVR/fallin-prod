// Part of Fallin — see /index.html and /README.md.
// ─── 5. BUILD LEVEL ──────────────────────────────────────────────────────────
let levelGroup = null;
let ballMesh = null, ballOutlineMesh = null;
let orbMeshes = [];
let exitMesh = null, exitOutlineMesh = null;
let portalRing = null;

function makeToon(color, opts = {}) {
  return new THREE.MeshToonMaterial({ color: new THREE.Color(color), ...opts });
}
function makeOutline(geo, scale = CONFIG.OUTLINE_SCALE) {
  const mat = new THREE.MeshToonMaterial({ color: 0x000000, side: THREE.BackSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.setScalar(scale);
  return mesh;
}

function buildLevel(mazeData, palette) {
  if (levelGroup) {
    scene.remove(levelGroup);
    levelGroup.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach(m => m.dispose());
        else o.material.dispose();
      }
    });
  }
  levelGroup = new THREE.Group();
  scene.add(levelGroup);
  scene.background = new THREE.Color(palette.bg);

  const { grid, cols, rows, exit, deadEnds } = mazeData;
  const CS = CONFIG.CELL_SIZE;
  const WH = CONFIG.WALL_HEIGHT;
  const WT = CONFIG.WALL_THICKNESS;

  // Offset so maze is centered
  const offX = -(cols * CS) / 2;
  const offZ = -(rows * CS) / 2;

  // Floor
  const floorGeo = new THREE.PlaneGeometry(cols * CS, rows * CS);
  const floorMat = makeToon(palette.floor);
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, 0, 0);
  levelGroup.add(floorMesh);

  // Lichtenstein dot pattern on floor
  const dotGeo = new THREE.CylinderGeometry(CONFIG.DOT_RADIUS, CONFIG.DOT_RADIUS, CONFIG.DOT_HEIGHT, 6);
  const dotColor = new THREE.Color(palette.floor);
  dotColor.offsetHSL(0, 0, -0.12);
  const dotMat = new THREE.MeshToonMaterial({ color: dotColor });
  const dotSpacing = CONFIG.DOT_SPACING;
  const dotCountX = Math.floor((cols * CS) / dotSpacing);
  const dotCountZ = Math.floor((rows * CS) / dotSpacing);
  const dotDummy = new THREE.Object3D();
  const dotInstanced = new THREE.InstancedMesh(dotGeo, dotMat, dotCountX * dotCountZ);
  let di = 0;
  for (let dx = 0; dx < dotCountX; dx++) {
    for (let dz = 0; dz < dotCountZ; dz++) {
      dotDummy.position.set(
        offX + dx * dotSpacing + dotSpacing / 2,
        0.02,
        offZ + dz * dotSpacing + dotSpacing / 2
      );
      dotDummy.updateMatrix();
      dotInstanced.setMatrixAt(di++, dotDummy.matrix);
    }
  }
  dotInstanced.instanceMatrix.needsUpdate = true;
  levelGroup.add(dotInstanced);

  // Walls — collect all wall boxes, merge for performance
  const wallMat = makeToon(palette.wall);
  const wallOutlineMat = new THREE.MeshToonMaterial({ color: 0x000000, side: THREE.BackSide });
  const wallMeshes = [];
  const wallOutlines = [];

  for (const c of grid) {
    const cx = offX + c.x * CS + CS / 2;
    const cz = offZ + c.z * CS + CS / 2;

    // North wall (z- edge)
    if (c.walls.N) {
      const geo = new THREE.BoxGeometry(CS + WT, WH, WT);
      const m = new THREE.Mesh(geo, wallMat);
      m.position.set(cx, WH / 2, offZ + c.z * CS);
      wallMeshes.push(m);
      const o = makeOutline(geo);
      o.position.copy(m.position);
      wallOutlines.push(o);
    }
    // West wall (x- edge)
    if (c.walls.W) {
      const geo = new THREE.BoxGeometry(WT, WH, CS + WT);
      const m = new THREE.Mesh(geo, wallMat);
      m.position.set(offX + c.x * CS, WH / 2, cz);
      wallMeshes.push(m);
      const o = makeOutline(geo);
      o.position.copy(m.position);
      wallOutlines.push(o);
    }
    // South wall — only for last row
    if (c.walls.S && c.z === rows - 1) {
      const geo = new THREE.BoxGeometry(CS + WT, WH, WT);
      const m = new THREE.Mesh(geo, wallMat);
      m.position.set(cx, WH / 2, offZ + (c.z + 1) * CS);
      wallMeshes.push(m);
      const o = makeOutline(geo);
      o.position.copy(m.position);
      wallOutlines.push(o);
    }
    // East wall — only for last col
    if (c.walls.E && c.x === cols - 1) {
      const geo = new THREE.BoxGeometry(WT, WH, CS + WT);
      const m = new THREE.Mesh(geo, wallMat);
      m.position.set(offX + (c.x + 1) * CS, WH / 2, cz);
      wallMeshes.push(m);
      const o = makeOutline(geo);
      o.position.copy(m.position);
      wallOutlines.push(o);
    }
  }

  // Add walls to group (store refs for collision)
  for (const m of wallMeshes) levelGroup.add(m);
  // Skip outline meshes for walls — not visible from top-down and costly at large maze sizes

  // Store wall AABBs for collision — computed directly from position+geometry size (faster than setFromObject)
  wallAABBs = [];
  for (const m of wallMeshes) {
    const hw = m.geometry.parameters.width / 2;
    const hd = m.geometry.parameters.depth / 2;
    const px = m.position.x, pz = m.position.z;
    wallAABBs.push(new THREE.Box3(
      new THREE.Vector3(px - hw, 0, pz - hd),
      new THREE.Vector3(px + hw, CONFIG.WALL_HEIGHT, pz + hd)
    ));
  }

  // Orbs — place in dead ends (excluding start and exit)
  orbMeshes = [];
  const orbGeo = new THREE.SphereGeometry(CONFIG.ORB_RADIUS, 8, 8);
  const orbMat = makeToon(palette.orb, { emissive: new THREE.Color(palette.orb), emissiveIntensity: 0.4 });
  const orbOutlineMat = new THREE.MeshToonMaterial({ color: 0x000000, side: THREE.BackSide });

  const exitKey = `${exit.x},${exit.z}`;
  const orbCells = deadEnds.filter(c => !(c.x === 0 && c.z === 0) && `${c.x},${c.z}` !== exitKey);

  for (const c of orbCells) {
    const ox = offX + c.x * CS + CS / 2;
    const oz = offZ + c.z * CS + CS / 2;
    const om = new THREE.Mesh(orbGeo, orbMat);
    om.position.set(ox, CONFIG.BALL_RADIUS + 0.3, oz);
    om.userData.collected = false;
    om.userData.worldX = ox;
    om.userData.worldZ = oz;
    levelGroup.add(om);
    const oo = makeOutline(orbGeo);
    oo.position.copy(om.position);
    levelGroup.add(oo);
    om.userData.outline = oo;
    orbMeshes.push(om);
  }

  // Exit portal
  const exitX = offX + exit.x * CS + CS / 2;
  const exitZ = offZ + exit.z * CS + CS / 2;
  const exitGeo = new THREE.CylinderGeometry(CONFIG.EXIT_RADIUS, CONFIG.EXIT_RADIUS, 0.2, 16);
  const exitMat = makeToon(palette.exit, { emissive: new THREE.Color(palette.exit), emissiveIntensity: 0.6 });
  exitMesh = new THREE.Mesh(exitGeo, exitMat);
  exitMesh.position.set(exitX, 0.1, exitZ);
  levelGroup.add(exitMesh);

  const exitOutGeo = new THREE.CylinderGeometry(CONFIG.EXIT_RADIUS * 1.3, CONFIG.EXIT_RADIUS * 1.3, 0.25, 16);
  exitOutlineMesh = new THREE.Mesh(exitOutGeo, new THREE.MeshToonMaterial({ color: 0x000000 }));
  exitOutlineMesh.position.set(exitX, 0.08, exitZ);
  levelGroup.add(exitOutlineMesh);

  // Portal ring (spinning torus)
  const ringGeo = new THREE.TorusGeometry(CONFIG.EXIT_RADIUS * 1.1, 0.12, 8, 24);
  const ringMat = makeToon(palette.exit);
  portalRing = new THREE.Mesh(ringGeo, ringMat);
  portalRing.position.set(exitX, 1.0, exitZ);
  levelGroup.add(portalRing);

  // Ball
  const ballGeo = new THREE.SphereGeometry(CONFIG.BALL_RADIUS, 12, 12);
  const ballMat = makeToon(palette.ball);
  ballMesh = new THREE.Mesh(ballGeo, ballMat);
  ballMesh.position.set(offX + CS / 2, CONFIG.BALL_RADIUS, offZ + CS / 2);
  scene.add(ballMesh);

  ballOutlineMesh = makeOutline(ballGeo);
  ballOutlineMesh.position.copy(ballMesh.position);
  scene.add(ballOutlineMesh);

  // Store maze offset for physics
  mazeOffset = { x: offX, z: offZ };
  mazeSize = { cols, rows };
  exitWorldPos = { x: exitX, z: exitZ };

  return { offX, offZ };
}

// ─── 8. FETCH PALETTE (ball color from thecolorapi.com) ─────────────────────
function fetchPalette(level) {
  // Base palette from local array
  const palette = { ...PALETTES[(level - 1) % PALETTES.length] };
  return palette;
}

// Async ball color fetch — applies after level builds
async function fetchBallColor() {
  try {
    const resp = await fetch('https://www.thecolorapi.com/random?format=json');
    if (!resp.ok) return null;
    const data = await resp.json();
    return data.hex.value; // e.g. "#5FA26C"
  } catch (e) {
    return null;
  }
}

function applyBallColor(hexColor) {
  if (!ballMesh || !hexColor) return;
  ballMesh.material.color.set(hexColor);
}

// ─── 9. INIT LEVEL ───────────────────────────────────────────────────────────
function initLevel(levelNumber) {
  gamePaused = true;
  transitioning = false;
  vx = 0; vz = 0; ax = 0; az = 0;
  camLeadX = 0; camLeadZ = 0;
  shakeDecay = 0;
  orbsCollected = 0;
  levelElapsed = 0;

  // Difficulty curve: maze grows, cells shrink slightly at higher levels
  const size = Math.min(4 + levelNumber, 13);
  const mazeData = generateMaze(size, size);
  const palette = fetchPalette(levelNumber);

  // Remove old ball meshes
  if (ballMesh) { scene.remove(ballMesh); ballMesh = null; }
  if (ballOutlineMesh) { scene.remove(ballOutlineMesh); ballOutlineMesh = null; }

  buildLevel(mazeData, palette);

  totalOrbs = orbMeshes.length;
  updateHUD();
  if (window._musicShiftLevel) window._musicShiftLevel(levelNumber);

  // Fetch ball color from API (async, applies when ready)
  fetchBallColor().then(color => {
    if (color) applyBallColor(color);
  });

  showBanner('LEVEL ' + levelNumber);
  setTimeout(() => {
    hideBanner();
    gamePaused = false;
    levelStartTime = performance.now();
  }, 1200);
}
