// Part of Fallin — see /index.html and /README.md.
// ─── 0. FIREBASE CONFIG (OPTIONAL) ───────────────────────────────────────────
// Scores save locally by default. To also sync them to Firebase Cloud
// Firestore behind a voluntary Google sign-in, populate this object (or set
// window.FALLIN_FIREBASE_CONFIG from an external script before this file
// loads). When missing, the sign-in button stays disabled and the game
// falls back to local-only saves with no UX changes.
window.FALLIN_FIREBASE_CONFIG = window.FALLIN_FIREBASE_CONFIG || {
  apiKey: '',
  authDomain: '',
  projectId: '',
  appId: '',
};

// ─── 1. CONFIG ───────────────────────────────────────────────────────────────
const CONFIG = {
  TILT_FORCE:     110,
  FRICTION:       0.91,
  MAX_SPEED:      72,
  BALL_RADIUS:    0.45,
  WALL_HEIGHT:    3,
  WALL_THICKNESS: 0.3,
  CELL_SIZE:      4,
  ORB_RADIUS:     0.3,
  ORB_COLLECT_DIST: 0.9,
  EXIT_RADIUS:    0.8,
  CAM_HEIGHT:     22,
  CAM_TILT:       -Math.PI / 2.8,
  OUTLINE_SCALE:  1.06,
  DOT_RADIUS:     0.08,
  DOT_SPACING:    1.0,
  DOT_HEIGHT:     0.04,
  // Camera lead — offsets based on ball velocity
  CAM_LEAD_X:     0.18,   // how much camera pans ahead horizontally
  CAM_LEAD_Z:     0.14,   // how much camera dollies ahead vertically
  CAM_LERP:       0.06,   // smoothing factor (lower = more cinematic lag)
};

// ─── 2. PALETTES ─────────────────────────────────────────────────────────────
const PALETTES = [
  { bg:'#ffe600', floor:'#ffe600', wall:'#0033cc', ball:'#ff0066', orb:'#ff6600', exit:'#00cc44' },
  { bg:'#ff0066', floor:'#ff0066', wall:'#000000', ball:'#ffe600', orb:'#00ccff', exit:'#ffffff' },
  { bg:'#00ccff', floor:'#00ccff', wall:'#ff0066', ball:'#000000', orb:'#ffe600', exit:'#0033cc' },
  { bg:'#0033cc', floor:'#0033cc', wall:'#ffe600', ball:'#ff0066', orb:'#ffffff', exit:'#00ccff' },
  { bg:'#ff6600', floor:'#ff6600', wall:'#0033cc', ball:'#ffffff', orb:'#ffe600', exit:'#ff0066' },
  { bg:'#00cc44', floor:'#00cc44', wall:'#000000', ball:'#ff0066', orb:'#ffe600', exit:'#0033cc' },
];
