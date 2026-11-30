# Reach release pipeline: version, build and ship on push

Date: 2026-11-30. Status: draft for approval.

## Why

Releasing Reach is manual today: bump `version` by hand, `eas build` on EAS's servers, `eas submit`,
or `eas update` with the message "new stuff". EAS's free tier caps cloud builds, and the
merchant (mcloud-mobile) and Nuru apps are about to get regular updates too. The owner wants a
push to `main` to produce the right release on its own, the same way mcloud's web apps now do
(semantic-release, `Spiritbulb/mcloud` `.releaserc.json` and the `release` job in its `ci.yml`).
Reach is first; the same pipeline should carry over to the other two apps later.

## Goals

- A push to `main` that passes checks releases with no manual steps:
  - **native code unchanged** → an over-the-air (OTA) update, rolled out to a share of users;
  - **native code changed** → an Android build made on a GitHub runner, uploaded to Google Play's
    **internal** track.
- The version number comes from conventional commits (semantic-release), tagged `vX.Y.Z` with a
  GitHub Release, as in mcloud. Nobody bumps `version` by hand.
- Cloud EAS **Build** is not used by the pipeline (no build-quota use).
- OTA updates are quiet for users: no launch delay, no prompt except for critical fixes.
- Written so mcloud-mobile and nuru-mobile can adopt it with config changes, not a rewrite.

## Non-goals

- iOS. Reach ships Android only today.
- Promoting a build from internal to production in Play. That stays a manual step in Play Console.
- Automatic rollout completion based on crash data (Reach has no crash reporting).
- Moving mcloud-mobile and nuru-mobile now. Neither has a GitHub remote yet; that is a later project.

## Anti-goals (would make this a failure even if it works)

- An OTA update reaching a build whose native code doesn't match it (crash on launch).
- A launch blocked on a network download, or a modal for routine fixes.
- A release workflow that commits back to `main` and triggers itself in a loop.
- A broken change reaching 100% of users with no chance to stop it.

## Constraints

- Expo SDK 57, `expo-updates` ~57.0.29, Expo Router, Android only. Read the v57 docs before using any
  Expo/EAS API (see `AGENTS.md`); don't trust memory.
- `eas.json`: `appVersionSource: "remote"`, production profile has `autoIncrement`, `environment:
  "production"`, `buildType: "app-bundle"`, `channel: "production"`. Signing credentials live on EAS.
- Play app id `app.spiritb.reach`. The Play service account
  (`play-console@reach-10c78.iam.gserviceaccount.com`) works and has release permission; its JSON key is
  on EAS and must also be stored as a GitHub secret.
- `Spiritbulb/reach` is a **private** repo: Actions minutes are metered (2,000/month free on Linux). An
  Android release build takes roughly 15–25 minutes; JS-only releases must stay cheap.
- Repo checks: `npm run lint` (`expo lint`), `npx tsc --noEmit`, `npm test` (node:test). There is no CI today.
- Commits already follow `type(scope): summary`.

## Approaches considered

1. **Fingerprint decides (chosen).** `runtimeVersion` policy `fingerprint`. Each push: if a store build
   already exists for the current native fingerprint, publish an OTA update to it; otherwise build and
   upload a new AAB. The version number is independent of OTA compatibility.
2. **Every release is a store build.** Simple, no OTA logic, but every fix waits on Play and a user-side
   update, and ~20 runner minutes per push eats the private-repo allowance.
3. **Commit type decides** (`feat` → build, `fix` → OTA). Rejected: a "fix" that adds a native module would
   ship as an OTA update and crash older builds.

The owner picked 1, starting with Reach.

## Decisions made with the owner

