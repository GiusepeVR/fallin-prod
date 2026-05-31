# fallin-prod

Mobile web game driven by phone gyroscope sensors. The whole game ships as a
single `index.html` — open it in a browser (over HTTPS for tilt input) and
play.

## Score persistence

Scores are saved automatically. By default the game stores them locally in
`localStorage` under these keys:

- `fallin.bestScore.v1` — highest total score seen on this device
- `fallin.runs.v1`      — rolling list of recent runs (up to 50)
- `fallin.pendingSync.v1` — runs queued for cloud sync (only used when
  Firebase is configured and the user has signed out)

Auth is voluntary. Players who never sign in get full local-only saves with
no UI changes.

## Optional Firebase sync

To also mirror scores to Firebase Cloud Firestore behind a voluntary Google
sign-in, fill in the placeholder near the top of `index.html`:

```js
window.FALLIN_FIREBASE_CONFIG = {
  apiKey:      'YOUR_API_KEY',
  authDomain:  'your-project.firebaseapp.com',
  projectId:   'your-project-id',
  appId:       'your-app-id',
};
```

You can also inject the same object from an external script tag loaded before
`index.html` runs (handy for keeping the config out of source control).

When the config is present, a small `SIGN IN WITH GOOGLE` button appears on
the start screen. The Firebase SDK is loaded lazily on the first sign-in
attempt, so players who skip auth pay zero load cost. Once signed in:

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
