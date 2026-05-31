// Part of Fallin — see /index.html and /README.md.
// ─── 2b. FIREBASE SYNC (LAZY, VOLUNTARY) ─────────────────────────────────
// The Firebase compat SDK loads only on demand (first sign-in attempt or
// pending sync at boot) so non-auth users pay zero load cost.
const FirebaseSync = {
  VERSION:  '10.7.1',
  app:      null,
  auth:     null,
  db:       null,
  user:     null,
  _loading: null,

  isConfigured() {
    const cfg = window.FALLIN_FIREBASE_CONFIG;
    return !!(cfg && cfg.apiKey && cfg.projectId && cfg.appId);
  },
  isReady() {
    return this.user !== null && this.db !== null;
  },

  _loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Failed to load ' + src));
      document.head.appendChild(s);
    });
  },

  async load() {
    if (this.app) return true;
    if (!this.isConfigured()) return false;
    if (this._loading) return this._loading;

    this._loading = (async () => {
      const base = 'https://www.gstatic.com/firebasejs/' + this.VERSION + '/';
      await this._loadScript(base + 'firebase-app-compat.js');
      await Promise.all([
        this._loadScript(base + 'firebase-auth-compat.js'),
        this._loadScript(base + 'firebase-firestore-compat.js'),
      ]);

      firebase.initializeApp(window.FALLIN_FIREBASE_CONFIG);
      this.app  = firebase.app();
      this.auth = firebase.auth();
      this.db   = firebase.firestore();

      this.auth.onAuthStateChanged(user => {
        this.user = user || null;
        updateAuthUI(this.user);
        if (this.user) ScoreStore.flushPending();
      });
      return true;
    })();

    try { return await this._loading; }
    catch (e) {
      console.warn('[Fallin] Firebase failed to load:', e);
      this._loading = null;
      return false;
    }
  },

  async signIn() {
    const ok = await this.load();
    if (!ok) return false;
    const provider = new firebase.auth.GoogleAuthProvider();
    try {
      await this.auth.signInWithPopup(provider);
      return true;
    } catch (e) {
      console.warn('[Fallin] Sign-in cancelled or failed:', e && e.code);
      return false;
    }
  },

  async signOut() {
    if (this.auth) {
      try { await this.auth.signOut(); } catch (e) {}
    }
  },

  async pushScore(entry) {
    if (!this.isReady()) throw new Error('not ready');
    const serverTs = firebase.firestore.FieldValue.serverTimestamp();
    await this.db.collection('scores').add({
      uid:         this.user.uid,
      displayName: this.user.displayName || null,
      score:       entry.score,
      level:       entry.level,
      orbs:        entry.orbs,
      clientTs:    entry.ts,
      createdAt:   serverTs,
    });
  },
};
