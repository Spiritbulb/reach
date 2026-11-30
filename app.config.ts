import type { ConfigContext, ExpoConfig } from 'expo/config';

// CI supplies the released version (semantic-release tag) and marks critical OTA updates; nothing is committed
// back to app.json. Both values are excluded from the native fingerprint (fingerprint.config.js), so they never
// force a store build. The critical flag travels in the update's manifest (src/lib/update-logic.ts).
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? 'Reach',
  slug: config.slug ?? 'reach',
  version: process.env.REACH_APP_VERSION || config.version,
  extra: {
    ...config.extra,
    criticalUpdate: process.env.REACH_CRITICAL_UPDATE === '1',
  },
});
