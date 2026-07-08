# FALLIN

A neon tilt-maze game built with three.js. Roll the ball to the exit portal, grab orbs in dead ends, and from level 5 dodge patrolling enemies.

## Running locally

The game uses ES modules, so it must be served over HTTP (opening `index.html` via `file://` won't work):

```sh
python3 -m http.server 8321
# then open http://localhost:8321
```

## Project structure

| File | Responsibility |
|---|---|
| `index.html` | Markup + CSS shell only; loads `src/main.js` |
| `src/main.js` | Entry point — wires start screen, game, audio, input, Firebase |
| `src/config.js` | All tunables: physics, camera, palettes, and the per-level difficulty curve (`difficultyForLevel`) |
| `src/maze.js` | Maze generation (recursive backtracker), BFS distance map, exit + dead-end selection |
| `src/game.js` | `Game` class — scene, level building, physics, collision, scoring, main loop |
| `src/enemies.js` | Enemy patrol AI (levels 5+) and spawn placement |
| `src/audio.js` | `AudioEngine` — procedural Web Audio music, scales tempo/layers with level, one-shot SFX |
| `src/input.js` | `InputManager` — keyboard (normalized diagonals), mouse-drag steering, virtual joystick, gyro |
| `src/hud.js` | DOM helpers for HUD, banners, auth status |
| `src/firebase.js` | Optional Google Auth + Firestore score/progress sync |

New mechanics (hazards, power-ups, level types) generally touch only `config.js` (tuning), a new module, and a few lines in `game.js`'s `buildLevel`/loop.

## Firebase setup (optional)

The game runs fully without Firebase. To enable Google sign-in and cloud-saved best score / highest level:

1. Create a project at <https://console.firebase.google.com>
2. **Authentication → Sign-in method** → enable **Google**
3. Create a **Firestore** database, with rules:
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /players/{uid} {
         allow read, write: if request.auth != null && request.auth.uid == uid;
       }
     }
   }
   ```
4. **Project settings → Your apps → Web app** — copy the config object into `firebaseConfig` in [src/firebase.js](src/firebase.js)
5. Add your domain to **Authentication → Settings → Authorized domains**

Once configured, a "Sign in with Google" button appears on the start screen and progress saves automatically on each level completion.
