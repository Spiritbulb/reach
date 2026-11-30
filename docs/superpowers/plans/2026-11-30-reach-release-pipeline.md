# Reach Release Pipeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A push to `main` in `Spiritbulb/reach` versions the app with semantic-release, then ships either a 20%-rollout OTA update (native code unchanged) or a GitHub-runner Android build uploaded to Play internal (native code changed). In the app, routine updates are quiet.

**Architecture:** Small pure decision modules in `scripts/release/*-logic.ts` (tested with node:test) do the deciding, and thin Node entry scripts call `eas`/`git`. GitHub Actions has three workflows: `release.yml` (check → semantic-release → call ship), `ship.yml` (reusable, plus manual "Retry ship"), and `ota-rollout.yml` (manual complete/roll back). The app reads the release version and a critical flag from `app.config.ts`. The flag travels inside the OTA manifest, and `fingerprint.config.js` keeps both out of the native fingerprint.

**Tech Stack:** Expo SDK 57 (`expo-updates` ~57.0.29), eas-cli ≥ 24.8, semantic-release 25 + `@semantic-release/exec`, GitHub Actions, `r0adkll/upload-google-play@v1`, node:test with `--experimental-strip-types`.

**Spec:** `docs/superpowers/specs/2026-11-30-reach-release-pipeline-design.md`

## Global Constraints

- Before using any Expo/EAS API or CLI flag, check the SDK 57 docs (`https://docs.expo.dev/versions/v57.0.0/`, `https://docs.expo.dev/llms.txt`) or `npx eas-cli@latest <cmd> --help`. Don't rely on memory (`AGENTS.md`). If a command named here differs in v57, use the v57 equivalent and note it in the commit body.
- Android only. Play package `app.spiritb.reach`, track `internal`. OTA branch/channel `production`, environment `production`.
- Tags: releases `v${version}` (start `v1.0.1` on `317ce0b`); store builds `native/<fingerprint-hash>`, written only after a successful Play upload.
- Normal OTA rollout **20**%; critical **100**%. Critical marker: a commit footer `Critical-Update: yes`.
- Never commit back to `main` from CI. The version reaches the app via `REACH_APP_VERSION` at CI time.
- Releases come only from `feat`/`fix`/`perf`/breaking commits; anything else ships nothing.
- Repo checks: `npm run lint`, `npx tsc --noEmit`, `npm test`. Install deps with `npx expo install` for Expo packages; plain `npm i -D` for dev tooling.
- No `Co-Authored-By`/"Generated with" lines in commits. Commit messages `type(scope): summary`.
- Secrets in GitHub: `EXPO_TOKEN`, `PLAY_SERVICE_ACCOUNT_JSON`. Values never printed or committed.

## Review Focus

1. **A version-only or critical-flag change must not change the fingerprint.** Otherwise every release forces a store build. Pinned by Task 2 Step 1.
2. **A footer typed loosely** (`critical-update: Yes`, extra spaces) still counts, and `Critical-Update: no` or the phrase mid-sentence does not. Pinned by Task 3 tests.
3. **Publishing while the previous OTA rollout is still partial** must fail with an actionable message, never stack. Pinned by Task 3 `planShip` test.
4. **Rolling back when the runtime has only one update** must go to the embedded bundle, not error. Pinned by Task 5 test.
5. **A push with no releasable commits** must run no ship job. Pinned by the `if:` in Task 4 and checked in Task 7's smoke run.

---

### Task 1: Quiet in-app updates with a critical override

**Files:**
- Create: `src/lib/update-logic.ts`, `src/lib/update-logic.test.ts`, `src/components/update-ready-row.tsx`, `app.config.ts`
- Modify: `src/components/update-modal.tsx`, `src/app/buy/account.tsx`, `src/app/deliver/(tabs)/account.tsx`, `app.json` (`updates.fallbackToCacheTimeout` → `0`)

**Interfaces:**
- Produces: `app.config.ts` default export `({ config }) => ExpoConfig`, setting `version: process.env.REACH_APP_VERSION || config.version` and `extra.criticalUpdate: process.env.REACH_CRITICAL_UPDATE === '1'` (keeping the existing `extra`, e.g. `eas.projectId`). Task 2 excludes these from the fingerprint, and Task 4 sets the env vars.
- Produces: `isCriticalManifest(manifest: unknown): boolean` and `updatePrompt(s: { pending: boolean; critical: boolean }): 'none' | 'row' | 'modal'`.

