const { remote } = require('webdriverio');
const { expect } = require('chai');
const LoginPage = require('../../pages/shared/LoginPage');
const DashboardPage = require('../../pages/shared/DashboardPage');

describe('Kraken Android Specific Tests', function() {
  let driver;
  let loginPage;
  let dashboardPage;
  const config = require('../../config/android.config');

  before(async function() {
    this.timeout(60000);
    driver = await remote({
      hostname: 'localhost',
      port: 4723,
      capabilities: config
    });
    
    loginPage = new LoginPage(driver, 'android');
    dashboardPage = new DashboardPage(driver, 'android');
  });

  after(async function() {
    if (driver) {
      await driver.deleteSession();
    }
  });

  it('should handle Android back button navigation', async function() {
    await driver.back();
    await driver.pause(1000);
  });

  it('should handle Android app permissions', async function() {
    const contexts = await driver.getContexts();
    expect(contexts).to.include('NATIVE_APP');
  });

  it('should handle Android notifications', async function() {
    await driver.openNotifications();
    await driver.pause(2000);
    await driver.back();
  });

  it('should handle Android recent apps', async function() {
    await driver.background(2);
    await driver.pause(1000);
  });

  it('should verify Android-specific UI elements', async function() {
    const activity = await driver.getCurrentActivity();
    expect(activity).to.not.be.empty;
  });

  it('should handle Android keyboard', async function() {
    const isKeyboardShown = await driver.isKeyboardShown();
    if (isKeyboardShown) {
      await driver.hideKeyboard();
    }
  });

  it('should handle Android device orientation', async function() {
    const currentOrientation = await driver.getOrientation();
    expect(currentOrientation).to.be.oneOf(['PORTRAIT', 'LANDSCAPE']);
    
    if (currentOrientation === 'PORTRAIT') {
      await driver.setOrientation('LANDSCAPE');
      await driver.pause(2000);
      await driver.setOrientation('PORTRAIT');
    }
  });

  it('should handle Android app state transitions', async function() {
    await driver.background(1);
    await driver.pause(1000);
    
    const appState = await driver.queryAppState(config.appPackage);
    expect(appState).to.be.a('number');
  });
});