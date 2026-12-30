const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Declares REQUEST_INSTALL_PACKAGES so the in-app update flow can
 * open the Android system installer for a downloaded APK
 * (IntentLauncher VIEW + application/vnd.android.package-archive).
 * Without this permission (required since Android 8 for apps that
 * trigger installs), the installer intent is silently blocked and
 * tapping Install appears to do nothing. The user still has to
 * grant the per-source "install unknown apps" toggle the first
 * time, which the app links to directly on failure.
 * Survives `expo prebuild --clean`.
 */
module.exports = function withInstallPackagesPermission(config) {
  return withAndroidManifest(config, (config) => {
    // modResults shape: { manifest: { 'uses-permission': [...], ... } }
    const manifest = config.modResults.manifest ?? config.modResults;
    manifest['uses-permission'] = manifest['uses-permission'] || [];
    const permission = 'android.permission.REQUEST_INSTALL_PACKAGES';
    const exists = manifest['uses-permission'].some(
      (entry) => entry?.$?.['android:name'] === permission,
    );
    if (!exists) {
      manifest['uses-permission'].push({ $: { 'android:name': permission } });
    }
    return config;
  });
};
