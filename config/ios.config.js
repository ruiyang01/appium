const path = require('path');

module.exports = {
  platformName: 'iOS',
  platformVersion: '16.0', // Adjust based on your test device
  deviceName: 'iPhone 14', // Adjust based on your simulator/device
  app: path.resolve(__dirname, '../apps/kraken-ios.app'), // Path to Kraken iOS app
  automationName: 'XCUITest',
  bundleId: 'com.kraken.mobile', // Replace with actual Kraken bundle ID
  xcodeOrgId: 'YOUR_TEAM_ID', // Replace with your Apple Developer Team ID
  xcodeSigningId: 'iPhone Developer',
  updatedWDABundleId: 'com.kraken.WebDriverAgentRunner',
  noReset: false,
  fullReset: false,
  newCommandTimeout: 300,
  wdaLaunchTimeout: 60000,
  wdaConnectionTimeout: 60000,
  iosInstallPause: 8000,
  showXcodeLog: true,
  realDeviceLogger: path.resolve(__dirname, '../logs/ios-device.log'),
  capabilities: {
    'appium:usePrebuiltWDA': true,
    'appium:shouldUseSingletonTestManager': false
  }
};