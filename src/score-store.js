// Part of Fallin — see /index.html and /README.md.
// ─── 2a. SCORE PERSISTENCE (LOCAL FIRST, OPTIONAL FIREBASE SYNC) ─────────
// Every save writes to localStorage immediately so the game works offline
// and without auth. If the player voluntarily signs in with Google, any
// queued runs flush to Firestore and subsequent runs mirror there too.
const ScoreStore = {
  BEST_KEY:    'fallin.bestScore.v1',
  RUNS_KEY:    'fallin.runs.v1',
  PENDING_KEY: 'fallin.pendingSync.v1',
  MAX_RUNS:    50,

  _read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  },
  _write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch (e) { /* quota or disabled storage — silently ignore */ }
  },

  getBest() {
    const v = this._read(this.BEST_KEY, 0);
    return typeof v === 'number' ? v : 0;
  },
  getRecentRuns() {
    const v = this._read(this.RUNS_KEY, []);
    return Array.isArray(v) ? v : [];
  },
  getPending() {
    const v = this._read(this.PENDING_KEY, []);
    return Array.isArray(v) ? v : [];
  },

  saveScore(score, level, orbs) {
    const entry = {
      score: score | 0,
      level: level | 0,
      orbs:  orbs  | 0,
      ts:    Date.now(),
    };

    const best = this.getBest();
    if (entry.score > best) this._write(this.BEST_KEY, entry.score);

    const runs = this.getRecentRuns();
    runs.push(entry);
    while (runs.length > this.MAX_RUNS) runs.shift();
    this._write(this.RUNS_KEY, runs);

    if (FirebaseSync.isReady()) {
      FirebaseSync.pushScore(entry).catch(() => this._queuePending(entry));
    } else if (FirebaseSync.isConfigured()) {
      this._queuePending(entry);
    }
    return entry;
  },

  _queuePending(entry) {
    const pending = this.getPending();
    pending.push(entry);
    while (pending.length > this.MAX_RUNS) pending.shift();
    this._write(this.PENDING_KEY, pending);
  },

  async flushPending() {
    if (!FirebaseSync.isReady()) return;
    const pending = this.getPending();
    if (pending.length === 0) return;
    const remaining = [];
    for (const entry of pending) {
      try { await FirebaseSync.pushScore(entry); }
      catch (e) { remaining.push(entry); }
    }
    if (remaining.length === 0) {
      try { localStorage.removeItem(this.PENDING_KEY); } catch (e) {}
    } else {
      this._write(this.PENDING_KEY, remaining);
    }
  },
};
