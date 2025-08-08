const { remote } = require('webdriverio');
const { expect } = require('chai');
const LoginPage = require('../../pages/shared/LoginPage');
const DashboardPage = require('../../pages/shared/DashboardPage');

describe('Kraken App Login Tests', function() {
  let driver;
  let loginPage;
  let dashboardPage;
  const platform = process.env.PLATFORM || 'android';
  const config = platform === 'android' 
    ? require('../../config/android.config') 
    : require('../../config/ios.config');

  before(async function() {
    this.timeout(60000);
    driver = await remote({
      hostname: 'localhost',
      port: 4723,
      capabilities: config
    });
    
    loginPage = new LoginPage(driver, platform);
    dashboardPage = new DashboardPage(driver, platform);
  });

  after(async function() {
    if (driver) {
      await driver.deleteSession();
    }
  });

  beforeEach(async function() {
    await driver.reset();
  });

  it('should display login page elements correctly', async function() {
    const isDisplayed = await loginPage.isLoginPageDisplayed();
    expect(isDisplayed).to.be.true;
  });

  it('should show error message for invalid credentials', async function() {
    await loginPage.performLogin('invalid_user', 'invalid_password');
    
    await driver.pause(3000);
    
    const errorMessage = await loginPage.getErrorMessage();
    expect(errorMessage).to.include('Invalid');
  });

  it('should successfully login with valid credentials', async function() {
    this.timeout(30000);
    
    const testUsername = process.env.KRAKEN_TEST_USERNAME || 'test_user';
    const testPassword = process.env.KRAKEN_TEST_PASSWORD || 'test_password';
    
    await loginPage.performLogin(testUsername, testPassword);
    
    await driver.pause(5000);
    
    const isDashboardDisplayed = await dashboardPage.isDashboardDisplayed();
    expect(isDashboardDisplayed).to.be.true;
  });

  it('should navigate to sign up page', async function() {
    await loginPage.clickSignUpButton();
    
    await driver.pause(2000);
  });

  it('should navigate to forgot password page', async function() {
    await loginPage.clickForgotPasswordLink();
    
    await driver.pause(2000);
  });
});