- Approach 1, Reach first.
- Builds run on GitHub runners, not EAS cloud Build.
- Native-change builds go to Play **internal**.
- OTA updates go out with a **rollout percentage**, not straight to everyone.
- The update experience gets quieter than today's modal-on-every-update.
- **The promotion gap is accepted for now** (Reach's user base is small). After a native change, the new
  build sits on internal until it's promoted by hand; until then, JS-only releases publish to the new
  fingerprint and reach only internal testers, and production users get nothing new. A fix built on the new
  native code can't safely run on the old build, so this is inherent. The answer is to promote soon after
  testing; `AGENTS.md` must say so. A hotfix route to an older fingerprint is a possible later addition,
  not part of this project.

## Design

### Versioning

- semantic-release on `main` with the same plugins and preset as mcloud (`commit-analyzer` and
  `release-notes-generator` with `conventionalcommits`, `github`), `tagFormat: v${version}`.
  `feat` → minor, `fix`/`perf` → patch, `!`/`BREAKING CHANGE` → major, other types release nothing.
- **Starting point:** tag `v1.0.1` on `317ce0b` (the commit Play build 13, versionCode 13, was made from), so
  the first automated release continues from what's in Play. The stray `1.0.0` tag stays as is (it doesn't
  match `v*`).
- **No commit-back.** The released version is written into `app.json` `expo.version` in the CI workspace
  only, before building or publishing. The committed `app.json` keeps a placeholder, like mcloud's
  `0.0.0`. *(Builder's call: exact placeholder; local `eas build` runs will show it.)*
- `versionCode` keeps coming from EAS remote versioning (`autoIncrement`), which `eas build --local` still uses.
- A push whose commits release nothing (only `docs`, `chore`, …) does **nothing**: no OTA, no build.

### Runtime and the native fingerprint

- `app.json` `runtimeVersion` → `{ "policy": "fingerprint" }`. This changes the runtime, so the first pipeline
  run after the switch will find no build for it and produce build 14. Build 13 stops receiving OTA updates;
  that's expected.
- **Recording which fingerprints have a store build.** Local builds aren't registered with EAS, so the
  pipeline keeps its own record: after a successful Play upload it pushes a lightweight git tag
  `native/<fingerprint-hash>` on the released commit. "Build exists" = that tag exists. *(Builder may
  choose another durable record, e.g. a GitHub Release asset, if tags prove awkward; the requirement is that
  it's written only after the upload succeeds.)*
- The fingerprint is computed with Expo's own tooling for SDK 57 (e.g. `npx expo-updates fingerprint:generate`
  or `@expo/fingerprint`) on the CI workspace **after** writing the release version into `app.json`. The
  builder must confirm that the version field doesn't feed the fingerprint; if it does, exclude it
  (fingerprint config) so a version bump alone never forces a store build.

### Pipeline (GitHub Actions, `.github/workflows/release.yml`)

On push to `main`, with `concurrency` that never cancels a run on `main`:

1. **check**: `npm ci`, lint, typecheck, test. Also runs on pull requests.
2. **release** (push to `main` only, after check): semantic-release decides the next version. If none,
   stop. Otherwise create the tag and GitHub Release, and pass the version to the next step.
3. **ship**: write the version into `app.json`, compute the fingerprint, then one of:
   - **OTA path** (tag `native/<hash>` exists): `eas update --channel production` (or the branch mapped to
     it) `--environment production --message "vX.Y.Z"` with `--rollout-percentage 20`. Message includes the
     version so the EAS dashboard reads as release history.
   - **Build path** (no tag): `eas build --local --platform android --profile production --non-interactive`
     on the runner (EAS credentials and remote versionCode, no EAS build minutes), then upload the AAB to Play
     **internal** with the service-account JSON from a GitHub secret (e.g. `r0adkll/upload-google-play`,
     or `eas submit --path` if the builder finds Submit doesn't count against a limit), with the release
     notes. On success, push the `native/<hash>` tag. No OTA is published on this path.
4. **Failure after tagging.** The tag and GitHub Release are created before shipping and stay if shipping
   fails (same model as mcloud). A "Retry ship" `workflow_dispatch` takes a tag, checks it out and re-runs
   step 3 for it. The failed run must fail loudly (red run, GitHub's failure email) so it's noticed.
   *(Decided by the designer.)* A failed build may consume a versionCode; that's acceptable.
5. Secrets: `EXPO_TOKEN`, `PLAY_SERVICE_ACCOUNT_JSON`. Build-time env vars come from the EAS `production`
   environment (as `eas.json` already declares); the builder confirms `eas build --local` and `eas update`
   both pull them in CI, otherwise mirror them as GitHub secrets.
6. The runner needs a JDK and Android SDK for the local build. mcloud-mobile's
   `.github/workflows/android-build.yml` shows working settings (JDK 17 Temurin, raised Gradle memory,
   skipping `lintVitalRelease`, a 45-minute cap); reuse what still applies to SDK 57.

### Rollouts

- Normal OTA updates start at **20%** (owner may change the number).
- **Completing a rollout** is a manually-run workflow (`workflow_dispatch`, "Complete OTA rollout") that sets
  the current rollout to 100% (`eas update:edit --rollout-percentage 100` or the SDK 57 equivalent). The
  owner runs these from the Actions tab or phone.
- **"Roll back"** (also `workflow_dispatch`) works at any percentage: while a rollout is partial it reverts
  the rollout; once an update is at 100% (including critical ones) it republishes the previous good update
  for that runtime (`eas update:republish` or the SDK 57 equivalent). If there is no previous update for the
  runtime, it rolls back to the build's embedded bundle. No update is ever irreversible. *(Decided by the
  designer; the builder picks how the previous update group is found, e.g. from `eas update:list` for the
  runtime.)*
- **Critical updates go to 100% immediately** (see below).
- The builder must check EAS's behaviour when a new update is published while another rollout is still
  partial, and pick the safe one: either finish/replace the earlier rollout explicitly, or fail the run with a
  clear message. It must never silently strand users on a mix that can't be rolled back.

### Critical updates

- A commit in the release with the footer `Critical-Update: yes` marks the release critical.
- Critical OTA updates are published at 100% and carry a flag the app can read from the downloaded update's
  manifest (e.g. via the update's `extra` metadata). *(Builder picks the mechanism that SDK 57 exposes on
  `useUpdates().downloadedUpdate` / `availableUpdate`.)*
- On the build path, the critical marker only affects release notes; Play handles store updates.

### In-app update experience (`src/components/update-modal.tsx`, mounted in `src/app/_layout.tsx`)

- `app.json` `updates.fallbackToCacheTimeout` → `0`: launch never waits on a download.
- Keep the background check on return to foreground; download quietly. A downloaded update applies on the
  next cold start (expo-updates default). No modal for normal updates.
- While an update is downloaded and waiting, show a small "Update ready · Restart" row in the Account screen
  that calls `Updates.reloadAsync()`. *(Builder's call: exact placement and styling, following the app's
  `useColors` theme.)*
- If the waiting update is flagged critical, show the existing modal without "Later" (the current
  `force` behaviour), driven by the update's flag instead of a prop.
- Logic that decides what to show (critical vs quiet vs nothing) goes in a pure `*-logic.ts` with a sibling
  `.test.ts`.

### Docs

- `AGENTS.md`: replace "use EAS to build" guidance for releases with how the pipeline works, the promotion gap, the commit
  types, the `Critical-Update` footer, and how to complete or roll back a rollout.
- Remove or repoint the `build:prod` and `update` npm scripts so nobody ships around the pipeline by habit
  (keep `build:dev`).

## Left to the builder

Placeholder version value; fingerprint tooling and exclusions; Play upload action vs `eas submit`; exact
rollout commands and multi-rollout handling; how the critical flag is carried in the update; UI placement
of the "Update ready" row; runner Gradle/JDK settings; job split and caching. Each must respect the
constraints and anti-goals above.

## Later (not this project)

Carry the workflow to mcloud-mobile and nuru-mobile: create GitHub repos for both; for mcloud-mobile, move
off the hard-coded `versionCode: 21` and `credentialsSource: "local"`, retire `android-build.yml`, and switch
to remote versioning; adopt conventional commits there.
