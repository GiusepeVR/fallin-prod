// ─── INPUT: keyboard, mouse-drag (desktop), virtual joystick + gyro (mobile) ─
// Produces a single normalized axis pair {ax, az} in [-1, 1].
// Priority: gyro (once real data arrives) > joystick / mouse drag > keyboard.

const KEY_ACCEL_MIN = 0.25;
const KEY_ACCEL_MAX = 1.0;
const KEY_RAMP_TIME = 0.45;
const KEY_EXPONENT  = 1.8;
const JOYSTICK_MAX_R = 52;
const MOUSE_MAX_R = 80;

export class InputManager {
  constructor() {
    this.ax = 0;
    this.az = 0;
    this.gyroActive = false;
    this.gyroHasData = false;

    this._keys = {};
    this._keyHold = {};
    this._dragX = 0; this._dragY = 0;
    this._dragActive = false;

    this._zone = document.getElementById('joystick-zone');
    this._knob = document.getElementById('joystick-knob');
    this._gyroBtn = document.getElementById('gyro-btn');
    this._httpsWarn = document.getElementById('https-warn');

    this._bindKeyboard();
    this._bindJoystick();
    this._bindMouseDrag();
    this._bindGyro();
  }

  // Call once per frame; returns {ax, az}
  update(dt) {
    if (!this.gyroHasData) {
      if (this._dragActive) {
        this.ax = this._dragX;
        this.az = this._dragY;
      } else {
        this._applyKeyboard(dt);
      }
    }
    return { ax: this.ax, az: this.az };
  }

  // ── Keyboard (exponential ramp; diagonals normalized) ──
  _bindKeyboard() {
    window.addEventListener('keydown', e => {
      if (!this._keys[e.code]) this._keyHold[e.code] = 0;
      this._keys[e.code] = true;
    });
    window.addEventListener('keyup', e => {
      this._keys[e.code] = false;
      this._keyHold[e.code] = 0;
    });
  }

  _keyStrength(code, dt) {
    if (!this._keys[code]) return 0;
    this._keyHold[code] = (this._keyHold[code] || 0) + dt;
    const t = Math.min(this._keyHold[code] / KEY_RAMP_TIME, 1);
    return KEY_ACCEL_MIN + (KEY_ACCEL_MAX - KEY_ACCEL_MIN) * Math.pow(t, KEY_EXPONENT);
  }

  _applyKeyboard(dt) {
    let ax = 0, az = 0;
    ax -= this._keyStrength('ArrowLeft', dt)  || this._keyStrength('KeyA', dt);
    ax += this._keyStrength('ArrowRight', dt) || this._keyStrength('KeyD', dt);
    az -= this._keyStrength('ArrowUp', dt)    || this._keyStrength('KeyW', dt);
    az += this._keyStrength('ArrowDown', dt)  || this._keyStrength('KeyS', dt);
    // Normalize diagonals so W+D isn't 41% faster than W
    const mag = Math.sqrt(ax * ax + az * az);
    if (mag > 1) { ax /= mag; az /= mag; }
    this.ax = ax; this.az = az;
  }

  // ── Mouse drag steering (desktop): hold and drag anywhere on the canvas ──
  _bindMouseDrag() {
    const canvas = document.getElementById('c');
    let startX = 0, startY = 0, mouseDown = false;
    canvas.addEventListener('mousedown', e => {
      mouseDown = true;
      startX = e.clientX; startY = e.clientY;
    });
    window.addEventListener('mousemove', e => {
      if (!mouseDown) return;
      let dx = e.clientX - startX, dy = e.clientY - startY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > MOUSE_MAX_R) { dx = dx / dist * MOUSE_MAX_R; dy = dy / dist * MOUSE_MAX_R; }
      this._dragX = dx / MOUSE_MAX_R;
      this._dragY = dy / MOUSE_MAX_R;
      this._dragActive = true;
    });
    window.addEventListener('mouseup', () => {
      mouseDown = false;
      this._dragActive = false;
      this._dragX = 0; this._dragY = 0;
    });
  }

  // ── Virtual joystick (touch) ──
  _bindJoystick() {
    let centerX = 0, centerY = 0, active = false;
    const move = touch => {
      let dx = touch.clientX - centerX, dy = touch.clientY - centerY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > JOYSTICK_MAX_R) { dx = dx / dist * JOYSTICK_MAX_R; dy = dy / dist * JOYSTICK_MAX_R; }
      this._knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      this._dragX = dx / JOYSTICK_MAX_R;
      this._dragY = dy / JOYSTICK_MAX_R;
      this._dragActive = true;
    };
    this._zone.addEventListener('touchstart', e => {
      e.preventDefault(); e.stopPropagation();
      const rect = this._zone.getBoundingClientRect();
      centerX = rect.left + rect.width / 2;
      centerY = rect.top + rect.height / 2;
      active = true;
      move(e.touches[0]);
    }, { passive: false });
    this._zone.addEventListener('touchmove', e => {
      e.preventDefault(); e.stopPropagation();
      if (active) move(e.touches[0]);
    }, { passive: false });
    this._zone.addEventListener('touchend', e => {
      e.preventDefault(); e.stopPropagation();
      active = false;
      this._dragActive = false;
      this._dragX = 0; this._dragY = 0;
      this._knob.style.transform = 'translate(-50%, -50%)';
    }, { passive: false });
  }

  showJoystick() { this._zone.style.display = 'block'; }

  // ── Gyroscope ──
  _bindGyro() {
    window.addEventListener('deviceorientation', e => {
      if (!this.gyroActive) return;
      if (e.gamma === null || e.beta === null) return;
      this.gyroHasData = true;
      this._zone.style.display = 'none';
      this.ax = Math.max(-1, Math.min(1, e.gamma / 30));
      this.az = Math.max(-1, Math.min(1, (e.beta - 20) / 30));
    });
    this._gyroBtn.addEventListener('click', () => this.requestGyroPermission());
  }

  requestGyroPermission() {
    if (!window.isSecureContext) {
      this._httpsWarn.style.display = 'block';
      this._gyroBtn.style.display = 'none';
      setTimeout(() => { this._httpsWarn.style.display = 'none'; }, 4000);
      return;
    }
    if (typeof DeviceOrientationEvent !== 'undefined' &&
        typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission()
        .then(state => {
          if (state === 'granted') {
            this.gyroActive = true;
            this._gyroBtn.style.display = 'none';
          }
        })
        .catch(() => {});
    } else {
      this.gyroActive = true;
      this._gyroBtn.style.display = 'none';
    }
  }

  // Show the right controls after the start button is pressed
  setupForDevice() {
    const hasPermissionAPI = typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function';
    const touchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    if (touchDevice) this.showJoystick();

    if (!window.isSecureContext && touchDevice) {
      this._httpsWarn.style.display = 'block';
      setTimeout(() => { this._httpsWarn.style.display = 'none'; }, 4000);
    } else if (iOS || hasPermissionAPI) {
      this._gyroBtn.style.display = 'block';
    } else if (typeof DeviceOrientationEvent !== 'undefined' && window.isSecureContext) {
      this.gyroActive = true;
      this._gyroBtn.textContent = 'TILT ACTIVE';
      this._gyroBtn.style.display = 'block';
      setTimeout(() => { this._gyroBtn.style.display = 'none'; }, 2000);
    }
  }
}
