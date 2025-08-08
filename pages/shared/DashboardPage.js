const BasePage = require('./BasePage');

class DashboardPage extends BasePage {
  constructor(driver, platform) {
    super(driver);
    this.platform = platform;
    this.locators = this.getLocators();
  }

  getLocators() {
    if (this.platform === 'android') {
      return {
        portfolioTab: 'id=com.kraken.mobile:id/portfolio_tab',
        tradingTab: 'id=com.kraken.mobile:id/trading_tab',
        marketsTab: 'id=com.kraken.mobile:id/markets_tab',
        accountTab: 'id=com.kraken.mobile:id/account_tab',
        balanceAmount: 'id=com.kraken.mobile:id/balance_amount',
        portfolioValue: 'id=com.kraken.mobile:id/portfolio_value',
        cryptoList: 'id=com.kraken.mobile:id/crypto_list',
        searchButton: 'id=com.kraken.mobile:id/search_button',
        notificationIcon: 'id=com.kraken.mobile:id/notification_icon',
        settingsIcon: 'id=com.kraken.mobile:id/settings_icon'
      };
    } else {
      return {
        portfolioTab: 'id=portfolio_tab',
        tradingTab: 'id=trading_tab',
        marketsTab: 'id=markets_tab',
        accountTab: 'id=account_tab',
        balanceAmount: 'id=balance_amount',
        portfolioValue: 'id=portfolio_value',
        cryptoList: 'id=crypto_list',
        searchButton: 'id=search_button',
        notificationIcon: 'id=notification_icon',
        settingsIcon: 'id=settings_icon'
      };
    }
  }

  async clickPortfolioTab() {
    await this.clickElement(this.locators.portfolioTab);
  }

  async clickTradingTab() {
    await this.clickElement(this.locators.tradingTab);
  }

  async clickMarketsTab() {
    await this.clickElement(this.locators.marketsTab);
  }

  async clickAccountTab() {
    await this.clickElement(this.locators.accountTab);
  }

  async getBalanceAmount() {
    return await this.getText(this.locators.balanceAmount);
  }

  async getPortfolioValue() {
    return await this.getText(this.locators.portfolioValue);
  }

  async clickSearchButton() {
    await this.clickElement(this.locators.searchButton);
  }

  async clickNotificationIcon() {
    await this.clickElement(this.locators.notificationIcon);
  }

  async clickSettingsIcon() {
    await this.clickElement(this.locators.settingsIcon);
  }

  async isDashboardDisplayed() {
    return await this.isElementDisplayed(this.locators.portfolioTab) &&
           await this.isElementDisplayed(this.locators.tradingTab) &&
           await this.isElementDisplayed(this.locators.marketsTab) &&
           await this.isElementDisplayed(this.locators.accountTab);
  }

  async selectCryptoCurrency(cryptoName) {
    const cryptoElements = await this.driver.$$(this.locators.cryptoList);
    for (let crypto of cryptoElements) {
      const text = await crypto.getText();
      if (text.toLowerCase().includes(cryptoName.toLowerCase())) {
        await crypto.click();
        break;
      }
    }
  }
}

module.exports = DashboardPage;