const androidConfig = require('./android.config');
const iosConfig = require('./ios.config');

module.exports = {
  port: 4723,
  host: 'localhost',
  logLevel: 'info',
  capabilities: {
    android: androidConfig,
    ios: iosConfig
  },
  services: ['appium'],
  appium: {
    command: 'appium',
    args: {
      address: 'localhost',
      port: 4723,
      relaxedSecurity: true,
      allowInsecure: ['adb_shell'],
      denyInsecure: []
    }
  }
};