// Part of Fallin — see /index.html and /README.md.
// ─── 11. INPUT LISTENERS ─────────────────────────────────────────────────────

// --- Keyboard with exponential acceleration ---
const keys = {};
const keyHoldTime = {};
const KEY_ACCEL_MIN = 0.25;
const KEY_ACCEL_MAX = 1.0;
const KEY_RAMP_TIME = 0.6;
const KEY_EXPONENT  = 2.2;

window.addEventListener('keydown', e => {
  if (!keys[e.code]) keyHoldTime[e.code] = 0;
  keys[e.code] = true;
});
window.addEventListener('keyup', e => {
  keys[e.code] = false;
  keyHoldTime[e.code] = 0;
});

function keyStrength(code, dt) {
  if (!keys[code]) return 0;
  keyHoldTime[code] = (keyHoldTime[code] || 0) + dt;
  const t = Math.min(keyHoldTime[code] / KEY_RAMP_TIME, 1);
  return KEY_ACCEL_MIN + (KEY_ACCEL_MAX - KEY_ACCEL_MIN) * Math.pow(t, KEY_EXPONENT);
}

function applyKeyboardInput(dt) {
  ax = 0; az = 0;
  const lStr = keyStrength('ArrowLeft', dt) || keyStrength('KeyA', dt);
  const rStr = keyStrength('ArrowRight', dt) || keyStrength('KeyD', dt);
  const uStr = keyStrength('ArrowUp', dt) || keyStrength('KeyW', dt);
  const dStr = keyStrength('ArrowDown', dt) || keyStrength('KeyS', dt);
  if (lStr) ax -= lStr;
  if (rStr) ax += rStr;
  if (uStr) az -= uStr;
  if (dStr) az += dStr;
}

// --- Virtual joystick (primary mobile input) ---
const joystickZone = document.getElementById('joystick-zone');
const joystickKnob = document.getElementById('joystick-knob');
let joystickActive = false;
let joystickCenterX = 0, joystickCenterY = 0;
const JOYSTICK_MAX_R = 52;

joystickZone.addEventListener('touchstart', e => {
  e.preventDefault();
  e.stopPropagation();
  const rect = joystickZone.getBoundingClientRect();
  joystickCenterX = rect.left + rect.width / 2;
  joystickCenterY = rect.top + rect.height / 2;
  joystickActive = true;
  handleJoystickMove(e.touches[0]);
}, { passive: false });

joystickZone.addEventListener('touchmove', e => {
  e.preventDefault();
  e.stopPropagation();
  if (joystickActive) handleJoystickMove(e.touches[0]);
}, { passive: false });

joystickZone.addEventListener('touchend', e => {
  e.preventDefault();
  e.stopPropagation();
  joystickActive = false;
  touchDX = 0; touchDY = 0;
  touchActive = false;
  joystickKnob.style.transform = 'translate(-50%, -50%)';
}, { passive: false });

function handleJoystickMove(touch) {
  let dx = touch.clientX - joystickCenterX;
  let dy = touch.clientY - joystickCenterY;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist > JOYSTICK_MAX_R) {
    dx = (dx / dist) * JOYSTICK_MAX_R;
    dy = (dy / dist) * JOYSTICK_MAX_R;
  }
  joystickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  touchDX = dx / JOYSTICK_MAX_R;
  touchDY = dy / JOYSTICK_MAX_R;
  touchActive = true;
}

// --- Gyroscope ---
function isSecureCtx() {
  return window.isSecureContext === true;
}

function onDeviceOrientation(e) {
  if (!gyroActive) return;
  if (e.gamma === null || e.beta === null) return;
  gyroHasData = true;
  joystickZone.style.display = 'none';
  ax = Math.max(-1, Math.min(1, e.gamma / 30));
  az = Math.max(-1, Math.min(1, (e.beta - 20) / 30));
}
window.addEventListener('deviceorientation', onDeviceOrientation);

const gyroBtn = document.getElementById('gyro-btn');
const httpsWarn = document.getElementById('https-warn');

function requestGyroPermission() {
  if (!isSecureCtx()) {
    httpsWarn.style.display = 'block';
    gyroBtn.style.display = 'none';
    setTimeout(() => { httpsWarn.style.display = 'none'; }, 4000);
    return;
  }
  if (typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function') {
    DeviceOrientationEvent.requestPermission()
      .then(state => {
        if (state === 'granted') {
          gyroActive = true;
          gyroBtn.style.display = 'none';
        }
      })
      .catch(() => {});
  } else {
    gyroActive = true;
    gyroBtn.style.display = 'none';
  }
}

gyroBtn.addEventListener('click', requestGyroPermission);

function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isTouchDevice() {
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}
