const { remote } = require('webdriverio');
const { expect } = require('chai');
const LoginPage = require('../../pages/shared/LoginPage');
const DashboardPage = require('../../pages/shared/DashboardPage');
const TradingPage = require('../../pages/shared/TradingPage');

describe('Kraken App Trading Tests', function() {
  let driver;
  let loginPage;
  let dashboardPage;
  let tradingPage;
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
    tradingPage = new TradingPage(driver, platform);
    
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

  beforeEach(async function() {
    await dashboardPage.clickTradingTab();
    await driver.pause(2000);
  });

  it('should display trading page elements correctly', async function() {
    const isTradingPageDisplayed = await tradingPage.isTradingPageDisplayed();
    expect(isTradingPageDisplayed).to.be.true;
  });

  it('should display order book', async function() {
    const isOrderBookVisible = await tradingPage.isOrderBookVisible();
    expect(isOrderBookVisible).to.be.true;
  });

  it('should display price chart', async function() {
    const isPriceChartVisible = await tradingPage.isPriceChartVisible();
    expect(isPriceChartVisible).to.be.true;
  });

  it('should allow switching between buy and sell', async function() {
    await tradingPage.clickBuyButton();
    await driver.pause(1000);
    
    await tradingPage.clickSellButton();
    await driver.pause(1000);
  });

  it('should allow selecting different order types', async function() {
    await tradingPage.selectOrderType('market');
    await driver.pause(1000);
    
    await tradingPage.selectOrderType('limit');
    await driver.pause(1000);
  });

  it('should show currency pair information', async function() {
    const currencyPair = await tradingPage.getCurrencyPair();
    expect(currencyPair).to.not.be.empty;
  });

  it('should validate amount input field', async function() {
    await tradingPage.enterAmount(0.001);
    await driver.pause(1000);
  });

  it('should validate price input field for limit orders', async function() {
    await tradingPage.selectOrderType('limit');
    await tradingPage.enterPrice(50000);
    await driver.pause(1000);
  });
});