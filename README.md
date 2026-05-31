# fallin-prod

Mobile web game driven by phone gyroscope sensors. Open `index.html` in a
browser (over HTTPS for tilt input) — no build step is required.

## Project layout

```
.
├── index.html              # Markup + ordered <link>/<script> tags
├── styles/
│   └── main.css            # All styles
└── src/                    # Plain classic <script> modules, loaded in order
    ├── config.js           # CONFIG, PALETTES, FALLIN_FIREBASE_CONFIG
    ├── state.js            # Shared mutable game state (velocities, level, score…)
    ├── score-store.js      # ScoreStore — localStorage-backed save layer
    ├── firebase-sync.js    # FirebaseSync — lazy, voluntary cloud sync
    ├── auth-ui.js          # updateBestScoreUI, updateAuthUI
    ├── audio.js            # Procedural audio engine
    ├── maze.js             # generateMaze
    ├── scene.js            # Three.js renderer / scene / camera / lights
    ├── level.js            # buildLevel, fetchPalette, fetchBallColor, initLevel
    ├── physics.js          # updateBall, triggerWallHit
    ├── hud.js              # updateHUD, scoreLevelComplete, banner helpers
    ├── input.js            # Keyboard, virtual joystick, gyroscope
    └── main.js             # Animate loop + start-screen + auth wiring
```

Each `src/*.js` is a plain classic script (no bundler, no ES modules) loaded
in `index.html` in dependency order. Top-level `let`/`const` declarations
populate the browser's shared global lexical environment, so functions in
one file can reference state declared in another without imports.

## Score persistence

Scores are saved automatically. By default the game stores them locally in
`localStorage` under these keys:

- `fallin.bestScore.v1` — highest total score seen on this device
- `fallin.runs.v1`      — rolling list of recent runs (up to 50)
- `fallin.pendingSync.v1` — runs queued for cloud sync (only used when
  Firebase is configured and the user is currently signed out)

Auth is voluntary. Players who never sign in get full local-only saves with
no UI changes.

## Optional Firebase sync

To also mirror scores to Firebase Cloud Firestore behind a voluntary Google
sign-in, fill in the placeholder in `src/config.js`:

```js
window.FALLIN_FIREBASE_CONFIG = window.FALLIN_FIREBASE_CONFIG || {
  apiKey:      'YOUR_API_KEY',
  authDomain:  'your-project.firebaseapp.com',
  projectId:   'your-project-id',
  appId:       'your-app-id',
};
```

You can also inject the same object from an external script tag loaded
before `src/config.js` runs (handy for keeping the config out of source
control).

When the config is present, a small `SIGN IN WITH GOOGLE` button appears on
the start screen. The Firebase compat SDK is loaded lazily on the first
sign-in attempt, so players who skip auth pay zero load cost. Once signed
in:

- New runs are written to local storage **and** pushed to the
  `scores` Firestore collection.
- Any runs queued in `fallin.pendingSync.v1` from previous offline play are
  flushed in the background.
- A subtle `SYNC ON` pill appears at the top of the screen during the game.

If the config is missing or the SDK fails to load, the sign-in button is
disabled and the game continues with local-only saves. There is no popup,
modal, or other UX disruption for the local-only path.

### Suggested Firestore document shape

```js
scores/{auto-id} = {
  uid:         string,           // Firebase Auth uid
  displayName: string | null,    // from the Google profile
  score:       number,           // total score at level completion
  level:       number,           // level just completed
  orbs:        number,           // orbs collected that level
  clientTs:    number,           // Date.now() on the client
  createdAt:   serverTimestamp,  // server-side write time
}
```

A minimal security rule that allows each player to write their own scores:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /scores/{id} {
      allow create: if request.auth != null
                    && request.resource.data.uid == request.auth.uid;
      allow read:   if true; // public leaderboard reads
    }
  }
}
```

## Running locally

Because the page loads sibling files via relative URLs, open it through any
static server rather than `file://`. For example:

```bash
python3 -m http.server 8080
# then visit http://localhost:8080/
```

For tilt input on a phone you need HTTPS — `ngrok http 8080` or any of the
usual tunneling tools work.
