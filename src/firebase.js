// ─── FIREBASE: Google Auth + score/progress persistence ─────────────────────
// The game works fully without Firebase. To enable cloud saves:
//   1. Create a project at https://console.firebase.google.com
//   2. Enable Authentication → Sign-in method → Google
//   3. Create a Firestore database (production mode) with rules like:
//        match /players/{uid} { allow read, write: if request.auth.uid == uid; }
//   4. Project settings → Your apps → Web app → copy the config object below
// SDK modules are loaded lazily from the CDN only when a config is present, so
// there is no cost (network or otherwise) while this is unconfigured.

const firebaseConfig = {
  apiKey: '',            // ← paste your Firebase web config here
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2';

let auth = null, db = null, fs = null, authMod = null;
let currentUser = null;
const userListeners = [];

export function isConfigured() {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
}

export function getUser() {
  return currentUser;
}

export function onUserChanged(cb) {
  userListeners.push(cb);
  cb(currentUser);
}

export async function initFirebase() {
  if (!isConfigured()) return false;
  const { initializeApp } = await import(`${SDK}/firebase-app.js`);
  authMod = await import(`${SDK}/firebase-auth.js`);
  fs = await import(`${SDK}/firebase-firestore.js`);
  const app = initializeApp(firebaseConfig);
  auth = authMod.getAuth(app);
  db = fs.getFirestore(app);
  authMod.onAuthStateChanged(auth, user => {
    currentUser = user;
    userListeners.forEach(cb => cb(user));
  });
  return true;
}

export async function signInWithGoogle() {
  if (!auth) return null;
  const provider = new authMod.GoogleAuthProvider();
  const result = await authMod.signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutUser() {
  if (auth) await authMod.signOut(auth);
}

// Saves best score / highest level reached (monotonic — never downgrades)
export async function saveProgress({ level, score }) {
  if (!db || !currentUser) return;
  const ref = fs.doc(db, 'players', currentUser.uid);
  const snap = await fs.getDoc(ref);
  const prev = snap.exists() ? snap.data() : {};
  await fs.setDoc(ref, {
    displayName: currentUser.displayName || 'anonymous',
    bestScore: Math.max(prev.bestScore || 0, score),
    highestLevel: Math.max(prev.highestLevel || 0, level),
    lastPlayed: fs.serverTimestamp(),
  }, { merge: true });
}

export async function loadProgress() {
  if (!db || !currentUser) return null;
  const snap = await fs.getDoc(fs.doc(db, 'players', currentUser.uid));
  return snap.exists() ? snap.data() : null;
}
