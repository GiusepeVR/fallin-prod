// ─── ENTRY POINT: wires start screen, input, audio, game, and Firebase ───────
import { AudioEngine } from './audio.js';
import { InputManager } from './input.js';
import { Game } from './game.js';
import { hud } from './hud.js';
import * as fb from './firebase.js';

const audio = new AudioEngine();
const input = new InputManager();

const game = new Game({
  audio,
  input,
  onLevelComplete: ({ level, score }) => {
    // Best-effort cloud save; no-op when Firebase isn't configured/signed in
    fb.saveProgress({ level, score }).catch(() => {});
  },
});
window.__game = game; // debug handle

// ── Firebase / Google Auth (optional) ──
const authBtn = document.getElementById('auth-btn');
if (fb.isConfigured()) {
  fb.initFirebase().then(() => {
    fb.onUserChanged(async user => {
      if (user) {
        const progress = await fb.loadProgress().catch(() => null);
        hud.setAuthState({
          signedIn: true,
          name: (user.displayName || 'PLAYER').toUpperCase(),
          bestScore: progress?.bestScore,
        });
      } else {
        hud.setAuthState({ signedIn: false });
      }
    });
  });
  authBtn.addEventListener('click', () => {
    fb.signInWithGoogle().catch(err => console.warn('Sign-in failed:', err));
  });
} else {
  authBtn.style.display = 'none';
}

// ── Start ──
document.getElementById('start-btn').addEventListener('click', () => {
  document.getElementById('start-screen').style.display = 'none';
  audio.init();
  input.setupForDevice();
  game.start();
});
