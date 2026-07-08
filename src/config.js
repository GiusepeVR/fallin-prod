// ─── GAME CONFIG ─────────────────────────────────────────────────────────────
export const CONFIG = {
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
  OUTLINE_SCALE:  1.06,
  DOT_RADIUS:     0.08,
  DOT_SPACING:    1.0,
  DOT_HEIGHT:     0.04,
  // Camera lead — offsets based on ball velocity
  CAM_LEAD_X:     0.18,
  CAM_LEAD_Z:     0.14,
  CAM_LERP:       0.06,
  // Enemies (levels 5+)
  ENEMY_RADIUS:   0.55,
  ENEMY_HIT_DIST: 1.0,
  ENEMY_PENALTY:  100,
};

export const PALETTES = [
  { bg:'#ffe600', floor:'#ffe600', wall:'#0033cc', ball:'#ff0066', orb:'#ff6600', exit:'#00cc44' },
  { bg:'#ff0066', floor:'#ff0066', wall:'#000000', ball:'#ffe600', orb:'#00ccff', exit:'#ffffff' },
  { bg:'#00ccff', floor:'#00ccff', wall:'#ff0066', ball:'#000000', orb:'#ffe600', exit:'#0033cc' },
  { bg:'#0033cc', floor:'#0033cc', wall:'#ffe600', ball:'#ff0066', orb:'#ffffff', exit:'#00ccff' },
  { bg:'#ff6600', floor:'#ff6600', wall:'#0033cc', ball:'#ffffff', orb:'#ffe600', exit:'#ff0066' },
  { bg:'#00cc44', floor:'#00cc44', wall:'#000000', ball:'#ff0066', orb:'#ffe600', exit:'#0033cc' },
];

export function paletteForLevel(level) {
  return { ...PALETTES[(level - 1) % PALETTES.length] };
}

// Difficulty curve — everything level-dependent lives here so new mechanics
// can be tuned in one place.
export function difficultyForLevel(level) {
  return {
    mazeSize: Math.min(4 + level, 13),
    enemyCount: level >= 5 ? Math.min(1 + Math.floor((level - 5) / 2), 4) : 0,
    enemySpeed: 2.4 + Math.min((level - 5) * 0.25, 2.0),
    musicIntensity: level >= 5 ? Math.min(1 + (level - 5) * 0.2, 2) : 0.6,
  };
}
