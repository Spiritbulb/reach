# Reach UX and Spiritbulb sign-in Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sellers sign in to Reach with Spiritbulb (spiritb.uk email code), get a four-tab seller side (Orders, Products, Store, Account), area dropdowns, and a System/Dark/Light theme, shipped in one EAS build.

**Architecture:** spiritb.uk gets an app-mode login that never touches its browser session and hands fresh WorkOS tokens to MCloud as a 60s single-use ticket bound to a PKCE challenge; Reach redeems it with the verifier. MCloud gains a Reach-only profile table, app-labelled push tokens and a promotions opt-out. Reach's seller screens move under an Expo Router tab group; all colours come from a `useColors()` hook fed by a ThemeProvider.

**Tech Stack:** Expo SDK 57 / Expo Router / React Native (Reach); Next 16 route handlers, Supabase, `node:test` (MCloud `apps/web`, `packages/merchant`); Next + Vitest (spiritbulb).

**Spec:** `docs/superpowers/specs/2026-11-29-reach-ux-and-spiritbulb-signin-design.md` (in `~/reach`). Read it with this plan.

## Global Constraints

- One EAS production build, at the very end (Task 15). No intermediate builds.
- Expo: patch updates within SDK 57 only (`npx expo install --fix`). Do not move to SDK 58.
- Server changes are additive: Reach versionCode 11 (Google sign-in, no `app` on push tokens) must keep working. Keep `/api/mobile/auth/google/start|callback|redeem`.
- MCloud: every `app/api/**/route.ts` starts with `// @route-kind: <kind>`; schema changes start as a file in `~/mcloud/migrations/` (`YYYYMMDD_name.sql`), applied with the Supabase MCP `apply_migration` using that exact SQL; pure logic in `*-logic.ts` with a sibling `*.test.ts` (`node:assert`, run by `scripts/run-tests.mjs`). MCloud work on `main`, then merge `main` into `staging`.
- MCloud CI: `NODE_ENV=production npx turbo run typecheck lint test --concurrency=1`, never alongside a dev server. Delete `apps/*/.next/types` first if typecheck trips on stale generated types.
- spiritbulb work on `main`; `npx vitest run` and `NODE_ENV=production npx next build` pass.
- Reach: `npx tsc --noEmit` shows only the 2 pre-existing CSS-module errors; `npx expo lint` stays at 29 problems or fewer; offline behaviour (saved responses, outbox, offline pill, `useDataChanged`) keeps working on moved screens; no new haptics.
- Commits: `type(scope): summary`, no Co-Authored-By or "Generated with" lines. Never print secret values.
- Copy is plain and short, matching existing Reach strings.
- Lotus colours: core `#bd8e2d`, nuru `#14b8a6`, reach `#f5b700`, mcloud `#38b6ff`, tufike `#ff5d52`; inner path opacity 0.42; viewBox `-10 255 1520 990`.
- PKCE: verifier = 32 random bytes base64url (43 chars); challenge = base64url(SHA-256(verifier)), exactly 43 chars of `[A-Za-z0-9_-]`.
- Ticket callback: `reach://auth-callback?ticket=<id>` or `reach://auth-callback?error=<code>` with codes `bad_request`, `handoff_failed`, `google_failed`.

## Review Focus

1. **A ticket redeemed with the wrong verifier** must be consumed anyway (no retry with a guessed verifier) and return the same 400 as expired. Test in Task 2 (`verifierMatches`) and Task 3 (route consumes before comparing).
2. **A challenge-bound ticket presented to the old `/google/redeem`** must be refused, or PKCE is pointless. Test in Task 2.
3. **App-mode login while already signed in on spiritb.uk**: the login page must not short-circuit to `next`, and the existing `sb_session` cookie must be left untouched. Test in Task 4 (verify-code app mode sets no cookie; login page app mode renders the form).
4. **Old Reach builds registering push tokens without `app`** keep receiving order pushes, and never receive Reach promotions only if labelled. Test in Task 7 (`selectRecipients` with null-app tokens).
5. **Theme set to System while the phone flips dark/light** redraws in place without losing the current screen. Covered by the hook design in Task 13; checked by hand in Task 15's device checklist.

---

## Phase 0: Expo packages

### Task 1: Expo SDK 57 patch updates

**Files:** Modify: `~/reach/package.json`, `~/reach/package-lock.json`

- [ ] **Step 1:** In `~/reach`, run `npx expo install --fix`. Expected: the 13 packages from `npx expo install --check` move to their expected `~57.0.x` versions.
- [ ] **Step 2:** Run `npx expo install --check`. Expected: "Dependencies are up to date".
- [ ] **Step 3:** Run `npx tsc --noEmit` (expect only the 2 CSS-module errors) and `npx expo lint` (≤29 problems).
- [ ] **Step 4:** Commit: `chore(deps): expo SDK 57 patch updates`.

---

## Phase 1: Spiritbulb sign-in

### Task 2: MCloud: PKCE-bound handoff tickets

