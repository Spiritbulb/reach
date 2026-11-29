# Reach: Spiritbulb sign-in, seller tabs, Account, area dropdowns, light theme

Date: 2026-11-29. Repos: `~/reach` (Expo app), `~/mcloud` (`apps/web`, API on `mcloud.co.ke`), `~/spiritbulb` (`spiritb.uk`, Next.js).

## Why

The seller side of Reach has grown by adding things to one long screen. The orders a seller has to deliver
sit at the bottom, under payouts, products and six store-management rows. There is no real account screen,
only a pop-up. The area pickers list every area inline, and Delivery and payouts stacks two such lists. Sellers
also have to sign in with Google, while the rest of the Spiritbulb family (MCloud web) uses Spiritbulb's own
email-code login on spiritb.uk. This work fixes the sign-in and reorganises the seller side so a seller opens the
app and sees what to deliver first.

## Goals

- Sellers (and admins) sign in with their Spiritbulb account through spiritb.uk's email-code screen.
- The seller side is four tabs: **Orders, Products, Store, Account**. Orders to deliver come first, with payouts under them.
- Sellers get an Account tab with profile, notification settings, preferences (theme) and sign out.
- Area pickers become dropdowns that open a searchable sheet.
- Reach gets a light theme, with a System / Dark / Light switch.
- The notification icon's white R stays readable on light status bars.

## Non-goals

- Shopper sign-in does not change. Shoppers are a separate account system (Supabase customer auth); moving them is its own project.
- No new seller features beyond rearranging what exists, plus the Account contents listed here.
- No changes to the buyer tabs or the admin screens beyond the theme and the area search on the shopper area page.

## Anti-goals (would count as failure even if it works)

- A sign-in where another app on the phone can catch the `reach://` link and take over the session.
- Sellers able to silence new-order notifications from inside Reach and lose sales without noticing.
- A theme switch that drops the person back to the first screen or flashes the whole app.
- Breaking sign-in for people still on older Reach builds (Google flow) before they update.

## Order of work and release

Built in this order, with **one EAS production build at the end** covering everything:

0. Update the Expo packages (see "Expo packages" below).
1. Spiritbulb sign-in (spiritbulb, mcloud, reach).
2. Seller tabs, Account tab, area dropdowns, notification icon outline (mcloud for profile and opt-out, reach).
3. Light theme (reach).

Server changes must not break the Reach build people have now (versionCode 11), since it stays in use until the new
build ships: new routes and columns are additive, and the existing Google routes keep working. MCloud and spiritb.uk
changes go on `main` (Reach calls production), then merge `main` into `staging` in mcloud. Reach work is committed
on Reach `main` as each part lands.

## Expo packages

`npx expo install --check` reports 13 packages behind their SDK 57 patch versions (expo 57.0.31 → ~57.0.34, expo-router,
expo-notifications, expo-updates and others). Bring them up with `npx expo install --fix` before any other change,
confirm tsc, lint and a dev-client launch, and commit that on its own.

## Approaches considered

**Light theme** (the only part with real alternatives):

1. **Every screen reads the current palette through a hook (picked).** The 39 files importing `color` switch to
   `const c = useColors()`; the 18 hard-coded hex colours in `src/app` and `src/components` move onto tokens.
   Switching redraws in place, and System follows the phone live. More edits, but mechanical and easy to review.
2. Swap a global palette and reload the app. Few edits, but every switch flashes, resets navigation, and System only
   applies at next launch. Rejected: fails the anti-goal above.
3. Apply on restart. Cheapest, but feels unfinished. Rejected.

**Other parts, one sensible way each:**

- Tabs: an Expo Router `Tabs` layout. Anything else fights the router.
- Sign-in: browser auth session to spiritb.uk, ticket back on `reach://`, redeemed with a PKCE-style verifier.
  The alternative (the app polling the server until sign-in completes) is slower and needs more server state.
- Notification opt-out stored on MCloud so it applies to every device.
- Areas: a field that opens a searchable bottom sheet. The OS dropdown can't search or multi-select.

## Part 1: Spiritbulb sign-in

### What the person sees

Landing keeps **Start shopping**. **Sell on Reach** (today the Google sign-in) becomes **Sign in with Spiritbulb**,
with the lotus mark on it. Tapping it opens spiritb.uk's login in an in-app browser auth session: the same
email-code screen with Turnstile, which also has spiritb.uk's own Google button. When it finishes they land in the
app signed in, and startup routing continues exactly as today. Cancelling returns to Landing with no error alert.

**Reach always gets its own sign-in (decided).** The person enters their email and code (or uses Google) every time
they sign in to Reach, even if they're signed in on spiritb.uk in the browser. Two reasons:

