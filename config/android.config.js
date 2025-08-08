const path = require('path');

module.exports = {
  platformName: 'Android',
  platformVersion: '13.0', // Adjust based on your test device
  deviceName: 'Android Emulator',
  app: path.resolve(__dirname, '../apps/kraken-android.apk'), // Path to Kraken APK
  automationName: 'UiAutomator2',
  appPackage: 'com.kraken.mobile', // Replace with actual Kraken package name
  appActivity: '.MainActivity', // Replace with actual main activity
  autoGrantPermissions: true,
  noReset: false,
  fullReset: false,
  newCommandTimeout: 300,
  connectHardwareKeyboard: true,
  systemPort: 8300,
  uiautomator2ServerLaunchTimeout: 60000,
  uiautomator2ServerInstallTimeout: 30000,
  adbExecTimeout: 20000,
  androidInstallTimeout: 90000,
  capabilities: {
    'appium:chromeOptions': {
      w3c: false
    }
  }
};