**Files:**
- Create: `~/mcloud/migrations/20261129_handoff_code_challenge.sql` (`alter table public.auth_handoff_tickets add column if not exists code_challenge text;`)
- Create: `~/mcloud/apps/web/app/api/_handoff/pkce-logic.ts`, `pkce-logic.test.ts`
- Modify: `~/mcloud/apps/web/app/api/_handoff/tickets.ts`
- Modify: `~/mcloud/apps/web/app/api/mobile/auth/google/redeem/route.ts`
- Modify: `~/mcloud/packages/db/src/database.types.ts` (regenerate: `npm run sb-typegen -w @mcloud/web`)

**Interfaces:**
- Produces: `isValidChallenge(c: unknown): c is string`; `challengeFromVerifier(verifier: string): string`; `verifierMatches(verifier: unknown, challenge: string): boolean` (constant-time compare, false for non-string or wrong length).
- Produces: `mintTicket(tokens, redirectTo, opts?: { codeChallenge?: string }): Promise<string>`; `redeemTicket(id) → Promise<{ tokens; redirectTo; codeChallenge: string | null } | null>`.

`pkce-logic.ts` imports only `node:crypto` (same reason as `ticket-id.ts`).

- [ ] **Step 1: Write failing tests** in `pkce-logic.test.ts`:

```ts
// RFC 7636 appendix B vector
assert.equal(challengeFromVerifier('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'), 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')
assert.equal(isValidChallenge('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'), true)
assert.equal(isValidChallenge('short'), false)
assert.equal(isValidChallenge('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw+cM'), false) // '+' not base64url
assert.equal(isValidChallenge(null), false)
assert.equal(verifierMatches('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk', 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'), true)
assert.equal(verifierMatches('wrong-verifier-wrong-verifier-wrong-verifie', 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'), false)
assert.equal(verifierMatches(undefined, 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'), false)
```

