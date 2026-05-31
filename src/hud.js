// Part of Fallin — see /index.html and /README.md.
// ─── 10. HUD FUNCTIONS ───────────────────────────────────────────────────────
function updateHUD() {
  document.getElementById('hud-level').textContent = 'LVL ' + currentLevel;
  document.getElementById('hud-orbs').textContent = 'ORBS ' + orbsCollected + '/' + totalOrbs;
  document.getElementById('hud-score').textContent = 'SCORE ' + totalScore;
  if (!gamePaused && levelStartTime > 0) {
    levelElapsed = Math.floor((performance.now() - levelStartTime) / 1000);
  }
  document.getElementById('hud-time').textContent = 'TIME ' + levelElapsed + 's';
}

function scoreLevelComplete() {
  const timeBonus = Math.max(0, 120 - levelElapsed) * 5;
  const orbBonus = totalOrbs > 0 ? Math.round((orbsCollected / totalOrbs) * 500) : 0;
  const levelBonus = currentLevel * 100;
  totalScore += timeBonus + orbBonus + levelBonus;
  ScoreStore.saveScore(totalScore, currentLevel, orbsCollected);
  updateBestScoreUI();
}

const blurOverlay = document.getElementById('blur-overlay');

function showBanner(text, sub) {
  const b = document.getElementById('banner');
  b.innerHTML = text + (sub ? '<div class="banner-sub">' + sub + '</div>' : '');
  b.style.display = 'block';
  blurOverlay.classList.add('active');
}

function hideBanner() {
  document.getElementById('banner').style.display = 'none';
  blurOverlay.classList.remove('active');
}
