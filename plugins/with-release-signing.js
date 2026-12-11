// Expo config plugin: sign release builds with a private upload key when one is configured.
//
// Set these in ~/.gradle/gradle.properties (never in the repo):
//   SEEKER_UPLOAD_STORE_FILE=/absolute/path/to/release.jks
//   SEEKER_UPLOAD_KEY_ALIAS=...
//   SEEKER_UPLOAD_STORE_PASSWORD=...
//   SEEKER_UPLOAD_KEY_PASSWORD=...
// Without them, release builds fall back to the template debug key (fine for local testing only).
const { withAppBuildGradle } = require('expo/config-plugins')

const MARKER = '// seeker-release-signing'

const RELEASE_CONFIG = `
        release { ${MARKER}
            if (project.hasProperty('SEEKER_UPLOAD_STORE_FILE')) {
                storeFile file(SEEKER_UPLOAD_STORE_FILE)
                storePassword SEEKER_UPLOAD_STORE_PASSWORD
                keyAlias SEEKER_UPLOAD_KEY_ALIAS
                keyPassword SEEKER_UPLOAD_KEY_PASSWORD
            }
        }`

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents
    if (src.includes(MARKER)) return cfg

    // 1. Add a release signing config next to the debug one.
    src = src.replace(/signingConfigs\s*\{\s*\n(\s*)debug\s*\{[\s\S]*?\n\1\}/, (m) => m + RELEASE_CONFIG)

    // 2. Use it for the release build type (inside buildTypes, not signingConfigs) when the key is configured.
    src = src.replace(
      /(buildTypes\s*\{[\s\S]*?\n\s*release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
      `$1signingConfig project.hasProperty('SEEKER_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug`,
    )

    if (!src.includes(MARKER) || !src.includes("signingConfigs.release : signingConfigs.debug")) {
      throw new Error('with-release-signing: could not patch android/app/build.gradle')
    }
    cfg.modResults.contents = src
    return cfg
  })
}
