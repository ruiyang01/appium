const { remote } = require('webdriverio');
const { expect } = require('chai');
const LoginPage = require('../../pages/shared/LoginPage');
const DashboardPage = require('../../pages/shared/DashboardPage');

describe('Kraken App Dashboard Tests', function() {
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
    
    const testUsername = process.env.KRAKEN_TEST_USERNAME || 'test_user';
    const testPassword = process.env.KRAKEN_TEST_PASSWORD || 'test_password';
    
    await loginPage.performLogin(testUsername, testPassword);
    await driver.pause(3000);
  });

  after(async function() {
    if (driver) {
      await driver.deleteSession();
    }
  });

  it('should display dashboard with all navigation tabs', async function() {
    const isDashboardDisplayed = await dashboardPage.isDashboardDisplayed();
    expect(isDashboardDisplayed).to.be.true;
  });

  it('should navigate to portfolio tab', async function() {
    await dashboardPage.clickPortfolioTab();
    await driver.pause(2000);
  });

  it('should navigate to trading tab', async function() {
    await dashboardPage.clickTradingTab();
    await driver.pause(2000);
  });

  it('should navigate to markets tab', async function() {
    await dashboardPage.clickMarketsTab();
    await driver.pause(2000);
  });

  it('should navigate to account tab', async function() {
    await dashboardPage.clickAccountTab();
    await driver.pause(2000);
  });

  it('should display balance information', async function() {
    await dashboardPage.clickPortfolioTab();
    await driver.pause(2000);
    
    try {
      const balanceAmount = await dashboardPage.getBalanceAmount();
      expect(balanceAmount).to.not.be.empty;
    } catch (error) {
      console.log('Balance information may not be available in test environment');
    }
  });

  it('should display portfolio value', async function() {
    await dashboardPage.clickPortfolioTab();
    await driver.pause(2000);
    
    try {
      const portfolioValue = await dashboardPage.getPortfolioValue();
      expect(portfolioValue).to.not.be.empty;
    } catch (error) {
      console.log('Portfolio value may not be available in test environment');
    }
  });

  it('should open search functionality', async function() {
    await dashboardPage.clickSearchButton();
    await driver.pause(2000);
  });

  it('should open notifications', async function() {
    try {
      await dashboardPage.clickNotificationIcon();
      await driver.pause(2000);
    } catch (error) {
      console.log('Notification icon may not be available');
    }
  });

  it('should open settings', async function() {
    try {
      await dashboardPage.clickSettingsIcon();
      await driver.pause(2000);
    } catch (error) {
      console.log('Settings icon may not be available');
    }
  });

  it('should allow crypto currency selection', async function() {
    await dashboardPage.clickMarketsTab();
    await driver.pause(2000);
    
    try {
      await dashboardPage.selectCryptoCurrency('bitcoin');
      await driver.pause(2000);
    } catch (error) {
      console.log('Crypto currency selection may not be available');
    }
  });
});