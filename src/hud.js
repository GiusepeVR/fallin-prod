// ─── HUD / BANNER / OVERLAY DOM ──────────────────────────────────────────────
const el = id => document.getElementById(id);

export const hud = {
  update({ level, orbsCollected, totalOrbs, score, elapsed }) {
    el('hud-level').textContent = 'LVL ' + level;
    el('hud-orbs').textContent = 'ORBS ' + orbsCollected + '/' + totalOrbs;
    el('hud-score').textContent = 'SCORE ' + score;
    el('hud-time').textContent = 'TIME ' + elapsed + 's';
  },

  updateTime(elapsed) {
    el('hud-time').textContent = 'TIME ' + elapsed + 's';
  },

  showBanner(text, sub) {
    const b = el('banner');
    b.innerHTML = text + (sub ? '<div class="banner-sub">' + sub + '</div>' : '');
    b.style.display = 'block';
    el('blur-overlay').classList.add('active');
  },

  hideBanner() {
    el('banner').style.display = 'none';
    el('blur-overlay').classList.remove('active');
  },

  onBannerClick(fn) {
    el('banner').addEventListener('click', fn);
  },

  setAuthState({ signedIn, name, bestScore }) {
    const btn = el('auth-btn');
    const status = el('auth-status');
    if (signedIn) {
      btn.style.display = 'none';
      status.textContent = name + (bestScore ? ' — BEST ' + bestScore : '');
      status.style.display = 'block';
    } else {
      btn.style.display = 'block';
      status.style.display = 'none';
    }
  },
};
