// Part of Fallin — see /index.html and /README.md.
// ─── 6. PHYSICS STATE ────────────────────────────────────────────────────────
let vx = 0, vz = 0;
let ax = 0, az = 0;
let wallAABBs = [];
let mazeOffset = { x: 0, z: 0 };
let mazeSize = { cols: 5, rows: 5 };
let exitWorldPos = { x: 0, z: 0 };
let currentLevel = 1;
let orbsCollected = 0;
let totalOrbs = 0;
let gyroActive = false;
let gyroHasData = false; // true only after real gyro values arrive
let gamePaused = true;
let transitioning = false;

// Score state
let totalScore = 0;
let levelStartTime = 0;
let levelElapsed = 0;

// Screen shake
let shakeX = 0, shakeZ = 0;
let shakeDecay = 0;

// Touch drag state
let touchStartX = 0, touchStartY = 0;
let touchDX = 0, touchDY = 0;
let touchActive = false;

// Camera lead (smoothed offset based on velocity)
let camLeadX = 0, camLeadZ = 0;
