This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npm run typecheck           # typecheck (app + scripts/)
npm test                    # node:test unit tests
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Run EAS CLI as `npx eas-cli@latest <command>`. Development builds are fine to make by hand (`npm run build:dev`).
**Production builds, store uploads and production OTA updates are made only by CI** (next section); don't run
`eas build --profile production`, `eas submit` or `eas update --branch production` by hand.
Docs: https://docs.expo.dev/eas/index.md

## Releasing

A green push to `main` releases on its own (`.github/workflows/release.yml`):

- **The commit type sets the version.** semantic-release (`.releaserc.json`) tags `vX.Y.Z` and publishes a GitHub
  Release from the commits since the last `v*` tag: `feat` → minor, `fix`/`perf` → patch, `type!:` or a
  `BREAKING CHANGE:` footer → major; other types (`docs`, `chore`, `refactor`, `ci`, …) release nothing and ship
  nothing. Commit subjects become the release notes. Don't tag `v*` or edit `version` by hand: `app.json` keeps
  `0.0.0` and CI passes the real version in as `REACH_APP_VERSION` (`app.config.ts`).
- **The native fingerprint decides how it ships** (`.github/workflows/ship.yml`, `scripts/release/`). The OTA
  runtime is a hash of the native side (`runtimeVersion` policy `fingerprint`; `fingerprint.config.js` keeps the
  version and `extra` out of it). If a store build exists for the current hash (git tag `native/<hash>`), the
  release goes out as an OTA update. If not (new native module, SDK bump, config plugin change…), CI builds the
  AAB on the runner with `eas build --local` and uploads it to Play's **internal** track, then tags `native/<hash>`.
- **OTA updates start at 20% of users.** Widen or undo them from GitHub → Actions → **OTA rollout** → Run workflow:
  *Complete OTA rollout* takes the newest partial rollout to 100%; *Roll back* reverts it while partial, or once at
  100% republishes the update before it on the same build (or the build's embedded bundle if there is none).
  Both act on the newest build's runtime unless you fill in **runtime**: while a newer build waits on Play internal,
  enter the runtime of the build production users are on (the run prints the runtimes that have updates).
  Pressing *Roll back* twice in a row re-applies the update you just rolled back, so check the EAS dashboard first.
  A new release can't ship while a rollout is still partial: its ship job fails and says so; complete or roll back,
  then retry.
- **Critical fixes:** add the footer `Critical-Update: yes` to a commit. That release's OTA update goes to everyone
  at once, and the app shows a restart prompt for it. Routine updates download quietly and apply on the next cold
  start, with an "Update ready" row in Preferences for anyone who wants it sooner.
- **A failed ship** (build, upload, blocked rollout) leaves the tag and release in place. Fix the cause, then
  Actions → **Ship** → Run workflow with the **newest** `v*` tag. Ship refuses older tags, because they would
  replace newer code; the newest release already contains their commits.
- **Promote native builds soon after testing.** A store build waits on Play's internal track until it's promoted in
  Play Console. Until then, every later OTA release targets the new build's fingerprint, so it reaches only internal
  testers; production users get nothing new until the promotion.
- Secrets used by CI: `EXPO_TOKEN`, `PLAY_SERVICE_ACCOUNT_JSON` (names only; never print or commit values).

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