- A WorkOS session's refresh token is single-use and rotates. If Reach and the spiritb.uk browser shared one token pair,
  whichever renewed first would silently sign the other out.
- After Sign out in Reach, the next sign-in must let anyone sign in as anyone, for shared phones and sellers with two accounts.

So the auth session is private: `openAuthSessionAsync(url, redirect, { preferEphemeralSession: true })` on iOS. On
Android, Custom Tabs share the browser's cookies, so spiritb.uk itself must not reuse its browser session for the
app (below).

The Reach-side "Sign in with Google" button and its "Sellers sign in with Google." copy go away. Special access
(email and password, used by Play reviewers) stays as it is.

### The lotus

The five-petal mark from the spiritbulb `site-rebuild` branch: geometry in `components/lotus-paths.json` (each petal
has an `outer` and `inner` path; the inner one is drawn at 0.42 opacity), viewBox `-10 255 1520 990`, as in
`components/LotusMark.tsx`. Colours from that branch's `app/globals.css`: core `#bd8e2d`, nuru `#14b8a6`,
reach `#f5b700`, mcloud `#38b6ff`, tufike `#ff5d52`. Render it from the vector paths with `react-native-svg`
so the edges stay smooth at any size (copy the path data into Reach; don't fetch it at runtime).

### Flow

```
Reach app                       spiritb.uk                     mcloud.co.ke
---------                       ----------                     ------------
make verifier (random 32B)
challenge = base64url(sha256(verifier))
open auth session:
  https://spiritb.uk/go/reach?challenge=<c>
                                no session → /login?next=/go/reach?challenge=<c>
                                (email code or Google)
                                session → POST /api/partner/auth/handoff
                                   { accessToken, refreshToken, codeChallenge: c, client: 'reach' }
                                   x-partner-secret             mint ticket, store challenge
                                                                ← { ticket }
                                302 reach://auth-callback?ticket=<id>
auth session returns the URL
POST /api/mobile/auth/handoff/redeem { ticket, verifier }       sha256(verifier) == stored challenge?
                                                                consume ticket (single use, 60s)
                                                                ← { accessToken, refreshToken }
saveSession(...)
```

### MCloud (`apps/web`)

- **Migration** (`migrations/2026MMDD_handoff_code_challenge.sql`): add nullable `code_challenge text` to
  `auth_handoff_tickets`. Regenerate `database.types.ts`.
- **`mintTicket`** accepts an optional `codeChallenge` and stores it.
- **`POST /api/partner/auth/handoff`** accepts optional `client: 'reach'` and `codeChallenge`. With `client: 'reach'`,
  `codeChallenge` is required (43 chars of base64url) and the response is `{ ticket }` instead of the web redeem URL.
  It still checks the partner secret and that the access token is a live WorkOS session, as today.
- **New `POST /api/mobile/auth/handoff/redeem`** (`// @route-kind: public — mobile login/token exchange`), body
  `{ ticket, verifier }`. It redeems only when the ticket has a stored challenge and `base64url(sha256(verifier))`
  matches. On mismatch it still consumes the ticket, so a stolen ticket can't be retried. Same rate limiting as other
  auth routes (`_auth-ratelimit.ts`). Response `{ accessToken, refreshToken }`, `Cache-Control: no-store`. A pure
  `*-logic.ts` holds the challenge check, with a sibling test.
- The existing `/api/mobile/auth/google/redeem` must **refuse** tickets that carry a challenge, so the new path can't be bypassed.
- Keep `/api/mobile/auth/google/start|callback|redeem` working: older Reach builds still use them. Removal is a later cleanup, noted in `docs/CLEANUP.md`.
- Update `docs/reach.md` and `docs/api.md`.

### spiritb.uk (`~/spiritbulb`, on `main`)

- **New `app/go/reach/route.ts`** (entry point). It always starts a fresh, app-only login and ignores any existing
  spiritb.uk session cookie:
  - Read `challenge`. If it's missing or malformed, redirect to `reach://auth-callback?error=bad_request`.
  - Otherwise send the person to the login screen in an **app mode** that carries the challenge: for example
    `/login?app=reach&challenge=<c>`, or a short-lived signed cookie holding the challenge (builder's call).
- **App mode on login.** Email code and Google both work as today, but on success:
  - the fresh token pair is **not** written to the spiritb.uk session cookie, and any existing session is left as it was;
  - spiritb.uk calls MCloud's partner handoff with those fresh tokens, `client: 'reach'` and the challenge;
  - it then 302s to `reach://auth-callback?ticket=<id>`.

  Because each Reach sign-in is a separate WorkOS authentication, Reach owns its own refresh chain. The Google path
  needs the app mode and challenge carried through its `state` the same way.
  - On any failure in app mode, 302 to `reach://auth-callback?error=handoff_failed`, so the app's auth session closes and shows a message. Don't use the web `/handoff-failed` page.
- Add a `requestReachHandoff` (or a `client` option) to `lib/auth/mcloud-client.ts`, with Vitest tests like the existing ones.
- Production only. Reach has no staging build, so no `env=staging` handling.

### Reach

- `src/lib/auth.ts`: `signInWithSpiritbulb()` makes the verifier and challenge (`expo-crypto`), opens the auth session
  with redirect `reach://auth-callback`, parses `ticket`/`error`, and redeems with the verifier. Map errors to plain
  messages: cancelled (silent), `handoff_failed` ("Couldn't finish signing in. Try again."), expired ticket.
- Hold the verifier in memory for the attempt. If Android kills the app mid-login, the person simply signs in again.
  `auth-callback.tsx` should then show Landing, not an error.
- Remove `signInWithGoogle` and the Google button from `src/app/index.tsx`. Keep `handleAuthCallbackUrl` only if still needed.
- Everything after `saveSession` (refresh, offline handling, role routing) is unchanged.

## Part 2: Seller tabs, Account, area dropdowns, icon outline

### Tabs

Move the seller screens under an Expo Router tab group in `src/app/deliver/` (for example `deliver/(tabs)/_layout.tsx`
with `orders`, `products`, `store`, `account`). Detail screens (`products/[id]`, `products/new`, `branding`, `store`
details, `keys`, `web-orders`, `analytics`) stay stack screens pushed over the tabs. Tab bar uses the theme tokens, with gold for the active tab.

- **Orders** (replaces `dashboard.tsx`): header is the store name, with the "Live in <area>" pill. Then the listing
  and push-permission banners, the **To deliver / Delivered** switch, the order cards, and **Payouts** (To receive,
  Held until delivered, Paid out, last-payout footer) underneath. Pull to refresh, `useDataChanged`, offline queue
  and "Waiting to sync" behave as today. The tab badge shows the to-deliver count.
- **Products**: today's `products/index` as a tab root.
- **Store** (owners only): grouped rows.
  - *Selling on Reach*: Listing (status as the row value), Delivery areas (count), M-Pesa for payouts (masked).
    The last two open today's Delivery and payouts screen.
  - *Your storefront*: Web orders, Branding, Visit storefront.
  - *Team and numbers*: Staff keys, Analytics, and Switch store when there's more than one.
- **Account**: see below.
- **Staff who joined with a store key** (not owners) see only Orders, Products and Account. Ownership is `vendorStores()` having a `current` store, as today.
- Routes that point at `/deliver/dashboard` (`push-route.ts`, startup routing in `_layout.tsx`, `deliver/index`, `sell/start`) point at the Orders tab.
- `AccountButton` in the header goes away on seller screens (Account is a tab). Buyer and admin screens keep it.

### Account tab

```
Profile:        avatar/initial, name, email (read-only, "Spiritbulb account"), Edit profile ›
Notifications:  New orders & payouts  → opens the phone's notification settings for Reach (always on in-app)
                News and offers  [switch]
Preferences:    Theme  System · Dark · Light   (built in part 3)
                Contact support ›
                Switch view ›  (admins only)
                Sign out  (confirm)
```

- **Profile is Reach-only (decided).** MCloud's `ensureUserRow` rewrites `users.name` and `users.avatar_url` from
  WorkOS on every mobile request, so the Reach profile does not live there.
  - It lives on `reach_users`, which already has `name`; a migration adds `avatar_url`.
  - Reach shows `reach_users.name` and `avatar_url`, falling back to the WorkOS name and picture when they're empty.
  - MCloud gets a Reach-scoped profile route, for example `GET/PATCH /api/mobile/reach/me/profile`
    (`// @route-kind: mobile`, `requireMobileUser`), taking `{ name?, avatarUrl? }`, validated and length-limited.
    It creates the `reach_users` row if missing, with the same rules as other Reach routes.
  - The photo upload: `/api/mobile/upload` only accepts store-scoped buckets today. Add a personal path for Reach
    avatars, keyed by user id (builder's call on the bucket and key shape, following `docs/api.md` upload rules), so
    key-joined staff with no store can set one too.
  - Email is not editable here. It's the WorkOS identity; the footer says "Change it on spiritb.uk".
  - Nothing changes in shared sign-in code, MCloud web, the merchant app or Nuru.
- **News and offers opt-out is Reach-only (decided).** Push tokens don't record which app they belong to today.
  - MCloud migration: add `app text` to `device_push_tokens`. Null means unknown or legacy, which covers the MCloud
    merchant app and old Reach builds.
  - Reach registers its token with `app: 'reach'` through the existing `/api/mobile/push-token` route.
  - Add `marketing_push_opt_out boolean not null default false` on `reach_users`.
  - The profile route returns and sets it.
  - `sendPushToUsers` gains an optional `app` filter. For `channelId === 'promotions'` with `app: 'reach'`, it sends only
    to Reach-labelled tokens of users who haven't opted out. Pure filtering goes in `push-logic.ts`, with tests.
  - Existing order and payout pushes keep sending to every token of the user, as today. The switch is optimistic and reverts on
  failure. Offline, it shows the usual offline error and doesn't queue.
- **Orders and payouts**: no in-app switch. The row explains they're always on and opens the OS settings for Reach (`Linking.openSettings()`).
- Contact support, Switch view and Sign out move here from the `AccountButton` pop-up, with the same behaviour.

### Area dropdowns

- Rebuild `src/ui/AreaPicker.tsx` as a field that opens a bottom sheet. Same props (`areas`, `selected`, `onChange`, `multiple`, `exclude`, `title`, `footer`) so callers barely change.
  - Single: the field shows the chosen area's label.
  - Multiple: the field shows chips with ✕ to remove, and the sheet has a Done button.
  - The sheet: search at the top, areas grouped by town ("All of <town>" first, then its neighbourhoods), and a checkmark on selected areas.
- Used by `deliver/store.tsx` (home area single, also-delivers-to multiple, max 12) and `sell/start.tsx`.
- The shopper's `buy/area.tsx` stays a full page with "Use my location". It gains the same search and collapsible town groups.
- Builder's call: use an existing bottom-sheet dependency if one is installed; otherwise a React Native `Modal` with a slide animation is fine. Don't add a heavy library for this.

### Notification icon

Add a thin dark outline (around `#1a1a1a`, about 2px at 96px) around the white R in `assets/images/notification-icon.png`,
so it reads on light status bars. Keep the gold bars, the white R, the size and the knockout gap. Regenerate it from the
app icon foreground the same way the current one was made.

## Part 3: Light theme

- `src/ui/tokens.ts` gets `dark` (today's values) and `light` palettes with the same keys.
  - Light: Apple's light grouped colours (bg `#f2f2f7`, surface `#ffffff`, raised `#e5e5ea`, label `#000000`,
    secondary around `#6c6c70`, separator `rgba(0,0,0,0.12)`).
  - Gold darkened for contrast on white (around `#9a7f00`, at least 4.5:1 on `#ffffff` for text). `onTint` stays dark.
  - Soft tints re-derived for light.
- `ThemeProvider` at the root: preference `'system' | 'dark' | 'light'` stored in SecureStore or the offline kv store (it's not secret, so kv is fine).
  - It resolves with `useColorScheme()` when set to System.
  - It exposes `useColors()` and `useTheme()`.
  - It updates the navigation theme, `StatusBar` style and system UI background.
- All 39 files that import `color` move to `useColors()`. The 18 hex literals in `src/app` and `src/components` move onto tokens.
  `StyleSheet.create` blocks that use colours move into the component or a `makeStyles(c)` helper.
- `app.json` `userInterfaceStyle` changes from `"dark"` to `"automatic"`. Splash and adaptive-icon backgrounds stay as they are.
- The Account tab's Theme row is wired to the ThemeProvider.
- Images and logos that assume a dark background (for example `logo-glow.png` on Landing) need a light-mode check. Swap or tint them where they don't work on light.

## Constraints

- MCloud rules (`~/mcloud/AGENTS.md`):
  - Every route starts with `@route-kind` and calls its gate.
  - Schema changes start as a file in `migrations/`.
  - Pure logic goes in `*-logic.ts` with a test.
  - `npx turbo run typecheck lint test --concurrency=1` passes.
  - Run with `NODE_ENV=production` for builds on this machine.
  - Never run turbo alongside a dev server.
- spiritbulb: Vitest tests pass, and `next build` passes.
- Reach:
  - `npx tsc --noEmit` stays at its 2 pre-existing CSS-module errors.
  - Lint stays at its baseline (29).
  - Haptics stay limited to the places kept in the last pass.
  - Offline behaviour (saved responses, outbox, offline pill) keeps working on every moved screen.
- No co-author lines in commits. Commit messages are `type(scope): summary`.
- Native changes (svg, crypto, icon) need a new native build; there is one EAS production build at the end. Check whether `react-native-svg` and `expo-crypto` are already installed before adding them.

## Left to the builder

- Exact file and route names under `deliver/(tabs)`, and how to keep old `/deliver/dashboard` links working (a redirect screen is fine).
- Bottom-sheet implementation, within the no-heavy-library rule.
- Exact light palette values, within the contrast rule.
- The bucket and key shape for Reach profile photos.
- Copy wording, following the existing plain style.
