// Part of Fallin — see /index.html and /README.md.
// ─── 12. ANIMATE LOOP ────────────────────────────────────────────────────────
let lastTime = 0;

function animate(time) {
  requestAnimationFrame(animate);
  const dt = Math.min((time - lastTime) / 1000, 0.05);
  lastTime = time;

  // Portal ring spin
  if (portalRing) {
    portalRing.rotation.y += dt * 2.5;
    portalRing.rotation.x = Math.sin(time * 0.001) * 0.3;
  }

  // Orb bob
  for (const orb of orbMeshes) {
    if (!orb.userData.collected) {
      orb.position.y = CONFIG.BALL_RADIUS + 0.3 + Math.sin(time * 0.002 + orb.userData.worldX) * 0.15;
      if (orb.userData.outline) orb.userData.outline.position.y = orb.position.y;
    }
  }

  // Input priority: gyro > joystick/touch > keyboard
  if (!gyroHasData) {
    if (touchActive) {
      ax = touchDX;
      az = touchDY;
    } else {
      applyKeyboardInput(dt);
    }
  }

  // Update timer HUD
  if (!gamePaused && levelStartTime > 0) {
    levelElapsed = Math.floor((performance.now() - levelStartTime) / 1000);
    document.getElementById('hud-time').textContent = 'TIME ' + levelElapsed + 's';
  }

  updateBall(dt);
  renderer.render(scene, camera);
}

// Banner tap to restart current level
document.getElementById('banner').addEventListener('click', () => {
  if (gamePaused && !transitioning) {
    initLevel(currentLevel);
  }
});

// ─── 13. START SCREEN + AUTH WIRING ──────────────────────────────────────────
updateBestScoreUI();
updateAuthUI(null);

// If a sign-in survived from a prior session and there's queued data, warm up
// Firebase quietly so background sync can resume without any visible UI.
if (FirebaseSync.isConfigured() && ScoreStore.getPending().length > 0) {
  FirebaseSync.load();
}

document.getElementById('signin-btn').addEventListener('click', async () => {
  const btn = document.getElementById('signin-btn');
  if (btn.disabled) return;
  if (FirebaseSync.user) {
    btn.disabled = true;
    await FirebaseSync.signOut();
    btn.disabled = false;
    return;
  }
  btn.disabled = true;
  btn.textContent = 'CONNECTING…';
  const ok = await FirebaseSync.signIn();
  btn.disabled = false;
  if (!ok) updateAuthUI(FirebaseSync.user);
});

document.getElementById('start-btn').addEventListener('click', () => {
  document.getElementById('start-screen').style.display = 'none';
  initAudio();

  const hasPermissionAPI = typeof DeviceOrientationEvent !== 'undefined' &&
    typeof DeviceOrientationEvent.requestPermission === 'function';
  const touchDevice = isTouchDevice();

  // Show virtual joystick on touch devices
  if (touchDevice) {
    joystickZone.style.display = 'block';
  }

  if (!isSecureCtx() && touchDevice) {
    // Can't use gyro on insecure context — joystick is primary
    httpsWarn.style.display = 'block';
    setTimeout(() => { httpsWarn.style.display = 'none'; }, 4000);
  } else if (isIOS() || hasPermissionAPI) {
    gyroBtn.style.display = 'block';
  } else if (typeof DeviceOrientationEvent !== 'undefined' && isSecureCtx()) {
    gyroActive = true;
    gyroBtn.textContent = 'TILT ACTIVE';
    gyroBtn.style.display = 'block';
    setTimeout(() => { gyroBtn.style.display = 'none'; }, 2000);
  }

  initLevel(1);
  requestAnimationFrame(t => { lastTime = t; animate(t); });
});
