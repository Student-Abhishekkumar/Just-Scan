const {
  withAndroidStyles,
  withAndroidColors,
  withAndroidColorsNight,
  AndroidConfig,
} = require('@expo/config-plugins');

/**
 * Gives the Android navigation bar a solid theme-matching colour
 * (light cream in light mode, dark ink in dark mode) instead of the
 * default transparent template value, so the reserved bottom strip
 * under the app content blends in and the buttons stay readable.
 * Survives `expo prebuild --clean`. Light/dark colours are paired
 * through @color/navigationBar (values + values-night).
 */
module.exports = function withNavigationBarTheme(config) {
  config = withAndroidStyles(config, (config) => {
    const { assignStylesValue, getAppThemeGroup } = AndroidConfig.Styles;
    config.modResults = assignStylesValue(config.modResults, {
      add: true,
      value: '@color/navigationBar',
      name: 'android:navigationBarColor',
      parent: getAppThemeGroup(),
    });
    return config;
  });
  config = withAndroidColors(config, (config) => {
    config.modResults = AndroidConfig.Colors.assignColorValue(config.modResults, {
      add: true,
      name: 'navigationBar',
      value: '#F7F5F0',
    });
    return config;
  });
  config = withAndroidColorsNight(config, (config) => {
    config.modResults = AndroidConfig.Colors.assignColorValue(config.modResults, {
      add: true,
      name: 'navigationBar',
      value: '#101613',
    });
    return config;
  });
  return config;
};
