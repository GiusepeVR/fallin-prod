// Part of Fallin — see /index.html and /README.md.
// ─── 7. UPDATE BALL (physics tick) ───────────────────────────────────────────
function updateBall(dt) {
  if (!ballMesh || gamePaused) return;

  // Apply acceleration
  vx += ax * CONFIG.TILT_FORCE * dt;
  vz += az * CONFIG.TILT_FORCE * dt;

  // Friction
  vx *= CONFIG.FRICTION;
  vz *= CONFIG.FRICTION;

  // Clamp speed
  const speed = Math.sqrt(vx * vx + vz * vz);
  if (speed > CONFIG.MAX_SPEED) {
    vx = (vx / speed) * CONFIG.MAX_SPEED;
    vz = (vz / speed) * CONFIG.MAX_SPEED;
  }

  // Proposed new position
  let nx = ballMesh.position.x + vx * dt;
  let nz = ballMesh.position.z + vz * dt;

  // AABB collision with walls
  const br = CONFIG.BALL_RADIUS;
  const ballBox = new THREE.Box3(
    new THREE.Vector3(nx - br, 0, nz - br),
    new THREE.Vector3(nx + br, CONFIG.WALL_HEIGHT, nz + br)
  );

  for (const wall of wallAABBs) {
    if (ballBox.intersectsBox(wall)) {
      // Resolve on X axis
      const ballBoxX = new THREE.Box3(
        new THREE.Vector3(nx - br, 0, ballMesh.position.z - br),
        new THREE.Vector3(nx + br, CONFIG.WALL_HEIGHT, ballMesh.position.z + br)
      );
      if (ballBoxX.intersectsBox(wall)) {
        const hitSpeed = Math.abs(vx);
        nx = ballMesh.position.x;
        vx = 0;
        if (hitSpeed > 3) triggerWallHit(hitSpeed);
      }
      // Resolve on Z axis
      const ballBoxZ = new THREE.Box3(
        new THREE.Vector3(ballMesh.position.x - br, 0, nz - br),
        new THREE.Vector3(ballMesh.position.x + br, CONFIG.WALL_HEIGHT, nz + br)
      );
      if (ballBoxZ.intersectsBox(wall)) {
        const hitSpeed = Math.abs(vz);
        nz = ballMesh.position.z;
        vz = 0;
        if (hitSpeed > 3) triggerWallHit(hitSpeed);
      }
    }
  }

  ballMesh.position.set(nx, CONFIG.BALL_RADIUS, nz);
  ballOutlineMesh.position.copy(ballMesh.position);

  // Ball roll visual
  ballMesh.rotation.x += vz * dt * 1.5;
  ballMesh.rotation.z -= vx * dt * 1.5;

  // Orb collection
  for (const orb of orbMeshes) {
    if (orb.userData.collected) continue;
    const dx = ballMesh.position.x - orb.userData.worldX;
    const dz = ballMesh.position.z - orb.userData.worldZ;
    if (Math.sqrt(dx * dx + dz * dz) < CONFIG.ORB_COLLECT_DIST) {
      orb.userData.collected = true;
      orb.visible = false;
      if (orb.userData.outline) orb.userData.outline.visible = false;
      orbsCollected++;
      totalScore += 50;
      updateHUD();
      if (window._musicOrbCollect) window._musicOrbCollect();
    }
  }

  // Exit detection
  if (!transitioning) {
    const ex = ballMesh.position.x - exitWorldPos.x;
    const ez = ballMesh.position.z - exitWorldPos.z;
    if (Math.sqrt(ex * ex + ez * ez) < CONFIG.EXIT_RADIUS + CONFIG.BALL_RADIUS) {
      transitioning = true;
      scoreLevelComplete();
      if (window._musicLevelComplete) window._musicLevelComplete();
      showBanner('LEVEL ' + (currentLevel + 1), 'SCORE ' + totalScore);
      setTimeout(() => {
        currentLevel++;
        initLevel(currentLevel);
      }, 1500);
    }
  }

  // Camera follow with velocity-based lead (dolly + pan) + shake
  const targetLeadX = vx * CONFIG.CAM_LEAD_X;
  const targetLeadZ = vz * CONFIG.CAM_LEAD_Z;
  camLeadX += (targetLeadX - camLeadX) * CONFIG.CAM_LERP;
  camLeadZ += (targetLeadZ - camLeadZ) * CONFIG.CAM_LERP;

  // Decay screen shake
  if (shakeDecay > 0) {
    shakeX = (Math.random() - 0.5) * shakeDecay;
    shakeZ = (Math.random() - 0.5) * shakeDecay;
    shakeDecay *= 0.85;
    if (shakeDecay < 0.01) shakeDecay = 0;
  } else {
    shakeX = 0; shakeZ = 0;
  }

  camera.position.set(
    ballMesh.position.x + camLeadX + shakeX,
    CONFIG.CAM_HEIGHT,
    ballMesh.position.z + CONFIG.CAM_HEIGHT * 0.55 + camLeadZ + shakeZ
  );
  camera.lookAt(
    ballMesh.position.x + camLeadX * 0.5,
    0,
    ballMesh.position.z + camLeadZ * 0.5
  );
}

// ─── 7b. WALL HIT FEEDBACK ──────────────────────────────────────────────────
function triggerWallHit(hitSpeed) {
  const intensity = Math.min(hitSpeed / CONFIG.MAX_SPEED, 1);
  // Screen shake
  shakeDecay = intensity * 1.2;
  // Haptic vibration (mobile)
  if (navigator.vibrate) {
    navigator.vibrate(Math.floor(intensity * 40 + 10));
  }
  // Wall hit sound
  if (audioCtx && musicPlaying) {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 80 + intensity * 60;
    gain.gain.setValueAtTime(intensity * 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }
}
