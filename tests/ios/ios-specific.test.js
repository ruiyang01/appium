const { remote } = require('webdriverio');
const { expect } = require('chai');
const LoginPage = require('../../pages/shared/LoginPage');
const DashboardPage = require('../../pages/shared/DashboardPage');

describe('Kraken iOS Specific Tests', function() {
  let driver;
  let loginPage;
  let dashboardPage;
  const config = require('../../config/ios.config');

  before(async function() {
    this.timeout(60000);
    driver = await remote({
      hostname: 'localhost',
      port: 4723,
      capabilities: config
    });
    
    loginPage = new LoginPage(driver, 'ios');
    dashboardPage = new DashboardPage(driver, 'ios');
  });

  after(async function() {
    if (driver) {
      await driver.deleteSession();
    }
  });

  it('should handle iOS app permissions alerts', async function() {
    try {
      const alert = await driver.getAlertText();
      if (alert) {
        await driver.acceptAlert();
      }
    } catch (error) {
      console.log('No alert present');
    }
  });

  it('should handle iOS Control Center', async function() {
    const { width, height } = await driver.getWindowSize();
    
    await driver.performActions([{
      type: 'pointer',
      id: 'finger1',
      parameters: { pointerType: 'touch' },
      actions: [
        { type: 'pointerMove', duration: 0, x: width - 1, y: height - 1 },
        { type: 'pointerDown', button: 0 },
        { type: 'pointerMove', duration: 1000, x: width / 2, y: height / 2 },
        { type: 'pointerUp', button: 0 }
      ]
    }]);
    
    await driver.pause(2000);
    await driver.back();
  });

  it('should handle iOS app switcher', async function() {
    await driver.background(2);
    await driver.pause(1000);
  });

  it('should verify iOS-specific UI elements', async function() {
    const contexts = await driver.getContexts();
    expect(contexts).to.include('NATIVE_APP');
  });

  it('should handle iOS keyboard', async function() {
    const isKeyboardShown = await driver.isKeyboardShown();
    if (isKeyboardShown) {
      await driver.hideKeyboard();
    }
  });

  it('should handle iOS device orientation', async function() {
    const currentOrientation = await driver.getOrientation();
    expect(currentOrientation).to.be.oneOf(['PORTRAIT', 'LANDSCAPE']);
    
    if (currentOrientation === 'PORTRAIT') {
      await driver.setOrientation('LANDSCAPE');
      await driver.pause(2000);
      await driver.setOrientation('PORTRAIT');
    }
  });

  it('should handle iOS Siri activation', async function() {
    try {
      await driver.execute('mobile: siri', { text: 'What time is it?' });
      await driver.pause(3000);
    } catch (error) {
      console.log('Siri activation may not be available in simulator');
    }
  });

  it('should handle iOS app state transitions', async function() {
    await driver.background(1);
    await driver.pause(1000);
    
    const appState = await driver.queryAppState(config.bundleId);
    expect(appState).to.be.a('number');
  });

  it('should handle iOS Face ID/Touch ID simulation', async function() {
    try {
      await driver.execute('mobile: enrollBiometry', { isEnabled: true });
      await driver.execute('mobile: sendBiometricMatch', { type: 'touchId', match: true });
      await driver.pause(2000);
    } catch (error) {
      console.log('Biometric simulation may not be available');
    }
  });
});