- [ ] **Step 2:** From `~/mcloud/apps/web`: `node --import ../../scripts/ts-resolve.mjs app/api/_handoff/pkce-logic.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3:** Implement `pkce-logic.ts` (`createHash('sha256')…digest('base64url')`, `timingSafeEqual` on equal-length buffers).
- [ ] **Step 4:** Re-run the test. Expected: PASS.
- [ ] **Step 5:** Apply the migration file's SQL with Supabase MCP `apply_migration` (project `qmezqxlplerfomggocfa`, name `handoff_code_challenge`), then regenerate types.
- [ ] **Step 6:** `mintTicket` stores `code_challenge: opts?.codeChallenge ?? null`; `redeemTicket` selects and returns it as `codeChallenge`.
- [ ] **Step 7:** `google/redeem`: if `result.codeChallenge` is non-null, `return fail(400, 'That link has expired. Please try again.')` (the ticket is already consumed by `redeemTicket`).
- [ ] **Step 8:** `npm test -w @mcloud/web` and `npx turbo run typecheck --filter=@mcloud/web`. Expected: pass.
- [ ] **Step 9:** Commit: `feat(auth): handoff tickets can carry a PKCE challenge`.

### Task 3: MCloud: Reach handoff mint and redeem routes

**Files:**
- Modify: `~/mcloud/apps/web/app/api/partner/auth/handoff/route.ts`
- Create: `~/mcloud/apps/web/app/api/mobile/auth/handoff/redeem/route.ts`
- Modify: `~/mcloud/apps/web/app/api/_auth-ratelimit.ts` (add `allowHandoffRedeem(ip: string): boolean`, same window style as `allowMagicVerify`)
- Modify: `~/mcloud/docs/api.md`, `~/mcloud/docs/reach.md`, `~/mcloud/docs/CLEANUP.md` (new item: remove `/api/mobile/auth/google/*` once no Reach build below the Spiritbulb-sign-in versionCode is active)

**Interfaces:**
- Consumes: Task 2's `isValidChallenge`, `verifierMatches`, `mintTicket(…, { codeChallenge })`, `redeemTicket`.
- Produces: `POST /api/partner/auth/handoff` with body `{ accessToken, refreshToken, client: 'reach', codeChallenge }` → `200 { ticket }`; without `client` it behaves exactly as today (`{ url }`). `client: 'reach'` with an invalid challenge → `400 { error: 'Invalid code challenge' }`.
- Produces: `POST /api/mobile/auth/handoff/redeem` (`// @route-kind: public — mobile login/token exchange: redeems a PKCE-bound ticket for the bearer token pair`), body `{ ticket, verifier }` → `200 { accessToken, refreshToken }` with `Cache-Control: no-store`; any failure (missing fields, unknown/expired/used ticket, no challenge on ticket, verifier mismatch) → `400 { error: 'That link has expired. Please try again.' }`; rate-limited → 429.

- [ ] **Step 1:** Partner route: after the session check and `allowHandoffMint`, branch on `body.client === 'reach'`: validate `codeChallenge` with `isValidChallenge`, mint with it, return `{ ticket: id }`. Unknown `client` values → 400.
- [ ] **Step 2:** Redeem route: rate-limit by IP first, then `redeemTicket(ticket)` (consumes), then require `codeChallenge` non-null and `verifierMatches(verifier, codeChallenge)`.
- [ ] **Step 3:** Run `npm test -w @mcloud/web` (includes `scripts/route-kinds.mjs`). Expected: pass, including route-kind check for the new file.
- [ ] **Step 4:** Docs: `api.md` lists both changes; `reach.md` describes the flow diagram from the spec; `CLEANUP.md` item added.
- [ ] **Step 5:** Commit: `feat(auth): Reach sign-in through spiritb.uk with PKCE-bound tickets`.

### Task 4: spiritb.uk: app-mode login and `/go/reach`

**Files:**
- Create: `~/spiritbulb/lib/auth/reach-handoff.ts`, `reach-handoff.test.ts`
- Modify: `~/spiritbulb/lib/auth/mcloud-client.ts`, `mcloud-client.test.ts`
- Create: `~/spiritbulb/app/go/reach/route.ts`, `route.test.ts`
- Modify: `~/spiritbulb/app/api/auth/verify-code/route.ts`, `route.test.ts`
- Modify: `~/spiritbulb/app/api/auth/google/start/route.ts`, `~/spiritbulb/app/api/auth/google/callback/route.ts`
- Modify: `~/spiritbulb/app/(auth)/login/page.tsx`, `login-client.tsx`

**Interfaces:**
- Produces (`reach-handoff.ts`, pure): `REACH_CALLBACK = 'reach://auth-callback'`; `isValidChallenge(c: unknown): c is string` (same rule as MCloud); `reachCallbackUrl(r: { ticket: string } | { error: 'bad_request' | 'handoff_failed' | 'google_failed' }): string`; `readAppMode(params: URLSearchParams): { app: 'reach'; challenge: string } | null` (requires `app=reach` and a valid `challenge`).
- Produces (`mcloud-client.ts`): `requestReachTicket(tokens: { accessToken: string; refreshToken: string }, codeChallenge: string): Promise<{ ok: true; ticket: string } | { ok: false; error: string }>`, posting `{ ...tokens, client: 'reach', codeChallenge }` to `${base('production')}/auth/handoff` with the same headers, `redirect: 'error'` and logging rules as `requestHandoff`.
- Produces: `GET /go/reach?challenge=<c>` → invalid challenge: 302 `reachCallbackUrl({ error: 'bad_request' })`; valid: 302 `/login?app=reach&challenge=<c>`. It never reads `sb_session`.
- Produces: `POST /api/auth/verify-code` accepts optional `{ app: 'reach', challenge }`. In app mode, on a good code: call `requestReachTicket`, **write no cookie**, respond `200 { redirect: reachCallbackUrl(...) }` (ticket, or `handoff_failed` on refusal). An invalid challenge → 400. Non-app behaviour unchanged.
- Produces: Google start accepts `app=reach&challenge=<c>` and stores them in a `g_oauth_app` httpOnly cookie (`reach:<challenge>`, 600s) next to the state cookie; callback, when that cookie is present, mints via `requestReachTicket`, writes no session cookie, and 302s to `reachCallbackUrl` (ticket, `google_failed` on OAuth/exchange failure, `handoff_failed` on refusal). Clear `g_oauth_app` in every path.
- Produces: login page in app mode (`readAppMode(searchParams)` non-null) skips the "already signed in → redirect" branch and renders `LoginClient` with `appMode` prop; `LoginClient` sends `app`/`challenge` with verify-code and the Google start link, and on success `window.location.assign(data.redirect)`.

- [ ] **Step 1: Write failing tests** (`reach-handoff.test.ts`): `reachCallbackUrl({ ticket: 'abc' })` → `'reach://auth-callback?ticket=abc'`; `reachCallbackUrl({ error: 'handoff_failed' })` → `'reach://auth-callback?error=handoff_failed'`; `readAppMode(new URLSearchParams('app=reach&challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'))` → `{ app: 'reach', challenge: 'E9Me…-cM' }`; `readAppMode(new URLSearchParams('app=reach&challenge=bad'))` → `null`; `readAppMode(new URLSearchParams('challenge=E9Me…-cM'))` → `null`.
- [ ] **Step 2:** `npx vitest run lib/auth/reach-handoff.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `reach-handoff.ts`. Re-run: PASS.
- [ ] **Step 4: Failing tests** in `mcloud-client.test.ts` for `requestReachTicket` (mock `fetch` like the existing `requestHandoff` tests): 200 `{ ticket: 't1' }` → `{ ok: true, ticket: 't1' }`, and body sent contains `client: 'reach'` and the challenge; 400 → `{ ok: false }`; 200 without `ticket` → `{ ok: false }`. Run: FAIL. Implement. Run: PASS.
- [ ] **Step 5: Failing tests** in `app/go/reach/route.test.ts`: missing challenge → 302 to `reach://auth-callback?error=bad_request`; valid challenge → 302 to `/login?app=reach&challenge=…`; with an `sb_session` cookie set, still 302 to `/login?app=reach…` (never mints from the browser session). Run: FAIL. Implement route. Run: PASS.
- [ ] **Step 6: Failing tests** in `verify-code/route.test.ts` (mock `verifyCode` and `requestReachTicket`): app mode + good code → 200 `{ redirect: 'reach://auth-callback?ticket=t1' }` and **no `set-cookie` header**; app mode + MCloud refusal → 200 `{ redirect: 'reach://auth-callback?error=handoff_failed' }`; app mode + bad challenge → 400; non-app path unchanged (existing tests still pass). Run: FAIL. Implement. Run: PASS.
- [ ] **Step 7:** Implement Google start/callback app mode and the login page/client app mode as specified in Interfaces. The Google button in app mode links to `/api/auth/google/start?app=reach&challenge=<c>`.
- [ ] **Step 8:** `npx vitest run` and `NODE_ENV=production npx next build`. Expected: all pass.
- [ ] **Step 9:** Commit: `feat(auth): app-mode sign-in for Reach that hands a PKCE-bound ticket to the app`. Push `main` (deploys spiritb.uk) only after Task 3 is deployed on MCloud `main`.

### Task 5: Reach: Sign in with Spiritbulb

**Files:**
- Modify: `~/reach/package.json` (add `"test": "node --test --experimental-strip-types src/**/*.test.ts"`; add `expo-crypto` via `npx expo install expo-crypto` if not present)
- Modify: `~/reach/tsconfig.json` (add `"allowImportingTsExtensions": true`: Node's type stripping needs `./pkce.ts`-style imports in tests. Tested modules stay free of `@/` runtime imports; `import type` from `@/…` is fine because it is erased.)
- Create: `~/reach/src/lib/pkce.ts`, `src/lib/pkce.test.ts`
- Create: `~/reach/src/ui/Lotus.tsx`, `~/reach/src/ui/lotus-paths.json` (copy `components/lotus-paths.json` from spiritbulb branch `site-rebuild`: `git -C ~/spiritbulb show site-rebuild:components/lotus-paths.json`)
- Modify: `~/reach/src/lib/auth.ts`, `~/reach/src/app/index.tsx`, `~/reach/src/app/auth-callback.tsx`

**Interfaces:**
- Produces (`pkce.ts`, pure, no imports): `toBase64Url(b64: string): string`; `parseAuthCallback(url: string): { ticket: string } | { error: string } | null`.
- Produces (`auth.ts`): `signInWithSpiritbulb(): Promise<Session | null>` (null when cancelled). Verifier: `toBase64Url(base64 of Crypto.getRandomBytes(32))`; challenge: `toBase64Url(await Crypto.digestStringAsync(SHA256, verifier, { encoding: BASE64 }))`. Opens `https://spiritb.uk/go/reach?challenge=<c>` with `WebBrowser.openAuthSessionAsync(url, 'reach://auth-callback', { preferEphemeralSession: true })`; redeems at `${MCLOUD_ORIGIN}/api/mobile/auth/handoff/redeem` with `{ ticket, verifier }`; then `saveSession`.
- Produces: `<Lotus size={number} />` rendering five petals (outer path full opacity, inner 0.42) with `react-native-svg`, colours from Global Constraints.
- Errors: `bad_request`/`handoff_failed` → throw `Error("Couldn't finish signing in. Try again.")`; `google_failed` → `Error("Google sign-in didn't finish. Try again.")`; redeem 400 → `Error('That link has expired. Please try again.')`.

- [ ] **Step 1: Write failing tests** (`pkce.test.ts`, `node:test` + `node:assert/strict`): `toBase64Url('ab+/cd==')` → `'ab-_cd'`; `parseAuthCallback('reach://auth-callback?ticket=t1')` → `{ ticket: 't1' }`; `parseAuthCallback('reach://auth-callback?error=handoff_failed')` → `{ error: 'handoff_failed' }`; `parseAuthCallback('reach://auth-callback')` → `null`; `parseAuthCallback('https://evil.example/?ticket=t1')` → `null` (must start with `reach://auth-callback`).
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement `pkce.ts` with `URL`/string parsing only. `npm test`: PASS.
- [ ] **Step 4:** Implement `signInWithSpiritbulb` and remove `signInWithGoogle` and its now-unused helpers from `auth.ts` (keep `handleAuthCallbackUrl` only if `auth-callback.tsx` still needs it; otherwise make `auth-callback.tsx` just `router.replace('/')`).
- [ ] **Step 5:** `index.tsx`: keep **Start shopping**; replace the Google button and "Sellers sign in with Google." with a primary **Sign in with Spiritbulb** button showing `<Lotus size={22} />`. Cancel (null) shows nothing; thrown errors show an `Alert` with the message. Keep special access unchanged.
- [ ] **Step 6:** `npx tsc --noEmit`, `npx expo lint`, `npm test`. Expected: baselines held, tests pass.
- [ ] **Step 7:** Smoke on a dev client against production (Tasks 3–4 deployed): sign in with email code, then sign out and sign in as a different email; confirm Reach goes to the right role screen each time and spiritb.uk in Chrome is still signed in as before.
- [ ] **Step 8:** Commit: `feat(auth): sign in with Spiritbulb`.

---

## Phase 2: Tabs, Account, areas, icon

### Task 6: MCloud: Reach profile, app-labelled push tokens, avatar upload

**Files:**
- Create: `~/mcloud/migrations/20261129_reach_profiles_push_app.sql`:
  ```sql
  create table if not exists public.reach_profiles (
    user_id text primary key,
    name text,
    avatar_url text,
    marketing_push_opt_out boolean not null default false,
    updated_at timestamptz not null default now()
  );
  alter table public.reach_profiles enable row level security;
  alter table public.device_push_tokens add column if not exists app text;
  ```
  (A separate table, not `reach_users`: `reach_users.role` is NOT NULL and drives `/api/mobile/me` role resolution, so creating rows there for admins would change their reported role. Deliberate deviation from the spec's "on reach_users".)
- Create: `~/mcloud/apps/web/lib/reach/profile-logic.ts`, `profile-logic.test.ts`
- Create: `~/mcloud/apps/web/app/api/mobile/reach/me/profile/route.ts` (`// @route-kind: mobile`, GET + PATCH)
- Create: `~/mcloud/apps/web/app/api/mobile/reach/me/avatar/route.ts` (`// @route-kind: mobile`, POST multipart `file`)
- Modify: `~/mcloud/apps/web/app/api/mobile/push-token/route.ts`
- Modify: `database.types.ts` (regenerate); `~/mcloud/docs/reach.md`, `docs/api.md`

**Interfaces:**
- Produces: `validateReachProfile(body: unknown): { ok: true; name?: string | null; avatarUrl?: string | null; marketingOptOut?: boolean } | { ok: false; error: string }`. Name trimmed, 1–60 chars, empty string → null; `avatarUrl` must start with the project's public `avatars` bucket URL prefix passed in as a second arg `avatarPrefix: string`; `marketingOptOut` boolean.
- Produces: `GET /api/mobile/reach/me/profile` → `{ profile: { name: string | null; avatarUrl: string | null; email: string; marketingOptOut: boolean } }` (name/avatar fall back to `auth.user` WorkOS values when the row's fields are null; no row → defaults). `PATCH` with the validated fields upserts `reach_profiles` and returns the same shape.
- Produces: `POST /api/mobile/reach/me/avatar` → `{ avatarUrl }`; bucket `avatars`, key `reach/<userId>/avatar-<Date.now()>.<ext>`, JPEG/PNG/WebP only, ≤5 MB (same limits as `app/api/account/avatar`); it also writes `reach_profiles.avatar_url`.
- Produces: `POST /api/mobile/push-token` accepts optional `app` (`'reach'` only; anything else stored as null) and upserts it.

- [ ] **Step 1: Failing tests** (`profile-logic.test.ts`): `{ name: '  Wanjiku  ' }` → ok, name `'Wanjiku'`; `{ name: '' }` → ok, name `null`; `{ name: 'x'.repeat(61) }` → not ok; `{ marketingOptOut: 'yes' }` → not ok; `{ avatarUrl: 'https://evil.example/a.png' }` with prefix `https://qmezqxlplerfomggocfa.supabase.co/storage/v1/object/public/avatars/` → not ok; a URL under that prefix → ok; `null` body → not ok.
- [ ] **Step 2:** Run the test file. Expected: FAIL. Implement. Expected: PASS.
- [ ] **Step 3:** Apply the migration via MCP (`reach_profiles_push_app`), regenerate types.
- [ ] **Step 4:** Implement the three route changes. Remove the `as any` cast in `push-token` now that the table is typed.
- [ ] **Step 5:** `npm test -w @mcloud/web`, typecheck. Expected: pass (route-kinds included).
- [ ] **Step 6:** Commit: `feat(reach): Reach-only profile, avatar upload and app-labelled push tokens`.

### Task 7: MCloud: promotions honour the Reach opt-out

**Files:**
- Modify: `~/mcloud/packages/merchant/src/push-logic.ts`, `push-logic.test.ts`
- Modify: `~/mcloud/packages/merchant/src/send-push.ts`

**Interfaces:**
- Produces: `selectRecipients(rows: { user_id: string; expo_push_token: string; app: string | null }[], opts: { app?: 'reach'; optedOut: Set<string> }): string[]` — deduped tokens. With no `opts.app`: every token (today's behaviour). With `app: 'reach'`: only tokens whose `app === 'reach'` and whose user is not in `optedOut`.
- Produces: `sendPushToUsers(userIds, payload & { app?: 'reach' })`. When `payload.channelId === 'promotions' && payload.app === 'reach'`, it loads `reach_profiles` opt-outs for those users and calls `selectRecipients` with them; otherwise `optedOut` is empty and `app` is unset (order/payout pushes unchanged).

- [ ] **Step 1: Failing tests** in `push-logic.test.ts`:
  - rows `[{u1,A,'reach'},{u1,B,null},{u2,C,'reach'},{u3,A,'reach'}]`, no app → `['A','B','C']`;
  - same rows, `app: 'reach'`, optedOut `{u2}` → `['A']` (B excluded: unlabelled; C excluded: opted out);
  - empty rows → `[]`.
- [ ] **Step 2:** `npm test -w @mcloud/merchant`. Expected: FAIL. Implement. Expected: PASS.
- [ ] **Step 3:** Wire `send-push.ts` (select `app` with the token; query `reach_profiles` only in the promotions+reach case).
- [ ] **Step 4:** Full MCloud CI command from Global Constraints. Expected: pass.
- [ ] **Step 5:** Commit: `feat(push): Reach promotions skip opted-out users and other apps`. Push MCloud `main`, merge `main` into `staging`, push.

### Task 8: Reach: profile client and push app label

**Files:** Modify: `~/reach/src/lib/reach.ts`, `~/reach/src/lib/push.ts`, `~/reach/src/lib/upload.ts`

**Interfaces:**
- Consumes: Task 6 routes.
- Produces (`ReachAPI`): `getProfile(): Promise<ReachProfile>`; `updateProfile(p: Partial<{ name: string | null; marketingOptOut: boolean }>): Promise<ReachProfile>`; `ReachProfile = { name: string | null; avatarUrl: string | null; email: string; marketingOptOut: boolean }`. Both via `api()` (GET cached by the offline layer; PATCH throws `OfflineError` offline).
- Produces (`upload.ts`): `uploadProfilePhoto({ localUri, mimeType }): Promise<string>` posting multipart to `/api/mobile/reach/me/avatar`.
- `registerForPush` sends `{ token, platform, app: 'reach' }`.

- [ ] **Step 1:** Implement the three changes following the existing `uploadStoreLogo` and `getVendorStore` patterns.
- [ ] **Step 2:** `npx tsc --noEmit`, `npx expo lint`. Expected: baselines.
- [ ] **Step 3:** Commit: `feat(reach): profile API and app-labelled push token`.

### Task 9: Reach: area dropdown and searchable shopper area page

**Files:**
- Create: `~/reach/src/lib/area-groups.ts`, `src/lib/area-groups.test.ts`
- Modify: `~/reach/src/ui/AreaPicker.tsx` (rewrite), `~/reach/src/app/buy/area.tsx`

**Interfaces:**
- Produces (`area-groups.ts`, pure, type-only import of `Area` allowed): `groupAreas(areas: AreaLike[], query: string, exclude?: string | null): { town: AreaLike; children: AreaLike[] }[]` where `AreaLike = { id: string; name: string; parent_id: string | null }`. Towns in input order; a town is kept if its name or any child name matches `query` (case-insensitive, trimmed); when only children match, only matching children are listed; `exclude` removes that id wherever it appears (a town that is excluded still shows its children).
- Produces: `AreaPicker` with unchanged props `{ areas, selected, onChange, multiple?, exclude?, title?, footer? }`. Renders a field (single: chosen label or "Choose an area"; multiple: chips with ✕, or "Add areas"). Tapping opens `FormSheet` (existing, `src/ui/FormSheet.tsx`) containing a search `Field` and `groupAreas` output as `Section`s ("All of <town>" row first, then children), checkmark on selected. Single: picking closes the sheet. Multiple: rows toggle; a **Done** button closes.

- [ ] **Step 1: Failing tests** (`area-groups.test.ts`) with areas Nairobi(n), Kilimani(k, parent n), Lavington(l, parent n), Nakuru(m):
  - `groupAreas(all, '')` → `[{n,[k,l]},{m,[]}]`;
  - `groupAreas(all, 'kili')` → `[{n,[k]}]`;
  - `groupAreas(all, 'naku')` → `[{m,[]}]`;
  - `groupAreas(all, '', 'k')` → `[{n,[l]},{m,[]}]`.
- [ ] **Step 2:** `npm test`. Expected: FAIL. Implement. Expected: PASS.
- [ ] **Step 3:** Rewrite `AreaPicker`; callers (`deliver/store.tsx`, `sell/start.tsx`) need no prop changes. Keep the 12-area limit message in `store.tsx`.
- [ ] **Step 4:** `buy/area.tsx`: add a search `Field` under "Use my location"; use `groupAreas`; each town `Section` collapses/expands on header tap (expanded by default when searching or when it holds the selected area).
- [ ] **Step 5:** tsc, lint, `npm test`. Commit: `feat(areas): dropdown area picker and searchable area list`.

### Task 10: Reach: seller tabs

**Files:**
- Create: `~/reach/src/app/deliver/(tabs)/_layout.tsx`, `(tabs)/orders.tsx`, `(tabs)/products.tsx`, `(tabs)/store.tsx`, `(tabs)/account.tsx` (placeholder until Task 11: profile name + Sign out)
- Move: `src/app/deliver/dashboard.tsx` → content of `(tabs)/orders.tsx`; `src/app/deliver/products/index.tsx` → `(tabs)/products.tsx`; `src/app/deliver/store.tsx` → `src/app/deliver/delivery.tsx` (Delivery and payouts screen, URL `/deliver/delivery`)
- Create: `src/app/deliver/dashboard.tsx` as `export default () => <Redirect href="/deliver/orders" />` (old links, pushes from old builds)
- Create: `src/lib/useStoreRole.ts`
- Modify: `src/app/deliver/_layout.tsx`, `src/lib/role.ts`, `src/lib/push-route.ts`, `src/app/deliver/index.tsx`, `src/app/sell/start.tsx`, `src/app/role-picker.tsx`

**Interfaces:**
- Produces: `useStoreRole(): { owner: boolean; managed: ManagedStore[]; reload: () => Promise<void> }` (from `ReachAPI.vendorStores()`, cached offline like today).
- Produces: routes `/deliver/orders` (initial tab), `/deliver/products`, `/deliver/store`, `/deliver/account`, `/deliver/delivery`. All `/deliver/dashboard` references become `/deliver/orders`.
- Tab layout: `Tabs` from `expo-router`, icons (Ionicons) `receipt` / `cube` / `storefront` / `person-circle`, active tint `color.tint`; Orders tab `tabBarBadge` = to-deliver count (shared via a small module-level store or by lifting load into the layout; builder's call); Store tab `href: null` when `!owner`.
- Orders tab order (top to bottom): listing banner, push banner, "Live in" pill, **To deliver / Delivered** segmented, order cards, then the **Payouts** section. Header title = store name, no `AccountButton`.
- Store tab sections exactly: *Selling on Reach* (Listing → value from `approvalStatus`/`listed`, opens `/deliver/delivery`; Delivery areas → count of home + extra; M-Pesa for payouts → masked `07••• ••678`), *Your storefront* (Web orders, Branding, Visit storefront), *Team and numbers* (Staff keys, Analytics, Switch store when `managed.length > 1`).
- `deliver/_layout.tsx`: register `(tabs)` with `headerShown: false`; keep stack entries for detail screens; rename `store` entry to `delivery`.

- [ ] **Step 1:** Create the tab group and move screens; update every route string listed above (`grep -rn "deliver/dashboard\|deliver/store\b\|'/deliver/products'" src` returns only intended hits).
- [ ] **Step 2:** tsc, lint. Expected: baselines.
- [ ] **Step 3:** Dev-client check: owner sees four tabs; a key-joined staff session sees Orders/Products/Account; tapping an order push opens Orders; offline launch shows saved orders and the offline pill; marking delivered offline queues and shows "Waiting to sync".
- [ ] **Step 4:** Commit: `feat(seller): Orders, Products, Store and Account tabs`.

### Task 11: Reach: Account tab

**Files:**
- Modify: `~/reach/src/app/deliver/(tabs)/account.tsx`
- Create: `~/reach/src/app/deliver/profile.tsx` (Edit profile, stack screen, registered in `deliver/_layout.tsx`)
- Modify: `~/reach/src/ui/AccountButton.tsx` (export `confirmSignOut()` and `SUPPORT_URL` for reuse; button itself unchanged for buyer/admin)

**Interfaces:**
- Consumes: Task 8 `getProfile`, `updateProfile`, `uploadProfilePhoto`; `fetchMe()` for `isAdmin`.
- Layout and copy:
  - Profile row: avatar (photo or initial on `color.surfaceRaised`), name, email + " · Spiritbulb account", chevron → `/deliver/profile`.
  - Section **Notifications**: row "New orders and payouts", subtitle "Always on. Change sound or silence them in phone settings.", onPress `Linking.openSettings()`; row "News and offers" with a `Switch` bound to `!marketingOptOut`, optimistic, reverting with `Alert` on failure; offline shows the existing offline error.
  - Section **Preferences**: hidden until Task 14.
  - Rows: Contact support; Switch view (only `isAdmin`); Sign out (uses `confirmSignOut`).
- Edit profile screen: photo picker (reuse the image picker pattern from `deliver/branding.tsx`), name `Field`, Save; footer "Your email is your Spiritbulb account. Change it on spiritb.uk."

- [ ] **Step 1:** Implement both screens.
- [ ] **Step 2:** tsc, lint.
- [ ] **Step 3:** Dev-client check: change name and photo, relaunch, values persist; toggle News and offers off, then send a test push with `channelId: 'promotions'` through `sendPushToUsers(..., { app: 'reach' })` path (or curl to the token to confirm the channel) and confirm opted-out users are skipped server-side by checking the `[push]` log has no send for that user.
- [ ] **Step 4:** Commit: `feat(seller): Account tab with profile and notification settings`.

### Task 12: Notification icon outline

**Files:** Modify: `~/reach/assets/images/notification-icon.png`

- [ ] **Step 1:** Regenerate from `assets/images/android-icon-foreground.png` (crop `311,324,713,706`), same method as commit `c23a959`: white R, gold `#d6bd3e` bars knocked out around the R, 96×96 transparent; add a 2px `#1a1a1a` outline around the R's mask (dilate R mask by 2px at 96px, paint dark under the white R).
- [ ] **Step 2:** Preview composited on `#1e1e1e` and `#f0f0f0`, and as alpha-only white; the R must be readable on the light preview.
- [ ] **Step 3:** Commit: `fix(push): outline the notification R for light status bars`.

---

## Phase 3: Light theme

### Task 13: Palettes, ThemeProvider, useColors

**Files:**
- Modify: `~/reach/src/ui/tokens.ts` (export `dark`, `light` palettes with identical keys; keep `space`, `radius`, `font`, `HIT`, `kes`; remove the static `color` export at the end of Task 14)
- Create: `~/reach/src/ui/contrast.ts`, `src/ui/contrast.test.ts`
- Create: `~/reach/src/ui/theme.tsx`
- Modify: `~/reach/src/app/_layout.tsx` (wrap in `ThemeProvider`; navigation theme, `StatusBar` style, `SystemUI.setBackgroundColorAsync` follow the resolved scheme)

**Interfaces:**
- Produces: `type Palette = typeof dark`; `light` values: bg `#f2f2f7`, surface `#ffffff`, surfaceRaised `#e5e5ea`, label `#000000`, secondary `#6c6c70`, tertiary `#8e8e93`, separator `rgba(0,0,0,0.12)`, tint `#9a7f00` (adjust down until contrast ≥ 4.5 on `#ffffff`), onTint `#1a1500`, soft tints at 0.14 alpha of their base; danger `#d70015`, success `#248a3d`, warning `#c93400`.
- Produces: `contrastRatio(fg: string, bg: string): number` (WCAG relative luminance, `#rrggbb` only).
- Produces (`theme.tsx`): `type ThemePref = 'system' | 'dark' | 'light'`; `ThemeProvider`; `useColors(): Palette`; `useTheme(): { pref: ThemePref; scheme: 'dark' | 'light'; setPref(p: ThemePref): void }`. Pref persisted in `offlineStore` under key `pref:theme` (not `c:`-prefixed, so it survives `clearResponses`; it is lost on full sign-out `clearAll`, which is acceptable). Scheme resolves via `useColorScheme()` when pref is `system`.

- [ ] **Step 1: Failing tests** (`contrast.test.ts`): `contrastRatio('#000000', '#ffffff')` ≈ 21 (±0.01); `contrastRatio(light.tint, light.surface) >= 4.5`; `contrastRatio(light.secondary, light.bg) >= 4.5`; `contrastRatio(dark.secondary, dark.bg) >= 4.5`; `contrastRatio(light.label, light.surface) >= 7`.
- [ ] **Step 2:** `npm test`. Expected: FAIL. Implement `contrast.ts` and the palettes (tokens.ts must stay import-free of RN for the test, or put palettes in `src/ui/palettes.ts` re-exported by `tokens.ts`). Expected: PASS.
- [ ] **Step 3:** Implement `theme.tsx` and wire `_layout.tsx`.
- [ ] **Step 4:** tsc, lint, `npm test`. Commit: `feat(theme): light palette and ThemeProvider`.

### Task 14: Move every screen to useColors and ship the switch

**Files:**
- Modify: the 39 files importing `color` (`grep -rl "color\b" src | xargs grep -l "from '@/ui'\|from './index'\|from './tokens'"`), the 18 hex literals in `src/app` and `src/components` (`grep -rn "'#[0-9a-fA-F]\{3,6\}'" src/app src/components`), `src/app/_theme.ts` (fold into palettes or delete if unused after the move), `~/reach/app.json` (`"userInterfaceStyle": "automatic"`), `src/app/deliver/(tabs)/account.tsx` (Preferences section)

**Interfaces:**
- Consumes: Task 13 `useColors`, `useTheme`.
- Each component calls `const c = useColors()` and reads `c.<token>`; module-level `StyleSheet.create` blocks that reference colours move into the component (or `makeStyles(c)` + `useMemo`). Non-component helpers that took `color` take a `Palette` argument.
- Account Preferences: section **Preferences**, row "Theme" with a `Segmented` of `System` / `Dark` / `Light` bound to `useTheme()`.
- `logo-glow.png` and any image assuming a dark background: check on light; where it doesn't read, render it on a `c.surface` card or swap to `logo.png`.

- [ ] **Step 1:** Migrate `src/ui/*` first (Text, Button, Row, Section, Field, Pill, Banner, Segmented, EmptyState, Skeleton, FormSheet, AreaPicker, CartBar, Refresh tintColor), then screens by folder: `deliver`, `buy`, `admin`, `sell`, `shop-auth`, `onboarding`, root screens, `src/components`.
- [ ] **Step 2:** Remove the static `color` export; `npx tsc --noEmit` must show no references left (only the 2 CSS errors).
- [ ] **Step 3:** `grep -rn "'#[0-9a-fA-F]\{3,6\}'" src/app src/components` returns only intentional brand colours (Lotus petals, Google logo), each with a comment.
- [ ] **Step 4:** Add the Preferences row; set `userInterfaceStyle` to `automatic`.
- [ ] **Step 5:** lint (≤29), `npm test`.
- [ ] **Step 6:** Dev-client check: on a deep screen (edit product), switch Light → Dark → System from Account and come back; the screen keeps its place and redraws. Flip the phone's dark mode with System selected; the app follows live. Walk every tab and buyer screen in light for unreadable text.
- [ ] **Step 7:** Commit: `feat(theme): System, Dark and Light theme`.

---

## Finish

### Task 15: Verify, merge, single EAS build

- [ ] **Step 1:** MCloud: full CI command; `git log origin/main..main` empty (pushed); `staging` has `main` merged and pushed.
- [ ] **Step 2:** spiritbulb: `npx vitest run`, `NODE_ENV=production npx next build`; `main` pushed and deployed; open `https://spiritb.uk/go/reach?challenge=bad` and confirm it redirects to `reach://auth-callback?error=bad_request`.
- [ ] **Step 3:** Reach: `npx expo install --check` clean, tsc baseline, lint ≤29, `npm test` passes.
- [ ] **Step 4:** Device checklist on a dev client: Spiritbulb sign-in (email code and Google), sign out then sign in as someone else, cold-start push tap opens Orders, offline launch, offline mark-delivered then reconnect, area dropdown single and multiple (12 limit), Account profile edit, News and offers toggle, theme switch on a deep screen, System following the phone.
- [ ] **Step 5:** Update `~/reach/docs` or README notes if they mention Google sign-in; update `~/mcloud/docs/reach.md` sign-in and push sections (if not done in Tasks 3/6).
- [ ] **Step 6:** Push Reach `main`. Start the one build: `npx eas-cli@latest build -p android --profile production --non-interactive --no-wait`. Report the build URL and versionCode; do not submit to Play unless asked.
