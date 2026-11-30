// Native fingerprint (runtimeVersion policy "fingerprint") settings. The release version and the critical-update
// flag come from CI via app.config.ts; neither changes native code, so neither may force a new store build.
/** @type {import('expo/fingerprint').Config} */
const config = {
  sourceSkips: ['ExpoConfigVersions', 'ExpoConfigExtraSection'],
};
module.exports = config;