- [ ] **Step 1: Write the failing tests** in `src/lib/update-logic.test.ts`

```ts
test('updatePrompt: nothing pending shows nothing', () => {
  assert.equal(updatePrompt({ pending: false, critical: true }), 'none');
});
test('updatePrompt: routine pending update is the quiet row', () => {
  assert.equal(updatePrompt({ pending: true, critical: false }), 'row');
});
test('updatePrompt: critical pending update is the modal', () => {
  assert.equal(updatePrompt({ pending: true, critical: true }), 'modal');
});
test('isCriticalManifest reads extra.expoClient.extra.criticalUpdate', () => {
  assert.equal(isCriticalManifest({ extra: { expoClient: { extra: { criticalUpdate: true } } } }), true);
  assert.equal(isCriticalManifest({ extra: { expoClient: { extra: { criticalUpdate: false } } } }), false);
  assert.equal(isCriticalManifest({ extra: { expoClient: { extra: { criticalUpdate: 'true' } } } }), false);
  assert.equal(isCriticalManifest(undefined), false);
  assert.equal(isCriticalManifest({}), false);
});
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL, because `update-logic.ts` doesn't exist yet.
- [ ] **Step 3: Implement** both functions in `src/lib/update-logic.ts`. Use no React Native imports so node:test can load it. Confirm in the v57 `expo-updates` docs that the downloaded update's manifest exposes the app config at `extra.expoClient`. If the path differs, change the test and the function together.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Wire the UI.**
  - `update-modal.tsx`: drop the `force` prop. Keep the foreground check/fetch. Read `const { isUpdatePending, downloadedUpdate } = Updates.useUpdates()`. Render the existing modal **without "Later"** only when `updatePrompt({ pending: isUpdatePending, critical: isCriticalManifest(downloadedUpdate?.manifest) }) === 'modal'`.
  - `update-ready-row.tsx`: render a row "Update ready · Restart" that calls `Updates.reloadAsync()`, only when the prompt is `'row'`. Style it like neighbouring rows in the account screens, using `useColors`.
  - Mount it in both account screens near the appearance setting.
  - Set `fallbackToCacheTimeout` to `0`.
  - Add `app.config.ts`.
- [ ] **Step 6: Verify:**
  - `npx expo config --json | node -pe 'const c=JSON.parse(require("fs").readFileSync(0));c.version+" "+c.extra.criticalUpdate'` prints `1.0.1 false`.
  - With `REACH_APP_VERSION=9.9.9 REACH_CRITICAL_UPDATE=1`, it prints `9.9.9 true`.
  - `npm run lint && npx tsc --noEmit` pass.
- [ ] **Step 7: Commit** `feat(updates): apply updates quietly on next launch; modal only for critical fixes`

### Task 2: Fingerprint runtime that ignores version and critical flag

**Files:**
- Create: `fingerprint.config.js`, `scripts/release/fingerprint.test.ts`
- Modify: `app.json` (`runtimeVersion` → `{ "policy": "fingerprint" }`, `version` → `"0.0.0"`), `package.json` (`test` glob adds `"scripts/**/*.test.ts"`)

**Interfaces:**
- Consumes: Task 1 `app.config.ts` env vars.
- Produces: `fingerprintHash(env?: Record<string,string>): string` in `scripts/release/fingerprint.ts`. It runs Expo's SDK 57 fingerprint command (e.g. `npx expo-updates fingerprint:generate --platform android`) with `env` merged into `process.env`, and returns the hash. Tasks 3 and 4 use it.

- [ ] **Step 1: Write the failing test** `scripts/release/fingerprint.test.ts` (slow; it shells out):

```ts
test('version and critical flag do not change the fingerprint', () => {
  const a = fingerprintHash({ REACH_APP_VERSION: '1.0.1', REACH_CRITICAL_UPDATE: '' });
  const b = fingerprintHash({ REACH_APP_VERSION: '7.3.0', REACH_CRITICAL_UPDATE: '1' });
  assert.match(a, /^[0-9a-f]{40}$/);
  assert.equal(a, b);
});
```

- [ ] **Step 2: Run** `node --test --experimental-strip-types scripts/release/fingerprint.test.ts`. Expected: FAIL (missing module). After implementing `fingerprint.ts` but before adding the config, it should fail on `assert.equal`, which proves the config is needed.
- [ ] **Step 3: Implement** `fingerprint.ts`. Add `fingerprint.config.js`, which skips the Expo config's version fields and `extra` section. Check the exact `SourceSkips` names for the installed `@expo/fingerprint`, e.g. `ExpoConfigVersions`, `ExpoConfigExtraSection`. Make the `app.json` edits and the test glob change.
- [ ] **Step 4: Run** `npm test`. Expected: PASS, all suites.
- [ ] **Step 5: Commit** `feat(release)!: runtime follows the native fingerprint`, with body `BREAKING CHANGE: build 13 no longer receives OTA updates; the next store build does.`
  - *Note:* `!` makes semantic-release cut **v2.0.0** as the first automated release. If the owner prefers continuing at 1.x, drop the `!` and footer and use `feat(release): …` (→ v1.1.0). Ask before committing.

### Task 3: Ship decision logic

**Files:**
- Create: `scripts/release/ship-logic.ts`, `scripts/release/ship-logic.test.ts`

**Interfaces:**
- Produces:
  - `isCritical(commitBodies: string[]): boolean`. True if any body has a footer line matching `/^critical-update:\s*yes\s*$/im`.
  - `type UpdateGroup = { group: string; runtimeVersion: string; rolloutPercentage: number | null; createdAt: string }`. `null` means not a rollout (100%).
  - `planShip(i: { hash: string; hasNativeTag: boolean; critical: boolean; updates: UpdateGroup[] }): { path: 'build' } | { path: 'ota'; rollout: 20 | 100 } | { path: 'blocked'; reason: string }`.
  - Behaviour: no tag → `build`. A tag plus any update for `hash` with `0 < rolloutPercentage < 100` → `blocked`, with reason `"An OTA rollout is still partial for this build. Run 'Complete OTA rollout' or 'Roll back', then 'Retry ship' for vX.Y.Z."` (the caller fills in the version). Otherwise `ota` with rollout `critical ? 100 : 20`.

- [ ] **Step 1: Write the failing tests**

```ts
test('isCritical: footer, any case and spacing', () => {
  assert.equal(isCritical(['fix: x\n\nCritical-Update: yes']), true);
  assert.equal(isCritical(['fix: x\n\ncritical-update:   Yes  ']), true);
  assert.equal(isCritical(['fix: x\n\nCritical-Update: no']), false);
  assert.equal(isCritical(['fix: mention Critical-Update: yes inline']), false);
  assert.equal(isCritical([]), false);
});
const u = (p: number | null, rt = 'h1'): UpdateGroup => ({ group: 'g', runtimeVersion: rt, rolloutPercentage: p, createdAt: '2026-11-30T00:00:00Z' });
test('planShip: new fingerprint builds', () => {
  assert.deepEqual(planShip({ hash: 'h1', hasNativeTag: false, critical: true, updates: [] }), { path: 'build' });
});
test('planShip: known fingerprint ships OTA at 20, critical at 100', () => {
  assert.deepEqual(planShip({ hash: 'h1', hasNativeTag: true, critical: false, updates: [u(null)] }), { path: 'ota', rollout: 20 });
  assert.deepEqual(planShip({ hash: 'h1', hasNativeTag: true, critical: true, updates: [] }), { path: 'ota', rollout: 100 });
});
test('planShip: partial rollout on this runtime blocks; other runtimes do not', () => {
  assert.equal(planShip({ hash: 'h1', hasNativeTag: true, critical: false, updates: [u(20)] }).path, 'blocked');
  assert.equal(planShip({ hash: 'h1', hasNativeTag: true, critical: false, updates: [u(20, 'h0')] }).path, 'ota');
});
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement** `ship-logic.ts`.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(release): decide between OTA and store build`

### Task 4: Release and ship workflows

**Files:**
- Create: `.releaserc.json`, `.github/workflows/release.yml`, `.github/workflows/ship.yml`, `scripts/release/ship.ts`
- Modify: `package.json` (devDeps `semantic-release@^25`, `@semantic-release/exec`, `conventional-changelog-conventionalcommits@^9`; remove `build:prod` and `update` scripts; `version` → `"0.0.0-semantically-released"`)

**Interfaces:**
- Consumes: `fingerprintHash` (Task 2), `isCritical`, `planShip`, `UpdateGroup` (Task 3).
- Produces: `scripts/release/ship.ts`, run as `node --experimental-strip-types scripts/release/ship.ts <tag>`. It writes `path`, `rollout`, `hash`, `critical` (`0|1`) and `version` to `$GITHUB_OUTPUT`, and exits 1 with the reason on `blocked`. Its steps:
  - derive the version from the tag;
  - collect the commit bodies from the previous `v*` tag to `<tag>` (`git describe --tags --abbrev=0 --match 'v*' <tag>^`);
  - compute the hash with `REACH_APP_VERSION` set;
  - check `git ls-remote --tags origin native/<hash>`;
  - read updates from `eas update:list --branch production --json --non-interactive`, mapped to `UpdateGroup` (check the JSON field names in eas-cli);
  - call `planShip`.

- [ ] **Step 1: `.releaserc.json`.** Copy mcloud's (branches `main`, `tagFormat` `v${version}`, `conventionalcommits` preset for analyzer and notes, `@semantic-release/github` with `successComment: false, releasedLabels: false`). Add `["@semantic-release/exec", { "publishCmd": "echo \"tag=v${nextRelease.version}\" >> \"$GITHUB_OUTPUT\"" }]` before `github`.
- [ ] **Step 2: `release.yml`:**
  - On `push` to `main` and `pull_request`. `concurrency: { group: release-${{ github.ref }}, cancel-in-progress: ${{ github.event_name == 'pull_request' }} }`.
  - Job `check`: Node 24, `npm ci`, lint, tsc, test.
  - Job `release`: push-to-main only, `needs: check`, `fetch-depth: 0`, permissions `contents: write, issues: write, pull-requests: write`, runs `npx semantic-release`, output `tag` from its step.
  - Job `ship`: `needs: release`, `if: needs.release.outputs.tag != ''`, `uses: ./.github/workflows/ship.yml`, `with: { tag }`, `secrets: inherit`.
- [ ] **Step 3: `ship.yml`.** Triggered by `workflow_call` (input `tag`) and `workflow_dispatch` (input `tag`, so the Actions tab shows it as "Retry ship"). One job, `timeout-minutes: 45`, permissions `contents: write`, steps in order:
  1. checkout `ref: ${{ inputs.tag }}`, `fetch-depth: 0`;
  2. Node 24;
  3. `npm ci`;
  4. `expo/expo-github-action@v8` with `eas-version: latest`, `token: ${{ secrets.EXPO_TOKEN }}`;
  5. `id: plan`, run `ship.ts`;
  6. **OTA**, `if: steps.plan.outputs.path == 'ota'`: `REACH_APP_VERSION=… REACH_CRITICAL_UPDATE=… eas update --branch production --environment production --message "v<version>" --rollout-percentage <rollout> --non-interactive`;
  7. **Build**, `if: path == 'build'`: JDK 17 Temurin, `android-actions/setup-android@v3`, Gradle memory settings taken from mcloud-mobile's `android-build.yml` where applicable, then `REACH_APP_VERSION=… eas build --local --platform android --profile production --non-interactive --output reach.aab`;
  8. **Upload**, `if: path == 'build'`: `r0adkll/upload-google-play@v1` with `serviceAccountJsonPlainText: ${{ secrets.PLAY_SERVICE_ACCOUNT_JSON }}`, `packageName: app.spiritb.reach`, `releaseFiles: reach.aab`, `track: internal`, `status: completed`;
  9. **Record**, `if: path == 'build'` (after the upload, so it only runs if the upload succeeded): `git tag native/<hash> && git push origin native/<hash>`.
- [ ] **Step 4: Verify locally:**
  - `npx semantic-release --dry-run --no-ci --branches $(git branch --show-current)` reports the next version without publishing (it may need `GITHUB_TOKEN=$(gh auth token)`);
  - `npx actionlint` (or `docker run rhysd/actionlint`) shows no errors;
  - `npm test`, lint and tsc pass.
- [ ] **Step 5: Commit** `ci(release): version with semantic-release and ship OTA or store build on push`

### Task 5: Complete and roll back OTA rollouts

**Files:**
- Create: `scripts/release/rollout-logic.ts`, `scripts/release/rollout-logic.test.ts`, `scripts/release/rollout.ts`, `.github/workflows/ota-rollout.yml`

**Interfaces:**
- Consumes: `UpdateGroup` (Task 3).
- Produces:
  - `planComplete(updates: UpdateGroup[]): { group: string } | null`. The newest group (by `createdAt`) with `0 < rolloutPercentage < 100`, or `null`.
  - `planRollback(updates: UpdateGroup[]): { kind: 'revert'; group: string } | { kind: 'republish'; group: string } | { kind: 'embedded'; runtimeVersion: string } | null`. It looks at the newest group's runtime only. A partial newest group gives `revert`. Otherwise it gives `republish` of the next-newest group on the same runtime, or `embedded` if there is none. An empty list gives `null`.

- [ ] **Step 1: Write the failing tests**

```ts
const g = (group: string, p: number | null, at: string, rt = 'h1'): UpdateGroup => ({ group, runtimeVersion: rt, rolloutPercentage: p, createdAt: at });
test('planComplete picks the newest partial group', () => {
  assert.deepEqual(planComplete([g('a', null, '1'), g('b', 20, '2')]), { group: 'b' });
  assert.equal(planComplete([g('a', null, '1')]), null);
});
test('planRollback: partial newest reverts', () => {
  assert.deepEqual(planRollback([g('a', null, '1'), g('b', 20, '2')]), { kind: 'revert', group: 'b' });
});
test('planRollback: full newest republishes previous on same runtime', () => {
  assert.deepEqual(planRollback([g('a', null, '1'), g('x', null, '2', 'h0'), g('b', null, '3')]), { kind: 'republish', group: 'a' });
});
test('planRollback: only update on runtime goes to embedded', () => {
  assert.deepEqual(planRollback([g('x', null, '1', 'h0'), g('b', null, '2')]), { kind: 'embedded', runtimeVersion: 'h1' });
  assert.equal(planRollback([]), null);
});
```

(`createdAt` compares as an ISO string; the short strings above sort the same way.)

- [ ] **Step 2: Run** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement** `rollout-logic.ts`. `rollout.ts <complete|rollback>` reads `eas update:list` as in Task 4 and runs the matching eas command, with flags checked against `--help`:
  - complete: `update:edit <group> --rollout-percentage 100`;
  - revert: `update:revert-update-rollout --group <group>`;
  - republish: `update:republish --group <group> --destination-branch production`;
  - embedded: `update:roll-back-to-embedded --branch production --runtime-version <rt>`.

  It prints what it did. On `null` it prints "Nothing to do" and exits 0.
- [ ] **Step 4: `ota-rollout.yml`.** `workflow_dispatch`, input `action` (choice: `Complete OTA rollout`, `Roll back`). It runs `rollout.ts complete|rollback` after Node, `npm ci` and the Expo action.
- [ ] **Step 5: Run** `npm test`, lint and tsc. Expected: PASS.
- [ ] **Step 6: Commit** `ci(release): manual complete and roll back for OTA rollouts`

### Task 6: Docs

**Files:**
- Modify: `AGENTS.md` (replace the "Building with EAS" section's release guidance)

- [ ] **Step 1: Write the section "Releasing".** Cover:
  - a push to `main` releases from commit types (`feat` minor, `fix`/`perf` patch, `!`/`BREAKING CHANGE` major, others nothing);
  - the native fingerprint decides OTA vs store build;
  - OTA starts at 20%; complete or roll back from Actions → "OTA rollout";
  - the `Critical-Update: yes` footer goes to 100% and shows the restart modal;
  - a failed ship gets re-run from Actions → "Ship" with the tag;
  - **the promotion gap**: after a native build lands on internal, code-only releases reach only internal testers until the build is promoted in Play Console, so promote soon after testing;
  - don't run `eas build`/`eas update` by hand for production; `build:dev` is fine.
- [ ] **Step 2: Commit** `docs: how Reach releases ship`

### Task 7: Turn it on (with the owner)

These steps touch GitHub, Expo and Play. **Confirm each with the owner before doing it.**

- [ ] **Step 1:** Owner adds the repo secrets: `EXPO_TOKEN` (expo.dev → Access tokens) and `PLAY_SERVICE_ACCOUNT_JSON` (the same key uploaded to EAS). Verify with `gh secret list -R Spiritbulb/reach`, which shows both names.
- [ ] **Step 2:** `git tag v1.0.1 317ce0b && git push origin v1.0.1`.
- [ ] **Step 3:** Push the branch and open a PR. Expected: only `check` runs, and it passes.
- [ ] **Step 4:** Merge. Expected:
  - `release` tags the next version;
  - `ship` takes the **build** path (new fingerprint), uploads the AAB to internal (versionCode 14) and pushes `native/<hash>`.
  - Check with `gh release list -R Spiritbulb/reach`, `git ls-remote --tags origin 'native/*'`, and the internal track in Play Console.
- [ ] **Step 5:** Push a docs-only commit. Expected: `release` reports no release, and `ship` is skipped.
