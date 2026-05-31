// Part of Fallin — see /index.html and /README.md.
// ─── 2c. AUTH UI WIRING ──────────────────────────────────────────────────
function updateBestScoreUI() {
  const el = document.getElementById('best-score-value');
  if (el) el.textContent = String(ScoreStore.getBest());
}

function updateAuthUI(user) {
  const btn  = document.getElementById('signin-btn');
  const note = document.getElementById('auth-note');
  const pill = document.getElementById('auth-status');
  if (!btn || !note || !pill) return;

  if (!FirebaseSync.isConfigured()) {
    btn.disabled = true;
    btn.textContent = 'SIGN-IN UNAVAILABLE';
    note.textContent = 'FIREBASE NOT CONFIGURED — LOCAL SAVES ONLY';
    pill.style.display = 'none';
    return;
  }

  if (user) {
    btn.disabled = false;
    btn.textContent = 'SIGN OUT';
    const name = (user.displayName || user.email || 'PLAYER').toString();
    note.textContent = 'SIGNED IN AS ' + name.toUpperCase() + ' — SCORES SYNCING';
    pill.textContent = 'SYNC ON';
    pill.style.display = 'block';
  } else {
    btn.disabled = false;
    btn.textContent = 'SIGN IN WITH GOOGLE';
    note.textContent = 'OPTIONAL — SYNC SCORES ACROSS DEVICES';
    pill.style.display = 'none';
  }
}
